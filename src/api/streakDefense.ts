import { privateGet } from './privateClient';

export type RecommendedPowerupType = 'MAGIC_BAT' | 'GOLDEN_GLOVE' | 'SCOUTER';

export interface StreakDefenseSummary {
  currentStreak: number;
  maxStreak: number;
  nextStreakMilestone: number;
  winsToNextMilestone: number;
  atRisk: boolean;
  goldenGloveCount: number;
  magicBatCount: number;
  scouterCount: number;
  goldenGloveActiveForGame: boolean;
  magicBatActiveForGame: boolean;
  recommendedPowerup: RecommendedPowerupType | null;
  recommendationReason: string;
}

export const fetchStreakDefenseSummary = async (
  gameId?: string,
): Promise<StreakDefenseSummary> => {
  const query = gameId ? `?gameId=${encodeURIComponent(gameId)}` : '';
  return privateGet<StreakDefenseSummary>(`/leaderboard/me/streak-defense${query}`);
};
