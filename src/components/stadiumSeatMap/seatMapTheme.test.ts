import assert from 'node:assert/strict';
import test from 'node:test';

import { SEAT_MAP_BRAND_ACCENT, seatAccentFill, seatAccentInk, seatAccentTint } from './seatMapTheme';

test('the site brand uses CSS tokens for fill, ink, and tinted backgrounds', () => {
  assert.equal(seatAccentFill(SEAT_MAP_BRAND_ACCENT), 'rgb(var(--brand-primary-rest))');
  assert.equal(seatAccentInk(SEAT_MAP_BRAND_ACCENT, 'light'), 'rgb(var(--brand-primary-rest))');
  assert.equal(seatAccentInk(SEAT_MAP_BRAND_ACCENT, 'dark'), 'rgb(var(--brand-primary-light))');
  assert.equal(seatAccentTint(SEAT_MAP_BRAND_ACCENT, 0.08), 'rgb(var(--brand-primary-rest) / 0.08)');
});

test('stadium zone accents retain their hex tint and contrast-adjusted fill', () => {
  assert.equal(seatAccentTint('#F97316', 0.1), '#F973161a');
  assert.notEqual(seatAccentFill('#F97316').toLowerCase(), '#f97316');
});
