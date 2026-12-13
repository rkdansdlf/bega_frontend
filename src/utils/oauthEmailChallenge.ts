export type OAuthEmailChallengeReason =
  | 'oauth2_email_required'
  | 'oauth2_email_verification_required';

export interface OAuthEmailChallengeEntry {
  challengeId: string;
  reason: OAuthEmailChallengeReason;
}

export interface OAuthEmailChallengeLocation {
  search: string;
  hash: string;
}

const OAUTH_EMAIL_CHALLENGE_REASONS = new Set<OAuthEmailChallengeReason>([
  'oauth2_email_required',
  'oauth2_email_verification_required',
]);

export const getOAuthEmailChallengeEntry = (
  search: string,
): OAuthEmailChallengeEntry | null => {
  const params = new URLSearchParams(search);
  const reason = params.get('error');
  const challengeId = params.get('challengeId')?.trim();

  if (
    !challengeId
    || !reason
    || !OAUTH_EMAIL_CHALLENGE_REASONS.has(reason as OAuthEmailChallengeReason)
  ) {
    return null;
  }

  return {
    challengeId,
    reason: reason as OAuthEmailChallengeReason,
  };
};

const tokenFromUrlPart = (value: string, prefix: string): string | null => {
  const params = new URLSearchParams(value.startsWith(prefix) ? value.slice(1) : value);
  return params.get('token')?.trim() || null;
};

export const getOAuthEmailChallengeToken = (search: string, hash = ''): string | null => {
  return tokenFromUrlPart(hash, '#') || tokenFromUrlPart(search, '?');
};

export const removeOAuthEmailChallengeTokenFromLocation = (
  search: string,
  hash: string,
): OAuthEmailChallengeLocation => {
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

export const removeOAuthEmailChallengeTokenFromSearch = (search: string): string => {
  return removeOAuthEmailChallengeTokenFromLocation(search, '').search;
};

export const confirmOAuthEmailChallengeFromLocation = async <T>(
  search: string,
  hash: string,
  replaceLocation: (nextLocation: OAuthEmailChallengeLocation) => void,
  confirm: (token: string) => Promise<T>,
): Promise<T> => {
  const token = getOAuthEmailChallengeToken(search, hash);
  if (!token) {
    throw new Error('이메일 확인 토큰이 없습니다.');
  }

  replaceLocation(removeOAuthEmailChallengeTokenFromLocation(search, hash));
  return confirm(token);
};

export const confirmOAuthEmailChallengeFromSearch = async <T>(
  search: string,
  replaceSearch: (nextSearch: string) => void,
  confirm: (token: string) => Promise<T>,
): Promise<T> => confirmOAuthEmailChallengeFromLocation(
  search,
  '',
  ({ search: nextSearch }) => replaceSearch(nextSearch),
  confirm,
);
