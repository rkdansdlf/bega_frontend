import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { AUTH_REISSUE_LOCK_NAME } from './authReissueLock';
import { getAuthOperationRevision } from './authSessionGeneration';
import { DEV_PROXY_UPSTREAM_UNAVAILABLE } from './httpClientCore';
import { claimAuthSessionExpiry, markAuthSessionEstablished } from './authSessionGeneration';
import { PrivateApiError, privateDelete, privateGet, privatePost, requestPrivateReissue } from './privateClient';

const installNavigatorLocks = (t: TestContext, locks: LockManager): void => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks } });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else {
      // @ts-expect-error test cleanup
      delete globalThis.navigator;
    }
  });
};

test('privateGet preserves caller cancellation with default and disabled timeouts', async (t) => {
  const abortReasons = [
    new DOMException('Request cancelled by caller', 'AbortError'),
    new DOMException('Request cancelled with timeout disabled', 'AbortError'),
  ];
  const timeoutOptions: Array<number | null | undefined> = [undefined, null];
  let requestIndex = 0;

  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => (
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error('Expected the request to receive a signal'));
        return;
      }
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })
  ));

  for (const [index, timeoutMs] of timeoutOptions.entries()) {
    const controller = new AbortController();
    const request = privateGet('/users/profile', {
      signal: controller.signal,
      timeoutMs,
    });
    controller.abort(abortReasons[index]);
    requestIndex += 1;

    await assert.rejects(request, (error: unknown) => {
      assert.equal(error, abortReasons[index]);
      return true;
    });
  }

  assert.equal(requestIndex, 2);
});

test('privateGet preserves caller cancellation while reading a response body', async (t) => {
  const controller = new AbortController();
  const abortReason = new DOMException('Body read cancelled by caller', 'AbortError');
  let signal: AbortSignal | undefined;
  let markBodyReadStarted: (() => void) | undefined;
  const bodyReadStarted = new Promise<void>((resolve) => {
    markBodyReadStarted = resolve;
  });

  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    signal = init?.signal ?? undefined;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: () => new Promise<unknown>((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal?.reason), { once: true });
        markBodyReadStarted?.();
      }),
    } as Response;
  });

  const request = privateGet('/users/profile', { signal: controller.signal });
  await bodyReadStarted;
  controller.abort(abortReason);

  await assert.rejects(request, (error: unknown) => {
    assert.equal(error, abortReason);
    return true;
  });
});

test('privateGet still reports an internal deadline as a timeout', async (t) => {
  // AbortSignal.timeout() timers are unref'd; with nothing else pending the runner sees an idle
  // event loop and cancels this test (and every later one) before the 25ms deadline fires.
  const keepAlive = setTimeout(() => {}, 1000);
  t.after(() => clearTimeout(keepAlive));
  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => (
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error('Expected the request to receive a signal'));
        return;
      }
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })
  ));

  await assert.rejects(privateGet('/users/profile', { timeoutMs: 25 }), (error: unknown) => {
    assert.equal((error as Error).message, 'Request timed out after 25ms');
    return true;
  });
});

