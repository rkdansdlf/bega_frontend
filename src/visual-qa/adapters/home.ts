import { createElement } from 'react';
import type { CheerPost } from '../../api/cheerApi';
import { GameCardSkeleton } from '../../components/home/GameCardSkeleton';
import type { FeaturedMateCard, Game } from '../../types/home';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  createHomeGameFixture,
  mobileViewportDirectSurface,
  makeVisualQaNoticePost,
} from './shared';

type VisualQaOffseasonMovement = {
  id: number;
  date: string;
  section: string;
  team: string;
  player: string;
  summary?: string | null;
  remarks: string;
  contractTerm?: string | null;
  contractValue?: string | null;
  optionDetails?: string | null;
  counterpartyTeam?: string | null;
  counterpartyDetails?: string | null;
  sourceLabel?: string | null;
  sourceUrl?: string | null;
  announcedAt?: string | null;
  isBigEvent: boolean;
  estimatedAmount: number;
  displayAmount?: string | null;
};

const makeVisualQaOffseasonMovement = (
  id: number,
  overrides: Partial<VisualQaOffseasonMovement> = {},
): VisualQaOffseasonMovement => ({
  id,
  date: `2026-01-${String(Math.min(id, 28)).padStart(2, '0')}`,
  section: id % 2 === 0 ? '트레이드' : 'FA',
  team: `VISUAL_QA_TEAM_${(id % 4) + 1}`,
  player: `VISUAL QA 테스트 선수 ${id}`,
  summary: `Visual QA 모바일 검증용 비생산 mock 요약 ${id}`,
  remarks: `Visual QA 모바일 검증용 비생산 mock 메모 ${id}`,
  contractTerm: 'Visual QA 계약 기간',
  contractValue: 'Visual QA 계약 규모',
  optionDetails: 'Visual QA 옵션',
  counterpartyTeam: 'VISUAL_QA_COUNTERPARTY',
  counterpartyDetails: 'Visual QA 반대급부',
  sourceLabel: 'Visual QA 내부 mock',
  sourceUrl: '',
  announcedAt: '2026-01-15T09:00:00Z',
  isBigEvent: id % 2 === 1,
  estimatedAmount: 0,
  displayAmount: '비생산 mock 금액',
  ...overrides,
});

const visualQaOffseasonMovements = {
  empty: [],
  single: [makeVisualQaOffseasonMovement(1)],
  populated: Array.from({ length: 4 }, (_, index) => makeVisualQaOffseasonMovement(index + 1)),
  'maximum-supported': Array.from({ length: 30 }, (_, index) => makeVisualQaOffseasonMovement(index + 1)),
  'long-korean': [makeVisualQaOffseasonMovement(1, {
    player: '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 테스트 선수 이름',
    team: '모바일 레이아웃 검증용 매우 긴 Visual QA 테스트 구단 코드',
    summary: '선수 이동의 계약 조건과 팀 변경 배경을 설명하는 긴 한국어 문장이 가장 좁은 화면에서도 카드 밖으로 나가지 않아야 합니다.',
    remarks: '선수 이동의 계약 조건과 팀 변경 배경을 설명하는 긴 한국어 원문 메모가 상세 패널 경계 안에서 자연스럽게 줄바꿈되어야 합니다.',
  })],
  'unbroken-token': [makeVisualQaOffseasonMovement(1, {
    player: `VISUAL-QA-${'UNBROKEN'.repeat(18)}`,
    team: `VISUAL-QA-TEAM-${'UNBROKEN'.repeat(14)}`,
    summary: `VISUAL-QA-SUMMARY-${'UNBROKEN'.repeat(24)}`,
    remarks: `VISUAL-QA-REMARKS-${'UNBROKEN'.repeat(28)}`,
    contractTerm: `VISUAL-QA-TERM-${'UNBROKEN'.repeat(12)}`,
    contractValue: `VISUAL-QA-VALUE-${'UNBROKEN'.repeat(12)}`,
    optionDetails: `VISUAL-QA-OPTION-${'UNBROKEN'.repeat(12)}`,
    counterpartyDetails: `VISUAL-QA-COUNTERPARTY-${'UNBROKEN'.repeat(12)}`,
    sourceLabel: `VISUAL-QA-SOURCE-${'UNBROKEN'.repeat(12)}`,
  })],
};

const makeVisualQaRanking = (rank: number, teamName = `VISUAL QA 테스트 구단 ${rank}`) => ({
  rank,
  teamId: `VISUAL_QA_TEAM_${rank}`,
  teamName,
  wins: rank,
  losses: 0,
  draws: 0,
  winRate: '1.000',
  games: rank,
});

const makeVisualQaAward = (index: number, pressure: 'default' | 'long-korean' | 'unbroken' = 'default') => ({
  award: pressure === 'long-korean'
    ? '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 시상 부문'
    : pressure === 'unbroken'
      ? `VISUAL-QA-AWARD-${'UNBROKEN'.repeat(12)}`
      : `Visual QA 시상 부문 ${index}`,
  playerName: pressure === 'long-korean'
    ? '모바일 화면에서 자연스럽게 줄바꿈되는 매우 긴 Visual QA 테스트 선수 이름'
    : pressure === 'unbroken'
      ? `VISUAL-QA-PLAYER-${'UNBROKEN'.repeat(14)}`
      : `Visual QA 테스트 선수 ${index}`,
  team: `VISUAL_QA_TEAM_${index}`,
  stats: pressure === 'long-korean'
    ? '가장 좁은 화면에서도 카드 너비를 침범하지 않고 읽을 수 있어야 하는 긴 한국어 Visual QA 기록 설명입니다.'
    : pressure === 'unbroken'
      ? `VISUAL-QA-STATS-${'UNBROKEN'.repeat(20)}`
      : `Visual QA 비생산 mock 기록 ${index}`,
});

const resolveVisualQaOffseasonMovements = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', visualQaOffseasonMovements)
);

const resolveVisualQaOffseasonTheme = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' })
);

const resolveVisualQaOffseasonLayout = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant<boolean>(context, 'layout', { desktop: false, mobile: true })
);

const visualQaOffseasonHomeData = (context: ComponentStateAdapterContext) => {
  const data = context.states.data;
  if (data === 'loading') return { movements: [], awards: [], rankings: [] };
  const movements = resolveVisualQaOffseasonMovements(context);
  if (data === 'empty') return { movements, awards: [], rankings: [] };
  if (data === 'maximum-supported') {
    return {
      movements,
      awards: Array.from({ length: 4 }, (_, index) => makeVisualQaAward(index + 1)),
      rankings: Array.from({ length: 10 }, (_, index) => makeVisualQaRanking(index + 1)),
    };
  }
  if (data === 'long-korean') {
    return {
      movements,
      awards: [makeVisualQaAward(1, 'long-korean')],
      rankings: [makeVisualQaRanking(1, '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 테스트 구단 이름')],
    };
  }
  if (data === 'unbroken-token') {
    return {
      movements,
      awards: [makeVisualQaAward(1, 'unbroken')],
      rankings: [makeVisualQaRanking(1, `VISUAL-QA-TEAM-${'UNBROKEN'.repeat(14)}`)],
    };
  }
  return {
    movements,
    awards: [makeVisualQaAward(1)],
    rankings: [makeVisualQaRanking(1)],
  };
};

