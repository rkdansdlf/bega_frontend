import { privatePost } from './privateClient';

export interface TeamRecommendationFavoriteRequest {
  teamCode: string;
  matchScore?: number;
}

export interface TeamRecommendationFavoriteResult {
  teamId: string;
  teamName: string;
  teamShortName?: string;
  color?: string | null;
  stadiumName?: string | null;
  previousTeamId?: string | null;
  changed: boolean;
  shareHeadline: string;
  shareSummary: string;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const applyRecommendedFavoriteTeam = async (
  payload: TeamRecommendationFavoriteRequest,
): Promise<TeamRecommendationFavoriteResult> => {
  const response = await privatePost<
    ApiEnvelope<TeamRecommendationFavoriteResult> | TeamRecommendationFavoriteResult,
    TeamRecommendationFavoriteRequest
  >('/quiz/apply-favorite-team', payload);

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as TeamRecommendationFavoriteResult;
};
