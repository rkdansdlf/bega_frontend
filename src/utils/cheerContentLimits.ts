export const CHEER_CONTENT_MAX_CODE_POINTS = 5_000;
export const CHEER_CONTENT_MAX_UTF8_BYTES = 20_000;

export interface CheerContentLength {
  codePoints: number;
  utf8Bytes: number;
}

export function getCheerContentLength(content: string): CheerContentLength {
  return {
    codePoints: Array.from(content).length,
    utf8Bytes: new TextEncoder().encode(content).length,
  };
}

export function isCheerContentWithinLimits(content: string): boolean {
  const { codePoints, utf8Bytes } = getCheerContentLength(content);
  return codePoints <= CHEER_CONTENT_MAX_CODE_POINTS && utf8Bytes <= CHEER_CONTENT_MAX_UTF8_BYTES;
}

export function constrainCheerContentInput(current: string, next: string): string {
  if (isCheerContentWithinLimits(next)) return next;
  if (isCheerContentWithinLimits(current)) return current;

  const currentLength = getCheerContentLength(current);
  const nextLength = getCheerContentLength(next);
  return nextLength.codePoints <= currentLength.codePoints && nextLength.utf8Bytes <= currentLength.utf8Bytes
    ? next
    : current;
}
