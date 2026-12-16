import assert from 'node:assert/strict';
import test from 'node:test';

import { formatOpeningDateLabel, resolveOffseasonSeasonContext } from './offseasonSeason';

test('December reports the season that just ended and the stove league that follows it', () => {
  const context = resolveOffseasonSeasonContext(new Date('2026-12-14T12:00:00+09:00'));

  assert.equal(context.completedSeasonYear, 2026);
  assert.equal(context.upcomingSeasonYear, 2027);
  assert.equal(context.stoveLeagueLabel, '2026-27 스토브리그');
  assert.equal(context.stoveLeagueStartDate, '2026-11-01');
});

test('an unconfirmed opening day stays unknown instead of being estimated', () => {
  const context = resolveOffseasonSeasonContext(new Date('2026-12-14T12:00:00+09:00'));

  assert.equal(context.openingDate, null);
  assert.equal(context.daysUntilOpening, null);
});

test('January to March still belong to the previous season offseason', () => {
  const context = resolveOffseasonSeasonContext(new Date('2026-02-26T12:00:00+09:00'));

  assert.equal(context.completedSeasonYear, 2025);
  assert.equal(context.stoveLeagueLabel, '2025-26 스토브리그');
  assert.equal(context.openingDate, '2026-03-28');
  assert.equal(context.daysUntilOpening, 30);
});

test('the season boundary follows KST, not the browser time zone', () => {
  // 2026-10-31 15:30 UTC is already 2026-11-01 00:30 KST.
  const context = resolveOffseasonSeasonContext(new Date('2026-10-31T15:30:00Z'));

  assert.equal(context.completedSeasonYear, 2026);
});

test('a confirmed opening day that has passed yields zero or negative days', () => {
  const context = resolveOffseasonSeasonContext(new Date('2026-05-01T12:00:00+09:00'));

  assert.equal(context.upcomingSeasonYear, 2026);
  assert.ok((context.daysUntilOpening ?? 1) <= 0);
});

test('formatOpeningDateLabel renders a Korean date', () => {
  assert.equal(formatOpeningDateLabel('2027-03-27'), '2027년 3월 27일');
});

test('an invalid date falls back to the current time instead of producing NaN years', () => {
  const context = resolveOffseasonSeasonContext(new Date('not-a-date'));

  assert.ok(Number.isInteger(context.completedSeasonYear));
  assert.doesNotMatch(context.stoveLeagueLabel, /NaN/);
});
