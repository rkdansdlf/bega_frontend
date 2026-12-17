import type { Game, GameDetail } from '../types/prediction';
import { hasRenderableInningScoreData } from './inningScoreParser';
import { getKstDateKey, parseKstDateTime } from './kstDate';

export type GameStatusCode = 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'POSTPONED' | 'CANCELLED' | 'DRAW' | 'UNKNOWN';

export interface GameStatusResult {
  isPastGame: boolean;
  isFutureGame: boolean;
  isToday: boolean;
  isLive: boolean;
  isClosed: boolean;
  isScheduled: boolean;
  hasStarted: boolean;
  statusCode: GameStatusCode;
  statusLabel: string;
  isVoteOpen: boolean;
  canShowDetails: boolean;
}

const NEUTRAL_GAME_STATUSES = new Set(['', 'UNKNOWN', 'TBD', 'PENDING', 'READY', 'NOT_STARTED', 'NONE']);
const SCHEDULED_GAME_STATUSES = new Set([...NEUTRAL_GAME_STATUSES, 'SCHEDULED']);
// Statuses the backend GameStatusResolver passes through unchanged. None of them is a final
// result, so a (partial) score or a past start time must not promote them to 경기 종료/진행중.
const UNSETTLED_GAME_STATUS_LABELS: Record<string, string> = {
  UNRESOLVED_MISSING: '결과 확인 중',
  SUSPENDED: '경기 중단',
  DELAYED: '경기 지연',
};
const resolveGameStatusCode = (normalizedStatus: string): GameStatusCode => {
  if (normalizedStatus === 'POSTPONED') return 'POSTPONED';
  if (normalizedStatus === 'CANCELLED') return 'CANCELLED';
  if (normalizedStatus === 'DRAW') return 'DRAW';
  if (normalizedStatus === 'FINAL' || normalizedStatus === 'COMPLETED') return 'COMPLETED';
  if (['LIVE', 'IN_PROGRESS', 'PLAYING'].includes(normalizedStatus)) return 'LIVE';
  if (normalizedStatus === 'SCHEDULED') return 'SCHEDULED';
  return 'UNKNOWN';
};

export const hasGameDetailProgressData = (detail?: GameDetail | null): boolean => {
  if (!detail) {
    return false;
  }

  if (detail.homeScore != null && detail.awayScore != null) {
    return true;
  }

  return hasRenderableInningScoreData(detail);
};

export const calculateVotePercentages = (homeVotes: number, awayVotes: number) => {
  const totalVotes = homeVotes + awayVotes;
  const homePercentage = totalVotes > 0 ? Math.round((homeVotes / totalVotes) * 100) : 0;
  const awayPercentage = totalVotes > 0 ? Math.round((awayVotes / totalVotes) * 100) : 0;

  return { homePercentage, awayPercentage, totalVotes };
};

