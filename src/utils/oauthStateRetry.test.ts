import assert from 'node:assert/strict';
import test from 'node:test';

import { isRetryableOAuthStateConsumeError } from './oauthStateRetry';

test('OAuth state 소비는 일시 네트워크·408·429·서버 오류만 재시도할 수 있다', () => {
  assert.equal(isRetryableOAuthStateConsumeError({ status: 408, message: 'Request timeout' }), true);
  assert.equal(isRetryableOAuthStateConsumeError({ status: 429, message: 'Too many requests' }), true);
  assert.equal(isRetryableOAuthStateConsumeError({ status: 503, message: 'Service unavailable' }), true);
  assert.equal(isRetryableOAuthStateConsumeError({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }), true);
  assert.equal(isRetryableOAuthStateConsumeError(new TypeError('Failed to fetch')), true);
});

test('OAuth state 소비는 잘못되거나 이미 소비된 토큰을 재시도하지 않는다', () => {
  assert.equal(isRetryableOAuthStateConsumeError({ status: 400, message: 'Invalid state' }), false);
  assert.equal(isRetryableOAuthStateConsumeError({ status: 401, message: 'Unauthorized' }), false);
  assert.equal(isRetryableOAuthStateConsumeError({ status: 404, message: 'State not found' }), false);
  assert.equal(isRetryableOAuthStateConsumeError({ status: 410, message: 'State expired' }), false);
  assert.equal(isRetryableOAuthStateConsumeError({
    status: 503,
    data: { code: 'OAUTH2_STATE_NOT_FOUND' },
    message: 'State not found',
  }), false);
});
