import { lazy, Suspense, startTransition, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Card } from '../ui/card';
import { Toaster } from '../ui/sonner';
import { useAuthProfileSnapshot, useAuthSession } from '../../store/authStore';
import {
  PredictionChevronLeftIcon,
  PredictionCoinsIcon,
  PredictionGamepadIcon,
  PredictionLineChartIcon,
  PredictionLoaderIcon,
} from './PredictionShellIcons';
import { buildPredictionListPath } from '../../utils/predictionDeepLink';
import { scheduleAfterNextPaint } from '../../utils/afterNextPaint';
import { schedulePredictionPostPaintIdleWork } from '../../utils/predictionDeferredWork';
import PredictionLoadingView from './PredictionLoadingView';

const AppQueryProvider = lazy(() => import('../layout/AppQueryProvider'));
const PredictionMatchRuntime = lazy(() => import('./PredictionMatchRuntime'));
const PredictionMobileScheduleActions = lazy(() => import('./PredictionMobileScheduleActions'));
const loadPredictionRankingTab = () => import('./PredictionRankingTab');
const loadPredictionAnimatedSections = () => import('./PredictionAnimatedSections');
const loadRankingPrediction = () => import('./RankingPrediction');
const loadPredictionStatsPanel = () => import('./PredictionStatsPanel');

const PredictionRankingTab = lazy(loadPredictionRankingTab);
const PredictionAnimatedSections = lazy(loadPredictionAnimatedSections);
const PREDICTION_RANKING_PRELOAD_DELAY_MS = 2500;
const predictionTabs = [
  { id: 'match', label: '승부예측' },
  { id: 'ranking', label: '순위예측' },
] as const;

export function preloadPredictionRankingTabResources(includeUserStats: boolean) {
  void loadPredictionAnimatedSections();
  void loadPredictionRankingTab();
  void loadRankingPrediction();

  if (includeUserStats) {
    void loadPredictionStatsPanel();
  }
}

export function getPredictionTabActivationState(
  nextTab: 'match' | 'ranking',
  previousVisitedRankingTab: boolean,
  previousRankingFeatureReady: boolean,
) {
  const activateRanking = nextTab === 'ranking';
  return {
    hasVisitedRankingTab: previousVisitedRankingTab || activateRanking,
    rankingFeatureReady: previousRankingFeatureReady || activateRanking,
  };
}

export function getInitialPredictionTab(tabParam: string | null): 'match' | 'ranking' {
  return tabParam === 'ranking' ? 'ranking' : 'match';
}

export function getPredictionOtherGamesLinkState(dateParam: string | null) {
  const date = dateParam?.trim() || '';
  return {
    date,
    path: buildPredictionListPath({ date }),
  };
}

export function PredictionSectionLoading({ ranking = false }: { ranking?: boolean } = {}) {
  return (
    <Card data-testid="prediction-section-loading" className={`rounded-2xl border border-border bg-card text-center shadow-sm dark:shadow-md ${ranking ? 'p-6' : 'relative mb-4 p-4'}`}>
      <div className="inline-flex items-center gap-2 text-body font-bold text-muted-foreground">
        <PredictionLoaderIcon className="h-4 w-4 animate-spin" />
        {ranking ? '순위 예측 화면을 준비하고 있습니다.' : '경기 화면을 준비하고 있습니다.'}
      </div>
      <div
        aria-hidden="true"
        className={`mx-auto mt-3 h-2 animate-pulse rounded-full bg-slate-200 motion-reduce:animate-none dark:bg-white/10 ${ranking ? 'w-36' : 'w-32'}`}
      />
    </Card>
  );
}

export interface PredictionRuntimeProps {
  visualQaPhase?: 'fallback' | 'resolved';
  visualQaRuntimeOverride?: ReactNode;
}

