import { sanitizeLoginRedirect } from './loginRedirect';

// 본인인증(소셜 계정 연동)을 하러 가기 전에 보던 화면을 기억해 두었다가, 연동 후 되돌아오게 한다.
// OAuth 연동은 전체 페이지 이동이라 router state 로는 유지되지 않으므로 sessionStorage 를 쓴다.
const VERIFICATION_RETURN_STORAGE_KEY = 'verificationReturnPath';

export const setVerificationReturnPath = (path?: string | null): void => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const sanitized = sanitizeLoginRedirect(path);
    if (sanitized) {
      window.sessionStorage.setItem(VERIFICATION_RETURN_STORAGE_KEY, sanitized);
    } else {
      window.sessionStorage.removeItem(VERIFICATION_RETURN_STORAGE_KEY);
    }
  } catch {
    // 저장소를 쓸 수 없으면 되돌아가기 안내만 생략한다.
  }
};

export const getVerificationReturnPath = (): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return sanitizeLoginRedirect(window.sessionStorage.getItem(VERIFICATION_RETURN_STORAGE_KEY));
  } catch {
    return null;
  }
};

export const clearVerificationReturnPath = (): void => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.removeItem(VERIFICATION_RETURN_STORAGE_KEY);
  } catch {
    // ignore
  }
};
