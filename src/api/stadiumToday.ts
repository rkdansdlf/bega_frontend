import { publicGet } from './publicClient';

export interface StadiumTodayGame {
  gameId: string;
  homeTeam: string;
  awayTeam: string;
  startTime?: string | null;
  gameStatus?: string | null;
}

export interface StadiumRecruitingParty {
  id: number;
  homeTeam: string;
  awayTeam: string;
  gameTime: string;
  section: string;
  currentParticipants: number;
  maxParticipants: number;
}

export interface StadiumTodaySummary {
  stadiumId: string;
  date: string;
  games: StadiumTodayGame[];
  recruitingPartyCount: number;
  parties: StadiumRecruitingParty[];
  manualDataRequest?: unknown;
}

export const fetchStadiumTodaySummary = async (
  stadiumId: string,
  signal?: AbortSignal,
): Promise<StadiumTodaySummary | null> => {
  const summary = await publicGet<StadiumTodaySummary>(
    `/stadiums/${encodeURIComponent(stadiumId)}/today`,
    { signal },
  );
  return Array.isArray(summary?.games) && Array.isArray(summary?.parties) ? summary : null;
};
