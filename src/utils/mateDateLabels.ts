import { getDayDifference, parseLocalDate } from './currentDate';
import { getKstDateKey, parseKstDateTime } from './kstDate';

const FAR_FUTURE_DAY_THRESHOLD = 365;
const ONE_DAY_MS = 86_400_000;

export const getMateDDayLabel = (
  gameDate: string | Date | null | undefined,
  now: string | Date = new Date(),
): string => {
  if (!gameDate) {
    return '';
  }

  const gameDateKey = gameDate instanceof Date ? getKstDateKey(gameDate) : gameDate;
  const todayKey = now instanceof Date ? getKstDateKey(now) : now;
  const dayDifference = getDayDifference(gameDateKey, todayKey);

  if (!Number.isFinite(dayDifference)) {
    return '';
  }

  if (dayDifference < 0) {
    return '';
  }

  if (dayDifference === 0) {
    return 'D-Day';
  }

  if (dayDifference > FAR_FUTURE_DAY_THRESHOLD) {
    return '예정';
  }

  return `D-${dayDifference}`;
};

export const getMateMinGameDate = (now: Date = new Date()): string => getKstDateKey(now);

export const buildMateDateItems = (todayKey: string, count = 14): Date[] => {
  const firstDate = parseLocalDate(todayKey);
  if (Number.isNaN(firstDate.getTime()) || count <= 0) {
    return [];
  }

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(firstDate);
    date.setDate(firstDate.getDate() + index);
    return date;
  });
};

const getMateGameDateTime = (value: string | Date, gameTime: string): Date => {
  if (value instanceof Date) {
    return new Date(value.getTime());
  }

  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(value);
  if (match) {
    const time = match[2] || /^(\d{2}:\d{2})/.exec(gameTime)?.[1] || '12:00';
    return parseKstDateTime(match[1], time);
  }

  return new Date(value);
};

export const isMateGameSoon = (
  gameDate: string | Date | null | undefined,
  gameTime: string,
  now: Date = new Date(),
): boolean => {
  if (!gameDate) {
    return false;
  }

  const gameDateTime = getMateGameDateTime(gameDate, gameTime);
  if (Number.isNaN(gameDateTime.getTime())) {
    return false;
  }

  const gameTimeMs = gameDateTime.getTime();
  const nowTime = now.getTime();
  const diffMs = gameTimeMs - nowTime;

  return diffMs >= 0 && diffMs <= ONE_DAY_MS;
};
