import assert from 'node:assert/strict';
import test from 'node:test';

import type { Application } from '../types/mate';
import { resolveHostApplicationCounts } from './mateApplicationCounts';

const application = (id: number, isApproved: boolean, isRejected: boolean): Application => ({
  id,
  partyId: 42,
  applicantName: `신청자 ${id}`,
  applicantBadge: 'NEW',
  applicantRating: 5,
  message: '참여하고 싶습니다.',
  isApproved,
  isRejected,
  createdAt: '2026-10-01T00:00:00Z',
});

test('host detail counts use exact status totals instead of the returned page length', () => {
  const counts = resolveHostApplicationCounts({
    pending: { content: [application(1, false, false)], totalElements: 137 },
    approved: { content: [application(2, true, false)], totalElements: 26 },
  });

  assert.deepEqual(counts, { pending: 137, approved: 26 });
});

test('host detail counts can be derived from the visual QA application fixture', () => {
  const counts = resolveHostApplicationCounts(undefined, [
    application(1, false, false),
    application(2, true, false),
    application(3, false, true),
  ]);

  assert.deepEqual(counts, { pending: 1, approved: 1 });
});
