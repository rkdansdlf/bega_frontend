const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const formatUtcDateKey = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getKstDateKey = (date: Date = new Date()): string => (
  formatUtcDateKey(new Date(date.getTime() + KST_OFFSET_MS))
);

export const getKstTomorrowDateKey = (date: Date = new Date()): string => (
  formatUtcDateKey(new Date(date.getTime() + KST_OFFSET_MS + 86_400_000))
);

export const getNextKstMidnightDelayMs = (now: Date = new Date()): number => {
  const kstNow = new Date(now.getTime() + KST_OFFSET_MS);
  const nextKstMidnight = new Date(0);
  nextKstMidnight.setUTCFullYear(
    kstNow.getUTCFullYear(),
    kstNow.getUTCMonth(),
    kstNow.getUTCDate() + 1,
  );
  nextKstMidnight.setUTCHours(0, 0, 0, 0);

  return Math.max(1_000, nextKstMidnight.getTime() - KST_OFFSET_MS - now.getTime());
};

export const parseKstDateTime = (dateKey: string, time: string): Date => (
  new Date(`${dateKey}T${time}:00+09:00`)
);
