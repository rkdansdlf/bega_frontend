import type { Application, PartyStatus } from '../types/mate';
import { getPaymentStatusLabel, getSettlementStatusLabel } from './paymentStatus';

export type TimelineStepState = 'done' | 'current' | 'upcoming' | 'issue';

export interface TimelineStep {
  key: 'payment' | 'approval' | 'checkin' | 'settlement';
  title: string;
  detail: string;
  state: TimelineStepState;
}

/** 직거래 신청에는 결제 정보가 없으므로, 결제가 있는 신청만 타임라인 대상이다. */
export const hasApplicationPayment = (
  application: Pick<Application, 'isPaid' | 'paymentStatus'> | null | undefined,
): boolean => Boolean(application && (application.isPaid || application.paymentStatus));

export const buildSettlementTimeline = (
  application: Pick<Application, 'isApproved' | 'isRejected' | 'paymentStatus' | 'settlementStatus'>,
  partyStatus: PartyStatus,
): TimelineStep[] => {
  const { isApproved, isRejected, paymentStatus, settlementStatus } = application;
  const paymentIssue = Boolean(paymentStatus && paymentStatus !== 'PAID');
  const checkedIn = isApproved && (partyStatus === 'CHECKED_IN' || partyStatus === 'COMPLETED');

  const settlementState: TimelineStepState = (() => {
    if (settlementStatus === 'COMPLETED') return 'done';
    if (settlementStatus === 'FAILED' || settlementStatus === 'REFUNDED_AFTER_SETTLEMENT') return 'issue';
    if (paymentIssue || isRejected) return 'upcoming';
    return checkedIn ? 'current' : 'upcoming';
  })();

  return [
    {
      key: 'payment',
      title: '결제',
      detail: getPaymentStatusLabel(paymentStatus),
      state: paymentIssue ? 'issue' : 'done',
    },
    {
      key: 'approval',
      title: '호스트 승인',
      detail: isRejected ? '거절됨' : isApproved ? '승인 완료' : '승인 대기',
      state: isRejected ? 'issue' : isApproved ? 'done' : paymentIssue ? 'upcoming' : 'current',
    },
    {
      key: 'checkin',
      title: '현장 체크인',
      detail: checkedIn ? '체크인 완료' : '체크인 전',
      state: checkedIn ? 'done' : isApproved && !paymentIssue ? 'current' : 'upcoming',
    },
    {
      key: 'settlement',
      title: '정산',
      detail: getSettlementStatusLabel(settlementStatus),
      state: settlementState,
    },
  ];
};
