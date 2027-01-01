import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchGameDetail, fetchGameLiveRelaySnapshot, fetchGameLiveSnapshot } from '../api/prediction';
import { parseError } from '../utils/errorUtils';
import type { DateGames, Game, GameDetail } from '../types/prediction';
import {
  LIVE_GAME_EVENT_LIMIT,
  LIVE_GAME_POLL_INTERVAL_MS,
  LIVE_RELAY_EVENT_LIMIT,
  mergeGameDetailLiveStatusError,
  mergeGameDetailRelayError,
  mergeGameDetailWithRelaySnapshot,
  mergeGameDetailWithLiveSnapshot,
  shouldStartPredictionLivePolling,
} from '../utils/liveGame';
import { schedulePredictionPostPaintIdleWork } from '../utils/predictionDeferredWork';
import {
  getPredictionCopyKey,
  hasRenderableGameDetail,
  hasInningScoreData,
  isCancelLikeError,
  mapPredictionErrorCode,
  type GameDetailRequestState,
  type PredictionFlowEmitter,
  type PredictionOverlayController,
} from './predictionHookShared';
import { usePredictionVoteStatus } from './usePredictionVoteStatus';

type UsePredictionGameDataParams = {
  allDatesData: DateGames[];
  currentDateIndex: number;
  selectedGame: number;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  shouldLoadCurrentGameData?: boolean;
};

const PREDICTION_DETAIL_LOADING_TOAST_ID = 'prediction-detail-loading';
const PREDICTION_DETAIL_LOADING_TOAST_DELAY_MS = 300;

