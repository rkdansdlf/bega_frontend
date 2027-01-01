import { useCallback, useEffect, useRef, useState } from 'react';
import { getTodayString } from '../utils/predictionDates';
import { parseError } from '../utils/errorUtils';
import {
  resolveDeepLinkSelection,
  resolveInitialPredictionDateIndex,
} from '../utils/predictionHomeLogic';
import {
  buildDeepLinkNotFoundMessage,
  buildPredictionRecoveryPath,
} from '../utils/predictionDeepLink';
import type { DateGames } from '../types/prediction';
import {
  getCurrentGame,
  isCancelLikeError,
  mapPredictionErrorCode,
} from './predictionHookShared';
import type {
  UsePredictionScheduleParams,
  MatchDayNavigationMeta,
} from './predictionScheduleTypes';
import {
  noopEmitFlowEvent,
  noopShowPredictionErrorOverlay,
  noopFetchAndCacheUserVotes,
  noopPrimeGameDetail,
  noopActivateMatchTab,
  normalizeMatchRangeError,
} from './predictionScheduleUtils';
import { usePredictionRangeState } from './usePredictionRangeState';
import { usePredictionLiveSummaryPolling } from './usePredictionLiveSummaryPolling';
import { usePredictionDayLoader } from './usePredictionDayLoader';
import {
  resolvePredictionDeepLinkInputs,
  usePredictionDeepLinkEffects,
  usePredictionNavigationSeed,
  usePredictionScheduleNavigation,
} from './usePredictionScheduleNavigation';

