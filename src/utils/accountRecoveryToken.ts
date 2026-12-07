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
  text.replace(/([?#&]token=)[^&#\s"'<>]*/gi, '$1[redacted]')
    .replace(/("token"\s*:\s*)"(?:\\.|[^"\\])*"/gi, '$1"[redacted]"');

export const peekInitialRecoveryToken = (): string | null =>
  typeof window === 'undefined' ? null : (window as RecoveryWindow).__begaRecoveryToken ?? null;

export const formatAccountDeletionSchedule = (value: string | null) => {
  if (!value) {
    return '삭제 예정 시각 정보를 확인할 수 없습니다.';
  }

  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  const parsed = new Date(hasOffset ? value : `${value}+09:00`);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};
