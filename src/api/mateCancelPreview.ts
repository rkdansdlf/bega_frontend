import { privateGet } from './privateClient';
import type { Application } from '../types/mate';

export interface ApplicationCancelPreview {
  applicationId: number;
  paid: boolean;
  grossAmount: number;
  refundAmount: number;
  feeCharged: number;
  refundPolicyApplied: string;
  paymentStatus?: Application['paymentStatus'] | null;
  settlementStatus?: Application['settlementStatus'] | null;
}

export function fetchApplicationCancelPreview(applicationId: number): Promise<ApplicationCancelPreview> {
  return privateGet<ApplicationCancelPreview>(`/applications/${applicationId}/cancel-preview`);
}