test('privateGet honors caller cancellation while waiting for a shared reissue', async (t) => {
  const controller = new AbortController();
  const abortReason = new DOMException('Cancelled while waiting for reissue', 'AbortError');
  let resolveReissue: ((response: Response) => void) | undefined;
  let markReissueStarted: (() => void) | undefined;
  const reissueStarted = new Promise<void>((resolve) => { markReissueStarted = resolve; });
  const events: Event[] = [];
  const abortListeners = new Set<EventListenerOrEventListenerObject>();
  const originalWindow = globalThis.window;
  const storedValues = new Map<string, string>();
  installNavigatorLocks(t, {
    request: async <T>(name: string, _options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => (
      callback({ name, mode: 'exclusive' } as Lock)
    ),
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager);

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storedValues.get(key) ?? null,
        setItem: (key: string, value: string) => { storedValues.set(key, value); },
        removeItem: (key: string) => { storedValues.delete(key); },
      },
      location: { hostname: 'localhost', origin: 'http://localhost' },
      dispatchEvent: (event: Event) => { events.push(event); return true; },
    },
  });
  t.after(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error test cleanup
      delete globalThis.window;
      return;
    }
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/api/auth/reissue')) {
      markReissueStarted?.();
      return new Promise<Response>((resolve) => { resolveReissue = resolve; });
    }
    const signal = init?.signal;
    if (signal) {
      const originalAdd = signal.addEventListener.bind(signal);
      const originalRemove = signal.removeEventListener.bind(signal);
      Object.defineProperties(signal, {
        addEventListener: {
          configurable: true,
          value: (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) => {
            if (type === 'abort' && listener) abortListeners.add(listener);
            return Reflect.apply(originalAdd, signal, [type, listener, options]);
          },
        },
        removeEventListener: {
          configurable: true,
          value: (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) => {
            if (type === 'abort' && listener) abortListeners.delete(listener);
            return Reflect.apply(originalRemove, signal, [type, listener, options]);
          },
        },
      });
    }
    return new Response('{"message":"Unauthorized"}', {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  const request = privateGet('/users/profile', { signal: controller.signal });
  await reissueStarted;
  assert.equal(abortListeners.size, 2);
  controller.abort(abortReason);

  await assert.rejects(request, (error: unknown) => {
    assert.equal(error, abortReason);
    return true;
  });
  const abortListenerCountAfterCancellation = abortListeners.size;
  resolveReissue?.(new Response('{"success":true}', {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(abortListenerCountAfterCancellation, 0);
  assert.deepEqual(events, []);
});

test('one cancelled caller does not cancel a queued reissue still awaited by another caller', async (t) => {
  let releaseLock: (() => void) | undefined;
  let markLockQueued: (() => void) | undefined;
  const lockQueued = new Promise<void>((resolve) => { markLockQueued = resolve; });
  const lockReleased = new Promise<void>((resolve) => { releaseLock = resolve; });
  let lockSignal: AbortSignal | undefined;
  let reissueCalls = 0;
  t.after(() => releaseLock?.());

  installNavigatorLocks(t, {
    request: async <T>(name: string, options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => {
      lockSignal = options.signal;
      markLockQueued?.();
      await lockReleased;
      if (lockSignal?.aborted) throw lockSignal.reason;
      return callback({ name, mode: 'exclusive' } as Lock);
    },
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager);
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/api/auth/reissue')) {
      reissueCalls += 1;
      return new Response('{"success":true}', { status: 200 });
    }
    return new Response('', { status: 200 });
  });

  const controller = new AbortController();
  const revision = getAuthOperationRevision();
  const cancelledWaiter = requestPrivateReissue(revision, controller.signal);
  const remainingWaiter = requestPrivateReissue(revision);
  await lockQueued;
  await new Promise<void>((resolve) => setImmediate(resolve));
  await new Promise<void>((resolve) => setTimeout(resolve, 10));
  controller.abort(new DOMException('One caller stopped waiting', 'AbortError'));

  await assert.rejects(cancelledWaiter, { name: 'AbortError' });
  assert.equal(lockSignal?.aborted, false);
  releaseLock?.();
  assert.equal(await remainingWaiter, true);
  assert.equal(reissueCalls, 1);
});

test('a timed out caller cancels its queued reissue before it can mutate the refresh cookie', { timeout: 5_000 }, async (t) => {
  let releaseLock: (() => void) | undefined;
  let markLockQueued: (() => void) | undefined;
  const lockQueued = new Promise<void>((resolve) => { markLockQueued = resolve; });
  const lockReleased = new Promise<void>((resolve) => { releaseLock = resolve; });
  let lockSignal: AbortSignal | undefined;
  const urls: string[] = [];
  const requestHandle = setInterval(() => {}, 1_000);
  t.after(() => clearInterval(requestHandle));
  t.after(() => releaseLock?.());

  installNavigatorLocks(t, {
    request: async <T>(name: string, options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => {
      lockSignal = options.signal;
      markLockQueued?.();
      await lockReleased;
      if (lockSignal?.aborted) throw lockSignal.reason;
      return callback({ name, mode: 'exclusive' } as Lock);
    },
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager);
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    urls.push(url);
    return new Response('{"message":"Unauthorized"}', {
      headers: { 'content-type': 'application/json' },
      status: url.endsWith('/api/auth/reissue') ? 200 : 401,
    });
  });

  await assert.rejects(privateGet('/users/profile', { timeoutMs: 25 }), (error: unknown) => {
    assert.equal((error as Error).message, 'Request timed out after 25ms');
    return true;
  });
  await lockQueued;
  assert.equal(lockSignal?.aborted, true);
  releaseLock?.();
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(urls.some((url) => url.endsWith('/api/auth/reissue')), false);
});

test('privateGet deadline includes time spent waiting for reissue and prevents replay', { timeout: 5_000 }, async (t) => {
  const requestUrls: string[] = [];
  let resolveReissue: ((response: Response) => void) | undefined;
  let markReissueStarted: (() => void) | undefined;
  const reissueStarted = new Promise<void>((resolve) => { markReissueStarted = resolve; });
  const requestHandle = setInterval(() => {}, 1_000);
  t.after(() => clearInterval(requestHandle));

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    requestUrls.push(url);
    if (url.endsWith('/api/auth/reissue')) {
      markReissueStarted?.();
      return new Promise<Response>((resolve) => { resolveReissue = resolve; });
    }
    return new Response('{"message":"Unauthorized"}', {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(privateGet('/users/profile', { timeoutMs: 25 }), (error: unknown) => {
    assert.equal((error as Error).message, 'Request timed out after 25ms');
    return true;
  });
  await reissueStarted;
  resolveReissue?.(new Response('{"success":true}', {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(requestUrls.filter((url) => url.endsWith('/api/users/profile')).length, 1);
});

test('malformed JSON 401 still reissues and retries while preserving the final HTTP status', async (t) => {
  let profileRequests = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/api/auth/reissue')) {
      return new Response('{"success":true}', {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }
    profileRequests += 1;
    if (profileRequests === 1) {
      return new Response('{"message":', {
        headers: { 'content-type': 'application/json' },
        status: 401,
      });
    }
    return new Response('{"message":', {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(privateGet('/users/profile'), (error: unknown) => {
    assert.ok(error instanceof PrivateApiError);
    assert.equal(error.status, 401);
    return true;
  });
  assert.equal(profileRequests, 2);
});

test('privatePost는 401 후 reissue 성공 시 원 요청을 한 번 재시도한다', async (t) => {
  const urls: string[] = [];
  let requestCount = 0;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    urls.push(url);

    if (url.endsWith('/api/users/profile/%40slug/follow') && requestCount++ === 0) {
      return new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', message: 'Unauthorized' }), {
        headers: { 'content-type': 'application/json' },
        status: 401,
      });
    }

    if (url.endsWith('/api/auth/reissue')) {
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }

    return new Response(JSON.stringify({
      following: true,
      notifyNewPosts: false,
      followerCount: 11,
      followingCount: 5,
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await privatePost<{ following: boolean }, undefined>('/users/profile/%40slug/follow');

  assert.equal(response.following, true);
  assert.equal(urls.filter((url) => url.endsWith('/api/users/profile/%40slug/follow')).length, 2);
  assert.ok(urls.some((url) => url.endsWith('/api/auth/reissue')));
});

test('reissue 성공은 새 인증 세대를 열어 이후 만료를 다시 알릴 수 있게 한다', async (t) => {
  markAuthSessionEstablished();
  assert.equal(claimAuthSessionExpiry(), true);
  assert.equal(claimAuthSessionExpiry(), false);

  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ success: true }), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  await requestPrivateReissue();
  assert.equal(claimAuthSessionExpiry(), true);
});

test('requestPrivateReissue holds the shared browser lock while sending the refresh request', async (t) => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const lockRequests: string[] = [];
  let lockHeld = false;

  const locks = {
    request: async <T>(name: string, _options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => {
      lockRequests.push(name);
      lockHeld = true;
      try {
        return await callback({ name, mode: 'exclusive' } as Lock);
      } finally {
        lockHeld = false;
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

  t.mock.method(globalThis, 'fetch', async () => {
    assert.equal(lockHeld, true);
    return new Response('{"success":true}', { status: 200 });
  });

  await requestPrivateReissue();
  assert.deepEqual(lockRequests, [AUTH_REISSUE_LOCK_NAME]);
});

test('privatePost는 reissue 실패 시 auth-session-expired를 dispatch하고 에러를 던진다', async (t) => {
  markAuthSessionEstablished();
  const events: Array<Record<string, unknown> | undefined> = [];
  const originalWindow = globalThis.window;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        hostname: 'localhost',
        origin: 'http://localhost',
      },
      dispatchEvent: (event: Event) => {
        const customEvent = event as CustomEvent<Record<string, unknown> | undefined>;
        events.push(customEvent.detail);
        return true;
      },
    },
  });

  t.after(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error test cleanup
      delete globalThis.window;
      return;
    }

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
  });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    if (url.endsWith('/api/auth/reissue')) {
      return new Response(JSON.stringify({ message: 'Unauthorized' }), {
        headers: { 'content-type': 'application/json' },
        status: 401,
      });
    }

    return new Response(JSON.stringify({ message: 'Unauthorized' }), {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(
    () => privatePost('/users/profile/%40slug/follow'),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 401);
      return true;
    },
  );

  assert.equal(events.length, 1);
  assert.equal(events[0]?.cause, 'reissue_failed');
});

test('private client는 같은 세션 만료는 한 번만 알리고 새 세션 만료는 다시 알린다', async (t) => {
  const events: Event[] = [];
  const originalWindow = globalThis.window;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        hostname: 'localhost',
        origin: 'http://localhost',
      },
      dispatchEvent: (event: Event) => {
        events.push(event);
        return true;
      },
    },
  });

  t.after(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error test cleanup
      delete globalThis.window;
      return;
    }
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
  });

  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ message: 'Unauthorized' }), {
    headers: { 'content-type': 'application/json' },
    status: 401,
  }));

  markAuthSessionEstablished();
  await assert.rejects(privateGet('/dm/rooms/my'), PrivateApiError);
  await assert.rejects(privateGet('/dm/rooms/my'), PrivateApiError);
  assert.equal(events.length, 1);

  markAuthSessionEstablished();
  await assert.rejects(privateGet('/dm/rooms/my'), PrivateApiError);
  assert.equal(events.length, 2);
});

