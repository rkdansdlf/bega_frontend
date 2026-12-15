import { parseError } from './errorUtils';
import { isRetryableOAuthEmailChallengeError } from './oauthEmailChallengeRetry';

export type EmailVerificationFailurePhase = 'already-verified' | 'expired' | 'invalid' | 'error';

export interface EmailVerificationFailure {
  phase: EmailVerificationFailurePhase;
  message: string;
  /** 토큰이 소모되지 않은 일시적 실패(네트워크·429·5xx)라 같은 토큰으로 다시 시도할 수 있다. */
  retryable: boolean;
}

const TOKEN_USED_CODE = 'EMAIL_VERIFICATION_TOKEN_USED';
const TOKEN_EXPIRED_CODE = 'EMAIL_VERIFICATION_TOKEN_EXPIRED';
const TOKEN_INVALID_CODE = 'INVALID_EMAIL_VERIFICATION_TOKEN';

const FALLBACK_MESSAGE = '이메일 인증을 완료하지 못했습니다.';

export const classifyEmailVerificationFailure = (error: unknown): EmailVerificationFailure => {
  const parsed = parseError(error);

  if (parsed.responseCode === TOKEN_USED_CODE) {
    return { phase: 'already-verified', message: parsed.message, retryable: false };
  }
  if (parsed.responseCode === TOKEN_EXPIRED_CODE) {
    return { phase: 'expired', message: parsed.message, retryable: false };
  }
  if (parsed.responseCode === TOKEN_INVALID_CODE) {
    return { phase: 'invalid', message: parsed.message, retryable: false };
  }

  return {
    phase: 'error',
    message: parsed.message || FALLBACK_MESSAGE,
    retryable: isRetryableOAuthEmailChallengeError(error),
  };
};
