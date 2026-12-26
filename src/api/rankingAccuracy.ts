import { privateGet } from './privateClient';
import type { RankingAccuracySummary } from '../utils/rankingAccuracy';

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export interface ServerRankingAccuracyResponse extends RankingAccuracySummary {
  settled: boolean;
  totalAbsoluteError: number;
}

export const fetchMyRankingAccuracy = async (
  seasonYear?: number,
): Promise<ServerRankingAccuracyResponse> => {
  const response = await privateGet<
    ApiEnvelope<ServerRankingAccuracyResponse> | ServerRankingAccuracyResponse
  >(
    '/predictions/ranking/accuracy',
    seasonYear !== undefined ? { params: { seasonYear } } : undefined,
  );

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as ServerRankingAccuracyResponse;
};
