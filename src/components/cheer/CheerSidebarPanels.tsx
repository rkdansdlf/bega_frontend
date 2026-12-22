import { lazy, Suspense, useMemo } from 'react';

import { useGamesData } from '../../api/home';
import type { Game as HomeGame } from '../../types/home';
import { formatStadiumDisplayName } from '../../utils/stadiumDisplay';
import TeamLogo from '../common/TeamLogo';
import CheerHot, { type CheerHotVisualQaStateOverride } from './CheerHot';
import CheerThemeControl from './CheerThemeControl';
import type { CheerCommunityPulseVisualQaStateOverride } from './CheerCommunityPulse';
import { StatusBadge } from '../ui/status-badge';

const LazyCheerCommunityPulse = lazy(() => import('./CheerCommunityPulse'));

export type CheerSidebarPanelsVisualQaStateOverride = {
    games?: HomeGame[];
    gamesState?: 'loading' | 'error' | 'ready';
    onRetryGames?: () => void;
    hot?: CheerHotVisualQaStateOverride;
    communityPulse?: CheerCommunityPulseVisualQaStateOverride;
};

export interface CheerSidebarPanelsProps {
    teamLogoId?: string;
    teamLabel: string;
    teamName: string;
    teamId: string;
    isTeamMetadataLoading: boolean;
    isTeamMetadataError: boolean;
    onRefetchTeamMetadata: () => void;
    teamDescription: string;
    favoriteTeamId: string | null;
    favoriteTeamLabel: string | null;
    favoriteTeamFull: string | null;
    onGoPrediction: () => void;
    teamAccent: string;
    visualQaStateOverride?: CheerSidebarPanelsVisualQaStateOverride;
}

