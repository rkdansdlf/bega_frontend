import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  confirmOAuthEmailChallengeFromLocation,
  removeOAuthEmailChallengeTokenFromLocation,
} from '../../utils/oauthEmailChallenge';
import AuthLayout from './AuthLayout';
import { AuthHeader, AuthStatusPanel } from '../ui/auth-primitives';
import { Button } from '../ui/button';

type ConfirmationPhase = 'confirming' | 'verified' | 'expired' | 'error';

export type OAuthEmailChallengeConfirmVisualQaStateOverride = {
  phase: ConfirmationPhase;
  error: string | null;
};

interface OAuthEmailChallengeConfirmProps {
  visualQaStateOverride?: OAuthEmailChallengeConfirmVisualQaStateOverride;
}

export default function OAuthEmailChallengeConfirm(props: OAuthEmailChallengeConfirmProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const safeLocation = removeOAuthEmailChallengeTokenFromLocation(location.search, location.hash);
  const routeKey = `${location.pathname}${safeLocation.search}${safeLocation.hash}`;
  const pendingTokenRef = useRef<string | null>(null);
  const inFlightRef = useRef<string | null>(null);
  const activeRouteKeyRef = useRef(routeKey);
  const startedRouteKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const [livePhase, setPhase] = useState<ConfirmationPhase>('confirming');
  const [liveError, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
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
    setCanRetry(false);
    setError(null);
    setPhase('confirming');
    try {
      const { confirmOAuthEmailChallenge } = await import('../../api/authPublic');
      await confirmOAuthEmailChallenge(token);
      if (mountedRef.current && activeRouteKeyRef.current === requestRouteKey) {
        pendingTokenRef.current = null;
        setPhase('verified');
      }
    } catch (confirmationError: unknown) {
      if (!mountedRef.current || activeRouteKeyRef.current !== requestRouteKey) {
        return;
      }

      const { parseError } = await import('../../utils/errorUtils');
      const parsed = parseError(confirmationError);
      if (parsed.responseCode === 'OAUTH_EMAIL_CHALLENGE_EXPIRED') {
        pendingTokenRef.current = null;
        setPhase('expired');
        return;
      }

      const { isRetryableOAuthEmailChallengeError } = await import('../../utils/oauthEmailChallengeRetry');
      const retryable = isRetryableOAuthEmailChallengeError(confirmationError);
      if (!retryable) {
        pendingTokenRef.current = null;
      }
      setCanRetry(retryable);
      setError(parsed.message || '이메일 확인을 완료하지 못했습니다.');
      setPhase('error');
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
        pendingTokenRef.current = null;
        inFlightRef.current = null;
        activeRouteKeyRef.current = '';
      });
    };
  }, []);

  useLayoutEffect(() => {
    if (visualQaStateOverride) {
      return;
    }

    if (startedRouteKeyRef.current === routeKey) {
      return;
    }
    pendingTokenRef.current = null;
    activeRouteKeyRef.current = routeKey;
    startedRouteKeyRef.current = routeKey;
    setCanRetry(false);
    setError(null);
    setPhase('confirming');

    void confirmOAuthEmailChallengeFromLocation(
      location.search,
      location.hash,
      (nextLocation) => {
        const safeUrl = `${location.pathname}${nextLocation.search}${nextLocation.hash}`;
        window.history.replaceState(window.history.state, '', safeUrl);
        navigate(safeUrl, { replace: true, state: location.state });
      },
      async (token) => {
        pendingTokenRef.current = token;
        await runConfirmation(token, routeKey);
      },
    ).catch(async (confirmationError: unknown) => {
      if (
        !mountedRef.current
        || activeRouteKeyRef.current !== routeKey
        || pendingTokenRef.current
      ) {
        return;
      }
      const { parseError } = await import('../../utils/errorUtils');
      const parsed = parseError(confirmationError);
      setError(parsed.message || '이메일 확인을 완료하지 못했습니다.');
      setPhase('error');
    });
  }, [routeKey, visualQaStateOverride]);

  return (
    <AuthLayout showHomeButton={true}>
      <div className="space-y-6" data-testid="oauth-email-confirm-page">
        <AuthHeader
          className="oauth-email-confirm-header"
          title="이메일 확인"
          description="소셜 가입 이메일을 안전하게 확인합니다."
        />

        {phase === 'confirming' ? (
          <AuthStatusPanel
            tone="default"
            role="status"
            data-testid="oauth-email-confirm-loading"
          >
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
              이메일 확인을 처리하는 중입니다...
            </p>
          </AuthStatusPanel>
        ) : null}

        {phase === 'verified' ? (
          <AuthStatusPanel tone="success" role="status" data-testid="oauth-email-confirmed-state">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">이메일 확인이 완료되었습니다.</p>
              <p className="text-sm text-muted-foreground">사용하던 소셜 계정으로 다시 로그인하면 가입이 완료됩니다.</p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'expired' ? (
          <AuthStatusPanel tone="warning" role="alert" data-testid="oauth-email-confirm-expired-state">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">이메일 확인 링크가 만료되었습니다.</p>
              <p className="text-sm text-muted-foreground">소셜 로그인을 다시 시작해 새 확인 메일을 받아주세요.</p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'error' ? (
          <AuthStatusPanel tone="error" role="alert" data-testid="oauth-email-confirm-error-state">
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">{error}</p>
          </AuthStatusPanel>
        ) : null}

        {phase === 'error' && canRetry && pendingTokenRef.current ? (
          <Button
            type="button"
            variant="brand"
            size="touchLg"
            className="w-full"
            disabled={inFlightRef.current === routeKey}
            onClick={() => {
              const token = pendingTokenRef.current;
              if (token) {
                void runConfirmation(token, routeKey);
              }
            }}
            data-testid="oauth-email-confirm-retry"
          >
            다시 시도
          </Button>
        ) : null}

        {phase !== 'confirming' ? (
          <Button
            type="button"
            variant="brand"
            size="touchLg"
            className="w-full"
            onClick={() => {
              pendingTokenRef.current = null;
              navigate('/login', { replace: true });
            }}
            data-testid="oauth-email-confirm-return-login"
          >
            로그인으로 돌아가기
          </Button>
        ) : null}
      </div>
    </AuthLayout>
  );
}
