export type RecoveryWindow = Window & { __begaRecoveryToken?: string; __begaRecoveryTokenGeneration?: object; __begaRecoveryNavigationEpoch?: number };

export const withoutRecoveryToken = (path: string, search: string, hash = ''): string => {
  let decodedPath: string;
  try { decodedPath = decodeURIComponent(path); } catch { decodedPath = path; }
  if (!/^\/(?:api\/auth\/)?account\/deletion\/recovery(?:\/info)?\/*$/i.test(decodedPath)) {
    return `${path}${search}${hash}`;
  }
  const params = new URLSearchParams(search);
  params.delete('token');
  const remaining = params.toString();
  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  let safeHash = hash;
  if (fragment.has('token')) {
    fragment.delete('token');
    const remainingFragment = fragment.toString();
    safeHash = remainingFragment ? `#${remainingFragment}` : '';
  }
  return `${path}${remaining ? `?${remaining}` : ''}${safeHash}`;
};

export const redactQueryTokens = (text: string): string =>
  text.replace(/(%(?:25)*(?:3f|23|26)(?:t|%(?:25)*74)(?:o|%(?:25)*6f)(?:k|%(?:25)*6b)(?:e|%(?:25)*65)(?:n|%(?:25)*6e)(?:=|%(?:25)*3d))[^\s"'<>]*/gi, '$1[redacted]')
    .replace(/([?#&](?:t|%74)(?:o|%6f)(?:k|%6b)(?:e|%65)(?:n|%6e)=)[^&#\s"'<>]*/gi, '$1[redacted]')
    .replace(/("token"\s*:\s*)"(?:\\.|[^"\\])*"/gi, '$1"[redacted]"');

export const peekInitialRecoveryToken = (): string | null =>
  typeof window === 'undefined' ? null : (window as RecoveryWindow).__begaRecoveryToken ?? null;

export const usableRecoveryToken = (token: string | null): string | null =>
  token !== null && token.trim().length > 0 ? token : null;

export const firstNonEmptyRecoveryToken = (
  fragmentTokens: readonly string[],
  queryTokens: readonly string[],
): string | null =>
  [...fragmentTokens, ...queryTokens].find((token) => token.trim().length > 0) ?? null;
