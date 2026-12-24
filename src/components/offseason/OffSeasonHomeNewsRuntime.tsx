import type { ReactNode } from 'react';

import TeamLogo from '../common/TeamLogo';
import { ChevronDownIcon, TrendingUpIcon } from '../icons/OffseasonIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { formatDateLabel } from './offseasonListUtils';
import { OffseasonSectionPill } from './offseasonUi';

type OffseasonMovement = {
  id: number;
  date: string;
  section: string;
  team: string;
  player: string;
  remarks: string;
  isBigEvent: boolean;
  estimatedAmount: number;
};

type OffSeasonHomeNewsRuntimeProps = {
  isLoading: boolean;
  movementsCount: number;
  bigEvents: OffseasonMovement[];
  getTeamName: (code: string) => string;
  formatRemarks: (text: string) => ReactNode;
  onNavigateList: () => void;
  stoveLeagueLabel?: string;
};

export default function OffSeasonHomeNewsRuntime({
  isLoading,
  movementsCount,
  bigEvents,
  getTeamName,
  formatRemarks,
  onNavigateList,
  stoveLeagueLabel = '스토브리그',
}: OffSeasonHomeNewsRuntimeProps) {
  return (
    <div className="space-y-8" data-testid="offseason-home-news-runtime">
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 md:mb-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 rounded-lg bg-primary/10 p-2 text-primary dark:bg-primary/25 dark:text-primary-light">
              <TrendingUpIcon className="h-5 w-5" />
            </div>
            <h2 className="min-w-0 break-keep text-xl font-extrabold text-foreground [overflow-wrap:anywhere] md:text-2xl">{stoveLeagueLabel} 주요 이적 소식</h2>
          </div>
          {!isLoading && bigEvents.length > 0 ? (
            <div className="ml-auto flex items-center gap-3 text-caption">
              <span className="font-medium tabular-nums text-muted-foreground">주요 {bigEvents.length}건</span>
              <button
                type="button"
                onClick={onNavigateList}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-primary-light"
                data-testid="offseason-home-news-list-link"
              >
                전체 보기
                <ChevronDownIcon className="h-4 w-4 -rotate-90" />
              </button>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse border-none bg-white p-[16px] ring-1 ring-black/5 md:p-6 dark:bg-background dark:ring-white/10">
                <div className="flex items-start gap-[16px] md:gap-5">
                  <div className="h-[48px] w-[48px] rounded-full bg-gray-200 md:h-16 md:w-16 dark:bg-secondary" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-1/4 rounded bg-gray-200 dark:bg-secondary" />
                    <div className="h-5 w-3/4 rounded bg-gray-200 dark:bg-secondary" />
                    <div className="h-4 w-1/2 rounded bg-gray-200 dark:bg-secondary" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : bigEvents.length === 0 ? (
          <Card className="flex-row items-center gap-4 rounded-2xl border-border/80 p-4 shadow-sm sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <TrendingUpIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="break-keep font-semibold text-foreground">아직 등록된 주요 이적 소식이 없습니다.</p>
              <p className="mt-0.5 break-keep text-caption text-muted-foreground">새로운 소식이 등록되면 여기에 표시됩니다.</p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {bigEvents.map((news) => (
              <Card
                key={news.id}
                className="gap-0 rounded-2xl border-border/80 p-[16px] shadow-sm ring-1 ring-transparent transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-md hover:ring-primary/10 sm:gap-0 md:p-5"
              >
                <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <OffseasonSectionPill section={news.section} />
                  <time dateTime={news.date} className="min-w-0 break-words text-13 font-medium tabular-nums text-muted-foreground [overflow-wrap:anywhere]">
                    {formatDateLabel(news.date)}
                  </time>
                </div>
                <div className="flex min-w-0 items-center gap-3 md:gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-background">
                    <TeamLogo team={getTeamName(news.team)} size={40} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 min-w-0 break-words text-lg font-extrabold leading-snug text-foreground [overflow-wrap:anywhere]">
                      {news.player}
                    </p>
                    <p className="min-w-0 break-words text-caption font-medium text-muted-foreground [overflow-wrap:anywhere]">
                      {getTeamName(news.team)}
                    </p>
                  </div>
                </div>
                {news.remarks ? (
                  <div className="mt-3 border-t border-border/80 pt-3 text-15 leading-relaxed text-foreground">
                    <div className="line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere]">
                      {formatRemarks(news.remarks)}
                    </div>
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="flex justify-center pb-10">
        <Button
          onClick={onNavigateList}
          // Button's base class is whitespace-nowrap + shrink-0, so this long
          // label cannot wrap and pushes the page sideways at 200% text zoom.
          // The important modifier is required: plain `whitespace-normal` is the
          // same specificity as the base's `whitespace-nowrap`, so the winner is
          // decided by Tailwind's output order, not by class-attribute order.
          className="h-auto min-h-11 max-w-full break-words !whitespace-normal rounded-full border border-primary/20 bg-white px-6 py-4 text-base font-bold text-primary shadow-sm [overflow-wrap:anywhere] transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary sm:px-8 dark:bg-card dark:text-primary-light"
          data-testid="offseason-home-list-link"
        >
          전체 이적 현황 보러가기 ({movementsCount}건)
          <ChevronDownIcon className="ml-2 h-5 w-5 -rotate-90" />
        </Button>
      </section>
    </div>
  );
}
