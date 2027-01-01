import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { MatchDayFailure, MatchDayResult } from '../api/predictionMatchDay';
import { normalizePredictionDate } from '../utils/predictionHomeLogic';
import type { PredictionNavigationOptions } from '../utils/predictionDeepLink';
import type { DateGames, Game } from '../types/prediction';
import {
  isCancelLikeError,
  isRangeResultCanceled,
  type MatchRangeLoadReason,
} from './predictionHookShared';
import type { UsePredictionScheduleParams, LoadPredictionDayOptions } from './predictionScheduleTypes';
import { toPredictionGameId, normalizeMatchRangeError } from './predictionScheduleUtils';
import type { usePredictionRangeState } from './usePredictionRangeState';
import * as predictionScheduleDeepLinkRuntime from './predictionScheduleDeepLinkRuntime';

export const resolvePredictionDeepLinkInputs = (
  searchParams: URLSearchParams,
  locationState: UsePredictionScheduleParams['locationState'],
) => {
  const stateGameId = typeof locationState?.gameId === 'string'
    ? locationState.gameId.trim()
    : '';
  const stateDate = typeof locationState?.date === 'string'
    ? locationState.date.trim()
    : '';
  const stateGame = locationState?.game;
  const stateSeedDate = typeof stateGame?.sourceDate === 'string'
    ? stateGame.sourceDate.trim()
    : '';
  const rawDeepLinkGameId = ((searchParams.get('gameId') || stateGameId) || '').trim();
  const rawDeepLinkDate = ((searchParams.get('date') || stateDate || stateSeedDate) || '').trim();
  const deepLinkGameId = rawDeepLinkGameId ? toPredictionGameId(rawDeepLinkGameId) || '' : '';
  const deepLinkDate = rawDeepLinkDate ? normalizePredictionDate(rawDeepLinkDate) || '' : '';

  return {
    rawDeepLinkGameId,
    rawDeepLinkDate,
    deepLinkGameId,
    deepLinkDate,
  };
};

export const buildPredictionDeepLinkSignature = (gameId: string, date: string): string => `${gameId}|${date}`;

// 보고 있는 날짜 이후를 불러오다 실패하면 미래 범위, 이전이면 과거 범위의 오류로 표시한다.
export const resolvePredictionLoadErrorDirection = (
  targetDate: string,
  visibleDate: string,
): 'past' | 'future' => (!visibleDate || targetDate >= visibleDate ? 'future' : 'past');

type StateGame = NonNullable<UsePredictionScheduleParams['locationState']>['game'];

export const usePredictionNavigationSeed = ({
  stateGame,
  deepLinkGameId,
  deepLinkDate,
}: {
  stateGame: StateGame;
  deepLinkGameId: string;
  deepLinkDate: string;
}) => {
  const [navigationSeedGame, setNavigationSeedGame] = useState<Game | null>(null);
  const [isNavigationSeedResolving, setIsNavigationSeedResolving] = useState(false);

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

  return { navigationSeedGame, isNavigationSeedResolving };
};

type DeepLinkResolutionRefs = {
  deepLinkResolutionPendingRef: MutableRefObject<boolean>;
  deepLinkResolutionAttemptRef: MutableRefObject<number>;
  deepLinkResolutionDirectionRef: MutableRefObject<'past' | 'future'>;
};

type UsePredictionDeepLinkEffectsOptions = DeepLinkResolutionRefs & {
  disabled: boolean;
  searchParams: URLSearchParams;
  setSearchParams: UsePredictionScheduleParams['setSearchParams'];
  stateGame: StateGame;
  rawDeepLinkGameId: string;
  rawDeepLinkDate: string;
  deepLinkGameId: string;
  deepLinkDate: string;
  navigationSeedGame: Game | null;
  hasNavigationSeedGame: boolean;
  primeGameDetail: NonNullable<UsePredictionScheduleParams['primeGameDetail']>;
  rangeState: ReturnType<typeof usePredictionRangeState>;
  resetMatchBounds: () => void;
  scheduleMatchBoundsHydration: () => void;
  setAllDatesData: Dispatch<SetStateAction<DateGames[]>>;
  setCurrentDateIndex: Dispatch<SetStateAction<number>>;
  setSelectedGame: Dispatch<SetStateAction<number>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setMatchesLoadState: Dispatch<SetStateAction<'idle' | 'ready' | 'error'>>;
  setMatchesLoadErrorMessage: Dispatch<SetStateAction<string | null>>;
  setMatchesLoadErrorCode: Dispatch<SetStateAction<string | null>>;
  setDeepLinkNotice: Dispatch<SetStateAction<string | null>>;
  setDeepLinkParamValidationNotice: Dispatch<SetStateAction<string | null>>;
  allDatesDataRef: MutableRefObject<DateGames[]>;
  navigationSeedAppliedRef: MutableRefObject<boolean>;
  suppressNextProgrammaticSearchLoadRef: MutableRefObject<boolean>;
};

