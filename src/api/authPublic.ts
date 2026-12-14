import { SERVER_BASE_URL } from '../constants/config';
import { parseError } from '../utils/errorUtils';
import { sanitizeLoginRedirect } from '../utils/loginRedirect';
import { getApiBaseUrl } from './apiBase';
import {
  PublicApiError,
  publicGet,
  publicPost,
} from './publicClient';
import type {
  EmailVerificationConfirmResponse,
  LoginRequest,
  LoginResponse,
  OAuth2StateData,
  PasswordResetConfirmRequest,
  PasswordResetConfirmResponse,
  PasswordResetRequest,
  PasswordResetResponse,
  PolicyConsentPayloadItem,
  SignUpAvailabilityResponse,
  SignUpConflictField,
  SignUpRequest,
  SignUpResponse,
} from './auth';

interface RawLoginResponse {
  success?: boolean;
  message?: string | null;
  data?: {
    id?: number | string;
    name?: string;
    role?: string;
    handle?: string | null;
    cheerPoints?: number | string;
  } | null;
}

interface PublicApiEnvelope {
  success?: boolean;
  message?: string | null;
  code?: string | null;
  data?: unknown;
  errors?: Record<string, unknown>;
}

const OAUTH_EMAIL_CHALLENGE_STATUSES = [
  'EMAIL_REQUIRED',
  'EMAIL_SENT',
  'VERIFIED',
  'EXPIRED',
] as const;

export type OAuthEmailChallengeStatus = typeof OAUTH_EMAIL_CHALLENGE_STATUSES[number];

export interface OAuthEmailChallengeStatusDto {
  challengeId: string;
  status: OAuthEmailChallengeStatus;
  maskedEmail: string | null;
  expiresAt: string | null;
}

export interface OAuthEmailChallengeMutationDto {
  challengeId: string;
  status: 'EMAIL_SENT';
}

export interface OAuthEmailChallengeConfirmDto {
  confirmed: true;
  userId: number;
}

interface PublicApiDataEnvelope<T> {
  success?: boolean;
  message?: string | null;
  data?: T | null;
}

interface RequiredPolicyItem {
  policyType?: string;
  version?: string;
  required?: boolean;
}

interface RequiredPoliciesApiResponse {
  success?: boolean;
  message?: string;
  data?: {
    policies?: RequiredPolicyItem[];
  };
}

const SIGNUP_SUBMIT_TIMEOUT_MS = 20_000;
const LOGIN_SUBMIT_TIMEOUT_MS = 20_000;
const SIGNUP_POLICY_TIMEOUT_MESSAGE = '필수 정책 정보를 불러오는 중 응답이 지연되고 있습니다. 잠시 후 다시 시도해주세요.';
const SIGNUP_SUBMIT_TIMEOUT_MESSAGE = '회원가입 요청 처리에 시간이 오래 걸리고 있습니다. 잠시 후 다시 시도해주세요. 같은 이메일이 이미 가입되었는지도 확인해주세요.';
const SIGNUP_HANDLE_CHECK_ERROR_MESSAGE = '핸들 중복 확인에 실패했습니다.';

/**
 * 비밀번호는 맞지만 이메일 인증을 마치지 않은 계정의 로그인 시도(403 EMAIL_NOT_VERIFIED).
 * 로그인 화면이 "인증 메일 다시 받기"를 보여 주려면 이메일이 필요해서 일반 Error 와 구분한다.
 */
export const EMAIL_NOT_VERIFIED_CODE = 'EMAIL_NOT_VERIFIED';

export class EmailNotVerifiedError extends Error {
  email: string;
  code = EMAIL_NOT_VERIFIED_CODE;

  constructor(message: string, email: string) {
    super(message);
    this.name = 'EmailNotVerifiedError';
    this.email = email;
  }
}

export class SignUpSubmissionError extends Error {
  field?: SignUpConflictField;
  normalized?: string;
  code?: string;

