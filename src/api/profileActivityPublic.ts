import { publicGet } from './publicClient';

export interface PublicProfileActivitySummary {
  handle: string;
  favoriteTeamId?: string | null;
  favoriteTeamName?: string | null;
  cheerPostCount: number;
  diaryCount: number;
  mateHostedCount: number;
  mateJoinedCount: number;
  totalMateCount: number;
  activityTier: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchPublicProfileActivitySummary = async (
  handle: string,
  signal?: AbortSignal,
): Promise<PublicProfileActivitySummary> => {
  const response = await publicGet<
    ApiEnvelope<PublicProfileActivitySummary> | PublicProfileActivitySummary
  >(`/users/profile/${encodeURIComponent(handle)}/activity-summary`, { signal });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as PublicProfileActivitySummary;
};
