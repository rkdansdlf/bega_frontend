import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchGameDetail, fetchGameLiveSnapshot } from '../api/prediction';
import { parseError } from '../utils/errorUtils';
import type { DateGames, Game, GameDetail } from '../types/prediction';
import {
  LIVE_GAME_EVENT_LIMIT,
  mergeGameDetailLiveStatusError,
  mergeGameDetailWithLiveSnapshot,
  shouldStartPredictionLivePolling,
} from '../utils/liveGame';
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
import { usePredictionLivePolling } from './usePredictionLivePolling';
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

  usePredictionLivePolling({
    currentGameId,
    currentGame,
    currentGameRef,
    gameDetailsRef,
    setGameDetails,
    shouldLoadCurrentGameData,
    shouldStartCurrentLivePolling,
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
    return () => {
      if (detailAbortRef.current) {
        detailAbortRef.current.abort();
        detailAbortRef.current = null;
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