export default function CheerSidebarPanels({
    teamLogoId,
    teamLabel,
    teamName,
    teamId,
    isTeamMetadataLoading,
    isTeamMetadataError,
    onRefetchTeamMetadata,
    teamDescription,
    favoriteTeamId,
    favoriteTeamLabel,
    favoriteTeamFull,
    onGoPrediction,
    teamAccent,
    visualQaStateOverride: requestedVisualQaStateOverride,
}: CheerSidebarPanelsProps) {
    const visualQaStateOverride = import.meta.env?.PROD === true
        ? undefined
        : requestedVisualQaStateOverride;
    const today = useMemo(() => new Date(), []);
    const {
        data: queriedTodaysGames = [],
        isLoading: isGamesLoading,
        isError: isGamesError,
        refetch: refetchGames,
    } = useGamesData(today, { enabled: visualQaStateOverride === undefined });
    const todaysGames = visualQaStateOverride?.games ?? queriedTodaysGames;
    const gamesState = visualQaStateOverride?.gamesState
        ?? (isGamesLoading ? 'loading' : isGamesError ? 'error' : 'ready');
    const featuredGame = useMemo(() => {
        if (!todaysGames.length) return null;
        const normalized = (value?: string) => value?.toLowerCase().trim();
        const favoriteCandidates = [favoriteTeamId, favoriteTeamLabel, favoriteTeamFull]
            .filter(Boolean)
            .map((value) => normalized(String(value)));
        const matchesFavorite = (game: HomeGame) => {
            if (!favoriteCandidates.length) return false;
            const gameCandidates = [
                normalized(game.homeTeam),
                normalized(game.awayTeam),
                normalized(game.homeTeamFull),
                normalized(game.awayTeamFull),
            ].filter(Boolean) as string[];
            return favoriteCandidates.some((favorite) =>
                gameCandidates.some((candidate) => candidate.includes(favorite!))
            );
        };
        const liveGames = todaysGames.filter((game) => game.gameStatus === 'PLAYING');
        const favoriteGames = favoriteCandidates.length ? todaysGames.filter(matchesFavorite) : [];

        if (favoriteGames.length) {
            return favoriteGames.find((game) => game.gameStatus === 'PLAYING') ?? favoriteGames[0];
        }
        return liveGames[0] ?? todaysGames[0];
    }, [favoriteTeamFull, favoriteTeamId, favoriteTeamLabel, todaysGames]);

    return (
        <div data-testid="cheer-sidebar-panels" className="flex w-full flex-col gap-4">
            <CheerThemeControl accentColor={teamAccent} compact />

            <div data-testid="cheer-sidebar-team" className="min-h-[140px] rounded-2xl border border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] p-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cheer-chip-bg)]">
                        <TeamLogo teamId={teamLogoId} team={teamLabel} size={48} />
                    </div>
                    <div>
                        <p className="text-body font-bold text-[#0F172A] dark:text-white">팀 정보 요약</p>
                        <p className="text-body font-bold text-[#64748B] dark:text-white">{teamName}</p>
                    </div>
                </div>
                {teamId === 'all' ? (
                <p className="mt-3 text-body leading-relaxed text-[#64748B] dark:text-white font-bold">
                    팀을 선택하면 팀 정보를 볼 수 있습니다.
                </p>
                ) : isTeamMetadataLoading ? (
                    <div className="mt-3 space-y-2">
                        <div className="h-4 w-full rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-4 w-4/5 rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-4 w-3/5 rounded bg-[var(--cheer-chip-bg)]" />
                    </div>
                ) : isTeamMetadataError ? (
                        <div className="mt-3 rounded-xl bg-red-50 px-3 py-3 text-body font-semibold text-slate-600 dark:bg-secondary/70 dark:text-white">
                        <p>팀 요약 정보를 불러오지 못했습니다.</p>
                        <p className="mt-1 text-body text-slate-600 dark:text-white font-bold">
                            네트워크 상태를 확인하고 다시 시도해 주세요
                        </p>
                        <button
                            type="button"
                            data-testid="cheer-sidebar-team-retry"
                            onClick={onRefetchTeamMetadata}
                                className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-red-200 px-3 py-2 text-body font-bold text-red-700 hover:bg-red-100 dark:border-border dark:text-red-300 dark:hover:bg-input/50"
                        >
                            다시 시도
                        </button>
                    </div>
                ) : (
                    <p className="mt-3 text-body leading-relaxed text-[#64748B] dark:text-white font-bold">{teamDescription}</p>
                )}
            </div>

            <div data-testid="cheer-sidebar-games" className="min-h-[188px] rounded-2xl border border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] p-4">
                    <p className="text-body font-bold text-[#0F172A] dark:text-white">오늘 경기</p>
                {gamesState === 'loading' ? (
                    <div className="mt-3 space-y-3">
                        <div className="h-4 w-32 rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-12 rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-9 w-full rounded-full bg-[var(--cheer-chip-bg)]" />
                    </div>
                ) : gamesState === 'error' ? (
                        <div className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-body font-semibold text-[#64748B] dark:bg-secondary/70 dark:text-white">
                        경기 정보를 불러오지 못했습니다.
                        <button
                            type="button"
                            data-testid="cheer-sidebar-games-retry"
                            onClick={() => {
                                if (visualQaStateOverride?.onRetryGames) {
                                    visualQaStateOverride.onRetryGames();
                                    return;
                                }
                                void refetchGames();
                            }}
                            className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-slate-200 py-2 text-body font-bold text-slate-600 hover:bg-slate-50 dark:border-border dark:text-white dark:hover:bg-input/50"
                        >
                            다시 시도
                        </button>
                    </div>
                ) : featuredGame ? (
                    <div className="mt-3 space-y-3">
                        <div className="flex items-center justify-between text-body font-bold text-slate-500 dark:text-white">
                            <span>{formatStadiumDisplayName(featuredGame.stadium)}</span>
                            <span>{featuredGame.time}</span>
                        </div>
                        <div className="rounded-xl border border-slate-100 px-3 py-3 dark:border-border">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <TeamLogo team={featuredGame.awayTeam} size={28} />
                                    <span className="text-body font-bold text-[#0F172A] dark:text-white">
                                        {featuredGame.awayTeam}
                                    </span>
                                </div>
                                    <span className="text-body font-bold text-slate-400">vs</span>
                                <div className="flex items-center gap-2">
                                    <TeamLogo team={featuredGame.homeTeam} size={28} />
                                    <span className="text-body font-bold text-[#0F172A] dark:text-white">
                                        {featuredGame.homeTeam}
                                    </span>
                                </div>
                            </div>
                            {(featuredGame.gameStatus === 'PLAYING' || featuredGame.gameStatus === 'COMPLETED') &&
                                featuredGame.homeScore !== undefined &&
                                featuredGame.awayScore !== undefined && (
                                    <div className="mt-3 flex items-center justify-center gap-6 text-lg font-bold text-[#0F172A] dark:text-white">
                                        <span>{featuredGame.awayScore}</span>
                                        <span className="text-base text-slate-400">:</span>
                                        <span>{featuredGame.homeScore}</span>
                                    </div>
                                )}
                            <div className="mt-3 flex items-center justify-center">
                                {featuredGame.gameStatus === 'PLAYING' ? (
                                    <StatusBadge tone="danger" live liveMode="always" label="LIVE" size="sm" />
                                ) : (
                                    <span className="rounded-full bg-slate-100 px-3 py-1 text-body font-bold text-slate-600 dark:bg-secondary dark:text-white">
                                        {featuredGame.gameStatusKr || '예정'}
                                    </span>
                                )}
                            </div>
                        </div>
                        <button
                            type="button"
                            data-testid="cheer-sidebar-detail"
                                className="flex min-h-11 w-full items-center justify-center rounded-full border border-slate-200 py-2 text-body font-bold text-[#0F172A] hover:bg-slate-50 dark:border-border dark:text-white dark:hover:bg-input/50"
                            onClick={onGoPrediction}
                        >
                            경기 상세 보기
                        </button>
                    </div>
                ) : (
                    <div className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-body font-semibold text-[#64748B] dark:bg-secondary/70 dark:text-white">
                        오늘 예정된 경기가 없습니다.
                    </div>
                )}
            </div>

            <CheerHot visualQaStateOverride={visualQaStateOverride?.hot} />
            <Suspense
                fallback={(
                    <div className="space-y-4">
                        {[1, 2].map((item) => (
                            <div key={item} className="h-32 animate-pulse rounded-2xl border border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] p-4">
                                <div className="h-4 w-28 rounded bg-[var(--cheer-chip-bg)]" />
                                <div className="mt-4 h-16 rounded-xl bg-[var(--cheer-chip-bg)]" />
                            </div>
                        ))}
                    </div>
                )}
            >
                <LazyCheerCommunityPulse visualQaStateOverride={visualQaStateOverride?.communityPulse} />
            </Suspense>
        </div>
    );
}
