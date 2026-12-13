import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAccountDeletionRecoveryInfo,
  requestAccountDeletionRecovery,
} from './accountDeletionRecoveryPublic';
import { AccountDeletionRecoveryRequestError } from '../utils/accountDeletionRecoveryError';

test('getAccountDeletionRecoveryInfo는 공개 recovery 조회 경로를 호출한다', async (t) => {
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
      success: true,
      data: {
        scheduledFor: '2026-04-02T09:00:00',
        alreadyRecovered: false,
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await getAccountDeletionRecoveryInfo('recovery-token');

  assert.equal(response.scheduledFor, '2026-04-02T09:00:00');
  assert.equal(response.alreadyRecovered, false);
  assert.match(requestUrl, /\/api\/auth\/account\/deletion\/recovery\/info$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.body, JSON.stringify({ token: 'recovery-token' }));
  assert.equal(requestInit?.credentials, 'include');
});

test('getAccountDeletionRecoveryInfo는 복구 완료 영수증 응답을 전달한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: true,
    data: { scheduledFor: null, alreadyRecovered: true },
  }), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  assert.deepEqual(await getAccountDeletionRecoveryInfo('recovery-token'), {
    scheduledFor: null,
    alreadyRecovered: true,
  });
});

test('requestAccountDeletionRecovery는 공개 recovery 취소 경로를 json body로 호출한다', async (t) => {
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
      success: true,
      message: '계정 삭제 예약이 취소되었습니다.',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  await requestAccountDeletionRecovery('recovery-token');

  assert.match(requestUrl, /\/api\/auth\/account\/deletion\/recovery$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.body, JSON.stringify({ token: 'recovery-token' }));
  assert.deepEqual(requestInit?.headers, {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  });
});

test('getAccountDeletionRecoveryInfo는 만료 오류 코드와 상태를 유지한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    code: 'RECOVERY_LINK_EXPIRED',
    message: '복구 링크가 만료되었습니다.',
  }), {
    headers: { 'content-type': 'application/json' },
    status: 400,
  }));

  await assert.rejects(
    getAccountDeletionRecoveryInfo('recovery-token'),
    (error: unknown) => {
      assert.ok(error instanceof AccountDeletionRecoveryRequestError);
      assert.equal(error.code, 'RECOVERY_LINK_EXPIRED');
      assert.equal(error.status, 400);
      return true;
    },
  );
});

test('requestAccountDeletionRecovery는 사용 불가 토큰 오류 코드를 유지한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: false,
    code: 'RECOVERY_LINK_ALREADY_USED',
    message: '이미 사용된 복구 링크입니다.',
  }), {
    headers: { 'content-type': 'application/json' },
    status: 400,
  }));

  await assert.rejects(
    requestAccountDeletionRecovery('recovery-token'),
    (error: unknown) => {
      assert.ok(error instanceof AccountDeletionRecoveryRequestError);
      assert.equal(error.code, 'RECOVERY_LINK_ALREADY_USED');
      assert.equal(error.status, 400);
      return true;
    },
  );
});

test('복구 API의 네트워크 오류는 토큰을 폐기하는 terminal 코드가 아니다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('network unavailable');
  });

  await assert.rejects(
    getAccountDeletionRecoveryInfo('recovery-token'),
    (error: unknown) => {
      assert.ok(error instanceof AccountDeletionRecoveryRequestError);
      assert.equal(error.code, undefined);
      assert.equal(error.status, undefined);
      return true;
    },
  );
});
