import assert from 'node:assert/strict';
import test from 'node:test';

import { formatDate, formatDateWithDay, formatGameDate } from './formatters';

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

test('date-only game and admin dates keep their calendar day in western timezones', () => {
  withTimezone('America/Los_Angeles', () => {
    assert.equal(formatDate('2026-03-24'), '2026-03-24');
    assert.equal(formatGameDate('2026-03-24'), '2026년 3월 24일');
    assert.equal(formatDateWithDay('2026-03-24'), '2026년 3월 24일 화요일');
  });
});
