import assert from 'node:assert/strict';
import test from 'node:test';

import { formatDate, getTodayString, getTomorrowString } from './predictionDates';

const withTimezone = <T>(timezone: string, run: () => T): T => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = timezone;
  try {
    return run();
  } finally {
    if (previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTimezone;
    }
  }
};

test('prediction schedule day keys use KST across the UTC date boundary', () => {
  const now = new Date('2026-03-23T15:30:00.000Z');

  assert.equal(getTodayString(now), '2026-03-24');
  assert.equal(getTomorrowString(now), '2026-03-25');
});

test('prediction schedule tomorrow key advances the KST year boundary', () => {
  const now = new Date('2026-12-31T15:30:00.000Z');

  assert.equal(getTodayString(now), '2027-01-01');
  assert.equal(getTomorrowString(now), '2027-01-02');
});

test('date-only schedule keys keep their calendar date in western timezones', () => {
  withTimezone('America/Los_Angeles', () => {
    assert.equal(formatDate('2026-03-24'), '2026년 3월 24일 화요일');
  });
});
