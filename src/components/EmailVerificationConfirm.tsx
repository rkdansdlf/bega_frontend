import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  confirmEmailVerificationFromLocation,
  phaseForEmailVerificationError,
  removeEmailVerificationTokenFromLocation,
} from '../utils/emailVerification';
import type { EmailVerificationPhase } from '../utils/emailVerification';
import AuthLayout from './auth/AuthLayout';
import EmailVerificationResend from './EmailVerificationResend';
import { AuthHeader, AuthStatusPanel } from './ui/auth-primitives';
import { Button } from './ui/button';

export type EmailVerificationConfirmVisualQaStateOverride = {
  phase: EmailVerificationPhase;
  error: string | null;
};

interface EmailVerificationConfirmProps {
  visualQaStateOverride?: EmailVerificationConfirmVisualQaStateOverride;
}

/**
 * 가입 인증 메일의 링크(`/signup/verify-email#token=...`)가 여는 화면.
 * 토큰을 읽는 즉시 주소창에서 지우고(프래그먼트라 서버 로그·Referer 에는 원래 남지 않는다) 한 번만 확인한다.
 */
export default function EmailVerificationConfirm(props: EmailVerificationConfirmProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const safeLocation = removeEmailVerificationTokenFromLocation(location.search, location.hash);
  const routeKey = `${location.pathname}${safeLocation.search}${safeLocation.hash}`;
  const inFlightRef = useRef<string | null>(null);
  const activeRouteKeyRef = useRef(routeKey);
  const startedRouteKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const [livePhase, setPhase] = useState<EmailVerificationPhase>('confirming');
  const [liveError, setError] = useState<string | null>(null);
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;
  const phase = visualQaStateOverride?.phase ?? livePhase;
  const error = visualQaStateOverride?.error ?? liveError;

  activeRouteKeyRef.current = routeKey;

  const runConfirmation = async (token: string, requestRouteKey: string) => {
    if (
      !mountedRef.current
      || inFlightRef.current === requestRouteKey
      || activeRouteKeyRef.current !== requestRouteKey
    ) {
      return;
    }

    inFlightRef.current = requestRouteKey;
    setError(null);
    setPhase('confirming');
    try {
      const { confirmEmailVerification } = await import('../api/authPublic');
      await confirmEmailVerification(token);
      if (mountedRef.current && activeRouteKeyRef.current === requestRouteKey) {
        setPhase('verified');
      }
    } catch (confirmationError: unknown) {
      if (!mountedRef.current || activeRouteKeyRef.current !== requestRouteKey) {
        return;
      }

      const { parseError } = await import('../utils/errorUtils');
      const parsed = parseError(confirmationError);
      const nextPhase = phaseForEmailVerificationError(parsed.responseCode);
      setError(nextPhase === 'error'
        ? parsed.message || '이메일 인증을 완료하지 못했습니다.'
        : null);
      setPhase(nextPhase);
    } finally {
      if (inFlightRef.current === requestRouteKey) {
        inFlightRef.current = null;
      }
    }
  };

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      queueMicrotask(() => {
        if (mountedRef.current) {
          return;
        }
        inFlightRef.current = null;
        activeRouteKeyRef.current = '';
      });
    };
  }, []);

  useLayoutEffect(() => {
    if (visualQaStateOverride) {
      return;
    }

    // StrictMode 의 효과 중복 실행이나 같은 주소로의 재렌더에서 확인을 두 번 요청하지 않는다.
    // 토큰은 1회용이라 두 번째 요청은 "이미 사용됨"으로 보이게 된다.
    if (startedRouteKeyRef.current === routeKey) {
      return;
    }
    activeRouteKeyRef.current = routeKey;
    startedRouteKeyRef.current = routeKey;
    setError(null);
    setPhase('confirming');

    void confirmEmailVerificationFromLocation(
      location.search,
      location.hash,
      (nextLocation) => {
        const safeUrl = `${location.pathname}${nextLocation.search}${nextLocation.hash}`;
        window.history.replaceState(window.history.state, '', safeUrl);
        navigate(safeUrl, { replace: true, state: location.state });
      },
      async (token) => {
        await runConfirmation(token, routeKey);
      },
    ).catch(async (confirmationError: unknown) => {
      if (!mountedRef.current || activeRouteKeyRef.current !== routeKey) {
        return;
      }
      const { parseError } = await import('../utils/errorUtils');
      const parsed = parseError(confirmationError);
      // 토큰이 없는 링크(주소를 직접 입력했거나 잘려서 열림)는 무효 링크와 같게 다룬다.
      setError(parsed.message || null);
      setPhase('invalid');
    });
  }, [routeKey, visualQaStateOverride]);

  const goToLogin = () => navigate('/login', { replace: true });

  return (
    <AuthLayout showHomeButton={true}>
      <div className="space-y-6" data-testid="email-verification-page">
        <AuthHeader
          title="이메일 인증"
          description="가입 시 입력한 이메일 주소를 안전하게 확인합니다."
        />

        {phase === 'confirming' ? (
          <AuthStatusPanel tone="default" role="status" data-testid="email-verification-loading">
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
              이메일 인증을 처리하는 중입니다...
            </p>
          </AuthStatusPanel>
        ) : null}

        {phase === 'verified' ? (
          <AuthStatusPanel tone="success" role="status" data-testid="email-verification-verified">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">이메일 인증이 완료되었습니다.</p>
              <p className="text-sm text-muted-foreground">이제 로그인할 수 있습니다.</p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'used' ? (
          <AuthStatusPanel tone="success" role="status" data-testid="email-verification-used">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">이미 인증된 계정입니다.</p>
              <p className="text-sm text-muted-foreground">로그인 화면에서 바로 로그인해주세요.</p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'expired' ? (
          <AuthStatusPanel tone="warning" role="alert" data-testid="email-verification-expired">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">인증 링크가 만료되었습니다.</p>
              <p className="text-sm text-muted-foreground">아래에서 인증 메일을 다시 받아주세요.</p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'invalid' ? (
          <AuthStatusPanel tone="error" role="alert" data-testid="email-verification-invalid">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">인증 링크가 올바르지 않습니다.</p>
              <p className="text-sm text-muted-foreground">
                이미 새 메일을 받으셨다면 가장 최근 메일의 링크를 열어주세요. 아니면 아래에서 인증 메일을 다시 받아주세요.
              </p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'error' ? (
          <AuthStatusPanel tone="error" role="alert" data-testid="email-verification-error">
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
              {error || '이메일 인증을 완료하지 못했습니다.'}
            </p>
          </AuthStatusPanel>
        ) : null}

        {phase === 'expired' || phase === 'invalid' ? (
          <EmailVerificationResend testIdPrefix="email-verification-resend" />
        ) : null}

        {phase !== 'confirming' ? (
          <Button
            type="button"
            variant={phase === 'verified' || phase === 'used' ? 'brand' : 'outline'}
            size="touchLg"
            className="w-full"
            onClick={goToLogin}
            data-testid="email-verification-go-login"
          >
            로그인으로 이동
          </Button>
        ) : null}
      </div>
    </AuthLayout>
  );
}
