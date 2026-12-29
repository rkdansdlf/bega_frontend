import { publicGet } from './publicClient';

export interface MateHostRecentReviewHighlight {
  rating: number | null;
  comment: string;
  createdAt?: string | null;
}

export interface MateHostTrustSummary {
  hostHandle: string;
  hostName?: string | null;
  completedHostPartyCount: number;
  totalReviewCount: number;
  averageRating: number;
  positiveReviewRate: number;
  trustBadge: string;
  recentHighlights: MateHostRecentReviewHighlight[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchMateHostTrustSummary = async (
  hostHandle: string,
  signal?: AbortSignal,
): Promise<MateHostTrustSummary> => {
  const response = await publicGet<
    ApiEnvelope<MateHostTrustSummary> | MateHostTrustSummary
  >(`/reviews/host/${encodeURIComponent(hostHandle)}/trust-summary`, { signal });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as MateHostTrustSummary;
};
