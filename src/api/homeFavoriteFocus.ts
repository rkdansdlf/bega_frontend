import { privateGet } from './privateClient';
import type { Game } from '../types/home';

export type HomeFavoriteTeamFocusType =
  | 'TODAY_GAME'
  | 'NEXT_SCHEDULED_GAME'
  | 'NO_UPCOMING_GAME'
  | 'NO_FAVORITE_TEAM';

export interface HomeFavoriteTeamFocusResponse {
  teamId?: string | null;
  teamName?: string | null;
  teamColor?: string | null;
  hasGameToday: boolean;
  focusType: HomeFavoriteTeamFocusType;
  focusDate?: string | null;
  homeGame: boolean;
  opponentTeamId?: string | null;
  opponentTeamName?: string | null;
  game?: Game | null;
  headline: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchHomeFavoriteTeamFocus = async (
  date?: string,
  signal?: AbortSignal,
): Promise<HomeFavoriteTeamFocusResponse> => {
  const response = await privateGet<
    ApiEnvelope<HomeFavoriteTeamFocusResponse> | HomeFavoriteTeamFocusResponse
  >('/home/favorite-team-focus', {
    params: date ? { date } : undefined,
    signal,
  });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as HomeFavoriteTeamFocusResponse;
};
