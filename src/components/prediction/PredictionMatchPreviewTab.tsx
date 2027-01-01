import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { useCurrentTime } from '../../hooks/useCurrentTime';
import type { Game } from '../../types/prediction';
import { formatDate } from '../../utils/predictionDates';
import {
  buildPredictionScheduleDateRail,
  buildPredictionScheduleRowViewModel,
  formatPredictionScheduleDateKey,
  getPredictionScheduleMonthTitle,
  getPredictionScheduleTeamShortName,
  getPredictionScheduleTodayKey,
  parsePredictionScheduleDateKey,
  resolvePredictionScheduleMonthDate,
  type PredictionScheduleStatusTone,
  type PredictionScheduleWinnerSide,
} from '../../utils/predictionSchedulePreviewModel';
import {
  PredictionCalendarDaysIcon,
  PredictionChevronLeftIcon,
  PredictionChevronRightIcon,
  PredictionTrendingUpIcon,
} from './PredictionShellIcons';
import {
  PREDICTION_BRAND_GRADIENT_CLASS,
  PREDICTION_SOFT_CHIP_CLASS,
  PREDICTION_SURFACE_CARD_CLASS,
} from './predictionUiTokens';
import './PredictionMatchPreviewTab.css';

const TeamLogo = lazy(() => import('../common/TeamLogo'));

interface PredictionMatchPreviewTabProps {
  currentDateGames: Game[];
  currentDate: string;
  nearestNavigationDate: { date: string; isPast: boolean } | null;
  isToday: boolean;
  onEnterMatchDetail: (game: Game) => void;
  onGoToDate: (date: string) => void;
  onNearestNavigation: () => void;
}

const ScheduleTeamLogo = ({ team }: { team: string }) => (
  <Suspense
    fallback={(
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-12 font-black text-slate-700 ring-1 ring-slate-200 lg:h-10 lg:w-10">
        {getPredictionScheduleTeamShortName(team)}
      </div>
    )}
  >
    <TeamLogo team={team} size="full" shortFallback className="h-9 w-9 shrink-0 lg:h-10 lg:w-10" />
  </Suspense>
);

const renderScheduleTeamLogo = (
  team: string,
  side: Exclude<PredictionScheduleWinnerSide, null>,
  winnerSide: PredictionScheduleWinnerSide,
) => {
  const isWinner = winnerSide === side;
  if (isWinner) {
    return (
      <div className="relative shrink-0">
        <div
          data-testid="prediction-schedule-winning-logo"
          className="rounded-full p-1 ring-2 ring-primary ring-offset-2 ring-offset-white transition-all dark:ring-primary-light dark:ring-offset-card"
          aria-label="승리 팀 로고"
        >
          <ScheduleTeamLogo team={team} />
        </div>
        <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1 text-12 font-black text-white shadow-sm">
          승
        </span>
      </div>
    );
  }

  return (
    <div className="relative shrink-0">
      {/* 승리 팀 로고와 같은 여백을 두어 양 팀 이름 줄이 어긋나지 않게 한다. */}
      <div className="rounded-full p-1">
        <ScheduleTeamLogo team={team} />
      </div>
    </div>
  );
};

const getStatusToneClass = (tone: PredictionScheduleStatusTone) => {
  if (tone === 'live') {
    return 'text-rose-700 dark:text-rose-200';
  }
  if (tone === 'closed') {
    return 'text-slate-700 dark:text-white';
  }
  if (tone === 'unavailable') {
    return 'text-amber-700 dark:text-amber-200';
  }
  return 'text-blue-600 dark:text-sky-300';
};

const PREDICTION_SCHEDULE_INITIAL_RECT = { width: 920, height: 640 };

const getCompactDateLabel = (dateKey: string) => {
  const date = parsePredictionScheduleDateKey(dateKey);
  if (!date) {
    return formatDate(dateKey);
  }

  const weekday = ['일', '월', '화', '수', '목', '금', '토'][date.getDay()];
  return `${date.getMonth() + 1}.${date.getDate()}(${weekday})`;
};

