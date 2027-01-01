import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { fetchGameLiveSummaries } from '../api/prediction';
import {
  LIVE_GAME_POLL_INTERVAL_MS,
  mergeHomeGamesWithLiveSummaries,
  shouldPollPredictionLiveGame,
} from '../utils/liveGame';
import type { DateGames, Game, GameLiveSummary, MatchDayNavigation } from '../types/prediction';

export const buildScheduleLiveSummaryPollingKey = (games: Game[]): string => games
  .filter((game) => shouldPollPredictionLiveGame(game, null))
  .map((game) => game.gameId)
  .filter(Boolean)
  .join(',');

export const mergeInitialLiveSummariesIntoDay = async (
  dayData: MatchDayNavigation,
  requestGuard?: () => boolean
): Promise<MatchDayNavigation> => {
  const games = Array.isArray(dayData.games) ? dayData.games : [];
  const gameIds = games
    .filter((game) => shouldPollPredictionLiveGame(game, null))
    .map((game) => game.gameId)
    .filter(Boolean);
  if (gameIds.length === 0 || requestGuard?.()) {
    return dayData;
  }

  try {
    const summaries = await fetchGameLiveSummaries(gameIds);
    if (requestGuard?.() || summaries.length === 0) {
      return dayData;
    }

    const nextGames = mergeHomeGamesWithLiveSummaries(games, summaries);
    if (nextGames === games) {
      return dayData;
    }

    return {
      ...dayData,
      games: nextGames,
    };
  } catch {
    return dayData;
  }
};

type UsePredictionLiveSummaryPollingOptions = {
  disabled: boolean;
  matchesLoadState: 'idle' | 'ready' | 'error';
  currentDate: string;
  currentDateGames: Game[];
  setAllDatesData: Dispatch<SetStateAction<DateGames[]>>;
  allDatesDataRef: MutableRefObject<DateGames[]>;
};

export const usePredictionLiveSummaryPolling = ({
  disabled,
  matchesLoadState,
  currentDate,
  currentDateGames,
  setAllDatesData,
  allDatesDataRef,
}: UsePredictionLiveSummaryPollingOptions) => {
  const scheduleLiveSummaryInFlightRef = useRef(false);
  const scheduleLiveSummaryAbortRef = useRef<AbortController | null>(null);

  const mergeLiveSummariesIntoVisibleDate = useCallback((targetDate: string, summaries: GameLiveSummary[]) => {
    if (!targetDate || summaries.length === 0) {
      return;
    }

    setAllDatesData((prevDates) => {
      const targetDateIndex = prevDates.findIndex((entry) => entry.date === targetDate);
      if (targetDateIndex === -1) {
        return prevDates;
      }

      const targetDateGames = prevDates[targetDateIndex];
      const nextGames = mergeHomeGamesWithLiveSummaries(targetDateGames.games, summaries);
      if (nextGames === targetDateGames.games) {
        return prevDates;
      }

      const nextDates = [...prevDates];
      nextDates[targetDateIndex] = {
        ...targetDateGames,
        games: nextGames,
      };
      allDatesDataRef.current = nextDates;
      return nextDates;
    });
  }, []);

  const scheduleLiveSummaryPollingKey = buildScheduleLiveSummaryPollingKey(currentDateGames);

  useEffect(() => {
    if (disabled || matchesLoadState !== 'ready' || !currentDate || !scheduleLiveSummaryPollingKey) {
      return;
    }
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const gameIds = scheduleLiveSummaryPollingKey.split(',').filter(Boolean);
    let disposed = false;

    const refreshLiveSummaries = async () => {
      if (disposed || document.visibilityState === 'hidden' || scheduleLiveSummaryInFlightRef.current) {
        return;
      }

      const abortController = new AbortController();
      scheduleLiveSummaryInFlightRef.current = true;
      scheduleLiveSummaryAbortRef.current = abortController;

      try {
        const summaries = await fetchGameLiveSummaries(gameIds, { signal: abortController.signal });
        if (disposed || abortController.signal.aborted || summaries.length === 0) {
          return;
        }
        mergeLiveSummariesIntoVisibleDate(currentDate, summaries);
      } catch {
        // Keep the existing schedule list; the next polling cycle can recover when internal data is ready.
      } finally {
        if (scheduleLiveSummaryAbortRef.current === abortController) {
          scheduleLiveSummaryAbortRef.current = null;
        }
        scheduleLiveSummaryInFlightRef.current = false;
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') {
        scheduleLiveSummaryAbortRef.current?.abort();
        return;
      }
      void refreshLiveSummaries();
    };

    void refreshLiveSummaries();
    const intervalId = window.setInterval(() => {
      void refreshLiveSummaries();
    }, LIVE_GAME_POLL_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      disposed = true;
      scheduleLiveSummaryAbortRef.current?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [
    currentDate,
    disabled,
    matchesLoadState,
    mergeLiveSummariesIntoVisibleDate,
    scheduleLiveSummaryPollingKey,
  ]);
};
