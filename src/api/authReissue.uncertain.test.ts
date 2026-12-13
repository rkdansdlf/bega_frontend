import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAuthReissueUncertaintyForNewLogin,
  requestAuthReissue,
  waitForAuthReissue,
} from './authReissue';
import { AUTH_REISSUE_PENDING_STORAGE_KEY } from './authReissueLock';
import {
  AuthOperationSupersededError,
  markAuthSessionEstablished,
  trackAuthLogout,
} from './authSessionGeneration';

const installReissueBrowser = (t: TestContext) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storedValues = new Map<string, string>();
  const storageListeners: Array<(event: StorageEvent) => void> = [];
  const storage = {
    getItem: (key: string) => storedValues.get(key) ?? null,
    setItem: (key: string, value: string) => { storedValues.set(key, value); },
    removeItem: (key: string) => { storedValues.delete(key); },
  } as Storage;
  const locks = {
    request: async <T>(_name: string, _options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) =>
      callback({} as Lock),
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager;

  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks } });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      Cypress: true,
      localStorage: storage,
      location: { hostname: 'frontend.example.test', origin: 'https://frontend.example.test' },
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'storage' && typeof listener === 'function') {
          storageListeners.push(listener as (event: StorageEvent) => void);
        }
      },
    },
  });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  return {
    storage,
    dispatchStorageChange: (event: StorageEvent) => storageListeners.forEach((listener) => listener(event)),
  };
};

test('a successful refresh response clears its shared pending marker', async (t) => {
  const { storage } = installReissueBrowser(t);
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 200 }));

  assert.equal(await requestAuthReissue(), true);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('a server error keeps the shared marker because refresh rotation may be uncertain', async (t) => {
  const { storage } = installReissueBrowser(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: calls === 1 ? 503 : 200 });
  });

  await assert.rejects(requestAuthReissue());
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending');
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 1);
});

test('unknown reissue transport cannot release the physical barrier or start another reissue', async (t) => {
  const { storage } = installReissueBrowser(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls === 1) throw new TypeError('synthetic offline');
    return new Response(null, { status: 200 });
  });
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending');
  markAuthSessionEstablished();
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  let drained = false;
  void waitForAuthReissue().then(() => { drained = true; });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(drained, false);
  assert.equal(calls, 1);

  clearAuthReissueUncertaintyForNewLogin();
  assert.equal(await requestAuthReissue(), true);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(drained, true);
  assert.equal(calls, 2);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('a fresh login in another tab releases the local uncertainty barrier', async (t) => {
  const { storage, dispatchStorageChange } = installReissueBrowser(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls === 1) throw new TypeError('synthetic offline');
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  const barrier = waitForAuthReissue();
  let barrierReleased = false;
  void barrier.then(() => { barrierReleased = true; });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(barrierReleased, false);

  storage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null } as StorageEvent);
  await barrier;
  assert.equal(barrierReleased, true);
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 2);
});

test('cancelling an uncertain reissue waiter does not subscribe to its never-settling barrier', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('synthetic offline'); });
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);

  const controller = new AbortController();
  const abortReason = new DOMException('Cancelled uncertain reissue wait', 'AbortError');
  const originalThen = Promise.prototype.then;
  let thenCalls = 0;
  const trackedThen = function <TResult1 = unknown, TResult2 = never>(
    this: Promise<unknown>,
    onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    thenCalls += 1;
    return Reflect.apply(originalThen, this, [onfulfilled, onrejected]) as Promise<TResult1 | TResult2>;
  };

  Promise.prototype.then = trackedThen as typeof Promise.prototype.then;
  let wait: Promise<void>;
  try {
    wait = waitForAuthReissue(controller.signal);
  } finally {
    Promise.prototype.then = originalThen;
  }

  controller.abort(abortReason);
  await assert.rejects(wait, (error: unknown) => error === abortReason);
  assert.equal(thenCalls, 0);
});

test('reissue fails closed immediately while logout completion is pending', async () => {
  let resolveLogout: ((value: boolean) => void) | undefined;
  const logout = new Promise<boolean>((resolve) => { resolveLogout = resolve; });
  trackAuthLogout(logout);

  const request = requestAuthReissue();
  const outcome = await Promise.race([
    request.then(() => 'resolved', () => 'rejected'),
    new Promise<'pending'>((resolve) => setImmediate(() => resolve('pending'))),
  ]);

  resolveLogout?.(false);
  await logout;
  await assert.rejects(request, AuthOperationSupersededError);
  assert.equal(outcome, 'rejected');
  await new Promise<void>((resolve) => setImmediate(resolve));
});