export default function PredictionMatchPreviewTab({
  currentDateGames,
  currentDate,
  nearestNavigationDate,
  isToday,
  onEnterMatchDetail,
  onGoToDate,
  onNearestNavigation,
}: PredictionMatchPreviewTabProps) {
  const selectedDateButtonRef = useRef<HTMLButtonElement | null>(null);
  const matchListScrollRef = useRef<HTMLDivElement | null>(null);
  const currentDateKey = formatPredictionScheduleDateKey(parsePredictionScheduleDateKey(currentDate) || new Date());
  const monthTitle = getPredictionScheduleMonthTitle(currentDate);
  const currentTime = useCurrentTime(60_000);
  const dateRailItems = useMemo(() => buildPredictionScheduleDateRail(currentDate), [currentDate]);
  const rowViewModels = useMemo(
    () => currentDateGames.map((game) => ({
      game,
      viewModel: buildPredictionScheduleRowViewModel(game, currentDate, currentTime),
    })),
    [currentDateGames, currentDate, currentTime],
  );

  // Each row has team, status, action, and mobile stadium metadata.
  // Only a first guess: rows are measured, since mobile rows are taller than desktop ones.
  const ESTIMATED_ROW_HEIGHT = 144;
  const rowVirtualizer = useVirtualizer({
    count: rowViewModels.length,
    getScrollElement: () => matchListScrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    initialRect: PREDICTION_SCHEDULE_INITIAL_RECT,
    overscan: 3,
  });
  const isPointerPressRef = useRef(false);
  const virtualRows = rowVirtualizer.getVirtualItems();
  const renderedRows = virtualRows.length > 0
    ? virtualRows
    : rowViewModels.map((_, index) => ({
      index,
      start: index * ESTIMATED_ROW_HEIGHT,
    }));

  useEffect(() => {
    selectedDateButtonRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'center',
    });
  }, [currentDateKey]);

  const handleMonthMove = (monthOffset: number) => {
    onGoToDate(resolvePredictionScheduleMonthDate(currentDate, monthOffset));
  };

  const handleDateInputChange = (value: string) => {
    if (parsePredictionScheduleDateKey(value)) {
      onGoToDate(value);
    }
  };

  return (
    <div className="w-full font-sans" data-testid="prediction-schedule-preview">
      <div
        data-testid="prediction-schedule-toolbar"
        className="mb-4 text-slate-900 dark:text-white"
      >
        <p className="font-bold text-slate-950 dark:text-white md:hidden">
          {getCompactDateLabel(currentDateKey)}
        </p>

        <div className="hidden flex-wrap items-center justify-center gap-2 md:flex sm:gap-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="prediction-schedule-today-btn"
            className="h-11 rounded-full border-slate-200 bg-white px-4 text-15 font-bold text-slate-500 shadow-sm hover:bg-slate-50 dark:border-border dark:bg-card dark:text-white sm:px-5"
            onClick={() => onGoToDate(getPredictionScheduleTodayKey())}
          >
            최근
          </Button>
          <button
            type="button"
            aria-label="이전 달 보기"
            data-testid="prediction-schedule-month-prev"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white hover:shadow-sm dark:text-white dark:hover:bg-input/50"
            onClick={() => handleMonthMove(-1)}
          >
            <PredictionChevronLeftIcon className="h-6 w-6 sm:h-7 sm:w-7" />
          </button>
          <p
            key={monthTitle}
            data-testid="prediction-schedule-month-title"
            className="min-w-[8.5rem] animate-fade-in-up text-center text-[2.35rem] font-black leading-none tracking-normal text-slate-900 motion-reduce:animate-none dark:text-white sm:min-w-[10.5rem] sm:text-5xl"
          >
            {monthTitle}
          </p>
          <button
            type="button"
            aria-label="다음 달 보기"
            data-testid="prediction-schedule-month-next"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white hover:shadow-sm dark:text-white dark:hover:bg-input/50"
            onClick={() => handleMonthMove(1)}
          >
            <PredictionChevronRightIcon className="h-6 w-6 sm:h-7 sm:w-7" />
          </button>
          <label className="relative inline-flex h-11 cursor-pointer items-center justify-center overflow-hidden rounded-full px-3 text-slate-700 transition-colors hover:bg-white hover:shadow-sm dark:text-white dark:hover:bg-input/50 sm:px-4">
            <span className="sr-only">날짜 선택</span>
            <PredictionCalendarDaysIcon className="h-6 w-6" />
            <input
              type="date"
              value={currentDateKey}
              aria-label="경기 날짜 선택"
              data-testid="prediction-schedule-date-input"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(event) => handleDateInputChange(event.target.value)}
            />
          </label>
        </div>
      </div>

      <div className="relative -mx-4 mb-8 hidden sm:-mx-6 md:block">
        <div
          data-testid="prediction-schedule-date-rail"
          className="overflow-x-auto px-4 sm:px-6"
        >
          <div className="flex min-w-[60rem] items-end justify-between gap-5 border-b border-slate-200 dark:border-border">
            {dateRailItems.map((item) => (
              <button
                key={item.date}
                ref={item.isSelected ? selectedDateButtonRef : undefined}
                type="button"
                data-testid="prediction-schedule-date-button"
                data-date={item.date}
                aria-pressed={item.isSelected}
                aria-label={`${item.date} 경기 일정 보기`}
                className={`min-h-11 min-w-[4.85rem] border-b-[5px] px-2 pb-3 text-center transition-[border-color,color,transform] duration-200 ease-out motion-reduce:transition-none ${
                  item.isSelected
                    ? '-translate-y-1 border-blue-500 text-blue-500 motion-reduce:translate-y-0'
                    : 'border-transparent text-slate-800 hover:border-slate-300 hover:text-slate-950 dark:text-white dark:hover:border-gray-500'
                }`}
                onClick={() => onGoToDate(item.date)}
              >
                <span className={`block text-body font-black ${item.isToday ? 'text-blue-500' : ''}`}>
                  {item.isToday ? '오늘' : item.weekday}
                </span>
                <span className="mt-1 block text-3xl font-black leading-none">
                  {item.day}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div
          aria-hidden="true"
          data-testid="prediction-schedule-date-rail-fade"
          className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background via-background/90 to-transparent dark:from-background dark:via-background/90"
        />
      </div>

      <Card
        className={`${PREDICTION_SURFACE_CARD_CLASS} gap-0 overflow-hidden rounded-2xl text-slate-900 dark:text-white sm:gap-0`}
        data-testid="prediction-match-preview-root"
      >
        <div className="flex min-h-[4.5rem] flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 px-4 dark:border-border sm:px-7">
          <div>
            <h2 className="text-xl font-black tracking-normal sm:text-2xl">KBO리그</h2>
            <p className="mt-1 text-12 font-bold text-slate-500 dark:text-white/60 md:hidden">
              좌우 스와이프로 날짜 이동
            </p>
          </div>
          <span className={`${PREDICTION_SOFT_CHIP_CLASS} rounded-md px-2 py-0.5 text-12 font-semibold tabular-nums`}>
            {currentDateGames.length}경기
          </span>
        </div>

        {currentDateGames.length > 0 ? (
          <div className="relative">
            <div
              ref={matchListScrollRef}
              className="overflow-x-hidden overflow-y-auto lg:max-h-[40rem] lg:overflow-x-auto"
              data-testid="prediction-schedule-match-list"
              tabIndex={0}
              aria-label="경기 일정 가로 스크롤 영역"
            >
              {/* Virtual container: total height drives the scrollbar */}
              <div
                className="relative min-w-0 lg:min-w-[920px] lg:pr-16"
                style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
              >
                {renderedRows.map((virtualItem) => {
                  const { game, viewModel } = rowViewModels[virtualItem.index];
                  const compactScoreLabel = viewModel.status.scoreLabel?.replace(/\s+/g, '') || '';

                  return (
                    <div
                      key={game.gameId}
                      ref={rowVirtualizer.measureElement}
                      data-index={virtualItem.index}
                      className="prediction-schedule-row-host"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualItem.start}px)`,
                      }}
                    >
                      {/* Divider between rows */}
                      {virtualItem.index > 0 && (
                        <div className="border-t border-slate-200 dark:border-border" />
                      )}
                      <div
                        data-testid="prediction-schedule-match-row"
                        data-game-id={game.gameId}
                        aria-label={viewModel.ariaLabel}
                        className="prediction-schedule-row grid min-h-28 animate-fade-in-up transition-colors grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-x-1 gap-y-2.5 px-2 py-3 motion-reduce:animate-none sm:grid-cols-[4.25rem_minmax(0,1fr)_4.25rem] sm:gap-3 sm:px-4 lg:grid-cols-[5rem_minmax(8rem,10rem)_minmax(28rem,1fr)_11rem] lg:gap-4 lg:px-6 lg:py-4 lg:hover:bg-muted/40 dark:lg:hover:bg-input/20"
                      >
                        <div className="prediction-schedule-time min-w-0 lg:hidden">
                          <p className="text-center text-13 font-black leading-tight tabular-nums text-slate-900 dark:text-white sm:text-15">
                            {viewModel.startTimeLabel}
                          </p>
                        </div>
                        <div className="hidden text-lg font-black tabular-nums text-slate-900 dark:text-white lg:block">
                          {viewModel.startTimeLabel}
                        </div>
                        <div className="hidden min-w-0 whitespace-normal break-keep text-body font-bold leading-snug text-slate-500 dark:text-white lg:block">
                          {viewModel.stadiumLabel}
                        </div>
                        <div
                          className="prediction-schedule-matchup grid min-w-0 grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_3.25rem_minmax(0,1fr)] sm:gap-2 lg:grid-cols-[minmax(10rem,1fr)_6.25rem_minmax(10rem,1fr)] lg:gap-3"
                          data-testid="prediction-schedule-matchup"
                        >
                          {/* 모바일은 양 팀 모두 로고, 팀명, 투수 순서로 쌓고, sm 부터는 로고가 가운데를 향하도록 좌우를 뒤집는다. */}
                          <div className="flex min-w-0 flex-col items-center gap-1 sm:min-h-14 sm:flex-row-reverse sm:gap-2 lg:gap-3">
                            {renderScheduleTeamLogo(viewModel.awayTeam.rawName, 'away', viewModel.winnerSide)}
                            <div className="w-full min-w-0 text-center sm:w-auto sm:text-right">
                              <p
                                className="truncate text-15 font-black leading-tight text-slate-900 dark:text-white lg:text-xl"
                                aria-label={viewModel.awayTeam.fullName}
                              >
                                {viewModel.awayTeam.shortName}
                              </p>
                              <p className="mt-0.5 truncate text-12 font-medium leading-tight text-muted-foreground lg:text-body">
                                {viewModel.awayTeam.pitcherName}
                              </p>
                            </div>
                          </div>
                          <div className={`text-center text-12 font-black sm:text-sm lg:text-lg ${getStatusToneClass(viewModel.status.tone)}`}>
                            {viewModel.status.hasScore ? (
                              <span
                                className="inline-flex min-w-10 items-center justify-center rounded-lg bg-muted px-0.5 py-1 text-foreground tabular-nums sm:min-w-[3.25rem] sm:px-2 lg:min-w-[5.5rem] lg:rounded-md lg:px-3 lg:py-1.5"
                                aria-label={`${viewModel.status.label} ${viewModel.status.scoreLabel}`}
                              >
                                <span className="lg:hidden">{compactScoreLabel}</span>
                                <span className="hidden lg:inline">{viewModel.status.scoreLabel}</span>
                              </span>
                            ) : (
                              <span className="inline-flex min-w-10 items-center justify-center break-keep rounded-lg bg-muted px-0.5 py-1 leading-tight lg:rounded-md lg:px-4 lg:py-1.5 lg:text-base">
                                {viewModel.status.label}
                              </span>
                            )}
                          </div>
                          <div className="flex min-w-0 flex-col items-center gap-1 sm:min-h-14 sm:flex-row sm:gap-2 lg:gap-3">
                            {renderScheduleTeamLogo(viewModel.homeTeam.rawName, 'home', viewModel.winnerSide)}
                            <div className="w-full min-w-0 text-center sm:w-auto sm:text-left">
                              <p
                                className="flex min-w-0 items-center justify-center text-15 font-black leading-tight text-slate-900 dark:text-white sm:justify-start lg:text-xl"
                                aria-label={viewModel.homeTeam.fullName}
                              >
                                <span className="prediction-schedule-home-name relative inline-flex min-w-0 max-w-full items-center sm:gap-1.5">
                                  <span className="truncate">{viewModel.homeTeam.shortName}</span>
                                  {/* 모바일에서는 팀명이 로고 바로 아래 중앙에 오도록 배지를 흐름에서 뺀다. */}
                                  <span className="prediction-schedule-home-badge absolute left-full ml-0.5 shrink-0 rounded border border-border bg-card px-1 text-12 font-semibold leading-4 text-muted-foreground sm:static sm:ml-0 lg:px-1.5 lg:leading-5">
                                    홈
                                  </span>
                                </span>
                              </p>
                              <p className="mt-0.5 truncate text-12 font-medium leading-tight text-muted-foreground lg:text-body">
                                {viewModel.homeTeam.pitcherName}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="prediction-schedule-action sticky right-0 z-20 flex justify-end bg-white pl-1 dark:bg-card lg:static lg:bg-transparent lg:pl-0">
                          {viewModel.canEnterDetail ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              data-testid="prediction-match-enter-detail-btn"
                              className="h-11 min-h-11 min-w-11 scroll-mb-[136px] rounded-lg border-slate-200 bg-white px-2 text-12 font-black text-primary sm:px-3 sm:text-caption lg:h-10 lg:min-h-10 lg:min-w-[4.5rem] lg:px-4 lg:text-body dark:border-border dark:bg-card dark:text-primary-light dark:hover:bg-input/50 hover:bg-muted"
                              onPointerDown={() => {
                                isPointerPressRef.current = true;
                              }}
                              onPointerUp={() => {
                                isPointerPressRef.current = false;
                              }}
                              onBlur={() => {
                                isPointerPressRef.current = false;
                              }}
                              onFocus={(event) => {
                                // 누르는 도중에 스크롤하면 손을 뗄 때 단추가 자리를 벗어나 클릭이 사라진다.
                                if (isPointerPressRef.current) return;
                                const action = event.currentTarget;
                                const keepActionVisible = () => {
                                  if (!action.isConnected || document.activeElement !== action) return;
                                  const navigation = document.querySelector<HTMLElement>('[data-testid="prediction-mobile-bottom-nav"]');
                                  const header = document.querySelector<HTMLElement>('[data-testid="navbar-capsule"]');
                                  const navigationRect = navigation?.getBoundingClientRect();
                                  const headerRect = header?.getBoundingClientRect();
                                  const headerBottom = headerRect?.height ? Math.max(0, headerRect.bottom) : 0;
                                  const actionRect = action.getBoundingClientRect();
                                  const visibleTop = headerBottom + 8;
                                  const visibleBottom = navigationRect?.height && navigationRect.top < window.innerHeight
                                    ? Math.max(0, navigationRect.top) - 8
                                    : window.innerHeight - 8;

                                  if (actionRect.top < visibleTop || actionRect.bottom > visibleBottom) {
                                    const offset = actionRect.top < visibleTop
                                      ? actionRect.top - visibleTop
                                      : actionRect.bottom - visibleBottom;
                                    const targetScrollTop = Math.max(0, window.scrollY + offset);
                                    const root = document.documentElement;
                                    const previousScrollBehavior = root.style.scrollBehavior;
                                    root.style.scrollBehavior = 'auto';
                                    if (document.scrollingElement) {
                                      document.scrollingElement.scrollTop = targetScrollTop;
                                    }
                                    window.scrollTo({ top: targetScrollTop, left: 0, behavior: 'auto' });
                                    window.requestAnimationFrame(() => {
                                      root.style.scrollBehavior = previousScrollBehavior;
                                    });
                                  }
                                };

                                keepActionVisible();
                                window.requestAnimationFrame(keepActionVisible);
                              }}
                              onClick={() => onEnterMatchDetail(game)}
                            >
                              전력
                            </Button>
                          ) : null}
                        </div>
                        <div
                          data-testid="prediction-schedule-stadium-meta"
                          className="prediction-schedule-stadium col-span-3 min-w-0 whitespace-normal break-keep rounded-lg border border-border/60 bg-muted/60 px-3 py-1.5 text-center text-12 font-medium leading-snug text-muted-foreground sm:text-13 lg:hidden"
                        >
                          {viewModel.stadiumLabel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className={`${PREDICTION_BRAND_GRADIENT_CLASS} relative flex min-h-[15rem] flex-col items-center justify-start overflow-hidden px-5 py-7 text-center sm:min-h-[18rem] sm:justify-center sm:py-10`}>
            <svg viewBox="0 0 400 220" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              <path d="M200 210 L80 120 L200 30 L320 120 Z" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="1.5" />
              <path d="M30 230 A200 200 0 0 1 370 230" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="1.5" />
            </svg>
            <PredictionTrendingUpIcon className="relative mb-3 h-7 w-7 text-white/80 sm:mb-4 sm:h-8 sm:w-8" />
            <p className="relative mb-2 text-13 font-semibold tabular-nums text-white/80">
              {formatDate(currentDate)}
            </p>
            <h3 className="relative mb-2 break-keep text-20 font-black tracking-normal text-white">
              {isToday ? '오늘은 그라운드가 쉬는 날이에요' : '예정된 경기 일정이 없습니다'}
            </h3>
            <p className="relative max-w-md text-13 font-medium leading-relaxed text-white/75 sm:text-body">
              {nearestNavigationDate
                ? `가장 가까운 경기일은 ${formatDate(nearestNavigationDate.date)}입니다. ${nearestNavigationDate.isPast ? '이전' : '다음'} 날짜로 이동해 확인해보세요.`
                : '다른 날짜를 확인해보세요.'}
            </p>
            {nearestNavigationDate ? (
              <Button
                type="button"
                variant="outline"
                data-testid="prediction-empty-nearest-date-btn"
                className="relative mt-5 min-h-11 w-full max-w-xs border-0 bg-white text-primary-dark shadow-sm hover:bg-white/90"
                onClick={onNearestNavigation}
              >
                {nearestNavigationDate.isPast ? '이전 경기 결과 보기' : '다음 경기 예측하러 가기'}
              </Button>
            ) : null}
          </div>
        )}
      </Card>

    </div>
  );
}
