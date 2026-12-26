import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { publicGet } from '../../api/publicClient';
import {
    CalendarDaysIcon,
    ChevronLeftIcon,
    FilterIcon,
    RefreshIcon,
    SearchIcon,
    TrendingUpIcon,
    XIcon,
} from '../icons/OffseasonIcons';
import { useIsMobile } from '../../hooks/use-mobile';
import { getTeamKoreanName } from '../../utils/teamNames';
import { useAuthProfileSnapshot } from '../../store/authStore';
import OffseasonFavoriteTeamHighlightCard from './OffseasonFavoriteTeamHighlightCard';
import {
    OffseasonMovement,
    SectionFilter,
    SECTION_FILTER_OPTIONS,
    SortOrder,
    SORT_OPTIONS,
    TEAM_FILTER_ALL,
} from './offseasonListTypes';
import { OffseasonPill } from './offseasonUi';
import { normalizeOffseasonErrorMessage } from './offseasonError';
import { formatDateLabel, matchesSectionFilter, toDateValue } from './offseasonListUtils';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';

const OffseasonListContentRuntime = lazy(() =>
    import('./OffseasonListContentRuntime').then((module) => ({ default: module.OffseasonListContentRuntime })),
);

export type OffSeasonListVisualQaStateOverride = {
    bigOnly?: boolean;
    error?: unknown;
    isFetching?: boolean;
    isMobile?: boolean;
    movements?: OffseasonMovement[];
    phase: 'error' | 'loading' | 'resolved';
    searchTerm?: string;
    selectedSection?: SectionFilter;
    selectedTeam?: string;
    sortOrder?: SortOrder;
};

interface OffSeasonListProps {
    visualQaStateOverride?: OffSeasonListVisualQaStateOverride;
}

const fetchMovements = async (): Promise<OffseasonMovement[]> => {
    try {
        return await publicGet<OffseasonMovement[]>('/kbo/offseason/movements');
    } catch (error) {
        throw new Error(normalizeOffseasonErrorMessage(error));
    }
};

function OffseasonListContentFallback() {
    return (
        <div className="space-y-4">
            <div className="rounded-3xl border border-zinc-200 bg-white/80 p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
                <div className="space-y-3 animate-pulse">
                    <div className="h-4 w-32 max-w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-8 w-64 max-w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <div className="grid gap-3 xl:grid-cols-3">
                        {Array.from({ length: 3 }, (_, index) => (
                            <div key={`insight-${index}`} className="h-44 rounded-3xl bg-zinc-100 dark:bg-zinc-950/70" />
                        ))}
                    </div>
                </div>
            </div>
            <div className="animate-pulse rounded-28 border border-zinc-200 bg-zinc-50/80 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950/70">
                <div className="h-4 w-40 max-w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
                <div className="mt-3 h-3 w-28 max-w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
            </div>
            {Array.from({ length: 3 }, (_, index) => (
                <div
                    key={index}
                    className="animate-pulse rounded-26 border border-zinc-200 bg-white px-5 py-6 dark:border-zinc-800 dark:bg-zinc-950/90"
                >
                    <div className="h-5 w-48 max-w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <div className="mt-3 h-3 w-full rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <div className="mt-2 h-3 w-3/4 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                </div>
            ))}
        </div>
    );
}

