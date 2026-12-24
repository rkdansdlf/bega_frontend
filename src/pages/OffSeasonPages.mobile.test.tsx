import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaticRouter } from 'react-router-dom';

import type { Ranking } from '../types/home';
import { resolveOffseasonSeasonContext } from '../utils/offseasonSeason';
import type { OffseasonMovement } from '../components/offseason/offseasonListTypes';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp') || url.endsWith('.svg')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/visual-qa-offseason-asset.png";',
      };
    }

    return nextLoad(url, context);
  },
});

const [
  { default: OffSeasonHome },
  { default: OffSeasonHomePage },
  { default: OffSeasonHomePrimaryRuntime },
  { default: OffSeasonHomeNewsRuntime },
  { default: OffSeasonHomeHighlightsRuntime },
  { default: OffSeasonList },
  { default: OffSeasonListPage },
  { OffseasonListContentRuntime },
  { OffseasonMobileCards },
  { OffseasonInsightsPanel },
  { OffseasonPill, OffseasonSectionPill },
] = await Promise.all([
  import('../components/offseason/OffSeasonHome'),
  import('./OffSeasonHomePage'),
  import('../components/offseason/OffSeasonHomePrimaryRuntime'),
  import('../components/offseason/OffSeasonHomeNewsRuntime'),
  import('../components/offseason/OffSeasonHomeHighlightsRuntime'),
  import('../components/offseason/OffSeasonList'),
  import('./OffSeasonListPage'),
  import('../components/offseason/OffseasonListContentRuntime'),
  import('../components/offseason/OffseasonMobileCards'),
  import('../components/offseason/OffseasonInsightsPanel'),
  import('../components/offseason/offseasonUi'),
]);

const visualQaMovement = (overrides: Partial<OffseasonMovement> = {}): OffseasonMovement => ({
  id: 901,
  date: '2026-01-15',
  section: 'VISUAL_QA_SECTION',
  team: 'VISUAL_QA_TEAM',
  player: 'VISUAL QA 테스트 선수',
  summary: '모바일 레이아웃 검증용 비생산 mock 요약입니다.',
  remarks: '모바일 레이아웃 검증용 비생산 mock 메모입니다.',
  contractTerm: 'VISUAL QA 계약 기간',
  contractValue: 'VISUAL QA 계약 규모',
  optionDetails: 'VISUAL QA 옵션',
  counterpartyTeam: 'VISUAL_QA_COUNTERPARTY',
  counterpartyDetails: 'VISUAL QA 반대급부',
  sourceLabel: 'VISUAL QA 내부 mock',
  sourceUrl: '',
  announcedAt: '2026-01-15T09:00:00Z',
  isBigEvent: true,
  estimatedAmount: 0,
  displayAmount: '비생산 mock 금액',
  ...overrides,
});

const visualQaRanking: Ranking = {
  rank: 1,
  teamId: 'VISUAL_QA_TEAM',
  teamName: 'VISUAL QA 테스트 구단',
  wins: 1,
  losses: 0,
  draws: 0,
  winRate: '1.000',
  games: 1,
};

const renderAt = (
  component: ComponentType<Record<string, unknown>>,
  props: Record<string, unknown>,
  location = '/offseason',
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const html = renderToStaticMarkup(createElement(
    QueryClientProvider,
    { client: queryClient },
    createElement(
      StaticRouter,
      { location },
      createElement(component, props),
    ),
  ));
  queryClient.clear();
  return html;
};

test('offseason page wrappers expose deterministic mobile fallback states', () => {
  const homeHtml = renderAt(
    OffSeasonHomePage as ComponentType<Record<string, unknown>>,
    { visualQaStateOverride: { phase: 'fallback' } },
  );
  const listHtml = renderAt(
    OffSeasonListPage as ComponentType<Record<string, unknown>>,
    { visualQaStateOverride: { phase: 'fallback' } },
    '/offseason/list',
  );

  assert.match(homeHtml, /data-testid="offseason-home-page-fallback"/);
  assert.match(listHtml, /data-testid="offseason-list-page-fallback"/);
});

