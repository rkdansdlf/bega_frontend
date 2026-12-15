import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import * as authReissueLockModule from './authReissueLock';
import {
  AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS,
  AUTH_REISSUE_LOCK_NAME,
  AUTH_REISSUE_MARKER_TTL_MS,
  AUTH_REISSUE_PENDING_STORAGE_KEY,
  beginSharedAuthReissue,
  clearSharedAuthReissueForNewLogin,
  completeSharedAuthReissue,
  getSharedAuthReissueRemainingMs,
  isSharedAuthReissuePending,
  withAuthReissueLock,
} from './authReissueLock';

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

test('shared refresh marker blocks another tab after an uncertain result and clears on a fresh login', async (t) => {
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
    beginSharedAuthReissue: () => Promise<boolean>;
    completeSharedAuthReissue: () => void;
    clearSharedAuthReissueForNewLogin: () => void;
  };
  assert.equal(typeof coordinator.beginSharedAuthReissue, 'function');
  assert.equal(await coordinator.beginSharedAuthReissue(), true);
  assert.equal(await coordinator.beginSharedAuthReissue(), false);

  coordinator.completeSharedAuthReissue();
  assert.equal(await coordinator.beginSharedAuthReissue(), true);
  coordinator.clearSharedAuthReissueForNewLogin();
  assert.equal(await coordinator.beginSharedAuthReissue(), true);
});

// A fake localStorage shared by several "tabs". `staleReads` makes the next N marker
// reads return null even if a value is stored: this models tabs that have each already
// read "no marker" before any tab's write is visible to them (the race window). Every
// marker write is also logged so tests can assert the exact interleaving.
const installSharedStorage = (t: TestContext, options: { webLocks?: boolean } = {}) => {
  // Node 24 ships a real `navigator.locks`, so pin the environment explicitly.
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: options.webLocks ? { locks: {} } : {},
  });
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storedValues = new Map<string, string>();
  const state = { staleReads: 0 };
  const writes: string[] = [];
  const storage = {
    getItem: (key: string) => {
      if (state.staleReads > 0) {
        state.staleReads -= 1;
        return null;
      }
      return storedValues.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (key === AUTH_REISSUE_PENDING_STORAGE_KEY) writes.push(value);
      storedValues.set(key, value);
    },
    removeItem: (key: string) => { storedValues.delete(key); },
  } as Storage;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  // The legacy-marker observation record is module state; start every test clean.
  clearSharedAuthReissueForNewLogin();
  t.after(() => {
    clearSharedAuthReissueForNewLogin();
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  return { storage, storedValues, state, writes };
};

const flushMicrotasks = () => new Promise<void>((resolve) => setImmediate(resolve));

const flushVerifyDelay = async (t: TestContext, ms = AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS) => {
  t.mock.timers.tick(ms);
  await flushMicrotasks();
};

const ownerOf = (raw: string): string => (JSON.parse(raw) as { owner: string }).owner;

test('two tabs claiming concurrently: both write before either verifies, exactly one wins', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, state, writes } = installSharedStorage(t);

  // Both tabs read "no marker" (one stale read each) before either write is visible.
  state.staleReads = 2;
  const settled: string[] = [];
  const tabA = beginSharedAuthReissue().then((won) => { settled.push('A'); return won; });
  const tabB = beginSharedAuthReissue().then((won) => { settled.push('B'); return won; });

  // Interleaving: both claims are written (B last) while both verify delays are pending.
  assert.equal(state.staleReads, 0, 'both initial reads happened before any verification');
  assert.equal(writes.length, 2);
  assert.notEqual(ownerOf(writes[0]), ownerOf(writes[1]));
  await flushMicrotasks();
  assert.deepEqual(settled, [], 'neither claim may resolve before the verify delay elapses');

  await flushVerifyDelay(t);
  const results = await Promise.all([tabA, tabB]);
  assert.deepEqual(results, [false, true], 'the last writer (B) is the only winner');
  assert.equal(ownerOf(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? ''), ownerOf(writes[1]));

  // A third tab arriving later is blocked by the winner's live marker.
  assert.equal(await beginSharedAuthReissue(), false);
  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('a claim overwritten during the verify window loses and leaves the rival marker alone', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);

  const claim = beginSharedAuthReissue();
  assert.equal(writes.length, 1);
  const rival = JSON.stringify({ owner: 'rival-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, rival);

  await flushVerifyDelay(t);
  assert.equal(await claim, false);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), rival);
  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), rival);
});

test('a claim whose marker expired during the verify window is not granted', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);

  const claim = beginSharedAuthReissue();
  // Same owner is still stored, but its expiry lapses before verification completes.
  const shortLived = JSON.stringify({ owner: ownerOf(writes[0]), expiresAt: Date.now() + AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, shortLived);

  await flushVerifyDelay(t);
  assert.equal(await claim, false);
});