test('privateGet classifies an empty development proxy 500 as upstream unavailable', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', {
    headers: { 'content-type': 'text/plain' },
    status: 500,
    statusText: 'Internal Server Error',
  }));

  await assert.rejects(
    privateGet('/auth/mypage', { skipAuthSessionHandling: true }),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 500);
      assert.equal(error.data?.code, DEV_PROXY_UPSTREAM_UNAVAILABLE);
      assert.match(error.message, /Development API proxy upstream is unavailable/);
      return true;
    },
  );
});

test('privateDelete는 delete body와 query params를 함께 전송한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({ success: true }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await privateDelete<{ success: boolean }, { password: string }>('/auth/account', {
    body: { password: 'Secret123!' },
    params: { reason: 'user-request' },
    skipAuthSessionHandling: true,
  });

  assert.deepEqual(response, { success: true });
  assert.match(requestUrl, /\/api\/auth\/account\?reason=user-request$/);
  assert.equal(requestInit?.method, 'DELETE');
  assert.equal(requestInit?.credentials, 'include');
  assert.equal(requestInit?.body, JSON.stringify({ password: 'Secret123!' }));
});

const captureAuthExpiryEvents = (t: TestContext) => {
  const events: Array<Record<string, unknown> | undefined> = [];
  const originalWindow = globalThis.window;
  const storedValues = new Map<string, string>();

  // 재발급은 Web Locks 와 localStorage 를 전제로 하므로 가짜 window 에도 함께 제공한다.
  installNavigatorLocks(t, {
    request: async <T>(name: string, _options: LockOptions, callback: (lock: Lock | null) => T | PromiseLike<T>) => (
      callback({ name, mode: 'exclusive' } as Lock)
    ),
    query: async () => ({ held: [], pending: [] }),
  } as unknown as LockManager);

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storedValues.get(key) ?? null,
        setItem: (key: string, value: string) => { storedValues.set(key, value); },
        removeItem: (key: string) => { storedValues.delete(key); },
      },
      location: {
        hostname: 'localhost',
        origin: 'http://localhost',
      },
      dispatchEvent: (event: Event) => {
        const customEvent = event as CustomEvent<Record<string, unknown> | undefined>;
        events.push(customEvent.detail);
        return true;
      },
    },
  });

  t.after(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error test cleanup
      delete globalThis.window;
      return;
    }

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
  });

  return events;
};