export const usePredictionSchedule = ({
  isLoggedIn,
  isAuthLoading,
  searchParams,
  setSearchParams,
  locationState,
  emitFlowEvent = noopEmitFlowEvent,
  showPredictionErrorOverlay = noopShowPredictionErrorOverlay,
  disabled = false,
  fetchAndCacheUserVotes = noopFetchAndCacheUserVotes,
  primeGameDetail = noopPrimeGameDetail,
  activateMatchTab = noopActivateMatchTab,
}: UsePredictionScheduleParams) => {
  const [selectedGame, setSelectedGame] = useState(0);
  const [allDatesData, setAllDatesData] = useState<DateGames[]>([]);
  const [currentDateIndex, setCurrentDateIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [matchesLoadState, setMatchesLoadState] = useState<'idle' | 'ready' | 'error'>('idle');
  const [matchesLoadErrorMessage, setMatchesLoadErrorMessage] = useState<string | null>(null);
  const [matchesLoadErrorCode, setMatchesLoadErrorCode] = useState<string | null>(null);
  const [deepLinkNotice, setDeepLinkNotice] = useState<string | null>(null);
  const [deepLinkParamValidationNotice, setDeepLinkParamValidationNotice] = useState<string | null>(null);

  const rangeState = usePredictionRangeState();
  const {
    pastRangeLoadState,
    setPastRangeLoadState,
    pastRangeLoadErrorMessage,
    setPastRangeLoadErrorMessage,
    futureRangeLoadState,
    setFutureRangeLoadState,
    futureRangeLoadErrorMessage,
    setFutureRangeLoadErrorMessage,
    canLoadMorePast,
    canLoadMoreFuture,
    pastLoadActiveRef,
    futureLoadActiveRef,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  } = rangeState;

  const isFetchingAllGamesRef = useRef(false);
  const deepLinkResolutionPendingRef = useRef(false);
  const deepLinkResolutionAttemptRef = useRef(0);
  const deepLinkResolutionDirectionRef = useRef<'past' | 'future'>('future');
  const skipDateResetRef = useRef(false);
  const initialListRequestRef = useRef(0);
  const pastRangeRequestRef = useRef(0);
  const futureRangeRequestRef = useRef(0);
  const navigationSeedAppliedRef = useRef(false);
  const allDatesDataRef = useRef<DateGames[]>([]);
  const currentDateIndexRef = useRef(0);
  const selectedGameRef = useRef(0);
  const dayNavigationByDateRef = useRef<Record<string, MatchDayNavigationMeta>>({});
  const scheduleMatchBoundsAfterInitialLoadRef = useRef(false);
  const suppressNextProgrammaticSearchLoadRef = useRef(false);

  const goToPredictionRecovery = (options?: {
    currentDate?: string | null;
    currentGameId?: string | null;
  }) => {
    if (typeof window === 'undefined') {
      return;
    }

    const visibleDate = allDatesDataRef.current[currentDateIndexRef.current]?.date || null;
    const visibleGameId = allDatesDataRef.current[currentDateIndexRef.current]?.games[selectedGame]?.gameId || null;

    window.location.href = buildPredictionRecoveryPath({
      currentDate: options?.currentDate ?? visibleDate,
      currentGameId: options?.currentGameId ?? visibleGameId,
      searchParams,
    });
  };

  useEffect(() => {
    allDatesDataRef.current = allDatesData;
  }, [allDatesData]);

  useEffect(() => {
    currentDateIndexRef.current = currentDateIndex;
  }, [currentDateIndex]);

  useEffect(() => {
    selectedGameRef.current = selectedGame;
  }, [selectedGame]);

  const stateGame = locationState?.game;
  const {
    rawDeepLinkGameId,
    rawDeepLinkDate,
    deepLinkGameId,
    deepLinkDate,
  } = resolvePredictionDeepLinkInputs(searchParams, locationState);
  const hasStateNavigationSeed = Boolean(stateGame);

  const { navigationSeedGame, isNavigationSeedResolving } = usePredictionNavigationSeed({
    stateGame,
    deepLinkGameId,
    deepLinkDate,
  });
  const hasNavigationSeedGame = Boolean(navigationSeedGame?.gameId && navigationSeedGame?.gameDate);

  const {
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
  } = usePredictionDayLoader({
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
  });

  const fetchAllGames = useCallback(async (forced: boolean = false, options: { silent?: boolean } = {}) => {
    const { silent = false } = options;
    if (isFetchingAllGamesRef.current && !forced) {
      return;
    }

    const requestId = ++initialListRequestRef.current;
    pastRangeRequestRef.current += 1;
    futureRangeRequestRef.current += 1;
    isFetchingAllGamesRef.current = true;
    futureLoadActiveRef.current = false;
    pastLoadActiveRef.current = false;
    setCanLoadMoreFutureState(true);
    setCanLoadMorePastState(true);
    emitFlowEvent('onListLoad', 'LIST', {
      recoverable: true,
      meta: { forced },
      toastKey: 'list_load_success',
      stage: forced ? 'LIST_RETRY' : 'LIST_LOAD',
    });
    if (!forced) {
      setMatchesLoadState('idle');
      setMatchesLoadErrorMessage(null);
      setMatchesLoadErrorCode(null);
    }
    setPastRangeLoadState('idle');
    setFutureRangeLoadState('idle');
    setPastRangeLoadErrorMessage(null);
    setFutureRangeLoadErrorMessage(null);
    const hasDeepLinkSeed = Boolean(deepLinkGameId || deepLinkDate);
    if (hasDeepLinkSeed) {
      deepLinkResolutionPendingRef.current = true;
      deepLinkResolutionAttemptRef.current = 0;
      deepLinkResolutionDirectionRef.current = 'future';
    }
    setDeepLinkNotice(null);
    clearScheduledAdjacentPrefetch();
    clearScheduledMatchBoundsHydration();
    scheduleMatchBoundsAfterInitialLoadRef.current = false;
    resetDayLoaderCaches();
    dayNavigationByDateRef.current = {};
    if (!silent) {
      setLoading(true);
    }

    try {
      const today = getTodayString();
      const initialAnchorDate = deepLinkDate || today;
      const shouldUseInitialBootstrap = Boolean(deepLinkGameId);

      const firstDayOptions = {
        moveToLoadedDate: true,
        preserveVisibleDate: false,
        replaceExistingDates: true,
        requestKeySuffix: hasDeepLinkSeed ? `deepLink:initial:${initialAnchorDate}` : 'initial',
        requestGuard: () => initialListRequestRef.current !== requestId,
      };
      const firstDayResult = shouldUseInitialBootstrap
        ? await loadPredictionBootstrap(initialAnchorDate, deepLinkGameId, firstDayOptions)
        : await loadPredictionDay(initialAnchorDate, firstDayOptions);
      if (initialListRequestRef.current !== requestId) {
        return;
      }

      if (!firstDayResult.ok) {
        const parsedError = normalizeMatchRangeError(firstDayResult.error);
        setMatchesLoadState('error');
        setMatchesLoadErrorMessage(parsedError.message || '예측 경기 목록 조회에 실패했습니다.');
        setMatchesLoadErrorCode(parsedError.responseCode ?? null);
        const fallbackDates = [{ date: initialAnchorDate, games: [] }];
        setAllDatesData(fallbackDates);
        allDatesDataRef.current = fallbackDates;
        setCurrentDateIndex(0);
        emitFlowEvent('onListLoadFail', 'LIST', {
          errorCode: mapPredictionErrorCode(parsedError.type, parsedError.responseCode),
          recoverable: true,
          copyKey: 'network_error_message',
          stage: 'LIST_LOAD',
          retryConfig: {
            errorCode: mapPredictionErrorCode(parsedError.type, parsedError.responseCode),
            recoverable: true,
            retryEnabled: true,
            keepDraft: true,
            actionPriorityOrder: ['RETRY', 'GO_LIST'],
          },
        });
        return;
      }

      setMatchesLoadState('ready');
      setMatchesLoadErrorMessage(null);
      setMatchesLoadErrorCode(null);
      emitFlowEvent('onListLoad', 'LIST', {
        toastKey: 'list_load_success',
        stage: 'LIST_LOAD',
      });
      const normalizedDates = allDatesDataRef.current;
      if (normalizedDates.length > 0) {
        const deepLinkSelection = deepLinkGameId
          ? resolveDeepLinkSelection(normalizedDates, deepLinkGameId, deepLinkDate, {
            allowDateFallback: false,
          })
          : null;

        if (deepLinkSelection) {
          skipDateResetRef.current = true;
          setCurrentDateIndex(deepLinkSelection.dateIndex);
          setSelectedGame(deepLinkSelection.gameIndex);
          deepLinkResolutionPendingRef.current = false;
          deepLinkResolutionAttemptRef.current = 0;
        } else {
          setCurrentDateIndex(resolveInitialPredictionDateIndex(normalizedDates, initialAnchorDate));
          if (deepLinkGameId && deepLinkDate && normalizedDates.some((entry) => entry.date === deepLinkDate)) {
            deepLinkResolutionPendingRef.current = false;
            deepLinkResolutionAttemptRef.current = 0;
            setDeepLinkNotice(buildDeepLinkNotFoundMessage(
              deepLinkGameId,
              deepLinkDate,
              deepLinkParamValidationNotice,
            ));
            emitFlowEvent('onErrorOverlayFallback', 'ERROR', {
              gameId: normalizedDates[0]?.games[0]?.gameId,
              errorCode: 'PARTIAL_DATA',
              recoverable: true,
              copyKey: 'network_error_message',
              recoveryAction: 'GO_LIST',
              retryConfig: {
                errorCode: 'PARTIAL_DATA',
                recoverable: true,
                retryEnabled: true,
                keepDraft: true,
                actionPriorityOrder: ['GO_LIST'],
              },
            });
          }
        }
        syncRangeStateFromDates(normalizedDates, initialAnchorDate);
      }
      scheduleMatchBoundsAfterInitialLoadRef.current = true;
    } catch (error) {
      if (isCancelLikeError(error)) {
        return;
      }
      const fallbackDate = deepLinkDate || getTodayString();
      const parsedError = parseError(error);
      setMatchesLoadState('error');
      setMatchesLoadErrorMessage(parsedError.message || '예측 경기 목록 조회에 실패했습니다.');
      setMatchesLoadErrorCode(parsedError.responseCode ?? null);
      const fallbackDates = [{ date: fallbackDate, games: [] }];
      setAllDatesData(fallbackDates);
      allDatesDataRef.current = fallbackDates;
      setCurrentDateIndex(0);
      emitFlowEvent('onListLoadFail', 'LIST', {
        errorCode: mapPredictionErrorCode(parsedError.type, parsedError.responseCode),
        recoverable: true,
        copyKey: 'network_error_message',
        stage: 'LIST_LOAD',
        retryConfig: {
          errorCode: mapPredictionErrorCode(parsedError.type, parsedError.responseCode),
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['RETRY', 'GO_LIST'],
        },
      });
    } finally {
      if (!silent) {
        setLoading(false);
      }
      if (scheduleMatchBoundsAfterInitialLoadRef.current) {
        scheduleMatchBoundsAfterInitialLoadRef.current = false;
        scheduleMatchBoundsHydration();
      }
      isFetchingAllGamesRef.current = false;
    }
  }, [
    clearScheduledAdjacentPrefetch,
    clearScheduledMatchBoundsHydration,
    deepLinkDate,
    deepLinkGameId,
    deepLinkParamValidationNotice,
    emitFlowEvent,
    loadPredictionBootstrap,
    loadPredictionDay,
    scheduleMatchBoundsHydration,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
    syncRangeStateFromDates,
  ]);

  const reloadMatches = useCallback(() => {
    if (isFetchingAllGamesRef.current) {
      return;
    }
    emitFlowEvent('onListRetry', 'LIST', {
      recoverable: true,
      copyKey: 'network_error_message',
      stage: 'LIST_RETRY',
      retryConfig: {
        errorCode: 'NETWORK',
        recoverable: true,
        retryEnabled: true,
        keepDraft: true,
        actionPriorityOrder: ['RETRY', 'GO_LIST'],
      },
    });
    void fetchAllGames(true);
  }, [emitFlowEvent, fetchAllGames]);

  const { setProgrammaticSearchParams } = usePredictionDeepLinkEffects({
    disabled,
    searchParams,
    setSearchParams,
    stateGame,
    rawDeepLinkGameId,
    rawDeepLinkDate,
    deepLinkGameId,
    deepLinkDate,
    navigationSeedGame,
    hasNavigationSeedGame,
    primeGameDetail,
    rangeState,
    resetMatchBounds,
    scheduleMatchBoundsHydration,
    setAllDatesData,
    setCurrentDateIndex,
    setSelectedGame,
    setLoading,
    setMatchesLoadState,
    setMatchesLoadErrorMessage,
    setMatchesLoadErrorCode,
    setDeepLinkNotice,
    setDeepLinkParamValidationNotice,
    allDatesDataRef,
    navigationSeedAppliedRef,
    suppressNextProgrammaticSearchLoadRef,
    deepLinkResolutionPendingRef,
    deepLinkResolutionAttemptRef,
    deepLinkResolutionDirectionRef,
  });

  useEffect(() => {
    if (disabled) {
      return;
    }
    if (hasStateNavigationSeed && isNavigationSeedResolving) {
      return;
    }
    if (!isAuthLoading) {
      if (suppressNextProgrammaticSearchLoadRef.current) {
        suppressNextProgrammaticSearchLoadRef.current = false;
        return;
      }

      setMatchesLoadState('idle');
      void fetchAllGames(false, { silent: hasNavigationSeedGame });
    }
  }, [
    fetchAllGames,
    disabled,
    hasStateNavigationSeed,
    hasNavigationSeedGame,
    isAuthLoading,
    isLoggedIn,
    isNavigationSeedResolving,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  ]);

  useEffect(() => {
    const visibleDate = allDatesData[currentDateIndex]?.date;
    if (!visibleDate) {
      return;
    }
    syncRangeStateFromDates(allDatesData, visibleDate);
  }, [allDatesData, currentDateIndex, syncRangeStateFromDates]);

  useEffect(() => {
    const visibleDate = allDatesData[currentDateIndex]?.date;
    if (!visibleDate || dayNavigationByDateRef.current[visibleDate] || isFetchingAllGamesRef.current) {
      return;
    }

    void loadPredictionDay(visibleDate, {
      preserveVisibleDate: true,
      requestKeySuffix: `hydrate:current:${visibleDate}`,
    });
  }, [allDatesData, currentDateIndex, loadPredictionDay]);

  useEffect(() => {
    if (matchesLoadState !== 'ready') {
      return;
    }
    if (deepLinkGameId) {
      return;
    }

    const visibleDate = allDatesData[currentDateIndex]?.date;
    if (!visibleDate || !dayNavigationByDateRef.current[visibleDate]) {
      return;
    }

    scheduleAdjacentPrefetch(visibleDate);
  }, [allDatesData, currentDateIndex, deepLinkGameId, matchesLoadState, scheduleAdjacentPrefetch]);

  const {
    goToPreviousDate,
    goToNextDate,
    goToDate,
  } = usePredictionScheduleNavigation({
    allDatesData,
    currentDateIndex,
    deepLinkGameId,
    deepLinkDate,
    deepLinkParamValidationNotice,
    hasNavigationSeedGame,
    isAuthLoading,
    activateMatchTab,
    emitFlowEvent,
    rangeState,
    loadPredictionDay,
    loadMoreFutureMatches,
    loadMorePastMatches,
    setCurrentDateIndex,
    setSelectedGame,
    setDeepLinkNotice,
    allDatesDataRef,
    currentDateIndexRef,
    skipDateResetRef,
    navigationSeedAppliedRef,
    isFetchingAllGamesRef,
    deepLinkResolutionPendingRef,
    deepLinkResolutionAttemptRef,
    deepLinkResolutionDirectionRef,
  });

  const currentDateGames = allDatesData[currentDateIndex]?.games || [];
  const currentDate = allDatesData[currentDateIndex]?.date || getTodayString();
  const currentGame = getCurrentGame(allDatesData, currentDateIndex, selectedGame);
  const currentDayNavigationMeta = dayNavigationByDateRef.current[currentDate] || null;
  usePredictionLiveSummaryPolling({
    disabled,
    matchesLoadState,
    currentDate,
    currentDateGames,
    setAllDatesData,
    allDatesDataRef,
  });

  return {
    searchParams,
    selectedGame,
    setSelectedGame,
    allDatesData,
    currentDateIndex,
    currentDateGames,
    currentDate,
    currentGame,
    currentDayNavigationMeta,
    bootstrapByGameId,
    loading,
    matchesLoadState,
    matchesLoadErrorMessage,
    matchesLoadErrorCode,
    pastRangeLoadState,
    pastRangeLoadErrorMessage,
    futureRangeLoadState,
    futureRangeLoadErrorMessage,
    canLoadMorePast,
    canLoadMoreFuture,
    deepLinkNotice,
    matchBounds: matchBoundsState,
    loadMoreFutureMatches,
    retryLoadMoreFutureMatches,
    retryLoadMorePastMatches,
    reloadMatches,
    goToPreviousDate,
    goToNextDate,
    goToDate,
    setProgrammaticSearchParams,
  };
};
