import assert from 'node:assert/strict';
import test from 'node:test';

import { readPasswordResetToken, stripPasswordResetTokenFromUrl } from './passwordResetToken';

test('password reset token prefers the fragment and keeps legacy query links readable', () => {
  assert.equal(readPasswordResetToken('?token=query-token', '#token=fragment-token'), 'fragment-token');
  assert.equal(readPasswordResetToken('?token=query-token', ''), 'query-token');
  assert.equal(readPasswordResetToken('', '#token=token%2Bwith%26reserved%3Dchars'), 'token+with&reserved=chars');
});

test('password reset URL cleanup removes query and fragment tokens but preserves other parameters', () => {
  assert.equal(
    stripPasswordResetTokenFromUrl('https://bega.test/password/reset/confirm?token=old&redirect=%2Fhome#token=new&step=confirm'),
    '/password/reset/confirm?redirect=%2Fhome#step=confirm',
  );
  assert.equal(
    stripPasswordResetTokenFromUrl('https://bega.test/password/reset/confirm?redirect=%2Fhome'),
    '/password/reset/confirm?redirect=%2Fhome',
  );
});