export default function OffSeasonList(props: OffSeasonListProps = {}) {
    const navigate = useNavigate();
    const visualQaStateOverride = import.meta.env?.PROD === true
        ? undefined
        : props.visualQaStateOverride;
    const queriedIsMobile = useIsMobile();
    const isMobile = visualQaStateOverride?.isMobile ?? queriedIsMobile;
    const [searchTerm, setSearchTerm] = useState(visualQaStateOverride?.searchTerm ?? '');
    const [sortOrder, setSortOrder] = useState<SortOrder>(visualQaStateOverride?.sortOrder ?? 'latest');
    const [selectedTeam, setSelectedTeam] = useState(visualQaStateOverride?.selectedTeam ?? TEAM_FILTER_ALL);
    const { userFavoriteTeam } = useAuthProfileSnapshot();
    const favoriteTeamKoreanName = userFavoriteTeam ? getTeamKoreanName(userFavoriteTeam) : '';
    const isFavoriteTeamFilterActive = Boolean(favoriteTeamKoreanName) && selectedTeam === favoriteTeamKoreanName;
    const [selectedSection, setSelectedSection] = useState<SectionFilter>(visualQaStateOverride?.selectedSection ?? 'ALL');
    const [bigOnly, setBigOnly] = useState(visualQaStateOverride?.bigOnly ?? false);
    const deferredSearchTerm = useDeferredValue(searchTerm);
    const normalizedSearchTerm = deferredSearchTerm.trim().toLowerCase();
    const {
        data: queriedMovements = [],
        isLoading: isQueryLoading,
        isError: isQueryError,
        error: queryError,
        isFetching: isQueryFetching,
        refetch,
    } = useQuery({
        queryKey: ['offseason-movements'],
        queryFn: fetchMovements,
        enabled: visualQaStateOverride === undefined,
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        retry: 1,
    });
    const movements = visualQaStateOverride?.phase === 'resolved'
        ? visualQaStateOverride.movements ?? []
        : queriedMovements;
    const isLoading = visualQaStateOverride?.phase === 'loading'
        || (visualQaStateOverride === undefined && isQueryLoading);
    const isError = visualQaStateOverride?.phase === 'error'
        || (visualQaStateOverride === undefined && isQueryError);
    const error = visualQaStateOverride?.phase === 'error'
        ? visualQaStateOverride.error ?? new Error('오프시즌 Visual QA 오류')
        : queryError;
    const isFetching = visualQaStateOverride?.isFetching
        ?? (visualQaStateOverride === undefined && isQueryFetching);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const teamOptions = useMemo(() => {
        return Array.from(
            new Set(
                movements
                    .map((item) => getTeamKoreanName(item.team))
                    .filter(Boolean),
            ),
        ).sort((a, b) => a.localeCompare(b, 'ko'));
    }, [movements]);

    const filteredList = useMemo(() => {
        const filtered = movements.filter((item) => {
            const teamName = getTeamKoreanName(item.team);
            const matchesSearch = !normalizedSearchTerm || [
                item.player,
                item.team,
                teamName,
                item.section,
                item.summary,
                item.remarks,
                item.contractTerm,
                item.contractValue,
                item.optionDetails,
                item.counterpartyTeam,
                item.counterpartyDetails,
                item.sourceLabel,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(normalizedSearchTerm);

            const matchesTeam = selectedTeam === TEAM_FILTER_ALL || teamName === selectedTeam;
            const matchesSection = matchesSectionFilter(item.section, selectedSection);
            const matchesBigOnly = !bigOnly || item.isBigEvent;

            return matchesSearch && matchesTeam && matchesSection && matchesBigOnly;
        });

        return filtered.sort((a, b) => {
            const amountDiff = (b.estimatedAmount ?? 0) - (a.estimatedAmount ?? 0);
            const dateDiff = toDateValue(b.date) - toDateValue(a.date);

            if (sortOrder === 'amount') {
                return amountDiff || dateDiff;
            }

            if (sortOrder === 'headline') {
                if (a.isBigEvent !== b.isBigEvent) {
                    return a.isBigEvent ? -1 : 1;
                }

                return amountDiff || dateDiff;
            }

            return dateDiff || amountDiff;
        });
    }, [movements, normalizedSearchTerm, selectedTeam, selectedSection, bigOnly, sortOrder]);

    const stats = useMemo(() => {
        return {
            total: movements.length,
            visible: filteredList.length,
            fa: movements.filter((item) => matchesSectionFilter(item.section, 'FA')).length,
            big: movements.filter((item) => item.isBigEvent).length,
        };
    }, [movements, filteredList.length]);

    const latestUpdate = useMemo(() => {
        if (!movements.length) {
            return '업데이트 예정';
        }

        const latestMovement = movements.reduce((latest, item) => {
            if (!latest || toDateValue(item.date) > toDateValue(latest.date)) {
                return item;
            }

            return latest;
        }, movements[0]);

        return formatDateLabel(latestMovement.date);
    }, [movements]);

    const activeFilters = useMemo(() => {
        const filters: string[] = [];

        if (searchTerm.trim()) {
            filters.push(`검색: ${searchTerm.trim()}`);
        }
        if (selectedTeam !== TEAM_FILTER_ALL) {
            filters.push(`팀: ${selectedTeam}`);
        }
        if (selectedSection !== 'ALL') {
            const label = SECTION_FILTER_OPTIONS.find((option) => option.value === selectedSection)?.label;
            if (label) {
                filters.push(`구분: ${label}`);
            }
        }
        if (bigOnly) {
            filters.push('주요 소식만');
        }
        if (sortOrder !== 'latest') {
            const label = SORT_OPTIONS.find((option) => option.value === sortOrder)?.label;
            if (label) {
                filters.push(`정렬: ${label}`);
            }
        }

        return filters;
    }, [searchTerm, selectedTeam, selectedSection, bigOnly, sortOrder]);

    const hasActiveFilters = activeFilters.length > 0;

    const resetFilters = () => {
        setSearchTerm('');
        setSortOrder('latest');
        setSelectedTeam(TEAM_FILTER_ALL);
        setSelectedSection('ALL');
        setBigOnly(false);
    };

    return (
        <div
            className="min-h-screen break-keep bg-[#f4f7f5] pb-24 transition-colors dark:bg-[#000000]"
            data-testid="offseason-list-runtime"
        >
            <div className="mx-auto flex max-w-7xl flex-col gap-6 px-[16px] py-6 sm:px-6 md:gap-8 md:py-10">
                    <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => navigate('/offseason')}
                      className="group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-2xl text-zinc-500 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-white dark:hover:text-primary"
                      data-testid="offseason-list-back"
                    >
                        <div className="rounded-2xl border border-zinc-200 bg-white p-2.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                            <ChevronLeftIcon className="h-5 w-5" />
                        </div>
                        <span className="font-bold tracking-tight">스토브리그 홈으로</span>
                    </button>
                </div>

                <section className="relative overflow-hidden break-keep rounded-32 border border-emerald-200/70 bg-[#173b34] shadow-sm dark:border-emerald-950/40 dark:bg-[#173b34]">
                    <div className="absolute inset-0 bg-[url('/grid-pattern.svg')] opacity-[0.08]" />
                    <div className="relative grid gap-6 px-[16px] py-6 sm:px-6 md:px-8 md:py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
                        <div className="space-y-4">
                            <div className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-md border border-white/15 bg-white/[0.08] px-2.5 py-1">
                                <span className="min-w-0 break-words text-caption font-black text-yellow-200 [overflow-wrap:anywhere]">FA·트레이드 기록</span>
                            </div>
                            <div className="space-y-3">
                                <h1 className="text-[length:min(1.875rem,12vw)] font-black leading-none tracking-tight text-white md:text-4xl">
                                    KBO 스토브리그
                                    <br className="sm:hidden" /> 전체 이적 현황
                                </h1>
                                <p className="max-w-2xl text-15 font-semibold leading-relaxed text-emerald-100/80 md:text-base">
                                    선수 이름, 팀, 이적 유형으로 찾아보세요.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-caption font-semibold text-emerald-100/75">
                                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.08] px-2.5 py-1">
                                    <CalendarDaysIcon className="h-3.5 w-3.5" />
                                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">최근 업데이트 {latestUpdate}</span>
                                </span>
                                {isFetching && !isLoading && (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.08] px-2.5 py-1">
                                        <RefreshIcon className="h-3.5 w-3.5 animate-spin" />
                                        새 데이터 확인 중
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-[12px] sm:gap-3">
                            {[
                                { label: '전체 이동', value: stats.total, accent: 'text-white' },
                                { label: '현재 표시', value: stats.visible, accent: 'text-yellow-300' },
                                { label: 'FA 계약', value: stats.fa, accent: 'text-blue-200' },
                                { label: '주요 소식', value: stats.big, accent: 'text-emerald-200' },
                            ].map((stat) => (
                                <div
                                    key={stat.label}
                                    className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.08] p-[12px] sm:p-4"
                                >
                                <p className="break-keep text-caption font-black text-emerald-100/85 [overflow-wrap:anywhere]">{stat.label}</p>
                                    <p className={`mt-2 text-3xl font-black tracking-tight ${stat.accent}`}>{stat.value}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <Card className="z-30 overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:sticky lg:top-4">
                    <div className="space-y-4 p-4 md:p-5">
                        <div className="flex items-center gap-2 text-caption font-bold text-zinc-500 dark:text-zinc-400">
                            <FilterIcon className="h-4 w-4" />
                            탐색 도구
                        </div>

                        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
                            <div className="relative">
                                <SearchIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
                                <Input
                                    placeholder="선수, 구단, 요약, 계약 내용 검색"
                                    className="h-12 rounded-2xl border-zinc-200 bg-zinc-50 pl-12 text-base font-semibold shadow-none focus-visible:ring-primary/20 dark:border-zinc-800 dark:bg-zinc-950 sm:h-12"
                                    value={searchTerm}
                                    onChange={(event) => setSearchTerm(event.target.value)}
                                    data-testid="offseason-list-search"
                                />
                            </div>

                            <select
                                aria-label="팀 필터"
                                className="h-12 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-15 font-semibold shadow-none outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-zinc-800 dark:bg-zinc-950"
                                value={selectedTeam}
                                onChange={(event) => setSelectedTeam(event.target.value)}
                                data-testid="offseason-list-team-filter"
                            >
                                <option value={TEAM_FILTER_ALL}>전체 구단</option>
                                {teamOptions.map((teamName) => (
                                    <option key={teamName} value={teamName}>
                                        {teamName}
                                    </option>
                                ))}
                            </select>

                            {/* 균등 3열이면 320px에서 '헤드라인순'(약 99px)이 열(약 84px)에 안 들어가 음절 중간에서 끊긴다. 내용 폭 기준으로 배치하고 모자라면 줄바꿈한다. */}
                            <div className="flex flex-wrap gap-2">
                                {SORT_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setSortOrder(option.value)}
                                        className={`min-h-11 flex-1 whitespace-nowrap rounded-2xl px-2 py-3 text-15 font-bold transition-colors sm:px-3 ${sortOrder === option.value
                                            ? 'bg-primary text-white shadow-sm'
                                            : 'border border-zinc-200 bg-zinc-50 text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:hover:text-zinc-100'
                                            }`}
                                        aria-pressed={sortOrder === option.value}
                                        data-testid={`offseason-sort-${option.value}`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                            <div className="flex flex-wrap gap-2">
                                {SECTION_FILTER_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setSelectedSection(option.value)}
                                        className={`min-h-11 rounded-full px-4 py-2 text-15 font-bold transition-colors ${selectedSection === option.value
                                            ? 'bg-zinc-900 text-white dark:bg-primary/80'
                                            : 'border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:text-zinc-100'
                                            }`}
                                        aria-pressed={selectedSection === option.value}
                                        data-testid={`offseason-section-${option.value}`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setBigOnly((prev) => !prev)}
                                    className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-15 font-bold transition-colors ${bigOnly
                                        ? 'bg-zinc-900 text-white dark:bg-primary/80'
                                        : 'border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:text-zinc-100'
                                        }`}
                                    aria-pressed={bigOnly}
                                    data-testid="offseason-big-only"
                                >
                                    <TrendingUpIcon className="h-4 w-4" />
                                    주요 소식만
                                </button>
                                {hasActiveFilters && (
                                    <Button
                                        variant="ghost"
                                        size="touch"
                                        onClick={resetFilters}
                                        className="min-h-11 rounded-full px-4 text-15 font-bold"
                                        data-testid="offseason-filter-reset"
                                    >
                                        <XIcon className="h-4 w-4" />
                                        초기화
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-caption font-semibold tabular-nums text-muted-foreground">
                                전체 {movements.length}건 중 {filteredList.length}건 표시
                            </span>
                            {activeFilters.map((label) => (
                                <OffseasonPill
                                    key={label}
                                    className="border border-border bg-card px-2 py-0.5 text-caption font-semibold text-muted-foreground"
                                >
                                    {label}
                                </OffseasonPill>
                            ))}
                        </div>
                    </div>
                </Card>

                {!visualQaStateOverride && userFavoriteTeam && favoriteTeamKoreanName ? (
                    <OffseasonFavoriteTeamHighlightCard
                        favoriteTeamCode={userFavoriteTeam}
                        isTeamFilterActive={isFavoriteTeamFilterActive}
                        onToggleTeamFilter={() => setSelectedTeam((prev) => (
                            prev === favoriteTeamKoreanName ? TEAM_FILTER_ALL : favoriteTeamKoreanName
                        ))}
                    />
                ) : null}

                <Suspense fallback={<OffseasonListContentFallback />}>
                    <OffseasonListContentRuntime
                        filteredList={filteredList}
                        isLoading={isLoading}
                        isError={isError}
                        error={error}
                        onRetry={() => void refetch()}
                        isMobile={isMobile}
                        hasSearchTerm={Boolean(searchTerm.trim())}
                        hasActiveFilters={hasActiveFilters}
                        onReset={resetFilters}
                        bigOnly={bigOnly}
                        sortOrder={sortOrder}
                        onSortChange={setSortOrder}
                    />
                </Suspense>
            </div>
        </div>
    );
}
