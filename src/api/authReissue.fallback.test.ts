import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAuthReissueUncertaintyForNewLogin,
  requestAuthReissue,
} from './authReissue';
import { AUTH_REISSUE_PENDING_STORAGE_KEY } from './authReissueLock';
import {
  AuthOperationSupersededError,
  trackAuthLogout,
} from './authSessionGeneration';

// Every test here runs in a browser WITHOUT `navigator.locks` (plain-HTTP origin or an
// old webview), so requestAuthReissue exercises the in-page fallback queue end to end.
const installBrowserWithoutWebLocks = (t: TestContext, options: { brokenStorage?: boolean } = {}) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storedValues = new Map<string, string>();
  const storage = {
    getItem: (key: string) => {
      if (options.brokenStorage) throw new DOMException('storage blocked', 'SecurityError');
      return storedValues.get(key) ?? null;
    },
    setItem: (key: string, value: string) => { storedValues.set(key, value); },
    removeItem: (key: string) => { storedValues.delete(key); },
  } as Storage;

  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      Cypress: true,
      localStorage: storage,
      location: { hostname: 'frontend.example.test', origin: 'http://frontend.example.test' },
      addEventListener: () => undefined,
    },
  });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  return { storage, storedValues };
};

test('without Web Locks a successful refresh sends the request and clears the shared marker', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 1);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);

  // The marker is gone, so a later expiry can reissue again.
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 2);
});

test('without Web Locks concurrent callers in one tab share a single reissue request', async (t) => {
  installBrowserWithoutWebLocks(t);
  let calls = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    await gate;
    return new Response(null, { status: 200 });
  });

  const first = requestAuthReissue();
  const second = requestAuthReissue();
  const third = requestAuthReissue();
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);

  release?.();
  assert.deepEqual(await Promise.all([first, second, third]), [true, true, true]);
  assert.equal(calls, 1);
});

test('without Web Locks a 401 from reissue clears the marker and reports failure', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));

  await assert.rejects(requestAuthReissue(), /Reissue failed with status 401/);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('without Web Locks a marker held by another tab blocks the request without touching the network', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 0);
  // The other tab still owns the marker; this tab must not clear it.
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending');
});

test('without Web Locks a server error keeps the marker and blocks further reissues until a fresh login', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 503 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending');
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 1);

  clearAuthReissueUncertaintyForNewLogin();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('without Web Locks a transport failure keeps the marker and blocks further reissues', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    throw new TypeError('synthetic offline');
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending');
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 1);
});

test('without Web Locks unusable browser storage fails closed instead of reissuing uncoordinated', async (t) => {
  installBrowserWithoutWebLocks(t, { brokenStorage: true });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), /coordination is unavailable/);
  assert.equal(calls, 0);
});

test('without Web Locks reissue still fails closed immediately while logout completion is pending', async (t) => {
  installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });
  let resolveLogout: ((value: boolean) => void) | undefined;
  const logout = new Promise<boolean>((resolve) => { resolveLogout = resolve; });
  trackAuthLogout(logout);

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  resolveLogout?.(false);
  await logout;
  assert.equal(calls, 0);
});
