import assert from 'node:assert/strict';
import test from 'node:test';

import { clearCapturedRecoveryToken } from './RecoveryEntry';

test('clearing a captured recovery token preserves its navigation metadata', () => {
  const capture = { token: 'synthetic-token', version: 4, epoch: 9 };

  assert.deepEqual(clearCapturedRecoveryToken(capture), {
    token: '',
    version: 4,
    epoch: 9,
  });
});

test('clearing an empty recovery capture is idempotent', () => {
  const capture = { token: '', version: 4, epoch: 9 };

  assert.equal(clearCapturedRecoveryToken(capture), capture);
});