test('offseason home owns deterministic query states and never renders a negative D-day', () => {
  const loadingHtml = renderAt(
    OffSeasonHome as ComponentType<Record<string, unknown>>,
    { visualQaStateOverride: { phase: 'loading', isLargeScreen: false } },
  );
  assert.match(loadingHtml, /data-testid="offseason-home-runtime"/);

  const startedHtml = renderAt(
    OffSeasonHomePrimaryRuntime as ComponentType<Record<string, unknown>>,
    {
      isLoading: false,
      daysUntilOpening: -152,
      statusDateLabel: '2026. 8. 27.',
      movementsCount: 1,
      bigEvents: [visualQaMovement()],
      awards: [],
      rankings: [visualQaRanking],
      isLargeScreen: false,
      getTeamName: (team: string) => team,
      formatRemarks: (remarks: string) => remarks,
      onNavigateHome: () => {},
      onNavigateList: () => {},
    },
  );
  assert.match(startedHtml, /시즌 진행 중/);
  assert.doesNotMatch(startedHtml, /D--152/);
});

test('offseason home shows an unconfirmed opening day as 미정 instead of a fabricated date or season status', () => {
  const html = renderAt(
    OffSeasonHomePrimaryRuntime as ComponentType<Record<string, unknown>>,
    {
      isLoading: false,
      daysUntilOpening: null,
      openingDateLabel: null,
      completedSeasonYear: 2026,
      upcomingSeasonYear: 2027,
      stoveLeagueLabel: '2026-27 스토브리그',
      statusDateLabel: '2026. 12. 14.',
      movementsCount: 0,
      bigEvents: [],
      awards: [],
      rankings: [],
      isLargeScreen: false,
      getTeamName: (team: string) => team,
      formatRemarks: (remarks: string) => remarks,
      onNavigateHome: () => {},
      onNavigateList: () => {},
    },
  );

  assert.match(html, /2026-27 스토브리그/);
  assert.match(html, /2027 시즌 개막까지/);
  assert.match(html, /개막일 미정/);
  assert.doesNotMatch(html, /시즌 진행 중|D-\d|2025-26|2026년 3월 28일/);
});

test('offseason home replaces unverified award and postseason claims with a manual-data state', () => {
  const html = renderAt(
    OffSeasonHomeHighlightsRuntime as unknown as ComponentType<Record<string, unknown>>,
    {
      awards: [{ award: 'QA_ONLY', playerName: 'QA_ONLY', team: 'QA_ONLY', stats: 'QA_ONLY' }],
      rankings: [visualQaRanking],
      isLargeScreen: false,
      manualDataRequired: true,
    },
  );

  assert.match(html, /data-testid="offseason-manual-data-required"/);
  assert.match(html, /요청한 시즌 결과는 아직 준비되지 않았습니다/);
  assert.match(html, /운영자가 검증된 내부 자료를 제공하면 다시 표시됩니다/);
  assert.doesNotMatch(html, /시상식 결과|2025 포스트시즌 결과|최종 순위|QA_ONLY|V3/);
});

const renderHighlightsForSeason = (completedSeasonYear: number | undefined, isLargeScreen: boolean) => renderAt(
  OffSeasonHomeHighlightsRuntime as unknown as ComponentType<Record<string, unknown>>,
  {
    awards: [{ award: 'QA_AWARD', playerName: 'QA_PLAYER', team: 'QA_TEAM', stats: 'QA_STATS' }],
    rankings: [visualQaRanking],
    isLargeScreen,
    completedSeasonYear,
  },
);

for (const [layout, isLargeScreen] of [['mobile', false], ['desktop', true]] as const) {
  test(`offseason home shows the ${layout} postseason bracket for the season it belongs to`, () => {
    const html = renderHighlightsForSeason(2025, isLargeScreen);

    assert.match(html, /2025 포스트시즌 결과/);
    assert.match(html, /와일드카드/);
    assert.match(html, /한국시리즈/);
    assert.doesNotMatch(html, /data-testid="offseason-postseason-unavailable"/);
    // The championship count has no verified internal source.
    assert.doesNotMatch(html, /V\d/);
  });

  test(`offseason home never shows the ${layout} postseason bracket under another season`, () => {
    for (const seasonYear of [2024, 2026, 2027, undefined]) {
      const html = renderHighlightsForSeason(seasonYear, isLargeScreen);

      assert.match(html, /data-testid="offseason-postseason-unavailable"/);
      assert.match(html, /포스트시즌 결과는 아직 준비되지 않았습니다/);
      assert.doesNotMatch(html, /와일드카드|플레이오프|한국시리즈|V3|>(?:NC|삼성|SSG|한화|LG)</);
      // Awards and standings are fetched per season, so they stay visible.
      assert.match(html, /시상식 결과/);
      assert.match(html, /QA_PLAYER/);
      assert.match(html, /최종 순위/);
      assert.match(html, /VISUAL QA 테스트 구단/);
    }
  });
}

