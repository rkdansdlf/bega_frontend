import { TEAM_ID_TO_CODE, TEAM_NAME_TO_ID } from '../constants/teams';
import { resolveTeamCode } from '../constants/teamIdentity';
import type { Game } from '../types/home';
import { getKstDateKey } from './kstDate';

const EXTRA_LEGACY_TEAM_ALIASES: Record<string, string> = {
  SL: 'SSG',
  BE: 'HH',
  MBC: 'LG',
  LOT: 'LT',
};

const INACTIVE_GAME_STATUSES = new Set(['CANCELLED', 'CANCEL', 'POSTPONED']);

const parseFiniteScore = (value?: number | string | null): number | null => {
  if (value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  if (!text) {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
};

const isInactiveGameStatus = (status?: string | null): boolean => {
  if (!status) {
    return false;
  }
  return INACTIVE_GAME_STATUSES.has(status.trim().toUpperCase());
};

export function resolveFavoriteTeamCode(favoriteTeam?: string | null): string | null {
  if (!favoriteTeam) {
    return null;
  }
  const trimmed = favoriteTeam.trim();
  if (!trimmed || trimmed === '없음') {
    return null;
  }
  const upper = trimmed.toUpperCase();
  const mapped =
    TEAM_NAME_TO_ID[trimmed]
    || TEAM_NAME_TO_ID[upper]
    || TEAM_ID_TO_CODE[trimmed.toLowerCase()]
    || EXTRA_LEGACY_TEAM_ALIASES[upper]
    || upper;
  return resolveTeamCode(mapped);
}

export function findFavoriteTeamGame(games: Game[], teamCode: string): Game | null {
  const normalizedTarget = resolveFavoriteTeamCode(teamCode);
  if (!normalizedTarget) {
    return null;
  }

  let inactiveFallback: Game | null = null;
  for (const game of games) {
    const home = resolveFavoriteTeamCode(game.homeTeam);
    const away = resolveFavoriteTeamCode(game.awayTeam);
    if (home !== normalizedTarget && away !== normalizedTarget) {
      continue;
    }
    if (!isInactiveGameStatus(game.gameStatus)) {
      return game;
    }
    if (!inactiveFallback) {
      inactiveFallback = game;
    }
  }

  return inactiveFallback;
}

export function formatFavoriteFocusScore(game: Game, isHome: boolean): string | null {
  const homeScore = parseFiniteScore(game.homeScore);
  const awayScore = parseFiniteScore(game.awayScore);
  if (homeScore === null || awayScore === null) {
    return null;
  }
  const favoriteScore = isHome ? homeScore : awayScore;
  const opponentScore = isHome ? awayScore : homeScore;
  return `${favoriteScore} : ${opponentScore}`;
}

export function formatFavoriteFocusMeta(
  time?: string | null,
  stadium?: string | null,
): string {
  return [time, stadium]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' · ');
}

export function buildFavoriteFocusBadgeText(params: {
  isSameDayMatch: boolean;
  isHome: boolean;
  selectedDateKey?: string | null;
  focusDate?: string | null;
  todayDateKey?: string;
}): string {
  const {
    isSameDayMatch,
    isHome,
    selectedDateKey,
    focusDate,
    todayDateKey = getKstDateKey(),
  } = params;
  const normalizedSelectedDate = (selectedDateKey ?? '').trim();
  const normalizedFocusDate = (focusDate ?? '').trim();

  if (isSameDayMatch) {
    const venueLabel = isHome ? '홈' : '원정';
    const displayDate = normalizedSelectedDate || normalizedFocusDate;
    if (!displayDate || displayDate === todayDateKey) {
      return `내 응원팀 오늘 경기 · ${venueLabel}`;
    }
    return `내 응원팀 경기 · ${displayDate} · ${venueLabel}`;
  }

  return normalizedFocusDate
    ? `다음 예정 경기 · ${normalizedFocusDate}`
    : '다음 예정 경기';
}
