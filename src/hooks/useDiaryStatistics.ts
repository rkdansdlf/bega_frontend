import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchDiaries, fetchDiaryStatistics } from '../api/diary';
import { calculateEmojiStats } from '../utils/diary';
import { DiaryStatistics, DiaryEntry } from '../types/diary';
import { toast } from 'sonner';
import { PRIVATE_QUERY_KEYS } from '../utils/privateQueryKeys';
import { useViewerQueryScope } from './useViewerQueryScope';

const getInitialStatistics = (): DiaryStatistics => ({
  totalCount: 0,
  totalWins: 0,
  totalLosses: 0,
  totalDraws: 0,
  winRate: 0,
  monthlyCount: 0,
  yearlyCount: 0,
  yearlyWins: 0,
  yearlyWinRate: 0,
  mostVisitedStadium: null,
  mostVisitedCount: 0,
  monthlyVisitCounts: {},
  stadiumVisitCounts: {},
  homeVisitCount: 0,
  awayVisitCount: 0,
  scheduledCount: 0,
  happiestMonth: null,
  happiestCount: 0,
  firstDiaryDate: null,
  cheerPostCount: 0,
  mateParticipationCount: 0,
  currentWinStreak: 0,
  longestWinStreak: 0,
  currentLossStreak: 0,
  opponentWinRates: {},
  bestOpponent: '',
  worstOpponent: '',
  dayOfWeekStats: {},
  luckyDay: '',
  earnedBadges: [],
});

export interface DiaryStatisticsVisualQaStateOverride {
  diaryEntries: DiaryEntry[];
  statistics: DiaryStatistics;
  isLoading: boolean;
}

export const useDiaryStatistics = (visualQaStateOverride?: DiaryStatisticsVisualQaStateOverride) => {
  const viewerScope = useViewerQueryScope();

  const {
    data: queryDiaryEntries = [],
    isLoading: isLoadingDiaryEntries,
    isFetching: isFetchingDiaryEntries,
    dataUpdatedAt: diaryEntriesUpdatedAt,
    errorUpdateCount: diaryEntriesErrorCount,
    refetch: refetchDiaryEntries,
  } = useQuery<DiaryEntry[]>({
    queryKey: PRIVATE_QUERY_KEYS.diaries(viewerScope),
    queryFn: () => fetchDiaries(),
    enabled: visualQaStateOverride === undefined,
    staleTime: 1 * 60 * 1000,
  });

  // ========== Fetch Statistics ==========
  // ========== Fetch Statistics ==========
  const {
    data: statistics = getInitialStatistics(),
    isLoading,
    isError,
    error,
    isFetching,
    dataUpdatedAt,
    errorUpdateCount,
    refetch,
  } = useQuery<DiaryStatistics>({
    queryKey: PRIVATE_QUERY_KEYS.diaryStatistics(viewerScope),
    queryFn: () => fetchDiaryStatistics(), // Error handled by useEffect below
    enabled: visualQaStateOverride === undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  // ========== Error Handling ==========
  useEffect(() => {
    if (error) {
      toast.error('통계를 불러오는데 실패했습니다.');
    }
  }, [error]);

  const diaryEntries = visualQaStateOverride?.diaryEntries ?? queryDiaryEntries;
  const effectiveStatistics = visualQaStateOverride?.statistics ?? statistics;

  // ========== Emoji Statistics ==========
  const emojiStats = useMemo(() => {
    return calculateEmojiStats(diaryEntries);
  }, [diaryEntries]);

  const totalEmojiCount = useMemo(() => {
    return emojiStats.reduce((sum, item) => sum + item.count, 0);
  }, [emojiStats]);

  return {
    statistics: effectiveStatistics,
    emojiStats,
    totalEmojiCount,
    isLoading: visualQaStateOverride?.isLoading ?? isLoading,
    isError,
    diaryEntries,
    /**
     * No read has succeeded yet and at least one failed, so `statistics` holds placeholder zeros and not
     * the viewer's record. Stays true while a retry is in flight; false once any data has arrived.
     */
    isStatisticsUnavailable: visualQaStateOverride === undefined
      && errorUpdateCount > 0 && dataUpdatedAt === 0,
    isFetchingStatistics: isFetching,
    refetchStatistics: refetch,
    isLoadingDiaryEntries: visualQaStateOverride === undefined && isLoadingDiaryEntries,
    /** Same as `isStatisticsUnavailable`, for `diaryEntries`. */
    isDiaryEntriesUnavailable: visualQaStateOverride === undefined
      && diaryEntriesErrorCount > 0 && diaryEntriesUpdatedAt === 0,
    isFetchingDiaryEntries,
    refetchDiaryEntries,
  };
};
