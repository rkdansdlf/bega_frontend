import { privateGet } from './privateClient';

export interface AdminAiFeedbackTopQuestion {
  question: string;
  down_count: number;
  latest_reason: string | null;
}

export interface AdminAiFeedbackRecentItem {
  feedback_id: number;
  question: string;
  rating: 'UP' | 'DOWN';
  reason: string | null;
  corrected_fact: string | null;
  source: string | null;
  created_at: string;
}

export interface AdminAiFeedbackSummary {
  window_days: number;
  total_count: number;
  up_count: number;
  down_count: number;
  satisfaction_rate: number;
  top_negative_questions: AdminAiFeedbackTopQuestion[];
  recent_negative_items: AdminAiFeedbackRecentItem[];
}

export const fetchAdminAiFeedbackSummary = (days: number, limit = 10): Promise<AdminAiFeedbackSummary> =>
  privateGet<AdminAiFeedbackSummary>(`/ai/chat/feedback/summary?days=${days}&limit=${limit}`);
