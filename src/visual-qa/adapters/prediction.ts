import { createElement } from 'react';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import type { CoachRiskItem } from '../../api/coach';
import type { StreakDefenseSummary } from '../../api/streakDefense';
import PredictionMatchTabEmptyState from '../../components/prediction/PredictionMatchTabEmptyState';
import { getViewerQueryScope } from '../../utils/viewerQueryScope';
import type {
  Game as PredictionGame,
  GameDetail,
  GameRelayEvent,
} from '../../types/prediction';
import { MANUAL_BASEBALL_DATA_REQUIRED_CODE } from '../../utils/manualBaseballDataContract';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
  retroFooterInventories,
} from './shared';

const PREDICTION_DEADLINE_BANNER_INTERACTION_EVENT = 'visual-qa:prediction-deadline-banner';

const resolvePredictionMatchesError = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    'error-503': {
      matchesLoadErrorCode: 'UPSTREAM_ERROR',
      matchesLoadErrorMessage: '예측 경기 데이터 서비스가 응답하지 않습니다.',
    },
    'long-korean': {
      matchesLoadErrorCode: 'UPSTREAM_ERROR',
      matchesLoadErrorMessage: '예측 경기 데이터를 불러오는 과정에서 문제가 발생했습니다. 잠시 후 경기 목록을 다시 불러와 주세요.',
    },
    'manual-required': {
      matchesLoadErrorCode: MANUAL_BASEBALL_DATA_REQUIRED_CODE,
      matchesLoadErrorMessage: null,
    },
    'null-optional': {
      matchesLoadErrorCode: null,
      matchesLoadErrorMessage: null,
    },
    'unbroken-token': {
      matchesLoadErrorCode: 'UPSTREAM_ERROR',
      matchesLoadErrorMessage: 'X'.repeat(180),
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const coachVerdictCopy = {
  empty: '',
  single: '수비 간격을 먼저 안정시키면 경기 후반의 실점을 줄일 수 있습니다.',
  'long-korean': '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 코치 메모입니다. 경기 흐름과 다음 행동을 함께 설명해 카드 밖으로 넘치지 않는지 확인합니다.',
} as const;

const coachRiskFixtures: Record<string, CoachRiskItem[]> = {
  empty: [],
  single: [
    {
      area: '수비',
      description: '내야 수비 간격을 좁혀야 합니다.',
      impact: '수비 집중력',
      impact_to: 'home',
      inning_start: 3,
      inning_end: 4,
      level: 0,
    },
    {
      area: '주루',
      description: '상대의 빠른 주자를 견제해야 합니다.',
      impact: '도루 시도',
      impact_to: 'away',
      inning_label: '5회',
      level: 1,
    },
  ],
  'long-korean': [
    {
      area: '선발 투구',
      description: '긴 설명이 들어간 위험도 상태에서도 회차와 영향 대상이 안전하게 줄바꿈되어야 합니다.',
      impact: '긴 이닝 운영 설명',
      impact_to: 'both',
      inning_start: 1,
      inning_end: 6,
      level: 0,
    },
    {
      area: '불펜 운용',
      description: '모바일 카드에서 긴 한국어 위험 설명이 영역 밖으로 넘치지 않아야 합니다.',
      impact: '교체 타이밍',
      impact_to: 'home',
      inning_label: '7회 이후',
      level: 1,
    },
  ],
  'maximum-supported': Array.from({ length: 6 }, (_, index) => ({
    area: `최대 지원 위험 ${index + 1}`,
    description: `최대 지원 상태에서 표시되는 위험 설명 ${index + 1}`,
    impact: index % 2 === 0 ? '홈 변수' : '원정 변수',
    impact_to: index % 3 === 0 ? 'home' : index % 3 === 1 ? 'away' : 'both',
    inning_label: `${index + 1}회`,
    level: (index % 3) as 0 | 1 | 2,
  })),
};

const gameSummaryTimelineFixtures = {
  empty: [],
  single: [
    {
      type: '결승타',
      playerName: '합성 타자',
      detail: '7회 결승타로 경기 흐름이 바뀌었습니다.',
      groupTitle: '7회',
      _index: 0,
      _inning: 7,
    },
    {
      type: '호수비',
      playerName: '합성 수비수',
      detail: '위기 상황에서 실점을 막았습니다.',
      groupTitle: '8회',
      _index: 1,
      _inning: 8,
    },
  ],
  'long-korean': [
    {
      type: '결승타',
      playerName: '모바일 화면에서 여러 줄로 표시되어야 하는 합성 타자 이름',
      detail: '긴 한국어 경기 기록 설명이 카드와 타임라인 밖으로 넘치지 않아야 합니다.',
      groupTitle: '10회',
      _index: 0,
      _inning: 10,
    },
  ],
  'maximum-supported': Array.from({ length: 8 }, (_, index) => ({
    type: index === 0 ? '결승타' : '주요 기록',
    playerName: `합성 선수 ${index + 1}`,
    detail: `밀집 상태의 주요 기록 설명 ${index + 1}`,
    groupTitle: `${index + 1}회`,
    _index: index,
    _inning: index + 1,
  })),
} as const;

const liveRelayTimelineFixtures: Record<string, GameRelayEvent[]> = {
  empty: [],
  single: [{
    relayId: 1,
    inning: 3,
    inningHalf: 'TOP',
    pitcherName: '합성 투수',
    batterName: '합성 타자',
    playDescription: '볼넷으로 주자가 출루했습니다.',
    eventType: '주자 출루',
    result: '볼넷',
    createdAt: '2026-09-19T18:30:00+09:00',
  }],
  'long-korean': [{
    relayId: 2,
    inning: 9,
    inningHalf: 'BOTTOM',
    pitcherName: '모바일 화면에서 줄바꿈되어야 하는 긴 합성 투수 이름',
    batterName: '모바일 화면에서 줄바꿈되어야 하는 긴 합성 타자 이름',
    playDescription: '긴 한국어 문자중계 설명이 작은 화면에서도 영역 밖으로 넘치지 않아야 합니다.',
    eventType: '경기 흐름 안내',
    result: '합성 결과',
    updatedAt: '2026-09-19T20:45:00+09:00',
  }],
  'maximum-supported': Array.from({ length: 12 }, (_, index) => ({
    relayId: index + 10,
    inning: (index % 9) + 1,
    inningHalf: index % 2 === 0 ? 'TOP' : 'BOTTOM',
    pitcherName: `합성 투수 ${index + 1}`,
    batterName: `합성 타자 ${index + 1}`,
    playDescription: `밀집 상태 문자중계 설명 ${index + 1}`,
    eventType: index % 2 === 0 ? '투구 결과' : '타격 결과',
    result: index % 2 === 0 ? '스트라이크' : '안타',
    createdAt: '2026-09-19T19:00:00+09:00',
  })),
  'manual-required': [],
};

const PREDICTION_PAGE_COMPONENT_ID = 'src/components/prediction/Prediction.tsx#Prediction';

const PREDICTION_ANIMATED_SECTIONS_COMPONENT_ID = 'src/components/prediction/PredictionAnimatedSections.tsx#PredictionAnimatedSections';

const PREDICTION_EMPTY_INTERACTION_EVENT = 'visual-qa:prediction-empty-interaction';

const PREDICTION_MATCH_PREVIEW_INTERACTION_EVENT = 'visual-qa:prediction-match-preview-interaction';

const PREDICTION_MATCH_TAB_INTERACTION_EVENT = 'visual-qa:prediction-match-tab-interaction';

const createPredictionMatchPreviewGames = (data: string): PredictionGame[] => {
  if (data === 'empty') return [];

  const base: PredictionGame = {
    gameId: `visual-qa-prediction-preview-${data}`,
    gameDate: '2099-05-01',
    awayTeam: 'LG',
    homeTeam: 'KT',
    stadium: '잠실야구장',
    startTime: '18:30',
    gameStatus: 'SCHEDULED',
    awayScore: null,
    homeScore: null,
    winner: null,
    awayPitcher: { name: '임시 선발 투수' },
    homePitcher: { name: '임시 홈 선발 투수' },
  };

  if (data === 'populated') {
    return [{
      ...base,
      gameStatus: 'COMPLETED',
      awayScore: 7,
      homeScore: 4,
      winner: 'away',
    }];
  }

  if (data === 'in-progress') {
    return [{
      ...base,
      gameStatus: 'LIVE',
      awayScore: 2,
      homeScore: 3,
      startTime: null,
    }];
  }

  if (data === 'long-korean') {
    return [{
      ...base,
      stadium: '서울특별시 종합운동장 야구장 공식 좌석 안내 구역과 모바일 줄바꿈 확인용 긴 구장 이름',
      awayPitcher: { name: '모바일 화면에서 여러 줄로 표시되는 매우 긴 원정 선발 투수 이름' },
      homePitcher: { name: '모바일 화면에서 여러 줄로 표시되는 매우 긴 홈 선발 투수 이름' },
    }];
  }

  if (data === 'unbroken-token') {
    return [{
      ...base,
      gameId: `PREDICTION-PREVIEW-${'X'.repeat(180)}`,
      stadium: `STADIUM-${'X'.repeat(180)}`,
    }];
  }

  return [base];
};

const createPredictionMatchTabDetail = (
  game: PredictionGame,
  data: string,
): GameDetail | null => {
  if (data === 'empty' || data === 'loading') return null;

  const isCompleted = data === 'populated';
  return {
    gameId: game.gameId,
    gameDate: game.gameDate,
    stadium: game.stadium,
    homeTeam: game.homeTeam,
    awayTeam: game.awayTeam,
    homeScore: game.homeScore,
    awayScore: game.awayScore,
    homePitcher: game.homePitcher?.name ?? null,
    awayPitcher: game.awayPitcher?.name ?? null,
    gameStatus: isCompleted ? 'COMPLETED' : game.gameStatus,
    liveStatusError: data === 'error-503' ? '경기 상세 정보를 불러오지 못했습니다.' : null,
    liveStatusErrorCode: data === 'error-503' ? 'UPSTREAM_ERROR' : null,
  };
};

const createPredictionMatchDetailPanelProps = (data: string, isLoggedIn: boolean) => {
  const games = createPredictionMatchPreviewGames(data === 'error-503' ? 'single' : data);
  const game = games[0] ?? createPredictionMatchPreviewGames('single')[0];
  const isCompleted = data === 'populated';
  const isLive = data === 'long-korean';
  const statusCode = isCompleted ? 'COMPLETED' : isLive ? 'LIVE' : 'SCHEDULED';
  const gameDetail = createPredictionMatchTabDetail(game, data === 'error-503' ? 'single' : data);

  return {
    game,
    gameDetail,
    gameDetailLoading: data === 'loading',
    gameDetailRefreshing: false,
    gameDetailError: data === 'error-503' ? '경기 상세 정보를 불러오지 못했습니다.' : null,
    gameDetailErrorCode: data === 'error-503' ? 'UPSTREAM_ERROR' : null,
    isDetailRetryLoading: false,
    predictionRecoveryPath: '/prediction',
    userVote: isLoggedIn && data === 'populated' ? 'home' : null,
    userVoteResolutionState: 'resolved',
    votePercentages: {
      homePercentage: data === 'unbroken-token' ? 99 : 60,
      awayPercentage: data === 'unbroken-token' ? 1 : 40,
      totalVotes: data === 'maximum-supported' ? 999999999 : 5,
    },
    isVoteOpen: !isCompleted && data !== 'error-503',
    isVoteActionLocked: false,
    statusLabel: isCompleted ? '경기 종료' : isLive ? '경기 진행 중' : '경기 예정',
    statusCode,
    isPastGame: isCompleted,
    isFutureGame: !isCompleted && !isLive,
    hasPrevDate: true,
    hasNextDate: true,
    isLoggedIn,
    isAuthLoading: false,
  };
};

const createAdvancedMatchCardFixture = (data: string) => {
  const panelData = data === 'error' ? 'error-503' : data === 'completed' ? 'populated' : data === 'manual' ? 'long-korean' : data;
  const panel = createPredictionMatchDetailPanelProps(panelData, true);
  const gameDetailErrorCode = data === 'manual'
    ? MANUAL_BASEBALL_DATA_REQUIRED_CODE
    : panel.gameDetailErrorCode;
  const statusCode = data === 'completed'
    ? 'COMPLETED'
    : data === 'long-korean' || data === 'manual'
      ? 'LIVE'
      : 'SCHEDULED';
  const inningRows = data === 'completed'
    ? { 1: { away: 1, home: 0 }, 2: { away: 2, home: 1 }, 3: { away: 4, home: 3 } }
    : {};
  return {
    ...panel,
    gameDetailErrorCode,
    statusCode,
    statusLabel: data === 'completed' ? '경기 종료' : statusCode === 'LIVE' ? '경기 진행 중' : '경기 예정',
    gameDetailError: data === 'error' ? '경기 상세를 불러오지 못했습니다.' : null,
    gameDetailLoading: data === 'loading',
    gameDetailRefreshing: false,
    isPostponedOrCancelled: false,
    isCancelledStatus: false,
    shouldHideResultSections: false,
    isScoreboardLoading: data === 'loading',
    inningRows,
    awayColor: '#c30452',
    homeColor: '#000000',
    awayTeamName: 'LG 트윈스',
    homeTeamName: 'KT 위즈',
    awayPitcherName: panel.game.awayPitcher?.name ?? '발표 전',
    homePitcherName: panel.game.homePitcher?.name ?? '발표 전',
    awayScoreForDisplay: data === 'completed' ? 7 : '-',
    homeScoreForDisplay: data === 'completed' ? 4 : '-',
  };
};

export const predictionStateAdapters: Record<string, ComponentStateAdapter> = {
  'prediction.page': (context) => {
    if (context.componentId !== PREDICTION_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.page only supports its declared theme variant');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'prediction-page-runtime-probe',
          },
          'PredictionRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="prediction-page-runtime-probe"]',
      initialPathname: '/prediction',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionRuntime.tsx#PredictionRuntime',
    'prediction.runtime',
    'prediction-runtime-fallback',
    'prediction-runtime-probe',
    '예측 화면을 불러오는 중입니다.',
    'PredictionRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.mobile-schedule-actions': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMobileScheduleActions.tsx#PredictionMobileScheduleActions'
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.mobile-schedule-actions only supports its declared theme variant');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' });
    return {
      props: { isMatchTab: true, onMatchTab: () => {} },
      captureSelector: '[data-testid="prediction-mobile-bottom-nav"]',
      initialPathname: '/prediction',
      theme,
    };
  },
  'prediction.section-loading': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionRuntime.tsx#PredictionSectionLoading'
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['section', 'theme'].includes(key))) {
      throw new Error('prediction.section-loading only supports its declared section and theme variants');
    }
    const ranking = resolveDeclaredVariant(context, 'section', { match: false, ranking: true });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' });
    return {
      props: { ranking },
      captureSelector: '[data-testid="prediction-section-loading"]',
      theme,
    };
  },
  'prediction.match-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchRuntime.tsx#PredictionMatchRuntime',
    'prediction.match-runtime',
    'prediction-match-runtime-fallback',
    'prediction-match-runtime-probe',
    '경기 화면을 불러오는 중입니다.',
    'PredictionMatchRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-runtime-content': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchRuntimeContent.tsx#PredictionMatchRuntimeContent',
    'prediction.match-runtime-content',
    'prediction-match-runtime-content-fallback',
    'prediction-match-runtime-content-probe',
    '경기 콘텐츠를 불러오는 중입니다.',
    'PredictionMatchRuntimeContent 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleRuntime.tsx#PredictionMatchScheduleRuntime',
    'prediction.match-schedule-runtime',
    'prediction-match-schedule-runtime-fallback',
    'prediction-match-schedule-runtime-probe',
    '경기 일정을 불러오는 중입니다.',
    'PredictionMatchScheduleRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-interactive-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchInteractiveRuntime.tsx#PredictionMatchInteractiveRuntime',
    'prediction.match-interactive-runtime',
    'prediction-match-interactive-runtime-fallback',
    'prediction-match-interactive-runtime-probe',
    '경기 화면을 불러오는 중입니다.',
    'PredictionMatchInteractiveRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-interactive-data-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchInteractiveDataRuntime.tsx#PredictionMatchInteractiveDataRuntime',
    'prediction.match-interactive-data-runtime',
    'prediction-match-interactive-data-runtime-fallback',
    'prediction-match-interactive-data-runtime-probe',
    '경기 데이터를 불러오는 중입니다.',
    'PredictionMatchInteractiveDataRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-interactive-content-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchInteractiveContentRuntime.tsx#PredictionMatchInteractiveContentRuntime',
    'prediction.match-interactive-content-runtime',
    'prediction-match-interactive-content-runtime-fallback',
    'prediction-match-interactive-content-runtime-probe',
    '경기 콘텐츠를 준비하고 있습니다.',
    'PredictionMatchInteractiveContentRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-interactive-view': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchInteractiveView.tsx#PredictionMatchInteractiveView',
    'prediction.match-interactive-view',
    'prediction-match-interactive-view-fallback',
    'prediction-match-interactive-view-probe',
    '경기 화면을 준비하고 있습니다.',
    'PredictionMatchInteractiveView 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-data-content': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleDataContent.tsx#PredictionMatchScheduleDataContent',
    'prediction.match-schedule-data-content',
    'prediction-match-schedule-data-content-fallback',
    'prediction-match-schedule-data-content-probe',
    '일정 데이터를 불러오는 중입니다.',
    'PredictionMatchScheduleDataContent 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-data-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleDataRuntime.tsx#PredictionMatchScheduleDataRuntime',
    'prediction.match-schedule-data-runtime',
    'prediction-match-schedule-data-runtime-fallback',
    'prediction-match-schedule-data-runtime-probe',
    '일정 화면을 불러오는 중입니다.',
    'PredictionMatchScheduleDataRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-preview-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchSchedulePreviewRuntime.tsx#PredictionMatchSchedulePreviewRuntime',
    'prediction.match-schedule-preview-runtime',
    'prediction-match-schedule-preview-runtime-fallback',
    'prediction-match-schedule-preview-runtime-probe',
    '경기 목록을 준비하고 있습니다.',
    'PredictionMatchSchedulePreviewRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-ready-view': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleReadyView.tsx#PredictionMatchScheduleReadyView',
    'prediction.match-schedule-ready-view',
    'prediction-match-schedule-ready-view-fallback',
    'prediction-match-schedule-ready-view-probe',
    '경기 일정을 준비하고 있습니다.',
    'PredictionMatchScheduleReadyView 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-resolved-data-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleResolvedDataRuntime.tsx#PredictionMatchScheduleResolvedDataRuntime',
    'prediction.match-schedule-resolved-data-runtime',
    'prediction-match-schedule-resolved-data-runtime-fallback',
    'prediction-match-schedule-resolved-data-runtime-probe',
    '일정 데이터를 확인하고 있습니다.',
    'PredictionMatchScheduleResolvedDataRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-resolved-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleResolvedRuntime.tsx#PredictionMatchScheduleResolvedRuntime',
    'prediction.match-schedule-resolved-runtime',
    'prediction-match-schedule-resolved-runtime-fallback',
    'prediction-match-schedule-resolved-runtime-probe',
    '일정 화면을 확인하고 있습니다.',
    'PredictionMatchScheduleResolvedRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-schedule-top-notice-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchScheduleTopNoticeRuntime.tsx#PredictionMatchScheduleTopNoticeRuntime',
    'prediction.match-schedule-top-notice-runtime',
    'prediction-match-schedule-top-notice-runtime-fallback',
    'prediction-match-schedule-top-notice-runtime-probe',
    '일정 안내를 준비하고 있습니다.',
    'PredictionMatchScheduleTopNoticeRuntime 위임 경계가 준비되었습니다.',
  ),
  'prediction.match-vote-controller': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionMatchVoteController.tsx#PredictionMatchVoteController',
    'prediction.match-vote-controller',
    'prediction-match-vote-controller-fallback',
    'prediction-match-vote-controller-probe',
    '투표 기능을 준비하고 있습니다.',
    'PredictionMatchVoteController 위임 경계가 준비되었습니다.',
  ),
  'prediction.ranking-tab': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionRankingTab.tsx#PredictionRankingTab',
    'prediction.ranking-tab',
    'prediction-ranking-tab-fallback',
    'prediction-ranking-tab-probe',
    '순위 예측 화면을 불러오는 중입니다.',
    'PredictionRankingTab 위임 경계가 준비되었습니다.',
  ),
  'prediction.stats-panel': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/PredictionStatsPanel.tsx#PredictionStatsPanel',
    'prediction.stats-panel',
    'prediction-stats-panel-fallback',
    'prediction-stats-panel-probe',
    '예측 통계를 불러오는 중입니다.',
    'PredictionStatsPanel 위임 경계가 준비되었습니다.',
  ),
  'prediction.schedule-provider': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionScheduleContext.tsx#PredictionScheduleProvider'
      || context.states.data !== 'provided'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.schedule-provider only supports its provided data and theme variants');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' });
    return {
      props: {
        schedule: { games: [], loading: false, error: null, selectedDate: '2099-05-01' },
        children: createElement('div', { 'data-testid': 'prediction-schedule-provider-child' }, '예측 일정 컨텍스트가 준비되었습니다.'),
      },
      captureSelector: '[data-testid="prediction-schedule-provider-child"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.user-votes-provider': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionScheduleContext.tsx#PredictionUserVotesProvider'
      || context.states.data !== 'provided'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.user-votes-provider only supports its provided data and theme variants');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' });
    return {
      props: {
        userVotes: { votes: {}, loading: false, error: null },
        children: createElement('div', { 'data-testid': 'prediction-user-votes-provider-child' }, '예측 투표 컨텍스트가 준비되었습니다.'),
      },
      captureSelector: '[data-testid="prediction-user-votes-provider-child"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.animated-sections': (context) => {
    if (context.componentId !== PREDICTION_ANIMATED_SECTIONS_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.animated-sections only supports its declared theme variant');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        activeTab: 'match',
        topNotice: {
          kind: 'visual-qa',
          content: createElement(
            'div',
            { className: 'rounded-lg border border-border bg-card px-3 py-2 text-caption text-foreground' },
            '예측 탭 전환 안내',
          ),
        },
        matchChildren: createElement(
          'div',
          { className: 'rounded-xl border border-border bg-card p-4 text-body text-foreground' },
          '경기 예측 콘텐츠',
        ),
        rankingChildren: createElement(
          'div',
          { className: 'rounded-xl border border-border bg-card p-4 text-body text-foreground' },
          '순위 예측 콘텐츠',
        ),
      },
      captureSelector: '[data-testid="prediction-animated-sections"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.advanced-match-card': (context) => {
    if (context.componentId !== 'src/components/prediction/AdvancedMatchCard.tsx#AdvancedMatchCard'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.advanced-match-card only supports its data and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      completed: 'completed',
      error: 'error',
      loading: 'loading',
      'long-korean': 'long-korean',
      manual: 'manual',
      scheduled: 'scheduled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const fixture = createAdvancedMatchCardFixture(data);
    return {
      props: {
        game: fixture.game,
        gameDetail: fixture.gameDetail,
        gameDetailLoading: fixture.gameDetailLoading,
        gameDetailRefreshing: fixture.gameDetailRefreshing,
        gameDetailError: fixture.gameDetailError,
        gameDetailErrorCode: fixture.gameDetailErrorCode,
        gameDetailActions: createElement('button', { type: 'button' }, '다시 시도'),
        userVote: fixture.userVote,
        userVoteResolutionState: fixture.userVoteResolutionState,
        votePercentages: fixture.votePercentages,
        isVoteOpen: fixture.isVoteOpen,
        isVoteActionLocked: fixture.isVoteActionLocked,
        statusLabel: fixture.statusLabel,
        statusCode: fixture.statusCode,
        onVote: () => {},
        onPrevDate: () => {},
        onNextDate: () => {},
        hasPrevDate: fixture.hasPrevDate,
        hasNextDate: fixture.hasNextDate,
        coachBriefing: null,
      },
      captureSelector: '[data-vote-resolution]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.advanced-match-card-content': (context) => {
    if (context.componentId !== 'src/components/prediction/AdvancedMatchCardContentRuntime.tsx#AdvancedMatchCardContentRuntime'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.advanced-match-card-content only supports its data and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      completed: 'completed',
      error: 'error',
      loading: 'loading',
      'long-korean': 'long-korean',
      manual: 'manual',
      scheduled: 'scheduled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const fixture = createAdvancedMatchCardFixture(data);
    return {
      props: {
        ...fixture,
        coachBriefing: null,
        votePanel: createElement('div', { 'data-testid': 'prediction-vote-panel' }, '승리 팀 예측'),
      },
      captureSelector: '[data-testid="prediction-match-card-content-runtime"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.advanced-match-card-supplementary': (context) => {
    if (context.componentId !== 'src/components/prediction/AdvancedMatchCardSupplementaryRuntime.tsx#AdvancedMatchCardSupplementaryRuntime'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.advanced-match-card-supplementary only supports its data and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      completed: 'completed',
      empty: 'empty',
      'long-korean': 'long-korean',
      manual: 'manual',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const fixture = createAdvancedMatchCardFixture(data === 'completed' ? 'completed' : data === 'long-korean' ? 'long-korean' : 'scheduled');
    return {
      props: {
        awayColor: fixture.awayColor,
        homeColor: fixture.homeColor,
        timelineEntries: data === 'completed' ? [{ type: '홈런', playerName: '홍길동', detail: '3회 홈런', groupTitle: '타격', _index: 0, _inning: 3 }] : [],
        summaryGroups: data === 'completed' ? { batting: [{ type: '홈런', playerName: '홍길동', detail: '3회 홈런' }] } : {},
        inningRowCount: data === 'completed' ? 3 : 0,
        shouldHideResultSections: false,
        gameDetailLoading: false,
        attendanceLabel: data === 'completed' ? '12,345명' : null,
        weatherLabel: data === 'long-korean' ? '맑음' : null,
        gameTimeLabel: data === 'completed' ? '3시간 12분' : null,
        shouldShowMatchEnvironmentLoading: false,
        isDarkMode: theme === 'dark',
        isManualBaseballDataRequired: data === 'manual',
      },
      captureSelector: '[data-testid="prediction-game-timeline-manual-required"], [data-testid="prediction-game-summary-timeline"], section',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.coach-analysis-result-view': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/CoachAnalysisResultView.tsx#CoachAnalysisResultView',
    'prediction.coach-analysis-result-view',
    'coach-analysis-result-view-fallback',
    'coach-analysis-result-view-probe',
    '코치 분석 결과를 준비하고 있습니다.',
    'CoachAnalysisResultView 위임 경계가 준비되었습니다.',
  ),
  'prediction.coach-briefing-runtime': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionCoachBriefingRuntime.tsx#PredictionCoachBriefingRuntime'
      || Object.keys(context.states).some((key) => key !== 'data')
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.coach-briefing-runtime only supports its data and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'auth-loading': 'auth-loading',
      'manual-required': 'manual-required',
      'past-game': 'past-game',
      'scheduled': 'scheduled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const game = createPredictionMatchPreviewGames(data === 'past-game' ? 'populated' : 'single')[0]
      ?? createPredictionMatchPreviewGames('single')[0]!;
    const isPastGame = data === 'past-game';
    const isAuthLoading = data === 'auth-loading';
    return {
      props: {
        game,
        gameDetail: isPastGame ? createPredictionMatchTabDetail(game, 'populated') : null,
        seasonContext: {
          home: { rank: 2, gamesBehind: 1, remainingGames: 10 },
          away: { rank: 5, gamesBehind: 4, remainingGames: 10 },
          canCallAI: data !== 'manual-required',
        },
        requestMode: data === 'past-game' ? 'manual_detail' : 'auto_brief',
        analysisType: data === 'past-game' ? 'game_review' : 'game_preview',
        autoEnabled: data !== 'manual-required',
        forceManual: data === 'manual-required',
        isPastGame,
        isFutureGame: !isPastGame,
        isLoggedIn: data !== 'auth-loading',
        isAuthLoading,
      },
      captureSelector: '[data-testid="prediction-coach-briefing-runtime"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'prediction.match-preview-tab': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMatchPreviewTab.tsx#PredictionMatchPreviewTab') {
      throw new Error('prediction.match-preview-tab only supports PredictionMatchPreviewTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.match-preview-tab only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.match-preview-tab only supports its theme variant');
    }

    const data = requireStateValueFromMap<'empty' | 'in-progress' | 'long-korean' | 'populated' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'in-progress': 'in-progress',
      'long-korean': 'long-korean',
      populated: 'populated',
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
    const targetId = context.interactionTargetId;

    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.match-preview-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && (data === 'empty' || targetId !== 'match-detail')) {
      throw new Error(`prediction.match-preview-tab received unsupported target ${targetId ?? '<missing>'}`);
    }

    return {
      props: {
        currentDate: '2099-05-01',
        currentDateGames: createPredictionMatchPreviewGames(data),
        isToday: data === 'empty',
        nearestNavigationDate: data === 'empty'
          ? { date: '2099-05-02', isPast: false }
          : null,
        onEnterMatchDetail: (game: PredictionGame) => emitVisualQaInteraction(
          PREDICTION_MATCH_PREVIEW_INTERACTION_EVENT,
          { gameId: game.gameId, value: 'match-detail' },
        ),
        onGoToDate: () => {},
        onNearestNavigation: () => {},
      },
      captureSelector: '[data-testid="prediction-schedule-preview"]',
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_MATCH_PREVIEW_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-match-preview-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[1080px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.combo-animation-runtime': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionComboAnimationRuntime.tsx#PredictionComboAnimationRuntime') {
      throw new Error('prediction.combo-animation-runtime only supports PredictionComboAnimationRuntime');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.combo-animation-runtime only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.combo-animation-runtime only supports its theme variant');
    }
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.match-tab': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMatchTab.tsx#PredictionMatchTab') {
      throw new Error('prediction.match-tab only supports PredictionMatchTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.match-tab only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.match-tab only supports its theme variant');
    }

    const data = requireStateValueFromMap<'empty' | 'error-503' | 'loading' | 'long-korean' | 'populated' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      populated: 'populated',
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
    const targetId = context.interactionTargetId;
    const currentDateGames = createPredictionMatchPreviewGames(data);
    const currentGame = currentDateGames[0] ?? null;
    const allowedTargets = data === 'empty'
      ? new Set(['previous-date', 'next-date', 'nearest-date'])
      : data === 'error-503'
        ? new Set(['previous-date', 'next-date', 'retry-detail'])
        : new Set(['previous-date', 'next-date', 'vote-home', 'vote-away']);

    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.match-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.match-tab received unsupported target ${targetId ?? '<missing>'}`);
    }

    const emit = (value: string, detail: Record<string, unknown> = {}) => emitVisualQaInteraction(
      PREDICTION_MATCH_TAB_INTERACTION_EVENT,
      { value, ...detail },
    );
    const currentGameDetail = createPredictionMatchTabDetail(currentGame as PredictionGame, data);
    return {
      props: {
        currentDateGames,
        currentDate: '2099-05-01',
        currentGame,
        currentGameId: currentGame?.gameId,
        currentGameDetail,
        currentGameDetailLoading: data === 'loading',
        currentGameDetailRefreshing: false,
        currentGameDetailError: data === 'error-503' ? '경기 상세 정보를 불러오지 못했습니다.' : null,
        currentGameDetailErrorCode: data === 'error-503' ? 'UPSTREAM_ERROR' : null,
        userVote: currentGame ? { [currentGame.gameId]: null } : {},
        currentUserVoteResolutionState: 'resolved',
        votes: currentGame ? { [currentGame.gameId]: { home: 3, away: 2 } } : {},
        isLoggedIn: data !== 'empty',
        isAuthLoading: false,
        shouldRenderMatchCard: currentGame !== null,
        isVoteActionLocked: false,
        predictionRecoveryPath: '/prediction',
        canMovePrevDate: true,
        canMoveNextDate: true,
        isDetailRetryLoading: false,
        nearestNavigationDate: data === 'empty'
          ? { date: '2099-05-02', isPast: false }
          : null,
        isToday: data === 'empty',
        onVote: (team: string, game: PredictionGame) => emit(`vote-${team}`, { gameId: game.gameId }),
        onPrevDate: () => emit('previous-date'),
        onNextDate: () => emit('next-date'),
        onNearestNavigation: () => emit('nearest-date'),
        reloadCurrentGameDetail: () => emit('retry-detail'),
      },
      captureSelector: '[data-vqa-harness-surface]',
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_MATCH_TAB_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-match-tab-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[1080px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.match-detail-panel': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMatchDetailPanel.tsx#PredictionMatchDetailPanel') {
      throw new Error('prediction.match-detail-panel only supports PredictionMatchDetailPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('prediction.match-detail-panel only supports data, permissions, and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.match-detail-panel only supports its theme variant');
    }

    const data = requireStateValueFromMap<'error-503' | 'loading' | 'long-korean' | 'populated' | 'single' | 'unbroken-token'>(context, 'data', {
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap<'anonymous' | 'user'>(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const allowedTargets = data === 'error-503'
      ? new Set(['retry-detail'])
      : data === 'populated' || data === 'loading'
        ? new Set<string>()
        : new Set(['vote-home']);
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.match-detail-panel default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.match-detail-panel received unsupported target ${targetId ?? '<missing>'}`);
    }

    const panelProps = createPredictionMatchDetailPanelProps(data, permission === 'user');
    const emit = (value: string) => emitVisualQaInteraction(
      PREDICTION_MATCH_TAB_INTERACTION_EVENT,
      { value, gameId: panelProps.game.gameId },
    );
    return {
      props: {
        ...panelProps,
        onVote: (team: string) => emit(`vote-${team}`),
        onPrevDate: () => emit('previous-date'),
        onNextDate: () => emit('next-date'),
        reloadCurrentGameDetail: () => emit('retry-detail'),
      },
      captureSelector: '[data-testid="prediction-match-detail-root"]',
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_MATCH_TAB_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-match-detail-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[1080px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.match-tab-detail-section': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMatchTabDetailSection.tsx#PredictionMatchTabDetailSection') {
      throw new Error('prediction.match-tab-detail-section only supports PredictionMatchTabDetailSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('prediction.match-tab-detail-section only supports data, permissions, and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.match-tab-detail-section only supports its theme variant');
    }

    const data = requireStateValueFromMap<'error-503' | 'loading' | 'long-korean' | 'populated' | 'single' | 'unbroken-token'>(context, 'data', {
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap<'anonymous' | 'user'>(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const allowedTargets = data === 'error-503'
      ? new Set(['retry-detail'])
      : data === 'populated' || data === 'loading'
        ? new Set<string>()
        : new Set(['vote-home']);
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.match-tab-detail-section default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.match-tab-detail-section received unsupported target ${targetId ?? '<missing>'}`);
    }

    const panelProps = createPredictionMatchDetailPanelProps(data, permission === 'user');
    const gameId = panelProps.game.gameId;
    const emit = (value: string) => emitVisualQaInteraction(
      PREDICTION_MATCH_TAB_INTERACTION_EVENT,
      { value, gameId },
    );
    return {
      props: {
        currentDate: '2099-05-01',
        currentGame: panelProps.game,
        currentGameId: gameId,
        currentGameDetail: panelProps.gameDetail,
        currentGameDetailLoading: panelProps.gameDetailLoading,
        currentGameDetailRefreshing: panelProps.gameDetailRefreshing,
        currentGameDetailError: panelProps.gameDetailError,
        currentGameDetailErrorCode: panelProps.gameDetailErrorCode,
        userVote: { [gameId]: panelProps.userVote },
        currentUserVoteResolutionState: panelProps.userVoteResolutionState,
        votes: { [gameId]: { home: 3, away: 2 } },
        isLoggedIn: panelProps.isLoggedIn,
        isAuthLoading: panelProps.isAuthLoading,
        isVoteActionLocked: panelProps.isVoteActionLocked,
        predictionRecoveryPath: panelProps.predictionRecoveryPath,
        canMovePrevDate: panelProps.hasPrevDate,
        canMoveNextDate: panelProps.hasNextDate,
        isDetailRetryLoading: panelProps.isDetailRetryLoading,
        onVote: (team: string) => emit(`vote-${team}`),
        onPrevDate: () => emit('previous-date'),
        onNextDate: () => emit('next-date'),
        reloadCurrentGameDetail: () => emit('retry-detail'),
      },
      captureSelector: '[data-testid="prediction-match-detail-root"]',
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_MATCH_TAB_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-match-tab-detail-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[1080px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.vote-panel': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionVotePanel.tsx#PredictionVotePanel') {
      throw new Error('prediction.vote-panel only supports PredictionVotePanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.vote-panel only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => !['selection', 'theme'].includes(key))) {
      throw new Error('prediction.vote-panel only supports selection and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'error-503' | 'long-korean' | 'manual-required' | 'maximum-supported' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const selection = resolveDeclaredVariant<'away' | 'home' | 'none'>(context, 'selection', {
      away: 'away',
      home: 'home',
      none: 'none',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const isHidden = data === 'empty';
    const isDisabled = data === 'manual-required';
    const userVote = selection === 'none' ? null : selection;
    const allowedTargets = new Set<string>();
    if (!isHidden && !isDisabled) {
      allowedTargets.add('away');
      allowedTargets.add('home');
      if (userVote) allowedTargets.add('cancel');
    }
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.vote-panel default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.vote-panel received unsupported target ${targetId ?? '<missing>'}`);
    }
    const longTeamToken = `PREDICTION-TEAM-${'X'.repeat(36)}`;
    const game = {
      gameId: 'visual-qa-prediction-vote-game',
      gameDate: '2026-09-19',
      homeTeam: data === 'unbroken-token' ? longTeamToken : 'LG',
      awayTeam: data === 'unbroken-token' ? `PREDICTION-AWAY-${'Y'.repeat(32)}` : 'KT',
      stadium: 'Visual QA Stadium',
      gameStatus: data === 'manual-required' ? 'POSTPONED' : 'SCHEDULED',
    };
    return {
      props: {
        game,
        userVote,
        userVoteResolutionState: data === 'error-503' ? 'unknown-auth' : 'resolved',
        votePercentages: {
          totalVotes: data === 'maximum-supported' ? 999999999 : data === 'long-korean' ? 123456 : 42,
        },
        isDarkMode: theme === 'dark',
        isVoteOpen: !isDisabled,
        isVoteActionLocked: false,
        isPostponedOrCancelled: isDisabled,
        onVote: () => undefined,
      },
      captureSelector: '[data-testid="prediction-vote-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.scoreboard-section': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionScoreboardSection.tsx#PredictionScoreboardSection') {
      throw new Error('prediction.scoreboard-section only supports PredictionScoreboardSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.scoreboard-section only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.scoreboard-section only supports its theme variant');
    }
    const data = requireStateValueFromMap<'empty' | 'error-503' | 'long-korean' | 'manual-required' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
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
    const targetId = context.interactionTargetId;
    const hasExtraInnings = data === 'long-korean';
    const allowedTargets = hasExtraInnings
      ? new Set(['regular-innings', 'extra-innings'])
      : new Set<string>();
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.scoreboard-section default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.scoreboard-section received unsupported target ${targetId ?? '<missing>'}`);
    }
    const longTeamName = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 원정 긴 팀 이름'
      : data === 'unbroken-token'
        ? `AWAY-${'X'.repeat(48)}`
        : '원정팀';
    const homeTeamName = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 홈 긴 팀 이름'
      : data === 'unbroken-token'
        ? `HOME-${'Y'.repeat(48)}`
        : '홈팀';
    const inningRows: Record<number, { away?: number | null; home?: number | null }> = {};
    if (data === 'single' || data === 'error-503' || data === 'long-korean' || data === 'unbroken-token') {
      for (let inning = 1; inning <= 9; inning += 1) {
        inningRows[inning] = { away: inning % 3 === 0 ? 1 : 0, home: inning % 4 === 0 ? 2 : 0 };
      }
    }
    if (hasExtraInnings) {
      inningRows[10] = { away: 1, home: 0 };
      inningRows[11] = { away: null, home: null };
    }
    const isManualDataRequired = data === 'manual-required';
    const isLiveStatusError = data === 'error-503' || isManualDataRequired;
    return {
      props: {
        headingTextStyle: {},
        awayTeamNameStyle: {},
        homeTeamNameStyle: {},
        liveStatusError: isLiveStatusError
          ? data === 'error-503'
            ? '실시간 점수 갱신 상태를 확인하는 중입니다.'
            : '실시간 점수/이닝 데이터 준비가 필요합니다.'
          : null,
        liveStatusErrorCode: isLiveStatusError
          ? data === 'error-503' ? 'UPSTREAM_ERROR' : MANUAL_BASEBALL_DATA_REQUIRED_CODE
          : null,
        isManualLiveStatusError: isManualDataRequired,
        shouldShowManualScoreboardState: isManualDataRequired,
        inningRows,
        awayTeamName: longTeamName,
        homeTeamName,
        awayScoreForDisplay: data === 'empty' || isManualDataRequired ? '-' : 3,
        homeScoreForDisplay: data === 'empty' || isManualDataRequired ? '-' : 2,
      },
      captureSelector: '[data-testid="prediction-scoreboard"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.top-notice': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionTopNotice.tsx#PredictionTopNotice') {
      throw new Error('prediction.top-notice only supports PredictionTopNotice');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.top-notice only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => !['kind', 'theme'].includes(key))) {
      throw new Error('prediction.top-notice only supports kind and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'error-503' | 'loading' | 'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const kind = resolveDeclaredVariant<'END' | 'ERROR' | 'FUTURE' | 'INFO' | 'RUN'>(context, 'kind', {
      END: 'END',
      ERROR: 'ERROR',
      FUTURE: 'FUTURE',
      INFO: 'INFO',
      RUN: 'RUN',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const allowedTargets = new Set<string>();
    if (kind === 'RUN' && data === 'loading') {
      allowedTargets.add('dismiss-run');
      allowedTargets.add('resume-run');
    }
    if (kind === 'FUTURE' && data !== 'loading') {
      allowedTargets.add('retry-future');
      allowedTargets.add('return-future');
    }
    if (kind === 'ERROR') {
      allowedTargets.add(data === 'error-503' ? 'retry-past' : 'retry-vote');
      allowedTargets.add(data === 'error-503' ? 'return-past' : 'return-vote');
    }
    if (kind === 'INFO' && data === 'long-korean') {
      allowedTargets.add('retry-partial');
    }
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.top-notice default state does not accept interaction targets');
    }
    if (interaction === 'click' && (!targetId || !allowedTargets.has(targetId))) {
      throw new Error(`prediction.top-notice received unsupported target ${targetId ?? '<missing>'}`);
    }
    const longCopy = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 예측 공지 문구입니다. 안내와 복구 액션이 카드 밖으로 넘치지 않아야 합니다.'
      : data === 'unbroken-token'
        ? `PREDICTION-NOTICE-${'X'.repeat(180)}`
        : null;
    return {
      props: {
        kind,
        currentDateIndex: kind === 'END' && data === 'empty' ? 0 : 1,
        pastRangeLoadState: kind === 'INFO' && data === 'loading'
          ? 'loading'
          : kind === 'END' && data === 'empty'
            ? 'end'
            : 'error',
        pastRangeLoadErrorMessage: kind === 'ERROR' && data === 'error-503'
          ? longCopy || '이전 경기 조회에 실패했습니다.'
          : kind === 'END' && data === 'empty'
            ? '더 이상 이전 경기가 없습니다.'
            : null,
        futureRangeLoadState: kind === 'FUTURE' && data === 'loading' ? 'loading' : kind === 'END' && data !== 'empty' ? 'end' : 'error',
        futureRangeLoadErrorMessage: kind === 'FUTURE' || kind === 'END'
          ? longCopy || (kind === 'END' ? '더 이상 예정 경기가 없습니다.' : '미래 구간 조회에 실패했습니다.')
          : null,
        canLoadMorePast: false,
        canLoadMoreFuture: false,
        hasPastNavigation: true,
        isCurrentVotePartial: kind === 'INFO' && data === 'long-korean',
        currentVotePartialReason: kind === 'INFO' && data === 'long-korean' ? longCopy : null,
        voteStatusError: kind === 'ERROR' && data !== 'error-503' ? longCopy || '투표 집계 조회에 실패했습니다.' : null,
        isVoteRetryLoading: data === 'loading',
        isRunBannerDismissed: false,
        isRunInProgress: kind === 'RUN' && data === 'loading',
        runProgressMessage: kind === 'RUN' ? longCopy || '예측을 계산하는 중입니다.' : null,
        deepLinkNotice: kind === 'INFO' && data === 'single' ? '공유된 예측 링크를 확인했습니다.' : null,
        predictionRecoveryPath: '/prediction',
        onRetryLoadMorePastMatches: () => undefined,
        onRetryLoadMoreFutureMatches: () => undefined,
        onRetryVoteStatus: () => undefined,
        onRetryPartialVoteStatus: () => undefined,
        onDismissRunProgressBanner: () => undefined,
        onResumeRunProgressBanner: () => undefined,
      },
      captureSelector: '[data-testid="prediction-top-notice"], [data-testid="prediction-partial-result-notice"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.error-overlay': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionErrorOverlay.tsx#PredictionErrorOverlay') {
      throw new Error('prediction.error-overlay only supports PredictionErrorOverlay');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.error-overlay only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => !['error', 'theme'].includes(key))) {
      throw new Error('prediction.error-overlay only supports error and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const error = resolveDeclaredVariant<'auth-expired' | 'network' | 'partial' | 'validation'>(context, 'error', {
      'auth-expired': 'auth-expired',
      network: 'network',
      partial: 'partial',
      validation: 'validation',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const actionPriorityOrder = {
      'auth-expired': ['GO_LIST', 'GO_BACK'],
      network: ['RETRY', 'GO_LIST'],
      partial: ['FALLBACK_SIMPLE', 'GO_LIST'],
      validation: ['RETRY', 'GO_BACK'],
    }[error] as string[];
    const targetId = context.interactionTargetId;
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('prediction.error-overlay default state does not accept interaction targets');
    }
    if (interaction === 'click') {
      if (data === 'empty') {
        throw new Error('prediction.error-overlay closed state does not accept click interactions');
      }
      const allowedTargets = new Set(['close', ...actionPriorityOrder.map((action) => action.toLowerCase())]);
      if (!targetId || !allowedTargets.has(targetId.replace('action-', ''))) {
        throw new Error(`prediction.error-overlay received unsupported target ${targetId ?? '<missing>'}`);
      }
    }
    const message = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 오류 안내 문구입니다. 복구 액션과 설명이 다이얼로그 밖으로 넘치지 않아야 합니다.'
      : data === 'unbroken-token'
        ? `PREDICTION-ERROR-${'X'.repeat(180)}`
        : undefined;
    return {
      props: {
        isOpen: data !== 'empty',
        title: data === 'unbroken-token' ? `ERROR-TITLE-${'X'.repeat(80)}` : undefined,
        message,
        errorCode: {
          'auth-expired': 'AUTH_EXPIRED',
          network: 'NETWORK',
          partial: 'PARTIAL_DATA',
          validation: 'VALIDATION',
        }[error],
        copyKey: data === 'single' ? 'network_error_message' : undefined,
        actionPriorityOrder,
        onAction: () => undefined,
        onClose: () => undefined,
      },
      captureSelector: '[data-testid="prediction-error-overlay"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.coach-verdict-memo': (context) => {
    if (context.componentId !== 'src/components/prediction/CoachVerdictMemo.tsx#CoachVerdictMemo') {
      throw new Error('prediction.coach-verdict-memo only supports CoachVerdictMemo');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.coach-verdict-memo only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'result', 'theme'].includes(key))) {
      throw new Error('prediction.coach-verdict-memo only supports mode, result, and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'single'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
    });
    const mode = resolveDeclaredVariant<'analysis' | 'review'>(context, 'mode', {
      analysis: 'analysis',
      review: 'review',
    });
    const result = resolveDeclaredVariant<'canonical' | 'fallback'>(context, 'result', {
      canonical: 'canonical',
      fallback: 'fallback',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        verdict: coachVerdictCopy[data],
        isReviewMode: mode === 'review',
        isFallback: result === 'fallback',
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.risk-timeline': (context) => {
    if (context.componentId !== 'src/components/prediction/RiskTimeline.tsx#RiskTimeline') {
      throw new Error('prediction.risk-timeline only supports RiskTimeline');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.risk-timeline only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => !['polarity', 'theme'].includes(key))) {
      throw new Error('prediction.risk-timeline only supports polarity and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const polarity = resolveDeclaredVariant<'negative' | 'positive'>(context, 'polarity', {
      negative: 'negative',
      positive: 'positive',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        risks: coachRiskFixtures[data],
        isPositive: polarity === 'positive',
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.risk-versus': (context) => {
    if (context.componentId !== 'src/components/prediction/RiskVersus.tsx#RiskVersus') {
      throw new Error('prediction.risk-versus only supports RiskVersus');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.risk-versus only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => !['polarity', 'teams', 'theme'].includes(key))) {
      throw new Error('prediction.risk-versus only supports polarity, teams, and theme variants');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const polarity = resolveDeclaredVariant<'negative' | 'positive'>(context, 'polarity', {
      negative: 'negative',
      positive: 'positive',
    });
    const teams = resolveDeclaredVariant<'with-teams' | 'without-teams'>(context, 'teams', {
      'with-teams': 'with-teams',
      'without-teams': 'without-teams',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        risks: coachRiskFixtures[data],
        isPositive: polarity === 'positive',
        homeTeamId: teams === 'with-teams' ? 'LG' : undefined,
        awayTeamId: teams === 'with-teams' ? 'KIA' : undefined,
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.game-summary-timeline': (context) => {
    if (context.componentId !== 'src/components/prediction/GameSummaryTimeline.tsx#GameSummaryTimeline') {
      throw new Error('prediction.game-summary-timeline only supports GameSummaryTimeline');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.game-summary-timeline only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.game-summary-timeline only supports its theme variant');
    }
    const data = requireStateValueFromMap<keyof typeof gameSummaryTimelineFixtures>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        timelineEntries: gameSummaryTimelineFixtures[data],
        awayColor: '#2563eb',
        homeColor: '#dc2626',
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.deadline-live-banner': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionDeadlineLiveBanner.tsx#PredictionDeadlineLiveBanner') {
      throw new Error('prediction.deadline-live-banner only supports PredictionDeadlineLiveBanner');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.deadline-live-banner only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'refresh', 'theme'].includes(key))) {
      throw new Error('prediction.deadline-live-banner only supports mode, refresh, and theme variants');
    }
    requireStateValue(context, 'data', 'populated');
    const banner = resolveDeclaredVariant(context, 'mode', {
      'closing-soon': {
        mode: 'closing-soon' as const,
        minutesUntilStart: 20,
        headline: '승부예측 마감까지 20분',
        description: '아직 투표 전입니다. 경기 시작 전 승리 팀을 선택해보세요.',
      },
      'live-relay': {
        mode: 'live-relay' as const,
        minutesUntilStart: 0,
        headline: '실시간 경기 중계 진행 중',
        description: '문자중계와 이닝 스코어를 바로 확인하고 최신 상황으로 새로고침할 수 있습니다.',
      },
    });
    return {
      props: {
        banner,
        isRefreshing: resolveDeclaredVariant(context, 'refresh', { idle: false, refreshing: true }),
        onRefreshLive: () => emitVisualQaInteraction(PREDICTION_DEADLINE_BANNER_INTERACTION_EVENT, { value: 'refresh' }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_DEADLINE_BANNER_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-deadline-banner-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-3xl overflow-visible bg-background p-0 shadow-none',
      theme: resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' }),
    };
  },
  'prediction.live-relay-timeline': (context) => {
    if (context.componentId !== 'src/components/prediction/LiveRelayTimeline.tsx#LiveRelayTimeline') {
      throw new Error('prediction.live-relay-timeline only supports LiveRelayTimeline');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('prediction.live-relay-timeline only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.live-relay-timeline only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'manual-required': 'manual-required',
      single: 'single',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isManualError = data === 'manual-required';
    return {
      props: {
        events: liveRelayTimelineFixtures[data],
        errorMessage: isManualError ? '문자중계 데이터를 불러올 수 없습니다.' : null,
        errorCode: isManualError ? MANUAL_BASEBALL_DATA_REQUIRED_CODE : null,
        maxEvents: data === 'maximum-supported' ? 8 : 20,
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.match-tab-empty-state': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionMatchTabEmptyState.tsx#PredictionMatchTabEmptyState') {
      throw new Error('prediction.match-tab-empty-state only supports PredictionMatchTabEmptyState');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('prediction.match-tab-empty-state only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('prediction.match-tab-empty-state only supports its theme variant');
    }
    const data = requireStateValueFromMap<'long-korean' | 'single'>(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const hasNearestNavigation = data === 'long-korean';
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('prediction.match-tab-empty-state default state does not accept interaction targets');
    }
    if (interaction === 'click' && !['next-date', 'nearest-date', 'previous-date'].includes(context.interactionTargetId ?? '')) {
      throw new Error(`prediction.match-tab-empty-state received unsupported target ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (context.interactionTargetId === 'nearest-date' && !hasNearestNavigation) {
      throw new Error('prediction.match-tab-empty-state nearest-date requires long-korean data');
    }
    return {
      props: {
        currentDate: data === 'long-korean' ? '2026-10-31' : '2026-09-19',
        isToday: data === 'single',
        nearestNavigationDate: hasNearestNavigation
          ? { date: '2026-11-01', isPast: false }
          : null,
        canMovePrevDate: true,
        canMoveNextDate: true,
        onPrevDate: () => emitVisualQaInteraction(PREDICTION_EMPTY_INTERACTION_EVENT, { value: 'previous-date' }),
        onNextDate: () => emitVisualQaInteraction(PREDICTION_EMPTY_INTERACTION_EVENT, { value: 'next-date' }),
        onNearestNavigation: () => emitVisualQaInteraction(PREDICTION_EMPTY_INTERACTION_EVENT, { value: 'nearest-date' }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: PREDICTION_EMPTY_INTERACTION_EVENT,
        testId: 'visual-qa-prediction-empty-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'prediction.loading-view': (context) => ({
    props: {
      topNotice: resolveDeclaredVariant(context, 'topNotice', {
        missing: null,
        short: '예측 데이터를 준비하고 있습니다.',
        'long-korean': '경기 데이터 동기화가 진행 중이며 완료되는 즉시 예측 화면을 표시합니다.',
      }),
    },
  }),
  'prediction.matches-error': (context) => ({
    props: {
      ...resolvePredictionMatchesError(context),
      predictionRecoveryPath: '/prediction',
      onReloadMatches: () => {},
    },
  }),
  'prediction.game-powerup-inventory': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionGamePowerupInventory.tsx#PredictionGamePowerupInventory') {
      throw new Error('prediction.game-powerup-inventory only supports PredictionGamePowerupInventory');
    }
    const gameId = 'visual-qa-game';
    const inventory = resolveDeclaredVariant(context, 'inventory', retroFooterInventories);
    const viewerScope = getViewerQueryScope();
    return {
      props: { gameId },
      // usePowerups reads these two queries; seeding them keeps the scenario free of transport.
      queryData: [
        { queryKey: PRIVATE_QUERY_KEYS.powerupInventory(viewerScope), data: inventory.powerups },
        {
          queryKey: PRIVATE_QUERY_KEYS.activePowerups(viewerScope),
          data: inventory.activePowerups.map((type) => ({ type, gameId })),
        },
        // 연승 방어 배너는 자체 시나리오가 검증하므로 여기서는 비워 두고 전송만 막는다.
        { queryKey: PRIVATE_QUERY_KEYS.streakDefense(gameId, viewerScope), data: null },
      ],
      captureSelector: '[data-testid="prediction-game-powerup-inventory"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
      theme: resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' }),
    };
  },
  'prediction.streak-defense-banner': (context) => {
    if (context.componentId !== 'src/components/prediction/PredictionStreakDefenseBanner.tsx#PredictionStreakDefenseBanner') {
      throw new Error('prediction.streak-defense-banner only supports PredictionStreakDefenseBanner');
    }
    const gameId = 'visual-qa-game';
    const base: StreakDefenseSummary = {
      currentStreak: 4,
      maxStreak: 6,
      nextStreakMilestone: 5,
      winsToNextMilestone: 1,
      atRisk: true,
      goldenGloveCount: 2,
      magicBatCount: 1,
      scouterCount: 0,
      goldenGloveActiveForGame: false,
      magicBatActiveForGame: false,
      recommendedPowerup: 'GOLDEN_GLOVE',
      recommendationReason: '현재 4연승 중입니다. 골든 글러브로 1회 실패 시 연승 끊김을 방어하세요.',
    };
    const summary = resolveDeclaredVariant<StreakDefenseSummary>(context, 'status', {
      'at-risk': base,
      protected: {
        ...base,
        atRisk: false,
        goldenGloveActiveForGame: true,
        recommendedPowerup: null,
        recommendationReason: '이번 경기에 골든 글러브 연승 보호가 적용되어 있습니다.',
      },
      strategy: {
        ...base,
        currentStreak: 1,
        nextStreakMilestone: 3,
        winsToNextMilestone: 2,
        atRisk: false,
        recommendedPowerup: 'MAGIC_BAT',
        recommendationReason: '보유 중인 매직 배트를 적용해 이번 경기 예측 점수를 2배로 노려보세요.',
      },
    });
    return {
      props: { gameId, onQuickUsePowerup: async () => {} },
      queryData: [
        { queryKey: PRIVATE_QUERY_KEYS.streakDefense(gameId, getViewerQueryScope()), data: summary },
      ],
      captureSelector: '[data-testid="prediction-streak-defense-banner"]',
      surfaceClassName: 'block w-full max-w-xs overflow-visible bg-transparent p-0',
      theme: resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' }),
    };
  },
  'ranking.prediction': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/RankingPrediction.tsx#RankingPrediction',
    'ranking.prediction',
    'ranking-prediction-fallback',
    'ranking-prediction-probe',
    '순위 예측을 불러오는 중입니다.',
    'RankingPrediction 위임 경계가 준비되었습니다.',
  ),
  'ranking.share': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/RankingPredictionShare.tsx#RankingPredictionShare',
    'ranking.share',
    'ranking-prediction-share-fallback',
    'ranking-prediction-share-probe',
    '공유된 순위 예측을 불러오는 중입니다.',
    'RankingPredictionShare 위임 경계가 준비되었습니다.',
  ),
  'ranking.save-dialog': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 RankingPredictionSaveDialog state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/prediction/RankingPredictionSaveDialog.tsx#RankingPredictionSaveDialog'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
      || context.states.data !== 'single'
    ) {
      return failClosed();
    }
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const phase = {
      closed: 'closed',
      idle: 'idle',
      saving: 'saving',
    }[context.variants.phase ?? ''];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const pointerTargets: Record<string, ReadonlySet<string>> = {
      hover: new Set(['close', 'cancel', 'confirm']),
      'focus-visible': new Set(['close', 'cancel', 'confirm']),
      pressed: new Set(['close', 'cancel', 'confirm']),
      selected: new Set(['close', 'cancel', 'confirm', 'backdrop']),
      'keyboard-navigation': new Set([
        'escape',
        'tab-close-to-cancel',
        'tab-cancel-to-confirm',
        'shift-tab-close-to-confirm',
        'enter-confirm',
        'space-cancel',
      ]),
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : phase === 'idle'
        && theme === 'light'
        && pointerTargets[interaction]?.has(target ?? '') === true;
    if (!validInteraction) return failClosed();
    return {
      props: {
        initialOpen: phase !== 'closed',
        initialSaving: phase === 'saving',
        scenarioKey: `single:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'ranking.completion-panel': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 RankingPredictionCompletionPanel state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/prediction/RankingPredictionCompletionPanel.tsx#RankingPredictionCompletionPanel'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
    ) {
      return failClosed();
    }
    const data = {
      'null-optional': 'null-optional',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    }[context.states.data ?? ''];
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const phase = {
      complete: 'complete',
      'ready-to-save': 'ready-to-save',
      saved: 'saved',
    }[context.variants.phase ?? ''];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const targetPhases: Record<string, string> = {
      'complete-hover': 'complete',
      'save-hover': 'ready-to-save',
      'share-hover': 'saved',
      'complete-focus': 'complete',
      'save-focus': 'ready-to-save',
      'share-focus': 'saved',
      'complete-pressed': 'complete',
      'save-pressed': 'ready-to-save',
      'share-pressed': 'saved',
      'complete-click': 'complete',
      'save-click': 'ready-to-save',
      'share-click': 'saved',
      'complete-enter': 'complete',
      'complete-space': 'complete',
      'save-enter': 'ready-to-save',
      'save-space': 'ready-to-save',
      'share-enter': 'saved',
      'share-space': 'saved',
      'tab-save-share': 'ready-to-save',
      'shift-tab-share-save': 'ready-to-save',
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : data === 'single'
        && theme === 'light'
        && targetPhases[target ?? ''] === phase;
    if (!validInteraction) return failClosed();
    return {
      props: {
        data,
        initialPhase: phase,
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: '[data-testid="ranking-completion-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'loading.no-props': () => ({ props: {} }),
};