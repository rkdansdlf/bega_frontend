import { getKstDateKey } from './kstDate';

// Regular-season opening days that the operator has confirmed. Add a season only once its
// schedule is published; an unknown opening day is shown as 미정, never estimated.
export const KBO_VERIFIED_OPENING_DAYS: Readonly<Record<number, string>> = {
  2026: '2026-03-28',
};

// The stove league opens after the Korean Series, so November starts the next offseason.
const STOVE_LEAGUE_START_MONTH = 11;
const ONE_DAY_MS = 86_400_000;

export interface OffseasonSeasonContext {
  /** Season whose standings, awards and postseason the offseason page reports. */
  completedSeasonYear: number;
  /** Season the stove league is preparing for. */
  upcomingSeasonYear: number;
  /** e.g. "2026-27 스토브리그". */
  stoveLeagueLabel: string;
  /** Movements dated before this KST date key belong to an earlier offseason. */
  stoveLeagueStartDate: string;
  /** KST date key of the upcoming season's opening day, or null while it is unconfirmed. */
  openingDate: string | null;
  /** Whole KST days until the opening day, or null while it is unconfirmed. */
  daysUntilOpening: number | null;
}

const dateKeyToUtcMs = (dateKey: string): number => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

export const resolveOffseasonSeasonContext = (
  now: Date,
  verifiedOpeningDays: Readonly<Record<number, string>> = KBO_VERIFIED_OPENING_DAYS,
): OffseasonSeasonContext => {
  // An invalid clock (e.g. a malformed QA override) falls back to the real current time.
  const todayKey = getKstDateKey(now) || getKstDateKey(new Date());
  const [kstYear, kstMonth] = todayKey.split('-').map(Number);
  const completedSeasonYear = kstMonth >= STOVE_LEAGUE_START_MONTH ? kstYear : kstYear - 1;
  const upcomingSeasonYear = completedSeasonYear + 1;
  const openingDate = verifiedOpeningDays[upcomingSeasonYear] ?? null;
  const daysUntilOpening = openingDate
    ? Math.round((dateKeyToUtcMs(openingDate) - dateKeyToUtcMs(todayKey)) / ONE_DAY_MS)
    : null;

  return {
    completedSeasonYear,
    upcomingSeasonYear,
    stoveLeagueLabel: `${completedSeasonYear}-${String(upcomingSeasonYear).slice(-2)} 스토브리그`,
    stoveLeagueStartDate: `${completedSeasonYear}-${String(STOVE_LEAGUE_START_MONTH).padStart(2, '0')}-01`,
    openingDate,
    daysUntilOpening,
  };
};

export const formatOpeningDateLabel = (openingDate: string): string => {
  const [year, month, day] = openingDate.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
};
