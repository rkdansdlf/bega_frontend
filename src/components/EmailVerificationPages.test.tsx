import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/test-auth-asset.webp";',
      };
    }

    if (url.endsWith('.css')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {};',
      };
    }

    return nextLoad(url, context);
  },
});

const [
  { default: EmailVerificationConfirm },
  { default: EmailVerificationResend },
  { default: SignUpStatusPanel },
] = await Promise.all([
  import('./EmailVerificationConfirm'),
  import('./EmailVerificationResend'),
  import('./auth/SignUpStatusPanel'),
]);

const render = (component: ComponentType<Record<string, unknown>>, props: Record<string, unknown>, location = '/signup/verify-email') => (
  renderToStaticMarkup(createElement(
    StaticRouter,
    { location },
    createElement(component, props),
  ))
);

const confirmAt = (phase: string, error: string | null = null) => render(
  EmailVerificationConfirm as ComponentType<Record<string, unknown>>,
  { visualQaStateOverride: { phase, error } },
);

test('인증 처리 중에는 안내만 보이고 이동 버튼과 재발송은 없다', () => {
  const html = confirmAt('confirming');

  assert.match(html, /data-testid="email-verification-loading"/);
  assert.match(html, /이메일 인증을 처리하는 중입니다/);
  assert.doesNotMatch(html, /email-verification-go-login/);
  assert.doesNotMatch(html, /email-verification-resend/);
});

test('인증 완료와 이미 인증됨은 로그인 안내를 보여 주고 재발송은 보이지 않는다', () => {
  const verified = confirmAt('verified');
  assert.match(verified, /data-testid="email-verification-verified"/);
  assert.match(verified, /이메일 인증이 완료되었습니다/);
  assert.match(verified, /data-testid="email-verification-go-login"/);
  assert.doesNotMatch(verified, /email-verification-resend/);

  const used = confirmAt('used');
  assert.match(used, /data-testid="email-verification-used"/);
  assert.match(used, /이미 인증된 계정입니다/);
  assert.doesNotMatch(used, /email-verification-resend/);
});

test('만료와 무효 링크는 인증 메일 재발송(이메일 입력 포함)을 보여 준다', () => {
  const expired = confirmAt('expired');
  assert.match(expired, /data-testid="email-verification-expired"/);
  assert.match(expired, /인증 링크가 만료되었습니다/);
  assert.match(expired, /data-testid="email-verification-resend-form"/);
  assert.match(expired, /data-testid="email-verification-resend-email"/);
  assert.match(expired, /인증 메일 다시 받기/);

  const invalid = confirmAt('invalid');
  assert.match(invalid, /data-testid="email-verification-invalid"/);
  assert.match(invalid, /인증 링크가 올바르지 않습니다/);
  assert.match(invalid, /data-testid="email-verification-resend-form"/);
});

test('알 수 없는 오류는 서버 메시지를 보여 주고 재발송은 보이지 않는다', () => {
  const html = confirmAt('error', '잠시 후 다시 시도해주세요');

  assert.match(html, /data-testid="email-verification-error"/);
  assert.match(html, /잠시 후 다시 시도해주세요/);
  assert.doesNotMatch(html, /email-verification-resend/);
});

test('인증 화면은 토큰 값을 마크업에 그리지 않는다', () => {
  const html = render(
    EmailVerificationConfirm as ComponentType<Record<string, unknown>>,
    { visualQaStateOverride: { phase: 'invalid', error: null } },
    '/signup/verify-email#token=SECRET-TOKEN-VALUE',
  );

  assert.doesNotMatch(html, /SECRET-TOKEN-VALUE/);
});

test('재발송은 이메일을 이미 알면 입력 없이 버튼만 보여 준다', () => {
  const known = render(EmailVerificationResend as ComponentType<Record<string, unknown>>, {
    knownEmail: 'user@example.com',
    testIdPrefix: 'login-verification-resend',
  });
  assert.match(known, /data-testid="login-verification-resend-submit"/);
  assert.doesNotMatch(known, /login-verification-resend-email/);
  assert.doesNotMatch(known, /user@example\.com/);

  const unknown = render(EmailVerificationResend as ComponentType<Record<string, unknown>>, {
    testIdPrefix: 'email-verification-resend',
  });
  assert.match(unknown, /data-testid="email-verification-resend-email"/);
  assert.match(unknown, /type="email"/);
});

test('가입 성공: 인증이 필요하면 이메일과 인증 안내를 보여 주고 자동 이동 문구는 없다', () => {
  const html = render(SignUpStatusPanel as unknown as ComponentType<Record<string, unknown>>, {
    isSuccess: true,
    error: null,
    verificationEmail: 'new@example.com',
  });

  assert.match(html, /data-testid="signup-verification-pending"/);
  assert.match(html, /new@example\.com/);
  assert.match(html, /이메일 인증이 필요합니다/);
  assert.doesNotMatch(html, /잠시 후 로그인 화면으로 이동합니다/);
});

test('가입 성공: 인증이 필요 없으면(플래그 꺼짐) 기존 안내와 자동 이동 문구를 그대로 쓴다', () => {
  const html = render(SignUpStatusPanel as unknown as ComponentType<Record<string, unknown>>, {
    isSuccess: true,
    error: null,
    verificationEmail: null,
  });

  assert.doesNotMatch(html, /signup-verification-pending/);
  assert.match(html, /회원가입 성공!/);
  assert.match(html, /잠시 후 로그인 화면으로 이동합니다/);
});
