import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchVoteStatus } from '../api/prediction';
import { buildPredictionRecoveryPath } from '../utils/predictionDeepLink';
import {
  PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
  canSchedulePredictionRetry,
  createPredictionRetryAttemptState,
  getPredictionRetryDelayMs,
  increasePredictionRetryAttempt,
  resetPredictionRetryAttempt,
  type PredictionRetryActionKey,
} from '../utils/predictionRecovery';
import { parseError } from '../utils/errorUtils';
import type { DateGames, VoteStatus } from '../types/prediction';
import {
  PREDICTION_OFFLINE_TOAST_MESSAGE,
  PREDICTION_PARTIAL_REASON_TOTAL_VOTES_MISSING,
  getPredictionCopyKey,
  isCancelLikeError,
  mapVoteStatusErrorCode,
  type LoadVoteStatusOptions,
  type PredictionFlowEmitter,
  type PredictionOverlayController,
  type PredictionPartialReason,
  type VoteRequestState,
} from './predictionHookShared';

type UsePredictionVoteStatusParams = {
  allDatesData: DateGames[];
  currentDateIndex: number;
  currentGameId: string | null;
  getCurrentGameId: () => string | null;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  shouldLoadCurrentGameData: boolean;
};

const isOfflineNow = (): boolean => {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return navigator.onLine === false;
};

const waitForRetryDelay = (ms: number) => {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
};

