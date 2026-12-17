import assert from 'node:assert/strict';
import test from 'node:test';

import {
  readEmailVerificationToken,
  stripEmailVerificationTokenFromUrl,
} from './emailVerificationToken';

test('가입 인증 토큰은 프래그먼트를 우선하고 쿼리로 폴백한다', () => {
  assert.equal(readEmailVerificationToken('?token=query-token', '#token=fragment-token'), 'fragment-token');
  assert.equal(readEmailVerificationToken('?token=query-token', ''), 'query-token');
  assert.equal(readEmailVerificationToken('', '#token=fragment-token'), 'fragment-token');
});

test('가입 인증 토큰은 URL 인코딩을 풀고 앞뒤 공백을 제거한다', () => {
  assert.equal(readEmailVerificationToken('', '#token=token%2Bwith%26reserved%3Dchars'), 'token+with&reserved=chars');
  assert.equal(readEmailVerificationToken('?token=%20padded%20', ''), 'padded');
});

test('가입 인증 토큰이 없거나 비어 있으면 빈 문자열이다', () => {
  assert.equal(readEmailVerificationToken('', ''), '');
  assert.equal(readEmailVerificationToken('?other=1', '#other=2'), '');
  assert.equal(readEmailVerificationToken('?token=', '#token='), '');
  assert.equal(readEmailVerificationToken('?token=%20%20', ''), '');
});

test('토큰 제거는 다른 쿼리·프래그먼트 값을 보존한다', () => {
  assert.equal(
    stripEmailVerificationTokenFromUrl('https://bega.test/signup/verify-email?token=old&redirect=%2Fhome#token=new&step=confirm'),
    '/signup/verify-email?redirect=%2Fhome#step=confirm',
  );
  assert.equal(
    stripEmailVerificationTokenFromUrl('https://bega.test/signup/verify-email?token=only'),
    '/signup/verify-email',
  );
  assert.equal(
    stripEmailVerificationTokenFromUrl('https://bega.test/signup/verify-email#token=only'),
    '/signup/verify-email',
  );
});
