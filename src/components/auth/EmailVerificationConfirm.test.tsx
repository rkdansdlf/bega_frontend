import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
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

const {
  default: EmailVerificationConfirm,
  EmailVerificationConfirmView,
  shouldOfferEmailVerificationResend,
} = await import('./EmailVerificationConfirm');

type ViewProps = Parameters<typeof EmailVerificationConfirmView>[0];

const idleResend: ViewProps['resend'] = {
  email: '',
  emailError: '',
  status: 'idle',
  message: '',
  error: null,
};

const noop = () => undefined;

const renderView = (overrides: Partial<ViewProps>) => renderToStaticMarkup(
  createElement(
    StaticRouter,
    { location: '/signup/verify-email' },
    createElement(EmailVerificationConfirmView, {
      phase: 'confirming',
      errorMessage: null,
      canRetry: false,
      resend: idleResend,
      onRetry: noop,
      onGoLogin: noop,
      onResendEmailChange: noop,
      onResendEmailBlur: noop,
      onResendSubmit: noop,
      ...overrides,
    }),
  ),
);

test('인증 처리 중에는 로딩만 보이고 로그인·재발송 컨트롤은 숨긴다', () => {
  const html = renderView({ phase: 'confirming' });
  assert.match(html, /data-testid="email-verification-loading"/);
  assert.doesNotMatch(html, /data-testid="email-verification-go-login"/);
  assert.doesNotMatch(html, /data-testid="email-verification-resend-form"/);
});

test('인증 완료와 이미 인증됨은 로그인 이동만 제공한다', () => {
  const verified = renderView({ phase: 'verified' });
  assert.match(verified, /data-testid="email-verification-verified"/);
  assert.match(verified, /data-testid="email-verification-go-login"/);
  assert.doesNotMatch(verified, /data-testid="email-verification-resend-form"/);

  const already = renderView({ phase: 'already-verified' });
  assert.match(already, /data-testid="email-verification-already-verified"/);
  assert.doesNotMatch(already, /data-testid="email-verification-resend-form"/);
});

test('만료·무효·링크 없음에서는 인증 메일 재발송 폼을 보여준다', () => {
  const expired = renderView({ phase: 'expired' });
  assert.match(expired, /data-testid="email-verification-expired"/);
  assert.match(expired, /data-testid="email-verification-resend-form"/);
  assert.match(expired, /data-testid="email-verification-resend-submit"/);

  for (const phase of ['invalid', 'missing'] as const) {
    const html = renderView({ phase });
    assert.match(html, /data-testid="email-verification-invalid"/, phase);
    assert.match(html, /data-testid="email-verification-resend-form"/, phase);
  }
  assert.match(renderView({ phase: 'missing' }), /인증 링크가 올바르지 않습니다/);
});

test('일시적 오류는 다시 시도 버튼을, 재시도로 풀리지 않는 오류는 재발송 폼을 보여준다', () => {
  const retryable = renderView({ phase: 'error', errorMessage: '잠시 후 다시 시도해주세요.', canRetry: true });
  assert.match(retryable, /data-testid="email-verification-retry"/);
  assert.match(retryable, /잠시 후 다시 시도해주세요/);
  assert.doesNotMatch(retryable, /data-testid="email-verification-resend-form"/);

  const terminal = renderView({ phase: 'error', errorMessage: '인증하지 못했습니다.', canRetry: false });
  assert.doesNotMatch(terminal, /data-testid="email-verification-retry"/);
  assert.match(terminal, /data-testid="email-verification-resend-form"/);
});

test('재발송 결과와 입력 오류가 폼에 표시된다', () => {
  const sent = renderView({
    phase: 'expired',
    resend: { ...idleResend, email: 'user@example.com', status: 'sent', message: '인증 메일을 다시 보냈습니다.' },
  });
  assert.match(sent, /data-testid="email-verification-resend-sent"/);
  assert.match(sent, /인증 메일을 다시 보냈습니다\./);

  const failed = renderView({
    phase: 'expired',
    resend: { ...idleResend, emailError: '올바른 이메일 형식이 아닙니다.', error: '요청이 너무 많습니다.' },
  });
  assert.match(failed, /data-testid="email-verification-resend-error"/);
  assert.match(failed, /요청이 너무 많습니다\./);
  assert.match(failed, /auth-input-error/);

  const sending = renderView({ phase: 'expired', resend: { ...idleResend, status: 'sending' } });
  assert.match(sending, /전송 중\.\.\./);
  assert.match(sending, /disabled=""/);
});

test('재발송 폼 노출 규칙', () => {
  assert.equal(shouldOfferEmailVerificationResend('expired', false), true);
  assert.equal(shouldOfferEmailVerificationResend('invalid', false), true);
  assert.equal(shouldOfferEmailVerificationResend('missing', false), true);
  assert.equal(shouldOfferEmailVerificationResend('error', false), true);
  assert.equal(shouldOfferEmailVerificationResend('error', true), false);
  assert.equal(shouldOfferEmailVerificationResend('confirming', false), false);
  assert.equal(shouldOfferEmailVerificationResend('verified', false), false);
  assert.equal(shouldOfferEmailVerificationResend('already-verified', false), false);
});

test('토큰이 없는 주소로 열면 링크 없음 상태와 재발송 폼을 렌더링한다', () => {
  const html = renderToStaticMarkup(
    createElement(
      StaticRouter,
      { location: '/signup/verify-email' },
      createElement(EmailVerificationConfirm),
    ),
  );
  assert.match(html, /인증 링크가 올바르지 않습니다/);
  assert.match(html, /data-testid="email-verification-resend-form"/);
});

test('토큰이 있는 주소로 열면 확인 중 상태로 시작하고 토큰은 화면에 노출되지 않는다', () => {
  const html = renderToStaticMarkup(
    createElement(
      StaticRouter,
      { location: '/signup/verify-email?token=super-secret-token' },
      createElement(EmailVerificationConfirm),
    ),
  );
  assert.match(html, /data-testid="email-verification-loading"/);
  assert.doesNotMatch(html, /super-secret-token/);
});