export const usePredictionGameData = ({
  allDatesData,
  currentDateIndex,
  selectedGame,
  emitFlowEvent,
  showPredictionErrorOverlay,
  shouldLoadCurrentGameData = true,
}: UsePredictionGameDataParams) => {
  const [gameDetails, setGameDetails] = useState<{ [key: string]: GameDetailRequestState }>({});

  const detailRequestRef = useRef(0);
  const detailAbortRef = useRef<AbortController | null>(null);
  const liveSnapshotInFlightRef = useRef(false);
  const liveSnapshotAbortRef = useRef<AbortController | null>(null);
  const liveRelayInFlightRef = useRef(false);
  const liveRelayAbortRef = useRef<AbortController | null>(null);
  const liveRelayManualDataSuppressedRef = useRef<Set<string>>(new Set());
  const gameDetailsRef = useRef(gameDetails);
  const detailLoadingToastTimerRef = useRef<number | null>(null);
  const detailLoadingToastVisibleRef = useRef(false);
  const detailLoadingToastRequestRef = useRef<number | null>(null);

  const currentGame = allDatesData[currentDateIndex]?.games[selectedGame] || null;
  const currentGameRef = useRef<Game | null>(currentGame);
  const currentGameId = currentGame?.gameId || null;
  const currentGameDetailState = currentGameId ? gameDetails[currentGameId] : null;
  const currentGameDetail = currentGameDetailState?.data ?? null;
  const currentGameDetailReady = currentGameDetailState?.status === 'ready';
  const shouldStartCurrentLivePolling = shouldStartPredictionLivePolling(
    currentGame,
    currentGameDetail,
    currentGameDetailReady,
  );
  const currentGameDetailLoading = currentGameDetailState?.status === 'loading';
  const currentGameDetailRefreshing = currentGameDetailState?.isBackgroundRefreshing === true;
  const currentGameDetailHasRenderableData = hasRenderableGameDetail(currentGameDetailState);
  const currentGameDetailError = currentGameDetailState?.error || null;
  const currentGameDetailErrorCode = currentGameDetailState?.errorCode || null;

  const resolveLivePollingSuppressionKey = useCallback((gameId: string, fallbackGame?: Game | null) => {
    const detail = gameDetailsRef.current[gameId]?.data ?? null;
    const gameDate = detail?.gameDate || fallbackGame?.gameDate || 'unknown';
    return `${gameId}|${gameDate}`;
  }, []);

  const isLiveRelayPollingSuppressed = useCallback((gameId: string, fallbackGame?: Game | null) => (
    liveRelayManualDataSuppressedRef.current.has(resolveLivePollingSuppressionKey(gameId, fallbackGame))
  ), [resolveLivePollingSuppressionKey]);

  const suppressLiveRelayPollingForManualData = useCallback((gameId: string, fallbackGame?: Game | null) => {
    liveRelayManualDataSuppressedRef.current.add(resolveLivePollingSuppressionKey(gameId, fallbackGame));
  }, [resolveLivePollingSuppressionKey]);

  useEffect(() => {
    gameDetailsRef.current = gameDetails;
  }, [gameDetails]);

  useEffect(() => {
    currentGameRef.current = currentGame;
  }, [currentGame]);

  const getCurrentGameId = useCallback(() => {
    const nextDateGames = allDatesData[currentDateIndex]?.games || [];
    return nextDateGames[selectedGame]?.gameId || null;
  }, [allDatesData, currentDateIndex, selectedGame]);

  const {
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
  } = usePredictionVoteStatus({
    allDatesData,
    currentDateIndex,
    currentGameId,
    getCurrentGameId,
    emitFlowEvent,
    showPredictionErrorOverlay,
    shouldLoadCurrentGameData,
  });

  const clearPredictionDetailLoadingToastTimer = useCallback((requestId?: number) => {
    if (requestId != null && detailLoadingToastRequestRef.current !== requestId) {
      return;
    }
    if (detailLoadingToastTimerRef.current == null) {
      return;
    }
    window.clearTimeout(detailLoadingToastTimerRef.current);
    detailLoadingToastTimerRef.current = null;
  }, []);

  const dismissPredictionDetailLoadingToast = useCallback((requestId?: number) => {
    if (requestId != null && detailLoadingToastRequestRef.current !== requestId) {
      return;
    }
    clearPredictionDetailLoadingToastTimer(requestId);
    if (!detailLoadingToastVisibleRef.current) {
      detailLoadingToastRequestRef.current = null;
      return;
    }
    toast.dismiss(PREDICTION_DETAIL_LOADING_TOAST_ID);
    detailLoadingToastVisibleRef.current = false;
    detailLoadingToastRequestRef.current = null;
  }, [clearPredictionDetailLoadingToastTimer]);

  const schedulePredictionDetailLoadingToast = useCallback(() => {
    clearPredictionDetailLoadingToastTimer();
    if (detailLoadingToastVisibleRef.current) {
      toast.dismiss(PREDICTION_DETAIL_LOADING_TOAST_ID);
      detailLoadingToastVisibleRef.current = false;
    }
    const toastRequestId = detailRequestRef.current;
    detailLoadingToastRequestRef.current = toastRequestId;
    if (typeof window === 'undefined') {
      return;
    }
    detailLoadingToastTimerRef.current = window.setTimeout(() => {
      if (detailLoadingToastRequestRef.current !== toastRequestId) {
        return;
      }
      detailLoadingToastTimerRef.current = null;
      detailLoadingToastVisibleRef.current = true;
      toast.loading('경기 상세 정보를 불러오는 중입니다.', {
        id: PREDICTION_DETAIL_LOADING_TOAST_ID,
        duration: Number.POSITIVE_INFINITY,
        });
    }, PREDICTION_DETAIL_LOADING_TOAST_DELAY_MS);
  }, [clearPredictionDetailLoadingToastTimer]);

  useEffect(() => () => {
    clearPredictionDetailLoadingToastTimer();
    toast.dismiss(PREDICTION_DETAIL_LOADING_TOAST_ID);
  }, [clearPredictionDetailLoadingToastTimer]);

  const loadGameDetail = useCallback(async (
    gameId: string,
    requestId: number,
    signal?: AbortSignal,
    options: { backgroundRefresh?: boolean; showLoadingToast?: boolean } = {}
  ) => {
    const backgroundRefresh = options.backgroundRefresh === true;
    if (!backgroundRefresh) {
      schedulePredictionDetailLoadingToast();
    } else if (options.showLoadingToast === true) {
      schedulePredictionDetailLoadingToast();
    }
    emitFlowEvent('onRunProgress', 'RUNNING', {
      gameId,
      meta: { requestType: 'gameDetail', requestId },
      stage: 'RUN_POLL',
    });

    setGameDetails((prev) => {
      const previousState = prev[gameId];
      if (backgroundRefresh && previousState?.data != null) {
        return {
          ...prev,
          [gameId]: {
            ...previousState,
            status: 'ready',
            error: undefined,
            errorCode: undefined,
            isSeeded: false,
            isBackgroundRefreshing: true,
            hasRenderableData: true,
          },
        };
      }

      return {
        ...prev,
        [gameId]: {
          status: 'loading',
          data: previousState?.data ?? null,
          error: undefined,
          errorCode: undefined,
          isSeeded: false,
          isBackgroundRefreshing: false,
          hasRenderableData: hasRenderableGameDetail(previousState),
        },
      };
    });

    try {
      const detail = await fetchGameDetail(gameId, { signal });
      if (requestId !== detailRequestRef.current) {
        dismissPredictionDetailLoadingToast(requestId);
        return;
      }
      const fallbackGame = currentGameRef.current?.gameId === gameId ? currentGameRef.current : null;
      let detailForCommit = detail;
      if (shouldStartPredictionLivePolling(fallbackGame, detail, true)) {
        try {
          const snapshot = await fetchGameLiveSnapshot(gameId, {
            limit: LIVE_GAME_EVENT_LIMIT,
            signal,
          });
          detailForCommit = mergeGameDetailWithLiveSnapshot(detail, snapshot, fallbackGame);
        } catch (liveError) {
          if (isCancelLikeError(liveError)) {
            dismissPredictionDetailLoadingToast(requestId);
            return;
          }
          const parsedLiveError = parseError(liveError);
          const liveErrorMessage = parsedLiveError.responseCode === 'MANUAL_BASEBALL_DATA_REQUIRED'
            ? '실시간 점수 데이터 준비가 필요합니다.'
            : '실시간 점수 갱신에 실패했습니다.';
          detailForCommit = mergeGameDetailLiveStatusError(
            detail,
            liveErrorMessage,
            fallbackGame,
            parsedLiveError.responseCode ?? null,
          ) ?? detail;
        }
      }
      if (requestId !== detailRequestRef.current) {
        dismissPredictionDetailLoadingToast(requestId);
        return;
      }
      dismissPredictionDetailLoadingToast();
      setGameDetails((prev) => ({
        ...prev,
        [gameId]: {
          status: 'ready',
          data: detailForCommit,
          error: undefined,
          errorCode: undefined,
          isSeeded: false,
          isBackgroundRefreshing: false,
          hasRenderableData: true,
        },
      }));
      emitFlowEvent('onResultSuccess', 'RESULT', {
        gameId,
      });
    } catch (error: unknown) {
      if (requestId !== detailRequestRef.current || isCancelLikeError(error)) {
        dismissPredictionDetailLoadingToast(requestId);
        return;
      }

      const parsedError = parseError(error);
      const mappedErrorCode = mapPredictionErrorCode(parsedError.type, parsedError.responseCode);
      if (backgroundRefresh) {
        dismissPredictionDetailLoadingToast();
        setGameDetails((prev) => {
          const previousState = prev[gameId];
          if (previousState?.data != null) {
            return {
              ...prev,
              [gameId]: {
                ...previousState,
                status: 'ready',
                error: parsedError.message || '경기 상세를 불러오지 못했습니다.',
                errorCode: parsedError.responseCode,
                isSeeded: false,
                isBackgroundRefreshing: false,
                hasRenderableData: true,
              },
            };
          }

          return {
            ...prev,
            [gameId]: {
              ...previousState,
              status: 'error',
              data: previousState?.data ?? null,
              error: parsedError.message || '경기 상세를 불러오지 못했습니다.',
              errorCode: parsedError.responseCode,
              isSeeded: false,
              isBackgroundRefreshing: false,
              hasRenderableData: hasRenderableGameDetail(previousState),
            },
          };
        });
        return;
      }

      setGameDetails((prev) => ({
        ...prev,
        [gameId]: {
          status: 'error',
          data: prev[gameId]?.data ?? null,
          error: parsedError.message || '경기 상세를 불러오지 못했습니다.',
          errorCode: parsedError.responseCode,
          isBackgroundRefreshing: false,
          hasRenderableData: hasRenderableGameDetail(prev[gameId]),
        },
      }));
      emitFlowEvent('onResultRenderFail', 'ERROR', {
        gameId,
        errorCode: mappedErrorCode,
        recoverable: true,
        copyKey: getPredictionCopyKey(mappedErrorCode),
        stage: 'RENDER_FAIL',
        retryConfig: {
          errorCode: mappedErrorCode,
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['RETRY', 'GO_LIST'],
        },
        meta: {
          requestType: 'gameDetail',
          requestId,
          fallbackShown: true,
        },
      });
      clearPredictionDetailLoadingToastTimer();
      detailLoadingToastVisibleRef.current = false;
      detailLoadingToastRequestRef.current = null;
      toast.error(parsedError.message || '경기 상세를 불러오지 못했습니다.', {
        id: PREDICTION_DETAIL_LOADING_TOAST_ID,
      });
    }
  }, [
    clearPredictionDetailLoadingToastTimer,
    dismissPredictionDetailLoadingToast,
    emitFlowEvent,
    schedulePredictionDetailLoadingToast,
  ]);

  const loadLiveSnapshot = useCallback(async (gameId: string, fallbackGame?: Game | null): Promise<boolean> => {
    if (liveSnapshotInFlightRef.current) {
      return true;
    }

    liveSnapshotInFlightRef.current = true;
    const abortController = new AbortController();
    liveSnapshotAbortRef.current = abortController;
    const previousDetail = gameDetailsRef.current[gameId]?.data ?? null;
    try {
      const snapshot = await fetchGameLiveSnapshot(gameId, {
        afterSeq: previousDetail?.liveLastEventSeq ?? null,
        limit: LIVE_GAME_EVENT_LIMIT,
        signal: abortController.signal,
      });
      setGameDetails((prev) => {
        const previousState = prev[gameId];
        const mergedDetail = mergeGameDetailWithLiveSnapshot(
          previousState?.data ?? null,
          snapshot,
          fallbackGame ?? currentGameRef.current,
        );
        const status = previousState?.status === 'loading' && previousState.data == null
          ? 'loading'
          : 'ready';
        return {
          ...prev,
          [gameId]: {
            status,
            data: mergedDetail,
            error: previousState?.error,
            errorCode: previousState?.errorCode,
            isSeeded: previousState?.isSeeded ?? false,
            isBackgroundRefreshing: previousState?.isBackgroundRefreshing ?? false,
            hasRenderableData: true,
          },
        };
      });
    } catch (error) {
      if (isCancelLikeError(error)) {
        return true;
      }
      const parsedError = parseError(error);
      const liveErrorMessage = parsedError.responseCode === 'MANUAL_BASEBALL_DATA_REQUIRED'
        ? '실시간 점수 데이터 준비가 필요합니다.'
        : '실시간 점수 갱신에 실패했습니다.';
      setGameDetails((prev) => {
        const previousState = prev[gameId];
        const mergedDetail = mergeGameDetailLiveStatusError(
          previousState?.data ?? null,
          liveErrorMessage,
          fallbackGame ?? currentGameRef.current,
          parsedError.responseCode ?? null,
        );
        if (!mergedDetail) {
          return prev;
        }
        return {
          ...prev,
          [gameId]: {
            status: previousState?.status ?? 'ready',
            data: mergedDetail,
            error: previousState?.error,
            errorCode: previousState?.errorCode,
            isSeeded: previousState?.isSeeded ?? false,
            isBackgroundRefreshing: previousState?.isBackgroundRefreshing ?? false,
            hasRenderableData: true,
          },
        };
      });
    } finally {
      if (liveSnapshotAbortRef.current === abortController) {
        liveSnapshotAbortRef.current = null;
      }
      liveSnapshotInFlightRef.current = false;
    }
    return true;
  }, []);

  const loadLiveRelaySnapshot = useCallback(async (gameId: string, fallbackGame?: Game | null): Promise<boolean> => {
    if (liveRelayInFlightRef.current) {
      return true;
    }

    liveRelayInFlightRef.current = true;
    const abortController = new AbortController();
    liveRelayAbortRef.current = abortController;
    const previousDetail = gameDetailsRef.current[gameId]?.data ?? null;
    let shouldContinuePolling = true;
    try {
      const snapshot = await fetchGameLiveRelaySnapshot(gameId, {
        afterId: previousDetail?.liveLastRelayId ?? null,
        limit: LIVE_RELAY_EVENT_LIMIT,
        signal: abortController.signal,
      });
      setGameDetails((prev) => {
        const previousState = prev[gameId];
        const mergedDetail = mergeGameDetailWithRelaySnapshot(
          previousState?.data ?? null,
          snapshot,
          fallbackGame ?? currentGameRef.current,
        );
        const status = previousState?.status === 'loading' && previousState.data == null
          ? 'loading'
          : 'ready';
        return {
          ...prev,
          [gameId]: {
            status,
            data: mergedDetail,
            error: previousState?.error,
            errorCode: previousState?.errorCode,
            isSeeded: previousState?.isSeeded ?? false,
            isBackgroundRefreshing: previousState?.isBackgroundRefreshing ?? false,
            hasRenderableData: true,
          },
        };
      });
    } catch (error) {
      if (isCancelLikeError(error)) {
        return true;
      }
      const parsedError = parseError(error);
      if (parsedError.responseCode === 'MANUAL_BASEBALL_DATA_REQUIRED') {
        suppressLiveRelayPollingForManualData(gameId, fallbackGame ?? currentGameRef.current);
        shouldContinuePolling = false;
      }
      const relayErrorMessage = parsedError.responseCode === 'MANUAL_BASEBALL_DATA_REQUIRED'
        ? '문자중계 데이터 준비가 필요합니다.'
        : '문자중계 갱신에 실패했습니다.';
      setGameDetails((prev) => {
        const previousState = prev[gameId];
        const mergedDetail = mergeGameDetailRelayError(
          previousState?.data ?? null,
          relayErrorMessage,
          fallbackGame ?? currentGameRef.current,
          parsedError.responseCode ?? null,
        );
        if (!mergedDetail) {
          return prev;
        }
        return {
          ...prev,
          [gameId]: {
            status: previousState?.status ?? 'ready',
            data: mergedDetail,
            error: previousState?.error,
            errorCode: previousState?.errorCode,
            isSeeded: previousState?.isSeeded ?? false,
            isBackgroundRefreshing: previousState?.isBackgroundRefreshing ?? false,
            hasRenderableData: true,
          },
        };
      });
    } finally {
      if (liveRelayAbortRef.current === abortController) {
        liveRelayAbortRef.current = null;
      }
      liveRelayInFlightRef.current = false;
    }
    return shouldContinuePolling;
  }, [suppressLiveRelayPollingForManualData]);

  const reloadCurrentGameDetail = useCallback((
    options: {
      emitRetryEvent?: boolean;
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
        toastKey: 'run_retry_started',
      });
    }
    const hasExistingData = hasRenderableGameDetail(gameDetails[nextCurrentGameId]);
    setGameDetails((prev) => ({
      ...prev,
      [nextCurrentGameId]: {
        status: hasExistingData ? 'ready' : 'idle',
        data: prev[nextCurrentGameId]?.data ?? null,
        error: undefined,
        errorCode: undefined,
        isSeeded: false,
        isBackgroundRefreshing: hasExistingData,
        hasRenderableData: hasRenderableGameDetail(prev[nextCurrentGameId]),
      },
    }));
    const requestId = ++detailRequestRef.current;
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
    }
    const abortController = new AbortController();
    detailAbortRef.current = abortController;
    void loadGameDetail(nextCurrentGameId, requestId, abortController.signal, {
      backgroundRefresh: hasExistingData,
      showLoadingToast: options.emitRetryEvent !== false,
    });
  }, [emitFlowEvent, gameDetails, getCurrentGameId, loadGameDetail]);

  const primeGameDetail = useCallback((
    gameId: string,
    detail: GameDetail,
    options: { isSeeded?: boolean } = {}
  ) => {
    setGameDetails((prev) => ({
      ...prev,
      [gameId]: {
        status: 'ready',
        data: detail,
        error: undefined,
        errorCode: undefined,
        isSeeded: options.isSeeded ?? true,
        isBackgroundRefreshing: false,
        hasRenderableData: true,
      },
    }));
  }, []);

  const primeGameDetailError = useCallback((gameId: string, message: string, errorCode?: string | null) => {
    setGameDetails((prev) => ({
      ...prev,
      [gameId]: {
        status: 'error',
        data: prev[gameId]?.data ?? null,
        error: message,
        errorCode: errorCode ?? undefined,
        isSeeded: false,
        isBackgroundRefreshing: false,
        hasRenderableData: hasRenderableGameDetail(prev[gameId]),
      },
    }));
  }, []);

  useEffect(() => {
    if (!currentGameId || !shouldLoadCurrentGameData) {
      return;
    }

    const detailState = gameDetails[currentGameId];
    if (detailState?.status === 'loading' || detailState?.status === 'error') {
      return;
    }

    const isSeededReady = detailState?.status === 'ready' && detailState.isSeeded === true;
    if (detailState?.status === 'ready' && (!isSeededReady || hasInningScoreData(detailState.data))) {
      return;
    }

    const requestId = ++detailRequestRef.current;
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
    }
    const abortController = new AbortController();
    detailAbortRef.current = abortController;
    void loadGameDetail(currentGameId, requestId, abortController.signal, {
      backgroundRefresh: isSeededReady,
    });
  }, [currentGameId, gameDetails, loadGameDetail, shouldLoadCurrentGameData]);

  useEffect(() => {
    if (!currentGameId || !shouldLoadCurrentGameData) {
      return;
    }
    if (!shouldStartCurrentLivePolling) {
      return;
    }
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let disposed = false;
    let started = false;
    let intervalId: number | null = null;
    const tick = () => {
      if (disposed || document.visibilityState === 'hidden') {
        return;
      }
      void (async () => {
        const shouldContinue = await loadLiveSnapshot(currentGameId, currentGameRef.current);
        if (!shouldContinue || disposed) {
          return;
        }
        if (isLiveRelayPollingSuppressed(currentGameId, currentGameRef.current)) {
          return;
        }
        await loadLiveRelaySnapshot(currentGameId, currentGameRef.current);
      })();
    };
    const startPolling = () => {
      if (disposed || started) {
        return;
      }
      started = true;
      tick();
      intervalId = window.setInterval(tick, LIVE_GAME_POLL_INTERVAL_MS);
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') {
        liveSnapshotAbortRef.current?.abort();
        liveRelayAbortRef.current?.abort();
        return;
      }
      if (started) {
        tick();
      }
    };

    const cancelDeferredStart = schedulePredictionPostPaintIdleWork(startPolling);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      disposed = true;
      cancelDeferredStart();
      liveSnapshotAbortRef.current?.abort();
      liveRelayAbortRef.current?.abort();
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [
    currentGameId,
    currentGame,
    isLiveRelayPollingSuppressed,
    loadLiveRelaySnapshot,
    loadLiveSnapshot,
    shouldLoadCurrentGameData,
    shouldStartCurrentLivePolling,
  ]);

  useEffect(() => {
    return () => {
      if (detailAbortRef.current) {
        detailAbortRef.current.abort();
        detailAbortRef.current = null;
      }
      if (liveSnapshotAbortRef.current) {
        liveSnapshotAbortRef.current.abort();
        liveSnapshotAbortRef.current = null;
      }
      if (liveRelayAbortRef.current) {
        liveRelayAbortRef.current.abort();
        liveRelayAbortRef.current = null;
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
    gameDetails,
    currentGameDetail,
    currentGameDetailLoading,
    currentGameDetailRefreshing,
    currentGameDetailHasRenderableData,
    currentGameDetailError,
    currentGameDetailErrorCode,
    loadVoteStatus,
    reloadVoteStatus,
    reloadCurrentVoteStatus,
    reloadCurrentGameDetail,
    setVoteStatusState,
    primeGameDetail,
    primeGameDetailError,
    primeVoteStatus,
    primeVoteStatusError,
  };
};