const offseasonMobileSurface = mobileViewportDirectSurface;

const requireOffseasonInteraction = (
  context: ComponentStateAdapterContext,
  allowedTargets: readonly string[],
  allowedInteractions: readonly string[] = ['default', 'hover', 'focus-visible', 'pressed'],
) => {
  const interaction = context.states.interactions;
  if (!interaction || !allowedInteractions.includes(interaction)) {
    throw new Error(`지원하지 않는 Visual QA offseason interaction: ${interaction ?? '<missing>'}`);
  }
  if (interaction !== 'default' && !allowedTargets.includes(context.interactionTargetId ?? '')) {
    throw new Error(`지원하지 않는 Visual QA offseason interaction target: ${context.interactionTargetId ?? '<missing>'}`);
  }
  return interaction;
};

const offseasonHttpStatuses = new Map([
  ['error-400', 400],
  ['error-401', 401],
  ['error-403', 403],
  ['error-404', 404],
  ['error-409', 409],
  ['error-422', 422],
  ['error-429', 429],
  ['error-500', 500],
  ['error-503', 503],
]);

const resolveOffseasonError = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  if (state === 'long-korean') {
    return new Error('스토브리그 이동 정보를 불러오는 과정에서 문제가 발생했습니다. 잠시 후 필터 조건을 확인하고 다시 시도해 주세요.');
  }
  if (state === 'unbroken-token') return new Error('X'.repeat(180));
  const status = state ? offseasonHttpStatuses.get(state) : undefined;
  if (status === undefined) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return {
    code: 'ERR_BAD_RESPONSE',
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    name: 'AxiosError',
    response: { data: {}, status },
  };
};

const homeRecoveryManualRequest = {
  scope: 'home-bootstrap',
  missingItems: [
    { key: 'games', label: '오늘 경기' },
    { key: 'scheduled-games', label: '예정 경기' },
  ],
  operatorMessage: '운영자가 내부 기준 자료를 확인한 뒤 다시 제공해야 합니다.',
  blocking: true,
};

const HOME_GAME_CARD_COMPONENT_ID = 'src/components/home/HomeGameCard.tsx#HomeGameCard';

const HOME_MATCH_PANEL_COMPONENT_ID = 'src/components/home/HomeMatchPanel.tsx#HomeMatchPanel';

const HOME_SECONDARY_PANELS_COMPONENT_ID = 'src/components/home/HomeSecondaryPanels.tsx#HomeSecondaryPanels';

const HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID = 'src/components/home/HomeSecondaryPanelsContainer.tsx#HomeSecondaryPanelsContainer';

const HOME_RUNTIME_COMPONENT_ID = 'src/components/home/HomeRuntime.tsx#HomeRuntime';

const HOME_WRAPPER_COMPONENT_ID = 'src/components/home/Home.tsx#Home';

const HOME_DEFERRED_SURFACES_COMPONENT_ID = 'src/components/home/HomeDeferredSurfaces.tsx#HomeDeferredSurfaces';

const HOME_GAME_CARD_INTERACTION_EVENT = 'visual-qa:home-game-card-interaction';

const HOME_MATCH_PANEL_INTERACTION_EVENT = 'visual-qa:home-match-panel-interaction';

const HOME_SECONDARY_PANELS_INTERACTION_EVENT = 'visual-qa:home-secondary-panels-interaction';

const HOME_PULL_TO_REFRESH_INTERACTION_EVENT = 'visual-qa:home-pull-to-refresh-interaction';

const HOME_RUNTIME_DATA_DATES = {
  normal: '2026-09-10',
  empty: '2026-09-12',
  'date-a': '2026-09-10',
  'date-b': '2026-09-11',
  'long-korean': '2026-09-13',
  manual: '2026-09-14',
} as const;

const createHomeMatchPanelFixtures = (data: string) => {
  const primaryGame = createHomeGameFixture(data === 'empty' ? 'single' : data);
  const secondaryGame: Game = {
    ...createHomeGameFixture('missing-image'),
    gameId: `visual-home-secondary-${data}`,
    sourceDate: '2026-09-10',
    gameDate: '2026-09-10',
  };
  const standardGames = data === 'empty' ? [] : [primaryGame];
  const scheduledPrimaryGames = data === 'empty' ? [] : [primaryGame];
  const scheduledSecondaryGames = data === 'populated' || data === 'long-korean'
    ? [secondaryGame]
    : [];
  const groupBySourceDate = (games: Game[]): Array<[string, Game[]]> => {
    const grouped = new Map<string, Game[]>();
    games.forEach((game) => {
      const sourceDate = game.sourceDate || game.gameDate || '2026-09-09';
      const existing = grouped.get(sourceDate);
      if (existing) existing.push(game);
      else grouped.set(sourceDate, [game]);
    });
    return [...grouped.entries()];
  };

  return {
    activeStandardGames: standardGames,
    liveOrFinishedScheduledGames: [],
    scheduledPrimaryGames,
    scheduledPrimaryGamesBySourceDate: groupBySourceDate(scheduledPrimaryGames),
    scheduledSecondaryGames,
    scheduledSecondaryGamesBySourceDate: groupBySourceDate(scheduledSecondaryGames),
  };
};

const resolveHomePullToRefreshAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    drag: 'drag',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 HomePullToRefresh state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'drag' && (!canonicalInteraction || target !== 'refresh')) {
    throw new Error(`지원하지 않는 HomePullToRefresh state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const content = data === 'long-korean'
    ? '모바일 홈 피드에서 마지막 갱신 안내와 콘텐츠가 안전하게 여러 줄로 표시되어야 하는 긴 한국어 콘텐츠입니다.'.repeat(3)
    : data === 'unbroken-token'
      ? `HOME_FEED_${'UNBROKEN'.repeat(30)}`
      : data === 'maximum-supported'
        ? `${'최대 지원 홈 피드 항목 '.repeat(18)}${'X'.repeat(160)}`
        : data === 'empty'
          ? '새 경기 콘텐츠가 없습니다.'
          : '오늘의 경기와 응원 피드를 확인해보세요.';
  const lastRefreshedLabel = data === 'empty'
    ? null
    : data === 'long-korean'
      ? '오후 6:42 마지막 동기화 완료 안내'
      : data === 'unbroken-token'
        ? `UPDATED_${'U'.repeat(80)}`
        : '오후 6:42';

  return {
    props: {
      lastRefreshedLabel,
      contentClassName: 'min-h-24 w-full rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900',
      onRefresh: () => emitVisualQaInteraction(HOME_PULL_TO_REFRESH_INTERACTION_EVENT, { value: 'refresh' }),
      children: createElement('p', {
        className: 'text-sm leading-relaxed [overflow-wrap:anywhere]',
        'data-testid': 'visual-qa-home-pull-content',
      }, content),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: HOME_PULL_TO_REFRESH_INTERACTION_EVENT,
      testId: 'visual-qa-home-pull-to-refresh-interaction',
    }),
    captureSelector: '[data-testid="home-pull-to-refresh"]',
    surfaceClassName: 'block min-h-24 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

export const homeStateAdapters: Record<string, ComponentStateAdapter> = {
  'home.recovery-banner': (context) => {
    if (context.componentId !== 'src/components/home/HomeRecoveryBanner.tsx#HomeRecoveryBanner') {
      throw new Error('home.recovery-banner only supports HomeRecoveryBanner');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.recovery-banner only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.recovery-banner only supports its theme variant');
    }
    const data = requireStateValueFromMap<'long-korean' | 'manual-required' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.recovery-banner default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'retry') {
      throw new Error(`home.recovery-banner expected retry target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const isManualRequired = data !== 'single';
    const manualDataRequest = isManualRequired
      ? data === 'unbroken-token'
        ? {
          ...homeRecoveryManualRequest,
          operatorMessage: `MANUAL-DATA-${'X'.repeat(180)}`,
          missingItems: [{ key: 'unbroken', label: `MISSING-${'X'.repeat(120)}` }],
        }
        : data === 'long-korean'
          ? {
            ...homeRecoveryManualRequest,
            operatorMessage: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 운영자 안내 문구입니다.',
          }
          : homeRecoveryManualRequest
      : null;
    return {
      props: {
        loadFailureReason: isManualRequired ? 'manual-data-required' : 'request-failed',
        manualDataRequest,
        onRetry: () => undefined,
      },
      captureSelector: '[data-testid="home-global-recovery"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.favorite-team-focus': (context) => {
    if (context.componentId !== 'src/components/home/HomeFavoriteTeamFocusCard.tsx#HomeFavoriteTeamFocusCard'
      || Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))
      || Object.keys(context.variants).some((key) => !['mode', 'theme'].includes(key))) {
      throw new Error('home.favorite-team-focus only supports its declared data, interaction, mode, and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const mode = resolveDeclaredVariant<'today-home' | 'next-scheduled' | 'no-upcoming'>(context, 'mode', {
      'next-scheduled': 'next-scheduled',
      'no-upcoming': 'no-upcoming',
      'today-home': 'today-home',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.favorite-team-focus default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== 'cheer-link') {
      throw new Error(`home.favorite-team-focus expected cheer-link target, received ${target ?? '<missing>'}`);
    }

    const baseGame: Game = {
      ...createHomeGameFixture(data === 'empty' ? 'single' : data),
      homeTeam: 'LG',
      homeTeamFull: data === 'long-korean'
        ? 'LG 트윈스 매우 긴 모바일 줄바꿈 검증용 홈팀 이름'
        : data === 'unbroken-token'
          ? `VISUAL-QA-${'LG'.repeat(18)}`
          : 'LG 트윈스',
      awayTeam: 'OB',
      awayTeamFull: data === 'long-korean'
        ? '두산 베어스 매우 긴 모바일 줄바꿈 검증용 원정팀 이름'
        : data === 'unbroken-token'
          ? `VISUAL-QA-${'OB'.repeat(18)}`
          : '두산 베어스',
      homeScore: 5,
      awayScore: 2,
      sourceDate: '2026-09-12',
      gameDate: '2026-09-12',
    };

    const effectiveMode = data === 'empty' ? 'no-upcoming' : mode;
    const noUpcomingHeadline = data === 'long-korean'
      ? 'LG 트윈스의 향후 7일 내 예정된 경기가 없으며 모바일 좁은 폭에서도 문장이 안전하게 줄바꿈됩니다.'
      : data === 'unbroken-token'
        ? `VISUAL-QA-NO-UPCOMING-${'TOKEN'.repeat(16)}`
        : 'LG 트윈스의 향후 7일 내 예정된 경기가 없습니다.';

    if (effectiveMode === 'today-home') {
      return {
        props: {
          favoriteTeam: 'LG',
          favoriteTeamColor: '#C30452',
          games: [baseGame],
          selectedDateKey: '2026-09-12',
          shouldMountTeamLogos: false,
          onSelectPrediction: () => {},
        },
        captureSelector: '[data-testid="home-favorite-team-focus-card"]',
        surfaceClassName: mobileViewportDirectSurface,
        theme,
      };
    }

    if (effectiveMode === 'next-scheduled') {
      return {
        props: {
          favoriteTeam: 'LG',
          favoriteTeamColor: '#C30452',
          games: [],
          selectedDateKey: '2026-09-11',
          shouldMountTeamLogos: false,
          onSelectPrediction: () => {},
          initialFocus: {
            teamId: 'LG',
            teamName: 'LG 트윈스',
            teamColor: '#C30452',
            hasGameToday: false,
            focusType: 'NEXT_SCHEDULED_GAME',
            focusDate: '2026-09-12',
            homeGame: true,
            opponentTeamId: 'DB',
            opponentTeamName: baseGame.awayTeamFull,
            game: baseGame,
            headline: `오늘은 LG 트윈스 휴식일 · 다음 경기 2026-09-12 vs ${baseGame.awayTeamFull}`,
          },
        },
        captureSelector: '[data-testid="home-favorite-team-focus-card"]',
        surfaceClassName: mobileViewportDirectSurface,
        theme,
      };
    }

    return {
      props: {
        favoriteTeam: 'LG',
        favoriteTeamColor: '#C30452',
        games: [],
        selectedDateKey: '2026-09-11',
        shouldMountTeamLogos: false,
        onSelectPrediction: () => {},
        initialFocus: {
          teamId: 'LG',
          teamName: 'LG 트윈스',
          teamColor: '#C30452',
          hasGameToday: false,
          focusType: 'NO_UPCOMING_GAME',
          focusDate: '2026-09-11',
          homeGame: false,
          game: null,
          headline: noUpcomingHeadline,
        },
      },
      captureSelector: '[data-testid="home-favorite-team-focus-card"]',
      surfaceClassName: mobileViewportDirectSurface,
      theme,
    };
  },
  'home.game-card': (context) => {
    if (context.componentId !== HOME_GAME_CARD_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))
      || Object.keys(context.variants).some((key) => !['logo', 'theme'].includes(key))) {
      throw new Error('home.game-card only supports its declared data, interaction, logo, and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'missing-image': 'missing-image',
      'populated': 'populated',
      'single': 'single',
      'unknown-team': 'unknown-team',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'keyboard-navigation': 'keyboard-navigation',
      selected: 'selected',
    });
    const logo = resolveDeclaredVariant(context, 'logo', {
      'address-missing': 'address-missing',
      'load-fallback': 'load-fallback',
      normal: 'normal',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.game-card default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== 'prediction-card') {
      throw new Error(`home.game-card expected prediction-card target, received ${target ?? '<missing>'}`);
    }
    const game = createHomeGameFixture(data);
    const resolvedGame = logo === 'load-fallback'
      ? { ...game, homeTeam: 'ZZ', homeTeamFull: '미등록 홈 팀', awayTeam: 'YY', awayTeamFull: '미등록 원정 팀' }
      : game;
    const isInteractive = interaction !== 'default';
    return {
      props: {
        game: resolvedGame,
        onSelectPrediction: isInteractive
          ? () => emitVisualQaInteraction(HOME_GAME_CARD_INTERACTION_EVENT, {
            gameId: resolvedGame.gameId,
            value: `선택됨: ${resolvedGame.gameId}`,
          })
          : undefined,
        shouldMountTeamLogo: logo !== 'address-missing',
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_GAME_CARD_INTERACTION_EVENT,
        testId: 'visual-qa-home-game-selection',
      }),
      captureSelector: '[data-vqa-harness-surface] > .group',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.match-panel': (context) => {
    if (context.componentId !== HOME_MATCH_PANEL_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['tab', 'theme'].includes(key))) {
      throw new Error('home.match-panel only supports its declared data, interaction, system, tab, and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'default' | 'open' | 'retry' | 'selected'>(context, 'interactions', {
      default: 'default',
      open: 'open',
      retry: 'retry',
      selected: 'selected',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const activeLeagueTab = resolveDeclaredVariant<'regular' | 'scheduled'>(context, 'tab', {
      regular: 'regular',
      scheduled: 'scheduled',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const isError = system === 'error-503' || system === 'manual-required';
    const isLoading = system === 'loading';
    const fixtures = createHomeMatchPanelFixtures(data);
    const selectedGame = fixtures.activeStandardGames[0] ?? fixtures.scheduledPrimaryGames[0];
    const targetByInteraction = {
      open: 'secondary-toggle',
      retry: 'retry',
      selected: 'game-card',
    } as const;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.match-panel default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== targetByInteraction[interaction]) {
      throw new Error(`home.match-panel expected ${targetByInteraction[interaction]} target, received ${target ?? '<missing>'}`);
    }
    if (interaction === 'selected' && (isError || isLoading || selectedGame === undefined)) {
      throw new Error('home.match-panel selected state requires an idle game card');
    }
    if (interaction === 'retry' && !isError) {
      throw new Error('home.match-panel retry state requires an error state');
    }
    if (interaction === 'open' && (activeLeagueTab !== 'scheduled' || fixtures.scheduledSecondaryGames.length === 0 || system !== 'idle')) {
      throw new Error('home.match-panel open state requires idle scheduled secondary games');
    }
    const isScheduledTab = activeLeagueTab === 'scheduled';
    return {
      props: {
        activeLeagueTab,
        isLoading: isLoading && !isScheduledTab,
        isGamesError: isError && !isScheduledTab,
        loadFailureReason: system === 'manual-required' ? 'manual-data-required' : isError ? 'request-failed' : null,
        isScheduledLoading: isLoading && isScheduledTab,
        isScheduledError: isError && isScheduledTab,
        suppressRecoveryActions: false,
        isSecondarySectionExpanded: interaction === 'open',
        loadingMatchCardCount: 2,
        matchSectionMinHeightStyle: { minHeight: '360px' },
        ...fixtures,
        shouldMountTeamLogos: true,
        LoadingCardComponent: GameCardSkeleton,
        onRetry: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '다시 시도됨',
        }),
        onSelectPrediction: (game: Game) => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          gameId: game.gameId,
          value: `선택됨: ${game.gameId}`,
        }),
        onToggleSecondarySection: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '보조 일정 토글됨',
        }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_MATCH_PANEL_INTERACTION_EVENT,
        testId: 'visual-qa-home-match-panel-interaction',
      }),
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.scheduled-match-panel': (context) => {
    if (context.componentId !== 'src/components/home/HomeScheduledMatchPanel.tsx#HomeScheduledMatchPanel') {
      throw new Error('home.scheduled-match-panel only supports HomeScheduledMatchPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.scheduled-match-panel only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.scheduled-match-panel only supports its theme variant');
    }
    const data = requireStateValueFromMap<'empty' | 'error-503' | 'loading' | 'long-korean' | 'manual-required' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'default' | 'open' | 'retry'>(context, 'interactions', {
      default: 'default',
      open: 'open',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const isLoading = data === 'loading';
    const isError = data === 'error-503' || data === 'manual-required';
    const hasSecondaryGames = data === 'long-korean';
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.scheduled-match-panel default state does not accept interaction targets');
    }
    if (interaction === 'open' && (target !== 'secondary-toggle' || !hasSecondaryGames)) {
      throw new Error(`home.scheduled-match-panel open state requires secondary-toggle, data=${data}`);
    }
    if (interaction === 'retry' && (target !== 'retry' || !isError)) {
      throw new Error(`home.scheduled-match-panel retry state requires retry, data=${data}`);
    }
    const fixtures = createHomeMatchPanelFixtures(data === 'loading' ? 'single' : data);
    return {
      props: {
        isScheduledLoading: isLoading,
        isScheduledError: isError,
        loadFailureReason: data === 'manual-required' ? 'manual-data-required' : isError ? 'request-failed' : null,
        suppressRecoveryActions: false,
        isSecondarySectionExpanded: interaction === 'open',
        loadingMatchCardCount: 2,
        matchSectionMinHeightStyle: { minHeight: '360px' },
        scheduledPrimaryGames: fixtures.scheduledPrimaryGames,
        scheduledSecondaryGames: fixtures.scheduledSecondaryGames,
        liveOrFinishedScheduledGames: fixtures.liveOrFinishedScheduledGames,
        scheduledPrimaryGamesBySourceDate: fixtures.scheduledPrimaryGamesBySourceDate,
        scheduledSecondaryGamesBySourceDate: fixtures.scheduledSecondaryGamesBySourceDate,
        shouldMountTeamLogos: true,
        onRetry: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '예정 경기 다시 시도됨',
        }),
        onSelectPrediction: (game: Game) => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          gameId: game.gameId,
          value: `예정 경기 선택됨: ${game.gameId}`,
        }),
        onToggleSecondarySection: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '예정 경기 보조 일정 토글됨',
        }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_MATCH_PANEL_INTERACTION_EVENT,
        testId: 'visual-qa-home-scheduled-panel-interaction',
      }),
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.pull-to-refresh': (context) => resolveHomePullToRefreshAdapter(context),
  'home.match-error-state': (context) => {
    if (context.componentId !== 'src/components/home/HomeMatchPanelErrorState.tsx#HomeMatchPanelErrorState') {
      throw new Error('home.match-error-state only supports HomeMatchPanelErrorState');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('home.match-error-state only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['compact', 'recovery', 'theme'].includes(key))) {
      throw new Error('home.match-error-state only supports compact, recovery, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const system = requireStateValueFromMap(context, 'system', {
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const compact = resolveDeclaredVariant(context, 'compact', {
      compact: true,
      regular: false,
    });
    const recovery = resolveDeclaredVariant(context, 'recovery', {
      enabled: false,
      suppressed: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.match-error-state default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'retry') {
      throw new Error(`home.match-error-state expected retry target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && recovery) {
      throw new Error('home.match-error-state retry target requires enabled recovery actions');
    }
    return {
      props: {
        style: { minHeight: compact ? '188px' : '360px' },
        title: system === 'manual-required' ? '오늘 경기 데이터를 준비하지 못했습니다.' : '오늘 경기 정보를 불러오지 못했습니다.',
        description: data === 'long-korean'
          ? '모바일 화면에서도 경기 오류 안내와 복구 버튼이 영역 밖으로 밀리지 않고 자연스럽게 줄바꿈되어야 합니다.'
          : '잠시 후 다시 시도해 주세요.',
        suppressRecoveryActions: recovery,
        compact,
        onRetry: () => {},
      },
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.runtime': (context) => {
    if (context.componentId !== HOME_RUNTIME_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.runtime only supports its declared data, system, interaction, and theme axes');
    }
    const data = requireStateValueFromMap<'normal' | 'empty' | 'date-a' | 'date-b' | 'long-korean' | 'manual'>(context, 'data', {
      normal: 'normal',
      empty: 'empty',
      'date-a': 'date-a',
      'date-b': 'date-b',
      'long-korean': 'long-korean',
      manual: 'manual',
    });
    const system = requireStateValueFromMap(context, 'system', {
      loading: 'loading',
      ready: 'ready',
      empty: 'empty',
      'request-failed': 'request-failed',
      'manual-data-required': 'manual-data-required',
    });
    const interaction = requireStateValueFromMap<'default' | 'retry' | 'next-date' | 'cta'>(context, 'interactions', {
      default: 'default',
      retry: 'retry',
      'next-date': 'next-date',
      cta: 'cta',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (system === 'empty' && data !== 'empty') {
      throw new Error(`home.runtime empty system requires the empty data fixture, received data=${data}`);
    }
    if (system === 'manual-data-required' && data !== 'manual') {
      throw new Error(`home.runtime manual-data-required requires the manual fixture, received data=${data}`);
    }
    if (system === 'request-failed' && data !== 'manual' && data !== 'empty') {
      throw new Error(`home.runtime request-failed requires an error-capable fixture, received data=${data}`);
    }
    if (system === 'loading' && interaction !== 'default') {
      throw new Error(`home.runtime loading does not expose ${interaction} interaction`);
    }
    const targetByInteraction = {
      retry: 'recovery-retry',
      'next-date': 'date-next',
      cta: 'primary-cta',
    } as const;
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== targetByInteraction[interaction]) {
      throw new Error(`home.runtime expected ${targetByInteraction[interaction]} target, received ${target ?? '<missing>'}`);
    }
    if (interaction === 'retry' && !['request-failed', 'manual-data-required'].includes(system)) {
      throw new Error(`home.runtime retry requires a recoverable failure, received system=${system}`);
    }
    if (interaction === 'next-date' && (data !== 'date-a' || system !== 'ready')) {
      throw new Error('home.runtime next-date requires the ready date-a fixture');
    }
    if (interaction === 'cta' && system !== 'ready') {
      throw new Error(`home.runtime cta requires ready content, received system=${system}`);
    }
    return {
      props: {},
      captureSelector: '[data-vqa-harness-surface]',
      initialPathname: `/home?date=${HOME_RUNTIME_DATA_DATES[data]}`,
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.deferred-surfaces': (context) => {
    if (context.componentId !== HOME_DEFERRED_SURFACES_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['calendar', 'theme'].includes(key))) {
      throw new Error('home.deferred-surfaces only supports its declared data, permissions, interaction, system, calendar, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap<'anonymous' | 'user'>(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'default'>(context, 'interactions', {
      default: 'default',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const calendar = resolveDeclaredVariant<'closed' | 'open'>(context, 'calendar', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction !== 'default' || context.interactionTargetId !== undefined) {
      throw new Error('home.deferred-surfaces only exposes its default interaction state');
    }
    const containerFixture = homeStateAdapters['home.secondary-panels-container']({
      componentId: HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID,
      states: { data, system },
      variants: { theme },
    });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        selectedDateKey: '2026-09-10',
        showCalendar: calendar === 'open',
        loggedIn: permission === 'user',
        userId: permission === 'user' ? 'visual-qa-home-deferred-user' : null,
        suppressRecoveryActions: false,
        onAuthSnapshotChange: () => {},
        onCloseCalendar: () => {},
        onSelectCalendarDate: () => {},
        visualQaStateOverride: containerFixture.props.visualQaStateOverride,
        visualQaDisableAdSlot: true,
        visualQaDisableAuthBridge: true,
        visualQaWelcomeGuideOverride: false,
      },
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: permission === 'user'
          ? {
              id: 9405,
              email: 'visual-qa-home-deferred@example.com',
              name: '홈 deferred 시각 QA 사용자',
              handle: 'visual-qa-home-deferred',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#c30452',
              role: 'ROLE_USER',
              profileImageUrl: null,
              provider: 'LOCAL',
              bio: 'Visual QA deterministic deferred home fixture',
              cheerPoints: 100,
              hasPassword: true,
            }
          : null,
      },
      initialPathname: '/home',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.secondary-panels': (context) => {
    if (context.componentId !== HOME_SECONDARY_PANELS_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['calendar', 'recovery', 'theme'].includes(key))) {
      throw new Error('home.secondary-panels only supports its declared data, interaction, system, calendar, recovery, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const calendar = resolveDeclaredVariant<'closed' | 'open'>(context, 'calendar', {
      closed: 'closed',
      open: 'open',
    });
    const recovery = resolveDeclaredVariant<'enabled' | 'suppressed'>(context, 'recovery', {
      enabled: 'enabled',
      suppressed: 'suppressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const canonicalInteractiveState = data === 'populated'
      && system === 'idle'
      && recovery === 'enabled'
      && theme === 'light';
    const allowedTargets = calendar === 'open'
      ? new Set(['calendar-close'])
      : new Set(['cheer-more', 'mate-more', 'hot-post', 'featured-mate', 'ranking-previous', 'ranking-next']);
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.secondary-panels default state does not accept an interaction target');
    }
    if (interaction === 'click' && (!canonicalInteractiveState || !allowedTargets.has(target ?? ''))) {
      throw new Error(`home.secondary-panels click requires a canonical target, received ${target ?? '<missing>'}`);
    }

    const isLoading = system === 'loading';
    const isError = system === 'error-503' || system === 'manual-required';
    const pressureCopy = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 홈 보조 패널 안내 문구입니다.'
      : data === 'unbroken-token'
        ? `HOME_SECONDARY_${'UNBROKEN'.repeat(18)}`
        : '홈 보조 패널 정합성 fixture';
    const hotCheerPosts: CheerPost[] = data === 'empty'
      ? []
      : [
          makeVisualQaNoticePost(9201, {
            author: data === 'long-korean' ? pressureCopy : '시각 QA 응원단장',
            content: data === 'long-korean' ? pressureCopy : data === 'unbroken-token' ? pressureCopy : '오늘도 끝까지 함께 응원해요.',
          }),
          makeVisualQaNoticePost(9202, { content: '홈 보조 패널의 두 번째 인기 응원글입니다.' }),
        ];
    const featuredMates: FeaturedMateCard[] = data === 'empty'
      ? []
      : [
          {
            id: 9301,
            hostId: 9302,
            hostHandle: '@visual-mate',
            teamId: 'LG',
            cheeringSide: 'HOME',
            stadium: data === 'long-korean' ? pressureCopy : '잠실야구장',
            gameDate: '2026-09-11',
            gameTime: '18:30',
            section: data === 'unbroken-token' ? pressureCopy : '1루 응원석',
            currentParticipants: 2,
            maxParticipants: data === 'unbroken-token' ? 999 : 4,
            status: 'PENDING',
            description: pressureCopy,
            homeTeam: 'LG',
            awayTeam: 'KT',
            ticketPrice: data === 'unbroken-token' ? 9999999 : 15000,
          },
        ];
    const displayedRankings = data === 'empty'
      ? []
      : [
          {
            rank: 1,
            teamId: 'LG',
            displayName: 'LG 트윈스',
            winRate: '0.625',
            wins: 25,
            draws: 1,
            losses: 14,
            recentForm: ['W', 'D', 'L', 'W', 'W'] as Array<'W' | 'D' | 'L'>,
          },
          {
            rank: 2,
            teamId: 'KT',
            displayName: data === 'long-korean' ? pressureCopy : 'KT 위즈',
            winRate: '0.590',
            wins: 23,
            draws: 1,
            losses: 16,
          },
        ];
    const emit = (value: string) => emitVisualQaInteraction(HOME_SECONDARY_PANELS_INTERACTION_EVENT, { value });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        calendarMonth: new Date('2026-09-01T12:00:00'),
        showCalendar: calendar === 'open',
        shouldMountWelcomeGuide: false,
        calendarDialogTitleId: 'visual-qa-home-calendar-title',
        loggedIn: true,
        userId: 'visual-qa-home-user',
        suppressRecoveryActions: recovery === 'suppressed',
        currentYear: 2026,
        todayKey: '2026-09-09',
        isHotCheerLoading: isLoading,
        hotCheerError: isError ? '홈 인기 응원글을 불러오지 못했습니다.' : null,
        hotCheerPosts,
        isFeaturedMatesLoading: isLoading,
        featuredMatesError: isError ? '홈 메이트 목록을 불러오지 못했습니다.' : null,
        featuredMates,
        rankingSeasonYear: 2025,
        isRankingsLoading: isLoading,
        rankingsError: isError,
        displayedRankings,
        rankingDataVisibilityMessage: pressureCopy,
        rankingStatusHintMessage: '이번 시즌 팀 순위가 아직 없습니다.',
        rankingPlaceholderRows: Math.max(0, 10 - displayedRankings.length),
        homeDashboardCardHeightClass: 'min-h-[238px] lg:h-[650px]',
        teamRankingCardHeightClass: 'min-h-[320px] lg:h-[650px]',
        homeDashboardRankingRowClass: 'xl:min-h-[65px]',
        onRetryWidgets: () => emit('widgets-retry'),
        onRetryRanking: () => emit('ranking-retry'),
        onLoadPreviousRankingSeason: () => emit('ranking-previous'),
        onLoadNextRankingSeason: () => emit('ranking-next'),
        onNavigateToCheer: () => emit('cheer-more'),
        onNavigateToMate: () => emit('mate-more'),
        onNavigateToCheerPost: (postId: number) => emit(`hot-post:${postId}`),
        onSelectFeaturedMate: (mate: { id: number }) => emit(`featured-mate:${mate.id}`),
        onCloseCalendar: () => emit('calendar-close'),
        onCalendarMonthChange: () => emit('calendar-month-change'),
        onSelectCalendarDate: () => emit('calendar-date-select'),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_SECONDARY_PANELS_INTERACTION_EVENT,
        testId: 'visual-qa-home-secondary-panels-interaction',
      }),
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: {
          id: 9303,
          email: 'visual-qa-home-secondary@example.com',
          name: '홈 시각 QA 사용자',
          handle: 'visual-qa-home-secondary',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#c30452',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic home secondary panels fixture',
          cheerPoints: 100,
          hasPassword: true,
        },
      },
      surfaceClassName: 'block min-h-0 w-[calc(100%_+_3rem)] max-w-[960px] -mx-6 min-[1008px]:mx-auto overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.secondary-panels-container': (context) => {
    if (context.componentId !== HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.secondary-panels-container only supports its declared data, system, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const pressureCopy = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 여러 줄로 표시되어야 하는 홈 위젯 query 결과 압력 문구입니다.'
      : data === 'unbroken-token'
        ? `HOME_QUERY_${'UNBROKEN'.repeat(18)}`
        : '홈 query fixture';
    const widgetsData = data === 'empty'
      ? {
          hotCheerPosts: [],
          featuredMates: [],
          rankingSnapshot: {
            rankingSeasonYear: 2025,
            rankingSourceMessage: '표시할 순위 데이터가 없습니다.',
            isOffSeason: false,
            rankings: [],
          },
        }
      : {
          hotCheerPosts: [makeVisualQaNoticePost(9401, {
            author: data === 'long-korean' ? pressureCopy : '홈 query 응원단장',
            content: data === 'unbroken-token' ? pressureCopy : 'query provider를 거친 인기 응원글 fixture입니다.',
          })],
          featuredMates: [{
            id: 9402,
            hostId: 9403,
            hostHandle: '@visual-query-mate',
            teamId: 'LG',
            cheeringSide: 'HOME',
            stadium: data === 'long-korean' ? pressureCopy : '잠실야구장',
            gameDate: '2026-09-11',
            gameTime: '18:30',
            section: data === 'unbroken-token' ? pressureCopy : '1루 응원석',
            currentParticipants: 2,
            maxParticipants: 4,
            status: 'PENDING',
            description: pressureCopy,
            homeTeam: 'LG',
            awayTeam: 'KT',
            ticketPrice: 15000,
          }],
          rankingSnapshot: {
            rankingSeasonYear: 2025,
            rankingSourceMessage: '',
            isOffSeason: false,
            rankings: [
              {
                rank: 1,
                teamId: 'LG',
                teamName: 'LG 트윈스',
                shortName: 'LG',
                wins: 25,
                draws: 1,
                losses: 14,
                games: 40,
                winRate: '0.625',
                gamesBehind: 0,
                recentForm: ['W', 'D', 'L', 'W', 'W'],
              },
            ],
          },
        };
    const emitRetry = () => emitVisualQaInteraction(HOME_SECONDARY_PANELS_INTERACTION_EVENT, { value: 'query-retry' });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        selectedDateKey: '2026-09-10',
        calendarMonth: new Date('2026-09-01T12:00:00'),
        showCalendar: false,
        shouldMountWelcomeGuide: false,
        calendarDialogTitleId: 'visual-qa-home-query-calendar-title',
        loggedIn: true,
        userId: 'visual-qa-home-query-user',
        suppressRecoveryActions: false,
        onNavigateToCheer: () => {},
        onNavigateToMate: () => {},
        onNavigateToCheerPost: () => {},
        onSelectFeaturedMate: () => {},
        onCloseCalendar: () => {},
        onCalendarMonthChange: () => {},
        onSelectCalendarDate: () => {},
        visualQaStateOverride: {
          status: system === 'loading' ? 'loading' : system === 'idle' ? 'success' : 'error',
          data: system === 'loading' || system === 'error-503' || system === 'manual-required'
            ? undefined
            : widgetsData,
          onRetry: emitRetry,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_SECONDARY_PANELS_INTERACTION_EVENT,
        testId: 'visual-qa-home-secondary-panels-container-interaction',
      }),
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: {
          id: 9404,
          email: 'visual-qa-home-query@example.com',
          name: '홈 query 시각 QA 사용자',
          handle: 'visual-qa-home-query',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#c30452',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic home query fixture',
          cheerPoints: 100,
          hasPassword: true,
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.team-rank-row': (context) => {
    if (context.componentId !== 'src/components/home/TeamRankRow.tsx#TeamRankRow') {
      throw new Error('home.team-rank-row only supports TeamRankRow');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.team-rank-row only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['row', 'sparkline', 'theme'].includes(key))) {
      throw new Error('home.team-rank-row only supports row, sparkline, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    const row = resolveDeclaredVariant<'compact' | 'rich'>(context, 'row', {
      compact: 'compact',
      rich: 'rich',
    });
    const sparkline = resolveDeclaredVariant<undefined | Array<'W' | 'D' | 'L'>>(context, 'sparkline', {
      none: undefined,
      recent: ['W', 'D', 'L', 'W', 'W'],
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.team-rank-row default state does not accept interaction targets');
    }
    if (interaction === 'hover' && context.interactionTargetId !== 'row') {
      throw new Error(`home.team-rank-row expected row target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const team = data === 'zero'
      ? {
          rank: 8,
          teamId: 'LG',
          displayName: 'LG 트윈스',
          winRate: '0.000',
          wins: 0,
          draws: 0,
          losses: 0,
        }
      : data === 'long-korean'
        ? {
            rank: 2,
            teamId: 'LG',
            displayName: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 매우 긴 LG 트윈스 구단명',
            winRate: '0.678',
            wins: 40,
            draws: 2,
            losses: 17,
            gamesBehind: 1.5,
          }
        : data === 'maximum-supported'
          ? {
              rank: 4,
              teamId: 'LG',
              displayName: 'LG 트윈스',
              winRate: '0.990',
              wins: 99,
              draws: 1,
              losses: 0,
              gamesBehind: 10,
            }
          : {
              rank: 1,
              teamId: 'LG',
              displayName: 'LG 트윈스',
              winRate: '0.625',
              wins: 25,
              draws: 1,
              losses: 14,
              gamesBehind: 0,
            };
    return {
      props: {
        sparkline,
        team,
        variant: row,
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'home.wrapper': (context) => {
    if (context.componentId !== HOME_WRAPPER_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('home.wrapper only supports its declared phase variant');
    }
    const phase = resolveDeclaredVariant<'fallback' | 'resolved'>(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="home-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'home-wrapper-runtime-probe',
          },
          'HomeRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="home-wrapper-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'app.query-provider': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '앱 쿼리 공급자 안의 콘텐츠입니다.',
      'long-korean': '앱 쿼리 공급자 안에 표시되는 긴 한국어 콘텐츠가 모바일 화면의 경계를 밀어내지 않고 자연스럽게 여러 줄로 이어지는지 확인합니다.',
      'unbroken-token': `APP-QUERY-PROVIDER-${'UNBROKEN'.repeat(30)}`,
    });
    const content = resolveDeclaredVariant(context, 'content', {
      outlet: 'outlet',
      provided: 'provided',
    });
    if (content === 'outlet' && context.states.data !== 'single') {
      throw new Error(
        `지원하지 않는 Visual QA app-query-provider state: ${context.states.data}:${content}`,
      );
    }
    if (content === 'outlet') {
      return {
        props: { children: undefined },
        captureSelector: '[data-testid="app-query-provider-outlet"]',
        expectedHash: '',
        expectedPathname: '/__visual-qa__',
        expectedSearch: '',
        initialPathname: '/__visual-qa__',
        semanticHost: 'outlet-route',
        surfaceClassName: 'flex min-h-[844px] w-[320px] max-w-none items-center overflow-visible bg-background p-4 shadow-none',
      };
    }
    return {
      props: {
        children: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'app-query-provider-content',
          },
          data,
        ),
      },
      captureSelector: '[data-testid="app-query-provider-content"]',
      initialPathname: '/__visual-qa__',
      surfaceClassName: 'flex min-h-[844px] w-[320px] max-w-none items-center overflow-visible bg-background p-4 shadow-none',
    };
  },
  'offseason.home.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveVisualQaOffseasonTheme(context);
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? { phase: 'fallback' as const }
          : {
            phase: 'runtime' as const,
            runtime: {
              currentTime: '2026-02-26T00:00:00.000Z',
              data: {
                movements: visualQaOffseasonMovements.single,
                awards: [makeVisualQaAward(1)],
                rankings: [makeVisualQaRanking(1)],
              },
              isLargeScreen: false,
              phase: 'resolved' as const,
            },
          },
      },
      captureSelector: data === 'loading'
        ? '[data-testid="offseason-home-page-fallback"]'
        : '[data-testid="offseason-home-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason',
      expectedSearch: '',
      initialPathname: '/offseason',
      surfaceClassName: offseasonMobileSurface,
      theme,
    };
  },
  'offseason.home': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const validSystem = data === 'loading'
      ? system === 'timeout'
      : data === 'empty'
        ? system === 'online' || system === 'offline'
        : system === 'online';
    if (!validSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason home system state: data=${data}, system=${system}`);
    }
    requireOffseasonInteraction(context, ['home-back', 'list-link']);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const currentTime = resolveDeclaredVariant(context, 'openingState', {
      started: '2026-08-27T00:00:00.000Z',
      upcoming: '2026-02-26T00:00:00.000Z',
    });
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? {
            currentTime,
            isLargeScreen: !isMobile,
            phase: 'loading' as const,
          }
          : {
            currentTime,
            data: visualQaOffseasonHomeData(context),
            isLargeScreen: !isMobile,
            phase: 'resolved' as const,
          },
      },
      captureSelector: '[data-testid="offseason-home-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason',
      expectedSearch: '',
      initialPathname: '/offseason',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.primary': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    requireOffseasonInteraction(context, ['home-back', 'list-link']);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const openingState = resolveDeclaredVariant(context, 'openingState', {
      started: 'started',
      upcoming: 'upcoming',
    });
    const homeData = visualQaOffseasonHomeData(context);
    return {
      props: {
        awards: homeData.awards,
        bigEvents: homeData.movements.filter((movement) => movement.isBigEvent).slice(0, 4),
        daysUntilOpening: openingState === 'started' ? -152 : 30,
        formatRemarks: (value: string) => value,
        getTeamName: (value: string) => value,
        isLargeScreen: !isMobile,
        isLoading: data === 'loading',
        movementsCount: homeData.movements.length,
        onNavigateHome: () => {},
        onNavigateList: () => {},
        rankings: homeData.rankings,
        statusDateLabel: data === 'unbroken-token'
          ? `VISUAL-QA-DATE-${'UNBROKEN'.repeat(14)}`
          : '2026. 8. 27.',
      },
      captureSelector: '[data-testid="offseason-home-primary-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.news': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    requireOffseasonInteraction(context, ['list-link']);
    const movements = data === 'loading' ? [] : resolveVisualQaOffseasonMovements(context);
    return {
      props: {
        bigEvents: movements.filter((movement) => movement.isBigEvent).slice(0, 4),
        formatRemarks: (value: string) => value,
        getTeamName: (value: string) => value,
        isLoading: data === 'loading',
        movementsCount: movements.length,
        onNavigateList: () => {},
      },
      captureSelector: '[data-testid="offseason-home-news-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.highlights': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const homeData = visualQaOffseasonHomeData(context);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    return {
      props: {
        awards: homeData.awards,
        // The static postseason bracket only renders for this season.
        completedSeasonYear: 2025,
        isLargeScreen: !isMobile,
        rankings: homeData.rankings,
      },
      captureSelector: '[data-testid="offseason-home-highlights-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveVisualQaOffseasonTheme(context);
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? { phase: 'fallback' as const }
          : {
            phase: 'runtime' as const,
            runtime: {
              isFetching: false,
              isMobile: true,
              movements: visualQaOffseasonMovements.single,
              phase: 'resolved' as const,
            },
          },
      },
      captureSelector: data === 'loading'
        ? '[data-testid="offseason-list-page-fallback"]'
        : '[data-testid="offseason-list-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason/list',
      expectedSearch: '',
      initialPathname: '/offseason/list',
      surfaceClassName: offseasonMobileSurface,
      theme,
    };
  },
  'offseason.list': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason list system state: data=${data}, system=${system}`);
    }
    requireOffseasonInteraction(
      context,
      [
        'back',
        'search',
        'team-filter',
        'sort-latest',
        'sort-amount',
        'sort-headline',
        'section-all',
        'section-fa',
        'section-trade',
        'section-foreign',
        'section-release',
        'section-military',
        'big-only',
        'reset',
      ],
      ['default', 'hover', 'focus-visible', 'pressed', 'input', 'selected'],
    );
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const baseOverride = {
      isFetching: false,
      isMobile,
    };
    const visualQaStateOverride = data === 'loading'
      ? { ...baseOverride, phase: 'loading' as const }
      : data === 'error-503'
        ? { ...baseOverride, error: resolveOffseasonError(context), phase: 'error' as const }
        : {
          ...baseOverride,
          movements: resolveVisualQaOffseasonMovements(context),
          phase: 'resolved' as const,
        };
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="offseason-list-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason/list',
      expectedSearch: '',
      initialPathname: '/offseason/list',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.content': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason list content system state: data=${data}, system=${system}`);
    }
    const hasActiveFilters = resolveDeclaredVariant(context, 'activeFilters', {
      absent: false,
      present: true,
    });
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const interactionTargets = data === 'error-503'
      ? ['retry']
      : data === 'empty' && hasActiveFilters
        ? ['reset']
        : ['movement-first'];
    requireOffseasonInteraction(context, interactionTargets, ['default', 'hover', 'focus-visible', 'pressed', 'open']);
    return {
      props: {
        bigOnly: hasActiveFilters,
        error: data === 'error-503' ? resolveOffseasonError(context) : undefined,
        filteredList: new Set(['loading', 'error-503', 'empty']).has(data)
          ? []
          : resolveVisualQaOffseasonMovements(context),
        hasActiveFilters,
        hasSearchTerm: hasActiveFilters,
        isError: data === 'error-503',
        isLoading: data === 'loading',
        isMobile,
        onReset: () => {},
        onRetry: () => {},
        onSortChange: () => {},
        sortOrder: 'latest',
      },
      captureSelector: '[data-testid="offseason-list-content-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.desktop-table': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    const sortOrder = resolveDeclaredVariant(context, 'sortOrder', {
      amount: 'amount',
      headline: 'headline',
      latest: 'latest',
    });
    requireOffseasonInteraction(context, ['movement-first', 'sort-amount', 'sort-latest'], ['default', 'hover', 'focus-visible', 'pressed', 'selected']);
    return {
      props: {
        movements,
        onSelect: () => {},
        onSortChange: () => {},
        sortOrder,
      },
      captureSelector: '[data-testid="offseason-desktop-table"]',
      surfaceClassName: 'block min-h-[640px] w-[1024px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.mobile-cards': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    requireOffseasonInteraction(context, ['movement-first'], ['default', 'hover', 'focus-visible', 'pressed', 'open']);
    return {
      props: { movements, onSelect: () => {} },
      captureSelector: '[data-testid="offseason-mobile-cards"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.favorite-team-highlight': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    requireOffseasonInteraction(context, ['filter-toggle']);
    const isTeamFilterActive = resolveDeclaredVariant<boolean>(context, 'filter', {
      active: true,
      inactive: false,
    });
    const recentHighlights = movements.slice(0, 4).map((movement) => ({
      contractValue: movement.contractValue ?? null,
      counterpartyTeam: movement.counterpartyTeam ?? null,
      id: movement.id,
      movementDate: movement.date,
      playerName: movement.player,
      section: movement.section,
      summary: movement.summary ?? null,
    }));
    return {
      props: {
        favoriteTeamCode: 'LG',
        initialSummary: {
          faCount: movements.length > 0 ? 1 : 0,
          foreignCount: movements.length > 2 ? 1 : 0,
          latestMovementDate: movements[0]?.date ?? null,
          otherCount: movements.length > 3 ? movements.length - 3 : 0,
          recentHighlights,
          teamCode: 'LG',
          totalMovements: movements.length,
          tradeCount: movements.length > 1 ? 1 : 0,
        },
        isTeamFilterActive,
        onToggleTeamFilter: () => {},
      },
      captureSelector: '[data-testid="offseason-favorite-team-card"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.insights': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    requireOffseasonInteraction(context, movements.length > 0 ? ['headline-first'] : []);
    return {
      props: { movements, onSelect: () => {} },
      captureSelector: '[data-testid="offseason-insights-panel"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.detail': (context) => {
    const movement = resolveVisualQaOffseasonMovements(context)[0];
    requireOffseasonInteraction(context, ['close', 'source-link']);
    const details = resolveDeclaredVariant(context, 'details', {
      complete: movement,
      minimal: {
        ...movement,
        announcedAt: null,
        contractTerm: null,
        contractValue: null,
        counterpartyDetails: null,
        counterpartyTeam: null,
        optionDetails: null,
        sourceLabel: null,
        sourceUrl: null,
      },
    });
    return {
      props: {
        isMobile: resolveVisualQaOffseasonLayout(context),
        movement: details,
        onOpenChange: () => {},
        open: true,
      },
      captureSelector: '[data-testid="offseason-movement-detail"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.pill': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', {
        'long-korean': '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 배지 문구',
        single: 'Visual QA 배지',
        'unbroken-token': `VISUAL-QA-${'UNBROKEN'.repeat(20)}`,
      }),
      className: 'border border-primary/20 bg-primary/10 px-3 py-1 text-caption font-bold text-primary',
    },
    surfaceClassName: 'flex min-h-24 w-[320px] items-center justify-center overflow-visible bg-transparent p-4',
    theme: resolveVisualQaOffseasonTheme(context),
  }),
  'offseason.section-pill': (context) => {
    requireStateValue(context, 'data', 'single');
    return {
      props: {
        section: resolveDeclaredVariant(context, 'section', {
          fa: 'FA',
          foreign: '외국인',
          military: '군 관련',
          other: '기타',
          release: '방출/웨이버',
          trade: '트레이드',
        }),
      },
      surfaceClassName: 'flex min-h-24 w-[320px] items-center justify-center overflow-visible bg-transparent p-4',
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.empty': (context) => {
    requireStateValue(context, 'data', 'empty');
    return {
      props: {
        hasSearchTerm: resolveDeclaredVariant(context, 'hasSearchTerm', {
          false: false,
          true: true,
        }),
        hasActiveFilters: resolveDeclaredVariant(context, 'hasActiveFilters', {
          false: false,
          true: true,
        }),
        onReset: () => {},
      },
    };
  },
  'offseason.error': (context) => ({
    props: {
      error: resolveOffseasonError(context),
      onRetry: () => {},
    },
  }),
  'welcome-guide': (context) => {
    const dataState = context.states.data;
    if (dataState !== 'populated' && dataState !== 'broken-image') {
      throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
    }
    return {
      props: {
        logoSrc: dataState === 'broken-image'
          ? 'data:image/png;base64,bm90LXZhbGlk'
          : undefined,
      },
      captureSelector: '[data-testid="home-onboarding-inline"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
};
