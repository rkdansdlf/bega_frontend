import { privateGet } from './privateClient';

export interface WeeklyPredictionRecap {
  periodDays: number;
  periodStart: string;
  periodEnd: string;
  periodScore: number;
  currentTotalScore: number;
  estimatedWeeklyRank: number;
  estimatedTotalRank: number;
  estimatedRankGain: number;
  correctPredictionCount: number;
  upsetBonusCount: number;
  perfectDayCount: number;
  streakBonusCount: number;
  currentStreak: number;
  maxStreak: number;
  overallAccuracyPercent: number;
  topEventLabel: string;
  headline: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchWeeklyPredictionRecap = async (
  days = 7,
  signal?: AbortSignal,
): Promise<WeeklyPredictionRecap> => {
  const response = await privateGet<
    ApiEnvelope<WeeklyPredictionRecap> | WeeklyPredictionRecap
  >('/leaderboard/me/weekly-recap', {
    params: { days },
    signal,
  });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as WeeklyPredictionRecap;
};
