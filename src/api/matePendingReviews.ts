import { privateGet } from './privateClient';
import { createReview } from './mate';
import type { PartyReview } from '../types/mate';

export interface PendingReviewItem {
  partyId: number;
  stadium: string;
  gameDate?: string | null;
  homeTeam?: string | null;
  awayTeam?: string | null;
  section?: string | null;
  revieweeHandle: string;
  revieweeName: string;
  revieweeRole: 'HOST' | 'PARTICIPANT' | string;
  myRole: 'HOST' | 'PARTICIPANT' | string;
}

export interface PendingReviewReminderSummary {
  totalPendingCount: number;
  items: PendingReviewItem[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchPendingReviewReminders = async (
  limit = 5,
  signal?: AbortSignal,
): Promise<PendingReviewReminderSummary> => {
  const response = await privateGet<
    ApiEnvelope<PendingReviewReminderSummary> | PendingReviewReminderSummary
  >('/reviews/pending', {
    params: { limit },
    signal,
  });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as PendingReviewReminderSummary;
};

export const submitQuickMateReview = async (params: {
  partyId: number;
  revieweeHandle: string;
  rating: number;
  comment?: string;
}): Promise<PartyReview> => {
  const trimmedComment = params.comment?.trim();
  return createReview({
    partyId: params.partyId,
    revieweeHandle: params.revieweeHandle,
    rating: params.rating,
    ...(trimmedComment ? { comment: trimmedComment.slice(0, 200) } : {}),
  });
};