test('with Web Locks the claim is immediate: no verify delay, marker still written and owned', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t, { webLocks: true });

  // Timers are mocked and never ticked: a delayed claim would hang here.
  assert.equal(await beginSharedAuthReissue(), true);
  assert.equal(writes.length, 1);
  const marker = JSON.parse(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? 'null') as { owner: string; expiresAt: number };
  assert.equal(marker.expiresAt, Date.now() + AUTH_REISSUE_MARKER_TTL_MS);
  assert.equal(await beginSharedAuthReissue(), false);

  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('a fresh marker held by another tab blocks claiming and is left untouched', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage } = installSharedStorage(t);
  const foreign = JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + 1_000 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreign);

  assert.equal(isSharedAuthReissuePending(), true);
  assert.equal(await beginSharedAuthReissue(), false);
  // Not owned by us, so completing must not release it.
  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), foreign);
});

test('an expired marker is treated as absent without being modified, then overwritten by the next claim', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);
  const stale = JSON.stringify({ owner: 'closed-tab', expiresAt: Date.now() + 1_000 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, stale);
  writes.length = 0;
  assert.equal(isSharedAuthReissuePending(), true);

  t.mock.timers.tick(1_000);
  assert.equal(isSharedAuthReissuePending(), false);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), stale, 'reads must not remove the expired marker');
  assert.deepEqual(writes, [], 'reads must not write');

  const claim = beginSharedAuthReissue();
  await flushVerifyDelay(t);
  assert.equal(await claim, true);
  assert.equal(writes.length, 1);
  assert.notEqual(ownerOf(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? ''), 'closed-tab');
});

test('an unreadable marker value is ignored by reads and overwritten by the next claim', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, '{not json');
  writes.length = 0;

  assert.equal(isSharedAuthReissuePending(), false);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), '{not json');
  assert.deepEqual(writes, []);

  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'whatever');
  const claim = beginSharedAuthReissue();
  await flushVerifyDelay(t);
  assert.equal(await claim, true);
});

test('a legacy "pending" marker blocks for one TTL after first observation, with no storage writes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  writes.length = 0;

  // An old-version tab may be mid-reissue, so it still blocks right now ...
  assert.equal(await beginSharedAuthReissue(), false);
  assert.equal(isSharedAuthReissuePending(), true);
  // ... but only for one TTL after this page first observed it; later reads do not extend that.
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS - 1);
  assert.equal(isSharedAuthReissuePending(), true);
  t.mock.timers.tick(1);
  assert.equal(isSharedAuthReissuePending(), false);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending', 'reads must not migrate or remove it');
  assert.deepEqual(writes, []);

  const claim = beginSharedAuthReissue();
  await flushVerifyDelay(t);
  assert.equal(await claim, true);
  assert.equal(writes.length, 1);
});

test('completing only removes a marker this tab still owns', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage } = installSharedStorage(t);

  const claim = beginSharedAuthReissue();
  await flushVerifyDelay(t);
  assert.equal(await claim, true);

  // Our request outlived the TTL and another tab reclaimed the marker meanwhile.
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS + 1);
  const successor = JSON.stringify({ owner: 'successor-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, successor);
  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), successor);

  // A new login still clears unconditionally.
  clearSharedAuthReissueForNewLogin();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('a fresh login forgets the owned claim so a later completion cannot release a restored marker', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage, writes } = installSharedStorage(t);

  const claim = beginSharedAuthReissue();
  await flushVerifyDelay(t);
  assert.equal(await claim, true);
  const ownMarker = writes[0];

  clearSharedAuthReissueForNewLogin();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);

  // The very same marker value reappears (e.g. a stale write from before the login).
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, ownMarker);
  completeSharedAuthReissue();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), ownMarker);
});

test('claim verify delay is at least 50ms for async browser storage sync and remaining TTL getter tracks marker expiry', async (t) => {
  assert.ok(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS >= 50 && AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS <= 100);
  assert.equal(getSharedAuthReissueRemainingMs(), null);

  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });
  const { storage } = installSharedStorage(t);
  assert.equal(getSharedAuthReissueRemainingMs(), 0);

  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + 2_500 }),
  );
  assert.equal(getSharedAuthReissueRemainingMs(), 2_500);
  t.mock.timers.tick(1_000);
  assert.equal(getSharedAuthReissueRemainingMs(), 1_500);
  t.mock.timers.tick(1_500);
  assert.equal(getSharedAuthReissueRemainingMs(), 0);

  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  assert.equal(getSharedAuthReissueRemainingMs(), AUTH_REISSUE_MARKER_TTL_MS);
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS);
  assert.equal(getSharedAuthReissueRemainingMs(), 0);
});
