import { CalendarDaysIcon, TrendingUpIcon } from '../icons/OffseasonIcons';
import { getTeamKoreanName } from '../../utils/teamNames';
import TeamLogo from '../common/TeamLogo';
import { OffseasonMovement } from './offseasonListTypes';
import { OffseasonPill, OffseasonSectionPill } from './offseasonUi';
import { formatDateLabel, formatRemarks, getDisplayAmount, getMovementSummary } from './offseasonListUtils';

export function OffseasonMobileCards({
    movements,
    onSelect,
}: {
    movements: OffseasonMovement[];
    onSelect: (movement: OffseasonMovement) => void;
}) {
    return (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800" data-testid="offseason-mobile-cards">
            {movements.map((item) => {
                const teamName = getTeamKoreanName(item.team);
                const amountLabel = getDisplayAmount(item);
                const summary = getMovementSummary(item);

                return (
                    <article
                        key={item.id}
                        className="min-w-0 cursor-pointer space-y-4 bg-card p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] sm:p-5"
                        role="button"
                        tabIndex={0}
                        aria-label={`${item.player} ${teamName} 이적 상세 보기`}
                        data-testid={`offseason-mobile-card-${item.id}`}
                        onClick={() => onSelect(item)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                onSelect(item);
                            }
                        }}
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="rounded-xl border border-border bg-card p-2">
                                    <TeamLogo team={teamName} size={32} />
                                </div>
                                <div className="min-w-0 space-y-1">
                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <p className="min-w-0 break-words text-caption font-bold text-zinc-400 [overflow-wrap:anywhere] dark:text-white">{teamName}</p>
                                        {item.isBigEvent && (
                                            <OffseasonPill className="shrink-0 border border-foreground/25 px-1.5 py-0.5 text-caption font-bold text-foreground">
                                                주요
                                            </OffseasonPill>
                                        )}
                                    </div>
                                    <h3 className="min-w-0 break-words text-xl font-black tracking-tight text-foreground [overflow-wrap:anywhere]">{item.player}</h3>
                                </div>
                            </div>
                            <OffseasonSectionPill section={item.section} className="shrink-0" />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex max-w-full items-center gap-1 text-caption font-semibold tabular-nums text-muted-foreground">
                                <CalendarDaysIcon className="h-3.5 w-3.5 flex-shrink-0" />
                                {formatDateLabel(item.date)}
                            </span>
                            {amountLabel && (
                            <span className="inline-flex max-w-full items-center gap-1 text-caption font-bold tabular-nums text-foreground">
                                <TrendingUpIcon className="h-3.5 w-3.5 flex-shrink-0" />
                                {amountLabel}
                            </span>
                            )}
                        </div>

                        <div className="rounded-xl border border-border bg-muted p-3">
                            <p className="min-w-0 break-words text-15 font-semibold leading-relaxed text-foreground [overflow-wrap:anywhere]">
                                {formatRemarks(summary)}
                            </p>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}
