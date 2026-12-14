import {
  PrivateApiError,
  privateGet,
  privatePost,
  requestPrivateReissue,
} from './privateClient';
import { getLogoutXsrfToken } from './csrf';
import { assertAuthOperationCurrent, AuthOperationSupersededError, AuthRequestNotDispatchedError, getAuthOperationRevision } from './authSessionGeneration';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string | null;
  data: {
    id?: number;
    name?: string;
    role?: string;
    handle?: string | null;
    cheerPoints?: number;
  };
}

interface RawAuthProfileResponse {
  data?: {
    id?: number | string;
    email?: string;
    name?: string;
    handle?: string | null;
    favoriteTeam?: string;
    favoriteTeamColor?: string;
    role?: string;
    profileImageUrl?: string | null;
    provider?: string;
    providerId?: string;
    bio?: string | null;
    cheerPoints?: number | string;
    cheer_points?: number | string;
    hasPassword?: boolean;
  };
}

const getInjectedAuthProfileResponse = (): RawAuthProfileResponse | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const injectedResponse = (window as Window & {
    __BEGA_TEST_AUTH_PROFILE__?: RawAuthProfileResponse;
  }).__BEGA_TEST_AUTH_PROFILE__;

  return injectedResponse && typeof injectedResponse === 'object'
    ? injectedResponse
    : null;
};

export interface AuthProfile {
  id: number;
  email: string;
  name?: string;
  handle?: string;
  favoriteTeam?: string;
  favoriteTeamColor?: string;
  role?: string;
  profileImageUrl: string | null;
  provider?: string;
  providerId?: string;
  bio?: string | null;
  cheerPoints: number;
  hasPassword?: boolean;
}

const normalizeOptionalNumber = (value: number | string | undefined): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
};

export const normalizeProfileImageUrl = (value?: string | null): string | null => {
  if (!value || typeof value !== 'string') {
    return null;
  }

  const trimmedValue = value.trim();
  if (
    trimmedValue.startsWith('/assets/')
    || trimmedValue.startsWith('/src/assets/')
    || trimmedValue.startsWith('blob:')
    || trimmedValue.startsWith('data:')
  ) {
    return null;
  }

  return trimmedValue.length > 0 ? trimmedValue : null;
};

const normalizeAuthProfile = (payload: RawAuthProfileResponse): AuthProfile => {
  const profile = payload?.data;
  if (!profile || typeof profile.email !== 'string') {
    throw new Error('유효하지 않은 사용자 정보를 받았습니다.');
  }

  const cheerPoints = normalizeOptionalNumber(profile.cheerPoints)
    ?? normalizeOptionalNumber(profile.cheer_points)
    ?? 0;

  const rawId = normalizeOptionalNumber(profile.id);

  return {
    id: rawId ?? 0,
    email: profile.email,
    name: typeof profile.name === 'string' ? profile.name : undefined,
    handle: typeof profile.handle === 'string' ? profile.handle : undefined,
    favoriteTeam: typeof profile.favoriteTeam === 'string' ? profile.favoriteTeam : undefined,
    favoriteTeamColor: typeof profile.favoriteTeamColor === 'string' ? profile.favoriteTeamColor : undefined,
    role: typeof profile.role === 'string' ? profile.role : undefined,
    profileImageUrl: normalizeProfileImageUrl(profile.profileImageUrl),
    provider: typeof profile.provider === 'string' ? profile.provider : undefined,
    providerId: typeof profile.providerId === 'string' ? profile.providerId : undefined,
    bio: typeof profile.bio === 'string' ? profile.bio : null,
    cheerPoints,
    hasPassword: typeof profile.hasPassword === 'boolean' ? profile.hasPassword : undefined,
  };
};

const fetchCurrentUserProfileResponse = async (): Promise<RawAuthProfileResponse> => privateGet<RawAuthProfileResponse>('/auth/mypage', {
  skipAuthSessionHandling: true,
});

export { waitForAuthReissue } from './authReissue';

