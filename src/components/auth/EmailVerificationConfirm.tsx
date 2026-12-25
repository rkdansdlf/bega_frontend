import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  readEmailVerificationToken,
  stripEmailVerificationTokenFromUrl,
} from '../../utils/emailVerificationToken';
import { validateLoginField } from '../../utils/loginValidation';
import { sanitizeLoginText } from '../../utils/validation';
import AuthLayout from './AuthLayout';
import { MailIcon } from '../icons/AuthFlowIcons';
import {
  AuthActionGroup,
  AuthFieldGroup,
  AuthHeader,
  AuthStatusPanel,
} from '../ui/auth-primitives';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export type EmailVerificationPhase =
  | 'confirming'
  | 'verified'
  | 'already-verified'
  | 'expired'
  | 'invalid'
  | 'missing'
  | 'error';

export type EmailVerificationResendStatus = 'idle' | 'sending' | 'sent';

export interface EmailVerificationResendState {
  email: string;
  emailError: string;
  status: EmailVerificationResendStatus;
  message: string;
  error: string | null;
}

interface EmailVerificationConfirmViewProps {
  phase: EmailVerificationPhase;
  errorMessage: string | null;
  canRetry: boolean;
  resend: EmailVerificationResendState;
  onRetry: () => void;
  onGoLogin: () => void;
  onResendEmailChange: (value: string) => void;
  onResendEmailBlur: () => void;
  onResendSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const loadAuthPublicModule = () => import('../../api/authPublic');

const RESEND_PHASES: ReadonlySet<EmailVerificationPhase> = new Set([
  'expired',
  'invalid',
  'missing',
]);

/** 재발송 폼은 링크 자체가 쓸 수 없을 때(만료·무효·없음)와, 재시도로 풀리지 않는 오류에서 보여준다. */
export const shouldOfferEmailVerificationResend = (
  phase: EmailVerificationPhase,
  canRetry: boolean,
): boolean => RESEND_PHASES.has(phase) || (phase === 'error' && !canRetry);

export function EmailVerificationConfirmView({
  phase,
  errorMessage,
  canRetry,
  resend,
  onRetry,
  onGoLogin,
  onResendEmailChange,
  onResendEmailBlur,
  onResendSubmit,
}: EmailVerificationConfirmViewProps) {
  const showResend = shouldOfferEmailVerificationResend(phase, canRetry);
  const isSending = resend.status === 'sending';

  return (
    <AuthLayout showHomeButton={true}>
      <div className="space-y-6" data-testid="email-verification-page">
        <AuthHeader
          title="이메일 인증"
          description="가입하신 이메일 주소를 안전하게 확인합니다."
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

        {phase === 'already-verified' ? (
          <AuthStatusPanel tone="default" role="status" data-testid="email-verification-already-verified">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">이미 인증이 완료된 링크입니다.</p>
              <p className="text-sm text-muted-foreground">로그인해 주세요.</p>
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

        {phase === 'invalid' || phase === 'missing' ? (
          <AuthStatusPanel tone="error" role="alert" data-testid="email-verification-invalid">
            <div className="min-w-0 space-y-2">
              <p className="text-body font-semibold">
                {phase === 'missing' ? '인증 링크가 올바르지 않습니다.' : '유효하지 않은 인증 링크입니다.'}
              </p>
              <p className="text-sm text-muted-foreground">
                메일의 링크를 다시 열거나, 아래에서 인증 메일을 다시 받아주세요.
              </p>
            </div>
          </AuthStatusPanel>
        ) : null}

        {phase === 'error' ? (
          <AuthStatusPanel tone="error" role="alert" data-testid="email-verification-error">
            <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
              {errorMessage}
            </p>
          </AuthStatusPanel>
        ) : null}

        {phase === 'error' && canRetry ? (
          <Button
            type="button"
            variant="brand"
            size="touchLg"
            className="w-full"
            onClick={onRetry}
            data-testid="email-verification-retry"
          >
            다시 시도
          </Button>
        ) : null}

        {showResend ? (
          <form
            onSubmit={onResendSubmit}
            className="space-y-4"
            data-testid="email-verification-resend-form"
          >
            {resend.status === 'sent' ? (
              <AuthStatusPanel tone="success" role="status" data-testid="email-verification-resend-sent">
                <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
                  {resend.message}
                </p>
              </AuthStatusPanel>
            ) : null}

            {resend.error ? (
              <AuthStatusPanel tone="error" role="alert" data-testid="email-verification-resend-error">
                <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">
                  {resend.error}
                </p>
              </AuthStatusPanel>
            ) : null}

            <AuthFieldGroup>
              <div className="space-y-2">
                <label htmlFor="email-verification-email" className="flex items-center gap-2 text-foreground">
                  <MailIcon className="h-4 w-4 text-primary" />
                  E-mail
                </label>
                <Input
                  id="email-verification-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={resend.email}
                  onChange={(event) => onResendEmailChange(event.target.value)}
                  onBlur={onResendEmailBlur}
                  className={`auth-input auth-autofill-input ${resend.emailError ? 'auth-input-error' : ''}`}
                  placeholder="가입한 이메일을 입력하세요"
                  disabled={isSending}
                  data-testid="email-verification-resend-email"
                />
                {resend.emailError ? <p className="auth-error-text">* {resend.emailError}</p> : null}
              </div>
            </AuthFieldGroup>

            <AuthActionGroup>
              <Button
                type="submit"
                variant="brandOutline"
                size="touchLg"
                className="w-full"
                disabled={isSending}
                data-testid="email-verification-resend-submit"
              >
                {isSending ? '전송 중...' : '인증 메일 다시 받기'}
              </Button>
            </AuthActionGroup>
          </form>
        ) : null}

        {phase !== 'confirming' ? (
          <Button
            type="button"
            variant={phase === 'verified' || phase === 'already-verified' ? 'brand' : 'brandOutline'}
            size="touchLg"
            className="w-full"
            onClick={onGoLogin}
            data-testid="email-verification-go-login"
          >
            로그인으로 이동
          </Button>
        ) : null}
      </div>
    </AuthLayout>
  );
}

const initialResendState: EmailVerificationResendState = {
  email: '',
  emailError: '',
  status: 'idle',
  message: '',
  error: null,
};

export type EmailVerificationConfirmVisualQaStateOverride = {
  phase: EmailVerificationPhase;
  errorMessage?: string | null;
  canRetry?: boolean;
};

interface EmailVerificationConfirmProps {
  visualQaStateOverride?: EmailVerificationConfirmVisualQaStateOverride;
}

export default function EmailVerificationConfirm(props: EmailVerificationConfirmProps = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => readEmailVerificationToken(location.search, location.hash));
  const [livePhase, setPhase] = useState<EmailVerificationPhase>(token ? 'confirming' : 'missing');
  const [liveErrorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveCanRetry, setCanRetry] = useState(false);
  // Visual QA 하네스 전용 상태 주입. 운영 빌드에서는 무시한다.
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;
  const phase = visualQaStateOverride?.phase ?? livePhase;
  const errorMessage = visualQaStateOverride ? (visualQaStateOverride.errorMessage ?? null) : liveErrorMessage;
  const canRetry = visualQaStateOverride ? (visualQaStateOverride.canRetry ?? false) : liveCanRetry;
  const [resend, setResend] = useState<EmailVerificationResendState>(initialResendState);
  // 토큰은 1회용이다. StrictMode 의 이펙트 재실행이나 리렌더로 확인 요청이 두 번 나가면
  // 두 번째가 "이미 사용됨"으로 보이므로, 시작 여부를 ref 로 막는다.
  const startedRef = useRef(false);
  const inFlightRef = useRef(false);

  const runConfirmation = useCallback(async (value: string) => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setCanRetry(false);
    setErrorMessage(null);
    setPhase('confirming');
    try {
      const { confirmEmailVerification } = await loadAuthPublicModule();
      const result = await confirmEmailVerification(value);
      if (result.verified) {
        setPhase('verified');
      } else {
        setErrorMessage('이메일 인증을 완료하지 못했습니다.');
        setPhase('error');
      }
    } catch (confirmationError: unknown) {
      const { classifyEmailVerificationFailure } = await import('../../utils/emailVerificationOutcome');
      const failure = classifyEmailVerificationFailure(confirmationError);
      setErrorMessage(failure.message);
      setCanRetry(failure.retryable);
      setPhase(failure.phase);
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  // 토큰을 읽은 즉시 주소창·히스토리에서 제거한다(Referer·북마크·공유로 새는 것을 막는다).
  useEffect(() => {
    if (!token) {
      return;
    }
    const sanitizedUrl = stripEmailVerificationTokenFromUrl(window.location.href);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (sanitizedUrl !== currentUrl) {
      window.history.replaceState(window.history.state, '', sanitizedUrl);
    }
  }, [token]);

  useEffect(() => {
    if (!token || startedRef.current) {
      return;
    }
    startedRef.current = true;
    void runConfirmation(token);
  }, [token, runConfirmation]);

  const handleResendEmailChange = (value: string) => {
    setResend((previous) => ({
      ...previous,
      email: sanitizeLoginText(value),
      emailError: '',
      error: null,
    }));
  };

  const handleResendEmailBlur = () => {
    setResend((previous) => ({
      ...previous,
      emailError: validateLoginField('email', previous.email),
    }));
  };

  const handleResendSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resend.status === 'sending') {
      return;
    }

    const emailError = validateLoginField('email', resend.email);
    if (emailError) {
      setResend((previous) => ({ ...previous, emailError }));
      return;
    }

    setResend((previous) => ({ ...previous, status: 'sending', error: null }));
    try {
      const { resendEmailVerification } = await loadAuthPublicModule();
      const message = await resendEmailVerification(resend.email);
      setResend((previous) => ({ ...previous, status: 'sent', message, error: null }));
    } catch (resendError: unknown) {
      setResend((previous) => ({
        ...previous,
        status: 'idle',
        error: (resendError as Error).message || '인증 메일 재발송에 실패했습니다.',
      }));
    }
  };

  return (
    <EmailVerificationConfirmView
      phase={phase}
      errorMessage={errorMessage}
      canRetry={canRetry}
      resend={resend}
      onRetry={() => {
        void runConfirmation(token);
      }}
      onGoLogin={() => navigate('/login', { replace: true })}
      onResendEmailChange={handleResendEmailChange}
      onResendEmailBlur={handleResendEmailBlur}
      onResendSubmit={(event) => {
        void handleResendSubmit(event);
      }}
    />
  );
}
