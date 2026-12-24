import { lazy, Suspense, type ReactNode } from 'react';

import { Card } from '../ui/card';
import type { Ranking } from '../../types/home';
import { ChevronLeftIcon, ClockIcon } from '../icons/OffseasonIcons';
import { OffseasonPill } from './offseasonUi';

type AwardData = {
  award: string;
  playerName: string;
  team: string;
  stats: string;
};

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

type OffSeasonHomePrimaryRuntimeProps = {
  isLoading: boolean;
  /** null while the upcoming season's opening day is unconfirmed. */
  daysUntilOpening: number | null;
  openingDateLabel?: string | null;
  completedSeasonYear?: number;
  upcomingSeasonYear?: number;
  stoveLeagueLabel?: string;
  statusDateLabel: string;
  movementsCount: number;
  bigEvents: OffseasonMovement[];
  awards: AwardData[];
  rankings: Ranking[];
  manualDataRequired?: boolean;
  isLargeScreen: boolean;
  getTeamName: (code: string) => string;
  formatRemarks: (text: string) => ReactNode;
  onNavigateHome: () => void;
  onNavigateList: () => void;
};

const OffSeasonHomeHighlightsRuntime = lazy(() => import('./OffSeasonHomeHighlightsRuntime'));
const OffSeasonHomeNewsRuntime = lazy(() => import('./OffSeasonHomeNewsRuntime'));