export const usePredictionVoteStatus = ({
  allDatesData,
  currentDateIndex,
  currentGameId,
  getCurrentGameId,
  emitFlowEvent,
  showPredictionErrorOverlay,
  shouldLoadCurrentGameData,
}: UsePredictionVoteStatusParams) => {
  const [votes, setVotes] = useState<{ [key: string]: VoteStatus }>({});
  const [voteStatusState, setVoteStatusState] = useState<{ [key: string]: VoteRequestState }>({});
  const [partialReasonsByGameId, setPartialReasonsByGameId] = useState<Record<string, PredictionPartialReason | null>>({});

  const voteStatusRequestRef = useRef(0);
  const voteStatusAbortRef = useRef<AbortController | null>(null);
  const retryAttemptRef = useRef(createPredictionRetryAttemptState());
  const offlineToastShownRef = useRef<Record<PredictionRetryActionKey, boolean>>({
    submitVote: false,
    cancelVote: false,
    voteStatus: false,
  });

  const currentDateVoteState = currentGameId ? voteStatusState[currentGameId] : null;
  const voteStatusError = currentDateVoteState?.error || null;
  const voteStatusLoading = currentDateVoteState?.status === 'loading';
  const currentVotePartialReason = currentGameId ? partialReasonsByGameId[currentGameId] ?? null : null;
  const isCurrentVotePartial = Boolean(currentVotePartialReason);

  const goToPredictionRecovery = useCallback((options?: {
    currentDate?: string | null;
    currentGameId?: string | null;
  }) => {
    if (typeof window === 'undefined') {
      return;
    }

    window.location.href = buildPredictionRecoveryPath({
      currentDate: options?.currentDate ?? allDatesData[currentDateIndex]?.date ?? null,
      currentGameId: options?.currentGameId ?? getCurrentGameId(),
    });
  }, [allDatesData, currentDateIndex, getCurrentGameId]);

  const resetNetworkRetryAttempt = useCallback((actionKey: PredictionRetryActionKey) => {
    resetPredictionRetryAttempt(retryAttemptRef.current, actionKey);
    offlineToastShownRef.current[actionKey] = false;
  }, []);

  const showOfflineToastOnce = useCallback((actionKey: PredictionRetryActionKey) => {
    if (offlineToastShownRef.current[actionKey]) {
      return;
    }
    offlineToastShownRef.current[actionKey] = true;
    toast.error(PREDICTION_OFFLINE_TOAST_MESSAGE);
  }, []);

  const nextNetworkRetryAttempt = useCallback((actionKey: PredictionRetryActionKey) => {
    return increasePredictionRetryAttempt(retryAttemptRef.current, actionKey);
  }, []);

  const loadVoteStatus = useCallback(async (
    gameId: string,
    options: LoadVoteStatusOptions = {}
  ): Promise<boolean> => {
    const source = options.source ?? 'auto';
    const requestId = ++voteStatusRequestRef.current;

    if (voteStatusAbortRef.current) {
      voteStatusAbortRef.current.abort();
    }

    const abortController = new AbortController();
    voteStatusAbortRef.current = abortController;

    setVoteStatusState((prev) => ({
      ...prev,
      [gameId]: {
        status: 'loading',
      },
    }));
    emitFlowEvent('onRunProgress', 'RUNNING', {
      gameId,
      flowId: options.flowId,
      meta: {
        requestType: 'voteStatus',
        requestId,
        source,
        restoredFromSession: options.restoredFromSession === true,
      },
      stage: 'RUN_POLL',
    });

    while (true) {
      if (requestId !== voteStatusRequestRef.current || abortController.signal.aborted) {
        return false;
      }

      if (isOfflineNow()) {
        showOfflineToastOnce('voteStatus');
        const retryAttempt = nextNetworkRetryAttempt('voteStatus');
        const canRetry = canSchedulePredictionRetry(retryAttempt);
        const retryMeta = {
          requestType: 'voteStatus',
          requestId,
          source,
          retryAttempt,
          retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
          offline: true,
          restoredFromSession: options.restoredFromSession === true,
        };

        if (canRetry) {
          await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
          emitFlowEvent('onRunProgress', 'RUNNING', {
            gameId,
            flowId: options.flowId,
            stage: 'RUN_POLL',
            meta: retryMeta,
          });
          continue;
        }

        const errorMessage = '오프라인 상태로 투표 집계 조회를 완료하지 못했습니다.';
        setVoteStatusState((prev) => ({
          ...prev,
          [gameId]: {
            status: 'error',
            error: errorMessage,
          },
        }));
        emitFlowEvent('onRunFail', 'RUNNING', {
          gameId,
          flowId: options.flowId,
          errorCode: 'NETWORK',
          recoverable: true,
          copyKey: getPredictionCopyKey('NETWORK'),
          stage: 'RUN_POLL',
          retryConfig: {
            errorCode: 'NETWORK',
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          recoveryAction: 'RETRY',
          meta: retryMeta,
        });
        showPredictionErrorOverlay('NETWORK', {
          message: errorMessage,
          copyKey: getPredictionCopyKey('NETWORK'),
          recovery: {
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          onRetry: () => {
            void loadVoteStatus(gameId, {
              source: 'overlay',
              flowId: options.flowId,
              restoredFromSession: options.restoredFromSession,
            });
          },
          onGoList: () => {
            goToPredictionRecovery({ currentGameId: gameId });
          },
        });
        return false;
      }

      try {
        const status = await fetchVoteStatus(gameId, { signal: abortController.signal });

        if (requestId !== voteStatusRequestRef.current || abortController.signal.aborted) {
          return false;
        }

        if (status.ok) {
          resetNetworkRetryAttempt('voteStatus');
          const partialReason = status.data.totalVotes == null
            ? PREDICTION_PARTIAL_REASON_TOTAL_VOTES_MISSING
            : null;
          setVotes((prev) => ({
            ...prev,
            [gameId]: {
              home: status.data.homeVotes,
              away: status.data.awayVotes,
            },
          }));
          setVoteStatusState((prev) => ({
            ...prev,
            [gameId]: { status: 'ready' },
          }));
          setPartialReasonsByGameId((prev) => ({
            ...prev,
            [gameId]: partialReason,
          }));
          emitFlowEvent('onResultSuccess', 'RESULT', {
            gameId,
            flowId: options.flowId,
            recoverable: true,
            toastKey: 'run_complete',
            stage: 'RESULT_SUCCESS',
            meta: {
              source,
              restoredFromSession: options.restoredFromSession === true,
            },
          });
          if (partialReason) {
            emitFlowEvent('onResultPartial', 'RESULT', {
              gameId,
              flowId: options.flowId,
              errorCode: 'PARTIAL_DATA',
              recoverable: true,
              copyKey: 'render_fallback_message',
              toastKey: 'result_partial',
              stage: 'RESULT_PARTIAL',
              retryConfig: {
                errorCode: 'PARTIAL_DATA',
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['RETRY', 'GO_LIST'],
              },
              meta: {
                partialReason,
                source,
                restoredFromSession: options.restoredFromSession === true,
              },
            });
          }
          return true;
        }

        if (abortController.signal.aborted) {
          return false;
        }

        const errorCode = mapVoteStatusErrorCode(status.error.status);
        const errorMessage = status.error.message;
        const isNetworkFailure = (
          errorCode === 'NETWORK'
          || status.error.status === 0
          || isOfflineNow()
        );

        if (isNetworkFailure) {
          const retryAttempt = nextNetworkRetryAttempt('voteStatus');
          const canRetry = canSchedulePredictionRetry(retryAttempt);
          const retryMeta = {
            requestType: 'voteStatus',
            requestId,
            source,
            retryAttempt,
            retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
            offline: isOfflineNow(),
            restoredFromSession: options.restoredFromSession === true,
          };

          if (canRetry) {
            await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
            emitFlowEvent('onRunProgress', 'RUNNING', {
              gameId,
              flowId: options.flowId,
              stage: 'RUN_POLL',
              meta: retryMeta,
            });
            continue;
          }
        }

        setVoteStatusState((prev) => ({
          ...prev,
          [gameId]: {
            status: 'error',
            error: errorMessage,
          },
        }));
        emitFlowEvent('onRunFail', 'RUNNING', {
          gameId,
          flowId: options.flowId,
          errorCode,
          recoverable: true,
          copyKey: getPredictionCopyKey(errorCode),
          stage: 'RUN_POLL',
          retryConfig: {
            errorCode,
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          recoveryAction: 'RETRY',
        });
        showPredictionErrorOverlay(errorCode, {
          message: errorMessage,
          copyKey: getPredictionCopyKey(errorCode),
          recovery: {
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          onRetry: () => {
            void loadVoteStatus(gameId, {
              source: 'overlay',
              flowId: options.flowId,
              restoredFromSession: options.restoredFromSession,
            });
          },
          onGoList: () => {
            goToPredictionRecovery({ currentGameId: gameId });
          },
        });
        return false;
      } catch (error: unknown) {
        if (requestId !== voteStatusRequestRef.current || abortController.signal.aborted) {
          return false;
        }
        if (isCancelLikeError(error)) {
          return false;
        }

        const parsedError = parseError(error);
        const errorCode = mapVoteStatusErrorCode(parsedError.statusCode);
        const isNetworkFailure = (
          parsedError.type === 'NETWORK'
          || parsedError.statusCode === 0
          || errorCode === 'NETWORK'
          || isOfflineNow()
        );
        const errorMessage = parsedError.message || '투표 집계 조회에 실패했습니다.';

        if (isNetworkFailure) {
          if (isOfflineNow()) {
            showOfflineToastOnce('voteStatus');
          }

          const retryAttempt = nextNetworkRetryAttempt('voteStatus');
          const canRetry = canSchedulePredictionRetry(retryAttempt);
          const retryMeta = {
            requestType: 'voteStatus',
            requestId,
            source,
            retryAttempt,
            retryMax: PREDICTION_NETWORK_RETRY_MAX_ATTEMPTS,
            offline: isOfflineNow(),
            restoredFromSession: options.restoredFromSession === true,
          };

          if (canRetry) {
            await waitForRetryDelay(getPredictionRetryDelayMs(retryAttempt));
            emitFlowEvent('onRunProgress', 'RUNNING', {
              gameId,
              flowId: options.flowId,
              stage: 'RUN_POLL',
              meta: retryMeta,
            });
            continue;
          }

          setVoteStatusState((prev) => ({
            ...prev,
            [gameId]: {
              status: 'error',
              error: errorMessage,
            },
          }));
          emitFlowEvent('onRunFail', 'RUNNING', {
            gameId,
            flowId: options.flowId,
            errorCode: 'NETWORK',
            recoverable: true,
            copyKey: getPredictionCopyKey('NETWORK'),
            stage: 'RUN_POLL',
            retryConfig: {
              errorCode: 'NETWORK',
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            recoveryAction: 'RETRY',
            meta: retryMeta,
          });
          showPredictionErrorOverlay('NETWORK', {
            message: errorMessage,
            copyKey: getPredictionCopyKey('NETWORK'),
            recovery: {
              recoverable: true,
              retryEnabled: true,
              keepDraft: true,
              actionPriorityOrder: ['RETRY', 'GO_LIST'],
            },
            onRetry: () => {
              void loadVoteStatus(gameId, {
                source: 'overlay',
                flowId: options.flowId,
                restoredFromSession: options.restoredFromSession,
              });
            },
            onGoList: () => {
              goToPredictionRecovery({ currentGameId: gameId });
            },
          });
          return false;
        }

        setVoteStatusState((prev) => ({
          ...prev,
          [gameId]: {
            status: 'error',
            error: errorMessage,
          },
        }));
        emitFlowEvent('onRunFail', 'RUNNING', {
          gameId,
          flowId: options.flowId,
          errorCode,
          recoverable: true,
          copyKey: getPredictionCopyKey(errorCode),
          stage: 'RUN_POLL',
          retryConfig: {
            errorCode,
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          recoveryAction: 'RETRY',
        });
        showPredictionErrorOverlay(errorCode, {
          message: errorMessage,
          copyKey: getPredictionCopyKey(errorCode),
          recovery: {
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
          onRetry: () => {
            void loadVoteStatus(gameId, {
              source: 'overlay',
              flowId: options.flowId,
              restoredFromSession: options.restoredFromSession,
            });
          },
          onGoList: () => {
            goToPredictionRecovery({ currentGameId: gameId });
          },
        });
        return false;
      }
    }
  }, [
    emitFlowEvent,
    goToPredictionRecovery,
    nextNetworkRetryAttempt,
    resetNetworkRetryAttempt,
    showOfflineToastOnce,
    showPredictionErrorOverlay,
  ]);

  const reloadVoteStatus = useCallback(async (
    gameId: string,
    options: LoadVoteStatusOptions = {}
  ) => {
    return loadVoteStatus(gameId, {
      source: options.source ?? 'manual',
      emitRetryEvent: options.emitRetryEvent,
      flowId: options.flowId,
      restoredFromSession: options.restoredFromSession,
    });
  }, [loadVoteStatus]);

  const reloadCurrentVoteStatus = useCallback((
    options: {
      emitRetryEvent?: boolean;
      source?: LoadVoteStatusOptions['source'];
      flowId?: string;
      restoredFromSession?: boolean;
    } = {}
  ) => {
    const nextCurrentGameId = getCurrentGameId();
    if (!nextCurrentGameId) {
      return;
    }

    if (options.emitRetryEvent !== false) {
      emitFlowEvent('onErrorOverlayRetry', 'ERROR', {
        gameId: nextCurrentGameId,
        recoveryAction: 'RETRY',
      });
    }
    setVoteStatusState((prev) => ({
      ...prev,
      [nextCurrentGameId]: { status: 'idle' },
    }));
    void loadVoteStatus(nextCurrentGameId, {
      source: options.source ?? 'manual',
      flowId: options.flowId,
      restoredFromSession: options.restoredFromSession,
    });
  }, [emitFlowEvent, getCurrentGameId, loadVoteStatus]);

  const primeVoteStatus = useCallback((
    gameId: string,
    status: { homeVotes?: number | null; awayVotes?: number | null; totalVotes?: number | null }
  ) => {
    const homeVotes = Math.max(0, Number(status.homeVotes ?? 0) || 0);
    const awayVotes = Math.max(0, Number(status.awayVotes ?? 0) || 0);
    const partialReason = status.totalVotes == null
      ? PREDICTION_PARTIAL_REASON_TOTAL_VOTES_MISSING
      : null;

    setVotes((prev) => ({
      ...prev,
      [gameId]: {
        home: homeVotes,
        away: awayVotes,
      },
    }));
    setVoteStatusState((prev) => ({
      ...prev,
      [gameId]: {
        status: 'ready',
      },
    }));
    setPartialReasonsByGameId((prev) => ({
      ...prev,
      [gameId]: partialReason,
    }));
  }, []);

  const primeVoteStatusError = useCallback((gameId: string, message: string) => {
    setVoteStatusState((prev) => ({
      ...prev,
      [gameId]: {
        status: 'error',
        error: message,
      },
    }));
  }, []);

  useEffect(() => {
    if (!currentGameId || !shouldLoadCurrentGameData) {
      return;
    }

    const activeState = voteStatusState[currentGameId];
    if (!activeState || activeState.status === 'idle') {
      void loadVoteStatus(currentGameId);
    }
  }, [currentGameId, loadVoteStatus, shouldLoadCurrentGameData, voteStatusState]);

  useEffect(() => {
    return () => {
      if (voteStatusAbortRef.current) {
        voteStatusAbortRef.current.abort();
        voteStatusAbortRef.current = null;
      }
    };
  }, []);

  return {
    votes,
    voteStatusState,
    voteStatusError,
    voteStatusLoading,
    isCurrentVotePartial,
    currentVotePartialReason,
    loadVoteStatus,
    reloadVoteStatus,
    reloadCurrentVoteStatus,
    setVoteStatusState,
    primeVoteStatus,
    primeVoteStatusError,
  };
};
