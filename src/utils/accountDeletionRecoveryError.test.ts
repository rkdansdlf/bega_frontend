import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AccountDeletionRecoveryRequestError,
  classifyRecoveryErrorIfCurrent,
  isTerminalAccountDeletionRecoveryError,
} from './accountDeletionRecoveryError';

test('known invalid, expired, used, and unavailable recovery tokens are terminal', () => {
  for (const code of [
    'INVALID_RECOVERY_LINK',
    'RECOVERY_LINK_ALREADY_USED',
    'RECOVERY_LINK_EXPIRED',
    'RECOVERABLE_DELETION_NOT_FOUND',
  ]) {
    assert.equal(
      isTerminalAccountDeletionRecoveryError(new AccountDeletionRecoveryRequestError('terminal', code, 400)),
      true,
      `${code} must invalidate the in-memory token`,
    );
  }

  assert.equal(
    isTerminalAccountDeletionRecoveryError(Object.assign(new Error('terminal'), {
      code: 'INVALID_RECOVERY_LINK',
      status: 400,
    })),
    true,
  );
});

test('transport, server, and unrelated API errors stay retryable', () => {
  assert.equal(isTerminalAccountDeletionRecoveryError(new TypeError('network unavailable')), false);
  assert.equal(isTerminalAccountDeletionRecoveryError(new AccountDeletionRecoveryRequestError('server', 'INTERNAL_ERROR', 503)), false);
  assert.equal(isTerminalAccountDeletionRecoveryError(new AccountDeletionRecoveryRequestError('bad request', 'INVALID_RECOVERY_LINK', 503)), false);
});

test('a late terminal classification cannot clear a newer recovery capture', async () => {
  const error = new AccountDeletionRecoveryRequestError('expired', 'RECOVERY_LINK_EXPIRED', 400);
  const capturedGeneration = 1;
  let currentGeneration = capturedGeneration;
  let parentCapture = 'first-token';
  let resolveClassification!: (terminal: boolean) => void;
  let clearCount = 0;
  const classification = classifyRecoveryErrorIfCurrent(
    error,
    () => currentGeneration === capturedGeneration,
    () => new Promise<boolean>((resolve) => { resolveClassification = resolve; }),
    () => {
      parentCapture = '';
      clearCount += 1;
    },
  );

  currentGeneration += 1;
  parentCapture = 'second-token';
  resolveClassification(true);

  assert.equal(await classification, false);
  assert.equal(parentCapture, 'second-token');
  assert.equal(clearCount, 0);
});

test('a current terminal classification clears the parent-held recovery capture', async () => {
  let parentCapture = 'terminal-token';
  let clearCount = 0;

  assert.equal(await classifyRecoveryErrorIfCurrent(
    new AccountDeletionRecoveryRequestError('expired', 'RECOVERY_LINK_EXPIRED', 400),
    () => true,
    async () => true,
    () => {
      parentCapture = '';
      clearCount += 1;
    },
  ), true);
  assert.equal(parentCapture, '');
  assert.equal(clearCount, 1);
});
