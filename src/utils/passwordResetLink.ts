export interface PasswordResetTokenLocation {
  search: string;
  hash: string;
}

const tokenFromUrlPart = (value: string, prefix: string): string => {
  const params = new URLSearchParams(value.startsWith(prefix) ? value.slice(1) : value);
  return params.get('token')?.trim() || '';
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
