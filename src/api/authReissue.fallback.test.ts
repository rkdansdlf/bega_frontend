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
  completeSharedAuthReissue,
} from './authReissueLock';
import {
  AuthOperationSupersededError,
  AuthReissueClaimLostError,
  clearAuthReissueStateForNewLogin,
  markAuthSessionEstablished,
  trackAuthLogout,
} from './authSessionGeneration';
import { useAuthStore } from '../store/authStore';
import { resolveProtectedRoutePresentation } from '../components/ProtectedRoute';
import { getPersistedAuthBootstrapMeta, hasPersistedAuthBootstrapHint, setPersistedAuthBootstrapHint } from '../utils/authBootstrap';

// Every test here runs in a browser WITHOUT `navigator.locks` (plain-HTTP origin or an
// old webview), so requestAuthReissue exercises the in-page fallback queue end to end.
const installBrowserWithoutWebLocks = (t: TestContext, options: { brokenStorage?: boolean } = {}) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storedValues = new Map<string, string>();
  const storageListeners = new Set<(event: StorageEvent) => void>();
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

  const dispatchStorageChange = (event: Partial<StorageEvent>) => {
    for (const listener of [...storageListeners]) {
      listener(event as StorageEvent);
    }
  };

  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      Cypress: true,
      localStorage: storage,
      location: { hostname: 'frontend.example.test', origin: 'http://frontend.example.test', pathname: '/mypage' },
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'storage' && typeof listener === 'function') {
          storageListeners.add(listener as (event: StorageEvent) => void);
        }
      },
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'storage' && typeof listener === 'function') {
          storageListeners.delete(listener as (event: StorageEvent) => void);
        }
      },
      dispatchEvent: () => true,
    },
  });
  // The legacy-marker observation record is module state; start every test clean.
  clearAuthReissueUncertaintyForNewLogin();
  t.after(() => {
    clearAuthReissueUncertaintyForNewLogin();
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalLocalStorage) Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });

  return { storage, storedValues, state, writes, dispatchStorageChange, storageListenerCount: () => storageListeners.size };
};

const flushMicrotasks = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

// Yields to the event loop until `condition` holds without fixed wall-clock sleep.
// Bound by monotonic elapsed time (not a small iteration count) so cold dynamic imports
// under CI CPU load cannot trip the assertion in ~20ms.
const waitFor = async (condition: () => boolean, description: string, timeoutMs = 5_000): Promise<void> => {
  const deadline = process.hrtime.bigint() + BigInt(timeoutMs) * 1_000_000n;
  while (process.hrtime.bigint() < deadline) {
    if (condition()) return;
    await flushMicrotasks();
  }
  assert.fail(`condition never became true: ${description}`);
};

// Models a busy peer tab: every time the waiter wakes (marker released) the peer re-takes the
// marker before the waiter's claim runs. Loops until the caller settles (no fixed iteration
// count, so a slow cold dynamic import cannot leave the waiter parked), then advances past the
// wait bound.
const driveBusyPeer = async (
  t: TestContext,
  storage: Storage,
  dispatchStorageChange: (event: Partial<StorageEvent>) => void,
  isSettled: () => boolean,
  storageListenerCount: () => number,
): Promise<void> => {
  const foreign = () => JSON.stringify({ owner: 'busy-' + Math.random(), expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS * 3 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreign());
  // The loops below count event-loop turns, not time. Under CI load the code under test can still be
  // inside a cold dynamic import (authStore loads ../api/auth lazily) when they run out; it then waits
  // on a mocked timer nobody ticks and node cancels the test. Start driving only once the claim is
  // waiting on the busy peer's marker.
  await waitFor(() => isSettled() || storageListenerCount() >= 2, 'claim is waiting on the busy peer');
  for (let i = 0; i < 400 && !isSettled(); i += 1) {
    await flushMicrotasks();
    storage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
    dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null });
    storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreign());
    await flushMicrotasks();
  }
  for (let i = 0; i < 20 && !isSettled(); i += 1) {
    t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS);
    await flushMicrotasks();
  }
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
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage } = installBrowserWithoutWebLocks(t);
  const foreignMarker = JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + 60_000 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreignMarker);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await flushMicrotasks();
  assert.equal(calls, 0);

  // Bounded wait ends after AUTH_REISSUE_MARKER_TTL_MS + margin; 60s foreign marker is still live.
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS + 100);
  await attempt;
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
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  writes.length = 0;
  const attempt = requestAuthReissue();
  await flushMicrotasks();
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS - 1);
  await flushMicrotasks();
  assert.equal(calls, 0);
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), 'pending', 'the legacy value is never rewritten');
  assert.deepEqual(writes, []);

  t.mock.timers.tick(1);
  await flushMicrotasks();
  t.mock.timers.tick(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);
  assert.equal(await attempt, true);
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
    complete: () => lock.completeSharedAuthReissue(),
  };
};

