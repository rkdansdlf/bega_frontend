import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import {
  fetchMatchesByDay,
  type MatchDayResult,
} from '../api/predictionMatchDay';
import {
  PREDICTION_BOOTSTRAP_INVALIDATED_EVENT,
  fetchPredictionBootstrap,
  type PredictionBootstrapResponse,
} from '../api/predictionBootstrap';
import { normalizePredictionDate } from '../utils/predictionHomeLogic';
import {
  schedulePredictionPostPaintIdleWork,
  type PredictionDeferredWorkCancel,
} from '../utils/predictionDeferredWork';
import type { DateGames, Game, MatchBounds, MatchDayNavigation } from '../types/prediction';
import {
  MATCH_FETCH_SIZE,
  isRangeResultCanceled,
  mergeMatchLists,
  normalizeDateKey,
  type MatchRangeLoadReason,
  type MatchRangeLoadRequest,
} from './predictionHookShared';
import type {
  UsePredictionScheduleParams,
  MatchDayNavigationMeta,
  LoadPredictionDayOptions,
} from './predictionScheduleTypes';
import {
  toPredictionGameId,
  CANCELED_MATCH_DAY_RESULT,
  normalizeMatchBoundsDate,
} from './predictionScheduleUtils';
import type { usePredictionRangeState } from './usePredictionRangeState';
import { mergeInitialLiveSummariesIntoDay } from './usePredictionLiveSummaryPolling';
import * as predictionRangeApi from '../api/predictionRange';
import * as predictionScheduleBoundaryLoaders from './predictionScheduleBoundaryLoaders';
import * as predictionScheduleAdjacentPrefetch from './predictionScheduleAdjacentPrefetch';
import * as predictionRangeLoader from '../utils/predictionRangeLoader';

export const normalizeDayNavigationMeta = (
  dayData: MatchDayNavigation,
): { date: string; meta: MatchDayNavigationMeta } => ({
  date: normalizeDateKey(dayData.date) || dayData.date,
  meta: {
    prevDate: normalizeDateKey(dayData.prevDate || '') || null,
    nextDate: normalizeDateKey(dayData.nextDate || '') || null,
    hasPrev: Boolean(dayData.hasPrev && dayData.prevDate),
    hasNext: Boolean(dayData.hasNext && dayData.nextDate),
  },
});

// 점수가 아직 없는 경기만 내 투표를 조회한다.
export const selectInteractiveGameIds = (games: Game[]): string[] => games
  .filter((game) => game.homeScore == null && game.awayScore == null)
  .map((game) => game.gameId)
  .filter(Boolean);

type UsePredictionDayLoaderOptions = {
  isLoggedIn: boolean;
  deepLinkDate: string;
  fetchAndCacheUserVotes: NonNullable<UsePredictionScheduleParams['fetchAndCacheUserVotes']>;
  showPredictionErrorOverlay: NonNullable<UsePredictionScheduleParams['showPredictionErrorOverlay']>;
  goToPredictionRecovery: (options?: { currentDate?: string | null; currentGameId?: string | null }) => void;
  rangeState: ReturnType<typeof usePredictionRangeState>;
  setSelectedGame: Dispatch<SetStateAction<number>>;
  setAllDatesData: Dispatch<SetStateAction<DateGames[]>>;
  setCurrentDateIndex: Dispatch<SetStateAction<number>>;
  allDatesDataRef: MutableRefObject<DateGames[]>;
  currentDateIndexRef: MutableRefObject<number>;
  selectedGameRef: MutableRefObject<number>;
  dayNavigationByDateRef: MutableRefObject<Record<string, MatchDayNavigationMeta>>;
  isFetchingAllGamesRef: MutableRefObject<boolean>;
  pastRangeRequestRef: MutableRefObject<number>;
  futureRangeRequestRef: MutableRefObject<number>;
  deepLinkResolutionPendingRef: MutableRefObject<boolean>;
  deepLinkResolutionAttemptRef: MutableRefObject<number>;
  deepLinkResolutionDirectionRef: MutableRefObject<'past' | 'future'>;
};

