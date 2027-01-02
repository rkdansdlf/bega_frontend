import { useCallback } from 'react';
import { toast } from 'sonner';
import { cancelVote } from '../api/prediction';
import { parseError } from '../utils/errorUtils';
import { getViewerQueryScope, isViewerQueryScopeCurrent } from '../utils/viewerQueryScope';
import { invalidatePredictionUserVoteCache } from './usePredictionUserVotes';
import {
  PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
  canSchedulePredictionRetry,
  getPredictionRetryDelayMs,
} from '../utils/predictionRecovery';
import {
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
  waitForRetryDelay,
  type PredictionRunSessionController,
} from './usePredictionRunSession';

type UsePredictionVoteCancelParams = {
  isLoggedIn: boolean;
  setUserVote: React.Dispatch<React.SetStateAction<UserVoteRecord>>;
  reloadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  runSession: PredictionRunSessionController;
};

export const usePredictionVoteCancel = ({
  isLoggedIn,
  setUserVote,
  reloadVoteStatus,
  emitFlowEvent,
  showPredictionErrorOverlay,
  runSession,
}: UsePredictionVoteCancelParams) => {
  const {
    setIsRunInProgress,
    setIsRunBannerDismissed,
    setRunProgressMessage,
    setRunStartAt,
    runInProgressRef,
    resetNetworkRetryAttempt,
    showOfflineToastOnce,
    nextNetworkRetryAttempt,
    goToPredictionRecovery,
    getRunElapsedMs,
    resetRunProgressState,
    getNextFlowId,
    beginRunSession,
  } = runSession;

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

  return {
    executeCancelVote,
  };
};