test('privatePost는 reissue 후에도 401이면 request_unauthorized로 한 번만 알리고 재발급은 한 번만 한다', async (t) => {
  markAuthSessionEstablished();
  const events = captureAuthExpiryEvents(t);
  const reissueUrls: string[] = [];
  const followUrls: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    if (url.endsWith('/api/auth/reissue')) {
      reissueUrls.push(url);
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }

    followUrls.push(url);
    return new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', message: 'Unauthorized' }), {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(
    () => privatePost('/users/profile/%40slug/follow'),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 401);
      return true;
    },
  );

  assert.equal(reissueUrls.length, 1);
  assert.equal(followUrls.length, 2);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.cause, 'request_unauthorized');
});

test('skipAuthSessionHandling 요청은 401이어도 재발급하지 않고 만료 알림도 보내지 않는다', async (t) => {
  markAuthSessionEstablished();
  const events = captureAuthExpiryEvents(t);
  const urls: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    urls.push(url);

    return new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', message: 'Unauthorized' }), {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(
    () => privateGet('/auth/mypage', { skipAuthSessionHandling: true }),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 401);
      return true;
    },
  );

  assert.equal(urls.length, 1);
  assert.equal(urls.filter((url) => url.endsWith('/api/auth/reissue')).length, 0);
  assert.equal(events.length, 0);
});
