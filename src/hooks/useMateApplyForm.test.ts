import assert from 'node:assert/strict';
import test from 'node:test';

import type { Party } from '../types/mate';
import { deriveMateApplyPresentation } from './useMateApplyForm';

const baseParty = {
  id: 10,
  hostId: 1,
  hostName: '잠실호스트',
  teamId: 'LG',
  homeTeam: 'LG',
  awayTeam: 'OB',
  stadium: '잠실야구장',
  gameDate: '2026-08-20',
  gameTime: '18:30:00',
  section: '1루 응원석',
  maxParticipants: 4,
  currentParticipants: 2,
  status: 'PENDING',
  ticketVerified: true,
  ticketPrice: 22000,
  reservationDepositAmount: 10000,
  price: 25000,
} as Party;

test('deriveMateApplyPresentation은 일반 참여 신청에서 10자 이상 메시지일 때 제출 가능 상태로 판정한다', () => {
  const notReady = deriveMateApplyPresentation({
    party: baseParty,
    paymentCapabilityState: { isPending: false, isError: false, sellingPaymentRequired: false },
    isSubmitting: false,
    message: '짧은 메시지',
  });
  assert.equal(notReady.isSelling, false);
  assert.equal(notReady.isSubmitReady, false);
  assert.equal(notReady.primaryAmount, 10000);
  assert.equal(notReady.summaryAmountLabel, '예약금');
  assert.equal(notReady.submitLabel, '참여 신청하기');

  const ready = deriveMateApplyPresentation({
    party: baseParty,
    paymentCapabilityState: { isPending: false, isError: false, sellingPaymentRequired: false },
    isSubmitting: false,
    message: '3루 응원석에서 함께 즐겁게 응원하고 싶습니다!',
  });
  assert.equal(ready.isSubmitReady, true);
});

test('deriveMateApplyPresentation은 SELLING 파티에서 결제 준비 중·오류 상태를 차단한다', () => {
  const sellingParty = { ...baseParty, status: 'SELLING' } as Party;
  const blocked = deriveMateApplyPresentation({
    party: sellingParty,
    paymentCapabilityState: { isPending: false, isError: false, sellingPaymentRequired: true },
    isSubmitting: false,
    message: '',
  });
  assert.equal(blocked.isSelling, true);
  assert.equal(blocked.isSellingPaymentBlocked, true);
  assert.equal(blocked.submitLabel, '앱 결제 준비 중');
  assert.equal(blocked.flowBadgeLabel, '결제 준비 중');

  const available = deriveMateApplyPresentation({
    party: sellingParty,
    paymentCapabilityState: { isPending: false, isError: false, sellingPaymentRequired: false },
    isSubmitting: false,
    message: '',
  });
  assert.equal(available.isSellingPaymentBlocked, false);
  assert.equal(available.isSubmitReady, true);
  assert.equal(available.primaryAmount, 25000);
  assert.equal(available.submitLabel, '직거래 신청하기');
});

test('deriveMateApplyPresentation은 결제 가능 여부가 확인 중이거나 확인에 실패하면 SELLING 신청을 막는다', () => {
  const sellingParty = { ...baseParty, status: 'SELLING' } as Party;
  const derive = (isPending: boolean, isError: boolean) => deriveMateApplyPresentation({
    party: sellingParty,
    paymentCapabilityState: { isPending, isError, sellingPaymentRequired: false },
    isSubmitting: false,
    message: '',
  });

  const pending = derive(true, false);
  assert.equal(pending.isSellingPaymentBlocked, true);
  assert.match(pending.paymentCapabilityNotice, /확인하는 중/);

  const failed = derive(false, true);
  assert.equal(failed.isSellingPaymentBlocked, true);
  assert.match(failed.paymentCapabilityNotice, /확인하지 못해/);
});