  constructor(
    message: string,
    options: {
      field?: SignUpConflictField;
      normalized?: string;
      code?: string;
    } = {},
  ) {
    super(message);
    this.name = 'SignUpSubmissionError';
    this.field = options.field;
    this.normalized = options.normalized;
    this.code = options.code;
  }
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

const normalizeLoginResponse = (payload: RawLoginResponse): LoginResponse => ({
  success: payload.success === true,
  message: typeof payload.message === 'string' ? payload.message : null,
  data: {
    id: normalizeOptionalNumber(payload.data?.id),
    name: typeof payload.data?.name === 'string' ? payload.data.name : undefined,
    role: typeof payload.data?.role === 'string' ? payload.data.role : undefined,
    handle:
      typeof payload.data?.handle === 'string'
        ? payload.data.handle
        : payload.data?.handle === null
          ? null
          : undefined,
    cheerPoints: normalizeOptionalNumber(payload.data?.cheerPoints),
  },
});

const isOAuthEmailChallengeStatus = (value: unknown): value is OAuthEmailChallengeStatus => (
  typeof value === 'string'
  && OAUTH_EMAIL_CHALLENGE_STATUSES.some((status) => status === value)
);

const normalizeOAuthEmailChallengeStatus = (
  payload: PublicApiDataEnvelope<Partial<OAuthEmailChallengeStatusDto>>,
): OAuthEmailChallengeStatusDto => {
  const data = payload.data;
  if (
    !data
    || typeof data.challengeId !== 'string'
    || !isOAuthEmailChallengeStatus(data.status)
  ) {
    throw new Error('이메일 확인 상태 응답이 올바르지 않습니다.');
  }

  return {
    challengeId: data.challengeId,
    status: data.status,
    maskedEmail: typeof data.maskedEmail === 'string' ? data.maskedEmail : null,
    expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : null,
  };
};

const normalizeOAuthEmailChallengeMutation = (
  payload: PublicApiDataEnvelope<Partial<OAuthEmailChallengeMutationDto>>,
): OAuthEmailChallengeMutationDto => {
  const data = payload.data;
  if (!data || typeof data.challengeId !== 'string' || data.status !== 'EMAIL_SENT') {
    throw new Error('이메일 확인 발송 응답이 올바르지 않습니다.');
  }

  return {
    challengeId: data.challengeId,
    status: data.status,
  };
};

const normalizeOAuthEmailChallengeConfirmation = (
  payload: PublicApiDataEnvelope<Partial<OAuthEmailChallengeConfirmDto>>,
): OAuthEmailChallengeConfirmDto => {
  const data = payload.data;
  if (!data || data.confirmed !== true || typeof data.userId !== 'number') {
    throw new Error('이메일 확인 완료 응답이 올바르지 않습니다.');
  }

  return {
    confirmed: true,
    userId: data.userId,
  };
};

const getOAuthEmailChallengePath = (challengeId: string): string => {
  const normalizedChallengeId = challengeId.trim();
  if (!normalizedChallengeId) {
    throw new Error('이메일 확인 요청 식별자가 없습니다.');
  }

  return `/auth/oauth2/email-challenge/${encodeURIComponent(normalizedChallengeId)}`;
};

const getFieldErrorMessage = (error: unknown): string | null => {
  if (!error || typeof error !== 'object' || !('data' in (error as Record<string, unknown>))) {
    return null;
  }

  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('errors' in (data as Record<string, unknown>))) {
    return null;
  }

  const errors = (data as { errors?: unknown }).errors;
  if (!errors || typeof errors !== 'object') {
    return null;
  }

  return Object.values(errors as Record<string, unknown>).find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  ) ?? null;
};

const isPublicTimeoutError = (error: unknown): boolean =>
  error instanceof Error && /^Request timed out after \d+ms$/i.test(error.message);

