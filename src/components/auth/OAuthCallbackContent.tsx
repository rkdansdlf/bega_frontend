import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthProfileActions } from '../../store/authStore';
import { useAuthRedirectState } from '../../store/authStore';
import AuthLayout from './AuthLayout';
import { AuthHeader, AuthStatusPanel } from '../ui/auth-primitives';
import { Button } from '../ui/button';
import {
  AUTH_SESSION_NOT_ESTABLISHED_ERROR_CODE,
  buildAuthSessionFailureLoginPath,
  resolveOAuthCompletionPath,
} from '../../utils/authFlow';
import { buildLoginPathWithError, getStoredLoginRedirect } from '../../utils/loginRedirect';
import type { OAuthStateConsumeResult } from '../../utils/oauthStateRetry';
import { markAuthSessionEstablished } from '../../api/authSessionGeneration';
import { clearAuthReissueUncertaintyForNewLogin } from '../../api/authReissue';
import { publishAuthSessionChanged } from '../../utils/authSessionEvents';

export type OAuthCallbackVisualQaStateOverride = {
  phase: 'loading' | 'error';
  errorCode?: string | null;
  title?: string;
  description?: string;
};

export interface OAuthCallbackProps {
  visualQaStateOverride?: OAuthCallbackVisualQaStateOverride;
}

