import { privateGet } from './privateClient';

export interface StreakMilestoneBadge {
  targetStreak: number;
  achieved: boolean;
  nextTarget: boolean;
}

export interface StreakMilestoneSummary {
  currentStreak: number;
  maxStreak: number;
  nextMilestoneTarget: number;
  remainingToNextMilestone: number;
  progressPercent: number;
  headline: string;
  milestones: StreakMilestoneBadge[];
}

export const fetchMyStreakMilestones = async (
  signal?: AbortSignal,
): Promise<StreakMilestoneSummary> => {
  const response = await privateGet<{ data?: StreakMilestoneSummary }>(
    '/leaderboard/me/streak-milestones',
    { signal },
  );

  if (!response.data) {
    throw new Error('연승 마일스톤 응답에 데이터가 없습니다.');
  }

  return response.data;
};
