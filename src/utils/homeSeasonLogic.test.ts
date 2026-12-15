import assert from 'node:assert/strict';
import test from 'node:test';

import type { LeagueStartDates } from '../types/home';
import { isOffSeasonByDate } from './homeSeasonLogic';

const at = (value: string) => new Date(`${value}T12:00:00`);
const startDates = (regularSeasonStart: string): LeagueStartDates => ({
  regularSeasonStart,
  postseasonStart: '2026-10-06',
  koreanSeriesStart: '2026-10-25',
});

// Without a confirmed opening day the home page cannot know whether the season has started,
// so it must not guess from the calendar (the old month/day rule called 2026-03-22~27 "in season"
// although the 2026 season opened on 2026-03-28).
for (const day of ['2026-01-10', '2026-03-25', '2026-07-01', '2026-12-01']) {
  test(`isOffSeasonByDate does not guess off-season on ${day} without league start dates`, () => {
    assert.equal(isOffSeasonByDate(at(day), null), false);
  });
}

test('isOffSeasonByDate does not guess off-season when the opening day is unreadable', () => {
  assert.equal(isOffSeasonByDate(at('2026-01-10'), startDates('not-a-date')), false);
});

test('isOffSeasonByDate uses the confirmed opening day', () => {
  assert.equal(isOffSeasonByDate(at('2026-03-25'), startDates('2026-03-28')), true);
  assert.equal(isOffSeasonByDate(at('2026-03-28'), startDates('2026-03-28')), false);
  assert.equal(isOffSeasonByDate(at('2026-07-01'), startDates('2026-03-28')), false);
  assert.equal(isOffSeasonByDate(at('2026-12-01'), startDates('2026-03-28')), true);
});
