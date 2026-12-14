import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAuthReissueUncertaintyForNewLogin,
  requestAuthReissue,
} from './authReissue';
import {
  AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS,
  AUTH_REISSUE_MARKER_TTL_MS,
  AUTH_REISSUE_PENDING_STORAGE_KEY,
  clearSharedAuthReissueForNewLogin,
} from './authReissueLock';
import {
  AuthOperationSupersededError,
  markAuthSessionEstablished,
  trackAuthLogout,
} from './authSessionGeneration';

// Every test here runs in a browser WITHOUT `navigator.locks` (plain-HTTP origin or an
// old webview), so requestAuthReissue exercises the in-page fallback queue end to end.
const installBrowserWithoutWebLocks = (t: TestContext, options: { brokenStorage?: boolean } = {}) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storedValues = new Map<string, string>();
  // `staleReads` makes the next N reads return null even when a value is stored: it
  // models tabs that each read "no marker" before any other tab's write is visible.
  const state = { staleReads: 0 };
  const writes: string[] = [];
  const storage = {
    getItem: (key: string) => {
      if (options.brokenStorage) throw new DOMException('storage blocked', 'SecurityError');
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

const flushMicrotasks = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

// Deterministic wait: yields to the event loop until `condition` holds (no wall-clock sleep).
const waitFor = async (condition: () => boolean, description: string): Promise<void> => {
  for (let attempt = 0; attempt < 1_000; attempt += 1) {
    if (condition()) return;
    await flushMicrotasks();
  }
  assert.fail(`condition never became true: ${description}`);
};

// Drives the claim-verify delay by hand instead of waiting for it.
const useControlledVerifyDelay = (t: TestContext) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return async () => {
    t.mock.timers.tick(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);
    await flushMicrotasks();
  };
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
  let markFetchStarted: (() => void) | undefined;
  const fetchStarted = new Promise<void>((resolve) => { markFetchStarted = resolve; });
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    markFetchStarted?.();
    await gate;
    return new Response(null, { status: 200 });
  });

  const first = requestAuthReissue();
  const second = requestAuthReissue();
  const third = requestAuthReissue();
  // The claim is verified after a short delay before the request is sent.
  await fetchStarted;
  await flushMicrotasks();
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
  const foreignMarker = JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + 60_000 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreignMarker);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 0);
  // The other tab still owns the marker; this tab must not clear it.
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), foreignMarker);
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
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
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
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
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

test('without Web Locks a stale marker from a closed tab is reclaimed and the reissue proceeds', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    JSON.stringify({ owner: 'closed-tab', expiresAt: Date.now() - 1 }),
  );
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 1);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('without Web Locks a legacy "pending" marker blocks only for one TTL after first observation', async (t) => {
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });
  const realNow = Date.now();
  let offset = 0;
  t.mock.method(Date, 'now', () => realNow + offset);

  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  writes.length = 0;
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 0);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending', 'the legacy value is never rewritten');
  assert.deepEqual(writes, []);

  offset = AUTH_REISSUE_MARKER_TTL_MS + 1;
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 1);
});

