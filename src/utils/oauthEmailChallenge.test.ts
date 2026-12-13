import assert from 'node:assert/strict';
import test from 'node:test';

import {
  confirmOAuthEmailChallengeFromLocation,
  getOAuthEmailChallengeEntry,
  getOAuthEmailChallengeToken,
  removeOAuthEmailChallengeTokenFromLocation,
  removeOAuthEmailChallengeTokenFromSearch,
} from './oauthEmailChallenge';
import { isRetryableOAuthEmailChallengeError } from './oauthEmailChallengeRetry';

test('지원하는 OAuth 이메일 오류와 challengeId만 챌린지 진입으로 해석한다', () => {
  assert.deepEqual(
    getOAuthEmailChallengeEntry('?error=oauth2_email_required&challengeId=challenge-1'),
    { challengeId: 'challenge-1', reason: 'oauth2_email_required' },
  );
  assert.deepEqual(
    getOAuthEmailChallengeEntry('?error=oauth2_email_verification_required&challengeId=challenge-2'),
    { challengeId: 'challenge-2', reason: 'oauth2_email_verification_required' },
  );
  assert.equal(getOAuthEmailChallengeEntry('?error=oauth2_email_required'), null);
  assert.equal(getOAuthEmailChallengeEntry('?error=oauth2_auth_failed&challengeId=challenge-3'), null);
});

test('OAuth 이메일 확인은 일시적 네트워크·408·429·서버 오류만 재시도 가능하다', () => {
  assert.equal(isRetryableOAuthEmailChallengeError({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }), true);
  assert.equal(isRetryableOAuthEmailChallengeError(new TypeError('Failed to fetch')), true);
  assert.equal(isRetryableOAuthEmailChallengeError(new Error('Request timed out after 1000ms')), true);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 408, message: 'Request timeout' }), true);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 429, message: 'Too many requests' }), true);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 503, message: 'Service unavailable' }), true);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 400, message: 'Invalid token' }), false);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 401, message: 'Unauthorized' }), false);
  assert.equal(isRetryableOAuthEmailChallengeError({ status: 410, data: { code: 'OAUTH_EMAIL_CHALLENGE_EXPIRED' }, message: 'Expired' }), false);
});

test('확인 토큰을 URL query에서 제거하고 나머지 상태는 유지한다', () => {
  assert.equal(
    removeOAuthEmailChallengeTokenFromSearch('?challengeId=challenge-1&token=top-secret&redirect=%2Fhome'),
    '?challengeId=challenge-1&redirect=%2Fhome',
  );
  assert.equal(removeOAuthEmailChallengeTokenFromSearch('?token=top-secret'), '');
});

test('fragment 토큰을 우선 읽고 기존 query 링크도 지원한다', () => {
  assert.equal(getOAuthEmailChallengeToken('?challengeId=challenge-1', '#token=fragment-token'), 'fragment-token');
  assert.equal(getOAuthEmailChallengeToken('?challengeId=challenge-1&token=legacy-token'), 'legacy-token');
  assert.equal(getOAuthEmailChallengeToken('?challengeId=challenge-1'), null);
});

test('query와 fragment의 토큰을 제거하고 나머지 URL 상태를 보존한다', () => {
  assert.deepEqual(
    removeOAuthEmailChallengeTokenFromLocation(
      '?challengeId=challenge-1&token=legacy-token&redirect=%2Fhome',
      '#token=fragment-token&view=confirm',
    ),
    {
      search: '?challengeId=challenge-1&redirect=%2Fhome',
      hash: '#view=confirm',
    },
  );
});

test('token을 먼저 URL에서 제거한 뒤 확인 함수에만 전달한다', async () => {
  const calls: string[] = [];

  const result = await confirmOAuthEmailChallengeFromLocation(
    '?challengeId=challenge-1&token=top-secret',
    '#token=top-secret',
    (nextLocation) => calls.push(`replace:${nextLocation.search}${nextLocation.hash}`),
    async (token) => {
      calls.push(`confirm:${token}`);
      return 'VERIFIED';
    },
  );

  assert.equal(result, 'VERIFIED');
  assert.deepEqual(calls, [
    'replace:?challengeId=challenge-1',
    'confirm:top-secret',
  ]);
});

test('query에 확인 토큰이 없으면 API를 호출하지 않는다', async () => {
  let confirmationCalls = 0;

  await assert.rejects(
    confirmOAuthEmailChallengeFromLocation(
      '?challengeId=challenge-1',
      '',
      () => undefined,
      async () => {
        confirmationCalls += 1;
        return 'VERIFIED';
      },
    ),
    /이메일 확인 토큰이 없습니다/,
  );
  assert.equal(confirmationCalls, 0);
});
