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
                <h2 className="text-2xl font-black tracking-tight text-foreground">현재 필터 요약</h2>
                <p className="mt-1 text-15 font-semibold text-muted-foreground">
                    선택한 조건에서 이적이 많은 팀과 주요 이적입니다.
                </p>
            </div>

            <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr_1.1fr]">
                <Card className="rounded-xl border border-border bg-card">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div className="flex items-center gap-3">
                            <div className="rounded-md border border-border bg-muted/40 p-2 text-foreground">
                                <Building2Icon className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-lg font-black tracking-tight text-foreground">가장 활발한 구단</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {teamSummary.map(([teamName, count], index) => (
                                <div
                                    key={teamName}
                                    className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3"
                                >
                                    <div className="flex min-w-0 flex-auto flex-wrap items-center gap-3">
                                        <span className="w-6 shrink-0 text-center text-lg font-black tabular-nums text-foreground">
                                            {index + 1}
                                        </span>
                                        <div className="min-w-0 flex-1 basis-24">
                                            <p className="break-words text-15 font-black tracking-tight text-foreground [overflow-wrap:anywhere]">{teamName}</p>
                                            <p className="text-caption font-semibold text-muted-foreground">현재 조건 기준 이동 건수</p>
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

                <Card className="rounded-xl border border-border bg-card">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div>
                            <p className="text-lg font-black tracking-tight text-foreground">구분별 비중</p>
                        </div>
                        <div className="space-y-3">
                            {sectionSummary.map(([section, count]) => (
                                <div key={section} className="space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                        <OffseasonSectionPill section={section} className="min-w-fit" />
                                        <span className="text-caption font-bold text-muted-foreground">{count}건</span>
                                    </div>
                                    <div className="h-2 rounded-full bg-muted">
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

                <Card className="rounded-xl border border-border bg-card">
                    <div className="space-y-4 p-[min(1.25rem,5vw)]">
                        <div className="flex items-center gap-3">
                            <div className="rounded-md border border-border bg-muted/40 p-2 text-foreground">
                                <NewspaperIcon className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-lg font-black tracking-tight text-foreground">지금 볼 만한 이동</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {headlineSummary.length > 0 ? headlineSummary.map((movement) => (
                                <button
                                    key={movement.id}
                                    type="button"
                                    onClick={() => onSelect(movement)}
                                    className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-muted p-[min(1rem,4vw)] text-left transition-colors hover:border-zinc-400 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                                    data-testid={`offseason-insight-headline-${movement.id}`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="break-words text-caption font-bold tabular-nums text-muted-foreground [overflow-wrap:anywhere]">
                                                {formatDateLabel(movement.date)}
                                            </p>
                                            <p className="mt-1 break-words text-15 font-black tracking-tight text-foreground [overflow-wrap:anywhere]">
                                                {movement.player} · {getTeamKoreanName(movement.team)}
                                            </p>
                                        </div>
                                        <OffseasonPill className="shrink-0 border border-foreground/25 px-1.5 py-0.5 text-caption font-bold text-foreground">
                                            주요
                                        </OffseasonPill>
                                    </div>
                                    <p className="mt-2 line-clamp-2 break-words text-15 font-semibold leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                                        {getMovementSummary(movement)}
                                    </p>
                                </button>
                            )) : (
                                <div className="rounded-xl border border-dashed border-border bg-muted p-4 text-15 font-semibold text-muted-foreground">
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
