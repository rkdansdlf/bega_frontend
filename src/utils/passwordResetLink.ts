export interface PasswordResetTokenLocation {
  search: string;
  hash: string;
}

const isTokenKey = (key: string): boolean => key.toLowerCase() === 'token';

const tokenFromUrlPart = (value: string, prefix: string): string => {
  const params = new URLSearchParams(value.startsWith(prefix) ? value.slice(1) : value);
  for (const [key, entry] of params) {
    if (isTokenKey(key) && entry.trim()) {
      return entry.trim();
    }
  }
  return '';
};

const deleteTokenParams = (params: URLSearchParams): void => {
  for (const key of [...params.keys()]) {
    if (isTokenKey(key)) {
      params.delete(key);
    }
  }
};

export const getPasswordResetTokenFromLocation = (
  search: string,
  hash: string,
  stagedToken = '',
): string => stagedToken.trim() || tokenFromUrlPart(hash, '#') || tokenFromUrlPart(search, '?');

export const removePasswordResetTokenFromLocation = (
  search: string,
  hash: string,
): PasswordResetTokenLocation => {
  const searchParams = new URLSearchParams(search);
  deleteTokenParams(searchParams);
  const nextSearch = searchParams.toString();

  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  deleteTokenParams(hashParams);
  const nextHash = hashParams.toString();

  return {
    search: nextSearch ? `?${nextSearch}` : '',
    hash: nextHash ? `#${nextHash}` : '',
  };
};