test('without Web Locks two tabs interleave claims (B writes last): exactly one request is sent while winner is in flight', async (t) => {
  const { storage, state, writes, dispatchStorageChange } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  const fetchers: string[] = [];
  let releaseWinner: (() => void) | undefined;
  const winnerGate = new Promise<void>((resolve) => { releaseWinner = resolve; });
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    fetchers.push(String(init?.method));
    if (fetchers.length === 1) await winnerGate;
    return new Response(null, { status: 200 });
  });
  const tabB = await loadSecondTab(async () => {
    await fetch('/api/auth/reissue', { method: 'POST' });
    completeSharedAuthReissueForTabB(tabB);
  });
  function completeSharedAuthReissueForTabB(tab: typeof tabB) {
    tab.complete();
    dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null });
  }

  // Tab A reads "no marker" and writes its claim; its verify delay is now pending.
  state.staleReads = 1;
  let tabAResolved = false;
  const tabA = requestAuthReissue().then((value) => {
    tabAResolved = true;
    return value;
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
  await flushMicrotasks();
  assert.deepEqual(fetchers, ['POST'], 'only the winner (B) sends a reissue while in flight');
  assert.equal(tabAResolved, false, 'the loser (A) waits while the winner holds the marker');
  assert.equal(JSON.parse(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? 'null').owner,
    JSON.parse(writes[1]).owner, 'the winner still owns the marker');

  // Once the winner completes and removes the marker, the loser proceeds through claim + reissue.
  releaseWinner?.();
  assert.equal(await tabBAttempt, true);
  await flushMicrotasks();
  await tick();
  assert.equal(await tabA, true);
  assert.deepEqual(fetchers, ['POST', 'POST'], 'loser sends its reissue only after winner finished');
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
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage, writes } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const attempt = assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  await waitFor(() => writes.length === 1, 'our claim was written');

  // Another tab overwrites our claim with a marker outlasting the wait bound while our verify delay is pending.
  const rival = JSON.stringify({ owner: 'rival-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS * 2 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, rival);
  await flushMicrotasks();
  assert.equal(calls, 0);

  t.mock.timers.tick(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);
  await flushMicrotasks();
  assert.equal(calls, 0);

  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS + 100);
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

test('without Web Locks two tabs bootstrap concurrently: loser sends no reissue while winner is in flight, then recovers authenticated (2 POSTs total)', async (t) => {
  const { storage, state, writes, dispatchStorageChange } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());

  const cookies = { access: 'expired', refresh: 'rt-1' };
  const reissuePosts: Array<{ actor: string; refreshUsed: string }> = [];
  let releaseWinnerPost: (() => void) | undefined;
  const winnerPostGate = new Promise<void>((resolve) => { releaseWinnerPost = resolve; });
  let markWinnerPostStarted: (() => void) | undefined;
  const winnerPostStarted = new Promise<void>((resolve) => { markWinnerPostStarted = resolve; });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/mypage')) {
      if (cookies.access === 'expired') {
        return new Response(JSON.stringify({ code: 'TOKEN_EXPIRED' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({
        data: { id: 77, email: 'winner-loser@example.com', name: 'Runner', role: 'ROLE_USER' },
      }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/auth/reissue')) {
      const refreshUsed = cookies.refresh;
      const isWinner = reissuePosts.length === 0;
      reissuePosts.push({ actor: isWinner ? 'winner' : 'loser', refreshUsed });
      if (isWinner) {
        markWinnerPostStarted?.();
        await winnerPostGate;
        cookies.access = 'fresh-1';
        cookies.refresh = 'rt-2';
      } else {
        cookies.access = 'fresh-2';
        cookies.refresh = 'rt-3';
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });

  const winnerLockSpecifier = './authReissueLock.ts?tab=bootstrap-winner';
  const winnerLock = await (import(winnerLockSpecifier) as Promise<LockModule>);
  const runWinnerBootstrap = async () => {
    const won = await winnerLock.beginSharedAuthReissue();
    assert.equal(won, true);
    const response = await fetch('/api/auth/reissue', { method: 'POST' });
    assert.equal(response.ok, true);
    winnerLock.completeSharedAuthReissue();
    dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null });
    return true;
  };

  // Tab A (loser) starts bootstrap; /mypage returns 401 and it writes its claim.
  state.staleReads = 1;
  const loserBootstrap = useAuthStore.getState().fetchProfileAndAuthenticate();
  await waitFor(() => writes.length === 1, 'loser wrote its claim');

  // Tab B (winner) read "no marker" before A's write was visible and writes last.
  state.staleReads = 1;
  const winnerBootstrap = runWinnerBootstrap();
  assert.equal(writes.length, 2);

  // Verify delay resolves: winner starts its POST; loser sends NO reissue while winner is in flight.
  await tick();
  await winnerPostStarted;
  await flushMicrotasks();
  assert.equal(reissuePosts.length, 1);
  assert.deepEqual(reissuePosts, [{ actor: 'winner', refreshUsed: 'rt-1' }]);

  // Winner finishes, rotates cookies, and clears the marker (fires storage event),
  // which immediately allows the loser to write its retry claim.
  releaseWinnerPost?.();
  assert.equal(await winnerBootstrap, true);
  await waitFor(() => writes.length === 3, 'loser wrote its retry claim');
  assert.equal(
    JSON.parse(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) ?? 'null')?.owner,
    JSON.parse(writes[2]).owner,
    'marker now belongs to loser retry, not winner',
  );

  // Loser runs claim verify delay, sends its POST with the rotated cookie (rt-2),
  // then retries /mypage and finishes authenticated (2 POSTs total, 0 concurrent).
  await tick();
  assert.equal(await loserBootstrap, true);
  assert.deepEqual(reissuePosts, [
    { actor: 'winner', refreshUsed: 'rt-1' },
    { actor: 'loser', refreshUsed: 'rt-2' },
  ]);
  assert.equal(useAuthStore.getState().user?.id, 77);
  assert.equal(useAuthStore.getState().isAuthLoading, false);
  assert.equal(resolveProtectedRoutePresentation({
    isAuthLoading: useAuthStore.getState().isAuthLoading,
    isLoggedIn: Boolean(useAuthStore.getState().user),
    shouldAttemptBootstrap: hasPersistedAuthBootstrapHint(),
  }), 'outlet');
});

test('without Web Locks losing tab wakes up via 250ms poll fallback when storage event is missed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage, writes, storageListenerCount } = installBrowserWithoutWebLocks(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());

  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    JSON.stringify({ owner: 'winner-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS }),
  );
  writes.length = 0;

  let mypageCalls = 0;
  let reissueCalls = 0;
  let authed = false;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/mypage')) {
      mypageCalls += 1;
      return authed
        ? new Response(JSON.stringify({ data: { id: 88, email: 'poll@example.com' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
        : new Response(null, { status: 401 });
    }
    if (url.endsWith('/api/auth/reissue')) {
      reissueCalls += 1;
      authed = true;
      return new Response(null, { status: 200 });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });

  const bootstrap = useAuthStore.getState().fetchProfileAndAuthenticate();
  await waitFor(() => mypageCalls === 1, 'initial /mypage 401 completed');
  // Same race as the bounded-wait test below: tick only once the waiter armed its timers.
  await waitFor(() => storageListenerCount() >= 2, 'marker waiter armed its timers');
  assert.equal(reissueCalls, 0);

  // Winner removes the marker WITHOUT dispatching a storage event.
  storage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  t.mock.timers.tick(250);
  await waitFor(() => writes.length === 1, 'loser retried claim after poll');
  t.mock.timers.tick(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);

  assert.equal(await bootstrap, true);
  assert.equal(reissueCalls, 1);
  assert.equal(useAuthStore.getState().user?.id, 88);
  assert.equal(useAuthStore.getState().isAuthLoading, false);
});

test('without Web Locks loser stops waiting when marker expires after winner fails, ending spinner cleanly', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage, writes, storageListenerCount } = installBrowserWithoutWebLocks(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());

  // Winner died / left an uncertain marker that expires after 1 TTL.
  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    JSON.stringify({ owner: 'dead-winner', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS }),
  );
  writes.length = 0;

  let mypageCalls = 0;
  let reissueCalls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/mypage')) {
      mypageCalls += 1;
      return new Response(null, { status: 401 });
    }
    if (url.endsWith('/api/auth/reissue')) {
      reissueCalls += 1;
      return new Response(null, { status: 401 });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });

  const bootstrap = useAuthStore.getState().fetchProfileAndAuthenticate();
  await waitFor(() => mypageCalls === 1, 'initial /mypage 401 completed');
  // Same race as the bounded-wait test below: tick only once the waiter armed its timers.
  await waitFor(() => storageListenerCount() >= 2, 'marker waiter armed its timers');
  assert.equal(reissueCalls, 0);

  // Advance to marker expiry; loser reclaims once, sees 401, and ends spinner in login-required state.
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS);
  await waitFor(() => writes.length === 1, 'loser reclaimed expired marker');
  t.mock.timers.tick(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);

  assert.equal(await bootstrap, false);
  assert.equal(reissueCalls, 1);
  assert.equal(useAuthStore.getState().isAuthLoading, false);
  assert.equal(useAuthStore.getState().user, null);
  assert.equal(hasPersistedAuthBootstrapHint(), false);
  assert.equal(resolveProtectedRoutePresentation({
    isAuthLoading: useAuthStore.getState().isAuthLoading,
    isLoggedIn: false,
    shouldAttemptBootstrap: hasPersistedAuthBootstrapHint(),
  }), 'login-required');
});