const isSignUpAvailabilityResponse = (value: unknown): value is SignUpAvailabilityResponse => (
  typeof value === 'object'
  && value !== null
  && 'available' in value
  && typeof (value as { available: unknown }).available === 'boolean'
  && (!('normalized' in value) || typeof (value as { normalized?: unknown }).normalized === 'string' || (value as { normalized?: unknown }).normalized === undefined)
  && (!('message' in value) || typeof (value as { message?: unknown }).message === 'string' || (value as { message?: unknown }).message === undefined)
);

const getPublicErrorEnvelope = (error: PublicApiError): PublicApiEnvelope | null => {
  if (!error.data || typeof error.data !== 'object') {
    return null;
  }

  return error.data as PublicApiEnvelope;
};

const extractConflictNormalized = (
  payload: unknown,
  field: SignUpConflictField,
): string | undefined => {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }

  const value = (payload as Record<string, unknown>)[field];
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
};

const resolveAvailabilityResponse = (
  payload: unknown,
  fallbackMessage: string,
): SignUpAvailabilityResponse => {
  if (isSignUpAvailabilityResponse(payload)) {
    return payload;
  }

  return {
    available: false,
    message: fallbackMessage,
  };
};

const fetchRequiredPolicyConsents = async (): Promise<PolicyConsentPayloadItem[]> => {
  const response = await publicGet<RequiredPoliciesApiResponse>('/auth/policies/required');
  const policies = response.data?.policies;

  if (!Array.isArray(policies) || policies.length === 0) {
    throw new Error('필수 정책 정보를 불러오지 못했습니다.');
  }

  const requiredConsents = policies
    .filter((policy): policy is RequiredPolicyItem & { policyType: string; version: string; required: true } => (
      policy?.required === true
      && typeof policy.policyType === 'string'
      && policy.policyType.length > 0
      && typeof policy.version === 'string'
      && policy.version.length > 0
    ))
    .map((policy) => ({
      policyType: policy.policyType,
      version: policy.version,
      agreed: true,
    }));

  if (requiredConsents.length === 0) {
    throw new Error('필수 정책 동의 항목이 없습니다.');
  }

  return requiredConsents;
};

const resolvePolicyConsentsForSignup = async (
  policyConsents?: PolicyConsentPayloadItem[],
): Promise<PolicyConsentPayloadItem[]> => {
  if (policyConsents && policyConsents.length > 0) {
    return policyConsents;
  }

  try {
    return await fetchRequiredPolicyConsents();
  } catch (error) {
    if (isPublicTimeoutError(error)) {
      throw new Error(SIGNUP_POLICY_TIMEOUT_MESSAGE);
    }

    throw new Error(parseError(error).message || '필수 정책 정보를 불러오지 못했습니다.');
  }
};

const checkSignUpAvailability = async (
  endpoint: string,
  paramName: 'handle' | 'email',
  value: string,
  signal: AbortSignal | undefined,
  fallbackMessage: string,
): Promise<SignUpAvailabilityResponse> => {
  try {
    const response = await publicGet<PublicApiEnvelope>(endpoint, {
      params: { [paramName]: value },
      signal,
    });
    return resolveAvailabilityResponse(response.data, fallbackMessage);
  } catch (error) {
    if (error instanceof PublicApiError && (error.status === 400 || error.status === 409)) {
      const envelope = getPublicErrorEnvelope(error);
      const availability = resolveAvailabilityResponse(
        envelope?.data,
        envelope?.message || fallbackMessage,
      );

      return {
        ...availability,
        message: availability.message || envelope?.message || fallbackMessage,
      };
    }

    throw new Error(parseError(error).message || fallbackMessage);
  }
};

export const checkSignUpHandleAvailability = async (
  handle: string,
  signal?: AbortSignal,
): Promise<SignUpAvailabilityResponse> => checkSignUpAvailability(
  '/auth/check-handle',
  'handle',
  handle,
  signal,
  SIGNUP_HANDLE_CHECK_ERROR_MESSAGE,
);

