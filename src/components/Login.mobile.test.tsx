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

const { default: Login } = await import('./Login');

const renderLogin = (visualQaStateOverride: Record<string, unknown>) => renderToStaticMarkup(createElement(
  StaticRouter,
  { location: '/login?redirect=%2Fmate' },
  createElement(Login as ComponentType<Record<string, unknown>>, { visualQaStateOverride }),
));

test('login renders deterministic loading, pressure error, and saved-email states', () => {
  const errorMessage = `로그인 오류 ${'아주 긴 한국어 안내 '.repeat(12)}`;
  const errorHtml = renderLogin({
    formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: false,
    isLoading: false,
    error: errorMessage,
    rememberEmail: true,
  });
  assert.match(errorHtml, /data-testid="login-status-panel"/);
  assert.match(errorHtml, /로그인 오류 아주 긴 한국어 안내/);
  assert.match(errorHtml, /value="mobile@example.com"/);
  assert.match(errorHtml, /id="remember-email"[^>]*checked=""/);

  const loadingHtml = renderLogin({
    formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: false,
    isLoading: true,
    error: null,
    rememberEmail: false,
  });
  assert.match(loadingHtml, /disabled=""[^>]*data-testid="login-submit"/);
  assert.match(loadingHtml, /로그인 중/);
});

test('login keeps password visibility and saved-email controls mobile-sized and focus-visible', () => {
  const html = renderLogin({
    formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: true,
    isLoading: false,
    error: null,
    rememberEmail: true,
  });

  assert.match(html, /type="text"[^>]*data-testid="login-password"/);
  assert.match(html, /data-vqa-overlap="allowed"/);
  assert.match(html, /h-11 w-11[^>]*data-testid="login-password-visibility"/);
  assert.match(html, /focus-visible:ring-2[^>]*data-testid="login-password-visibility"/);
  assert.match(html, /for="remember-email"[^>]*min-h-11/);
});

test('login replaces the form with the email-not-verified guidance screen on 403 EMAIL_NOT_VERIFIED', () => {
  const html = renderLogin({
    formData: { email: 'unverified@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: false,
    isLoading: false,
    error: '이메일 인증이 필요합니다. 가입 시 받은 인증 메일의 링크를 열어주세요.',
    unverifiedEmail: 'unverified@example.com',
    resendState: 'sent',
    resendMessage: '인증 메일을 다시 발송했습니다.',
    rememberEmail: false,
  });

  assert.match(html, /data-testid="login-email-not-verified-panel"/);
  assert.match(html, /이메일 인증이 필요합니다/);
  assert.match(html, /data-testid="login-email-not-verified-email"[^>]*>unverified@example\.com</);
  assert.match(html, /스팸함/);
  assert.match(html, /data-testid="login-resend-verification"/);
  assert.match(html, /인증 메일 다시 보내기/);
  assert.match(html, /data-testid="login-resend-status"/);
  assert.match(html, /인증 메일을 다시 발송했습니다\./);
  assert.match(html, /data-testid="login-email-not-verified-back"/);
  // 인증 안내 화면에서는 로그인 폼과 소셜 로그인을 노출하지 않는다.
  assert.doesNotMatch(html, /data-testid="login-form"/);
  assert.doesNotMatch(html, /data-testid="login-submit"/);
  assert.doesNotMatch(html, /data-testid="login-social-group"/);
});

test('email-not-verified screen disables resend while sending and surfaces resend failures as alerts', () => {
  const baseState = {
    formData: { email: 'unverified@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: false,
    isLoading: false,
    error: '이메일 인증이 필요합니다.',
    unverifiedEmail: 'unverified@example.com',
    rememberEmail: false,
  };

  const sendingHtml = renderLogin({ ...baseState, resendState: 'sending' });
  assert.match(sendingHtml, /disabled=""[^>]*data-testid="login-resend-verification"/);
  assert.match(sendingHtml, /aria-busy="true"/);
  assert.match(sendingHtml, /재발송 중/);

  const errorHtml = renderLogin({
    ...baseState,
    resendState: 'error',
    resendMessage: '인증 메일 재발송 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
  });
  assert.match(errorHtml, /role="alert"[^>]*data-testid="login-resend-status"/);
  assert.match(errorHtml, /너무 많습니다/);
  assert.match(errorHtml, /auth-status-panel-error/);
});

test('login without an unverified email keeps the regular form and error panel', () => {
  const html = renderLogin({
    formData: { email: 'user@example.com', password: 'VisualQa1!' },
    fieldErrors: { email: '', password: '' },
    showPassword: false,
    isLoading: false,
    error: '이메일 또는 비밀번호가 일치하지 않습니다.',
    rememberEmail: false,
  });

  assert.match(html, /data-testid="login-form"/);
  assert.match(html, /data-testid="login-status-panel"/);
  assert.doesNotMatch(html, /login-email-not-verified-panel/);
  assert.doesNotMatch(html, /login-resend-verification/);
});