export default function OAuthCallback(props: OAuthCallbackProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { fetchProfileAndAuthenticate } = useAuthProfileActions();
  const { pendingLoginRedirect, clearPendingLoginRedirect } = useAuthRedirectState();
  const [liveErrorCode, setErrorCode] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const pendingStateRef = useRef<string | null>(null);
  const didReadInitialStateRef = useRef(false);
  if (!didReadInitialStateRef.current) {
    pendingStateRef.current = new URLSearchParams(location.search).get('state');
    didReadInitialStateRef.current = true;
  }
  const [status] = useState(() => new URLSearchParams(location.search).get('status'));
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;
  const errorCode = visualQaStateOverride?.phase === 'error'
    ? visualQaStateOverride.errorCode ?? 'oauth2_auth_failed'
    : liveErrorCode;

  const hasStartedRef = useRef(false);
  const requestInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const redirectTimerRef = useRef<number | null>(null);

  const getRetryLoginPath = useCallback((nextErrorCode?: string | null) =>
    buildLoginPathWithError(nextErrorCode, pendingLoginRedirect || getStoredLoginRedirect()),
  [pendingLoginRedirect]);

  const scheduleRetryRedirect = useCallback((nextErrorCode: string) => {
    pendingStateRef.current = null;
    setCanRetry(false);
    setErrorCode(nextErrorCode);
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
    }
    redirectTimerRef.current = window.setTimeout(() => {
      redirectTimerRef.current = null;
      if (mountedRef.current) {
        navigate(getRetryLoginPath(nextErrorCode), { replace: true });
      }
    }, 2000);
  }, [getRetryLoginPath, navigate]);

  const runConfirmation = useCallback(async () => {
    const state = pendingStateRef.current;
    if (!state || !mountedRef.current || requestInFlightRef.current) {
      return;
    }

    requestInFlightRef.current = true;
    setCanRetry(false);
    setErrorCode(null);

    try {
      let result: OAuthStateConsumeResult;
      try {
        const { consumeOAuthStateForCallback } = await import('../../utils/oauthStateRetry');
        result = await consumeOAuthStateForCallback(state);
      } catch {
        if (!mountedRef.current) {
          return;
        }
        setErrorCode('oauth2_auth_failed');
        setCanRetry(true);
        return;
      }

      if (result.kind === 'retryable') {
        setErrorCode(result.errorCode);
        setCanRetry(true);
        return;
      }
      if (result.kind === 'failed') {
        scheduleRetryRedirect(result.errorCode);
        return;
      }

      pendingStateRef.current = null;
      if (!mountedRef.current) {
        return;
      }

      const { email, name, handle } = result.data;
      if (!email || !name) {
        scheduleRetryRedirect('oauth2_provider_payload_invalid');
        return;
      }

      let didAuthenticate = false;
      try {
        didAuthenticate = await fetchProfileAndAuthenticate();
      } catch {
        if (mountedRef.current) {
          scheduleRetryRedirect(AUTH_SESSION_NOT_ESTABLISHED_ERROR_CODE);
        }
        return;
      }

      if (!mountedRef.current) {
        return;
      }
      const redirectPath = resolveOAuthCompletionPath({
        didAuthenticate,
        status,
        pendingRedirect: pendingLoginRedirect,
        handle,
      });
      if (!didAuthenticate) {
        scheduleRetryRedirect(AUTH_SESSION_NOT_ESTABLISHED_ERROR_CODE);
        return;
      }
      clearAuthReissueUncertaintyForNewLogin();
      markAuthSessionEstablished();
      publishAuthSessionChanged();
      clearPendingLoginRedirect();
      navigate(redirectPath, { replace: true });
    } finally {
      requestInFlightRef.current = false;
    }
  }, [
    clearPendingLoginRedirect,
    fetchProfileAndAuthenticate,
    navigate,
    pendingLoginRedirect,
    scheduleRetryRedirect,
    status,
  ]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      queueMicrotask(() => {
        if (!mountedRef.current) {
          pendingStateRef.current = null;
          requestInFlightRef.current = false;
        }
      });
    };
  }, []);

  useEffect(() => {
    if (visualQaStateOverride || hasStartedRef.current) {
      return;
    }

    const state = pendingStateRef.current;
    hasStartedRef.current = true;
    if (!state) {
      navigate(getRetryLoginPath('invalid_oauth2_request'), { replace: true });
      return;
    }

    const query = new URLSearchParams(location.search);
    if (query.has('state')) {
      query.delete('state');
      const nextSearch = query.toString();
      const safeUrl = `${location.pathname}${nextSearch ? `?${nextSearch}` : ''}${location.hash}`;
      window.history.replaceState(window.history.state, '', safeUrl);
      navigate(safeUrl, { replace: true, state: location.state });
    }
    void runConfirmation();
  }, [getRetryLoginPath, location, navigate, runConfirmation, visualQaStateOverride]);

  const retryLoginPath = errorCode === AUTH_SESSION_NOT_ESTABLISHED_ERROR_CODE
    ? buildAuthSessionFailureLoginPath(pendingLoginRedirect || getStoredLoginRedirect())
    : buildLoginPathWithError(errorCode, pendingLoginRedirect || getStoredLoginRedirect());

  return (
    <AuthLayout showHomeButton={true}>
      <div className="space-y-6" data-testid="oauth-callback-page">
        <AuthHeader
          title="로그인 확인"
          description={(
            <span style={{ wordBreak: 'keep-all', overflowWrap: 'normal' }}>
              소셜 계정 로그인 결과를 안전하게 확인합니다.
            </span>
          )}
        />
        {errorCode ? (
          <>
            <AuthStatusPanel tone="error" role="alert" data-testid="oauth-callback-error">
              <div className="min-w-0 space-y-2 break-words [overflow-wrap:anywhere]">
                <p className="text-body font-semibold">
                  {visualQaStateOverride?.title ?? '로그인 처리에 실패했습니다.'}
                </p>
                <p className="text-sm text-slate-600 dark:text-muted-foreground">
                  {visualQaStateOverride?.description ?? (canRetry
                    ? '일시적인 오류입니다. 현재 화면에서 다시 시도할 수 있습니다.'
                    : '로그인 페이지로 돌아가 다시 시도해주세요.')}
                </p>
              </div>
            </AuthStatusPanel>
            {canRetry && pendingStateRef.current ? (
              <Button
                type="button"
                variant="brand"
                size="touchLg"
                className="w-full"
                disabled={requestInFlightRef.current}
                onClick={() => void runConfirmation()}
                data-testid="oauth-callback-retry"
              >
                다시 시도
              </Button>
            ) : null}
            <Button
              type="button"
              variant="brandOutline"
              size="touchLg"
              className="w-full"
              onClick={() => {
                pendingStateRef.current = null;
                if (redirectTimerRef.current !== null) {
                  window.clearTimeout(redirectTimerRef.current);
                  redirectTimerRef.current = null;
                }
                navigate(retryLoginPath, { replace: true });
              }}
              data-testid="oauth-callback-return-login"
            >
              로그인으로 돌아가기
            </Button>
          </>
        ) : (
          <AuthStatusPanel
            tone="default"
            role="status"
            data-testid="oauth-callback-loading"
          >
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
              로그인 처리 중입니다...
            </p>
          </AuthStatusPanel>
        )}
      </div>
    </AuthLayout>
  );
}
