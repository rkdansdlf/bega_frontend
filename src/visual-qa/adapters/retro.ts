import {
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
  retroFooterInventories,
  retroAvatarDataUrl,
} from './shared';

const retroPowerupCountValues = {
  0: 0,
  1: 1,
  max: Number.MAX_SAFE_INTEGER,
};

const retroPowerupActiveSets: Record<string, string[]> = {
  none: [],
  'magic-bat': ['MAGIC_BAT'],
  'golden-glove': ['GOLDEN_GLOVE'],
  scouter: ['SCOUTER'],
  'magic-bat-golden-glove': ['MAGIC_BAT', 'GOLDEN_GLOVE'],
  'magic-bat-scouter': ['MAGIC_BAT', 'SCOUTER'],
  'golden-glove-scouter': ['GOLDEN_GLOVE', 'SCOUTER'],
  all: ['MAGIC_BAT', 'GOLDEN_GLOVE', 'SCOUTER'],
};

const retroPowerupHandlers: Record<string, ((type: string) => Promise<void>) | undefined> = {
  missing: undefined,
  idle: async () => {},
  pending: () => new Promise<void>(() => {}),
  error: async () => { throw new Error('Visual QA power-up use failed'); },
  success: async () => {},
};

const retroUserStatsIdentities = {
  'normal-image': {
    profileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2300ffff"/%3E%3C/svg%3E',
    userName: '비주얼 QA',
  },
  'missing-image': {
    profileImageUrl: undefined,
    userName: '비주얼 QA',
  },
  'broken-image': {
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    userName: '비주얼 QA',
  },
  'long-korean': {
    profileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%23ff00ff"/%3E%3C/svg%3E',
    userName: '가장 긴 사용자 이름이 모바일 통계 패널 안에서도 안전하게 줄바꿈되는 상태',
  },
  'unbroken-token-broken-image': {
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    userName: `USER-${'X'.repeat(160)}`,
  },
};

const retroUserStatsMetrics = {
  'zero-null': {
    accuracy: undefined,
    maxStreak: 0,
    seasonScore: 0,
    totalScore: 0,
  },
  normal: {
    accuracy: 72.5,
    maxStreak: 2,
    seasonScore: 987,
    totalScore: 456,
  },
  compact: {
    accuracy: 100,
    maxStreak: 99,
    seasonScore: 1000,
    totalScore: 1000000,
  },
  'maximum-supported': {
    accuracy: 100,
    maxStreak: Number.MAX_SAFE_INTEGER,
    seasonScore: Number.MAX_SAFE_INTEGER,
    totalScore: Number.MAX_SAFE_INTEGER,
  },
};

const retroUserStatsRanks = {
  first: 1,
  second: 2,
  third: 3,
  'top-ten': 10,
  regular: 11,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const retroUserStatsStreaks = {
  none: 0,
  low: 1,
  combo: 3,
  hot: 5,
  fire: 7,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const retroUserStatsXp = {
  'rookie-start': {
    experiencePoints: 0,
    level: 1,
    nextLevelExp: 100,
  },
  'minor-partial': {
    experiencePoints: 11050,
    level: 11,
    nextLevelExp: 12100,
  },
  'major-complete': {
    experiencePoints: 96100,
    level: 31,
    nextLevelExp: 96100,
  },
  'hall-overflow': {
    experiencePoints: 999999,
    level: 61,
    nextLevelExp: 372100,
  },
  'maximum-supported': {
    experiencePoints: Number.MAX_SAFE_INTEGER,
    level: 999,
    nextLevelExp: Number.MAX_SAFE_INTEGER,
  },
};

const retroLevelValues = {
  hall: {
    'boundary-maximum': 999,
    'boundary-minimum': 61,
  },
  major: {
    'boundary-maximum': 60,
    'boundary-minimum': 31,
  },
  minor: {
    'boundary-maximum': 30,
    'boundary-minimum': 11,
  },
  rookie: {
    'boundary-maximum': 10,
    'boundary-minimum': 1,
  },
};

const retroProgressValues = {
  complete: { max: 100, value: 100 },
  negative: { max: 100, value: -20 },
  overflow: { max: 100, value: 160 },
  partial: { max: 100, value: 37 },
  zero: { max: 100, value: 0 },
  'zero-maximum': { max: 0, value: 37 },
};

const retroLeaderboardRowData = {
  'broken-image': {
    level: 31,
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    score: 456_789,
    streak: 4,
    userName: '이미지 실패 사용자',
  },
  'long-korean': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 345_678,
    streak: 12,
    userName: '모바일 화면에서도 긴 한국어 사용자 이름이 안전하게 줄임표로 표시되는지 확인합니다',
  },
  'maximum-supported': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: Number.MAX_SAFE_INTEGER,
    streak: Number.MAX_SAFE_INTEGER,
    userName: '최대 점수',
  },
  'missing-image': {
    level: 31,
    score: 234_567,
    streak: 0,
    userName: '기본 아바타 사용자',
  },
  single: {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 123_456,
    streak: 7,
    userName: '비주얼 QA',
  },
  'unbroken-token': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 567_890,
    streak: 21,
    userName: `USER-${'X'.repeat(160)}`,
  },
};