test('the postseason bracket disappears when the KST season boundary passes', () => {
  const renderOn = (date: string) => renderHighlightsForSeason(
    resolveOffseasonSeasonContext(new Date(date)).completedSeasonYear,
    false,
  );

  assert.match(renderOn('2026-10-31T23:59:59+09:00'), /와일드카드/);
  assert.match(renderOn('2026-11-01T00:00:00+09:00'), /data-testid="offseason-postseason-unavailable"/);
});

test('offseason home keeps navigation, badges, awards, and long copy inside 320px', () => {
  const primaryHtml = renderAt(
    OffSeasonHomePrimaryRuntime as ComponentType<Record<string, unknown>>,
    {
      isLoading: false,
      daysUntilOpening: 30,
      statusDateLabel: `VISUAL-QA-${'UNBROKEN'.repeat(12)}`,
      movementsCount: 1,
      bigEvents: [visualQaMovement()],
      awards: [],
      rankings: [visualQaRanking],
      isLargeScreen: false,
      getTeamName: (team: string) => team,
      formatRemarks: (remarks: string) => remarks,
      onNavigateHome: () => {},
      onNavigateList: () => {},
    },
  );
  assert.match(primaryHtml, /data-testid="offseason-home-primary-runtime"/);
  assert.match(primaryHtml, /data-testid="offseason-home-back"/);
  assert.match(primaryHtml, /min-h-11/);
  assert.match(primaryHtml, /\[overflow-wrap:anywhere\]/);

  const newsHtml = renderAt(
    OffSeasonHomeNewsRuntime as ComponentType<Record<string, unknown>>,
    {
      isLoading: false,
      movementsCount: 9999,
      bigEvents: [visualQaMovement({
        player: `VISUAL-QA-${'UNBROKEN'.repeat(16)}`,
        remarks: `VISUAL-QA-${'UNBROKEN'.repeat(24)}`,
      })],
      getTeamName: (team: string) => team,
      formatRemarks: (remarks: string) => remarks,
      onNavigateList: () => {},
    },
  );
  assert.match(newsHtml, /data-testid="offseason-home-news-runtime"/);
  assert.match(newsHtml, /data-testid="offseason-home-news-footer-list-link"/);
  assert.match(newsHtml, /min-h-11/);
  assert.match(newsHtml, /\[overflow-wrap:anywhere\]/);

  const highlightsHtml = renderAt(
    OffSeasonHomeHighlightsRuntime as unknown as ComponentType<Record<string, unknown>>,
    {
      awards: [{
        award: `VISUAL-QA-${'UNBROKEN'.repeat(12)}`,
        playerName: `VISUAL-QA-${'UNBROKEN'.repeat(16)}`,
        team: 'VISUAL_QA_TEAM',
        stats: `VISUAL-QA-${'UNBROKEN'.repeat(24)}`,
      }],
      rankings: [{ ...visualQaRanking, teamName: `VISUAL-QA-${'UNBROKEN'.repeat(16)}` }],
      isLargeScreen: false,
    },
  );
  assert.match(highlightsHtml, /data-testid="offseason-home-highlights-runtime"/);
  assert.ok((highlightsHtml.match(/\[overflow-wrap:anywhere\]/g) ?? []).length >= 3);
});

test('offseason list exposes deterministic states and mobile-safe 44px controls', () => {
  const html = renderAt(
    OffSeasonList as ComponentType<Record<string, unknown>>,
    {
      visualQaStateOverride: {
        phase: 'resolved',
        movements: [visualQaMovement()],
        isFetching: false,
        isMobile: true,
      },
    },
    '/offseason/list',
  );

  assert.match(html, /data-testid="offseason-list-runtime"/);
  assert.match(html, /data-testid="offseason-list-back"/);
  assert.match(html, /data-testid="offseason-list-search"/);
  assert.match(html, /data-testid="offseason-list-team-filter"/);
  assert.match(html, /data-testid="offseason-sort-latest"/);
  assert.match(html, /data-testid="offseason-section-ALL"/);
  assert.match(html, /data-testid="offseason-big-only"/);
  assert.match(html, /<input(?=[^>]*data-testid="offseason-list-search")(?=[^>]*class="[^"]*h-12)[^>]*>/);
  assert.match(html, /<select(?=[^>]*data-testid="offseason-list-team-filter")(?=[^>]*class="[^"]*h-12)[^>]*>/);
  assert.ok((html.match(/min-h-11/g) ?? []).length >= 11);
  assert.ok((html.match(/aria-pressed="(true|false)"/g) ?? []).length >= 10);
});

