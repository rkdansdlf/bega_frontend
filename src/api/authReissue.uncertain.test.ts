import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAuthReissueUncertaintyForNewLogin,
  requestAuthReissue,
  waitForAuthReissue,
} from './authReissue';
import { AUTH_REISSUE_MARKER_TTL_MS, AUTH_REISSUE_PENDING_STORAGE_KEY } from './authReissueLock';
import { PrivateApiError, privateGet } from './privateClient';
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
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'storage' && typeof listener === 'function') {
          const index = storageListeners.indexOf(listener as (event: StorageEvent) => void);
          if (index >= 0) storageListeners.splice(index, 1);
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
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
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
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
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

test('waitForAuthReissue clears uncertainTransport when the marker expires without a storage event', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage } = installReissueBrowser(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());

  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls === 1) return new Response(null, { status: 503 });
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);

  let released = false;
  const barrier = waitForAuthReissue().then(() => { released = true; });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(released, false);

  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS - 1);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(released, false);

  t.mock.timers.tick(1);
  await barrier;
  assert.equal(released, true);
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 2);
});

test('after uncertain transport is released, a retry receiving 400 REFRESH_TOKEN_REUSE_DETECTED dispatches auth-session-expired', async (t) => {
  markAuthSessionEstablished();
  const { storage, dispatchStorageChange } = installReissueBrowser(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());

  const expiredEvents: Array<Record<string, unknown> | undefined> = [];
  (window as unknown as { dispatchEvent: (event: Event) => boolean }).dispatchEvent = (event: Event) => {
    if (event.type === 'auth-session-expired') {
      expiredEvents.push((event as CustomEvent<Record<string, unknown> | undefined>).detail);
    }
    return true;
  };

  let reissueCalls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/reissue')) {
      reissueCalls += 1;
      if (reissueCalls === 1) {
        return new Response(null, { status: 503 });
      }
      return new Response(JSON.stringify({
        code: 'REFRESH_TOKEN_REUSE_DETECTED',
        message: 'Refresh token reuse detected',
      }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ message: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  });

  // First reissue fails with 503, leaving uncertainTransport and the shared marker.
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);

  // Release uncertain transport (e.g., marker cleared / expired) and wait for release.
  storage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null } as StorageEvent);
  await waitForAuthReissue();

  // Caller path retries reissue and gets 400 REFRESH_TOKEN_REUSE_DETECTED -> triggers login prompt event.
  await assert.rejects(
    () => privateGet('/protected-resource'),
    (error: unknown) => error instanceof PrivateApiError && error.status === 401,
  );
  assert.equal(reissueCalls, 2);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
  assert.equal(expiredEvents.length, 1);
  assert.equal(expiredEvents[0]?.cause, 'reissue_failed');
  assert.match(String(expiredEvents[0]?.reissueError), /400/);
});