export const getGameStatus = (
  game: Game | null,
  currentDate: Date,
  options?: {
    gameStatus?: string | null;
    status?: string | null;
    gameDate?: string | null;
    startTime?: string | null;
    homeScore?: number | null;
    awayScore?: number | null;
    hasProgressData?: boolean;
  }
): GameStatusResult => {
  if (!game) {
    return {
      isPastGame: false,
      isFutureGame: false,
      isToday: false,
      isLive: false,
      isClosed: false,
      isScheduled: false,
      hasStarted: false,
      statusCode: 'UNKNOWN',
      statusLabel: '경기 예정',
      isVoteOpen: false,
      canShowDetails: false,
    };
  }

  const todayKey = getKstDateKey(currentDate);
  const normalizedStatus = (options?.gameStatus || options?.status || '').trim().toUpperCase();
  const rawStatusCode = resolveGameStatusCode(normalizedStatus);
  const unsettledStatusLabel = UNSETTLED_GAME_STATUS_LABELS[normalizedStatus] ?? null;

  const matchDate = options?.gameDate || game.gameDate || null;
  const matchDateKey = matchDate?.slice(0, 10) ?? null;
  const normalizedStartTime = options?.startTime ? options.startTime.slice(0, 5) : null;
  const startDateTime = matchDateKey && normalizedStartTime
    ? parseKstDateTime(matchDateKey, normalizedStartTime)
    : null;
  const hasValidStartTime = startDateTime != null && !Number.isNaN(startDateTime.getTime());
  const resolvedHomeScore = options?.homeScore ?? game.homeScore;
  const resolvedAwayScore = options?.awayScore ?? game.awayScore;
  const hasKnownScore = (resolvedHomeScore !== null && resolvedHomeScore !== undefined)
    && (resolvedAwayScore !== null && resolvedAwayScore !== undefined);
  const hasProgressData = options?.hasProgressData === true || hasKnownScore;
  const isDatePast = matchDateKey ? matchDateKey < todayKey : false;
  const isDateFuture = matchDateKey ? matchDateKey > todayKey : false;
  const isToday = matchDateKey ? matchDateKey === todayKey : false;

  let hasStarted = false;
  if (hasValidStartTime && startDateTime) {
    hasStarted = currentDate >= startDateTime;
  } else if (matchDate) {
    hasStarted = isDatePast;
  }

  const hasNeutralStatus = !normalizedStatus || NEUTRAL_GAME_STATUSES.has(normalizedStatus);
  const shouldOverrideToScheduled = isDateFuture && !hasStarted && hasNeutralStatus;
  const inferStatusFromProgressData = (): GameStatusCode => {
    if (!hasProgressData) {
      return 'UNKNOWN';
    }

    if (isDatePast) {
      return hasKnownScore && resolvedHomeScore === resolvedAwayScore ? 'DRAW' : 'COMPLETED';
    }

    if (hasStarted || isToday) {
      return 'LIVE';
    }

    return 'UNKNOWN';
  };
  const statusCode: GameStatusCode = (() => {
    if (rawStatusCode === 'POSTPONED' || rawStatusCode === 'CANCELLED') {
      return rawStatusCode;
    }
    if (rawStatusCode === 'DRAW') {
      return 'DRAW';
    }
    if (unsettledStatusLabel) {
      return 'UNKNOWN';
    }
    if (SCHEDULED_GAME_STATUSES.has(normalizedStatus)) {
      const inferredFromProgressData = inferStatusFromProgressData();
      if (inferredFromProgressData !== 'UNKNOWN') {
        return inferredFromProgressData;
      }
      if (isToday && hasStarted) {
        return 'LIVE';
      }
    }
    if (shouldOverrideToScheduled) {
      return 'SCHEDULED';
    }
    if (rawStatusCode !== 'UNKNOWN') {
      return rawStatusCode;
    }
    if (hasKnownScore) {
      return hasStarted ? 'COMPLETED' : 'SCHEDULED';
    }
    if (normalizedStatus && !hasNeutralStatus) {
      return 'UNKNOWN';
    }
    return hasStarted ? 'LIVE' : 'SCHEDULED';
  })();

  const isClosed = ['COMPLETED', 'POSTPONED', 'CANCELLED', 'DRAW'].includes(statusCode);
  const isLive = statusCode === 'LIVE';
  const isScheduled = statusCode === 'SCHEDULED';
  let isPastGame = false;
  let isFutureGame = false;

  if (normalizedStatus) {
    if (isClosed) {
      isPastGame = true;
    } else if (isLive) {
      isPastGame = false;
      isFutureGame = false;
    } else if (isScheduled) {
      isPastGame = false;
      isFutureGame = isDateFuture;
    } else {
      isPastGame = isDatePast;
      isFutureGame = isDateFuture;
    }
  } else {
    isPastGame = isDatePast || (hasStarted && !isDateFuture);
    isFutureGame = isDateFuture;
  }

  return {
    isPastGame,
    isFutureGame,
    isToday,
    isLive,
    isClosed,
    isScheduled,
    hasStarted,
    statusCode,
    statusLabel: unsettledStatusLabel ?? (statusCode === 'LIVE'
      ? '경기 진행중'
      : statusCode === 'POSTPONED'
        ? '경기 연기'
        : statusCode === 'CANCELLED'
          ? '경기 취소'
          : statusCode === 'COMPLETED' || statusCode === 'DRAW'
            ? '경기 종료'
            : statusCode === 'UNKNOWN' && hasStarted
              ? '경기 진행중'
              : '경기 예정'),
    isVoteOpen: statusCode === 'SCHEDULED' && !hasStarted,
    canShowDetails: statusCode === 'LIVE' || statusCode === 'COMPLETED' || statusCode === 'DRAW' || hasKnownScore,
  };
};