test('without Web Locks if marker remains held past bounded wait, bootstrap ends the spinner instead of hanging forever', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage, storageListenerCount } = installBrowserWithoutWebLocks(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());

  const foreignMarker = JSON.stringify({ owner: 'long-lived-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS * 3 });
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, foreignMarker);
  let mypageCalls = 0;
  let reissueCalls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    if (String(input).endsWith('/api/auth/mypage')) {
      mypageCalls += 1;
      return new Response(null, { status: 401 });
    }
    reissueCalls += 1;
    return new Response(null, { status: 200 });
  });

  const bootstrap = useAuthStore.getState().fetchProfileAndAuthenticate();
  await waitFor(() => mypageCalls === 1, 'initial /mypage 401 completed');
  // Tick only once the marker waiter has armed its mocked timers. A fixed number of
  // event-loop turns was not enough on a cold dynamic import: the tick then advanced no
  // timer, the bootstrap never settled, and node:test cancelled this and every later test
  // ("Promise resolution is still pending but the event loop has already resolved").
  // Each test gets a fresh window, so the shared observer adds one storage listener and
  // the waiter adds the second in the same synchronous block that schedules its timers.
  await waitFor(() => storageListenerCount() >= 2, 'marker waiter armed its timers');
  t.mock.timers.tick(AUTH_REISSUE_MARKER_TTL_MS + 100);

  assert.equal(await bootstrap, false);
  assert.equal(reissueCalls, 0);
  assert.equal(useAuthStore.getState().isAuthLoading, false);
  assert.equal(hasPersistedAuthBootstrapHint(), false);
  assert.equal(resolveProtectedRoutePresentation({
    isAuthLoading: useAuthStore.getState().isAuthLoading,
    isLoggedIn: false,
    shouldAttemptBootstrap: hasPersistedAuthBootstrapHint(),
  }), 'login-required');
});