test('without Web Locks a transport failure marker self-heals after its TTL', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  t.after(() => clearAuthReissueUncertaintyForNewLogin());
  const realNow = Date.now();
  let offset = 0;
  t.mock.method(Date, 'now', () => realNow + offset);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls === 1) throw new TypeError('synthetic offline');
    return new Response(null, { status: 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.equal(calls, 1);

  offset = AUTH_REISSUE_MARKER_TTL_MS + 1;
  assert.equal(await requestAuthReissue(), true);
  assert.equal(calls, 2);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

type LockModule = typeof import('./authReissueLock');

// Tab B is a second, independent instance of the lock module (its own claim state),
// sharing only the cookie jar (fetch) and localStorage with tab A. It only sends a
// request if it wins its claim, exactly like the production caller.
const loadSecondTab = async (sendRequest: () => Promise<unknown>) => {
  const specifier = './authReissueLock.ts?tab=b';
  const lock = await (import(specifier) as Promise<LockModule>);
  return {
    attempt: async (): Promise<boolean> => {
      const won = await lock.beginSharedAuthReissue();
      if (won) await sendRequest();
      return won;
    },
  };
};

test('without Web Locks two tabs interleave claims (B writes last): exactly one request is sent, by the winner only', async (t) => {
  const { storage, state, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  const fetchers: string[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    fetchers.push(String(init?.method));
    return new Response(null, { status: 200 });
  });
  const tabB = await loadSecondTab(async () => { await fetch('/api/auth/reissue', { method: 'POST' }); });

  // Tab A reads "no marker" and writes its claim; its verify delay is now pending.
  state.staleReads = 1;
  const tabA = requestAuthReissue().then(() => true, (error: unknown) => {
    assert.ok(error instanceof AuthOperationSupersededError);
    return false;
  });
  await waitFor(() => writes.length === 1, 'tab A wrote its claim');
  assert.equal(state.staleReads, 0, 'tab A read no marker before writing');

  // Tab B also read "no marker" before A's write was visible, and writes last. Both
  // verify delays are still pending.
  state.staleReads = 1;
  const tabBAttempt = tabB.attempt();
  assert.equal(writes.length, 2);
  assert.equal(state.staleReads, 0);
  await flushMicrotasks();
  assert.deepEqual(fetchers, [], 'no request may be sent before the claims are verified');

  await tick();
  const [aWon, bWon] = await Promise.all([tabA, tabBAttempt]);
  assert.deepEqual([aWon, bWon], [false, true], 'the last writer (B) is the only winner');
  assert.deepEqual(fetchers, ['POST'], 'exactly one request: the loser never calls fetch');
  assert.equal(JSON.parse(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? 'null').owner,
    JSON.parse(writes[1]).owner, 'the winner still owns the marker');
});

test('without Web Locks two tabs interleave claims (A writes last): exactly one request is sent, by the winner only', async (t) => {
  const { state, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });
  const tabB = await loadSecondTab(async () => {
    // Would be a second POST with the same refresh cookie if B ever won.
    await fetch('/api/auth/reissue', { method: 'POST' });
  });

  state.staleReads = 1;
  const tabBAttempt = tabB.attempt();
  assert.equal(writes.length, 1);

  // Tab A has not yet read the marker (it starts later) but sees "none" as well.
  state.staleReads = 1;
  const tabA = requestAuthReissue();
  await waitFor(() => writes.length === 2, 'tab A wrote its claim after B');
  assert.equal(state.staleReads, 0);
  await flushMicrotasks();
  assert.equal(calls, 0, 'no request may be sent before the claims are verified');

  await tick();
  const [aResult, bWon] = await Promise.allSettled([tabA, tabBAttempt]);
  assert.equal(aResult.status, 'fulfilled');
  assert.equal(bWon.status === 'fulfilled' && bWon.value, false);
  assert.equal(calls, 1, 'exactly one request: the loser never calls fetch');
});

test('without Web Locks a claim overwritten during the verify window never sends a request', async (t) => {
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await waitFor(() => writes.length === 1, 'our claim was written');

  // Another tab overwrites our claim while our verify delay is pending.
  const rival = JSON.stringify({ owner: 'rival-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, rival);
  await flushMicrotasks();
  assert.equal(calls, 0);

  await tick();
  await attempt;
  assert.equal(calls, 0);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), rival);
});

test('without Web Locks a claim that expires during the verify window never sends a request', async (t) => {
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });
  const realNow = Date.now();
  let offset = 0;
  t.mock.method(Date, 'now', () => realNow + offset);

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await waitFor(() => writes.length === 1, 'our claim was written');
  assert.equal(calls, 0);

  // Same owner still stored, but its TTL lapsed before the verification ran.
  offset = AUTH_REISSUE_MARKER_TTL_MS + 1;
  await tick();
  await attempt;
  assert.equal(calls, 0);
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
});

test('without Web Locks a session change during the verify window releases the claim and sends nothing', async (t) => {
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await waitFor(() => writes.length === 1, 'our claim was written');
  markAuthSessionEstablished();

  await tick();
  await attempt;
  assert.equal(calls, 0);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null, 'the claimed marker is released');
});

test('without Web Locks a logout started during the verify window releases the claim and sends nothing', async (t) => {
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await waitFor(() => writes.length === 1, 'our claim was written');
  let resolveLogout: ((value: boolean) => void) | undefined;
  const logout = new Promise<boolean>((resolve) => { resolveLogout = resolve; });
  trackAuthLogout(logout);

  await tick();
  await attempt;
  assert.equal(calls, 0);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null, 'the claimed marker is released');

  resolveLogout?.(false);
  await logout;
});

test('without Web Locks the request timeout starts after the claim is verified, not before', async (t) => {
  const { writes } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  const events: string[] = [];
  t.mock.method(AbortSignal, 'timeout', () => {
    events.push('timeout-created');
    return new AbortController().signal;
  });
  let fetchStarted = false;
  t.mock.method(globalThis, 'fetch', async () => {
    fetchStarted = true;
    return new Response(null, { status: 200 });
  });

  const attempt = requestAuthReissue();
  await waitFor(() => writes.length === 1, 'our claim was written');
  await flushMicrotasks();
  assert.deepEqual(events, [], 'the timeout must not run during the verify delay');

  await tick();
  assert.equal(await attempt, true);
  assert.equal(fetchStarted, true);
  assert.deepEqual(events, ['timeout-created']);
});