export default function PredictionRuntime({
  visualQaPhase: requestedVisualQaPhase,
  visualQaRuntimeOverride: visualQaRuntimeOverrideProp,
}: PredictionRuntimeProps = {}) {
  const visualQaPhase = import.meta.env.PROD === true ? undefined : requestedVisualQaPhase;
  const visualQaRuntimeOverride = import.meta.env.PROD === true ? undefined : visualQaRuntimeOverrideProp;
  if (visualQaPhase === 'fallback') {
    return <div data-testid="prediction-runtime-fallback">예측 화면을 불러오는 중입니다.</div>;
  }
  if (visualQaPhase === 'resolved' && visualQaRuntimeOverride) {
    return <>{visualQaRuntimeOverride}</>;
  }

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'match' | 'ranking'>(
    () => getInitialPredictionTab(searchParams.get('tab'))
  );
  const [contentTab, setContentTab] = useState<'match' | 'ranking'>('match');
  const [hasVisitedRankingTab, setHasVisitedRankingTab] = useState(false);
  const [rankingFeatureReady, setRankingFeatureReady] = useState(false);
  const { isLoggedIn } = useAuthSession();
  const { userCheerPoints = 0 } = useAuthProfileSnapshot();
  const { date: otherGamesDate, path: otherGamesPath } = getPredictionOtherGamesLinkState(
    searchParams.get('date')
  );

  useEffect(() => {
    let cancelRankingPreload: (() => void) | undefined;
    const rankingPreloadTimeoutId = globalThis.setTimeout(() => {
      cancelRankingPreload = schedulePredictionPostPaintIdleWork(() => {
        preloadPredictionRankingTabResources(isLoggedIn);
      });
    }, PREDICTION_RANKING_PRELOAD_DELAY_MS);

    return () => {
      globalThis.clearTimeout(rankingPreloadTimeoutId);
      cancelRankingPreload?.();
    };
  }, [isLoggedIn]);

  const handleTabChange = (nextTab: 'match' | 'ranking') => {
    setActiveTab(nextTab);
  };

  useEffect(() => {
    if (activeTab === contentTab) {
      return undefined;
    }

    return scheduleAfterNextPaint(() => {
      startTransition(() => {
        setContentTab(activeTab);
        const nextState = getPredictionTabActivationState(
          activeTab,
          hasVisitedRankingTab,
          rankingFeatureReady,
        );

        if (nextState.hasVisitedRankingTab !== hasVisitedRankingTab) {
          setHasVisitedRankingTab(nextState.hasVisitedRankingTab);
        }
        if (nextState.rankingFeatureReady !== rankingFeatureReady) {
          setRankingFeatureReady(nextState.rankingFeatureReady);
        }
      });
    });
  }, [activeTab, contentTab, hasVisitedRankingTab, rankingFeatureReady]);

  const matchChildren = (
    <Suspense fallback={<PredictionSectionLoading />}>
      <PredictionMatchRuntime />
    </Suspense>
  );

  const rankingFallback = <PredictionSectionLoading ranking />;
  const rankingChildren = rankingFeatureReady ? (
    <Suspense fallback={rankingFallback}>
      <PredictionRankingTab isLoggedIn={isLoggedIn} />
    </Suspense>
  ) : rankingFallback;

  const shouldRenderAnimatedSections = contentTab === 'ranking' || hasVisitedRankingTab;

  return (
    <div className="min-h-screen bg-secondary/40 font-sans transition-colors duration-200 dark:bg-background">
      <Toaster position="top-right" />
      <Suspense fallback={null}>
        <PredictionMobileScheduleActions
          isMatchTab={activeTab === 'match'}
          onMatchTab={() => handleTabChange('match')}
        />
      </Suspense>
      <div className="mx-auto max-w-7xl px-[16px] pb-5 pt-4 sm:px-6 sm:pt-5 lg:px-8">
        <div className="mb-4 overflow-hidden rounded-2xl border border-border/80 bg-card px-4 pb-4 pt-5 shadow-sm sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 text-primary dark:bg-primary/25 dark:text-primary-light">
                <PredictionLineChartIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                {/* 페이지 최상위 제목. 화면에 보이는 "전력분석실"은 h2 로 두어 아래 탭 제목 단계를 그대로 유지한다. */}
                <h1 className="sr-only">KBO 승부 예측 · 전력분석실</h1>
                <span className="block text-12 font-semibold text-muted-foreground">
                  ANALYSIS LAB
                </span>
                <h2 className="break-keep text-xl font-extrabold leading-tight tracking-normal text-foreground sm:text-2xl">전력분석실</h2>
              </div>
            </div>
            <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
              <Link
                to="/leaderboard"
                aria-label="랭킹 보기"
                className="group flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border/80 bg-muted/70 px-3 text-foreground transition-colors hover:bg-muted dark:hover:bg-input/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PredictionGamepadIcon className="h-4 w-4" />
                <span className="whitespace-nowrap text-13 font-extrabold">랭킹</span>
              </Link>
              {isLoggedIn ? (
                <div className="flex h-10 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-primary dark:bg-primary/25 dark:text-primary-light">
                  <PredictionCoinsIcon className="h-4 w-4" />
                  <span className="text-13 font-extrabold tabular-nums">
                    {userCheerPoints.toLocaleString()} P
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {isLoggedIn ? (
            <div className="mt-3 flex items-center gap-2">
              <Link
                to="/mypage"
                className="inline-flex min-h-11 min-w-0 flex-1 items-center truncate rounded-lg text-12 font-bold leading-relaxed text-primary underline-offset-4 hover:underline dark:text-primary-light sm:text-13"
              >
                📸 다이어리 시야 사진 공유 → 리더보드 +50P
              </Link>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2 justify-between sm:flex-nowrap sm:overflow-visible">
            <div
              className="relative flex shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/70 p-1"
              data-vqa-overlap="allowed"
            >
              <span
                className="pointer-events-none absolute bottom-1 left-1 top-1 z-0 w-[calc(50%-0.25rem)] rounded-lg bg-primary shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                style={{ transform: activeTab === 'match' ? 'translateX(0)' : 'translateX(100%)' }}
              />
              {predictionTabs.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  data-testid={`prediction-tab-${id}`}
                  aria-pressed={activeTab === id}
                  className={`relative z-10 min-h-11 flex-1 rounded-lg px-4 py-1.5 text-13 font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-body ${
                    activeTab === id ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="relative z-10">{label}</span>
                </button>
              ))}
            </div>
            <span className="hidden flex-1 sm:block" />
            <Link
              to={otherGamesPath}
              data-testid="prediction-other-games-link"
              aria-label={`${otherGamesDate || '선택 날짜'} 다른 경기 조회`}
              className="inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-xl border border-border bg-background px-3 py-1.5 text-13 font-semibold text-foreground transition-colors hover:bg-muted dark:hover:bg-input/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PredictionChevronLeftIcon className="h-3.5 w-3.5" />
              <span>다른 경기 조회</span>
            </Link>
          </div>
        </div>

        <Suspense fallback={<PredictionLoadingView topNotice={null} />}>
          <AppQueryProvider>
            {shouldRenderAnimatedSections ? (
              <Suspense fallback={contentTab === 'match' ? matchChildren : rankingChildren}>
                <PredictionAnimatedSections
                  activeTab={contentTab}
                  topNotice={null}
                  matchChildren={matchChildren}
                  rankingChildren={rankingChildren}
                />
              </Suspense>
            ) : (
              contentTab === 'match' ? matchChildren : rankingChildren
            )}
          </AppQueryProvider>
        </Suspense>
      </div>
    </div>
  );
}
