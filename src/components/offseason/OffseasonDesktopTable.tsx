import { ArrowUpDownIcon } from '../icons/OffseasonIcons';
import { getTeamKoreanName } from '../../utils/teamNames';
import TeamLogo from '../common/TeamLogo';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { OffseasonMovement, SORT_OPTIONS, SortOrder } from './offseasonListTypes';
import { OffseasonPill, OffseasonSectionPill } from './offseasonUi';
import { formatDateLabel, formatRemarks, getDisplayAmount, getMovementSummary } from './offseasonListUtils';

export function OffseasonDesktopTable({
    movements,
    sortOrder,
    onSortChange,
    onSelect,
}: {
    movements: OffseasonMovement[];
    sortOrder: SortOrder;
    onSortChange: (value: SortOrder) => void;
    onSelect: (movement: OffseasonMovement) => void;
}) {
    const headlineCount = movements.filter((item) => item.isBigEvent).length;
    const amountVisibleCount = movements.filter((item) => Boolean(getDisplayAmount(item))).length;
    const activeSortLabel = SORT_OPTIONS.find((option) => option.value === sortOrder)?.label ?? '최신순';

    return (
        <div className="space-y-4 px-4 pb-4 pt-2 md:px-5 md:pb-5" data-testid="offseason-desktop-table">
            <div className="flex min-w-0 items-center justify-between gap-3 rounded-28 border border-border bg-card px-5 py-4">
                <div className="min-w-0 space-y-1">
                    <p className="text-15 font-semibold text-muted-foreground">
                        주요 이적 {headlineCount}건, 금액 표기 {amountVisibleCount}건 포함
                    </p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                    <OffseasonPill className="text-caption font-semibold tabular-nums text-muted-foreground">
                        정렬: {activeSortLabel}
                    </OffseasonPill>
                    <OffseasonPill className="text-caption font-semibold tabular-nums text-muted-foreground">
                        총 {movements.length}행
                    </OffseasonPill>
                </div>
            </div>

            <Table className="min-w-[860px] border-separate [border-spacing:0_10px] sm:min-w-full">
                <TableHeader className="sticky top-0 z-20 bg-transparent">
                    <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="h-auto w-[140px] px-2 py-0">
                            <button
                                type="button"
                                onClick={() => onSortChange('latest')}
                                className={`flex h-11 w-full items-center justify-between rounded-xl border px-4 text-left transition-colors ${sortOrder === 'latest'
                                    ? 'border-zinc-900 bg-card text-foreground dark:border-zinc-300'
                                    : 'border-border bg-card text-muted-foreground hover:text-zinc-900 dark:hover:text-zinc-100'
                                    }`}
                                aria-pressed={sortOrder === 'latest'}
                                data-testid="offseason-table-sort-latest"
                            >
                                <span className="text-15 font-bold">날짜</span>
                                <ArrowUpDownIcon className={`h-4 w-4 ${sortOrder === 'latest' ? 'opacity-100' : 'opacity-40'}`} />
                            </button>
                        </TableHead>
                        <TableHead className="h-auto w-[130px] px-2 py-0">
                            <div className="flex h-11 items-center rounded-xl border border-border bg-card px-4 text-left">
                                <span className="text-15 font-bold text-foreground">구분</span>
                            </div>
                        </TableHead>
                        <TableHead className="h-auto w-[220px] px-2 py-0">
                            <div className="flex h-11 items-center rounded-xl border border-border bg-card px-4 text-left">
                                <span className="text-15 font-bold text-foreground">팀</span>
                            </div>
                        </TableHead>
                        <TableHead className="h-auto w-[220px] px-2 py-0">
                            <div className="flex h-11 items-center rounded-xl border border-border bg-card px-4 text-left">
                                <span className="text-15 font-bold text-foreground">선수</span>
                            </div>
                        </TableHead>
                        <TableHead className="h-auto min-w-[340px] px-2 py-0">
                            <div className="flex h-11 items-center rounded-xl border border-border bg-card px-4 text-left">
                                <span className="text-15 font-bold text-foreground">계약 내용</span>
                            </div>
                        </TableHead>
                        <TableHead className="h-auto w-[170px] px-2 py-0">
                            <button
                                type="button"
                                onClick={() => onSortChange('amount')}
                                className={`ml-auto flex h-11 w-full items-center justify-between rounded-xl border px-4 text-right transition-colors ${sortOrder === 'amount'
                                    ? 'border-zinc-900 bg-card text-foreground dark:border-zinc-300'
                                    : 'border-border bg-card text-muted-foreground hover:text-zinc-900 dark:hover:text-zinc-100'
                                    }`}
                                aria-pressed={sortOrder === 'amount'}
                                data-testid="offseason-table-sort-amount"
                            >
                                <span className="text-15 font-bold">금액</span>
                                <ArrowUpDownIcon className={`h-4 w-4 ${sortOrder === 'amount' ? 'opacity-100' : 'opacity-40'}`} />
                            </button>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {movements.map((item) => {
                        const teamName = getTeamKoreanName(item.team);
                        const amountLabel = getDisplayAmount(item);
                        const summary = getMovementSummary(item);

                        return (
                            <TableRow
                                key={item.id}
                                className="group cursor-pointer border-none hover:bg-transparent"
                                role="button"
                                tabIndex={0}
                                aria-label={`${item.player} ${teamName} 이적 상세 보기`}
                                data-testid={`offseason-table-row-${item.id}`}
                                onClick={() => onSelect(item)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault();
                                        onSelect(item);
                                    }
                                }}
                            >
                                <TableCell className={`rounded-l-26 border-y border-l px-5 py-4 align-top ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card dark:border-zinc-600'
                                    : 'border-border bg-card'
                                    }`}>
                                    <div className="relative pl-4">
                                        <span className={`absolute left-0 top-0 h-full w-1 rounded-full ${item.isBigEvent ? 'bg-primary' : 'bg-zinc-200 dark:bg-zinc-700'}`} />
                                        <div className="space-y-2">
                                            <p className="text-15 font-black tabular-nums tracking-tight text-foreground">
                                                {formatDateLabel(item.date)}
                                            </p>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className={`border-y px-3 py-4 align-top ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card dark:border-zinc-600'
                                    : 'border-border bg-card'
                                    }`}>
                                    {/* The table scrolls sideways, so keep the label whole: [overflow-wrap:anywhere] made its
                                        minimum width one letter, and at 200% text "TRADE" stacked a letter per line. */}
                                    <OffseasonSectionPill section={item.section} className="![overflow-wrap:normal]" />
                                </TableCell>
                                <TableCell className={`border-y px-3 py-4 align-top ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card dark:border-zinc-600'
                                    : 'border-border bg-card'
                                    }`}>
                                    <div className="flex items-center gap-3">
                                        <div className="rounded-xl border border-border bg-card p-2">
                                            <TeamLogo team={teamName} size={28} />
                                        </div>
                                        <div className="space-y-0.5">
                                            <p className="break-words text-15 font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere]">{teamName}</p>
                                            <p className="break-words text-caption font-semibold text-zinc-400 [overflow-wrap:anywhere] dark:text-white">{item.team}</p>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className={`border-y px-3 py-4 align-top ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card dark:border-zinc-600'
                                    : 'border-border bg-card'
                                    }`}>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="break-words text-base font-black tracking-tight text-foreground [overflow-wrap:anywhere]">{item.player}</span>
                                        </div>
                                        {item.isBigEvent && (
                                                <OffseasonPill className="shrink-0 border border-foreground/25 px-1.5 py-0.5 text-caption font-bold text-foreground">
                                                    주요 이적
                                                </OffseasonPill>
                                            )}
                                    </div>
                                </TableCell>
                                <TableCell className={`border-y px-3 py-4 align-top text-15 font-semibold leading-relaxed ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card text-foreground dark:border-zinc-600'
                                    : 'border-border bg-card text-muted-foreground'
                                    }`}>
                                    <div className="space-y-2">
                                        <div className="line-clamp-2 break-words [overflow-wrap:anywhere]">{formatRemarks(summary)}</div>
                                    </div>
                                </TableCell>
                                <TableCell className={`rounded-r-26 border-y border-r px-5 py-4 align-top text-right ${item.isBigEvent
                                    ? 'border-zinc-300 bg-card dark:border-zinc-600'
                                    : 'border-border bg-card'
                                    }`}>
                                    <div className="space-y-2">
                                        <div className={`text-15 font-black tabular-nums tracking-tight ${amountLabel
                                            ? 'text-foreground'
                                            : 'text-muted-foreground'
                                            }`}>
                                            {amountLabel || '비공개'}
                                        </div>
                                        <p className="text-caption font-semibold text-zinc-400 dark:text-white">
                                            {item.team}
                                        </p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
