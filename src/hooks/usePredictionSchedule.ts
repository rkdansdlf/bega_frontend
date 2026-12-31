import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchDayFailure } from '../api/predictionMatchDay';
import { getTodayString } from '../utils/predictionDates';
import { parseError } from '../utils/errorUtils';
import {
  normalizePredictionDate,
  resolveDeepLinkSelection,
  resolveInitialPredictionDateIndex,
} from '../utils/predictionHomeLogic';
import {
  buildDeepLinkNotFoundMessage,
  buildPredictionRecoveryPath,
} from '../utils/predictionDeepLink';
import type { DateGames, Game } from '../types/prediction';
import {
  getCurrentGame,
  isCancelLikeError,
  isRangeResultCanceled,
  mapPredictionErrorCode,
} from './predictionHookShared';
import type {
  UsePredictionScheduleParams,
  MatchDayNavigationMeta,
} from './predictionScheduleTypes';
import {
  toPredictionGameId,
  noopEmitFlowEvent,
  noopShowPredictionErrorOverlay,
  noopFetchAndCacheUserVotes,
  noopPrimeGameDetail,
  noopActivateMatchTab,
  normalizeMatchRangeError,
} from './predictionScheduleUtils';
import type { PredictionNavigationOptions } from '../utils/predictionDeepLink';
import { usePredictionRangeState } from './usePredictionRangeState';
import { usePredictionLiveSummaryPolling } from './usePredictionLiveSummaryPolling';
import { usePredictionDayLoader } from './usePredictionDayLoader';
import * as predictionScheduleDeepLinkRuntime from './predictionScheduleDeepLinkRuntime';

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
  const [navigationSeedGame, setNavigationSeedGame] = useState<Game | null>(null);
  const [isNavigationSeedResolving, setIsNavigationSeedResolving] = useState(false);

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
    canLoadMoreFutureRef,
    canLoadMorePastRef,
    pastLoadActiveRef,
    futureLoadActiveRef,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  } = rangeState;

  const isFetchingAllGamesRef = useRef(false);
  const deepLinkResolutionPendingRef = useRef(false);
  const deepLinkResolutionAttemptRef = useRef(0);
  const deepLinkResolutionDirectionRef = useRef<'past' | 'future'>('future');
  const deepLinkDateLoadRequestRef = useRef(0);
  const deepLinkDateLoadInFlightRef = useRef('');
  const previousDeepLinkSignatureRef = useRef('');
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
  const programmaticSearchSignatureRef = useRef('');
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
  const stateGameId = typeof locationState?.gameId === 'string'
    ? locationState.gameId.trim()
    : '';
  const stateDate = typeof locationState?.date === 'string'
    ? locationState.date.trim()
    : '';
  const stateSeedDate = typeof stateGame?.sourceDate === 'string'
    ? stateGame.sourceDate.trim()
    : '';
  const rawDeepLinkGameId = ((searchParams.get('gameId') || stateGameId) || '').trim();
  const rawDeepLinkDate = ((searchParams.get('date') || stateDate || stateSeedDate) || '').trim();
  const deepLinkGameId = rawDeepLinkGameId ? toPredictionGameId(rawDeepLinkGameId) || '' : '';
  const deepLinkDate = rawDeepLinkDate ? normalizePredictionDate(rawDeepLinkDate) || '' : '';
  const hasStateNavigationSeed = Boolean(stateGame);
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

  const setProgrammaticSearchParams = useCallback((
    nextSearchParams: URLSearchParams,
    navigateOptions?: PredictionNavigationOptions,
  ) => {
    const nextGameId = toPredictionGameId(nextSearchParams.get('gameId')?.trim() || '') || '';
    const nextDate = normalizePredictionDate(nextSearchParams.get('date')?.trim() || '') || '';

    programmaticSearchSignatureRef.current = `${nextGameId}|${nextDate}`;
    suppressNextProgrammaticSearchLoadRef.current = true;
    setSearchParams(nextSearchParams, navigateOptions);
  }, [setSearchParams]);

  useEffect(() => {
    if (!stateGame) {
      setNavigationSeedGame(null);
      setIsNavigationSeedResolving(false);
      return;
    }

    let cancelled = false;
    setIsNavigationSeedResolving(true);

    const { resolvePredictionNavigationSeedGame } = predictionScheduleDeepLinkRuntime;
    if (!cancelled) {
      setNavigationSeedGame(resolvePredictionNavigationSeedGame({
        stateGame,
        deepLinkGameId,
        deepLinkDate,
      }));
      setIsNavigationSeedResolving(false);
    }

    return () => {
      cancelled = true;
    };
  }, [deepLinkDate, deepLinkGameId, stateGame]);

  const loadSingleDateForDeepLink = useCallback(async (targetDate: string) => {
    const normalizedDate = normalizePredictionDate(targetDate);
    if (!normalizedDate || deepLinkDateLoadInFlightRef.current === normalizedDate) {
      return;
    }

    const requestId = ++deepLinkDateLoadRequestRef.current;
    deepLinkDateLoadInFlightRef.current = normalizedDate;

    try {
      const result = await loadPredictionDay(normalizedDate, {
        preserveVisibleDate: true,
        requestKeySuffix: `deepLink:date:${normalizedDate}`,
        requestGuard: () => (
          requestId !== deepLinkDateLoadRequestRef.current || !deepLinkResolutionPendingRef.current
        ),
      });

      if (!result.ok) {
        if (!isRangeResultCanceled(result.error)) {
          console.warn('[prediction.deepLink.date_load_fail]', {
            date: normalizedDate,
            message: result.error.message,
          });
        }
        return;
      }
    } catch (error) {
      if (!isCancelLikeError(error) && !isRangeResultCanceled({
        message: error instanceof Error ? error.message : `${error}`,
      })) {
        console.warn('[prediction.deepLink.date_load_fail]', {
          date: normalizedDate,
          message: error instanceof Error ? error.message : '딥링크 대상 날짜 조회 실패',
        });
      }
    } finally {
      if (requestId === deepLinkDateLoadRequestRef.current) {
        deepLinkDateLoadInFlightRef.current = '';
      }
    }
  }, [loadPredictionDay]);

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

  useEffect(() => {
    const nextSignature = `${deepLinkGameId}|${deepLinkDate}`;
    if (previousDeepLinkSignatureRef.current === nextSignature) {
      return;
    }

    previousDeepLinkSignatureRef.current = nextSignature;
    if (programmaticSearchSignatureRef.current === nextSignature) {
      deepLinkResolutionPendingRef.current = false;
      deepLinkResolutionAttemptRef.current = 0;
      deepLinkResolutionDirectionRef.current = 'future';
      setDeepLinkNotice(null);
      return;
    }

    deepLinkResolutionPendingRef.current = Boolean(deepLinkGameId || deepLinkDate);
    navigationSeedAppliedRef.current = false;
    deepLinkResolutionAttemptRef.current = 0;
    deepLinkResolutionDirectionRef.current = 'future';
    setDeepLinkNotice(null);
  }, [deepLinkDate, deepLinkGameId]);

  useEffect(() => {
    if (!hasNavigationSeedGame || !navigationSeedGame || navigationSeedAppliedRef.current) {
      return;
    }

    const { buildPredictionNavigationSeedRuntimeResult } = predictionScheduleDeepLinkRuntime;
    const seedRuntimeResult = buildPredictionNavigationSeedRuntimeResult({
      navigationSeedGame,
      deepLinkDate,
      stateGame,
    });
    if (!seedRuntimeResult) {
      return;
    }

    const {
      seededGame,
      seededGameDetail,
      nextAllDatesData,
    } = seedRuntimeResult;

    setAllDatesData(nextAllDatesData);
    allDatesDataRef.current = nextAllDatesData;
    setCurrentDateIndex(0);
    setSelectedGame(0);
    resetMatchBounds();
    setLoading(false);
    setMatchesLoadState('ready');
    setMatchesLoadErrorMessage(null);
    setMatchesLoadErrorCode(null);
    setPastRangeLoadState('ready');
    setFutureRangeLoadState('ready');
    setCanLoadMorePastState(true);
    setCanLoadMoreFutureState(true);
    setPastRangeLoadErrorMessage(null);
    setFutureRangeLoadErrorMessage(null);
    navigationSeedAppliedRef.current = true;
    primeGameDetail(seededGame.gameId, seededGameDetail);
    scheduleMatchBoundsHydration();
  }, [
    deepLinkDate,
    hasNavigationSeedGame,
    navigationSeedGame,
    primeGameDetail,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
    stateGame,
    scheduleMatchBoundsHydration,
  ]);

  useEffect(() => {
    if (disabled) {
      return;
    }
    if (!rawDeepLinkGameId && !rawDeepLinkDate) {
      setDeepLinkParamValidationNotice(null);
      return;
    }

    const { sanitizePredictionDeepLinkParams: sanitizeDeepLinkParams } = predictionScheduleDeepLinkRuntime;
    const {
      nextSearchParams,
      hasChange,
      invalidNotice,
    } = sanitizeDeepLinkParams(searchParams, rawDeepLinkGameId, rawDeepLinkDate);

    if (hasChange && nextSearchParams.toString() !== searchParams.toString()) {
      setSearchParams(nextSearchParams, { replace: true });
    }

    setDeepLinkParamValidationNotice(invalidNotice);
  }, [disabled, rawDeepLinkDate, rawDeepLinkGameId, searchParams, setSearchParams]);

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

  const visibleDateKey = allDatesData[currentDateIndex]?.date || '';
  useEffect(() => {
    if (skipDateResetRef.current) {
      skipDateResetRef.current = false;
      return;
    }
    setSelectedGame(0);
  }, [visibleDateKey]);

  useEffect(() => {
    let canceled = false;

    if (
      hasNavigationSeedGame
      && navigationSeedAppliedRef.current
      && (isAuthLoading || isFetchingAllGamesRef.current)
    ) {
      return;
    }

    if (!deepLinkResolutionPendingRef.current) {
      if (!deepLinkGameId && !deepLinkDate) {
        if (deepLinkParamValidationNotice) {
          setDeepLinkNotice(`${deepLinkParamValidationNotice} 기본 화면으로 이동합니다.`);
        } else {
          setDeepLinkNotice(null);
        }
      }
      return;
    }
    if (allDatesData.length === 0) {
      return;
    }
    if (!canceled) {
      const { runPredictionScheduleDeepLinkResolution } = predictionScheduleDeepLinkRuntime;
      const markDeepLinkResolved = () => {
        deepLinkResolutionPendingRef.current = false;
        deepLinkResolutionAttemptRef.current = 0;
      };

      runPredictionScheduleDeepLinkResolution({
        allDatesData,
        currentDateIndex,
        deepLinkGameId,
        deepLinkDate,
        deepLinkParamValidationNotice,
        allowDateFallback: !deepLinkGameId,
        canResolveMorePast: canLoadMorePastRef.current,
        canResolveMoreFuture: canLoadMoreFutureRef.current,
        deepLinkResolutionAttempt: deepLinkResolutionAttemptRef.current,
        deepLinkResolutionDirection: deepLinkResolutionDirectionRef.current,
        onMarkDeepLinkResolved: markDeepLinkResolved,
        onSetDeepLinkNotice: setDeepLinkNotice,
        onSelectResolvedDeepLink: (selection) => {
          activateMatchTab();
          if (selection.dateIndex !== currentDateIndex) {
            skipDateResetRef.current = true;
            setCurrentDateIndex(selection.dateIndex);
          }
          setSelectedGame(selection.gameIndex);
        },
        onEmitSelectionResolved: (selectedDeepLinkGameId) => {
          emitFlowEvent('onInputValid', 'DETAIL_EDIT', {
            gameId: selectedDeepLinkGameId,
            validation: [{
              fieldId: 'deep_link_match_id',
              severity: 'info',
              messageCode: 'detail_validate_success',
            }],
            recoveryAction: 'GO_BACK',
          });
        },
        onLoadSingleDate: (targetDate, nextAttempt) => {
          deepLinkResolutionAttemptRef.current = nextAttempt;
          void loadSingleDateForDeepLink(targetDate);
        },
        onLoadMore: (direction, nextAttempt, nextDirection) => {
          deepLinkResolutionAttemptRef.current = nextAttempt;
          deepLinkResolutionDirectionRef.current = nextDirection;
          if (direction === 'future') {
            void loadMoreFutureMatches(true, true, 'deepLink');
          } else {
            void loadMorePastMatches(true, true, 'deepLink');
          }
        },
        onFallback: (_notice, currentGameId) => {
          emitFlowEvent('onErrorOverlayFallback', 'ERROR', {
            gameId: currentGameId,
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
        },
      });
    }

    return () => {
      canceled = true;
    };
  }, [
    activateMatchTab,
    allDatesData,
    currentDateIndex,
    deepLinkDate,
    deepLinkGameId,
    deepLinkParamValidationNotice,
    emitFlowEvent,
    hasNavigationSeedGame,
    isAuthLoading,
    loadMoreFutureMatches,
    loadMorePastMatches,
    loadSingleDateForDeepLink,
  ]);

  const resetNavigationDeepLinkResolution = useCallback(() => {
    deepLinkResolutionPendingRef.current = false;
    deepLinkResolutionAttemptRef.current = 0;
    deepLinkResolutionDirectionRef.current = 'future';
  }, []);

  const goToPreviousDate = useCallback(() => {
    if (currentDateIndex > 0) {
      const previousIndex = currentDateIndex - 1;
      resetNavigationDeepLinkResolution();
      setCurrentDateIndex(previousIndex);
      return;
    }

    if (canLoadMorePastRef.current) {
      resetNavigationDeepLinkResolution();
      void loadMorePastMatches(false, true);
    }
  }, [currentDateIndex, loadMorePastMatches, resetNavigationDeepLinkResolution]);

  const goToNextDate = useCallback(() => {
    if (currentDateIndex < allDatesData.length - 1) {
      const nextIndex = currentDateIndex + 1;
      resetNavigationDeepLinkResolution();
      setCurrentDateIndex(nextIndex);
      return;
    }

    if (canLoadMoreFutureRef.current) {
      resetNavigationDeepLinkResolution();
      void loadMoreFutureMatches(false, true);
    }
  }, [allDatesData.length, currentDateIndex, loadMoreFutureMatches, resetNavigationDeepLinkResolution]);

  const markDirectDateLoadError = useCallback((targetDate: string, error: MatchDayFailure['error']) => {
    const parsedError = normalizeMatchRangeError(error);
    const currentVisibleDate = allDatesDataRef.current[currentDateIndexRef.current]?.date || '';
    const errorMessage = parsedError.message || '요청 실패';

    if (!currentVisibleDate || targetDate >= currentVisibleDate) {
      setFutureRangeLoadState('error');
      setFutureRangeLoadErrorMessage(errorMessage);
      setCanLoadMoreFutureState(true);
      return;
    }

    setPastRangeLoadState('error');
    setPastRangeLoadErrorMessage(errorMessage);
    setCanLoadMorePastState(true);
  }, [
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  ]);

  const goToDate = useCallback((targetDate: string) => {
    const normalizedDate = normalizePredictionDate(targetDate);
    if (!normalizedDate) {
      return;
    }

    const loadedIndex = allDatesDataRef.current.findIndex((entry) => entry.date === normalizedDate);
    if (loadedIndex !== -1) {
      resetNavigationDeepLinkResolution();
      currentDateIndexRef.current = loadedIndex;
      setCurrentDateIndex(loadedIndex);
      return;
    }

    resetNavigationDeepLinkResolution();
    void loadPredictionDay(normalizedDate, {
      moveToLoadedDate: true,
      preserveVisibleDate: false,
      requestKeySuffix: `jump:${normalizedDate}`,
    }).then((result) => {
      if (!result.ok && !isRangeResultCanceled(result.error)) {
        markDirectDateLoadError(normalizedDate, result.error);
      }
    });
  }, [
    loadPredictionDay,
    markDirectDateLoadError,
    resetNavigationDeepLinkResolution,
  ]);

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