export default function OffSeasonHomePrimaryRuntime({
  isLoading,
  daysUntilOpening,
  openingDateLabel = null,
  completedSeasonYear,
  upcomingSeasonYear,
  stoveLeagueLabel = '스토브리그',
  statusDateLabel,
  movementsCount,
  bigEvents,
  awards,
  rankings,
  manualDataRequired = false,
  isLargeScreen,
  getTeamName,
  formatRemarks,
  onNavigateHome,
  onNavigateList,
}: OffSeasonHomePrimaryRuntimeProps) {
  const isOpeningKnown = daysUntilOpening !== null;
  const isOpeningUpcoming = isOpeningKnown && daysUntilOpening > 0;
  const upcomingSeasonLabel = upcomingSeasonYear ? `${upcomingSeasonYear} 시즌` : '새 시즌';
  const openingTitle = isOpeningUpcoming || !isOpeningKnown
    ? `${upcomingSeasonLabel} 개막까지`
    : upcomingSeasonLabel;
  const openingValue = !isOpeningKnown
    ? '개막일 미정'
    : isOpeningUpcoming
      ? `D-${daysUntilOpening}`
      : '시즌 진행 중';
  const openingCaption = !isOpeningKnown
    ? '개막 일정이 확정되면 남은 날짜를 표시합니다.'
    : isOpeningUpcoming
      ? openingDateLabel ? `${openingDateLabel} 개막 예정` : `개막까지 ${daysUntilOpening}일 남았습니다.`
      : '새 시즌 경기가 진행 중입니다.';
  const highlightsFallback = (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
        <Card className="h-52 animate-pulse border-none bg-white ring-1 ring-black/5 dark:bg-background dark:ring-white/10" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
          {[1, 2].map((index) => (
            <Card
              key={`offseason-award-fallback-${index}`}
              className="h-28 animate-pulse border-none bg-white ring-1 ring-black/5 dark:bg-background dark:ring-white/10"
            />
          ))}
        </div>
      </div>
      <Card className="h-96 animate-pulse border border-gray-200 bg-white dark:border-border dark:bg-card" />
      <Card className="h-72 animate-pulse border border-gray-200 bg-white dark:border-border dark:bg-card" />
    </div>
  );

  const newsFallback = (
    <section>
      <div className="mb-6 flex items-center gap-3 md:mb-8">
        <div className="rounded-lg bg-primary p-1.5 md:rounded-xl md:p-2">
          <div className="h-5 w-5 rounded bg-white/30 md:h-6 md:w-6" />
        </div>
        <div className="h-8 w-56 animate-pulse rounded bg-white/60 dark:bg-card" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:gap-6 md:grid-cols-2">
        {[1, 2, 3, 4].map((index) => (
          <Card
            key={`offseason-news-fallback-${index}`}
            className="h-36 animate-pulse border-none bg-white ring-1 ring-black/5 md:h-40 dark:bg-background dark:ring-white/10"
          />
        ))}
      </div>
    </section>
  );

  return (
    <div
      className="min-h-screen space-y-[16px] bg-gray-50 px-[16px] py-[16px] transition-colors sm:space-y-6 sm:px-6 sm:py-6 md:space-y-8 md:px-6 md:py-8 dark:bg-background"
      data-testid="offseason-home-primary-runtime"
    >
      <button
        type="button"
        onClick={onNavigateHome}
        className="-ml-1 flex min-h-11 max-w-full items-center gap-1 rounded-lg px-1 text-left text-body font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        data-testid="offseason-home-back"
      >
        <ChevronLeftIcon className="h-4 w-4 shrink-0" />
        <span className="min-w-0 break-keep">메인페이지로 돌아가기</span>
      </button>

      <section className="relative overflow-hidden rounded-2xl bg-primary shadow-sm">
        <div className="pointer-events-none absolute inset-0 bg-[url('/grid-pattern.svg')] bg-center opacity-20" />
        <div className="relative z-10 flex flex-col gap-3 px-[16px] py-[16px] sm:px-6 sm:py-6 md:flex-row md:items-end md:justify-between md:gap-6 md:px-8">
          <div className="min-w-0">
            <OffseasonPill className="mb-3 border border-white/20 bg-white/10 px-3 py-0.5 text-13 font-semibold text-amber-100">{stoveLeagueLabel}</OffseasonPill>
            <h1 className="mb-1 break-keep text-xl font-extrabold text-white [overflow-wrap:anywhere] sm:text-2xl md:text-3xl">스토브리그 하이라이트</h1>
            <p className="break-keep text-body text-white/90 [overflow-wrap:anywhere] md:text-base">FA 계약과 트레이드 등 비시즌 주요 소식</p>
          </div>
          <p className="min-w-0 break-words text-13 font-medium text-white/85 [overflow-wrap:anywhere] md:shrink-0">
            {statusDateLabel} 기준
          </p>
        </div>
      </section>

      <Card className="flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm sm:px-6 sm:py-4 md:px-8">
        <div className="flex min-w-0 flex-1 basis-[180px] items-center gap-3">
          <ClockIcon className="h-5 w-5 shrink-0 text-primary dark:text-primary-light" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="break-keep text-body font-bold text-foreground [overflow-wrap:anywhere] md:text-base">
              {openingTitle}
            </h2>
            <p className="break-keep text-13 text-muted-foreground [overflow-wrap:anywhere] md:text-body">
              {openingCaption}
            </p>
          </div>
        </div>
        <p className="min-w-0 break-keep text-lg font-extrabold tabular-nums text-primary [overflow-wrap:anywhere] dark:text-primary-light md:text-2xl">
          {openingValue}
        </p>
      </Card>

      <Suspense fallback={newsFallback}>
        <OffSeasonHomeNewsRuntime
          isLoading={isLoading}
          stoveLeagueLabel={stoveLeagueLabel}
          movementsCount={movementsCount}
          bigEvents={bigEvents}
          getTeamName={getTeamName}
          formatRemarks={formatRemarks}
          onNavigateList={onNavigateList}
        />
      </Suspense>

      <Suspense fallback={highlightsFallback}>
        <OffSeasonHomeHighlightsRuntime
          awards={awards}
          rankings={rankings}
          completedSeasonYear={completedSeasonYear}
          manualDataRequired={manualDataRequired}
          isLargeScreen={isLargeScreen}
        />
      </Suspense>
    </div>
  );
}