// [Security Fix - Critical #3] User Enumeration 방지를 위해 /auth/check-email 엔드포인트가 제거되었다.
// 이메일 중복 여부는 회원가입 요청 시 백엔드의 DUPLICATE_EMAIL 응답으로만 확인한다.

export const loginUser = async (credentials: LoginRequest): Promise<LoginResponse> => {
  try {
    const response = await publicPost<RawLoginResponse, LoginRequest>(
      '/auth/login',
      credentials,
      {
        timeoutMs: LOGIN_SUBMIT_TIMEOUT_MS,
      },
    );
    return normalizeLoginResponse(response);
  } catch (error) {
    const parsed = parseError(error);

    if (parsed.statusCode === 401) {
      throw new Error('이메일 또는 비밀번호가 일치하지 않습니다.');
    }

    if (parsed.statusCode === 403 && parsed.responseCode === EMAIL_NOT_VERIFIED_CODE) {
      // 서버는 비밀번호가 맞을 때만 이 코드를 돌려준다. 본문의 email 이 없으면 입력한 이메일을 쓴다.
      const envelope = error instanceof PublicApiError ? getPublicErrorEnvelope(error) : null;
      const data = envelope?.data as { email?: unknown } | null | undefined;
      const serverEmail = typeof data?.email === 'string' && data.email.trim() ? data.email.trim() : null;
      throw new EmailNotVerifiedError(
        parsed.message || '이메일 인증이 필요합니다. 가입 시 받은 인증 메일의 링크를 열어주세요.',
        serverEmail ?? credentials.email.trim(),
      );
    }

    if (parsed.statusCode === 403 && parsed.message) {
      throw new Error(parsed.message);
    }

    throw new Error(parsed.message || '로그인에 실패했습니다.');
  }
};

export const signupUser = async (data: SignUpRequest): Promise<SignUpResponse> => {
  const policyConsents = await resolvePolicyConsentsForSignup(data.policyConsents);

  try {
    return await publicPost<SignUpResponse, SignUpRequest>(
      '/auth/signup',
      {
        ...data,
        policyConsents,
      },
      {
        timeoutMs: SIGNUP_SUBMIT_TIMEOUT_MS,
      },
    );
  } catch (error) {
    if (isPublicTimeoutError(error)) {
      throw new Error(SIGNUP_SUBMIT_TIMEOUT_MESSAGE);
    }

    const fieldError = getFieldErrorMessage(error);
    if (fieldError) {
      throw new Error(fieldError);
    }

    if (error instanceof PublicApiError) {
      const parsed = parseError(error);
      const envelope = getPublicErrorEnvelope(error);

      if (parsed.responseCode === 'HANDLE_UNAVAILABLE') {
        throw new SignUpSubmissionError(
          parsed.message || '이미 사용 중인 아이디(@handle)입니다.',
          {
            code: parsed.responseCode,
            field: 'handle',
            normalized: extractConflictNormalized(envelope?.data, 'handle'),
          },
        );
      }

      if (parsed.responseCode === 'DUPLICATE_EMAIL') {
        throw new SignUpSubmissionError(
          parsed.message || '이미 사용 중인 이메일입니다.',
          {
            code: parsed.responseCode,
            field: 'email',
            normalized: extractConflictNormalized(envelope?.data, 'email'),
          },
        );
      }
    }

    const parsed = parseError(error);
    throw new Error(parsed.message || '회원가입에 실패했습니다. 입력 정보를 확인하거나 잠시 후 다시 시도해주세요.');
  }
};

type SocialLoginProvider = 'kakao' | 'google' | 'naver';

type SocialLoginParams = {
  mode?: 'link';
  linkToken?: string;
};

const normalizeBaseUrl = (value: string): string => value.trim().replace(/\/+$/, '');

const isAbsoluteHttpUrl = (value: string): boolean => /^https?:\/\//i.test(value);

