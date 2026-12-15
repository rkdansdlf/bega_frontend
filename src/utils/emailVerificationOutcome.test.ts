import assert from 'node:assert/strict';
import test from 'node:test';

import { PublicApiError } from '../api/publicClient';
import { classifyEmailVerificationFailure } from './emailVerificationOutcome';

const apiError = (status: number, code?: string, message = '서버 메시지') => (
  new PublicApiError(status, message, { code, message })
);

test('이미 사용된 인증 링크는 already-verified 이며 재시도할 수 없다', () => {
  const failure = classifyEmailVerificationFailure(apiError(400, 'EMAIL_VERIFICATION_TOKEN_USED'));
  assert.equal(failure.phase, 'already-verified');
  assert.equal(failure.retryable, false);
});

test('만료된 인증 링크는 expired 이며 재시도할 수 없다', () => {
  const failure = classifyEmailVerificationFailure(apiError(400, 'EMAIL_VERIFICATION_TOKEN_EXPIRED'));
  assert.equal(failure.phase, 'expired');
  assert.equal(failure.retryable, false);
});

test('유효하지 않은 인증 링크는 invalid 이며 재시도할 수 없다', () => {
  const failure = classifyEmailVerificationFailure(apiError(400, 'INVALID_EMAIL_VERIFICATION_TOKEN'));
  assert.equal(failure.phase, 'invalid');
  assert.equal(failure.retryable, false);
});

test('요청 제한(429)과 서버 오류(5xx)는 같은 토큰으로 다시 시도할 수 있다', () => {
  for (const status of [429, 500, 503]) {
    const failure = classifyEmailVerificationFailure(apiError(status));
    assert.equal(failure.phase, 'error', `status ${status}`);
    assert.equal(failure.retryable, true, `status ${status}`);
    assert.notEqual(failure.message, '');
  }
});

test('알 수 없는 4xx 는 오류로 표시하되 재시도 대상이 아니다', () => {
  const failure = classifyEmailVerificationFailure(apiError(400, 'SOMETHING_ELSE'));
  assert.equal(failure.phase, 'error');
  assert.equal(failure.retryable, false);
});

test('네트워크 실패는 재시도할 수 있다', () => {
  const failure = classifyEmailVerificationFailure(new TypeError('Failed to fetch'));
  assert.equal(failure.phase, 'error');
  assert.equal(failure.retryable, true);
  assert.notEqual(failure.message, '');
});
