import { publicGet } from './publicClient';

export interface CheerBattleGameRecap {
  gameId: string;
  stadium: string | null;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  gameStatus: string | null;
  homeVotes: number;
  awayVotes: number;
  totalVotes: number;
  homeVoteRate: number;
  awayVoteRate: number;
  battleWinnerTeam: string;
  shareText: string;
}

export interface CheerBattleRecapResponse {
  date: string;
  totalVotesAcrossGames: number;
  games: CheerBattleGameRecap[];
}

export const fetchCheerBattleRecap = async (
  date?: string,
): Promise<CheerBattleRecapResponse> => {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return publicGet<CheerBattleRecapResponse>(`/cheer/battle/recap${query}`);
};
