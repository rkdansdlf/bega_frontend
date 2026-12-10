import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getKstDateKey,
  getKstTomorrowDateKey,
  getNextKstMidnightDelayMs,
  parseKstDateTime,
} from './kstDate';

test('getKstDateKey uses the Seoul calendar date across a UTC date boundary', () => {
  assert.equal(getKstDateKey(new Date('2026-03-23T15:30:00.000Z')), '2026-03-24');
});

test('getKstTomorrowDateKey advances from the Seoul date across a year boundary', () => {
  assert.equal(getKstDateKey(new Date('2026-12-31T15:30:00.000Z')), '2027-01-01');
  assert.equal(getKstTomorrowDateKey(new Date('2026-12-31T15:30:00.000Z')), '2027-01-02');
});

test('getNextKstMidnightDelayMs schedules from Seoul midnight across the year boundary', () => {
  const now = new Date('2026-12-31T15:30:00.000Z');

  assert.equal(getNextKstMidnightDelayMs(now), 23.5 * 60 * 60 * 1000);
});

test('parseKstDateTime treats backend LocalTime values as Korea time', () => {
  assert.equal(parseKstDateTime('2026-03-24', '09:00').toISOString(), '2026-03-24T00:00:00.000Z');
  assert.equal(parseKstDateTime('2026-03-24', '09:00:00').toISOString(), '2026-03-24T00:00:00.000Z');
});

test('KST date helpers handle invalid Date inputs deterministically', () => {
  const invalid = new Date('invalid');

  assert.equal(getKstDateKey(invalid), '');
  assert.equal(getKstTomorrowDateKey(invalid), '');
  assert.equal(getNextKstMidnightDelayMs(invalid), 86_400_000);
});
