import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchCurrentUserProfile, logoutUser } from './auth';
import { PrivateApiError } from './privateClient';

for (const invalidateAt of ['entry', 'profile-401', 'reissue', 'profile-success'] as const) {
  test(`obsolete profile work stops at ${invalidateAt}`, async (t) => {
    let active = invalidateAt !== 'entry';
    const urls: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = String(input);
      urls.push(url);
      const isReissue = url.endsWith('/auth/reissue');
      if (isReissue || invalidateAt === 'profile-401' || invalidateAt === 'profile-success') active = false;
      return new Response(JSON.stringify(isReissue ? { success: true } : {
        data: { id: 42, email: 'profile@example.invalid' },
      }), {
        status: isReissue || invalidateAt === 'profile-success' ? 200 : 401,
        headers: { 'content-type': 'application/json' },
      });
    });
    await assert.rejects(fetchCurrentUserProfile({ isCurrentRequest: () => active }), /superseded/);
    assert.equal(urls.length, invalidateAt === 'entry' ? 0 : invalidateAt === 'reissue' ? 2 : 1);
    assert.equal(urls.filter((url) => url.endsWith('/auth/reissue')).length, invalidateAt === 'reissue' ? 1 : 0);
  });
}

test('fetchCurrentUserProfile는 부트스트랩용 인증 예외 플래그를 전달한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({
      data: {
        id: 42,
        email: 'active.user@example.com',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const profile = await fetchCurrentUserProfile();

  assert.equal(profile.email, 'active.user@example.com');
  assert.match(requestUrl, /\/api\/auth\/mypage$/);
  assert.equal(requestInit?.method, 'GET');
  assert.equal(requestInit?.credentials, 'include');
});

test('fetchCurrentUserProfile는 401이면 silent reissue 후 프로필 조회를 다시 시도한다', async (t) => {
  const urls: string[] = [];
  let profileRequestCount = 0;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    urls.push(url);

    if (url.endsWith('/api/auth/mypage') && profileRequestCount++ === 0) {
      return new Response(JSON.stringify({
        code: 'TOKEN_EXPIRED',
        message: 'Unauthorized',
      }), {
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
      data: {
        id: 42,
        email: 'restored.user@example.com',
        cheerPoints: '17',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const profile = await fetchCurrentUserProfile();

  assert.equal(profile.email, 'restored.user@example.com');
  assert.equal(profile.cheerPoints, 17);
  assert.equal(urls.filter((url) => url.endsWith('/api/auth/mypage')).length, 2);
  assert.ok(urls.some((url) => url.endsWith('/api/auth/reissue')));
});

test('fetchCurrentUserProfile는 silent reissue가 실패하면 원래 401을 유지한다', async (t) => {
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

    return new Response(JSON.stringify({
      code: 'TOKEN_EXPIRED',
      message: 'Unauthorized',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(
    () => fetchCurrentUserProfile(),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 401);
      return true;
    },
  );
});

test('fetchCurrentUserProfile는 retryOn401=false면 401에서 재시도하지 않는다', async (t) => {
  const urls: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    urls.push(url);

    return new Response(JSON.stringify({
      code: 'TOKEN_EXPIRED',
      message: 'Unauthorized',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 401,
    });
  });

  await assert.rejects(
    () => fetchCurrentUserProfile({ retryOn401: false }),
    (error: unknown) => {
      assert.ok(error instanceof PrivateApiError);
      assert.equal(error.status, 401);
      return true;
    },
  );

  assert.equal(urls.filter((url) => url.endsWith('/api/auth/mypage')).length, 1);
  assert.equal(urls.some((url) => url.endsWith('/api/auth/reissue')), false);
});

test('logoutUser는 XSRF-TOKEN 쿠키 값을 logout POST header에 명시한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'theme=dark; XSRF-TOKEN=csrf-token%2Evalue' },
  });
  t.after(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;
    return new Response(null, { status: 204 });
  });

  await logoutUser();

  assert.match(requestUrl, /\/api\/auth\/logout$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.credentials, 'include');
  assert.equal(new Headers(requestInit?.headers).get('X-XSRF-TOKEN'), 'csrf-token.value');
});

test('logoutUser preserves the retryable revocation error contract', async (t) => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'XSRF-TOKEN=synthetic-csrf' },
  });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    code: 'LOGOUT_REVOCATION_UNAVAILABLE',
    message: 'Logout could not be completed. Please retry.',
  }), {
    headers: { 'content-type': 'application/json', 'retry-after': '1' },
    status: 503,
  }));

  await assert.rejects(logoutUser, (error: unknown) => {
    assert.ok(error instanceof PrivateApiError);
    assert.equal(error.status, 503);
    assert.equal(error.data?.code, 'LOGOUT_REVOCATION_UNAVAILABLE');
    return true;
  });
  assert.equal(fetch.mock.callCount(), 1);
});

test('logoutUser는 XSRF-TOKEN이 없으면 인증된 bootstrap 후 토큰을 실은 logout POST를 보낸다', async (t) => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'theme=dark' },
  });
  t.after(() => {
    delete (globalThis as { document?: unknown }).document;
  });
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requests.push({ url, init });
    if (url.endsWith('/api/auth/logout/csrf')) {
      Object.defineProperty(document, 'cookie', {
        configurable: true,
        value: 'theme=dark; XSRF-TOKEN=bootstrapped-csrf',
      });
    }
    return new Response(null, { status: 204 });
  });

  await logoutUser();

  assert.equal(requests.length, 2);
  assert.match(requests[0].url, /\/api\/auth\/logout\/csrf$/);
  assert.equal(requests[0].init?.method, 'GET');
  assert.equal(requests[0].init?.credentials, 'include');
  assert.match(requests[1].url, /\/api\/auth\/logout$/);
  assert.equal(requests[1].init?.method, 'POST');
  assert.equal(requests[1].init?.credentials, 'include');
  assert.equal(new Headers(requests[1].init?.headers).get('X-XSRF-TOKEN'), 'bootstrapped-csrf');
});

test('logoutUser는 CSRF bootstrap 실패 시 logout POST를 보내지 않고 재시도 가능한 미전송 오류를 반환한다', async (t) => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'theme=dark' },
  });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));

  await assert.rejects(() => logoutUser(), /로그아웃 CSRF 토큰/);
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(String(fetch.mock.calls[0].arguments[0]), /\/api\/auth\/logout\/csrf$/);
});

test('logoutUser는 bootstrap 대기 중 계정이 바뀌면 이전 세션의 logout POST를 보내지 않는다', async (t) => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'theme=dark' },
  });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
  let resolveBootstrap!: (response: Response) => void;
  const bootstrap = new Promise<Response>((resolve) => { resolveBootstrap = resolve; });
  let isCurrent = true;
  let logoutPosts = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/api/auth/logout/csrf')) return bootstrap;
    if (url.endsWith('/api/auth/logout')) logoutPosts += 1;
    return new Response(null, { status: 204 });
  });

  const logout = logoutUser(() => isCurrent);
  isCurrent = false;
  resolveBootstrap(new Response(null, { status: 204 }));

  await assert.rejects(logout, /superseded/);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(logoutPosts, 0);
});

test('logoutUser는 bootstrap 뒤 브라우저에 CSRF 쿠키가 없으면 logout POST를 보내지 않는다', async (t) => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { cookie: 'theme=dark' },
  });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));

  await assert.rejects(() => logoutUser(), /로그아웃 CSRF 토큰/);
  assert.equal(fetch.mock.callCount(), 1);
});
