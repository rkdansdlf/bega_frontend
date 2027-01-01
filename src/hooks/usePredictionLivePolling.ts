import { useCallback, useEffect, useRef } from 'react';
import { fetchGameLiveRelaySnapshot, fetchGameLiveSnapshot } from '../api/prediction';
import { parseError } from '../utils/errorUtils';
import type { Game } from '../types/prediction';
import {
  LIVE_GAME_EVENT_LIMIT,
  LIVE_GAME_POLL_INTERVAL_MS,
  LIVE_RELAY_EVENT_LIMIT,
  mergeGameDetailLiveStatusError,
  mergeGameDetailRelayError,
  mergeGameDetailWithLiveSnapshot,
  mergeGameDetailWithRelaySnapshot,
} from '../utils/liveGame';
import { schedulePredictionPostPaintIdleWork } from '../utils/predictionDeferredWork';
import {
  isCancelLikeError,
  type GameDetailRequestState,
} from './predictionHookShared';

type UsePredictionLivePollingParams = {
  currentGameId: string | null;
  currentGame: Game | null;
  currentGameRef: React.MutableRefObject<Game | null>;
  gameDetailsRef: React.MutableRefObject<{ [key: string]: GameDetailRequestState }>;
  setGameDetails: React.Dispatch<React.SetStateAction<{ [key: string]: GameDetailRequestState }>>;
  shouldLoadCurrentGameData: boolean;
  shouldStartCurrentLivePolling: boolean;
};

export const usePredictionLivePolling = ({
  currentGameId,
  currentGame,
  currentGameRef,
  gameDetailsRef,
  setGameDetails,
  shouldLoadCurrentGameData,
  shouldStartCurrentLivePolling,
}: UsePredictionLivePollingParams) => {
  const liveSnapshotInFlightRef = useRef(false);
  const liveSnapshotAbortRef = useRef<AbortController | null>(null);
  const liveRelayInFlightRef = useRef(false);
  const liveRelayAbortRef = useRef<AbortController | null>(null);
  const liveRelayManualDataSuppressedRef = useRef<Set<string>>(new Set());

  const resolveLivePollingSuppressionKey = useCallback((gameId: string, fallbackGame?: Game | null) => {
    const detail = gameDetailsRef.current[gameId]?.data ?? null;
    const gameDate = detail?.gameDate || fallbackGame?.gameDate || 'unknown';
    return `${gameId}|${gameDate}`;
  }, [gameDetailsRef]);

  const isLiveRelayPollingSuppressed = useCallback((gameId: string, fallbackGame?: Game | null) => (
    liveRelayManualDataSuppressedRef.current.has(resolveLivePollingSuppressionKey(gameId, fallbackGame))
  ), [resolveLivePollingSuppressionKey]);

  const suppressLiveRelayPollingForManualData = useCallback((gameId: string, fallbackGame?: Game | null) => {
    liveRelayManualDataSuppressedRef.current.add(resolveLivePollingSuppressionKey(gameId, fallbackGame));
  }, [resolveLivePollingSuppressionKey]);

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
  }, [currentGameRef, gameDetailsRef, setGameDetails]);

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
  }, [currentGameRef, gameDetailsRef, setGameDetails, suppressLiveRelayPollingForManualData]);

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
    currentGameRef,
    isLiveRelayPollingSuppressed,
    loadLiveRelaySnapshot,
    loadLiveSnapshot,
    shouldLoadCurrentGameData,
    shouldStartCurrentLivePolling,
  ]);

  useEffect(() => {
    return () => {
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
};
