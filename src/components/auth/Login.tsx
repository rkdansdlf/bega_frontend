import { lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useLoginForm } from '../../hooks/useLoginForm';
import { buildPasswordResetPath, buildSignUpPath } from '../../utils/loginRedirect';
import { getOAuthEmailChallengeEntry } from '../../utils/oauthEmailChallenge';
import { sanitizeLoginPasswordText, sanitizeLoginText } from '../../utils/validation';
import AuthLayout from './AuthLayout';
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from '../icons/AuthFlowIcons';
import {
  AuthActionGroup,
  AuthFieldGroup,
  AuthHeader,
  AuthStatusPanel,
} from '../ui/auth-primitives';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import './Login.css';

const OAuthEmailChallengePanel = lazy(() => import('./OAuthEmailChallengePanel'));

export type LoginVisualQaStateOverride = Pick<
  ReturnType<typeof useLoginForm>,
  'formData' | 'fieldErrors' | 'showPassword' | 'isLoading' | 'error' | 'rememberEmail'
> & Partial<Pick<
  ReturnType<typeof useLoginForm>,
  'unverifiedEmail' | 'resendState' | 'resendMessage'
>>;

interface LoginProps {
  visualQaStateOverride?: LoginVisualQaStateOverride;
}

export default function Login(props: LoginProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const liveState = useLoginForm();
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;

  const {
    formData,
    fieldErrors,
    showPassword,
    isLoading,
    error,
    rememberEmail,
  } = visualQaStateOverride ?? liveState;
  const unverifiedEmail = visualQaStateOverride
    ? (visualQaStateOverride.unverifiedEmail ?? null)
    : liveState.unverifiedEmail;
  const resendState = visualQaStateOverride
    ? (visualQaStateOverride.resendState ?? 'idle')
    : liveState.resendState;
  const resendMessage = visualQaStateOverride
    ? (visualQaStateOverride.resendMessage ?? null)
    : liveState.resendMessage;
  const {
    handleFieldChange,
    handleFieldBlur,
    handleRememberEmailChange,
    handleResendVerification,
    handleSubmit,
    togglePasswordVisibility,
  } = liveState;

  const redirectPath = new URLSearchParams(location.search).get('redirect');
  const emailChallengeEntry = getOAuthEmailChallengeEntry(location.search);
  const signUpPath = buildSignUpPath(redirectPath);
  const passwordResetPath = buildPasswordResetPath(redirectPath);

  const handleSocialLogin = async (provider: 'kakao' | 'google' | 'naver') => {
    if (!isLoading) {
      const { getSocialLoginUrl } = await import('../../api/authPublic');
      window.location.href = getSocialLoginUrl(provider);
    }
  };

  if (emailChallengeEntry) {
    return (
      <AuthLayout showHomeButton={true}>
        <Suspense fallback={(
          <AuthStatusPanel role="status">
            <p className="text-body font-semibold">이메일 확인 중...</p>
          </AuthStatusPanel>
        )}>
          <OAuthEmailChallengePanel
            challengeId={emailChallengeEntry.challengeId}
            reason={emailChallengeEntry.reason}
            onReturnToLogin={() => navigate('/login', { replace: true })}
          />
        </Suspense>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout showHomeButton={true}>
      <AuthHeader
        title="로그인"
        description="경기 일정, 응원, 메이트, 예측을 이어서 보려면 계정으로 들어오세요."
        data-testid="login-header"
      />

      <form onSubmit={handleSubmit} className="space-y-6" data-testid="login-form">
        {error ? (
          <AuthStatusPanel tone="error" data-testid="login-status-panel" role="alert">
            <div className="space-y-2">
              <p className="text-body font-semibold">{error}</p>
              {unverifiedEmail ? (
                <div className="space-y-2">
                  <p className="text-caption">
                    메일함(스팸함 포함)에서 인증 링크를 확인하거나 인증 메일을 다시 받을 수 있습니다.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    onClick={handleResendVerification}
                    disabled={isLoading || resendState === 'sending'}
                    data-testid="login-resend-verification"
                  >
                    {resendState === 'sending' ? '재발송 중...' : '인증 메일 다시 보내기'}
                  </Button>
                  {resendMessage ? (
                    <p className="text-caption font-medium" role="status" data-testid="login-resend-status">
                      {resendMessage}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </AuthStatusPanel>
        ) : null}

        <AuthFieldGroup>
          <div className="space-y-2">
            <label htmlFor="email" className="flex items-center gap-2 text-foreground">
              <MailIcon className="h-4 w-4 text-primary" />
              E-mail
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              value={formData.email}
              onChange={(event) => handleFieldChange('email', sanitizeLoginText(event.target.value))}
              onBlur={() => handleFieldBlur('email')}
              className={`auth-input login-autofill-input ${fieldErrors.email ? 'auth-input-error' : ''}`}
              placeholder="이메일을 입력하세요"
              disabled={isLoading}
              data-testid="login-email"
            />
            {fieldErrors.email ? <p className="auth-error-text">* {fieldErrors.email}</p> : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="flex items-center gap-2 text-foreground">
              <LockIcon className="h-4 w-4 text-primary" />
              Password
            </label>
            <div className="login-password-field relative" data-vqa-overlap="allowed">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={formData.password}
                onChange={(event) => handleFieldChange('password', sanitizeLoginPasswordText(event.target.value))}
                onBlur={() => handleFieldBlur('password')}
                className={`auth-input login-autofill-input pr-14 ${fieldErrors.password ? 'auth-input-error' : ''}`}
                placeholder="비밀번호를 입력하세요"
                disabled={isLoading}
                data-testid="login-password"
              />
              <button
                type="button"
                onClick={togglePasswordVisibility}
                className="absolute right-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                disabled={isLoading}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                data-testid="login-password-visibility"
              >
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password ? <p className="auth-error-text">* {fieldErrors.password}</p> : null}

            <div className="auth-support-row">
              <label htmlFor="remember-email" className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-body text-muted-foreground">
                <input
                  id="remember-email"
                  type="checkbox"
                  className="auth-checkbox shrink-0"
                  checked={rememberEmail}
                  onChange={(event) => handleRememberEmailChange(event.target.checked)}
                  disabled={isLoading}
                />
                이메일 저장
              </label>

              <button
                type="button"
                onClick={() => navigate(passwordResetPath)}
                className="auth-link text-body"
                disabled={isLoading}
                data-testid="login-password-reset-link"
              >
                비밀번호를 잊으셨나요?
              </button>
            </div>
          </div>
        </AuthFieldGroup>

        <AuthActionGroup>
          <Button
            type="submit"
            variant="brand"
            size="touchLg"
            className="w-full"
            disabled={isLoading}
            aria-busy={isLoading}
            data-testid="login-submit"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 0 1 4 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                로그인 중...
              </span>
            ) : '로그인'}
          </Button>

          <p className="auth-note text-center">
            계정이 없으신가요?{' '}
            <button
              type="button"
              onClick={() => navigate(signUpPath)}
              className="auth-link"
              disabled={isLoading}
              data-testid="login-signup-link"
            >
              회원가입
            </button>
          </p>
        </AuthActionGroup>
      </form>

      <div className="relative my-2">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-card px-4 text-body text-muted-foreground">또는</span>
        </div>
      </div>

      <div className="auth-provider-stack" data-testid="login-social-group">
        <button
          type="button"
          onClick={() => handleSocialLogin('google')}
          disabled={isLoading}
          className="auth-provider-button auth-provider-google"
          data-testid="login-social-google"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M18.17 8.36h-8.04v3.45h4.62c-.39 2.11-2.26 3.45-4.62 3.45a5.26 5.26 0 1 1 3.42-9.25l2.58-2.58A8.76 8.76 0 1 0 10.13 18.7c4.35 0 8.23-3.02 8.04-10.34z" fill="#4285F4" />
            <path d="M18.17 8.36h-8.04v3.45h4.62c-.39 2.11-2.26 3.45-4.62 3.45a5.26 5.26 0 0 1-5.14-4.24l-2.99 2.31A8.76 8.76 0 0 0 10.13 18.7c4.35 0 8.23-3.02 8.04-10.34z" fill="#34A853" />
            <path d="M5.14 10.02a5.26 5.26 0 0 1 0-3.36L2.15 4.35a8.76 8.76 0 0 0 0 7.98l2.99-2.31z" fill="#FBBC05" />
            <path d="M10.13 4.96c1.39 0 2.63.48 3.61 1.42l2.71-2.71A8.76 8.76 0 0 0 2.15 4.35l2.99 2.31a5.26 5.26 0 0 1 5.14-1.7z" fill="#EA4335" />
          </svg>
          <span className="auth-provider-label" data-testid="login-social-google-label">Google로 로그인</span>
        </button>

        <button
          type="button"
          onClick={() => handleSocialLogin('naver')}
          disabled={isLoading}
          className="auth-provider-button auth-provider-naver"
          data-testid="login-social-naver"
          aria-label="네이버 로그인"
        >
          <img src="/icons/naver/naver-login-n-white.png" alt="" aria-hidden="true" width={16} height={16} className="auth-provider-naver-logo" />
          <span className="auth-provider-label" data-testid="login-social-naver-label">네이버로 로그인</span>
        </button>

        <button
          type="button"
          onClick={() => handleSocialLogin('kakao')}
          disabled={isLoading}
          className="auth-provider-button auth-provider-kakao"
          data-testid="login-social-kakao"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 3C5.589 3 2 5.792 2 9.22c0 2.155 1.396 4.046 3.505 5.146-.15.554-.976 3.505-1.122 4.045-.174.646.237.637.501.463.21-.138 3.429-2.282 3.996-2.657.373.053.754.08 1.12.08 4.411 0 8-2.792 8-6.22C18 5.793 14.411 3 10 3z" fill="currentColor" />
          </svg>
          <span className="auth-provider-label" data-testid="login-social-kakao-label">카카오로 로그인</span>
        </button>
      </div>
    </AuthLayout>
  );
}
