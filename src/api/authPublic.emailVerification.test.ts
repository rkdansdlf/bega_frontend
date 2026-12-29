import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  EMAIL_NOT_VERIFIED_CODE,
  LoginEmailNotVerifiedError,
  loginUser,
} from './authPublic';
import SignUpStatusPanel from '../components/auth/SignUpStatusPanel';

const originalFetch = globalThis.fetch;

test('loginUser throws LoginEmailNotVerifiedError on 403 EMAIL_NOT_VERIFIED with payload email fallback', async (t) => {
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = (async () => new Response(JSON.stringify({
    success: false,
    code: EMAIL_NOT_VERIFIED_CODE,
    message: '이메일 인증이 필요합니다. 가입 시 받은 인증 메일의 링크를 열어주세요.',
    data: {
      email: 'normalized@example.com',
      emailVerificationRequired: true,
    },
  }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch;

  await assert.rejects(
    () => loginUser({ email: 'Raw@Example.com', password: 'Password1!' }),
    (error: unknown) => {
      assert.ok(error instanceof LoginEmailNotVerifiedError);
      assert.equal(error.code, 'EMAIL_NOT_VERIFIED');
      assert.equal(error.email, 'normalized@example.com');
      assert.match(error.message, /이메일 인증이 필요합니다/);
      return true;
    },
  );
});

test('SignUpStatusPanel shows email verification guidance on signup success', () => {
  const html = renderToStaticMarkup(createElement(SignUpStatusPanel, {
    isSuccess: true,
    error: null,
  }));

  assert.match(html, /회원가입이 완료되었습니다/);
  assert.match(html, /인증 메일을 발송했습니다/);
});
