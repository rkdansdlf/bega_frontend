import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildMateDateItems,
  getMateDDayLabel,
  getMateMinGameDate,
  isMateGameSoon,
} from './mateDateLabels';

const baseNow = new Date('2026-06-14T00:30:00.000Z');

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

test('getMateDDayLabel returns D-Day for the same KST day', () => {
  assert.equal(getMateDDayLabel('2026-06-14', baseNow), 'D-Day');
});

test('getMateDDayLabel returns future offsets and hides past dates', () => {
  assert.equal(getMateDDayLabel('2026-06-16', baseNow), 'D-2');
  assert.equal(getMateDDayLabel('2026-06-13', baseNow), '');
});

test('getMateDDayLabel caps far future dates as scheduled', () => {
  assert.equal(getMateDDayLabel('2029-03-10', baseNow), '예정');
});

test('getMateDDayLabel hides invalid dates instead of exposing NaN', () => {
  assert.equal(getMateDDayLabel('not.a.date', baseNow), '');
});

test('getMateMinGameDate formats the current KST date for date input min', () => {
  assert.equal(getMateMinGameDate(baseNow), '2026-06-14');
});

test('isMateGameSoon returns true only for games within the next 24 hours', () => {
  assert.equal(isMateGameSoon('2026-06-14T20:00:00', '20:00', baseNow), true);
  assert.equal(isMateGameSoon('2026-06-15T12:00:00', '12:00', baseNow), false);
  assert.equal(isMateGameSoon('2026-06-13T20:00:00', '20:00', baseNow), false);
});

test('isMateGameSoon uses the party gameTime instead of assuming noon for date-only values', () => {
  const gameDate = '2026-06-14';
  const gameTime = '18:30:00';

  assert.equal(isMateGameSoon(gameDate, gameTime, new Date('2026-06-13T09:29:00.000Z')), false);
  assert.equal(isMateGameSoon(gameDate, gameTime, new Date('2026-06-13T09:30:00.000Z')), true);
  assert.equal(isMateGameSoon(gameDate, gameTime, new Date('2026-06-14T09:30:00.000Z')), true);
  assert.equal(isMateGameSoon(gameDate, gameTime, new Date('2026-06-14T09:31:00.000Z')), false);
});

test('Mate date helpers use the KST calendar date in western timezones', () => {
  withTimezone('America/Los_Angeles', () => {
    const now = new Date('2026-12-31T15:30:00.000Z');

    assert.equal(getMateMinGameDate(now), '2027-01-01');
    assert.equal(getMateDDayLabel('2027-01-01', now), 'D-Day');
    assert.equal(isMateGameSoon('2027-01-01', '20:00:00', now), true);
  });
});

test('Mate date filter items start from the KST day in western timezones', () => {
  withTimezone('America/Los_Angeles', () => {
    const now = new Date('2026-12-31T15:30:00.000Z');
    const todayKey = getMateMinGameDate(now);
    const items = buildMateDateItems(todayKey, 3);

    assert.deepEqual(items.map((date) => (
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    )), ['2027-01-01', '2027-01-02', '2027-01-03']);
  });
});
