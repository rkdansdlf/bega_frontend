import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MISSING_EMAIL_VERIFICATION_TOKEN_MESSAGE,
  confirmEmailVerificationFromLocation,
  getEmailVerificationToken,
  getPendingVerificationEmail,
  phaseForEmailVerificationError,
  removeEmailVerificationTokenFromLocation,
} from './emailVerification';

test('가입 인증 링크의 토큰은 프래그먼트(#token=)에서 읽는다', () => {
  assert.equal(getEmailVerificationToken('', '#token=abc123'), 'abc123');
});

test('서버가 인코딩해 보낸 특수문자 토큰을 원래 값으로 복원한다', () => {
  // 백엔드는 UriUtils.encode 로 + & = 를 %2B %26 %3D 로 보낸다.
  assert.equal(
    getEmailVerificationToken('', '#token=token%2Bwith%26reserved%3Dchars'),
    'token+with&reserved=chars',
  );
});

test('프래그먼트가 없으면 쿼리(?token=)도 읽어 준다(이전 형식 링크 대비)', () => {
  assert.equal(getEmailVerificationToken('?token=legacy', ''), 'legacy');
});

test('둘 다 있으면 프래그먼트가 우선한다', () => {
  assert.equal(getEmailVerificationToken('?token=query', '#token=fragment'), 'fragment');
});

test('토큰이 없거나 비어 있으면 null 이다', () => {
  assert.equal(getEmailVerificationToken('', ''), null);
  assert.equal(getEmailVerificationToken('?foo=bar', '#other=1'), null);
  assert.equal(getEmailVerificationToken('', '#token='), null);
  assert.equal(getEmailVerificationToken('', '#token=%20'), null);
});

test('주소에서 token 만 지우고 다른 값은 보존한다', () => {
  assert.deepEqual(
    removeEmailVerificationTokenFromLocation('?redirect=/home&token=q', '#token=f&keep=1'),
    { search: '?redirect=%2Fhome', hash: '#keep=1' },
  );
  assert.deepEqual(removeEmailVerificationTokenFromLocation('', '#token=f'), { search: '', hash: '' });
});

test('확인은 주소창에서 토큰을 먼저 지운 뒤 요청한다', async () => {
  const calls: string[] = [];
  const result = await confirmEmailVerificationFromLocation(
    '',
    '#token=abc',
    (next) => calls.push(`replace:${next.search}|${next.hash}`),
    async (token) => {
      calls.push(`confirm:${token}`);
      return 'done';
    },
  );

  assert.equal(result, 'done');
  // 순서가 중요하다: 요청이 길어지거나 실패해도 토큰이 주소창에 남지 않아야 한다.
  assert.deepEqual(calls, ['replace:|', 'confirm:abc']);
});

test('토큰이 없으면 요청하지 않고 오류를 던진다', async () => {
  let confirmed = false;
  await assert.rejects(
    confirmEmailVerificationFromLocation('', '', () => {}, async () => {
      confirmed = true;
    }),
    { message: MISSING_EMAIL_VERIFICATION_TOKEN_MESSAGE },
  );
  assert.equal(confirmed, false);
});

test('서버 오류 코드를 화면 단계로 바꾼다', () => {
  assert.equal(phaseForEmailVerificationError('EMAIL_VERIFICATION_TOKEN_USED'), 'used');
  assert.equal(phaseForEmailVerificationError('EMAIL_VERIFICATION_TOKEN_EXPIRED'), 'expired');
  assert.equal(phaseForEmailVerificationError('INVALID_EMAIL_VERIFICATION_TOKEN'), 'invalid');
  assert.equal(phaseForEmailVerificationError('SOMETHING_ELSE'), 'error');
  assert.equal(phaseForEmailVerificationError(undefined), 'error');
  assert.equal(phaseForEmailVerificationError(null), 'error');
});

test('가입 응답이 인증 필요(true)일 때만 안내할 이메일을 돌려준다', () => {
  assert.equal(
    getPendingVerificationEmail({ data: { email: 'new@example.com', emailVerificationRequired: true } }, 'typed@example.com'),
    'new@example.com',
  );
});

test('가입 응답이 인증 불필요(false, 플래그 꺼짐)이거나 값이 없으면 null 이라 기존 자동 이동을 유지한다', () => {
  assert.equal(getPendingVerificationEmail({ data: { email: 'a@example.com', emailVerificationRequired: false } }, 'x@example.com'), null);
  assert.equal(getPendingVerificationEmail({ data: { email: 'a@example.com' } }, 'x@example.com'), null);
  assert.equal(getPendingVerificationEmail({ data: null }, 'x@example.com'), null);
  assert.equal(getPendingVerificationEmail({}, 'x@example.com'), null);
  assert.equal(getPendingVerificationEmail(undefined, 'x@example.com'), null);
  assert.equal(getPendingVerificationEmail(null, 'x@example.com'), null);
});

test('서버가 이메일을 주지 않으면 입력했던 이메일로 안내한다', () => {
  assert.equal(
    getPendingVerificationEmail({ data: { emailVerificationRequired: true } }, 'typed@example.com'),
    'typed@example.com',
  );
  assert.equal(
    getPendingVerificationEmail({ data: { email: '   ', emailVerificationRequired: true } }, 'typed@example.com'),
    'typed@example.com',
  );
});

test('emailVerificationRequired 가 true 가 아닌 truthy 값("true", 1)은 인증 필요로 보지 않는다', () => {
  // 서버 계약은 boolean 이다. 문자열 등을 느슨하게 받아들이면 자동 이동이 의도치 않게 멈춘다.
  assert.equal(
    getPendingVerificationEmail({ data: { email: 'a@example.com', emailVerificationRequired: 'true' as unknown as boolean } }, 'x@example.com'),
    null,
  );
  assert.equal(
    getPendingVerificationEmail({ data: { email: 'a@example.com', emailVerificationRequired: 1 as unknown as boolean } }, 'x@example.com'),
    null,
  );
});