const retroComboStreaks = {
  amazing: {
    'boundary-minimum': 5,
    'maximum-supported': 6,
  },
  combo: {
    'boundary-minimum': 3,
    'maximum-supported': 4,
  },
  fire: {
    'boundary-minimum': 7,
    'maximum-supported': 9,
  },
  legendary: {
    'boundary-minimum': 10,
    'maximum-supported': Number.MAX_SAFE_INTEGER,
  },
  nice: {
    'boundary-minimum': 1,
    'maximum-supported': 2,
  },
};

const retroComboScores = {
  maximum: Number.MAX_SAFE_INTEGER,
  positive: 12_345,
  zero: 0,
};

const retroFlickerCopy = {
  'long-korean': '모바일 화면에서 깜빡임 효과가 적용된 긴 한국어 문구를 확인합니다',
  single: 'FLICKER',
  'unbroken-token': `FLICKER-${'X'.repeat(160)}`,
};

const retroGlitchCopy = {
  'long-korean': '모바일 화면에서 글리치 효과가 적용된 긴 한국어 문구를 확인합니다',
  single: 'GLITCH',
  'unbroken-token': `GLITCH-${'X'.repeat(160)}`,
};

const retroDotMatrixCopy = {
  'long-korean': '모바일 화면에서도 도트 매트릭스 안내 문구가 안전하게 줄바꿈되는지 확인합니다',
  single: '도트 매트릭스',
  'unbroken-token': `DOT-MATRIX-${'X'.repeat(160)}`,
};

const retroAnimatedCrownCopy = {
  'long-korean': '모바일 화면의 우승 왕관 장식',
  single: '👑',
  'unbroken-token': `CROWN-${'X'.repeat(160)}`,
};

const retroPixelCrownCopy = {
  'long-korean': '모바일 화면의 픽셀 왕관 장식',
  single: '♛',
  'unbroken-token': `PIXEL-CROWN-${'X'.repeat(160)}`,
};

const retroButtonCopy = {
  'long-korean': '모바일 화면에서도 안전하게 동작하는 긴 작업 버튼',
  single: '확인',
  'unbroken-token': `BUTTON-${'X'.repeat(160)}`,
};

const retroCardCopy = {
  'long-korean': '모바일 화면에서도 긴 한국어 카드 내용이 안전하게 줄바꿈되는지 확인합니다',
  single: '레트로 카드',
  'unbroken-token': `CARD-${'X'.repeat(160)}`,
};

const retroContainerCopy = {
  'long-korean': '모바일 화면에서도 긴 한국어 컨테이너 내용이 안전하게 줄바꿈되는지 확인합니다',
  single: '레트로 컨테이너',
  'unbroken-token': `CONTAINER-${'X'.repeat(160)}`,
};

const retroEmptyStateCopy = {
  'long-korean': '모바일 화면에서 표시할 기록이 아직 없습니다. 새로운 활동을 시작하면 이 영역에 내용이 표시됩니다.',
  single: '표시할 내용이 없습니다',
  'unbroken-token': `EMPTY-${'X'.repeat(160)}`,
};

