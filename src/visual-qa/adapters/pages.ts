import { createElement } from 'react';
import type { SeatViewPhoto } from '../../api/diary';
import type { Party } from '../../types/mate';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
  validVisualQaImage,
  makeVisualQaNoticePost,
  brokenVisualQaImage,
} from './shared';
import { createMatePartyCardFixture } from './mate';

const visualQaNoticePosts = {
  empty: [],
  single: [makeVisualQaNoticePost(1, { content: '서비스 이용 안내' })],
  'long-korean': [makeVisualQaNoticePost(1, {
    author: '모바일 화면에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 운영자 이름',
    content: '공지사항 제목이 가장 좁은 모바일 화면에서도 카드 경계와 아이콘 영역을 침범하지 않고 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 안내입니다.',
    timeAgo: '아주 오래 전 업데이트된 공지사항',
  })],
  'unbroken-token': [makeVisualQaNoticePost(1, {
    author: `NOTICE-AUTHOR-${'UNBROKEN'.repeat(16)}`,
    content: `NOTICE-${'UNBROKEN'.repeat(24)}`,
    timeAgo: `NOTICE-TIME-${'UNBROKEN'.repeat(12)}`,
  })],
  'maximum-supported': Array.from({ length: 31 }, (_, index) => makeVisualQaNoticePost(
    index + 1,
    { content: `페이지 이동을 검증하는 공지사항 ${index + 1}` },
  )),
};

const resolvePagePrimitiveCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      action: '시작하기',
      body: '페이지 섹션의 본문 내용입니다.',
      description: '페이지 섹션 설명입니다.',
      secondaryAction: '더 알아보기',
      title: '페이지 섹션 제목',
    },
    'long-korean': {
      action: '지금 바로 모든 기능과 경기 정보를 확인하기',
      body: '모바일 화면에서도 페이지 섹션의 긴 한국어 본문이 자연스럽게 여러 줄로 표시되고 인접한 레이아웃을 밀어내지 않는지 확인합니다.',
      description: '긴 설명 문구와 제목, 작업 버튼이 좁은 화면 안에서 서로 겹치지 않고 읽기 쉬운 간격을 유지해야 합니다.',
      secondaryAction: '서비스 이용 방법을 자세히 살펴보기',
      title: '모바일 화면을 위한 길고 구체적인 페이지 섹션 제목입니다',
    },
    'unbroken-token': {
      action: `PAGE-ACTION-${'A'.repeat(120)}`,
      body: `PAGE-BODY-${'B'.repeat(220)}`,
      description: `PAGE-DESCRIPTION-${'D'.repeat(180)}`,
      secondaryAction: `PAGE-SECONDARY-${'S'.repeat(120)}`,
      title: `PAGE-TITLE-${'T'.repeat(140)}`,
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const pagePrimitiveChildren = (copy: ReturnType<typeof resolvePagePrimitiveCopy>) => [
  createElement(
    'h3',
    { className: 'text-xl font-semibold [overflow-wrap:anywhere]', key: 'title' },
    copy.title,
  ),
  createElement(
    'p',
    { className: 'text-sm text-slate-600 [overflow-wrap:anywhere]', key: 'body' },
    copy.body,
  ),
];

const pagePrimitiveSurface = 'block min-h-24 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none';

const leaderboardRuntimeDataStates = [
  'broken-image',
  'empty',
  'loading',
  'long-korean',
  'maximum-supported',
  'populated',
  'unbroken-token',
] as const;

const resolveLeaderboardRuntimeData = (context: ComponentStateAdapterContext) => {
  const dataState = context.states.data;
  if (!leaderboardRuntimeDataStates.some((state) => state === dataState)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
  }

  const entryCount = dataState === 'maximum-supported'
    ? 10
    : dataState === 'empty' || dataState === 'loading'
      ? 0
      : 3;
  const leaderboard = Array.from({ length: entryCount }, (_, index) => {
    const rank = index + 1;
    const longCopy = dataState === 'long-korean';
    const tokenCopy = dataState === 'unbroken-token';
    return {
      rank,
      handle: index === 0
        ? 'visualqa-user'
        : tokenCopy
          ? `handle-${'X'.repeat(96)}-${rank}`
          : `visualqa-rival-${rank}`,
      userName: longCopy
        ? `대한민국프로야구모바일리더보드검증사용자${rank}`
        : tokenCopy
          ? `USER${'Y'.repeat(120)}${rank}`
          : `비주얼큐에이 ${rank}`,
      profileImageUrl: dataState === 'broken-image' && index === 0
        ? 'data:image/png;base64,bm90LXZhbGlk'
        : undefined,
      level: Math.min(99, 31 - index),
      rankTitle: longCopy
        ? '명예의전당에오른전설적인예측마스터'
        : tokenCopy
          ? `TIER${'Z'.repeat(80)}`
          : index === 0 ? 'HALL_OF_FAME' : 'MAJOR_LEAGUER',
      score: Math.max(1, 987654 - index * 43210),
      streak: Math.max(0, 12 - index),
      maxStreak: 25 - index,
      accuracy: 91.7 - index,
      rankChange: index % 3 - 1,
    };
  });
  const copy = dataState === 'long-korean'
    ? '긴 한국어 리더보드 소식이 작은 화면에서도 자연스럽게 흐르고 잘리지 않는지 확인합니다.'
    : dataState === 'unbroken-token'
      ? `NEWS-${'N'.repeat(180)}`
      : '비주얼 QA 사용자가 시즌 리더보드 1위에 올랐습니다.';

  return {
    hotStreaks: entryCount === 0 ? [] : [{
      handle: leaderboard[0]?.handle,
      userName: leaderboard[0]?.userName ?? '비주얼 QA',
      profileImageUrl: leaderboard[0]?.profileImageUrl,
      streak: 12,
      level: 31,
    }],
    isLoading: dataState === 'loading',
    leaderboard,
    tickerMessages: entryCount === 0 ? [] : [{
      id: `visual-qa-${dataState}`,
      text: copy,
      type: 'streak' as const,
      timestamp: 1,
    }],
  };
};

const resolveLeaderboardRuntimeAuth = (context: ComponentStateAdapterContext) => {
  const phase = resolveDeclaredVariant(context, 'authPhase', {
    'auth-loading': 'auth-loading',
    'authenticated-fallback': 'authenticated-fallback',
    'authenticated-resolved': 'authenticated-resolved',
    public: 'public',
  });
  const expectedPermission = phase === 'public' ? 'anonymous' : 'user';
  if (context.states.permissions !== expectedPermission) {
    throw new Error(
      `지원하지 않는 Visual QA state/variant 조합: permissions=${context.states.permissions ?? '<missing>'}, authPhase=${phase}`,
    );
  }
  return phase;
};

const adSlotContent = {
  empty: undefined,
  'long-korean': createElement(
    'p',
    { className: 'min-w-0 break-words text-body text-foreground' },
    '모바일 광고 영역 안에서도 제휴 안내와 프로모션 설명이 자연스럽게 여러 줄로 표시되는지 확인하는 충분히 긴 한국어 문구입니다.',
  ),
  'maximum-supported': createElement(
    'div',
    { className: 'min-w-0 space-y-2 text-body text-foreground' },
    createElement('p', { key: 'title', className: 'font-semibold' }, '공식 파트너 프로모션'),
    createElement('p', { key: 'description' }, '최대 지원 콘텐츠 구성에서 제목과 설명, 보조 안내가 안전하게 쌓이는지 확인합니다.'),
    createElement('p', { key: 'caption', className: 'text-sm text-muted-foreground' }, '광고 · 제휴 콘텐츠'),
  ),
  single: createElement('p', { className: 'text-body text-foreground' }, '공식 파트너 안내'),
  'unbroken-token': createElement(
    'p',
    { className: 'min-w-0 break-all text-body text-foreground' },
    `AD-CONTENT-${'X'.repeat(200)}`,
  ),
};

const ticketPreviewDataUrl = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"%3E%3Crect width="640" height="360" rx="24" fill="%23f1f5f9"/%3E%3Cpath d="M48 72h544v216H48z" fill="%23ffffff" stroke="%231f5c4a" stroke-width="8"/%3E%3Ctext x="320" y="180" text-anchor="middle" dominant-baseline="middle" font-size="42" font-family="sans-serif" fill="%231f5c4a"%3EVISUAL QA TICKET%3C/text%3E%3C/svg%3E';

const ticketResultData = {
  single: {
    awayTeam: '두산',
    date: '2026-08-23',
    homeTeam: 'LG',
    row: '3열',
    seat: '12번',
    section: '오렌지석',
    stadium: '잠실야구장',
  },
  'maximum-supported': {
    awayTeam: '원정팀 최대 지원 이름',
    date: '2099-12-31',
    homeTeam: '홈팀 최대 지원 이름',
    row: '999999열',
    seat: '999999번',
    section: '최대 지원 좌석 구역',
    stadium: '최대 지원 길이의 야구장 이름',
  },
  'long-korean': {
    awayTeam: '모바일에서도 안전하게 표시되어야 하는 긴 원정팀 이름',
    date: '2026년 8월 23일 일요일 저녁 경기',
    homeTeam: '모바일에서도 안전하게 표시되어야 하는 긴 홈팀 이름',
    row: '매우 긴 좌석 열 안내',
    seat: '매우 긴 좌석 번호 안내',
    section: '모바일 티켓 결과에서 여러 줄로 표시되는 매우 긴 좌석 구역',
    stadium: '서울특별시 종합운동장 야구장 공식 관람 구역',
  },
  'null-optional': {
    awayTeam: null,
    date: null,
    homeTeam: null,
    row: null,
    seat: null,
    section: null,
    stadium: null,
  },
  'unbroken-token': {
    awayTeam: `AWAY-${'A'.repeat(120)}`,
    date: `DATE-${'D'.repeat(120)}`,
    homeTeam: `HOME-${'H'.repeat(120)}`,
    row: `ROW-${'R'.repeat(120)}`,
    seat: `SEAT-${'S'.repeat(120)}`,
    section: `SECTION-${'X'.repeat(160)}`,
    stadium: `STADIUM-${'Y'.repeat(180)}`,
  },
};

const featureCardMobileImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="390" height="844" viewBox="0 0 390 844"%3E%3Crect width="390" height="844" rx="32" fill="%230f766e"/%3E%3Crect x="32" y="80" width="326" height="184" rx="20" fill="%23ffffff" fill-opacity=".9"/%3E%3Crect x="32" y="296" width="326" height="468" rx="20" fill="%23ccfbf1"/%3E%3C/svg%3E';

const featureCardCopy = {
  empty: {
    description: '',
    guide: [] as string[],
    title: '',
  },
  'long-korean': {
    description: '모바일 화면에서도 서비스 기능을 충분히 이해할 수 있도록 상세한 설명이 여러 줄로 자연스럽게 이어지는지 확인합니다.',
    guide: [
      '첫 번째 사용 단계의 목적과 수행 방법을 작은 화면에서도 명확하게 읽을 수 있도록 충분히 길게 설명합니다.',
      '두 번째 단계에서는 다음 화면으로 이동하기 전에 확인해야 할 정보를 빠짐없이 안내합니다.',
      '마지막 단계에서는 저장된 결과를 다시 확인하고 필요한 후속 행동을 선택하는 방법을 설명합니다.',
    ],
    title: '경기 전부터 경기 후까지 이어지는 통합 야구 생활 기능',
  },
  'maximum-supported': {
    description: '제목, 설명, 이미지와 최대 지원 가이드 목록이 한 카드에 함께 표시되는 구성입니다.',
    guide: Array.from({ length: 8 }, (_, index) => `최대 지원 사용 가이드 ${index + 1}`),
    title: '최대 지원 기능 카드',
  },
  single: {
    description: '오늘 필요한 야구 정보를 확인합니다.',
    guide: ['오늘 경기 확인', '다음 행동 선택', '결과 저장'],
    title: '오늘 경기 보드',
  },
  'unbroken-token': {
    description: `FEATURE-DESCRIPTION-${'X'.repeat(180)}`,
    guide: [`FEATURE-GUIDE-${'X'.repeat(180)}`],
    title: `FEATURE-TITLE-${'X'.repeat(160)}`,
  },
};

const featureCardIcons = {
  cheer: 'megaphone',
  diary: 'book',
  home: 'home',
  mate: 'users',
  prediction: 'linechart',
  stadium: 'map',
} as const;

const laptopFeaturePresets = {
  cheer: { description: '마이팀 팬들의 반응과 경기 이야기를 모아봅니다.', iconKey: 'megaphone', title: '응원석' },
  diary: { description: '경기 후 관람 기록과 사진을 남깁니다.', iconKey: 'book', title: '다이어리' },
  home: { description: '오늘 볼 경기, 상태, 다음 동선을 먼저 확인합니다.', iconKey: 'home', title: '오늘 경기 보드' },
  mate: { description: '같이 볼 팬을 찾고 약속 상태를 관리합니다.', iconKey: 'users', title: '같이가요' },
  prediction: { description: '경기 전 예측과 시즌 흐름을 비교합니다.', iconKey: 'linechart', title: '전력분석실' },
  stadium: { description: '방문 전에 좌석, 먹거리, 이동 정보를 점검합니다.', iconKey: 'map', title: '구장 가이드' },
} as const;

const featureCardImages = {
  broken: { image: brokenVisualQaImage, mobileImage: brokenVisualQaImage },
  'image-only': { image: validVisualQaImage },
  'mobile-fallback': { image: validVisualQaImage, mobileImage: brokenVisualQaImage },
  'mobile-preferred': { image: validVisualQaImage, mobileImage: featureCardMobileImage },
};

const featureCardPresentations = {
  'active-collapsed': { isActive: true, isExpanded: false },
  'active-expanded': { isActive: true, isExpanded: true },
  'inactive-collapsed': { isActive: false, isExpanded: false },
};

const MATE_PARTY_CARD_COMPONENT_ID = 'src/components/mate/MatePartyCard.tsx#$default';

const MATE_MANAGE_INTERACTION_EVENT = 'visual-qa:mate-manage-interaction';

const MATE_PARTY_CARD_INTERACTION_EVENT = 'visual-qa:mate-party-card-interaction';

const SEAT_VIEW_GALLERY_INTERACTION_EVENT = 'visual-qa:seat-view-gallery-interaction';

const resolveMatePartyCardAdapter = (
  context: ComponentStateAdapterContext,
  componentId: string,
  density: 'card' | 'compact' | 'row',
): ComponentStateAdapterResult => {
  const failClosed = (): never => {
    throw new Error(
      `지원하지 않는 MatePartyCard ${density} state: ${JSON.stringify({
        componentId: context.componentId,
        states: context.states,
        variants: context.variants,
        target: context.interactionTargetId,
      })}`,
    );
  };

  if (
    context.componentId !== componentId
    || Object.keys(context.states).sort().join(',') !== 'data,interactions'
    || Object.keys(context.variants).sort().join(',') !== 'favorite,status,theme'
  ) {
    return failClosed();
  }

  const data = requireStateValueFromMap(context, 'data', {
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const status = resolveDeclaredVariant<Party['status']>(context, 'status', {
    recruiting: 'PENDING',
    matched: 'MATCHED',
    selling: 'SELLING',
    completed: 'COMPLETED',
  });
  const favorited = resolveDeclaredVariant<boolean>(context, 'favorite', {
    idle: false,
    active: true,
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && status === 'PENDING'
    && !favorited
    && theme === 'light';
  if (interaction === 'default' && target !== undefined) return failClosed();
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['party', 'favorite']).has(target ?? ''))) {
    return failClosed();
  }

  const party = createMatePartyCardFixture(data, status, favorited);
  const emitPartyInteraction = (value: string) => emitVisualQaInteraction(
    MATE_PARTY_CARD_INTERACTION_EVENT,
    { value },
  );
  return {
    props: {
      party,
      todayKey: '2099-04-30',
      onClick: (selected: Party) => emitPartyInteraction(`party:${selected.id}`),
      onFavoriteToggle: (selected: Party) => emitPartyInteraction(`favorite:${selected.id}`),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_PARTY_CARD_INTERACTION_EVENT,
      testId: 'visual-qa-mate-party-card-interaction',
    }),
    captureSelector: density === 'card'
      ? '[data-testid="mate-party-card"]'
      : `[data-testid="mate-party-${density}"]`,
    surfaceClassName: 'block min-h-0 w-[calc(100%_+_3rem)] max-w-[720px] -mx-6 min-[768px]:mx-auto overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

export const pageStateAdapters: Record<string, ComponentStateAdapter> = {
  'seat-view.gallery': (context) => {
    if (context.componentId !== 'src/components/diary/SeatViewGallery.tsx#SeatViewGallery') {
      throw new Error('seat-view.gallery only supports SeatViewGallery');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('seat-view.gallery only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['compact', 'presentation', 'theme'].includes(key))) {
      throw new Error('seat-view.gallery only supports compact, presentation, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'long-korean': 'long-korean',
      loading: 'loading',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'permissions', 'anonymous');
    requireStateValue(context, 'system', 'online');
    const compact = resolveDeclaredVariant<'compact' | 'expanded'>(context, 'compact', {
      compact: 'compact',
      expanded: 'expanded',
    });
    const presentation = resolveDeclaredVariant<'gallery' | 'lightbox'>(context, 'presentation', {
      gallery: 'gallery',
      lightbox: 'lightbox',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const hasPhotos = data !== 'empty' && data !== 'loading';
    if (!hasPhotos && presentation === 'lightbox') {
      throw new Error(`seat-view.gallery does not support presentation=lightbox for data=${data}`);
    }
    if (data === 'loading' && interaction !== 'default') {
      throw new Error(`seat-view.gallery loading state only supports default interaction, received ${interaction}`);
    }

    const photos: SeatViewPhoto[] = data === 'loading' || data === 'empty'
      ? []
      : Array.from({ length: data === 'single' || data === 'broken-image' ? 1 : data === 'long-korean' ? 3 : 9 }, (_, index) => ({
          block: data === 'unbroken-token' ? `BLOCK-${'X'.repeat(80)}` : `${index + 1}구역`,
          diaryDate: `2026-09-${String(10 + index).padStart(2, '0')}`,
          photoUrl: data === 'broken-image'
            ? 'data:image/png;base64,bm90LXZhbGlk'
            : `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480'%3E%3Crect width='640' height='480' fill='%232b5f4f'/%3E%3Ccircle cx='${160 + index * 32}' cy='240' r='90' fill='%23d8b36a'/%3C/svg%3E`,
          section: data === 'long-korean'
            ? '모바일 화면에서 자연스럽게 줄바꿈되는 매우 긴 시야 구역 이름'
            : data === 'unbroken-token'
              ? `SECTION-${'S'.repeat(120)}`
              : `시야 ${index + 1}`,
          stadium: 'JAMSIL',
        }));
    const initialLightboxPhoto = presentation === 'lightbox' ? photos[0] ?? null : null;
    const targetIds = data === 'empty'
      ? ['share']
      : presentation === 'lightbox'
        ? ['close']
        : ['photo-0'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('seat-view.gallery default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`seat-view.gallery expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    return {
      props: {
        compact: compact === 'compact',
        section: '시야 1',
        sectionAliases: ['시야 1'],
        stadium: 'JAMSIL',
        visualQaStateOverride: {
          isLoading: data === 'loading',
          lightboxPhoto: initialLightboxPhoto,
          photos,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: SEAT_VIEW_GALLERY_INTERACTION_EVENT,
        testId: 'visual-qa-seat-view-gallery-interaction',
      }),
      captureSelector: '[data-testid="seat-view-gallery"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'module-federation.design-system-probe': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/moduleFederation/ModuleFederationDesignSystemProbe.tsx#ModuleFederationDesignSystemProbe',
    'module-federation.design-system-probe',
    'module-federation-design-system-probe-fallback',
    'module-federation-design-system-probe-probe',
    '디자인 시스템 원격 모듈을 준비하고 있습니다.',
    'ModuleFederationDesignSystemProbe 위임 경계가 준비되었습니다.',
  ),
  'module-federation.theme-provider': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/moduleFederation/fallback/ThemeProvider.tsx#ThemeProvider',
    'module-federation.theme-provider',
    'module-federation-theme-provider-fallback',
    'module-federation-theme-provider-probe',
    '디자인 시스템 테마를 준비하고 있습니다.',
    'ThemeProvider 위임 경계가 준비되었습니다.',
  ),
  'app.routes': (context) => {
    requireStateValue(context, 'data', 'single');
    const pathname = resolveDeclaredVariant(context, 'route', {
      'not-found': '/__visual-qa__/missing-route',
      mypage: '/mypage',
      home: '/home',
      'account-recovery': '/account/deletion/recovery',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMyPageRoute = context.variants.route === 'mypage';
    const isHomeRoute = context.variants.route === 'home';
    const isAccountRecoveryRoute = context.variants.route === 'account-recovery';
    return {
      props: {},
      captureSelector: isMyPageRoute
        ? '[data-testid="mypage-prototype-shell"]'
        : isHomeRoute
          ? '[data-vqa-harness-surface]'
          : isAccountRecoveryRoute
            ? '[data-testid="auth-shell"]'
            : '[data-testid="not-found-page"]',
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      ...(isMyPageRoute ? {
        harnessAuthState: {
          user: {
            id: 900001,
            email: 'visual-qa-mypage@example.com',
            name: '비주얼 QA 사용자',
            handle: 'visual-qa-mypage',
            favoriteTeam: '한화',
            favoriteTeamColor: '#f15a24',
            role: 'ROLE_USER',
            profileImageUrl: null,
            provider: 'LOCAL',
            bio: 'Visual QA deterministic route fixture',
            cheerPoints: 120,
            hasPassword: true,
          },
        },
      } : {}),
      semanticHost: 'suspense',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'ads.slot': (context) => {
    const data = requireStateValueFromMap(context, 'data', adSlotContent);
    const creativeType = resolveDeclaredVariant(context, 'creative', {
      banner: 'banner',
      'native-card': 'native_card',
      'sponsor-card': 'sponsor_card',
    });
    const minHeight = resolveDeclaredVariant(context, 'height', {
      compact: 96,
      default: undefined,
      maximum: 320,
      string: '12rem',
    });
    return {
      props: {
        children: data,
        className: 'w-full min-w-0',
        creativeType,
        minHeight,
        pageType: 'visual_qa',
        runtime: {
          adClient: 'ca-pub-visual-qa',
          adSlotUnit: 'visual-qa-unit',
          enabled: true,
          loadScript: () => new Promise<void>(() => {}),
          requestFill: () => true,
          testMode: true,
          trackEvent: () => {},
          variant: 'ads_wave1',
        },
        slotId: context.states.data === 'unbroken-token'
          ? `AD-SLOT-${'X'.repeat(180)}`
          : 'visual_qa_slot',
      },
      captureSelector: '[data-ad-variant][data-ad-slot]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'privacy-policy.page': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'mf-fallback.button': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 fallback Button state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/moduleFederation/fallback/Button.tsx#FallbackDesignSystemButton'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'presentation,theme'
    ) {
      return failClosed();
    }
    const data = {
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
    const presentations = {
      'default-default': { disabled: false, size: 'default', variant: 'default' },
      'destructive-default': { disabled: false, size: 'default', variant: 'destructive' },
      'outline-default': { disabled: false, size: 'default', variant: 'outline' },
      'secondary-default': { disabled: false, size: 'default', variant: 'secondary' },
      'ghost-default': { disabled: false, size: 'default', variant: 'ghost' },
      'link-default': { disabled: false, size: 'default', variant: 'link' },
      'brand-default': { disabled: false, size: 'default', variant: 'brand' },
      'brandOutline-default': { disabled: false, size: 'default', variant: 'brandOutline' },
      'brand-sm': { disabled: false, size: 'sm', variant: 'brand' },
      'brand-lg': { disabled: false, size: 'lg', variant: 'brand' },
      'brand-icon': { disabled: false, size: 'icon', variant: 'brand' },
      'brand-iconTouch': { disabled: false, size: 'iconTouch', variant: 'brand' },
      'brand-touch': { disabled: false, size: 'touch', variant: 'brand' },
      'brand-touchLg': { disabled: false, size: 'touchLg', variant: 'brand' },
      'disabled-default': { disabled: true, size: 'default', variant: 'default' },
    } as const;
    const presentation = context.variants.presentation ?? '';
    const presentationProps = presentations[presentation as keyof typeof presentations];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !presentationProps || !theme) return failClosed();
    const target = context.interactionTargetId;
    const hoverPresentations: Record<string, string> = {
      default: 'default-default',
      destructive: 'destructive-default',
      outline: 'outline-default',
      secondary: 'secondary-default',
      ghost: 'ghost-default',
      link: 'link-default',
      brand: 'brand-default',
      brandOutline: 'brandOutline-default',
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
        && (data === 'single' || presentation === 'default-default')
      : data === 'single'
        && theme === 'light'
        && (
          (interaction === 'hover' && hoverPresentations[target ?? ''] === presentation)
          || (interaction === 'focus-visible'
            && hoverPresentations[target ?? ''] === presentation
            && (target === 'default' || target === 'destructive'))
          || (interaction === 'pressed' && target === 'brand-touch' && presentation === 'brand-touch')
          || (interaction === 'selected' && target === 'pointer' && presentation === 'default-default')
          || (interaction === 'keyboard-navigation'
            && presentation === 'default-default'
            && (target === 'enter' || target === 'space'))
        );
    if (!validInteraction) return failClosed();
    return {
      props: {
        data,
        disabled: presentationProps.disabled,
        presentation,
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${presentation}:${theme}`,
        size: presentationProps.size,
        variant: presentationProps.variant,
      },
      captureSelector: '[data-testid="mf-fallback-button"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mf-fallback.modal': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 fallback Modal state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/moduleFederation/fallback/Modal.tsx#FallbackDesignSystemModal'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
    ) {
      return failClosed();
    }
    const data = {
      empty: 'empty',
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
    const phase = context.variants.phase === 'open' || context.variants.phase === 'closed'
      ? context.variants.phase
      : undefined;
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const selectedModes: Record<string, 'both' | 'open-change' | 'close' | 'none'> = {
      'close-both': 'both',
      'backdrop-both': 'both',
      'close-open-change': 'open-change',
      'close-on-close': 'close',
      'close-none': 'none',
    };
    const callbackMode = interaction === 'selected'
      ? selectedModes[target ?? '']
      : 'both';
    const validInteraction = interaction === 'default'
      ? target === undefined && (phase === 'open' || data === 'single')
      : data === 'single'
        && phase === 'open'
        && theme === 'light'
        && (
          ((interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
            && target === 'close')
          || (interaction === 'selected' && callbackMode !== undefined)
          || (interaction === 'keyboard-navigation'
            && (target === 'escape-close' || target === 'tab-loop' || target === 'shift-tab-loop'))
        );
    if (!validInteraction || !callbackMode) return failClosed();
    return {
      props: {
        callbackMode,
        data,
        initialOpen: phase === 'open',
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'route.not-found': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== 'home'
      && context.interactionTargetId !== 'back'
    ) {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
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
  'test-error.page': (context) => {
    if (context.componentId !== 'src/pages/TestError.tsx#TestError') {
      throw new Error('test-error.page only supports TestError');
    }
    if (Object.keys(context.states).some((key) => key !== 'interactions')) {
      throw new Error('test-error.page only supports its interactions state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('test-error.page only supports its theme variant');
    }
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('test-error.page default state does not accept interaction targets');
    }
    if (interaction === 'click' && ![
      'bad-request',
      'forbidden',
      'not-found',
      'server-error',
      'unauthorized',
    ].includes(context.interactionTargetId ?? '')) {
      throw new Error(`test-error.page received unsupported target ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-4 text-foreground shadow-none',
      theme,
    };
  },
  'terms-of-service.page': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'ticket.upload-modal': (context) => {
    const dataState = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      input: true,
      selected: true,
    });
    const gameId = resolveDeclaredVariant(context, 'gameMatch', {
      missing: null,
      present: 2026082301,
    });
    const result = dataState === 'single'
      || dataState === 'maximum-supported'
      || dataState === 'long-korean'
      || dataState === 'unbroken-token'
      || dataState === 'null-optional'
      ? ticketResultData[dataState]
      : null;
    const ticketData = result ? {
      ...result,
      gameId,
      peopleCount: dataState === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 1,
      price: dataState === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 25000,
      reservationNumber: dataState === 'null-optional' ? null : 'VISUAL-QA-RESERVATION',
      time: dataState === 'null-optional' ? null : '18:30',
      verificationToken: dataState === 'null-optional' ? null : 'visual-qa-token',
    } : null;
    const previewUrl = dataState === 'empty'
      ? null
      : dataState === 'broken-image'
        ? brokenVisualQaImage
        : ticketPreviewDataUrl;
    const analyzeTicketFile = async () => {
      if (system === 'offline') {
        throw new Error('네트워크 연결이 끊어졌습니다. 연결을 확인하고 다시 시도해주세요.');
      }
      if (system === 'timeout') return new Promise<never>(() => {});
      return ticketData ?? {
        ...ticketResultData.single,
        gameId: null,
        peopleCount: 1,
        price: 25000,
        reservationNumber: 'VISUAL-QA-RESERVATION',
        time: '18:30',
        verificationToken: 'visual-qa-token',
      };
    };
    return {
      props: {
        analyzeTicketFile,
        initialState: {
          analysisError: dataState === 'error-503'
            ? '티켓 분석 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.'
            : null,
          isLoading: dataState === 'loading',
          previewUrl,
          ticketData,
        },
        onConfirm: () => {},
        onOpenChange: () => {},
        onTicketAnalyzed: () => {},
        open: true,
        trigger: null,
      },
      captureSelector: '[data-testid="ticket-upload-dialog"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'figma.image-with-fallback': (context) => ({
    props: {
      alt: resolveDeclaredVariant(context, 'alt', {
        empty: '',
        'long-korean': '모바일 화면에서도 이미지의 목적을 충분히 설명하는 긴 한국어 대체 문구',
        single: 'Visual QA image',
      }),
      className: 'vqa-figma-image max-w-full rounded-xl',
      src: requireStateValueFromMap(context, 'data', {
        'broken-image': brokenVisualQaImage,
        populated: validVisualQaImage,
      }),
      style: resolveDeclaredVariant(context, 'dimensions', {
        landscape: { height: 180, width: 320 },
        square: { height: 256, width: 256 },
      }),
    },
    captureSelector: '.vqa-figma-image',
  }),
  'leaderboard-page': (context) => {
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    return {
      props: {
        runtimeLoader: phase === 'fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="leaderboard-page-loading-fallback"]'
        : '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'leaderboard-page-runtime': (context) => {
    const authPhase = resolveLeaderboardRuntimeAuth(context);
    return {
      props: {
        authStateOverride: {
          currentUserHandle: authPhase === 'public' ? undefined : 'visualqa-user',
          isAuthLoading: authPhase === 'auth-loading',
          isLoggedIn: authPhase !== 'public',
        },
        deferFooter: false,
        authenticatedRuntimeLoader: authPhase === 'authenticated-fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
        authenticatedStateOverride: {
          activePowerups: ['MAGIC_BAT'],
          onUsePowerup: async () => {},
          powerups: {
            GOLDEN_GLOVE: 1,
            MAGIC_BAT: 2,
            SCOUTER: 0,
          },
          stats: {
            accuracy: 91.7,
            correctPredictions: 110,
            currentStreak: 12,
            experiencePoints: 8700,
            handle: 'visualqa-user',
            level: 31,
            maxStreak: 25,
            monthlyScore: 543210,
            nextLevelExp: 10000,
            profileImageUrl: context.states.data === 'broken-image'
              ? 'data:image/png;base64,bm90LXZhbGlk'
              : undefined,
            rank: 1,
            rankTitle: 'HALL_OF_FAME',
            seasonScore: 987654,
            totalPredictions: 120,
            totalScore: 987654,
            userName: '비주얼 QA',
            weeklyScore: 123456,
          },
        },
        leaderboardStateOverride: resolveLeaderboardRuntimeData(context),
      },
      captureSelector: '[data-testid="leaderboard-page-runtime"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'notice.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const visualQaStateOverride = data === 'loading'
      ? { phase: 'fallback' as const }
      : {
        phase: 'runtime' as const,
        runtime: {
          phase: 'resolved' as const,
          posts: visualQaNoticePosts.single,
          userRole: undefined,
        },
      };
    return {
      props: { visualQaStateOverride },
      captureSelector: data === 'loading'
        ? '[data-testid="notice-page-fallback"]'
        : '[data-testid="notice-page-runtime"]',
      expectedHash: '',
      expectedPathname: '/notice',
      expectedSearch: '',
      initialPathname: '/notice',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'notice.runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const userRole = requireStateValueFromMap(context, 'permissions', {
      admin: 'ROLE_ADMIN',
      anonymous: undefined,
      'super-admin': 'ROLE_SUPER_ADMIN',
      user: 'ROLE_USER',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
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
      throw new Error(`지원하지 않는 Visual QA notice system state: data=${data}, system=${system}`);
    }

    const resolvedData = new Set([
      'empty',
      'long-korean',
      'maximum-supported',
      'single',
      'unbroken-token',
    ]).has(data);
    const postData = new Set([
      'long-korean',
      'maximum-supported',
      'single',
      'unbroken-token',
    ]).has(data);
    const isPrivileged = userRole === 'ROLE_ADMIN' || userRole === 'ROLE_SUPER_ADMIN';
    const allowedTargets = new Set<string>();
    if (data !== 'loading') allowedTargets.add('refresh');
    if (isPrivileged) allowedTargets.add('write');
    if (data === 'maximum-supported') {
      allowedTargets.add('post-page-2-first');
    } else if (postData) {
      allowedTargets.add('post-first');
    }
    if (data === 'maximum-supported') {
      ['previous', 'page-1', 'page-2', 'page-3', 'next'].forEach((target) => allowedTargets.add(target));
    }
    if (interaction === 'selected') {
      if (data !== 'maximum-supported' || context.interactionTargetId !== 'select-page-3') {
        throw new Error(`지원하지 않는 Visual QA notice selected target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    } else if (interaction !== 'default' && !allowedTargets.has(context.interactionTargetId ?? '')) {
      throw new Error(`지원하지 않는 Visual QA notice interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }

    const visualQaStateOverride = data === 'loading'
      ? { phase: 'loading' as const, userRole }
      : data === 'error-503'
        ? { phase: 'error' as const, userRole }
        : {
          currentPage: data === 'maximum-supported' ? 2 : 1,
          phase: 'resolved' as const,
          posts: visualQaNoticePosts[data as keyof typeof visualQaNoticePosts],
          userRole,
        };
    if (resolvedData && visualQaStateOverride.phase !== 'resolved') {
      throw new Error(`Visual QA notice resolved fixture is missing: ${data}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="notice-page-runtime"]',
      expectedHash: '',
      expectedPathname: '/notice',
      expectedSearch: '',
      initialPathname: '/notice',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'root-entry-route': (context) => {
    const routeMode = resolveDeclaredVariant(context, 'routeMode', {
      'cold-start': 'cold-start',
      'persisted-auth': 'persisted-auth',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const shouldUseAuthAwareRoute = routeMode === 'persisted-auth';
    const shouldSuspend = phase === 'fallback';
    return {
      props: {
        shouldUseAuthAwareRouteOverride: shouldUseAuthAwareRoute,
        landingLoader: !shouldUseAuthAwareRoute && shouldSuspend
          ? () => new Promise<never>(() => {})
          : undefined,
        authAwareRouteLoader: shouldUseAuthAwareRoute && shouldSuspend
          ? () => new Promise<never>(() => {})
          : undefined,
        authAwareStateOverride: shouldUseAuthAwareRoute && !shouldSuspend
          ? {
            isAuthBootstrapPending: true,
            isAuthLoading: false,
            isLoggedIn: false,
          }
          : undefined,
        spinnerMinDurationMs: shouldUseAuthAwareRoute && !shouldSuspend ? 0 : undefined,
      },
      captureSelector: shouldSuspend
        ? '[data-testid="root-entry-route-loading-fallback"]'
        : shouldUseAuthAwareRoute
          ? '[data-testid="root-entry-auth-loading"]'
          : '[data-testid="landing-page"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'root-entry-route-auth-aware': (context) => {
    const permissions = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const authState = resolveDeclaredVariant(context, 'authState', {
      'auth-loading': 'auth-loading',
      'bootstrap-pending': 'bootstrap-pending',
      ready: 'ready',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const invalidCombination = (
      (permissions === 'user' && (authState !== 'ready' || phase !== 'resolved'))
      || (permissions === 'anonymous' && authState !== 'ready' && phase !== 'resolved')
    );
    if (invalidCombination) {
      throw new Error(
        `지원하지 않는 Visual QA state/variant 조합: permissions=${permissions}, authState=${authState}, phase=${phase}`,
      );
    }
    const isReady = authState === 'ready';
    const isLoggedIn = permissions === 'user';
    return {
      props: {
        authStateOverride: {
          isAuthBootstrapPending: authState === 'bootstrap-pending',
          isAuthLoading: authState === 'auth-loading',
          isLoggedIn,
        },
        landingLoader: !isLoggedIn && isReady && phase === 'fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
        spinnerMinDurationMs: 0,
      },
      captureSelector: isLoggedIn
        ? '[data-vqa-harness-surface]'
        : !isReady
          ? '[data-testid="root-entry-auth-loading"]'
          : phase === 'fallback'
            ? '[data-testid="root-entry-landing-loading"]'
            : '[data-testid="landing-page"]',
      expectedPathname: isLoggedIn ? '/home' : undefined,
      surfaceClassName: isLoggedIn
        ? 'block min-h-48 w-full overflow-visible bg-transparent p-0 shadow-none'
        : 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
};
