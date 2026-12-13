import assert from 'node:assert/strict';
import test from 'node:test';

import type { DirectMessage } from '../../types/dm';
import { sortDirectMessages } from './messageOrdering';

const message = (id: DirectMessage['id'], createdAt: string): DirectMessage => ({
  id,
  roomId: 1,
  senderId: 2,
  content: String(id),
  createdAt,
});

test('sorts persisted messages with equal timestamps by numeric ID', () => {
  const createdAt = '2026-11-29T08:00:00.123Z';

  const sorted = sortDirectMessages([
    message(12, createdAt),
    message(2, createdAt),
  ]);

  assert.deepEqual(sorted.map((item) => item.id), [2, 12]);
});

test('places a pending message after persisted messages when timestamps tie', () => {
  const createdAt = '2026-11-29T08:00:00.123Z';

  const sorted = sortDirectMessages([
    message('pending-dm-1', createdAt),
    message(12, createdAt),
  ]);

  assert.deepEqual(sorted.map((item) => item.id), [12, 'pending-dm-1']);
});

test('keeps timestamp order ahead of the ID tie-breaker', () => {
  const sorted = sortDirectMessages([
    message(1, '2026-11-29T08:00:00.124Z'),
    message(99, '2026-11-29T08:00:00.123Z'),
  ]);

  assert.deepEqual(sorted.map((item) => item.id), [99, 1]);
});