const retroTickerCopy = {
  empty: null,
  'long-korean': '모바일 화면에서도 긴 실시간 알림 문구가 흐르는 동안 안전하게 표시되는지 확인합니다',
  single: '새로운 예측 결과가 집계되었습니다',
  'unbroken-token': `TICKER-${'X'.repeat(160)}`,
};

const retroFooterHotStreaks = {
  empty: [],
  'long-korean': [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 12,
    userName: '모바일 화면에서도 긴 한국어 사용자 이름과 연승 정보가 안전하게 표시되는지 확인합니다',
  }],
  'maximum-supported': [{
    level: 61,
    rank: 1,
    score: Number.MAX_SAFE_INTEGER,
    streak: Number.MAX_SAFE_INTEGER,
    userName: '최대 연승 사용자',
  }],
  single: [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 7,
    userName: '연승 사용자',
  }],
  'unbroken-token': [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 21,
    userName: `HOT-STREAK-${'X'.repeat(160)}`,
  }],
};

const retroRankBadgeCopy = {
  'long-korean': '정규시즌 통합 순위 안내 문구',
  'maximum-supported': String(Number.MAX_SAFE_INTEGER),
  single: '1',
  'unbroken-token': `RANK-${'X'.repeat(160)}`,
};

const retroNumericCopy = {
  'long-korean': '시즌 누적 최고 점수 안내 문구',
  'maximum-supported': String(Number.MAX_SAFE_INTEGER),
  negative: '-12,345',
  single: '12,345',
  'unbroken-token': `SCORE-${'X'.repeat(160)}`,
  zero: '0',
};

const retroStreakValues = {
  combo: {
    'boundary-minimum': 3,
    'maximum-supported': 4,
  },
  fire: {
    'boundary-minimum': 7,
    'maximum-supported': Number.MAX_SAFE_INTEGER,
  },
  hot: {
    'boundary-minimum': 5,
    'maximum-supported': 6,
  },
  low: {
    'boundary-minimum': 0,
    'maximum-supported': 2,
  },
};

