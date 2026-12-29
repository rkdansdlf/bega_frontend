import { privateGet } from './privateClient';

export interface LeaderboardRivalEntry {
  rank: number;
  handle: string;
  userName: string;
  score: number;
  scoreGap: number;
  userLevel: number;
  tierLabel: string;
}

export interface LeaderboardRivalPromotionSummary {
  scope: string;
  myRank: number;
  totalRankedUsers: number;
  myScore: number;
  myLevel: number;
  currentStreak: number;
  nextWinComboPoints: number;
  currentTierName: string;
  currentTierLabel: string;
  nextTierName?: string | null;
  nextTierLabel?: string | null;
  pointsToNextTier: number;
  estimatedWinsToNextTier: number;
  pointsToOvertakeNextRival: number;
  estimatedWinsToOvertakeNextRival: number;
  rivalsAhead: LeaderboardRivalEntry[];
  rivalsBehind: LeaderboardRivalEntry[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchMyRivalPromotionSummary = async (
  signal?: AbortSignal,
): Promise<LeaderboardRivalPromotionSummary> => {
  const response = await privateGet<
    ApiEnvelope<LeaderboardRivalPromotionSummary> | LeaderboardRivalPromotionSummary
  >('/leaderboard/me/rival-promotion', { signal });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as LeaderboardRivalPromotionSummary;
};
