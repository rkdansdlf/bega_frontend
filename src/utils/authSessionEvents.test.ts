import assert from 'node:assert/strict';
import test from 'node:test';

import {
  handleAuthSessionExpiredEvent,
  publishAuthSessionChanged,
  subscribeToAuthSessionChanges,
} from './authSessionEvents';

test('루트 auth session handler는 로컬 세션을 비우고 로그인 요구 상태를 연다', () => {
  const calls: string[] = [];

  handleAuthSessionExpiredEvent(new Event('auth-session-expired'), {
    logout: (skipServerLogout) => calls.push(`logout:${skipServerLogout}`),
    requireLogin: () => calls.push('requireLogin'),
  });

  assert.deepEqual(calls, ['logout:true', 'requireLogin']);
});

test('인증 만료 로그는 동적 경로 식별자와 오류 메시지를 제외한다', (t) => {
  const calls: string[] = [];
  const warnings: unknown[][] = [];
  t.mock.method(console, 'warn', (...args: unknown[]) => { warnings.push(args); });
  const detail = {
    cause: 'reissue_failed',
    requestUrl: '/api/users/private-handle-217/sessions/session-secret',
    requestMethod: 'GET',
    requestStatus: 401,
    requestCode: 'AUTH_FAILED',
    reissueError: 'failure for private-email-217@example.test',
  };

  handleAuthSessionExpiredEvent(Object.assign(new Event('auth-session-expired'), { detail }), {
    logout: (skipServerLogout) => calls.push(`logout:${skipServerLogout}`),
    requireLogin: () => calls.push('requireLogin'),
  });

  assert.deepEqual(warnings, [[
    '[auth] session expired',
    { cause: 'reissue_failed', requestStatus: 401 },
  ]]);
  assert.deepEqual(calls, ['logout:true', 'requireLogin']);
});

test('교차 탭 알림은 opaque storage 신호만 보내고 지정 키의 변경만 전달한다', () => {
  const tabBEvents = new EventTarget();
  let syncs = 0;
  const stopListening = subscribeToAuthSessionChanges(() => { syncs += 1; }, tabBEvents as unknown as Window);
  const tabAStorage = {
    setItem: (key: string, value: string) => {
      assert.equal(key, 'bega-auth-session-changed');
      assert.match(value, /^\d+:[a-z0-9]+$/);
      const event = Object.assign(new Event('storage'), { key, oldValue: null, newValue: value });
      tabBEvents.dispatchEvent(event);
    },
  };

  publishAuthSessionChanged(tabAStorage);
  tabBEvents.dispatchEvent(Object.assign(new Event('storage'), {
    key: 'unrelated-storage-key', oldValue: null, newValue: 'changed',
  }));
  stopListening();
  publishAuthSessionChanged(tabAStorage);

  assert.equal(syncs, 1);
});