export const usePredictionDeepLinkEffects = ({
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
}: UsePredictionDeepLinkEffectsOptions) => {
  const {
    setPastRangeLoadState,
    setPastRangeLoadErrorMessage,
    setFutureRangeLoadState,
    setFutureRangeLoadErrorMessage,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  } = rangeState;
  const previousDeepLinkSignatureRef = useRef('');
  const programmaticSearchSignatureRef = useRef('');

  const setProgrammaticSearchParams = useCallback((
    nextSearchParams: URLSearchParams,
    navigateOptions?: PredictionNavigationOptions,
  ) => {
    const nextGameId = toPredictionGameId(nextSearchParams.get('gameId')?.trim() || '') || '';
    const nextDate = normalizePredictionDate(nextSearchParams.get('date')?.trim() || '') || '';

    programmaticSearchSignatureRef.current = buildPredictionDeepLinkSignature(nextGameId, nextDate);
    suppressNextProgrammaticSearchLoadRef.current = true;
    setSearchParams(nextSearchParams, navigateOptions);
  }, [setSearchParams]);

  useEffect(() => {
    const nextSignature = buildPredictionDeepLinkSignature(deepLinkGameId, deepLinkDate);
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

  return { setProgrammaticSearchParams };
};

type LoadMoreMatchesFn = (
  forceRetry?: boolean,
  moveToLoaded?: boolean,
  reason?: MatchRangeLoadReason,
) => Promise<void>;

type UsePredictionScheduleNavigationOptions = DeepLinkResolutionRefs & {
  allDatesData: DateGames[];
  currentDateIndex: number;
  deepLinkGameId: string;
  deepLinkDate: string;
  deepLinkParamValidationNotice: string | null;
  hasNavigationSeedGame: boolean;
  isAuthLoading: boolean;
  activateMatchTab: NonNullable<UsePredictionScheduleParams['activateMatchTab']>;
  emitFlowEvent: NonNullable<UsePredictionScheduleParams['emitFlowEvent']>;
  rangeState: ReturnType<typeof usePredictionRangeState>;
  loadPredictionDay: (targetDate: string, options: LoadPredictionDayOptions) => Promise<MatchDayResult>;
  loadMoreFutureMatches: LoadMoreMatchesFn;
  loadMorePastMatches: LoadMoreMatchesFn;
  setCurrentDateIndex: Dispatch<SetStateAction<number>>;
  setSelectedGame: Dispatch<SetStateAction<number>>;
  setDeepLinkNotice: Dispatch<SetStateAction<string | null>>;
  allDatesDataRef: MutableRefObject<DateGames[]>;
  currentDateIndexRef: MutableRefObject<number>;
  skipDateResetRef: MutableRefObject<boolean>;
  navigationSeedAppliedRef: MutableRefObject<boolean>;
  isFetchingAllGamesRef: MutableRefObject<boolean>;
};

export const usePredictionScheduleNavigation = ({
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
}: UsePredictionScheduleNavigationOptions) => {
  const {
    setPastRangeLoadState,
    setPastRangeLoadErrorMessage,
    setFutureRangeLoadState,
    setFutureRangeLoadErrorMessage,
    canLoadMoreFutureRef,
    canLoadMorePastRef,
    setCanLoadMoreFutureState,
    setCanLoadMorePastState,
  } = rangeState;
  const deepLinkDateLoadRequestRef = useRef(0);
  const deepLinkDateLoadInFlightRef = useRef('');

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

    if (resolvePredictionLoadErrorDirection(targetDate, currentVisibleDate) === 'future') {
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

  return {
    goToPreviousDate,
    goToNextDate,
    goToDate,
  };
};
