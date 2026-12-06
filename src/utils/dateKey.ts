export interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
}

export const getCalendarDateParts = (value: string): CalendarDateParts | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);

  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() + 1 !== month
    || date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, weekday: date.getUTCDay() };
};

export const normalizePredictionDate = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.match(/^\s*(\d{4})(?:[.\-/])(\d{1,2})(?:[.\-/])(\d{1,2})(?:[T\s].*)?\s*$/);
  const candidate = normalized
    ? `${normalized[1]}-${normalized[2].padStart(2, '0')}-${normalized[3].padStart(2, '0')}`
    : trimmed;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    return null;
  }

  const parsedDate = new Date(`${candidate}T00:00:00.000`);
  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  const [year, month, day] = candidate.split('-').map(Number);
  if (
    parsedDate.getFullYear() !== year
    || parsedDate.getMonth() + 1 !== month
    || parsedDate.getDate() !== day
  ) {
    return null;
  }

  return candidate;
};
