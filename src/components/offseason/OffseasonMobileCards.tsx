import { CalendarDaysIcon, InfoIcon, TrendingUpIcon } from '../icons/OffseasonIcons';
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
                        className={`min-w-0 cursor-pointer space-y-4 p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] sm:p-5 ${item.isBigEvent ? 'bg-emerald-50/50 dark:bg-emerald-950/10' : 'bg-white dark:bg-zinc-900'}`}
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
                                <div className="rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-800">
                                    <TeamLogo team={teamName} size={32} />
                                </div>
                                <div className="min-w-0 space-y-1">
                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <p className="min-w-0 break-words text-caption font-bold uppercase tracking-wide text-zinc-400 [overflow-wrap:anywhere] dark:text-white">{teamName}</p>
                                        {item.isBigEvent && (
                                            <OffseasonPill className="rounded-full border border-yellow-200 bg-yellow-100 px-2 py-0.5 text-caption font-black text-yellow-800 dark:border-yellow-900/60 dark:bg-yellow-950/40 dark:text-yellow-200">
                                                주요
                                            </OffseasonPill>
                                        )}
                                    </div>
                                    <h3 className="min-w-0 break-words text-xl font-black tracking-tight text-zinc-900 [overflow-wrap:anywhere] dark:text-white">{item.player}</h3>
                                </div>
                            </div>
                            <OffseasonSectionPill section={item.section} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-zinc-100 px-2 py-1 text-caption font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-white">
                                <CalendarDaysIcon className="h-3.5 w-3.5 flex-shrink-0" />
                                {formatDateLabel(item.date)}
                            </span>
                            {amountLabel && (
                            <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-caption font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-200">
                                <TrendingUpIcon className="h-3.5 w-3.5 flex-shrink-0" />
                                {amountLabel}
                            </span>
                            )}
                        </div>

                        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                            <p className="min-w-0 break-words text-15 font-semibold leading-relaxed text-zinc-700 [overflow-wrap:anywhere] dark:text-white">
                                {formatRemarks(summary)}
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-caption font-semibold text-zinc-400 dark:text-white">
                            <span className="inline-flex items-center gap-1">
                                <InfoIcon className="h-3.5 w-3.5" />
                                ID #{item.id}
                            </span>
                            <span>{item.team}</span>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}