test('offseason list content and leaf cards expose mobile-safe pressure and keyboard behavior', () => {
  const contentHtml = renderAt(
    OffseasonListContentRuntime as unknown as ComponentType<Record<string, unknown>>,
    {
      filteredList: [],
      isLoading: true,
      isError: false,
      error: undefined,
      onRetry: () => {},
      isMobile: true,
      hasSearchTerm: false,
      hasActiveFilters: false,
      onReset: () => {},
      bigOnly: true,
      sortOrder: 'latest',
      onSortChange: () => {},
    },
    '/offseason/list',
  );
  assert.match(contentHtml, /data-testid="offseason-list-content-runtime"/);
  assert.match(contentHtml, /flex flex-col items-start gap-3[^"<]*sm:flex-row/);

  const pressureMovement = visualQaMovement({
    player: `VISUAL-QA-${'UNBROKEN'.repeat(16)}`,
    team: `VISUAL-QA-${'UNBROKEN'.repeat(12)}`,
    summary: `VISUAL-QA-${'UNBROKEN'.repeat(24)}`,
  });
  const cardsHtml = renderAt(
    OffseasonMobileCards as ComponentType<Record<string, unknown>>,
    { movements: [pressureMovement], onSelect: () => {} },
    '/offseason/list',
  );
  assert.match(cardsHtml, /data-testid="offseason-mobile-cards"/);
  assert.match(cardsHtml, /data-testid="offseason-mobile-card-901"/);
  assert.match(cardsHtml, /role="button"/);
  assert.match(cardsHtml, /aria-label="VISUAL-QA-/);
  assert.match(cardsHtml, /focus-visible:ring-2/);
  assert.match(cardsHtml, /\[overflow-wrap:anywhere\]/);

  const insightsHtml = renderAt(
    OffseasonInsightsPanel as ComponentType<Record<string, unknown>>,
    { movements: [pressureMovement], onSelect: () => {} },
    '/offseason/list',
  );
  assert.match(insightsHtml, /data-testid="offseason-insights-panel"/);
  assert.match(insightsHtml, /data-testid="offseason-insight-headline-901"/);
  assert.match(insightsHtml, /min-h-11/);
  assert.match(insightsHtml, /\[overflow-wrap:anywhere\]/);
});

test('offseason pills wrap long labels instead of covering adjacent mobile content', () => {
  const pillHtml = renderToStaticMarkup(createElement(
    OffseasonPill,
    null,
    `VISUAL-QA-${'UNBROKEN'.repeat(20)}`,
  ));
  const sectionHtml = renderToStaticMarkup(createElement(
    OffseasonSectionPill,
    { section: `VISUAL-QA-${'UNBROKEN'.repeat(20)}` },
  ));

  for (const html of [pillHtml, sectionHtml]) {
    assert.match(html, /max-w-full/);
    assert.match(html, /whitespace-normal/);
    assert.match(html, /break-words/);
    assert.match(html, /\[overflow-wrap:anywhere\]/);
  }
});

test('offseason hero summarises non-empty categories and hides them without movements', () => {
  const heroProps = {
    isLoading: false,
    daysUntilOpening: 94,
    upcomingSeasonYear: 2027,
    statusDateLabel: '2026년 12월 24일',
    bigEvents: [],
    awards: [],
    rankings: [visualQaRanking],
    isLargeScreen: false,
    getTeamName: (team: string) => team,
    formatRemarks: (remarks: string) => remarks,
    onNavigateHome: () => {},
    onNavigateList: () => {},
  };
  const movementCategoryCounts = [
    { label: '전체', count: 3 },
    { label: 'FA', count: 2 },
  ];
  const Hero = OffSeasonHomePrimaryRuntime as ComponentType<Record<string, unknown>>;
  const populatedHtml = renderAt(Hero, { ...heroProps, movementsCount: 3, movementCategoryCounts });
  const emptyHtml = renderAt(Hero, { ...heroProps, movementsCount: 0, movementCategoryCounts });

  assert.match(populatedHtml, /data-testid="offseason-home-category-counts"/);
  assert.match(populatedHtml, /전체<span[^>]*>3<\/span>/);
  assert.match(populatedHtml, /FA<span[^>]*>2<\/span>/);
  assert.match(populatedHtml, /D-94/);
  assert.match(populatedHtml, /2026년 12월 24일 기준/);
  assert.match(populatedHtml, /data-testid="offseason-home-list-link"/);
  assert.equal((populatedHtml.match(/<h1\b/g) ?? []).length, 1);
  assert.doesNotMatch(emptyHtml, /offseason-home-category-counts/);
});
