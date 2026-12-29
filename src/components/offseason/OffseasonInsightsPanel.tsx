import { useMemo } from 'react';

import { getTeamKoreanName } from '../../utils/teamNames';
import { Card } from '../ui/card';
import { Building2Icon, NewspaperIcon } from '../icons/OffseasonIcons';
import { OffseasonMovement } from './offseasonListTypes';
import { OffseasonPill, OffseasonSectionPill } from './offseasonUi';
import { formatDateLabel, getMovementSummary } from './offseasonListUtils';

export function OffseasonInsightsPanel({
    movements,
    onSelect,
}: {
    movements: OffseasonMovement[];
    onSelect: (movement: OffseasonMovement) => void;
}) {
    const teamSummary = useMemo(() => {
        return Array.from(
            movements.reduce((accumulator, movement) => {
                const teamName = getTeamKoreanName(movement.team);
                accumulator.set(teamName, (accumulator.get(teamName) ?? 0) + 1);
                return accumulator;
            }, new Map<string, number>()),
        )
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
            .slice(0, 4);
    }, [movements]);

    const sectionSummary = useMemo(() => {
        return Array.from(
            movements.reduce((accumulator, movement) => {
                accumulator.set(movement.section, (accumulator.get(movement.section) ?? 0) + 1);
                return accumulator;
            }, new Map<string, number>()),
        )
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
    }, [movements]);

    const headlineSummary = useMemo(() => movements.filter((movement) => movement.isBigEvent).slice(0, 3), [movements]);
    const sectionMax = sectionSummary[0]?.[1] ?? 1;

    return (
        <section className="min-w-0 space-y-4 break-keep" data-testid="offseason-insights-panel">
            <div className="px-1">
                <h2 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">현재 필터 요약</h2>
                <p className="mt-1 text-15 font-semibold text-zinc-500 dark:text-white">
                    선택한 조건에서 이적이 많은 팀과 주요 이적입니다.
                </p>
            </div>

            <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr_1.1fr]">
                <Card className="rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div className="flex items-center gap-3">
                            <div className="rounded-md border border-border bg-muted/40 p-2 text-foreground">
                                <Building2Icon className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">가장 활발한 구단</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {teamSummary.map(([teamName, count], index) => (
                                <div
                                    key={teamName}
                                    className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/70"
                                >
                                    <div className="flex min-w-0 flex-auto flex-wrap items-center gap-3">
                                        <span className="w-6 shrink-0 text-center text-lg font-black tabular-nums text-foreground">
                                            {index + 1}
                                        </span>
                                        <div className="min-w-0 flex-1 basis-24">
                                            <p className="break-words text-15 font-black tracking-tight text-zinc-900 [overflow-wrap:anywhere] dark:text-white">{teamName}</p>
                                            <p className="text-caption font-semibold text-zinc-500 dark:text-white">현재 조건 기준 이동 건수</p>
                                        </div>
                                    </div>
                                    <OffseasonPill className="text-caption font-bold tabular-nums text-foreground">
                                        {count}건
                                    </OffseasonPill>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card className="rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div>
                            <p className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">구분별 비중</p>
                        </div>
                        <div className="space-y-3">
                            {sectionSummary.map(([section, count]) => (
                                <div key={section} className="space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                        <OffseasonSectionPill section={section} className="min-w-fit" />
                                        <span className="text-caption font-bold text-zinc-500 dark:text-white">{count}건</span>
                                    </div>
                                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800">
                                        <div
                                            className="h-2 rounded-full bg-[#173b34] dark:bg-emerald-300"
                                            style={{ width: `${Math.max((count / sectionMax) * 100, 10)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card className="rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div className="flex items-center gap-3">
                            <div className="rounded-md border border-border bg-muted/40 p-2 text-foreground">
                                <NewspaperIcon className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-lg font-black tracking-tight text-zinc-900 dark:text-white">지금 볼 만한 이동</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {headlineSummary.length > 0 ? headlineSummary.map((movement) => (
                                <button
                                    key={movement.id}
                                    type="button"
                                    onClick={() => onSelect(movement)}
                                    className="min-h-11 w-full min-w-0 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-[min(1rem,4vw)] text-left transition-colors hover:border-zinc-400 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] dark:border-zinc-800 dark:bg-zinc-950/70 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                                    data-testid={`offseason-insight-headline-${movement.id}`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="break-words text-caption font-bold tabular-nums text-zinc-500 [overflow-wrap:anywhere] dark:text-zinc-400">
                                                {formatDateLabel(movement.date)}
                                            </p>
                                            <p className="mt-1 break-words text-15 font-black tracking-tight text-zinc-900 [overflow-wrap:anywhere] dark:text-white">
                                                {movement.player} · {getTeamKoreanName(movement.team)}
                                            </p>
                                        </div>
                                        <OffseasonPill className="shrink-0 border border-foreground/25 px-1.5 py-0.5 text-caption font-bold text-foreground">
                                            주요
                                        </OffseasonPill>
                                    </div>
                                    <p className="mt-2 line-clamp-2 break-words text-15 font-semibold leading-relaxed text-zinc-600 [overflow-wrap:anywhere] dark:text-white">
                                        {getMovementSummary(movement)}
                                    </p>
                                </button>
                            )) : (
                                <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/70 p-4 text-15 font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-white">
                                    현재 필터 조건에서는 주요 소식으로 분류된 이동이 없습니다.
                                </div>
                            )}
                        </div>
                    </div>
                </Card>
            </div>
        </section>
    );
}
