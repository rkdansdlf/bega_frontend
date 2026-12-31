import { privateGet } from './privateClient';

export interface PartyFavoriteSummaryItem {
  partyId: number;
  homeTeam: string;
  awayTeam: string;
  stadium: string;
  section: string;
  gameDate: string;
  gameTime?: string | null;
  status: string;
  currentParticipants: number;
  maxParticipants: number;
  remainingSeats: number;
  daysUntilGame: number;
  closingSoon: boolean;
  ticketPrice?: number | null;
  favoritedAt?: string | null;
}

export interface PartyFavoriteSummary {
  totalFavoriteCount: number;
  closingSoonCount: number;
  remainingSeatTotal: number;
  closingSoonDays: number;
  closingSoonOnly: boolean;
  items: PartyFavoriteSummaryItem[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchPartyFavoriteSummary = async (
  options: { closingSoonOnly?: boolean; closingSoonDays?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<PartyFavoriteSummary> => {
  const { closingSoonOnly = false, closingSoonDays = 3, limit = 6 } = options;
  const response = await privateGet<
    ApiEnvelope<PartyFavoriteSummary> | PartyFavoriteSummary
  >('/parties/favorites/summary', {
    params: { closingSoonOnly, closingSoonDays, limit },
    signal,
  });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as PartyFavoriteSummary;
};
