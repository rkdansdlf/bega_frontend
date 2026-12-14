/**
 * 가입 인증 메일의 링크(`/signup/verify-email#token=...`)에서 토큰을 읽고 주소창에서 지우는 유틸.
 *
 * 토큰은 URL 프래그먼트(`#token=`)에 실려 온다. 프래그먼트는 브라우저가 서버로 보내지 않아
 * 서버/프록시 로그와 Referer 에 남지 않는다. 쿼리(`?token=`)도 읽어 주지만(오래된 링크 대비),
 * 읽은 즉시 둘 다 주소창에서 지운다.
 */

export interface EmailVerificationLocation {
  search: string;
  hash: string;
}

const tokenFromUrlPart = (value: string, prefix: string): string | null => {
  const params = new URLSearchParams(value.startsWith(prefix) ? value.slice(1) : value);
  return params.get('token')?.trim() || null;
};

export const getEmailVerificationToken = (search: string, hash = ''): string | null => {
  return tokenFromUrlPart(hash, '#') || tokenFromUrlPart(search, '?');
};

export const removeEmailVerificationTokenFromLocation = (
  search: string,
  hash: string,
): EmailVerificationLocation => {
  const searchParams = new URLSearchParams(search);
  searchParams.delete('token');
  const nextSearch = searchParams.toString();

  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  hashParams.delete('token');
  const nextHash = hashParams.toString();

  return {
    search: nextSearch ? `?${nextSearch}` : '',
    hash: nextHash ? `#${nextHash}` : '',
  };
};

export const MISSING_EMAIL_VERIFICATION_TOKEN_MESSAGE = '이메일 인증 링크가 올바르지 않습니다.';

/**
 * 토큰을 읽고, 주소창에서 지운 뒤(replaceLocation), 확인을 요청한다.
 * 주소를 먼저 지우는 이유: 확인 요청이 오래 걸리거나 실패해도 토큰이 주소창/히스토리에 남지 않게 한다.
 */
export const confirmEmailVerificationFromLocation = async <T>(
  search: string,
  hash: string,
  replaceLocation: (nextLocation: EmailVerificationLocation) => void,
  confirm: (token: string) => Promise<T>,
): Promise<T> => {
  const token = getEmailVerificationToken(search, hash);
  if (!token) {
    throw new Error(MISSING_EMAIL_VERIFICATION_TOKEN_MESSAGE);
  }

  replaceLocation(removeEmailVerificationTokenFromLocation(search, hash));
  return confirm(token);
};

export type EmailVerificationPhase = 'confirming' | 'verified' | 'used' | 'expired' | 'invalid' | 'error';

/**
 * 서버 오류 코드를 화면 단계로 바꾼다. 알 수 없는 코드는 'error'(일반 오류)로 둔다.
 *  - EMAIL_VERIFICATION_TOKEN_USED: 이미 인증됨 → 로그인 안내
 *  - EMAIL_VERIFICATION_TOKEN_EXPIRED: 만료 → 재발송 안내
 *  - INVALID_EMAIL_VERIFICATION_TOKEN: 무효 → 재발송 안내
 */
export const phaseForEmailVerificationError = (responseCode: string | null | undefined): EmailVerificationPhase => {
  switch (responseCode) {
    case 'EMAIL_VERIFICATION_TOKEN_USED':
      return 'used';
    case 'EMAIL_VERIFICATION_TOKEN_EXPIRED':
      return 'expired';
    case 'INVALID_EMAIL_VERIFICATION_TOKEN':
      return 'invalid';
    default:
      return 'error';
  }
};

interface SignUpVerificationSource {
  data?: {
    email?: string | null;
    emailVerificationRequired?: boolean | null;
  } | null;
}

/**
 * 가입 응답이 "이메일 인증이 필요하다"고 알리면 안내에 쓸 이메일을, 아니면 null 을 돌려준다.
 * null 이면 가입 화면은 기존처럼 3초 뒤 로그인으로 자동 이동한다(인증 강제가 꺼진 동안의 동작).
 * 서버가 이메일을 주지 않아도 입력했던 이메일(fallbackEmail)로 안내한다.
 */
export const getPendingVerificationEmail = (
  response: SignUpVerificationSource | null | undefined,
  fallbackEmail: string,
): string | null => {
  if (response?.data?.emailVerificationRequired !== true) {
    return null;
  }
  const serverEmail = typeof response.data.email === 'string' ? response.data.email.trim() : '';
  return serverEmail || fallbackEmail;
};