test('without Web Locks AbortSignal cancels a waiting loser immediately', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { storage } = installBrowserWithoutWebLocks(t);
  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    JSON.stringify({ owner: 'other-tab', expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS }),
  );
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  const controller = new AbortController();
  const reason = new DOMException('caller aborted', 'AbortError');
  const attempt = requestAuthReissue(undefined, controller.signal);
  await flushMicrotasks();
  controller.abort(reason);

  await assert.rejects(attempt, (error: unknown) => error === reason);
  assert.equal(calls, 0);
});

test('without Web Locks three tabs racing on one expired session all recover without concurrent or stale reissues', async (t) => {
  const { storage, state, dispatchStorageChange } = installBrowserWithoutWebLocks(t);
  const tick = useControlledVerifyDelay(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());

  const cookies = { access: 'expired', refresh: 'rt-1' };
  const posts: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let releaseWinnerPost: (() => void) | undefined;
  const winnerGate = new Promise<void>((resolve) => { releaseWinnerPost = resolve; });
  let markWinnerStarted: (() => void) | undefined;
  const winnerStarted = new Promise<void>((resolve) => { markWinnerStarted = resolve; });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/mypage')) {
      return cookies.access === 'expired'
        ? new Response(null, { status: 401 })
        : new Response(JSON.stringify({ data: { id: 5, email: 'three@example.com', name: 'T', role: 'ROLE_USER' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
    }
    if (url.endsWith('/api/auth/reissue')) {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      const first = posts.length === 0;
      posts.push(cookies.refresh);
      if (first) {
        markWinnerStarted?.();
        await winnerGate;
      }
      cookies.refresh = 'rt-' + (posts.length + 1);
      cookies.access = 'fresh-' + posts.length;
      inFlight -= 1;
      return new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    throw new Error('unexpected fetch: ' + url);
  });

  const lockSpecifier = (name: string) => './authReissueLock.ts?tab=' + name;
  const winnerLock = await (import(lockSpecifier('three-winner')) as Promise<LockModule>);
  const tabCLock = await (import(lockSpecifier('three-c')) as Promise<LockModule>);

  // Tab A (real store) claims first, then the winner writes last and wins the verify.
  state.staleReads = 1;
  const tabA = useAuthStore.getState().fetchProfileAndAuthenticate();
  await waitFor(() => storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) !== null, 'tab A wrote its claim');
  state.staleReads = 1;
  const winner = (async () => {
    assert.equal(await winnerLock.beginSharedAuthReissue(), true);
    await fetch('/api/auth/reissue', { method: 'POST' });
    winnerLock.completeSharedAuthReissue();
  })();
  await tick();
  await winnerStarted;
  await flushMicrotasks();
  assert.deepEqual(posts, ['rt-1'], 'tab A (loser) sends nothing while the winner is in flight');

  // The winner finishes. Tab C wakes first and re-claims before tab A can, so A's
  // second claim loses and the old code threw here (login-required with fresh cookies).
  releaseWinnerPost?.();
  await winner;
  // Wake tab A with the marker absent, then let tab C write its claim before A's continuation runs.
  dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null });
  const tabC = (async () => {
    assert.equal(await tabCLock.beginSharedAuthReissue(), true);
    await fetch('/api/auth/reissue', { method: 'POST' });
    tabCLock.completeSharedAuthReissue();
    dispatchStorageChange({ key: AUTH_REISSUE_PENDING_STORAGE_KEY, newValue: null });
  })();
  await flushMicrotasks();
  await tick();
  await tabC;
  await flushMicrotasks();
  await tick();

  assert.equal(await tabA, true);
  assert.deepEqual(posts, ['rt-1', 'rt-2', 'rt-3'], 'each tab reissues exactly once, always with the cookie rotated by the previous tab');
  assert.equal(maxInFlight, 1, 'reissues never overlap');
  assert.equal(useAuthStore.getState().user?.id, 5);
  assert.equal(hasPersistedAuthBootstrapHint(), true);
});

