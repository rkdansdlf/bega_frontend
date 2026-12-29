export type MateCheckInPhase = 'upcoming' | 'urgent' | 'started';

export interface MateCheckInWindow {
  phase: MateCheckInPhase;
  minutesUntilStart: number;
}

const URGENT_MINUTES = 60;

/** 경기 당일(KST)에만 값을 돌려준다. 날짜·시간은 KST 기준 문자열이다. */
export const getMateCheckInWindow = (
  gameDate: string,
  gameTime: string,
  now: Date,
): MateCheckInWindow | null => {
  const kstToday = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (gameDate !== kstToday) {
    return null;
  }

  const startMs = new Date(`${gameDate}T${gameTime.slice(0, 5)}:00+09:00`).getTime();
  if (Number.isNaN(startMs)) {
    return null;
  }

  const minutesUntilStart = Math.ceil((startMs - now.getTime()) / 60_000);
  if (minutesUntilStart <= 0) {
    return { phase: 'started', minutesUntilStart: 0 };
  }
  return {
    phase: minutesUntilStart <= URGENT_MINUTES ? 'urgent' : 'upcoming',
    minutesUntilStart,
  };
};
