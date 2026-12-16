export type RecoveryWindow = Window & { __begaRecoveryToken?: string; __begaRecoveryTokenGeneration?: object; __begaRecoveryNavigationEpoch?: number };

const isTokenKey = (key: string): boolean => key.toLowerCase() === 'token';

export const hasRecoveryTokenParam = (params: URLSearchParams): boolean => {
  for (const [key] of params) {
    if (isTokenKey(key)) return true;
  }
  return false;
};

export const getAllRecoveryTokenParams = (params: URLSearchParams): string[] => {
  const tokens: string[] = [];
  for (const [key, value] of params) {
    if (isTokenKey(key)) tokens.push(value);
  }
  return tokens;
};

const deleteRecoveryTokenParams = (params: URLSearchParams): void => {
  for (const key of [...params.keys()]) {
    if (isTokenKey(key)) params.delete(key);
  }
};

const normalizeRecoveryPathname = (path: string): string => {
  const decoded = path.replace(/%[0-7][0-9a-f]/gi, decodeURIComponent);
  const segments: string[] = [];
  for (const raw of decoded.replace(/\\/g, '/').split('/')) {
    const seg = raw.split(';', 1)[0];
    if (!seg || seg === '.') continue;
    if (seg === '..') segments.pop();
    else segments.push(seg);
  }
  return `/${segments.join('/')}`.toLowerCase().replace(/(?:\/index)?\.html$/, '');
};

export const withoutRecoveryToken = (path: string, search: string, hash = ''): string => {
  if (!/^\/(?:api\/auth\/)?account\/deletion\/recovery(?:\/info)?$/.test(normalizeRecoveryPathname(path))) {
    return `${path}${search}${hash}`;
  }
  const params = new URLSearchParams(search);
  deleteRecoveryTokenParams(params);
  const remaining = params.toString();
  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  let safeHash = hash;
  if (hasRecoveryTokenParam(fragment)) {
    deleteRecoveryTokenParams(fragment);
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