export const retroStateAdapters: Record<string, ComponentStateAdapter> = {
  'retro.authenticated-leaderboard': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/retro/AuthenticatedRetroLeaderboard.tsx#AuthenticatedRetroLeaderboard',
    'retro.authenticated-leaderboard',
    'authenticated-retro-leaderboard-fallback',
    'authenticated-retro-leaderboard-probe',
    '개인 랭킹을 불러오는 중입니다.',
    'AuthenticatedRetroLeaderboard 위임 경계가 준비되었습니다.',
  ),
  'retro.powerup-game-selector': (context) => {
    if (context.componentId !== 'src/components/retro/PowerupGameSelector.tsx#PowerupGameSelector'
      || Object.keys(context.variants).length > 0) {
      throw new Error('retro.powerup-game-selector only supports its declared data and interaction states');
    }
    requireStateValue(context, 'data', 'manual-required');
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    requireStateValue(context, 'system', 'online');
    return {
      props: {
        onSelectGame: () => {},
        selectedGameId: '',
      },
      captureSelector: '[data-testid="retro-powerup-game-selector"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme: 'dark',
    };
  },
  'retro.leaderboard': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/retro/RetroLeaderboard.tsx#RetroLeaderboard',
    'retro.leaderboard',
    'retro-leaderboard-fallback',
    'retro-leaderboard-probe',
    '레트로 랭킹을 불러오는 중입니다.',
    'RetroLeaderboard 위임 경계가 준비되었습니다.',
  ),
  'retro.animated-crown': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroAnimatedCrownCopy),
      'data-testid': 'retro-animated-crown',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-animated-crown"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ffd700]',
  }),
  'retro.combo-animation': (context) => {
    const streakValues = resolveDeclaredVariant(context, 'streakTier', retroComboStreaks);
    return {
      props: {
        autoHideMs: null,
        containerTestId: 'retro-combo-animation',
        onComplete: () => {},
        particleRandom: () => 0.25,
        score: resolveDeclaredVariant(context, 'score', retroComboScores),
        show: true,
        streak: requireStateValueFromMap(context, 'data', streakValues),
      },
      captureSelector: '[data-testid="retro-combo-animation"]',
      surfaceClassName: 'relative block h-[568px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
    };
  },
  'retro.dot-matrix-text': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroDotMatrixCopy),
      'data-testid': 'retro-dot-matrix-text',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-dot-matrix-text"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ff80ff]',
  }),
  'retro.flicker-text': (context) => ({
    props: {
      $active: resolveDeclaredVariant(context, 'active', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroFlickerCopy),
      'data-testid': 'retro-flicker-text',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-flicker-text"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#00ffff]',
  }),
  'retro.glitch-wrapper': (context) => ({
    props: {
      $active: resolveDeclaredVariant(context, 'active', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroGlitchCopy),
      'data-testid': 'retro-glitch-wrapper',
      style: {
        animationPlayState: 'paused',
        background: '#10102a',
        border: '2px solid #ff00ff',
        color: '#00ffff',
        padding: '12px',
      },
    },
    captureSelector: '[data-testid="retro-glitch-wrapper"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.leaderboard-decorations': () => ({
    props: {},
    captureSelector: '[data-testid="retro-leaderboard-decorations"]',
    surfaceClassName: 'relative block h-[568px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.leaderboard-footer-panels': (context) => ({
    props: {
      ...resolveDeclaredVariant(context, 'inventory', retroFooterInventories),
      containerTestId: 'retro-leaderboard-footer-panels',
      hotStreaks: requireStateValueFromMap(context, 'data', retroFooterHotStreaks),
      onUsePowerup: resolveDeclaredVariant(context, 'handler', {
        missing: undefined,
        present: async () => {},
      }),
    },
    captureSelector: '[data-testid="retro-leaderboard-footer-panels"]',
    surfaceClassName: 'block w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.leaderboard-row': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      hover: true,
    });
    const rank = resolveDeclaredVariant(context, 'rankTier', {
      first: 1,
      other: 42,
      second: 2,
      third: 3,
    });
    return {
      props: {
        containerTestId: 'retro-leaderboard-row',
        entry: {
          ...requireStateValueFromMap(context, 'data', retroLeaderboardRowData),
          rank,
          rankChange: resolveDeclaredVariant(context, 'rankChange', {
            down: -3,
            steady: undefined,
            up: 3,
          }),
        },
        isCurrentUser: resolveDeclaredVariant(context, 'currentUser', {
          false: false,
          true: true,
        }),
        rank,
      },
      captureSelector: '[data-testid="retro-leaderboard-row"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'retro.leaderboard-rules-overlay': () => ({
    props: { onClose: () => {} },
    captureSelector: '[data-testid="retro-leaderboard-rules-overlay"]',
    surfaceClassName: 'relative block h-[620px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.level-badge': (context) => {
    const tierValues = resolveDeclaredVariant(context, 'tier', retroLevelValues);
    return {
      props: {
        className: undefined,
        compact: resolveDeclaredVariant(context, 'compact', {
          false: false,
          true: true,
        }),
        containerTestId: 'retro-level-badge',
        level: requireStateValueFromMap(context, 'data', tierValues),
        showTitle: resolveDeclaredVariant(context, 'showTitle', {
          false: false,
          true: true,
        }),
      },
      captureSelector: '[data-testid="retro-level-badge"]',
      surfaceClassName: 'flex min-h-24 w-full items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
    };
  },
  'retro.news-ticker': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      hover: true,
    });
    const text = requireStateValueFromMap(context, 'data', retroTickerCopy);
    const type = resolveDeclaredVariant(context, 'type', {
      fire: 'fire',
      levelup: 'levelup',
      normal: 'normal',
      perfect: 'perfect',
      streak: 'streak',
      upset: 'upset',
    });
    return {
      props: {
        containerTestId: 'retro-news-ticker',
        messages: text === null ? [] : [{ id: 'visual-qa-ticker', text, type }],
        speed: resolveDeclaredVariant(context, 'speed', {
          default: 50,
          fast: 200,
          slow: 10,
        }),
      },
      captureSelector: '[data-testid="retro-news-ticker"]',
      surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-0',
    };
  },
  'retro.pixel-crown': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroPixelCrownCopy),
      'data-testid': 'retro-pixel-crown',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-pixel-crown"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ffd700]',
  }),
  'retro.pixel-empty-state': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroEmptyStateCopy),
      'data-testid': 'retro-pixel-empty-state',
      style: { color: '#d4d4e8', fontFamily: "'Galmuri11', 'Galmuri9', sans-serif" },
    },
    captureSelector: '[data-testid="retro-pixel-empty-state"]',
    surfaceClassName: 'block w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.pixel-progress-bar': (context) => {
    const progress = requireStateValueFromMap(context, 'data', retroProgressValues);
    const label = resolveDeclaredVariant(context, 'label', {
      default: { label: undefined, showLabel: true },
      hidden: { label: undefined, showLabel: false },
      'long-korean': {
        label: '다음 레벨까지 필요한 경험치 진행 상황을 확인합니다',
        showLabel: true,
      },
      'unbroken-token': {
        label: `PROGRESS-${'X'.repeat(120)}`,
        showLabel: true,
      },
    });
    return {
      props: {
        ...progress,
        ...label,
        color: resolveDeclaredVariant(context, 'color', {
          custom: '#ff00ff',
          default: undefined,
        }),
        containerTestId: 'retro-pixel-progress-bar',
        size: resolveDeclaredVariant(context, 'size', {
          lg: 'lg',
          md: 'md',
          sm: 'sm',
        }),
      },
      captureSelector: '[data-testid="retro-pixel-progress-bar"]',
      surfaceClassName: 'block min-h-20 w-full max-w-[288px] overflow-visible bg-[#1a1a2e] p-4',
    };
  },
  'retro.power-up-inventory': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      open: 'open',
      pressed: 'pressed',
      selected: 'selected',
    });
    const handlerName = context.variants.handler;
    const onUsePowerup = resolveDeclaredVariant(context, 'handler', retroPowerupHandlers);
    if (interaction !== 'default') {
      const expectedSuffix = interaction === 'selected' ? handlerName : interaction;
      const targetPattern = new RegExp(`^(magic-bat|golden-glove|scouter)-${expectedSuffix}$`);
      if (!context.interactionTargetId || !targetPattern.test(context.interactionTargetId)) {
        throw new Error(
          `지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`,
        );
      }
    }
    const modalCapture = interaction === 'open'
      || (interaction === 'selected' && handlerName !== 'success');
    return {
      props: {
        activePowerups: resolveDeclaredVariant(context, 'activeSet', retroPowerupActiveSets),
        containerTestId: 'retro-powerup-inventory',
        disabled: resolveDeclaredVariant(context, 'disabled', {
          false: false,
          true: true,
        }),
        onUsePowerup,
        powerups: {
          MAGIC_BAT: resolveDeclaredVariant(context, 'magicBatCount', retroPowerupCountValues),
          GOLDEN_GLOVE: resolveDeclaredVariant(context, 'goldenGloveCount', retroPowerupCountValues),
          SCOUTER: resolveDeclaredVariant(context, 'scouterCount', retroPowerupCountValues),
        },
      },
      captureSelector: modalCapture
        ? '[data-testid="retro-powerup-modal-content"]'
        : '[data-testid="retro-powerup-inventory"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'retro.user-stats-panel': (context) => {
    requireStateValue(context, 'data', 'populated');
    return {
      props: {
        containerTestId: 'retro-user-stats-panel',
        stats: {
          userId: 1,
          ...resolveDeclaredVariant(context, 'identity', retroUserStatsIdentities),
          ...resolveDeclaredVariant(context, 'metrics', retroUserStatsMetrics),
          rank: resolveDeclaredVariant(context, 'rank', retroUserStatsRanks),
          currentStreak: resolveDeclaredVariant(context, 'streak', retroUserStatsStreaks),
          ...resolveDeclaredVariant(context, 'xp', retroUserStatsXp),
        },
      },
      captureSelector: '[data-testid="retro-user-stats-panel"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'retro.pixel-number': (context) => ({
    props: {
      $color: resolveDeclaredVariant(context, 'color', {
        custom: '#00ffff',
        default: undefined,
      }),
      children: requireStateValueFromMap(context, 'data', retroNumericCopy),
      'data-testid': 'retro-pixel-number',
    },
    captureSelector: '[data-testid="retro-pixel-number"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.rank-badge': (context) => ({
    props: {
      $rank: resolveDeclaredVariant(context, 'rankTier', {
        first: 1,
        other: 4,
        second: 2,
        third: 3,
      }),
      children: requireStateValueFromMap(context, 'data', retroRankBadgeCopy),
      'data-testid': 'retro-rank-badge',
    },
    captureSelector: '[data-testid="retro-rank-badge"]',
    surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.retro-button': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      hover: true,
      pressed: true,
    });
    return {
      props: {
        $variant: resolveDeclaredVariant(context, 'tone', {
          danger: 'danger',
          primary: 'primary',
          secondary: 'secondary',
        }),
        children: requireStateValueFromMap(context, 'data', retroButtonCopy),
        'data-testid': 'retro-button',
        disabled: resolveDeclaredVariant(context, 'disabled', {
          false: false,
          true: true,
        }),
        onClick: () => {},
        type: 'button',
      },
      surfaceClassName: 'flex min-h-28 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
    };
  },
  'retro.leaderboard-rival-promotion-card': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });

    const isChampion = data === 'empty';
    const isLongKorean = data === 'long-korean';

    return {
      props: {
        initialSummary: isChampion
          ? {
            scope: 'season',
            myRank: 1,
            totalRankedUsers: 50,
            myScore: 9900,
            myLevel: 65,
            currentStreak: 4,
            nextWinComboPoints: 500,
            currentTierName: 'HALL_OF_FAME',
            currentTierLabel: '명예의 전당',
            nextTierName: null,
            nextTierLabel: null,
            pointsToNextTier: 0,
            estimatedWinsToNextTier: 0,
            pointsToOvertakeNextRival: 0,
            estimatedWinsToOvertakeNextRival: 0,
            rivalsAhead: [],
            rivalsBehind: [],
          }
          : {
            scope: 'season',
            myRank: 3,
            totalRankedUsers: 50,
            myScore: 1300,
            myLevel: 9,
            currentStreak: 2,
            nextWinComboPoints: 300,
            currentTierName: 'ROOKIE',
            currentTierLabel: '루키',
            nextTierName: 'MINOR_LEAGUER',
            nextTierLabel: '마이너리거',
            pointsToNextTier: 3000,
            estimatedWinsToNextTier: 30,
            pointsToOvertakeNextRival: 251,
            estimatedWinsToOvertakeNextRival: 1,
            rivalsAhead: [
              {
                rank: 1,
                handle: '@ace',
                userName: isLongKorean
                  ? '모바일 화면에서도 자연스럽게 줄바꿈되는 매우 긴 시즌 선두 닉네임'
                  : '에이스',
                score: 2000,
                scoreGap: 700,
                userLevel: 12,
                tierLabel: '마이너리거',
              },
              {
                rank: 2,
                handle: '@closer',
                userName: isLongKorean
                  ? '좁은 화면에서도 가로 넘침 없이 표시되는 바로 위 라이벌 닉네임'
                  : '마무리',
                score: 1550,
                scoreGap: 250,
                userLevel: 10,
                tierLabel: '루키',
              },
            ],
            rivalsBehind: [
              {
                rank: 4,
                handle: '@rookie4',
                userName: isLongKorean
                  ? '뒤에서 빠르게 추격하고 있는 매우 긴 라이벌 사용자 이름'
                  : '추격자',
                score: 1100,
                scoreGap: 200,
                userLevel: 8,
                tierLabel: '루키',
              },
            ],
          },
      },
      captureSelector: '[data-testid="leaderboard-rival-promotion-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-3xl overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'retro.leaderboard-streak-milestone-card': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const isEmpty = data === 'empty';
    const nextTarget = isEmpty ? 3 : 5;

    return {
      props: {
        summary: {
          currentStreak: isEmpty ? 0 : 4,
          maxStreak: isEmpty ? 0 : 7,
          nextMilestoneTarget: nextTarget,
          remainingToNextMilestone: isEmpty ? 3 : 1,
          progressPercent: isEmpty ? 0 : 80,
          headline: isEmpty
            ? '첫 적중으로 3연승 도전을 시작해 보세요.'
            : '5연승까지 1번 더 맞히면 돼요.',
          milestones: [3, 5, 7, 10, 15, 20].map((targetStreak) => ({
            targetStreak,
            achieved: !isEmpty && targetStreak <= 7,
            nextTarget: targetStreak === nextTarget,
          })),
        },
      },
      captureSelector: '[data-testid="leaderboard-streak-milestone-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-3xl overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'retro.leaderboard-weekly-recap-view': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: 'single',
      'long-korean': 'long-korean',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const isLongKorean = data === 'long-korean';

    return {
      props: {
        recap: {
          periodDays: 7,
          periodStart: '2026-04-08',
          periodEnd: '2026-04-14',
          periodScore: 350,
          currentTotalScore: 12350,
          estimatedTotalRank: 4,
          estimatedRankGain: isLongKorean ? 0 : 3,
          correctPredictionCount: 6,
          upsetBonusCount: 1,
          perfectDayCount: 1,
          streakBonusCount: 2,
          currentStreak: 3,
          maxStreak: 6,
          overallAccuracyPercent: 68.5,
          topEventLabel: '퍼펙트 데이',
          headline: isLongKorean
            ? '좁은 모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 주간 예측 리캡 안내 문구입니다.'
            : '최근 7일간 퍼펙트 데이 달성! +350점으로 상승세입니다.',
        },
        days: 7,
        onDaysChange: () => {},
      },
      captureSelector: '[data-testid="leaderboard-weekly-recap-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-3xl overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'retro.retro-card': (context) => ({
    props: {
      ...resolveDeclaredVariant(context, 'glow', {
        custom: { $glow: true, $glowColor: '#ff66ff' },
        default: { $glow: true, $glowColor: undefined },
        off: { $glow: false, $glowColor: undefined },
      }),
      children: requireStateValueFromMap(context, 'data', retroCardCopy),
      'data-testid': 'retro-card',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-card"]',
    surfaceClassName: 'flex min-h-36 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#d4d4e8]',
  }),
  'retro.retro-container': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroContainerCopy),
      'data-testid': 'retro-container',
      style: {
        color: '#d4d4e8',
        fontFamily: "'Galmuri11', 'Galmuri9', sans-serif",
        padding: '16px',
        width: '100%',
      },
    },
    captureSelector: '[data-testid="retro-container"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.retro-divider': () => ({
    props: { 'data-testid': 'retro-divider' },
    captureSelector: '[data-testid="retro-divider"]',
    surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.score-display': (context) => ({
    props: {
      $animate: resolveDeclaredVariant(context, 'animate', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroNumericCopy),
      'data-testid': 'retro-score-display',
    },
    captureSelector: '[data-testid="retro-score-display"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.streak-counter': (context) => {
    const streakValues = resolveDeclaredVariant(context, 'streakTier', retroStreakValues);
    const streak = requireStateValueFromMap(context, 'data', streakValues);
    return {
      props: {
        $streak: streak,
        children: resolveDeclaredVariant(context, 'label', {
          default: `${streak}연승`,
          'long-korean': '현재 이어지고 있는 연승 기록을 확인합니다',
          'unbroken-token': `STREAK-${'X'.repeat(160)}`,
        }),
        'data-testid': 'retro-streak-counter',
        style: { animationPlayState: 'paused' },
      },
      captureSelector: '[data-testid="retro-streak-counter"]',
      surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
    };
  },
};
