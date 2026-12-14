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

const withoutWebLocks = (t: { after: (fn: () => void) => void }) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
};

test('browser refresh still runs, serialized in-page, when Web Locks are unavailable', async (t) => {
  withoutWebLocks(t);

  const events: string[] = [];
  let releaseFirst: (() => void) | undefined;
  let markFirstStarted: (() => void) | undefined;
  const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve; });
  const first = withAuthReissueLock(async () => {
    events.push('first-started');
    markFirstStarted?.();
    await new Promise<void>((resolve) => { releaseFirst = resolve; });
    events.push('first-finished');
    return 'first';
  });
  await firstStarted;
  const second = withAuthReissueLock(async () => {
    events.push('second-started');
    return 'second';
  });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ['first-started']);

  releaseFirst?.();
  assert.deepEqual(await Promise.all([first, second]), ['first', 'second']);
  assert.deepEqual(events, ['first-started', 'first-finished', 'second-started']);
});

test('without Web Locks a failed operation does not block the next one', async (t) => {
  withoutWebLocks(t);

  await assert.rejects(withAuthReissueLock(async () => { throw new Error('boom'); }), /boom/);
  assert.equal(await withAuthReissueLock(async () => 'next'), 'next');
});

test('without Web Locks an aborted waiter never runs and never lets operations overlap', async (t) => {
  withoutWebLocks(t);

  let releaseFirst: (() => void) | undefined;
  let markFirstStarted: (() => void) | undefined;
  const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve; });
  let active = 0;
  let maxActive = 0;
  const track = async (body: () => Promise<void>) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    try { await body(); } finally { active -= 1; }
  };

  const first = withAuthReissueLock(() => track(async () => {
    markFirstStarted?.();
    await new Promise<void>((resolve) => { releaseFirst = resolve; });
  }));
  await firstStarted;

  const controller = new AbortController();
  let abortedRan = false;
  const aborted = withAuthReissueLock(async () => { abortedRan = true; }, controller.signal);
  let thirdRan = false;
  const third = withAuthReissueLock(() => track(async () => { thirdRan = true; }));

  controller.abort(new DOMException('No waiters remain', 'AbortError'));
  await assert.rejects(aborted, { name: 'AbortError' });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(thirdRan, false, 'third waits for the first even though the middle waiter aborted');

  releaseFirst?.();
  await Promise.all([first, third]);
  assert.equal(abortedRan, false);
  assert.equal(thirdRan, true);
  assert.equal(maxActive, 1);

  const preAborted = new AbortController();
  preAborted.abort(new DOMException('already', 'AbortError'));
  await assert.rejects(withAuthReissueLock(async () => 'x', preAborted.signal), { name: 'AbortError' });
});

test('server-side rendering without window or navigator runs the operation directly', async (t) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Reflect.deleteProperty(globalThis, 'navigator');
  Reflect.deleteProperty(globalThis, 'window');
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  });

  assert.equal(await withAuthReissueLock(async () => 'ssr'), 'ssr');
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