const LOOPBACK_OAUTH_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '0:0:0:0:0:0:0:1',
]);

const BEGA_PUBLIC_HOST_SUFFIX = 'begabaseball.xyz';
const BEGA_PUBLIC_BACKEND_HOST = 'api.begabaseball.xyz';

const getRuntimeOrigin = (): string => (
  typeof window !== 'undefined' ? window.location.origin : ''
);

const isLoopbackOAuthBaseUrl = (value: string): boolean => {
  if (!isAbsoluteHttpUrl(value)) {
    return false;
  }

  try {
    return LOOPBACK_OAUTH_HOSTS.has(new URL(value).hostname.toLowerCase());
  } catch {
    return false;
  }
};

const resolveBegaPublicBackendOrigin = (runtimeOrigin: string): string | null => {
  if (!runtimeOrigin || !isAbsoluteHttpUrl(runtimeOrigin)) {
    return null;
  }

  try {
    const parsed = new URL(runtimeOrigin);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === BEGA_PUBLIC_HOST_SUFFIX || hostname.endsWith(`.${BEGA_PUBLIC_HOST_SUFFIX}`)) {
      return `${parsed.protocol}//${BEGA_PUBLIC_BACKEND_HOST}`;
    }
  } catch {
    return null;
  }

  return null;
};

export const resolveOAuthLoginBaseUrl = (
  apiBaseUrl = getApiBaseUrl(),
  serverBaseUrl = SERVER_BASE_URL,
  runtimeOrigin = getRuntimeOrigin(),
): string => {
  const normalizedApiBaseUrl = normalizeBaseUrl(apiBaseUrl || '');

  if (isAbsoluteHttpUrl(normalizedApiBaseUrl)) {
    try {
      const parsed = new URL(normalizedApiBaseUrl);
      const servicePath = parsed.pathname
        .replace(/\/+$/, '')
        .replace(/\/api$/i, '');
      return normalizeBaseUrl(`${parsed.origin}${servicePath}`);
    } catch {
      // Fall back to the direct backend URL below.
    }
  }

  const normalizedServerBaseUrl = normalizeBaseUrl(serverBaseUrl);
  const publicBackendOrigin = resolveBegaPublicBackendOrigin(runtimeOrigin);
  if (publicBackendOrigin && (!normalizedServerBaseUrl || isLoopbackOAuthBaseUrl(normalizedServerBaseUrl))) {
    return publicBackendOrigin;
  }

  return normalizedServerBaseUrl;
};

export const buildSocialLoginUrl = (
  provider: SocialLoginProvider,
  params?: SocialLoginParams,
  oauthLoginBaseUrl = resolveOAuthLoginBaseUrl(),
): string => {
  const url = `${normalizeBaseUrl(oauthLoginBaseUrl)}/oauth2/authorization/${provider}`;
  if (params) {
    const query = new URLSearchParams();
    if (params.mode) query.append('mode', params.mode);
    if (params.linkToken) query.append('linkToken', params.linkToken);
    return `${url}?${query.toString()}`;
  }
  return url;
};

export const getSocialLoginUrl = (
  provider: SocialLoginProvider,
  params?: SocialLoginParams,
): string => buildSocialLoginUrl(provider, params);

export const getOAuthEmailChallenge = async (
  challengeId: string,
): Promise<OAuthEmailChallengeStatusDto> => {
  const response = await publicGet<PublicApiDataEnvelope<Partial<OAuthEmailChallengeStatusDto>>>(
    getOAuthEmailChallengePath(challengeId),
  );
  return normalizeOAuthEmailChallengeStatus(response);
};

export const submitOAuthEmailChallengeEmail = async (
  challengeId: string,
  email: string,
): Promise<OAuthEmailChallengeMutationDto> => {
  const response = await publicPost<
    PublicApiDataEnvelope<Partial<OAuthEmailChallengeMutationDto>>,
    { email: string }
  >(
    `${getOAuthEmailChallengePath(challengeId)}/email`,
    { email },
  );
  return normalizeOAuthEmailChallengeMutation(response);
};

