import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { sanitizeLoginText, validateLoginField } from '../utils/validation';
import { AuthStatusPanel } from './ui/auth-primitives';
import { Button } from './ui/button';
import { Input } from './ui/input';

const RESEND_COOLDOWN_MS = 30_000;
const RESEND_SUCCESS_MESSAGE = '인증 메일을 다시 보냈습니다. 메일함(스팸함 포함)을 확인해주세요.';
const RESEND_RATE_LIMIT_MESSAGE = '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.';

interface EmailVerificationResendProps {
  /** 이미 알고 있는 이메일(가입 직후, 로그인 403). 있으면 입력 없이 버튼만 보여 준다. */
  knownEmail?: string | null;
  /** 요청이 끝난 뒤 호출. 화면 이동 등에 쓴다. */
  onSent?: () => void;
  testIdPrefix?: string;
}

/**
 * 가입 인증 메일 재발송. 서버는 계정 존재 여부와 관계없이 같은 응답을 주므로(계정 존재 비노출),
 * 성공 문구도 "받을 수 있다"는 식으로 단정하지 않는다. 반복 요청은 30초 동안 막는다.
 */
export default function EmailVerificationResend({
  knownEmail = null,
  onSent,
  testIdPrefix = 'email-verification-resend',
}: EmailVerificationResendProps) {
  const hasKnownEmail = Boolean(knownEmail && knownEmail.trim());
  const [email, setEmail] = useState(knownEmail?.trim() ?? '');
  const [emailError, setEmailError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isCoolingDown, setIsCoolingDown] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (isSending || isCoolingDown) {
      return;
    }

    const targetEmail = sanitizeLoginText(email);
    const validationError = validateLoginField('email', targetEmail);
    if (validationError) {
      setEmailError(validationError);
      return;
    }

    setEmailError('');
    setError(null);
    setMessage(null);
    setIsSending(true);
    try {
      const { resendEmailVerification } = await import('../api/authPublic');
      await resendEmailVerification(targetEmail);
      if (!mountedRef.current) {
        return;
      }
      setMessage(RESEND_SUCCESS_MESSAGE);
      setIsCoolingDown(true);
      cooldownTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) {
          setIsCoolingDown(false);
        }
      }, RESEND_COOLDOWN_MS);
      onSent?.();
    } catch (resendError: unknown) {
      if (!mountedRef.current) {
        return;
      }
      const { parseError } = await import('../utils/errorUtils');
      const parsed = parseError(resendError);
      setError(
        parsed.statusCode === 429
          ? RESEND_RATE_LIMIT_MESSAGE
          : parsed.message || '인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요.',
      );
    } finally {
      if (mountedRef.current) {
        setIsSending(false);
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4"
      data-testid={`${testIdPrefix}-form`}
      noValidate
    >
      {message ? (
        <AuthStatusPanel tone="success" role="status" data-testid={`${testIdPrefix}-success`}>
          <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">{message}</p>
        </AuthStatusPanel>
      ) : null}

      {error ? (
        <AuthStatusPanel tone="error" role="alert" data-testid={`${testIdPrefix}-error`}>
          <p className="min-w-0 break-words text-body font-semibold [overflow-wrap:anywhere]">{error}</p>
        </AuthStatusPanel>
      ) : null}

      {hasKnownEmail ? null : (
        <div className="space-y-2">
          <label htmlFor={`${testIdPrefix}-email`} className="text-foreground">
            가입한 이메일
          </label>
          <Input
            id={`${testIdPrefix}-email`}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) {
                setEmailError('');
              }
            }}
            className={`auth-input auth-autofill-input ${emailError ? 'auth-input-error' : ''}`}
            placeholder="이메일을 입력하세요"
            disabled={isSending}
            data-testid={`${testIdPrefix}-email`}
          />
          {emailError ? <p className="auth-error-text">* {emailError}</p> : null}
        </div>
      )}

      <Button
        type="submit"
        variant="brand"
        size="touchLg"
        className="w-full"
        disabled={isSending || isCoolingDown}
        data-testid={`${testIdPrefix}-submit`}
      >
        {isSending ? '전송 중...' : isCoolingDown ? '잠시 후 다시 보낼 수 있습니다' : '인증 메일 다시 받기'}
      </Button>
    </form>
  );
}
