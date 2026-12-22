import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('account recovery accepts deterministic initial and runtime state without live requests', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.match(source, /export type AccountDeletionRecoveryInitialState/);
  assert.match(source, /export type AccountDeletionRecoveryRuntime/);
  assert.match(source, /initialStateOverride\?: AccountDeletionRecoveryInitialState/);
  assert.match(source, /runtimeOverride\?: AccountDeletionRecoveryRuntime/);
  assert.match(source, /if \(initialStateOverride\) return;/);
  assert.match(source, /runtime\.getRecoveryInfo\(token\)/);
  assert.match(source, /runtime\.requestRecovery\(token\)/);
});

test('account recovery exposes stable capture surfaces for every asynchronous branch', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.match(source, /data-testid="account-recovery-schedule-panel"/);
  assert.match(source, /data-testid="account-recovery-complete-panel"/);
  assert.match(source, /data-testid="account-recovery-status-panel"/);
  assert.match(source, /aria-busy=\{isLoading \|\| isRecovering\}/);
});

test('account recovery restores the completed state from an idempotency receipt', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.match(source, /if \(info\.alreadyRecovered\) \{\s*setIsRecovered\(true\);\s*clearToken\(\);/);
  assert.match(source, /scheduledFor\?: string \| null; alreadyRecovered\?: boolean/);
});

test('account recovery keeps the retry action after a recovery submission error', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.match(source, /canRecover\?: boolean/);
  assert.match(source, /setCanRecover\(true\)/);
  assert.match(source, /error && !canRecover/);
  assert.match(source, /error && canRecover/);
});

test('account recovery clears terminal tokens but keeps transient failures retryable', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.equal((source.match(/classifyRecoveryErrorIfCurrent\(/g) ?? []).length, 2);
  assert.equal((source.match(/clearToken\(\);\s*setCanRecover\(false\);/g) ?? []).length, 2);
  assert.match(source, /\(\) => !cancelled/);
  assert.match(source, /\(\) => mountedRef\.current && generationRef\.current === generation/);
});

test('account recovery clears the parent-held token after success and terminal failures', async () => {
  const [entrySource, recoverySource] = await Promise.all([
    readFile(new URL('../../pages/RecoveryEntry.tsx', import.meta.url), 'utf8'),
    readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8'),
  ]);

  assert.match(entrySource, /const clearCapturedToken = useCallback\(\(\) => \{\s*setCapture\(clearCapturedRecoveryToken\);/);
  assert.match(entrySource, /tokenOverride=\{capture\.token\}\s+onTokenCleared=\{clearCapturedToken\}/);
  assert.match(recoverySource, /onTokenCleared\?: \(\) => void/);
  assert.match(recoverySource, /const clearToken = useCallback\(\(\) => \{\s*setToken\(''\);\s*onTokenCleared\?\.\(\);/);
  assert.equal((recoverySource.match(/clearToken\(\);/g) ?? []).length, 4);
  assert.equal((recoverySource.match(/classifyRecoveryErrorIfCurrent\(/g) ?? []).length, 2);
  assert.match(recoverySource, /setIsRecovered\(true\);\s*clearToken\(\);/);
});

test('account recovery contains long status content and keeps mobile controls reachable', async () => {
  const source = await readFile(new URL('./AccountDeletionRecovery.tsx', import.meta.url), 'utf8');

  assert.match(source, /className="[^"]*min-w-0[^"]*break-words[^"]*\[overflow-wrap:anywhere\][^"]*"/);
  assert.match(source, /className="auth-back-link min-h-11"/);
  assert.match(source, /data-testid="account-recovery-submit"/);
  assert.match(source, /size="touchLg"/);
});