test('without Web Locks a claim that keeps losing after every wake-up ends as AuthReissueClaimLostError without sending a reissue', async (t) => {
  const { storage, dispatchStorageChange, storageListenerCount } = installBrowserWithoutWebLocks(t);
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: 200 });
  });

  let done = false;
  const settled = requestAuthReissue().then(() => null, (error: unknown) => error).finally(() => { done = true; });
  await driveBusyPeer(t, storage, dispatchStorageChange, () => done, storageListenerCount);
  const error = await settled;
  assert.ok(error instanceof AuthReissueClaimLostError, 'claim loss is reported distinctly');
  assert.ok(error instanceof AuthOperationSupersededError, 'and still counts as superseded');
  assert.equal(calls, 0, 'no reissue is ever sent with the old refresh token');
});

test('without Web Locks a reissue 5xx keeps the bootstrap hint and only records the failure cooldown', async (t) => {
  installBrowserWithoutWebLocks(t);
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    if (String(input).endsWith('/api/auth/mypage')) return new Response(null, { status: 401 });
    return new Response(null, { status: 503 });
  });

  const before = Date.now();
  assert.equal(await useAuthStore.getState().fetchProfileAndAuthenticate(), false);

  assert.equal(useAuthStore.getState().isAuthLoading, false);
  assert.equal(useAuthStore.getState().user, null);
  assert.equal(hasPersistedAuthBootstrapHint(), true, '5xx keeps the hint (existing policy)');
  assert.ok((getPersistedAuthBootstrapMeta()?.lastFailureAt ?? 0) >= before, 'failure cooldown is recorded');
});

