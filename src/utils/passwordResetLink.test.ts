import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getPasswordResetTokenFromLocation,
  removePasswordResetTokenFromLocation,
} from './passwordResetLink';

test('fragment password-reset token is preferred and legacy query links remain supported', () => {
  assert.equal(
    getPasswordResetTokenFromLocation('?token=legacy-token', '#token=fragment-token'),
    'fragment-token',
  );
  assert.equal(getPasswordResetTokenFromLocation('?token=legacy-token', ''), 'legacy-token');
  assert.equal(getPasswordResetTokenFromLocation('', '', 'early-staged-token'), 'early-staged-token');
  assert.equal(getPasswordResetTokenFromLocation('?redirect=%2Fhome', ''), '');
});

test('password-reset tokens are removed from query and fragment while other URL state remains', () => {
  assert.deepEqual(
    removePasswordResetTokenFromLocation(
      '?token=legacy-token&redirect=%2Fhome',
      '#token=fragment-token&view=confirm',
    ),
    {
      search: '?redirect=%2Fhome',
      hash: '#view=confirm',
    },
  );
});

