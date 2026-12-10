const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const ONE_DAY_MS = 86_400_000;

const formatUtcDateKey = (timestampMs: number): string => {
  if (!Number.isFinite(timestampMs)) {
    return '';
  }

  const date = new Date(timestampMs);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getKstDateKey = (date: Date = new Date()): string => (
  formatUtcDateKey(date.getTime() + KST_OFFSET_MS)
);

export const getKstTomorrowDateKey = (date: Date = new Date()): string => (
  formatUtcDateKey(date.getTime() + KST_OFFSET_MS + ONE_DAY_MS)
);

export const getNextKstMidnightDelayMs = (now: Date = new Date()): number => {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    return ONE_DAY_MS;
  }

  const kstNow = new Date(nowMs + KST_OFFSET_MS);
  const nextKstMidnight = new Date(0);
  nextKstMidnight.setUTCFullYear(
    kstNow.getUTCFullYear(),
    kstNow.getUTCMonth(),
    kstNow.getUTCDate() + 1,
  );
  nextKstMidnight.setUTCHours(0, 0, 0, 0);

  return Math.max(1_000, nextKstMidnight.getTime() - KST_OFFSET_MS - nowMs);
};

export const parseKstDateTime = (dateKey: string, time: string): Date => {
  const normalizedTime = /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : `${time}:00`;
  return new Date(`${dateKey}T${normalizedTime}+09:00`);
};
