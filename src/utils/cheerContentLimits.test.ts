import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CHEER_CONTENT_MAX_CODE_POINTS,
  CHEER_CONTENT_MAX_UTF8_BYTES,
  constrainCheerContentInput,
  getCheerContentLength,
  isCheerContentWithinLimits,
} from './cheerContentLimits';

test('uses Unicode code points and UTF-8 bytes at the exact supported boundary', () => {
  const maximumEmojiContent = '😀'.repeat(CHEER_CONTENT_MAX_CODE_POINTS);
  const length = getCheerContentLength(maximumEmojiContent);

  assert.deepEqual(length, {
    codePoints: 5_000,
    utf8Bytes: 20_000,
  });
  assert.equal(CHEER_CONTENT_MAX_UTF8_BYTES, 20_000);
  assert.equal(isCheerContentWithinLimits(maximumEmojiContent), true);
});

test('rejects content one code point beyond the limit for Korean and emoji text', () => {
  assert.equal(isCheerContentWithinLimits('한'.repeat(5_001)), false);
  assert.equal(isCheerContentWithinLimits('😀'.repeat(5_001)), false);
});

test('blocks overflow without silently dropping existing text and lets legacy over-limit text be shortened', () => {
  const maximum = '😀'.repeat(5_000);
  assert.equal(constrainCheerContentInput(maximum, `${maximum}x`), maximum);

  const legacyContent = '한'.repeat(5_001);
  const shortenedContent = legacyContent.slice(0, -1);
  assert.equal(constrainCheerContentInput(legacyContent, shortenedContent), shortenedContent);
  assert.equal(isCheerContentWithinLimits(shortenedContent), true);
});
