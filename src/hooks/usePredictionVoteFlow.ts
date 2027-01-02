import { useCallback } from 'react';
import { toast } from 'sonner';
import { cancelVote, submitVote } from '../api/prediction';
import { useAuthCheerActions } from '../store/authStore';
import { useLeaderboardStore } from '../store/leaderboardStore';
import { getFullTeamName } from '../constants/teams';
import { parseError } from '../utils/errorUtils';
import { getViewerQueryScope, isViewerQueryScopeCurrent } from '../utils/viewerQueryScope';
import { useUserLeaderboardStats } from './useLeaderboardPrivate';
import { invalidatePredictionUserVoteCache } from './usePredictionUserVotes';
import {
  PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
  canSchedulePredictionRetry,
  getPredictionRetryDelayMs,
} from '../utils/predictionRecovery';
import type { Game, VoteTeam } from '../types/prediction';
import {
  PREDICTION_RUN_FATAL_TIMEOUT_MS,
  PREDICTION_RUN_WARNING_TIMEOUT_MS,
  getPredictionCopyKey,
  isCancelLikeError,
  mapPredictionErrorCode,
  type LoadVoteStatusOptions,
  type PredictionFlowEmitter,
  type PredictionOverlayController,
  type UserVoteRecord,
} from './predictionHookShared';
import {
  isOfflineNow,
  usePredictionRunSession,
  waitForRetryDelay,
} from './usePredictionRunSession';

type UsePredictionVoteFlowParams = {
  isAuthLoading: boolean;
  isLoggedIn: boolean;
  currentGameId: string | null;
  userVote: UserVoteRecord;
  setUserVote: React.Dispatch<React.SetStateAction<UserVoteRecord>>;
  loadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  reloadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  confirm: (options: { title: string; description?: string }) => Promise<boolean>;
};