export interface FetchCurrentUserProfileOptions {
  retryOn401?: boolean;
  useInjectedProfile?: boolean;
  isCurrentRequest?: () => boolean;
}

export const fetchCurrentUserProfile = async (
  options: FetchCurrentUserProfileOptions = {},
): Promise<AuthProfile> => {
  const { retryOn401 = true, useInjectedProfile = true, isCurrentRequest } = options;
  const revision = getAuthOperationRevision();
  const ensureCurrentRequest = () => {
    assertAuthOperationCurrent(revision);
    if (isCurrentRequest && !isCurrentRequest()) throw new AuthOperationSupersededError();
  };
  ensureCurrentRequest();
  const injectedResponse = useInjectedProfile ? getInjectedAuthProfileResponse() : null;
  if (injectedResponse) {
    return normalizeAuthProfile(injectedResponse);
  }

  try {
    const response = await fetchCurrentUserProfileResponse();
    ensureCurrentRequest();
    return normalizeAuthProfile(response);
  } catch (error) {
    ensureCurrentRequest();
    if (!(error instanceof PrivateApiError) || error.status !== 401 || !retryOn401) {
      throw error;
    }

    try {
      await requestPrivateReissue(revision);
    } catch (reissueError) {
      if (reissueError instanceof AuthOperationSupersededError) throw reissueError;
      ensureCurrentRequest();
      throw error;
    }

    ensureCurrentRequest();
    const response = await fetchCurrentUserProfileResponse();
    ensureCurrentRequest();
    return normalizeAuthProfile(response);
  }
};

export interface SignUpRequest {
  name: string;
  handle: string;
  email: string;
  password: string;
  confirmPassword: string;
  favoriteTeam: string | null;
  policyConsents?: PolicyConsentPayloadItem[];
}

export interface SignUpResponse {
  success: boolean;
  message: string;
  data?: {
    email: string;
    /** 인증 강제가 켜져 있고 아직 인증하지 않은 계정이면 true. 꺼져 있으면 false. */
    emailVerificationRequired: boolean;
  };
}

export interface EmailVerificationConfirmResponse {
  verified: true;
  email: string;
}

export interface SignUpAvailabilityResponse {
  available: boolean;
  message?: string;
  normalized?: string;
}

export type SignUpConflictField = 'handle' | 'email';

export interface PolicyConsentPayloadItem {
  policyType: string;
  version: string;
  agreed: boolean;
}

export interface PasswordResetRequest {
  email: string;
  redirect?: string;
}

export interface PasswordResetResponse {
  success: boolean;
  message: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordResetConfirmResponse {
  success: boolean;
  message: string;
}

export const logoutUser = async (isCurrentRequest?: () => boolean): Promise<void> => {
  if (isCurrentRequest && !isCurrentRequest()) throw new AuthOperationSupersededError();
  let xsrfToken = getLogoutXsrfToken();
  if (!xsrfToken) {
    try {
      await privateGet<void>('/auth/logout/csrf', { skipAuthSessionHandling: true });
    } catch {
      throw new AuthRequestNotDispatchedError('로그아웃 CSRF 토큰을 발급받지 못했습니다. 다시 시도해주세요.');
    }
    if (isCurrentRequest && !isCurrentRequest()) throw new AuthOperationSupersededError();
    xsrfToken = getLogoutXsrfToken();
    if (!xsrfToken) throw new AuthRequestNotDispatchedError('로그아웃 CSRF 토큰을 발급받지 못했습니다. 다시 시도해주세요.');
  }

  await privatePost<void, undefined>('/auth/logout', undefined, {
    headers: {
      'X-XSRF-TOKEN': xsrfToken,
    },
    skipAuthSessionHandling: true,
    timeoutMs: null,
  });
};

export interface OAuth2StateData {
  email: string;
  name: string;
  role: string;
  profileImageUrl: string | null;
  favoriteTeam: string | null;
  handle: string | null;
}