export const usePredictionDayLoader = ({
  isLoggedIn,
  deepLinkDate,
  fetchAndCacheUserVotes,
  showPredictionErrorOverlay,
  goToPredictionRecovery,
  rangeState,
  setSelectedGame,
  setAllDatesData,
  setCurrentDateIndex,
  allDatesDataRef,
  currentDateIndexRef,
  selectedGameRef,
  dayNavigationByDateRef,
  isFetchingAllGamesRef,
  pastRangeRequestRef,
  futureRangeRequestRef,
  deepLinkResolutionPendingRef,
  deepLinkResolutionAttemptRef,
  deepLinkResolutionDirectionRef,
}: UsePredictionDayLoaderOptions) => {
  const [matchBoundsState, setMatchBoundsState] = useState<MatchBounds | null>(null);
  const [bootstrapByGameId, setBootstrapByGameId] = useState<Record<string, PredictionBootstrapResponse>>({});
  const {
    setPastRangeLoadState,
    setPastRangeLoadErrorMessage,
    setFutureRangeLoadState,
    setFutureRangeLoadErrorMessage,
    canLoadMoreFutureRef,
    canLoadMorePastRef,
    pastLoadActiveRef,
    futureLoadActiveRef,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
    setPastRangeEnd,
    setFutureRangeEnd,
    restorePastRangeLoadState,
    restoreFutureRangeLoadState,
  } = rangeState;

  const matchBoundsRef = useRef<MatchBounds | null>(null);
  const matchBoundsHydrationPromiseRef = useRef<Promise<void> | null>(null);
  const dayRequestInFlightRef = useRef<Map<string, { promise: Promise<MatchDayResult>; isPrefetch: boolean }>>(new Map());
  const adjacentPrefetchCancelRef = useRef<PredictionDeferredWorkCancel | null>(null);
  const adjacentPrefetchPendingAnchorRef = useRef<string | null>(null);
  const adjacentPrefetchCompletedAnchorsRef = useRef<Set<string>>(new Set());
  const matchBoundsHydrationCancelRef = useRef<PredictionDeferredWorkCancel | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleBootstrapInvalidated = (event: Event) => {
      const gameId = event instanceof CustomEvent && typeof event.detail?.gameId === 'string'
        ? event.detail.gameId
        : '';
      if (!gameId) {
        setBootstrapByGameId({});
        return;
      }
      setBootstrapByGameId((prev) => {
        if (!prev[gameId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[gameId];
        return next;
      });
    };

    window.addEventListener(PREDICTION_BOOTSTRAP_INVALIDATED_EVENT, handleBootstrapInvalidated);
    return () => {
      window.removeEventListener(PREDICTION_BOOTSTRAP_INVALIDATED_EVENT, handleBootstrapInvalidated);
    };
  }, []);

  const resetMatchBounds = useCallback(() => {
    matchBoundsRef.current = null;
    matchBoundsHydrationPromiseRef.current = null;
    setMatchBoundsState(null);
  }, []);

  const resetDayLoaderCaches = useCallback(() => {
    adjacentPrefetchCompletedAnchorsRef.current.clear();
    resetMatchBounds();
    setBootstrapByGameId({});
  }, [resetMatchBounds]);

  const getEarliestBoundDate = () => normalizeMatchBoundsDate(matchBoundsRef.current?.earliestGameDate);

  const getLatestBoundDate = () => normalizeMatchBoundsDate(matchBoundsRef.current?.latestGameDate);

  const hydrateMatchBounds = useCallback(async () => {
    const currentBounds = matchBoundsRef.current;
    if (currentBounds !== null) {
      return;
    }

    if (matchBoundsHydrationPromiseRef.current) {
      await matchBoundsHydrationPromiseRef.current;
      return;
    }

    const nextHydration = (async () => {
      const { fetchMatchBounds } = predictionRangeApi;
      const result = await fetchMatchBounds();
      if (!result.ok) {
        return;
      }

      const nextBounds = {
        hasData: Boolean(result.data?.hasData),
        earliestGameDate: normalizeMatchBoundsDate(result.data?.earliestGameDate),
        latestGameDate: normalizeMatchBoundsDate(result.data?.latestGameDate),
      };

      matchBoundsRef.current = nextBounds;
      setMatchBoundsState(nextBounds);
    })().finally(() => {
      matchBoundsHydrationPromiseRef.current = null;
    });

    matchBoundsHydrationPromiseRef.current = nextHydration;
    await nextHydration;
  }, []);

  const persistDayNavigationMeta = useCallback((dayData: MatchDayNavigation) => {
    const { date, meta } = normalizeDayNavigationMeta(dayData);
    dayNavigationByDateRef.current[date] = meta;
  }, []);

  const syncRangeStateFromDates = useCallback((normalizedDates: DateGames[], fallbackDate: string) => {
    const currentVisibleDate = normalizedDates[currentDateIndexRef.current]?.date
      || normalizedDates.find((entry) => entry.date === fallbackDate)?.date
      || fallbackDate;
    const meta = dayNavigationByDateRef.current[currentVisibleDate];

    if (!meta) {
      return;
    }

    setCanLoadMorePastState(meta.hasPrev);
    setCanLoadMoreFutureState(meta.hasNext);
    setPastRangeLoadState(meta.hasPrev ? 'ready' : 'end');
    setFutureRangeLoadState(meta.hasNext ? 'ready' : 'end');
    setPastRangeLoadErrorMessage(meta.hasPrev ? null : '더 이상 이전 경기가 없습니다.');
    setFutureRangeLoadErrorMessage(meta.hasNext ? null : '더 이상 예정 경기가 없습니다.');
  }, [setCanLoadMoreFutureState, setCanLoadMorePastState]);

  const buildCachedDayResult = useCallback((targetDate: string): MatchDayResult | null => {
    const normalizedDate = normalizeDateKey(targetDate) || targetDate;
    const meta = dayNavigationByDateRef.current[normalizedDate];
    const cachedEntry = allDatesDataRef.current.find((entry) => entry.date === normalizedDate);
    if (!meta || !cachedEntry) {
      return null;
    }

    return {
      ok: true,
      data: {
        date: normalizedDate,
        games: cachedEntry.games || [],
        prevDate: meta.prevDate,
        nextDate: meta.nextDate,
        hasPrev: meta.hasPrev,
        hasNext: meta.hasNext,
      },
    };
  }, []);

  const mergeDayIntoState = useCallback(async (
    dayData: MatchDayNavigation,
    options: Pick<LoadPredictionDayOptions, 'moveToLoadedDate' | 'preserveVisibleDate' | 'replaceExistingDates'>
  ) => {
    persistDayNavigationMeta(dayData);
    const baseDates = options.replaceExistingDates ? [] : allDatesDataRef.current;
    const currentVisibleDate = options.replaceExistingDates
      ? dayData.date
      : (allDatesDataRef.current[currentDateIndexRef.current]?.date || dayData.date);
    const { mergePredictionDateBuckets } = predictionRangeLoader;
    const normalizedDates = mergePredictionDateBuckets(
      baseDates,
      Array.isArray(dayData.games) ? dayData.games : [],
      mergeMatchLists,
      dayData.date
    );

    // 전체 날짜 목록이 들어오면 경기 목록의 순서가 바뀌어 선택 인덱스가 다른 경기를 가리킬 수 있다.
    // 같은 날짜를 보고 있었다면 선택했던 경기 ID 를 기준으로 새 인덱스를 다시 맞춘다.
    const previouslySelectedGameId = dayData.date === currentVisibleDate
      ? allDatesDataRef.current[currentDateIndexRef.current]?.games[selectedGameRef.current]?.gameId || null
      : null;

    setAllDatesData(normalizedDates);
    allDatesDataRef.current = normalizedDates;

    if (previouslySelectedGameId) {
      const visibleGames = normalizedDates.find((entry) => entry.date === currentVisibleDate)?.games ?? [];
      const keptGameIndex = visibleGames.findIndex((game) => game.gameId === previouslySelectedGameId);
      if (keptGameIndex >= 0 && keptGameIndex !== selectedGameRef.current) {
        setSelectedGame(keptGameIndex);
        selectedGameRef.current = keptGameIndex;
      }
    }

    const targetDate = options.moveToLoadedDate
      ? dayData.date
      : (options.preserveVisibleDate === false ? dayData.date : currentVisibleDate);
    const targetIndex = normalizedDates.findIndex((entry) => entry.date === targetDate);
    if (targetIndex !== -1 && targetIndex !== currentDateIndexRef.current) {
      currentDateIndexRef.current = targetIndex;
      setCurrentDateIndex(targetIndex);
    }

    return normalizedDates;
  }, [persistDayNavigationMeta]);

  const requestPredictionDay = useCallback(async (
    targetDate: string,
    isPrefetch: boolean,
  ): Promise<MatchDayResult> => {
    const normalizedDate = normalizePredictionDate(targetDate);
    if (!normalizedDate) {
      return {
        ok: false,
        error: {
          message: '유효한 날짜가 아닙니다.',
          code: 'INVALID_DATE',
          status: 400,
        },
      };
    }

    let inFlight = dayRequestInFlightRef.current.get(normalizedDate);
    if (inFlight?.isPrefetch && !isPrefetch) {
      const prefetched = await inFlight.promise;
      if (prefetched.ok || isRangeResultCanceled(prefetched.error)) {
        return prefetched;
      }
      // 미리 불러오기가 실패했을 뿐 사용자는 아직 한 번도 시도하지 않았으므로 직접 부른다.
      inFlight = dayRequestInFlightRef.current.get(normalizedDate);
    }
    if (inFlight) {
      return inFlight.promise;
    }

    const promise = fetchMatchesByDay(normalizedDate).finally(() => {
      if (dayRequestInFlightRef.current.get(normalizedDate)?.promise === promise) {
        dayRequestInFlightRef.current.delete(normalizedDate);
      }
    });

    dayRequestInFlightRef.current.set(normalizedDate, { promise, isPrefetch });
    return promise;
  }, []);

  const fetchAndCacheInteractiveUserVotes = useCallback(async (
    games: Game[],
    requestKeySuffix: string,
    requestGuard?: () => boolean
  ) => {
    if (!isLoggedIn) {
      return;
    }

    const interactiveGameIds = selectInteractiveGameIds(games);
    if (interactiveGameIds.length === 0) {
      return;
    }

    await fetchAndCacheUserVotes(
      interactiveGameIds,
      requestKeySuffix,
      requestGuard
    );
  }, [
    fetchAndCacheUserVotes,
    isLoggedIn,
  ]);

  const loadPredictionDay = useCallback(async (
    targetDate: string,
    options: LoadPredictionDayOptions
  ): Promise<MatchDayResult> => {
    const normalizedDate = normalizePredictionDate(targetDate);
    if (!normalizedDate) {
      return {
        ok: false,
        error: {
          message: '유효한 날짜가 아닙니다.',
          code: 'INVALID_DATE',
          status: 400,
        },
      };
    }

    const isStale = options.requestGuard ?? (() => false);
    const cachedResult = buildCachedDayResult(normalizedDate);
    if (cachedResult?.ok) {
      const cachedIndex = allDatesDataRef.current.findIndex((entry) => entry.date === normalizedDate);
      const liveMergedCachedData = await mergeInitialLiveSummariesIntoDay(cachedResult.data, isStale);
      if (isStale()) {
        return CANCELED_MATCH_DAY_RESULT;
      }
      if (cachedIndex === -1 || liveMergedCachedData !== cachedResult.data) {
        await mergeDayIntoState(liveMergedCachedData, {
          moveToLoadedDate: options.moveToLoadedDate,
          preserveVisibleDate: options.preserveVisibleDate,
          replaceExistingDates: options.replaceExistingDates,
        });
      } else if (options.moveToLoadedDate && cachedIndex !== currentDateIndexRef.current) {
        setCurrentDateIndex(cachedIndex);
      }
      await fetchAndCacheInteractiveUserVotes(
        Array.isArray(liveMergedCachedData.games) ? liveMergedCachedData.games : [],
        options.requestKeySuffix,
        isStale
      );
      return {
        ok: true,
        data: liveMergedCachedData,
      };
    }

    const result = await requestPredictionDay(normalizedDate, options.requestKeySuffix.startsWith('prefetch:'));
    if (isStale()) {
      return CANCELED_MATCH_DAY_RESULT;
    }
    if (!result.ok) {
      return result;
    }

    const liveMergedDayData = await mergeInitialLiveSummariesIntoDay(result.data, isStale);
    if (isStale()) {
      return CANCELED_MATCH_DAY_RESULT;
    }

    const normalizedDates = await mergeDayIntoState(liveMergedDayData, {
      moveToLoadedDate: options.moveToLoadedDate,
      preserveVisibleDate: options.preserveVisibleDate,
      replaceExistingDates: options.replaceExistingDates,
    });
    await fetchAndCacheInteractiveUserVotes(
      Array.isArray(liveMergedDayData.games) ? liveMergedDayData.games : [],
      options.requestKeySuffix,
      isStale
    );

    if (!isStale()) {
      syncRangeStateFromDates(normalizedDates, normalizedDate);
    }

    return {
      ok: true,
      data: liveMergedDayData,
    };
  }, [
    buildCachedDayResult,
    fetchAndCacheInteractiveUserVotes,
    mergeDayIntoState,
    requestPredictionDay,
    syncRangeStateFromDates,
  ]);

  const rememberPredictionBootstrap = useCallback((bootstrap: PredictionBootstrapResponse) => {
    const selectedGameId = bootstrap.selectedGameFound ? bootstrap.selectedGameId : null;
    if (!selectedGameId) {
      return;
    }
    setBootstrapByGameId((prev) => ({
      ...prev,
      [selectedGameId]: bootstrap,
    }));
  }, []);

  const loadPredictionBootstrap = useCallback(async (
    targetDate: string,
    targetGameId: string,
    options: LoadPredictionDayOptions
  ): Promise<MatchDayResult> => {
    const normalizedDate = normalizePredictionDate(targetDate);
    const normalizedGameId = toPredictionGameId(targetGameId) || targetGameId.trim();
    if (!normalizedDate || !normalizedGameId) {
      return {
        ok: false,
        error: {
          message: '유효한 경기 정보가 아닙니다.',
          code: 'INVALID_BOOTSTRAP_INPUT',
          status: 400,
        },
      };
    }

    const isStale = options.requestGuard ?? (() => false);
    const result = await fetchPredictionBootstrap(normalizedDate, normalizedGameId);
    if (isStale()) {
      return CANCELED_MATCH_DAY_RESULT;
    }
    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
      };
    }

    const liveMergedSchedule = await mergeInitialLiveSummariesIntoDay(result.data.schedule, isStale);
    if (isStale()) {
      return CANCELED_MATCH_DAY_RESULT;
    }
    const bootstrapData = liveMergedSchedule === result.data.schedule
      ? result.data
      : {
        ...result.data,
        schedule: liveMergedSchedule,
      };
    if (bootstrapData.selectedGameFound) {
      rememberPredictionBootstrap(bootstrapData);
    } else {
      deepLinkResolutionPendingRef.current = false;
      deepLinkResolutionAttemptRef.current = 0;
      deepLinkResolutionDirectionRef.current = 'future';
    }
    const normalizedDates = await mergeDayIntoState(liveMergedSchedule, {
      moveToLoadedDate: options.moveToLoadedDate,
      preserveVisibleDate: options.preserveVisibleDate,
      replaceExistingDates: options.replaceExistingDates,
    });
    await fetchAndCacheInteractiveUserVotes(
      Array.isArray(liveMergedSchedule.games) ? liveMergedSchedule.games : [],
      options.requestKeySuffix,
      isStale
    );

    if (!isStale()) {
      syncRangeStateFromDates(normalizedDates, normalizedDate);
    }

    return {
      ok: true,
      data: liveMergedSchedule,
    };
  }, [
    fetchAndCacheInteractiveUserVotes,
    mergeDayIntoState,
    rememberPredictionBootstrap,
    syncRangeStateFromDates,
  ]);

  const clearScheduledAdjacentPrefetch = useCallback(() => {
    adjacentPrefetchCancelRef.current?.();
    adjacentPrefetchCancelRef.current = null;
    adjacentPrefetchPendingAnchorRef.current = null;
  }, []);

  const clearScheduledMatchBoundsHydration = useCallback(() => {
    matchBoundsHydrationCancelRef.current?.();
    matchBoundsHydrationCancelRef.current = null;
  }, []);

  const scheduleMatchBoundsHydration = useCallback(() => {
    clearScheduledMatchBoundsHydration();
    matchBoundsHydrationCancelRef.current = schedulePredictionPostPaintIdleWork(() => {
      matchBoundsHydrationCancelRef.current = null;
      void hydrateMatchBounds();
    });
  }, [clearScheduledMatchBoundsHydration, hydrateMatchBounds]);

  const scheduleAdjacentPrefetch = useCallback((anchorDate: string) => {
    const normalizedDate = normalizeDateKey(anchorDate) || anchorDate;
    if (!normalizedDate) {
      return;
    }

    predictionScheduleAdjacentPrefetch.schedulePredictionAdjacentPrefetch({
      anchorDate: normalizedDate,
      pendingAnchorDateRef: adjacentPrefetchPendingAnchorRef,
      completedAnchorDatesRef: adjacentPrefetchCompletedAnchorsRef,
      adjacentPrefetchCancelRef,
      clearScheduledAdjacentPrefetch,
      dayNavigationByDateRef,
      loadPredictionDay,
    });
  }, [clearScheduledAdjacentPrefetch, loadPredictionDay]);

  const fetchMatchRangeWindow = useCallback(async (request: MatchRangeLoadRequest) => {
    const { fetchMatchesByRangeWithMeta } = predictionRangeApi;
    const { buildPredictionRangeWindow } = await import('../utils/predictionRangeWindow');
    const rangeWindow = buildPredictionRangeWindow({
      anchorDate: request.anchorDate,
      direction: request.direction,
      windowDays: request.windowDays,
    });

    console.info('[prediction.range.load]', {
      reason: request.reason,
      direction: request.direction,
      window: `${rangeWindow.startDate}~${rangeWindow.endDate}`,
      page: 0,
    });

    const result = await fetchMatchesByRangeWithMeta({
      startDate: rangeWindow.startDate,
      endDate: rangeWindow.endDate,
      includePast: true,
      page: 0,
      size: MATCH_FETCH_SIZE,
    });

    return { rangeWindow, result };
  }, []);

  const loadMoreFutureMatches = useCallback(async (
    forceRetry: boolean = false,
    moveToLoadedFuture: boolean = false,
    reason: MatchRangeLoadReason = 'navigation'
  ) => {
    const { runLoadMoreFutureMatches } = predictionScheduleBoundaryLoaders;
    await runLoadMoreFutureMatches({
      forceRetry,
      moveToLoadedFuture,
      reason,
      allDatesDataRef,
      canLoadMoreFutureRef,
      currentDateIndexRef,
      dayNavigationByDateRef,
      deepLinkDate,
      fetchAndCacheUserVotes,
      fetchMatchRangeWindow,
      futureLoadActiveRef,
      futureRangeRequestRef,
      getLatestBoundDate,
      goToPredictionRecovery,
      isFetchingAllGamesRef,
      isLoggedIn,
      loadPredictionDay,
      restoreFutureRangeLoadState,
      scheduleAdjacentPrefetch,
      setAllDatesData,
      setCanLoadMoreFutureState,
      setCurrentDateIndex,
      setFutureRangeEnd,
      setFutureRangeLoadErrorMessage,
      setFutureRangeLoadState,
      showPredictionErrorOverlay,
      syncRangeStateFromDates,
    });
  }, [
    deepLinkDate,
    fetchAndCacheUserVotes,
    fetchMatchRangeWindow,
    getLatestBoundDate,
    isLoggedIn,
    loadPredictionDay,
    scheduleAdjacentPrefetch,
    restoreFutureRangeLoadState,
    setCanLoadMoreFutureState,
    setFutureRangeEnd,
    goToPredictionRecovery,
    showPredictionErrorOverlay,
    syncRangeStateFromDates,
  ]);

  const loadMorePastMatches = useCallback(async (
    forceRetry: boolean = false,
    moveToLoadedPast: boolean = false,
    reason: MatchRangeLoadReason = 'navigation'
  ) => {
    const { runLoadMorePastMatches } = predictionScheduleBoundaryLoaders;
    await runLoadMorePastMatches({
      forceRetry,
      moveToLoadedPast,
      reason,
      allDatesDataRef,
      canLoadMorePastRef,
      currentDateIndexRef,
      dayNavigationByDateRef,
      deepLinkDate,
      fetchAndCacheUserVotes,
      fetchMatchRangeWindow,
      getEarliestBoundDate,
      isFetchingAllGamesRef,
      isLoggedIn,
      loadPredictionDay,
      pastLoadActiveRef,
      pastRangeRequestRef,
      restorePastRangeLoadState,
      scheduleAdjacentPrefetch,
      setAllDatesData,
      setCanLoadMorePastState,
      setCurrentDateIndex,
      setPastRangeEnd,
      setPastRangeLoadErrorMessage,
      setPastRangeLoadState,
      syncRangeStateFromDates,
    });
  }, [
    deepLinkDate,
    fetchAndCacheUserVotes,
    fetchMatchRangeWindow,
    getEarliestBoundDate,
    isLoggedIn,
    loadPredictionDay,
    scheduleAdjacentPrefetch,
    restorePastRangeLoadState,
    setPastRangeEnd,
    syncRangeStateFromDates,
  ]);

  const retryLoadMoreFutureMatches = useCallback(() => {
    setFutureRangeLoadState('idle');
    setFutureRangeLoadErrorMessage(null);
    setCanLoadMoreFutureState(true);
    void loadMoreFutureMatches(true, true);
  }, [loadMoreFutureMatches, setCanLoadMoreFutureState]);

  const retryLoadMorePastMatches = useCallback(() => {
    setPastRangeLoadState('idle');
    setPastRangeLoadErrorMessage(null);
    setCanLoadMorePastState(true);
    void loadMorePastMatches(true, true);
  }, [loadMorePastMatches, setCanLoadMorePastState]);

  useEffect(() => clearScheduledAdjacentPrefetch, [clearScheduledAdjacentPrefetch]);

  useEffect(() => () => {
    clearScheduledAdjacentPrefetch();
    clearScheduledMatchBoundsHydration();
  }, [clearScheduledAdjacentPrefetch, clearScheduledMatchBoundsHydration]);

  return {
    matchBoundsState,
    bootstrapByGameId,
    resetMatchBounds,
    resetDayLoaderCaches,
    syncRangeStateFromDates,
    loadPredictionDay,
    loadPredictionBootstrap,
    clearScheduledAdjacentPrefetch,
    clearScheduledMatchBoundsHydration,
    scheduleMatchBoundsHydration,
    scheduleAdjacentPrefetch,
    loadMoreFutureMatches,
    loadMorePastMatches,
    retryLoadMoreFutureMatches,
    retryLoadMorePastMatches,
  };
};