export const resendOAuthEmailChallenge = async (
  challengeId: string,
): Promise<OAuthEmailChallengeMutationDto> => {
  const response = await publicPost<
    PublicApiDataEnvelope<Partial<OAuthEmailChallengeMutationDto>>,
    Record<string, never>
  >(
    `${getOAuthEmailChallengePath(challengeId)}/resend`,
    {},
  );
  return normalizeOAuthEmailChallengeMutation(response);
};

export const confirmOAuthEmailChallenge = async (
  token: string,
): Promise<OAuthEmailChallengeConfirmDto> => {
  const response = await publicPost<
    PublicApiDataEnvelope<Partial<OAuthEmailChallengeConfirmDto>>,
    { token: string }
  >(
    '/auth/oauth2/email-challenge/confirm',
    { token },
  );
  return normalizeOAuthEmailChallengeConfirmation(response);
};

/**
 * 가입 인증 메일의 링크 토큰으로 이메일 인증을 마친다.
 * 오류는 그대로 전파한다. 화면이 parseError 의 responseCode 로 만료/사용됨/무효를 구분한다
 * (INVALID_EMAIL_VERIFICATION_TOKEN, EMAIL_VERIFICATION_TOKEN_EXPIRED, EMAIL_VERIFICATION_TOKEN_USED).
 */
export const confirmEmailVerification = async (
  token: string,
): Promise<EmailVerificationConfirmResponse> => {
  const response = await publicPost<
    PublicApiDataEnvelope<Partial<EmailVerificationConfirmResponse>>,
    { token: string }
  >(
    '/auth/email-verification/confirm',
    { token },
  );
  const data = response?.data;
  if (!data || data.verified !== true || typeof data.email !== 'string') {
    throw new Error('이메일 인증 응답을 확인할 수 없습니다.');
  }
  return { verified: true, email: data.email };
};

/**
 * 인증 메일을 다시 받는다. 서버는 계정 존재 여부와 상관없이 항상 같은 200 을 돌려주므로(계정 존재 비노출)
 * 성공 응답으로는 실제 발송 여부를 알 수 없다. 오류(400 형식, 429 한도)는 그대로 전파한다.
 */
export const resendEmailVerification = async (email: string): Promise<string> => {
  const response = await publicPost<
    PublicApiDataEnvelope<null> & { message?: string | null },
    { email: string }
  >(
    '/auth/email-verification/resend',
    { email: email.trim() },
  );
  return response?.message ?? '입력한 이메일로 인증이 필요한 계정이 있다면 인증 메일을 다시 보냈습니다.';
};

export const requestPasswordReset = async (
  email: string,
  redirectPath?: string | null,
): Promise<PasswordResetResponse> => {
  try {
    const redirect = sanitizeLoginRedirect(redirectPath);
    const payload: PasswordResetRequest = redirect ? { email, redirect } : { email };
    return await publicPost<PasswordResetResponse, PasswordResetRequest>(
      '/auth/password/reset/request',
      payload,
    );
  } catch (error) {
    throw new Error(parseError(error).message || '이메일 발송에 실패했습니다.');
  }
};

export const confirmPasswordReset = async (
  token: string,
  newPassword: string,
  confirmPassword: string,
): Promise<PasswordResetConfirmResponse> => {
  try {
    return await publicPost<PasswordResetConfirmResponse, PasswordResetConfirmRequest>(
      '/auth/password/reset/confirm',
      {
        token,
        newPassword,
        confirmPassword,
      },
    );
  } catch (error) {
    throw new Error(parseError(error).message || '비밀번호 변경에 실패했습니다.');
  }
};

export const consumeOAuth2State = async (stateId: string): Promise<OAuth2StateData> =>
  publicGet<OAuth2StateData>(`/auth/oauth2/state/${stateId}`);