export const usePredictionVoteFlow = ({
  isAuthLoading,
  isLoggedIn,
  currentGameId,
  userVote,
  setUserVote,
  loadVoteStatus,
  reloadVoteStatus,
  emitFlowEvent,
  showPredictionErrorOverlay,
  confirm,
}: UsePredictionVoteFlowParams) => {
  const { deductCheerPoints } = useAuthCheerActions();
  const {
    stats: currentUserStats,
    refetch: refetchUserLeaderboardStats,
  } = useUserLeaderboardStats({ enabled: isLoggedIn });
  const triggerCombo = useLeaderboardStore((state) => state.triggerCombo);

  const {
    isRunInProgress,
    setIsRunInProgress,
    isRunBannerDismissed,
    setIsRunBannerDismissed,
    runProgressMessage,
    setRunProgressMessage,
    runStartAt,
    setRunStartAt,
    runInProgressRef,
    resetNetworkRetryAttempt,
    showOfflineToastOnce,
    nextNetworkRetryAttempt,
    goToPredictionRecovery,
    setRunTimeoutStage,
    getRunProgressMessageByStage,
    getRunElapsedMs,
    resetRunProgressState,
    getNextFlowId,
    beginRunSession,
    dismissRunProgressBanner,
    resumeRunProgressBanner,
  } = usePredictionRunSession({
    isAuthLoading,
    isLoggedIn,
    currentGameId,
    loadVoteStatus,
    emitFlowEvent,
    showPredictionErrorOverlay,
  });

  const executeVote = useCallback(async (gameId: string, team: VoteTeam, game: Game) => {
    const runScope = getViewerQueryScope();
    const isRunScopeCurrent = () => isViewerQueryScopeCurrent(runScope);
    if (runScope.viewerId === null || !isLoggedIn || !isRunScopeCurrent()) return;

    if (runInProgressRef.current) {
      emitFlowEvent('onRunCancel', 'RUNNING', {
        gameId,
        stage: 'RUN_SUBMIT',
        recoverable: false,
        retryable: false,
        copyKey: 'run_timeout',
        toastKey: 'run_retry_started',
        recoveryAction: 'GO_BACK',
      });
      toast.info('현재 예측 요청이 진행 중입니다.');
      return;
    }

    const flowId = getNextFlowId(gameId, 'vote');
    const startedAt = Date.now();
    setRunStartAt(startedAt);
    runInProgressRef.current = true;
    setIsRunInProgress(true);
    setIsRunBannerDismissed(false);
    setRunProgressMessage('투표(예측) 요청을 전송하는 중입니다.');
    beginRunSession({
      scope: runScope,
      flowId,
      gameId,
      action: 'vote',
      startedAt,
      team,
    });
    emitFlowEvent('onRunStart', 'RUNNING', {
      gameId,
      flowId,
      stage: 'RUN_SUBMIT',
      recoverable: true,
      toastKey: 'run_started',
      meta: {
        team,
      },
    });

    let didTimeout = false;
    let didTimeoutFatal = false;
    const warningTimeoutId = setTimeout(() => {
      if (!isRunScopeCurrent() || !runInProgressRef.current) {
        return;
      }
      didTimeout = true;
      setRunTimeoutStage('warning');
      setRunProgressMessage(getRunProgressMessageByStage('warning'));
      emitFlowEvent('onRunTimeout', 'RUNNING', {
        gameId,
        flowId,
        errorCode: 'TIMEOUT',
        recoverable: true,
        toastKey: 'run_timeout',
        copyKey: 'timeout_hint',
        stage: 'RUN_TIMEOUT',
        elapsedMs: getRunElapsedMs(),
        recoveryAction: 'FALLBACK_SIMPLE',
        retryConfig: {
          errorCode: 'TIMEOUT',
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['FALLBACK_SIMPLE', 'GO_LIST'],
        },
        meta: {
          timeoutStage: 'warning',
        },
      });
    }, PREDICTION_RUN_WARNING_TIMEOUT_MS);

    const fatalTimeoutId = setTimeout(() => {
      if (!isRunScopeCurrent() || !runInProgressRef.current || didTimeoutFatal) {
        return;
      }
      didTimeoutFatal = true;
      setRunTimeoutStage('fatal');
      setRunProgressMessage(getRunProgressMessageByStage('fatal'));
      showPredictionErrorOverlay('TIMEOUT', {
        message: '예측 저장이 늦어지고 있습니다. 다시 시도하거나 목록으로 돌아가주세요.',
        copyKey: 'timeout_hint',
        toastKey: 'run_timeout',
        recovery: {
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['RETRY', 'FALLBACK_SIMPLE', 'GO_LIST'],
        },
        onRetry: () => {
          void executeVote(gameId, team, game);
        },
        onFallback: () => {
          toast.info('간단 모드로 진행합니다.');
        },
        onGoList: () => {
          goToPredictionRecovery({ currentDate: game.gameDate, currentGameId: gameId });
        },
      });
    }, PREDICTION_RUN_FATAL_TIMEOUT_MS);

    try {
      while (true) {
        if (!isRunScopeCurrent()) return;
        if (isOfflineNow()) {
          showOfflineToastOnce('submitVote');
          const retryAttempt = nextNetworkRetryAttempt('submitVote');
          const canRetry = canSchedulePredictionRetry(retryAttempt);
          const retryMeta = {
            requestType: 'submitVote',
            retryAttempt,
            retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
            offline: true,
          };

          if (canRetry) {
            emitFlowEvent('onRunProgress', 'RUNNING', {
              gameId,
              flowId,
              stage: 'RUN_SUBMIT',
              elapsedMs: getRunElapsedMs(),
              meta: retryMeta,
            });
            await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
            if (!isRunScopeCurrent()) return;
            continue;
          }

          emitFlowEvent('onRunFail', 'RUNNING', {
            gameId,
            flowId,
            errorCode: 'NETWORK',
            recoverable: true,
            stage: didTimeout ? 'RUN_TIMEOUT' : 'RUN_SUBMIT',
            elapsedMs: getRunElapsedMs(),
            copyKey: getPredictionCopyKey('NETWORK'),
            toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
            recoveryAction: 'RETRY',
            retryConfig: {
              errorCode: 'NETWORK',
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            meta: retryMeta,
          });
          toast.error('오프라인 상태로 투표에 실패했습니다.');
          setRunProgressMessage('예측 처리 중 오류가 발생했습니다.');
          showPredictionErrorOverlay('NETWORK', {
            message: '오프라인 상태로 투표 요청을 완료하지 못했습니다.',
            copyKey: getPredictionCopyKey('NETWORK'),
            toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
            recovery: {
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            onRetry: () => {
              void executeVote(gameId, team, game);
            },
            onGoList: () => {
              goToPredictionRecovery({ currentDate: game.gameDate, currentGameId: gameId });
            },
          });
          return;
        }

        emitFlowEvent('onRunProgress', 'RUNNING', {
          gameId,
          flowId,
          stage: 'RUN_SUBMIT',
          elapsedMs: getRunElapsedMs(),
          meta: { requestType: 'submitVote' },
        });

        try {
          await submitVote(gameId, team);
          if (!isRunScopeCurrent()) return;
          invalidatePredictionUserVoteCache();
          resetNetworkRetryAttempt('submitVote');
          break;
        } catch (error: unknown) {
          if (!isRunScopeCurrent()) return;
          if (isCancelLikeError(error)) {
            return;
          }

          const parsedError = parseError(error);
          const isNetworkFailure = (
            parsedError.type === 'NETWORK'
            || parsedError.statusCode === 0
            || isOfflineNow()
          );

          if (isNetworkFailure) {
            if (isOfflineNow()) {
              showOfflineToastOnce('submitVote');
            }
            const retryAttempt = nextNetworkRetryAttempt('submitVote');
            const canRetry = canSchedulePredictionRetry(retryAttempt);
            const retryMeta = {
              requestType: 'submitVote',
              retryAttempt,
              retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
              offline: isOfflineNow(),
            };

            if (canRetry) {
              emitFlowEvent('onRunProgress', 'RUNNING', {
                gameId,
                flowId,
                stage: 'RUN_SUBMIT',
                elapsedMs: getRunElapsedMs(),
                meta: retryMeta,
              });
              await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
              if (!isRunScopeCurrent()) return;
              continue;
            }

            emitFlowEvent('onRunFail', 'RUNNING', {
              gameId,
              flowId,
              errorCode: 'NETWORK',
              recoverable: true,
              stage: didTimeout ? 'RUN_TIMEOUT' : 'RUN_SUBMIT',
              elapsedMs: getRunElapsedMs(),
              copyKey: getPredictionCopyKey('NETWORK'),
              toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
              recoveryAction: 'RETRY',
              retryConfig: {
                errorCode: 'NETWORK',
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['RETRY', 'GO_LIST'],
              },
              meta: retryMeta,
            });
            toast.error(parsedError.message || '투표에 실패했습니다.');
            setRunProgressMessage('예측 처리 중 오류가 발생했습니다.');
            showPredictionErrorOverlay('NETWORK', {
              message: parsedError.message || '네트워크 오류로 투표 요청에 실패했습니다.',
              copyKey: getPredictionCopyKey('NETWORK'),
              toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
              recovery: {
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['RETRY', 'GO_LIST'],
              },
              onRetry: () => {
                void executeVote(gameId, team, game);
              },
              onGoList: () => {
                goToPredictionRecovery({ currentDate: game.gameDate, currentGameId: gameId });
              },
            });
            return;
          }

          const mappedErrorCode = mapPredictionErrorCode(parsedError.type);
          emitFlowEvent('onRunFail', 'RUNNING', {
            gameId,
            flowId,
            errorCode: mappedErrorCode,
            recoverable: true,
            stage: didTimeout ? 'RUN_TIMEOUT' : 'RUN_SUBMIT',
            elapsedMs: getRunElapsedMs(),
            copyKey: getPredictionCopyKey(mappedErrorCode),
            toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
            recoveryAction: 'RETRY',
            retryConfig: {
              errorCode: mappedErrorCode,
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
          });
          toast.error(parsedError.message || '투표에 실패했습니다.');
          setRunProgressMessage('예측 처리 중 오류가 발생했습니다.');
          showPredictionErrorOverlay(mappedErrorCode, {
            message: parsedError.message || '예측 요청에 실패했습니다.',
            copyKey: getPredictionCopyKey(mappedErrorCode),
            toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
            recovery: {
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            onRetry: () => {
              void executeVote(gameId, team, game);
            },
            onGoList: () => {
              goToPredictionRecovery({ currentDate: game.gameDate, currentGameId: gameId });
            },
          });
          return;
        }
      }

      if (!isRunScopeCurrent()) return;
      if (didTimeout) {
        emitFlowEvent('onRunProgress', 'RUNNING', {
          gameId,
          flowId,
          stage: 'RUN_SUCCESS',
          elapsedMs: getRunElapsedMs(),
          copyKey: 'run_complete',
          toastKey: 'run_complete',
          meta: { timeoutRecovered: true },
        });
      }

      emitFlowEvent('onRunSuccess', 'RUNNING', {
        gameId,
        flowId,
        toastKey: 'run_complete',
        stage: 'RUN_SUCCESS',
        elapsedMs: getRunElapsedMs(),
      });

      const hadExistingVote = userVote[gameId] != null;
      if (!hadExistingVote) {
        deductCheerPoints(1);
      }

      setUserVote((prev) => ({ ...prev, [gameId]: team }));
      await reloadVoteStatus(gameId, {
        source: 'manual',
        flowId,
      });
      if (!isRunScopeCurrent()) return;

      const teamName = team === 'home'
        ? getFullTeamName(game.homeTeam)
        : getFullTeamName(game.awayTeam);
      toast.success(`${teamName} 승리 예측이 저장되었습니다.`);

      const resolvedCurrentStreak = currentUserStats?.currentStreak ?? (
        isLoggedIn
          ? (await refetchUserLeaderboardStats()).data?.currentStreak ?? 0
          : 0
      );
      if (isRunScopeCurrent() && resolvedCurrentStreak > 0) {
        triggerCombo(resolvedCurrentStreak);
      }
    } catch (error: unknown) {
      if (!isRunScopeCurrent()) return;
      if (!isCancelLikeError(error)) {
        const parsedError = parseError(error);
        const mappedErrorCode = mapPredictionErrorCode(parsedError.type);
        emitFlowEvent('onRunFail', 'RUNNING', {
          gameId,
          flowId,
          errorCode: mappedErrorCode,
          recoverable: true,
          stage: didTimeout ? 'RUN_TIMEOUT' : 'RUN_SUBMIT',
          elapsedMs: getRunElapsedMs(),
          copyKey: getPredictionCopyKey(mappedErrorCode),
          toastKey: didTimeout ? 'run_timeout' : 'run_retry_started',
          recoveryAction: 'RETRY',
          retryConfig: {
            errorCode: mappedErrorCode,
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
        });
        toast.error(parsedError.message || '투표에 실패했습니다.');
        setRunProgressMessage('예측 처리 중 오류가 발생했습니다.');
      }
    } finally {
      clearTimeout(warningTimeoutId);
      clearTimeout(fatalTimeoutId);
      if (isRunScopeCurrent()) {
        resetNetworkRetryAttempt('submitVote');
        resetRunProgressState(runScope);
      }
    }
  }, [
    beginRunSession,
    emitFlowEvent,
    getNextFlowId,
    getRunElapsedMs,
    getRunProgressMessageByStage,
    goToPredictionRecovery,
    nextNetworkRetryAttempt,
    reloadVoteStatus,
    resetNetworkRetryAttempt,
    resetRunProgressState,
    setRunTimeoutStage,
    setUserVote,
    showOfflineToastOnce,
    showPredictionErrorOverlay,
    userVote,
    deductCheerPoints,
    currentUserStats?.currentStreak,
    isLoggedIn,
    refetchUserLeaderboardStats,
    triggerCombo,
  ]);

  const executeCancelVote = useCallback(async (gameId: string) => {
    const runScope = getViewerQueryScope();
    const isRunScopeCurrent = () => isViewerQueryScopeCurrent(runScope);
    if (runScope.viewerId === null || !isLoggedIn || !isRunScopeCurrent()) return;

    if (runInProgressRef.current) {
      emitFlowEvent('onRunCancel', 'RUNNING', {
        gameId,
        stage: 'RUN_SUBMIT',
        recoverable: false,
        retryable: false,
        copyKey: 'run_timeout',
        toastKey: 'run_retry_started',
        recoveryAction: 'GO_BACK',
      });
      toast.info('현재 예측 요청이 진행 중입니다.');
      return;
    }

    const flowId = getNextFlowId(gameId, 'cancel');
    const startedAt = Date.now();
    setRunStartAt(startedAt);
    runInProgressRef.current = true;
    setIsRunInProgress(true);
    setIsRunBannerDismissed(false);
    setRunProgressMessage('투표(예측) 취소 요청을 전송하는 중입니다.');
    beginRunSession({
      scope: runScope,
      flowId,
      gameId,
      action: 'cancel',
      startedAt,
    });
    emitFlowEvent('onRunCancel', 'RUNNING', {
      gameId,
      flowId,
      stage: 'RUN_SUBMIT',
      recoverable: true,
      toastKey: 'run_started',
      meta: { action: 'cancel' },
    });
    emitFlowEvent('onRunProgress', 'RUNNING', {
      gameId,
      flowId,
      stage: 'RUN_SUBMIT',
      elapsedMs: getRunElapsedMs(),
      meta: { requestType: 'cancelVote' },
    });

    try {
      while (true) {
        if (!isRunScopeCurrent()) return;
        if (isOfflineNow()) {
          showOfflineToastOnce('cancelVote');
          const retryAttempt = nextNetworkRetryAttempt('cancelVote');
          const canRetry = canSchedulePredictionRetry(retryAttempt);
          const retryMeta = {
            requestType: 'cancelVote',
            retryAttempt,
            retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
            offline: true,
          };

          if (canRetry) {
            emitFlowEvent('onRunProgress', 'RUNNING', {
              gameId,
              flowId,
              stage: 'RUN_SUBMIT',
              elapsedMs: getRunElapsedMs(),
              meta: retryMeta,
            });
            await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
            if (!isRunScopeCurrent()) return;
            continue;
          }

          emitFlowEvent('onRunFail', 'RUNNING', {
            gameId,
            flowId,
            errorCode: 'NETWORK',
            recoverable: true,
            stage: 'RUN_SUBMIT',
            elapsedMs: getRunElapsedMs(),
            copyKey: getPredictionCopyKey('NETWORK'),
            recoveryAction: 'RETRY',
            retryConfig: {
              errorCode: 'NETWORK',
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            meta: retryMeta,
          });
          toast.error('오프라인 상태로 투표 취소에 실패했습니다.');
          setRunProgressMessage('예측 취소 처리 중 오류가 발생했습니다.');
          showPredictionErrorOverlay('NETWORK', {
            message: '오프라인 상태로 투표 취소 요청을 완료하지 못했습니다.',
            copyKey: getPredictionCopyKey('NETWORK'),
            recovery: {
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            onRetry: () => {
              void executeCancelVote(gameId);
            },
            onGoList: () => {
              goToPredictionRecovery({ currentGameId: gameId });
            },
          });
          return;
        }

        try {
          await cancelVote(gameId);
          if (!isRunScopeCurrent()) return;
          invalidatePredictionUserVoteCache();
          resetNetworkRetryAttempt('cancelVote');
          break;
        } catch (error: unknown) {
          if (!isRunScopeCurrent()) return;
          if (isCancelLikeError(error)) {
            return;
          }

          const parsedError = parseError(error);
          const isNetworkFailure = (
            parsedError.type === 'NETWORK'
            || parsedError.statusCode === 0
            || isOfflineNow()
          );

          if (isNetworkFailure) {
            if (isOfflineNow()) {
              showOfflineToastOnce('cancelVote');
            }
            const retryAttempt = nextNetworkRetryAttempt('cancelVote');
            const canRetry = canSchedulePredictionRetry(retryAttempt);
            const retryMeta = {
              requestType: 'cancelVote',
              retryAttempt,
              retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
              offline: isOfflineNow(),
            };

            if (canRetry) {
              emitFlowEvent('onRunProgress', 'RUNNING', {
                gameId,
                flowId,
                stage: 'RUN_SUBMIT',
                elapsedMs: getRunElapsedMs(),
                meta: retryMeta,
              });
              await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
              if (!isRunScopeCurrent()) return;
              continue;
            }

            emitFlowEvent('onRunFail', 'RUNNING', {
              gameId,
              flowId,
              errorCode: 'NETWORK',
              recoverable: true,
              stage: 'RUN_SUBMIT',
              elapsedMs: getRunElapsedMs(),
              copyKey: getPredictionCopyKey('NETWORK'),
              recoveryAction: 'RETRY',
              retryConfig: {
                errorCode: 'NETWORK',
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['RETRY', 'GO_LIST'],
              },
              meta: retryMeta,
            });
            toast.error(parsedError.message || '투표 취소에 실패했습니다.');
            setRunProgressMessage('예측 취소 처리 중 오류가 발생했습니다.');
            showPredictionErrorOverlay('NETWORK', {
              message: parsedError.message || '네트워크 오류로 투표 취소에 실패했습니다.',
              copyKey: getPredictionCopyKey('NETWORK'),
              recovery: {
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['RETRY', 'GO_LIST'],
              },
              onRetry: () => {
                void executeCancelVote(gameId);
              },
              onGoList: () => {
                goToPredictionRecovery({ currentGameId: gameId });
              },
            });
            return;
          }

          const mappedErrorCode = mapPredictionErrorCode(parsedError.type);
          emitFlowEvent('onRunFail', 'RUNNING', {
            gameId,
            flowId,
            errorCode: mappedErrorCode,
            recoverable: true,
            stage: 'RUN_SUBMIT',
            elapsedMs: getRunElapsedMs(),
            copyKey: getPredictionCopyKey(mappedErrorCode),
            recoveryAction: 'RETRY',
            retryConfig: {
              errorCode: mappedErrorCode,
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
          });
          toast.error(parsedError.message || '투표 취소에 실패했습니다.');
          setRunProgressMessage('예측 취소 처리 중 오류가 발생했습니다.');
          showPredictionErrorOverlay(mappedErrorCode, {
            message: parsedError.message || '투표 취소에 실패했습니다.',
            copyKey: getPredictionCopyKey(mappedErrorCode),
            recovery: {
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            onRetry: () => {
              void executeCancelVote(gameId);
            },
            onGoList: () => {
              goToPredictionRecovery({ currentGameId: gameId });
            },
          });
          return;
        }
      }

      setUserVote((prev) => ({ ...prev, [gameId]: null }));
      await reloadVoteStatus(gameId, {
        source: 'manual',
        flowId,
      });
      if (!isRunScopeCurrent()) return;
      emitFlowEvent('onRunSuccess', 'RUNNING', {
        gameId,
        flowId,
        toastKey: 'run_complete',
        stage: 'RUN_SUCCESS',
        elapsedMs: getRunElapsedMs(),
      });
      toast.success('투표가 취소되었습니다.');
    } catch (error) {
      if (!isRunScopeCurrent()) return;
      if (!isCancelLikeError(error)) {
        const parsedError = parseError(error);
        toast.error(parsedError.message || '투표 취소에 실패했습니다.');
      }
    } finally {
      if (isRunScopeCurrent()) {
        resetNetworkRetryAttempt('cancelVote');
        resetRunProgressState(runScope);
      }
    }
  }, [
    beginRunSession,
    emitFlowEvent,
    getNextFlowId,
    getRunElapsedMs,
    goToPredictionRecovery,
    nextNetworkRetryAttempt,
    reloadVoteStatus,
    resetNetworkRetryAttempt,
    resetRunProgressState,
    setUserVote,
    showOfflineToastOnce,
    showPredictionErrorOverlay,
    isLoggedIn,
  ]);

  const handleVote = useCallback(async (team: VoteTeam, game: Game, isVoteOpen: boolean) => {
    const actionScope = getViewerQueryScope();
    if (actionScope.viewerId === null || !isLoggedIn || !isViewerQueryScopeCurrent(actionScope)) return;
    const gameId = game.gameId;
    emitFlowEvent('onPredictPress', 'DETAIL_EDIT', {
      gameId,
      stage: 'INPUT_VALIDATE',
      meta: {
        team,
      },
    });

    if (!isVoteOpen) {
      emitFlowEvent('onInputInvalid', 'DETAIL_EDIT', {
        gameId,
        errorCode: 'VALIDATION',
        stage: 'INPUT_VALIDATE',
        validation: [{
          fieldId: 'vote-open',
          severity: 'error',
          messageCode: 'validation_hint',
        }],
        copyKey: 'validation_hint',
        recoverable: false,
      });
      toast.error('현재는 투표할 수 없습니다.');
      return;
    }

    emitFlowEvent('onInputValid', 'DETAIL_EDIT', {
      gameId,
      stage: 'INPUT_VALIDATE',
      validation: [{
        fieldId: 'vote-open',
        severity: 'info',
        messageCode: 'detail_validate_success',
      }],
      toastKey: 'detail_validate_success',
    });

    if (userVote[gameId] && userVote[gameId] !== team) {
      const currentTeamName = userVote[gameId] === 'home'
        ? getFullTeamName(game.homeTeam)
        : getFullTeamName(game.awayTeam);
      const newTeamName = team === 'home'
        ? getFullTeamName(game.homeTeam)
        : getFullTeamName(game.awayTeam);

      const confirmed = await confirm({
        title: '투표 변경',
        description: `현재 ${currentTeamName} 승리로 투표하셨습니다.\n${newTeamName}(으)로 변경하시겠습니까?`,
      });
      if (confirmed && isViewerQueryScopeCurrent(actionScope)) {
        void executeVote(gameId, team, game);
      }
      return;
    }

    if (userVote[gameId] === team) {
      const confirmed = await confirm({
        title: '투표 취소',
        description: '투표를 취소하시겠습니까?\n\n(❗️ 주의: 사용된 포인트는 반환되지 않습니다)',
      });
      if (confirmed && isViewerQueryScopeCurrent(actionScope)) {
        void executeCancelVote(gameId);
      }
      return;
    }

    void executeVote(gameId, team, game);
  }, [confirm, emitFlowEvent, executeCancelVote, executeVote, isLoggedIn, userVote]);

  return {
    handleVote,
    isRunInProgress,
    isRunBannerDismissed,
    runProgressMessage,
    runStartAt,
    dismissRunProgressBanner,
    resumeRunProgressBanner,
  };
};
