import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  fetchHomeFavoriteTeamFocus,
  type HomeFavoriteTeamFocusResponse,
} from '../../api/homeFavoriteFocus';
import { TEAM_DATA, getTeamColorByAnyKey } from '../../constants/teams';
import type { Game } from '../../types/home';
import {
  buildFavoriteFocusBadgeText,
  findFavoriteTeamGame,
  formatFavoriteFocusMeta,
  formatFavoriteFocusScore,
  resolveFavoriteTeamCode,
} from '../../utils/homeFavoriteFocus';

const LazyTeamLogo = lazy(() => import('../common/TeamLogo'));

export interface HomeFavoriteTeamFocusCardProps {
  favoriteTeam?: string | null;
  favoriteTeamColor?: string | null;
  selectedDateKey?: string;
  games: Game[];
  shouldMountTeamLogos?: boolean;
  onSelectPrediction: (game: Game) => void;
  initialFocus?: HomeFavoriteTeamFocusResponse | null;
}

const ACTION_LINK_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-border dark:bg-card dark:text-white dark:hover:bg-input/50 dark:focus-visible:ring-offset-card';

const PRIMARY_ACTION_BUTTON_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-card';

export default function HomeFavoriteTeamFocusCard({
  favoriteTeam,
  favoriteTeamColor,
  selectedDateKey,
  games,
  shouldMountTeamLogos = true,
  onSelectPrediction,
  initialFocus,
}: HomeFavoriteTeamFocusCardProps) {
  const favoriteTeamCode = useMemo(
    () => resolveFavoriteTeamCode(favoriteTeam),
    [favoriteTeam],
  );

  const localGame = useMemo(
    () => (favoriteTeamCode ? findFavoriteTeamGame(games, favoriteTeamCode) : null),
    [favoriteTeamCode, games],
  );

  const hasInitialFocus = initialFocus !== undefined;
  const [fallbackFocus, setFallbackFocus] = useState<HomeFavoriteTeamFocusResponse | null>(
    hasInitialFocus ? initialFocus : null,
  );

  useEffect(() => {
    if (hasInitialFocus) {
      setFallbackFocus(initialFocus);
      return;
    }

    if (!favoriteTeamCode || localGame) {
      setFallbackFocus(null);
      return;
    }

    setFallbackFocus(null);
    const controller = new AbortController();
    void fetchHomeFavoriteTeamFocus(selectedDateKey || undefined, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setFallbackFocus(res);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFallbackFocus(null);
        }
      });

    return () => controller.abort();
  }, [favoriteTeamCode, hasInitialFocus, initialFocus, localGame, selectedDateKey]);

  if (!favoriteTeamCode) {
    return null;
  }

  const effectiveFallback = hasInitialFocus ? initialFocus : fallbackFocus;
  const activeGame = localGame ?? effectiveFallback?.game ?? null;
  const teamLabel =
    TEAM_DATA[favoriteTeamCode]?.fullName
    || TEAM_DATA[favoriteTeamCode]?.name
    || favoriteTeamCode;
  const teamColor =
    favoriteTeamColor
    || effectiveFallback?.teamColor
    || getTeamColorByAnyKey(favoriteTeamCode);

  if (!activeGame) {
    if (!effectiveFallback || effectiveFallback.focusType === 'NO_FAVORITE_TEAM') {
      return null;
    }

    return (
      <section
        aria-label="내 응원팀 경기 포커스"
        data-testid="home-favorite-team-focus-card"
        className="mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-border dark:bg-secondary/25"
      >
        <div className="h-1 w-full" style={{ backgroundColor: teamColor }} aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {shouldMountTeamLogos && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center">
                <Suspense fallback={null}>
                  <LazyTeamLogo team={favoriteTeamCode} size="sm" />
                </Suspense>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-primary dark:text-emerald-300">
                내 응원팀 포커스
              </p>
              <p className="break-words break-keep text-sm font-semibold text-slate-800 dark:text-white">
                {effectiveFallback.headline}
              </p>
            </div>
          </div>
          <Link
            to="/cheer"
            data-testid="home-favorite-focus-cheer"
            className={ACTION_LINK_CLASS}
          >
            응원광장 가기
          </Link>
        </div>
      </section>
    );
  }

  const isHome = resolveFavoriteTeamCode(activeGame.homeTeam) === favoriteTeamCode;
  const opponentLabel = isHome
    ? (activeGame.awayTeamFull || activeGame.awayTeam)
    : (activeGame.homeTeamFull || activeGame.homeTeam);
  const scoreText = formatFavoriteFocusScore(activeGame, isHome);
  const metaText = formatFavoriteFocusMeta(activeGame.time, activeGame.stadium);
  const isSameDayMatch = Boolean(localGame) || effectiveFallback?.focusType === 'TODAY_GAME';
  const badgeText = buildFavoriteFocusBadgeText({
    isSameDayMatch,
    isHome,
    selectedDateKey,
    focusDate: effectiveFallback?.focusDate ?? activeGame.sourceDate ?? activeGame.gameDate ?? null,
  });

  return (
    <section
      aria-label="내 응원팀 경기 포커스"
      data-testid="home-favorite-team-focus-card"
      className="mb-3 overflow-hidden rounded-2xl border border-primary/25 bg-emerald-50/60 shadow-sm dark:border-primary/35 dark:bg-card"
    >
      <div className="h-1 w-full" style={{ backgroundColor: teamColor }} aria-hidden="true" />
      <div className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {shouldMountTeamLogos && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm dark:bg-secondary/60">
              <Suspense fallback={null}>
                <LazyTeamLogo team={favoriteTeamCode} size="sm" />
              </Suspense>
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-11 font-bold text-primary dark:bg-primary/25 dark:text-emerald-300">
                {badgeText}
              </span>
              {activeGame.gameStatusKr && (
                <span className="text-11 font-semibold text-slate-600 dark:text-white/75">
                  {activeGame.gameStatusKr}
                </span>
              )}
            </div>
            <p className="mt-1 break-words break-keep text-sm font-extrabold text-slate-900 dark:text-white">
              {teamLabel} vs {opponentLabel}
              {scoreText && (
                <span className="ml-2 whitespace-nowrap tabular-nums text-primary dark:text-emerald-300">
                  {scoreText}
                </span>
              )}
            </p>
            {metaText && (
              <p className="break-words break-keep text-xs text-slate-600 dark:text-white/75">
                {metaText}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectPrediction(activeGame)}
            data-testid="home-favorite-focus-predict"
            className={PRIMARY_ACTION_BUTTON_CLASS}
          >
            승부 예측
          </button>
          <Link
            to="/cheer"
            data-testid="home-favorite-focus-cheer"
            className={ACTION_LINK_CLASS}
          >
            응원 배틀
          </Link>
          <Link
            to="/mate"
            data-testid="home-favorite-focus-mate"
            className={ACTION_LINK_CLASS}
          >
            메이트 찾기
          </Link>
        </div>
      </div>
    </section>
  );
}
