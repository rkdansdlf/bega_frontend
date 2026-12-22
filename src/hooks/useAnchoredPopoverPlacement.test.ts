import test from 'node:test';
import assert from 'node:assert/strict';

import { computePopoverPlacement } from './useAnchoredPopoverPlacement';

const picker = { width: 300, height: 320 };
// The write dialog's scrolling body at 1280x900: the emoji button sits near its bottom.
const body = { top: 221, bottom: 756, left: 240, right: 1040 };

test('opens below when there is room below', () => {
  const anchor = { top: 300, bottom: 344, left: 364, right: 408 };
  assert.deepEqual(computePopoverPlacement(anchor, body, picker), { above: false, offsetX: 0 });
});

test('flips above when the anchor is near the bottom of its scroller', () => {
  const anchor = { top: 692, bottom: 736, left: 364, right: 408 };
  assert.deepEqual(computePopoverPlacement(anchor, body, picker), { above: true, offsetX: 0 });
});

test('stays on the roomier side when neither side fits', () => {
  const short = { top: 180, bottom: 534, left: 24, right: 365 };
  assert.equal(computePopoverPlacement({ top: 470, bottom: 514, left: 144, right: 188 }, short, picker).above, true);
  assert.equal(computePopoverPlacement({ top: 200, bottom: 244, left: 144, right: 188 }, short, picker).above, false);
});

test('shifts left to stay inside the right edge, never past the left edge', () => {
  const narrow = { top: 245, bottom: 676, left: 24, right: 365 };
  // 144 + 300 = 444 runs 87px past 365 - 8.
  assert.equal(computePopoverPlacement({ top: 300, bottom: 344, left: 144, right: 188 }, narrow, picker).offsetX, -87);
  // Only 20px of room on the left: shift by that much and no more.
  assert.equal(computePopoverPlacement({ top: 300, bottom: 344, left: 52, right: 96 }, { ...narrow, right: 300 }, picker).offsetX, -20);
});