test('without Web Locks a lost claim clears the bootstrap hint and the failure cooldown is recorded', async (t) => {
  const { storage, dispatchStorageChange, storageListenerCount } = installBrowserWithoutWebLocks(t);
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  useAuthStore.getState().reset();
  setPersistedAuthBootstrapHint(true);
  t.after(() => useAuthStore.getState().reset());
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    if (String(input).endsWith('/api/auth/mypage')) return new Response(null, { status: 401 });
    throw new Error('no reissue expected');
  });

  let done = false;
  const bootstrap = useAuthStore.getState().fetchProfileAndAuthenticate().finally(() => { done = true; });
  await driveBusyPeer(t, storage, dispatchStorageChange, () => done, storageListenerCount);

  assert.equal(await bootstrap, false);
  assert.equal(hasPersistedAuthBootstrapHint(), false, 'a lost claim ends the spinner by clearing the hint');
  assert.notEqual(getPersistedAuthBootstrapMeta()?.lastFailureAt ?? null, null);
  assert.equal(useAuthStore.getState().isAuthLoading, false);
});

test('clearAuthReissueStateForNewLogin runs the registered reissue handler (marker and uncertain transport)', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return new Response(null, { status: calls === 1 ? 503 : 200 });
  });

  await assert.rejects(requestAuthReissue(), AuthOperationSupersededError);
  assert.notEqual(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null, 'uncertain transport leaves the marker');

  clearAuthReissueStateForNewLogin();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);
  assert.equal(await requestAuthReissue(), true, 'uncertain transport was cleared too, so a reissue can start');
});

test('clearAuthReissueStateForNewLogin falls back to removing the marker key when no handler is registered', async (t) => {
  const { storage } = installBrowserWithoutWebLocks(t);
  // A fresh module instance has no handler: authReissue.ts never registered with it.
  const isolatedSpecifier = './authSessionGeneration.ts?isolated=no-handler';
  const isolated = await (import(isolatedSpecifier) as Promise<typeof import('./authSessionGeneration')>);
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');

  isolated.clearAuthReissueStateForNewLogin();
  assert.equal(storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY), null);

  // Blocked storage must not break a fresh login.
  const blocked = installBrowserWithoutWebLocks(t, { brokenStorage: true });
  assert.ok(blocked.storage);
  assert.doesNotThrow(() => isolated.clearAuthReissueStateForNewLogin());
});

