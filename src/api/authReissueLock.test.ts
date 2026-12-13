import assert from 'node:assert/strict';
import test from 'node:test';

import * as authReissueLockModule from './authReissueLock';
import { AUTH_REISSUE_LOCK_NAME, withAuthReissueLock } from './authReissueLock';

test('auth reissues from separate tabs serialize under the same exclusive Web Lock', async (t) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let lockTail = Promise.resolve();
  let activeOperations = 0;
  let maxActiveOperations = 0;
  const lockRequests: Array<{ name: string; mode: LockMode }> = [];

  const locks = {
    request: async <T>(name: string, options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => {
      lockRequests.push({ name, mode: options.mode ?? 'exclusive' });
      const previous = lockTail;
      let release: (() => void) | undefined;
      lockTail = new Promise<void>((resolve) => { release = resolve; });
      await previous;

      activeOperations += 1;
      maxActiveOperations = Math.max(maxActiveOperations, activeOperations);
      try {
        return await callback({ name, mode: 'exclusive' } as Lock);
      } finally {
        activeOperations -= 1;
        release?.();
      }
    },
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks },
  });
  t.after(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      // @ts-expect-error test cleanup
      delete globalThis.navigator;
    }
  });

  const events: string[] = [];
  let releaseFirst: (() => void) | undefined;
  let markFirstStarted: (() => void) | undefined;
  const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve; });
  const firstOperation = withAuthReissueLock(async () => {
    events.push('first-started');
    markFirstStarted?.();
    await new Promise<void>((resolve) => { releaseFirst = resolve; });
    events.push('first-finished');
  });
  await firstStarted;

  const secondOperation = withAuthReissueLock(async () => {
    events.push('second-started');
  });
  await new Promise<void>((resolve) => setImmediate(resolve));

  assert.deepEqual(events, ['first-started']);
  assert.deepEqual(lockRequests, [
    { name: AUTH_REISSUE_LOCK_NAME, mode: 'exclusive' },
    { name: AUTH_REISSUE_LOCK_NAME, mode: 'exclusive' },
  ]);

  releaseFirst?.();
  await Promise.all([firstOperation, secondOperation]);
  assert.deepEqual(events, ['first-started', 'first-finished', 'second-started']);
  assert.equal(maxActiveOperations, 1);
});

test('an aborted queued Web Lock never runs the refresh operation', async (t) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let releaseLockQueue: (() => void) | undefined;
  let markLockQueued: (() => void) | undefined;
  const lockQueued = new Promise<void>((resolve) => { markLockQueued = resolve; });
  const lockQueueReleased = new Promise<void>((resolve) => { releaseLockQueue = resolve; });
  let operationCalled = false;

  const locks = {
    request: async <T>(name: string, options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => {
      markLockQueued?.();
      const signal = options.signal;
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => reject(signal?.reason);
        signal?.addEventListener('abort', onAbort, { once: true });
        lockQueueReleased.then(() => {
          signal?.removeEventListener('abort', onAbort);
          if (signal?.aborted) {
            reject(signal.reason);
          } else {
            resolve();
          }
        });
      });
      return callback({ name, mode: 'exclusive' } as Lock);
    },
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks },
  });
  t.after(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      // @ts-expect-error test cleanup
      delete globalThis.navigator;
    }
  });

  const controller = new AbortController();
  const operation = withAuthReissueLock(async () => {
    operationCalled = true;
  }, controller.signal);
  await lockQueued;
  controller.abort(new DOMException('No waiters remain', 'AbortError'));
  await assert.rejects(operation, { name: 'AbortError' });
  releaseLockQueue?.();

  assert.equal(operationCalled, false);
});

test('browser refresh fails closed when Web Locks are unavailable', async (t) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else {
      // @ts-expect-error test cleanup
      delete globalThis.navigator;
    }
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else {
      // @ts-expect-error test cleanup
      delete globalThis.window;
    }
  });

  assert.throws(() => withAuthReissueLock(async () => true), /Web Locks/);
});

test('shared refresh marker blocks another tab after an uncertain result and clears on a fresh login', (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storedValues = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => storedValues.get(key) ?? null,
    setItem: (key: string, value: string) => { storedValues.set(key, value); },
    removeItem: (key: string) => { storedValues.delete(key); },
  } as Storage;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } });
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  const coordinator = authReissueLockModule as typeof authReissueLockModule & {
    beginSharedAuthReissue: () => boolean;
    completeSharedAuthReissue: () => void;
    clearSharedAuthReissueForNewLogin: () => void;
  };
  assert.equal(typeof coordinator.beginSharedAuthReissue, 'function');
  assert.equal(coordinator.beginSharedAuthReissue(), true);
  assert.equal(coordinator.beginSharedAuthReissue(), false);

  coordinator.completeSharedAuthReissue();
  assert.equal(coordinator.beginSharedAuthReissue(), true);
  coordinator.clearSharedAuthReissueForNewLogin();
  assert.equal(coordinator.beginSharedAuthReissue(), true);
});
