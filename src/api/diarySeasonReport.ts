import { privateGet } from './privateClient';

export interface DiarySeasonReport {
  seasonYear: number;
  personaTitle: string;
  personaTagline: string;
  totalCount: number;
  totalWins: number;
  totalLosses: number;
  totalDraws: number;
  winRate: number;
  yearlyCount: number;
  yearlyWins: number;
  yearlyWinRate: number;
  longestWinStreak: number;
  currentWinStreak: number;
  mostVisitedStadium: string | null;
  mostVisitedCount: number;
  bestOpponent: string | null;
  luckyDay: string | null;
  happiestMonth: string | null;
  highlights: string[];
  earnedBadges: string[];
  shareSummaryText: string;
}

export const fetchDiarySeasonReport = async (): Promise<DiarySeasonReport> =>
  privateGet<DiarySeasonReport>('/diary/season-report');
