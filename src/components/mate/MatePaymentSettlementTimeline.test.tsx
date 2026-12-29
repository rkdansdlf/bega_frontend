import assert from 'node:assert/strict';
import test from 'node:test';

import { buildSettlementTimeline, hasApplicationPayment } from '../../utils/mateSettlementTimeline';

const states = (...args: Parameters<typeof buildSettlementTimeline>) =>
  buildSettlementTimeline(...args).map((step) => step.state);

test('direct-trade applications have no payment timeline', () => {
  assert.equal(hasApplicationPayment(null), false);
  assert.equal(hasApplicationPayment({ isPaid: false }), false);
  assert.equal(hasApplicationPayment({ isPaid: true }), true);
  assert.equal(hasApplicationPayment({ paymentStatus: 'CANCELED' }), true);
});

test('timeline advances from approval wait to settlement', () => {
  const application = { isApproved: false, isRejected: false, paymentStatus: 'PAID' as const };
  assert.deepEqual(states(application, 'PENDING'), ['done', 'current', 'upcoming', 'upcoming']);
  assert.deepEqual(states({ ...application, isApproved: true }, 'MATCHED'), ['done', 'done', 'current', 'upcoming']);
  assert.deepEqual(states({ ...application, isApproved: true }, 'CHECKED_IN'), ['done', 'done', 'done', 'current']);
  assert.deepEqual(
    states({ ...application, isApproved: true, settlementStatus: 'COMPLETED' }, 'COMPLETED'),
    ['done', 'done', 'done', 'done'],
  );
});

test('refund, rejection and settlement failures are flagged', () => {
  const application = { isApproved: false, isRejected: false, paymentStatus: 'PAID' as const };
  assert.deepEqual(
    states({ ...application, paymentStatus: 'REFUND_FAILED' }, 'PENDING'),
    ['issue', 'upcoming', 'upcoming', 'upcoming'],
  );
  assert.equal(states({ ...application, isRejected: true }, 'PENDING')[1], 'issue');
  assert.equal(states({ ...application, isApproved: true, settlementStatus: 'FAILED' }, 'CHECKED_IN')[3], 'issue');
});
