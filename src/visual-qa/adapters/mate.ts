import { createElement } from 'react';
import { deriveMateApplyPresentation } from '../../hooks/useMateApplyForm';
import type { SeatViewPhoto } from '../../api/diary';
import type { MateManageContentRuntimeProps } from '../../components/mate/MateManageContentRuntime';
import type { MateManageEditFormState } from '../../components/mate/MateManageContentRuntime';
import type { MateManageEditPanelProps } from '../../components/mate/MateManageEditPanel';
import type { MateManageVisualQaStateOverride } from '../../components/mate/MateManage';
import type { MateMyPartiesPanelVisualQaStateOverride } from '../../components/mate/MateMyPartiesPanel';
import type { MateDetailContentRuntimeProps, MateDetailContentRuntimeVisualQaStateOverride } from '../../components/mate/MateDetailContentRuntime';
import type { MateDetailRuntimeVisualQaStateOverride } from '../../components/mate/MateDetailRuntime';
import type { MateListControlsRuntimeController, MateListControlsRuntimeProps } from '../../components/mate/MateListControlsRuntime';
import type { MateDetailQrRuntimeVisualQaStateOverride } from '../../components/mate/MateDetailQrRuntime';
import type { MateDetailInfoSectionsVisualQaStateOverride } from '../../components/mate/MateDetailInfoSections';
import type {
  Application,
  MatePopularSearchTerm,
  Party,
  PartyReview,
} from '../../types/mate';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateValues,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
} from './shared';

const MATE_NARROW_SURFACE_CLASS_NAME = 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none';

const matePartyFixture = (
  data: 'long-korean' | 'single' | 'unbroken-token',
  favorite: boolean,
  status: 'MATCHED' | 'SELLING',
) => {
  const stadium = data === 'long-korean'
    ? '서울특별시 종합운동장 야구장 공식 좌석 안내 경기장'
    : data === 'unbroken-token'
      ? `STADIUM${'UNBROKEN'.repeat(20)}`
      : '잠실';
  const section = data === 'long-korean'
    ? '1루 내야 응원단상 바로 아래 통로와 좌석 열이 매우 길게 이어지는 공식 좌석 안내 구역'
    : data === 'unbroken-token'
      ? `SECTION${'UNBROKEN'.repeat(24)}`
      : '1루 내야 101구역';
  const hostName = data === 'long-korean'
    ? '매우 긴 한국어 호스트 이름 비주얼 테스트'
    : data === 'unbroken-token'
      ? `HOST${'TOKEN'.repeat(16)}`
      : '비주얼 QA 호스트';
  const description = data === 'long-korean'
    ? '긴 한국어 소개 문장이 두 줄 이상으로 이어지며 카드 안에서 잘리지 않고 감싸지는지 확인합니다.'
    : data === 'unbroken-token'
      ? `DESCRIPTION${'UNBROKEN'.repeat(18)}`
      : '승인 전 짧은 파티 소개입니다.';
  return {
    id: 77,
    hostId: 11,
    hostHandle: '@visual_qa_host',
    hostName,
    hostBadge: 'TRUSTED' as const,
    hostAverageRating: 4.9,
    hostReviewCount: 27,
    teamId: 'LG',
    cheeringSide: 'HOME' as const,
    gameDate: '2026-09-05',
    gameTime: '18:30:00',
    stadium,
    homeTeam: 'LG',
    awayTeam: 'OB',
    section,
    maxParticipants: 4,
    currentParticipants: 2,
    description,
    ticketVerified: true,
    status,
    ticketPrice: 28000,
    favorited: favorite,
    createdAt: '2026-08-27T00:00:00+09:00',
  };
};
const matePartyTodayKey = '2026-09-03';
const matePartyDesktopSurface = 'block w-[960px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none';

const MATE_GUIDE_PANEL_COMPONENT_ID = 'src/components/mate/MateGuidePanelRuntime.tsx#MateGuidePanelRuntime';
const MATE_RESULTS_COMPONENT_ID = 'src/components/mate/MateResultsRuntime.tsx#$default';
const MATE_MANAGE_APPLICATIONS_COMPONENT_ID = 'src/components/mate/MateManageApplicationsRuntime.tsx#MateManageApplicationsRuntime';
const MATE_MANAGE_OVERVIEW_COMPONENT_ID = 'src/components/mate/MateManageOverviewRuntime.tsx#MateManageOverviewRuntime';
const MATE_MANAGE_CONTENT_COMPONENT_ID = 'src/components/mate/MateManageContentRuntime.tsx#MateManageContentRuntime';
const MATE_MANAGE_EDIT_PANEL_COMPONENT_ID = 'src/components/mate/MateManageEditPanel.tsx#MateManageEditPanel';
const MATE_MANAGE_COMPONENT_ID = 'src/components/mate/MateManage.tsx#MateManage';
const MATE_MY_PARTIES_PANEL_COMPONENT_ID = 'src/components/mate/MateMyPartiesPanel.tsx#MateMyPartiesPanel';
const MATE_DETAIL_CONTENT_COMPONENT_ID = 'src/components/mate/MateDetailContentRuntime.tsx#MateDetailContentRuntime';
const MATE_DETAIL_RUNTIME_COMPONENT_ID = 'src/components/mate/MateDetailRuntime.tsx#MateDetailRuntime';
const MATE_LIST_CONTROLS_RUNTIME_COMPONENT_ID = 'src/components/mate/MateListControlsRuntime.tsx#MateListControlsRuntime';
const MATE_PAGE_WRAPPER_COMPONENT_ID = 'src/pages/MatePage.tsx#MatePage';
const MATE_MANAGE_PAGE_COMPONENT_ID = 'src/pages/MateManagePage.tsx#MateManagePage';
const MATE_GUIDE_PANEL_INTERACTION_EVENT = 'visual-qa:mate-guide-panel-interaction';
const MATE_RESULTS_INTERACTION_EVENT = 'visual-qa:mate-results-interaction';
const MATE_MANAGE_APPLICATIONS_INTERACTION_EVENT = 'visual-qa:mate-manage-applications-interaction';
const MATE_MANAGE_OVERVIEW_INTERACTION_EVENT = 'visual-qa:mate-manage-overview-interaction';
const MATE_MANAGE_CONTENT_INTERACTION_EVENT = 'visual-qa:mate-manage-content-interaction';
const MATE_MANAGE_EDIT_PANEL_INTERACTION_EVENT = 'visual-qa:mate-manage-edit-panel-interaction';
const MATE_MY_PARTIES_PANEL_INTERACTION_EVENT = 'visual-qa:mate-my-parties-panel-interaction';
const MATE_DETAIL_CONTENT_INTERACTION_EVENT = 'visual-qa:mate-detail-content-interaction';
const MATE_LIST_CONTROLS_RUNTIME_INTERACTION_EVENT = 'visual-qa:mate-list-controls-runtime-interaction';
const MATE_VIEW_TOGGLE_INTERACTION_EVENT = 'visual-qa:mate-view-toggle-interaction';
const MATE_TEAM_FILTER_INTERACTION_EVENT = 'visual-qa:mate-team-filter-interaction';
const MATE_POPULAR_SEARCHES_INTERACTION_EVENT = 'visual-qa:mate-popular-searches-interaction';
const MATE_RECENT_SEARCHES_INTERACTION_EVENT = 'visual-qa:mate-recent-searches-interaction';
const MATE_FILTER_BOTTOM_SHEET_INTERACTION_EVENT = 'visual-qa:mate-filter-bottom-sheet-interaction';
const MATE_DETAIL_QR_PANEL_INTERACTION_EVENT = 'visual-qa:mate-detail-qr-panel-interaction';
const MATE_DETAIL_SEAT_PANEL_INTERACTION_EVENT = 'visual-qa:mate-detail-seat-panel-interaction';
const MATE_DETAIL_QR_RUNTIME_INTERACTION_EVENT = 'visual-qa:mate-detail-qr-runtime-interaction';
const MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT = 'visual-qa:mate-detail-info-sections-interaction';
export const createMatePartyCardFixture = (
  data: string,
  status: Party['status'],
  favorited: boolean,
): Party => {
  const base: Party = {
    id: 7201,
    hostId: 1001,
    hostHandle: 'visual-host',
    hostName: '시각 정합성 호스트',
    hostFavoriteTeam: 'LG',
    hostBadge: 'VERIFIED',
    hostAverageRating: 4.8,
    hostReviewCount: 24,
    teamId: 'LG',
    cheeringSide: 'HOME',
    gameDate: '2099-05-01',
    gameTime: '18:30',
    stadium: '잠실야구장',
    homeTeam: 'LG',
    awayTeam: 'KT',
    section: '1루 응원석',
    seatDetail: '1루 응원석',
    maxParticipants: 4,
    currentParticipants: 2,
    description: '잠실에서 함께 응원할 메이트를 찾습니다.',
    ticketVerified: true,
    status,
    ticketPrice: 15000,
    favorited,
    createdAt: '2099-04-01T00:00:00Z',
  };

  switch (data) {
    case 'maximum-supported':
      return {
        ...base,
        maxParticipants: 999,
        currentParticipants: 999,
        ticketPrice: Number.MAX_SAFE_INTEGER,
      };
    case 'long-korean':
      return {
        ...base,
        hostName: '가장 좁은 모바일 화면에서도 줄바꿈되어야 하는 메이트 호스트 이름',
        section: '1루 응원석 가족 동반 장거리 설명 좌석',
        description: '모바일 카드 안에서 여러 줄로 자연스럽게 줄바꿈되어야 하는 긴 한글 파티 소개입니다. '.repeat(4),
      };
    case 'unbroken-token':
      return {
        ...base,
        hostName: `MATE_HOST_${'UNBROKEN'.repeat(18)}`,
        section: `SECTION_${'UNBROKEN'.repeat(18)}`,
        description: `MATE_PARTY_${'UNBROKEN'.repeat(28)}`,
      };
    case 'single':
    default:
      return base;
  }
};

const resolveMateResultsAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_RESULTS_COMPONENT_ID) {
    throw new Error('mate.results only supports MateResultsRuntime default export');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => !['theme', 'tab', 'view'].includes(key))) {
    throw new Error('mate.results only supports data, permissions, interactions, system, tab, view, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
    'error-503': 'error-503',
  });
  const activeTab = resolveDeclaredVariant<'all' | 'recruiting' | 'matched' | 'selling'>(context, 'tab', {
    all: 'all',
    recruiting: 'recruiting',
    matched: 'matched',
    selling: 'selling',
  });
  const viewMode = resolveDeclaredVariant<'grid' | 'list' | 'compact'>(context, 'view', {
    grid: 'grid',
    list: 'list',
    compact: 'compact',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const canonical = (expected: Record<string, string>) => Object.entries(expected).every(([key, value]) => {
    const actual = key.startsWith('variant.')
      ? context.variants[key.slice('variant.'.length)]
      : context.states[key as keyof ComponentStateValues];
    return actual === value;
  });
  const targetConditions: Record<string, Record<string, string>> = {
    create: {
      data: 'empty', permissions: 'anonymous', system: 'idle', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
    reset: {
      data: 'long-korean', permissions: 'user', system: 'idle', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
    party: {
      data: 'single', permissions: 'user', system: 'idle', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
    favorite: {
      data: 'single', permissions: 'user', system: 'idle', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
    next: {
      data: 'single', permissions: 'user', system: 'idle', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
    retry: {
      data: 'single', permissions: 'user', system: 'error-503', 'variant.tab': 'all', 'variant.view': 'grid', 'variant.theme': 'light',
    },
  };
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.results default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!target || !targetConditions[target] || !canonical(targetConditions[target]))) {
    throw new Error(`mate.results received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const baseParty = (fixtureData: string, index: number): Party => ({
    ...createMatePartyCardFixture(fixtureData, 'PENDING', false),
    id: 7201 + index,
  });
  const parties = data === 'empty' || data === 'long-korean'
    ? []
    : data === 'populated'
      ? [baseParty('single', 0), baseParty('long-korean', 1)]
      : data === 'maximum-supported'
        ? Array.from({ length: 4 }, (_, index) => baseParty('maximum-supported', index))
        : [baseParty(data, 0)];
  const emit = (value: string) => () => emitVisualQaInteraction(MATE_RESULTS_INTERACTION_EVENT, { value });

  return {
    props: {
      activeTab,
      authUserId: permission === 'user' ? 1001 : null,
      fetchError: system === 'error-503',
      favoriteUpdatingPartyId: null,
      hasActiveFilters: data === 'long-korean',
      isLoading: system === 'loading',
      onCreateParty: emit('create'),
      onFavoriteToggle: (party: Party) => emit(`favorite:${party.id}`)(),
      onPageChange: (page: number) => emit(`page:${page}`)(),
      onPartyClick: (party: Party) => emit(`party:${party.id}`)(),
      onResetFilters: emit('reset'),
      onRetry: emit('retry'),
      parties,
      queryPage: 0,
      totalPages: data === 'single' ? 2 : 1,
      viewMode,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_RESULTS_INTERACTION_EVENT,
      testId: 'visual-qa-mate-results-interaction',
    }),
    captureSelector: '[data-testid="mate-results-runtime"]',
    surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateManageApplicationsAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MANAGE_APPLICATIONS_COMPONENT_ID) {
    throw new Error('mate.manage-applications only supports MateManageApplicationsRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))
    || Object.keys(context.variants).some((key) => !['tab', 'theme'].includes(key))) {
    throw new Error('mate.manage-applications only supports data, interactions, tab, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const selectedTab = resolveDeclaredVariant<'pending' | 'approved' | 'rejected'>(context, 'tab', {
    pending: 'pending',
    approved: 'approved',
    rejected: 'rejected',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const expectedByTarget: Record<string, Record<string, string>> = {
    'tab-pending': { data: 'single', interactions: 'click', 'variant.tab': 'pending', 'variant.theme': 'light' },
    'tab-approved': { data: 'single', interactions: 'click', 'variant.tab': 'approved', 'variant.theme': 'light' },
    'tab-rejected': { data: 'single', interactions: 'click', 'variant.tab': 'rejected', 'variant.theme': 'light' },
    approve: { data: 'single', interactions: 'click', 'variant.tab': 'pending', 'variant.theme': 'light' },
    reject: { data: 'single', interactions: 'click', 'variant.tab': 'pending', 'variant.theme': 'light' },
    chat: { data: 'single', interactions: 'click', 'variant.tab': 'approved', 'variant.theme': 'light' },
    checkin: { data: 'single', interactions: 'click', 'variant.tab': 'approved', 'variant.theme': 'light' },
  };
  const matches = (expected: Record<string, string>) => Object.entries(expected).every(([key, value]) => {
    const actual = key.startsWith('variant.')
      ? context.variants[key.slice('variant.'.length)]
      : context.states[key as keyof ComponentStateValues];
    return actual === value;
  });
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.manage-applications default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!target || !expectedByTarget[target] || !matches(expectedByTarget[target]))) {
    throw new Error(`mate.manage-applications received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const createApplication = (id: number, tab: 'pending' | 'approved' | 'rejected'): Application => ({
    id,
    partyId: 8801,
    applicantHandle: `applicant-${id}`,
    applicantName: data === 'long-korean'
      ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 신청자 이름'
      : data === 'unbroken-token'
        ? `APPLICANT_${'UNBROKEN'.repeat(16)}`
        : data === 'maximum-supported'
          ? `최대 지원 신청자 ${id}`
          : `신청자 ${id}`,
    applicantBadge: id % 2 === 0 ? 'TRUSTED' : 'VERIFIED',
    applicantRating: 4.2 + (id % 8) / 10,
    message: data === 'long-korean'
      ? '모바일 카드에서도 여러 줄로 안전하게 표시되어야 하는 긴 신청 메시지입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `MESSAGE_${'UNBROKEN'.repeat(24)}`
        : `${tab} 신청 메시지 ${id}`,
    isApproved: tab === 'approved',
    isRejected: tab === 'rejected',
    ticketVerified: id % 2 === 1,
    createdAt: '2026-09-19T10:00:00+09:00',
    responseDeadline: tab === 'pending' ? '2099-09-20T18:00:00+09:00' : undefined,
  });
  const count = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1;
  const applications = (tab: 'pending' | 'approved' | 'rejected') => (
    Array.from({ length: count }, (_, index) => createApplication(index + 1, tab))
  );
  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_MANAGE_APPLICATIONS_INTERACTION_EVENT,
    { value },
  );

  return {
    props: {
      approvedApplications: applications('approved'),
      onApprove: (id: string | number) => emit(`approve:${id}`)(),
      onOpenChat: emit('chat'),
      onOpenCheckIn: emit('checkin'),
      onReject: (id: string | number) => emit(`reject:${id}`)(),
      onSelectApplicationTab: (tab: 'pending' | 'approved' | 'rejected') => emit(`tab:${tab}`)(),
      pendingApplications: applications('pending'),
      rejectedApplications: applications('rejected'),
      selectedApplicationTab: selectedTab,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_MANAGE_APPLICATIONS_INTERACTION_EVENT,
      testId: 'visual-qa-mate-manage-applications-interaction',
    }),
    captureSelector: '[data-testid="mate-manage-applications-runtime"]',
    surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateManageOverviewAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MANAGE_OVERVIEW_COMPONENT_ID) {
    throw new Error('mate.manage-overview only supports MateManageOverviewRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'tab' && key !== 'theme')) {
    throw new Error('mate.manage-overview only supports data, permissions, interactions, system, tab, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    host: 'host',
    'non-owner': 'non-owner',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    retrying: 'retrying',
    'error-503': 'error-503',
  });
  const selectedTab = resolveDeclaredVariant<'pending' | 'approved' | 'rejected'>(context, 'tab', {
    pending: 'pending',
    approved: 'approved',
    rejected: 'rejected',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const targetConditions: Record<string, Record<string, string>> = {
    back: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'pending', 'variant.theme': 'light' },
    'tab-pending': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'pending', 'variant.theme': 'light' },
    'tab-approved': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'approved', 'variant.theme': 'light' },
    'tab-rejected': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'rejected', 'variant.theme': 'light' },
    approve: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'pending', 'variant.theme': 'light' },
    reject: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'pending', 'variant.theme': 'light' },
    chat: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'approved', 'variant.theme': 'light' },
    checkin: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.tab': 'approved', 'variant.theme': 'light' },
  };
  const matches = (expected: Record<string, string>) => Object.entries(expected).every(([key, value]) => {
    const actual = key.startsWith('variant.')
      ? context.variants[key.slice('variant.'.length)]
      : context.states[key as keyof ComponentStateValues];
    return actual === value;
  });
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.manage-overview default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!target || !targetConditions[target] || !matches(targetConditions[target]))) {
    throw new Error(`mate.manage-overview received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const createApplication = (id: number, tab: 'pending' | 'approved' | 'rejected'): Application => ({
    id,
    partyId: 8801,
    applicantHandle: `overview-applicant-${id}`,
    applicantName: data === 'long-korean'
      ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 신청자 이름'
      : data === 'unbroken-token'
        ? `OVERVIEW_APPLICANT_${'UNBROKEN'.repeat(14)}`
        : data === 'maximum-supported'
          ? `최대 지원 신청자 ${id}`
          : `신청자 ${id}`,
    applicantBadge: id % 2 === 0 ? 'TRUSTED' : 'VERIFIED',
    applicantRating: 4.2 + (id % 8) / 10,
    message: data === 'long-korean'
      ? '관리 화면에서도 여러 줄로 안전하게 표시되어야 하는 긴 신청 메시지입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `OVERVIEW_MESSAGE_${'UNBROKEN'.repeat(20)}`
        : `${tab} 신청 메시지 ${id}`,
    isApproved: tab === 'approved',
    isRejected: tab === 'rejected',
    ticketVerified: id % 2 === 1,
    createdAt: '2026-09-19T10:00:00+09:00',
    responseDeadline: tab === 'pending' ? '2099-09-20T18:00:00+09:00' : undefined,
  });
  const count = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1;
  const applications = (tab: 'pending' | 'approved' | 'rejected') => (
    Array.from({ length: count }, (_, index) => createApplication(index + 1, tab))
  );
  const pendingApplications = applications('pending');
  const approvedApplications = applications('approved');
  const rejectedApplications = applications('rejected');
  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_MANAGE_OVERVIEW_INTERACTION_EVENT,
    { value },
  );
  const hostCanReview = permission === 'host' && approvedApplications.length > 0;
  const contentProps: MateManageContentRuntimeProps = {
    isEditing: false,
    editForm: {
      section: '1루 응원석',
      seatDetail: data === 'long-korean' ? '모바일에서도 자연스럽게 줄바꿈되는 좌석 설명' : '응원석 중앙',
      maxParticipants: 4,
      ticketPrice: 15000,
      reservationDepositAmount: 0,
      description: '관리 화면에서 수정 가능한 합성 파티 설명입니다.',
    },
    descriptionError: '',
    pendingApplications,
    approvedApplications,
    rejectedApplications,
    applicationCounts: {
      pending: pendingApplications.length,
      approved: approvedApplications.length,
      rejected: rejectedApplications.length,
    },
    selectedApplicationTab: selectedTab,
    applicationPage: 0,
    applicationTotalPages: count > 0 ? 1 : 0,
    onApplicationPageChange: (page) => emit(`page:${page}`)(),
    canEdit: permission === 'host',
    canReviewCheckIn: hostCanReview,
    isDeleting: false,
    nextStepSummary: pendingApplications.length > 0 ? '신청을 검토해 주세요.' : '다음 참여자 안내를 준비해 주세요.',
    primaryMobileAction: null,
    secondaryMobileAction: null,
    onSelectApplicationTab: (tab) => emit(`tab:${tab}`)(),
    onStartEdit: emit('edit'),
    onSaveEdit: emit('save'),
    onCancelEdit: emit('cancel-edit'),
    onDeleteParty: emit('delete'),
    onApprove: (id) => emit(`approve:${id}`)(),
    onReject: (id) => emit(`reject:${id}`)(),
    onOpenChat: emit('chat'),
    onOpenCheckIn: emit('checkin'),
    onEditSectionChange: emit('edit-section'),
    onEditSeatDetailChange: emit('edit-seat'),
    onEditTicketPriceChange: emit('edit-price'),
    onEditReservationDepositAmountChange: emit('edit-deposit'),
    onEditMaxParticipantsChange: emit('edit-capacity'),
    onEditDescriptionChange: emit('edit-description'),
    onEditDescriptionBlur: emit('edit-description-blur'),
  };
  const party = {
    ...createMatePartyCardFixture(data === 'empty' ? 'single' : data, 'PENDING', false),
    id: 8801,
    description: data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 호스트 관리 설명입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `MANAGE_${'UNBROKEN'.repeat(18)}`
        : '신청 검토와 체크인을 한 흐름으로 관리하는 합성 파티입니다.',
  } satisfies Party;

  return {
    props: {
      party,
      approvedApplications,
      pendingApplications,
    isPartyRevalidating: system === 'retrying',
      applicationActionError: system === 'error-503' ? '합성 관리 요청 오류입니다. 잠시 후 다시 시도해 주세요.' : '',
      contentProps,
      onNavigateBack: emit('back'),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_MANAGE_OVERVIEW_INTERACTION_EVENT,
      testId: 'visual-qa-mate-manage-overview-interaction',
    }),
    captureSelector: '[data-testid="mate-manage-overview-runtime"]',
    initialPathname: '/mate/manage/8801',
    expectedPathname: '/mate/manage/8801',
    surfaceClassName: 'block min-h-0 w-full max-w-[1100px] overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveMateManageContentAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MANAGE_CONTENT_COMPONENT_ID) {
    throw new Error('mate.manage-content only supports MateManageContentRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => !['mode', 'tab', 'theme'].includes(key))) {
    throw new Error('mate.manage-content only supports data, permissions, interactions, system, mode, tab, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    host: 'host',
    'non-owner': 'non-owner',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
    'error-503': 'error-503',
  });
  const mode = resolveDeclaredVariant<'view' | 'edit'>(context, 'mode', {
    view: 'view',
    edit: 'edit',
  });
  const selectedTab = resolveDeclaredVariant<'pending' | 'approved' | 'rejected'>(context, 'tab', {
    pending: 'pending',
    approved: 'approved',
    rejected: 'rejected',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const targetConditions: Record<string, Record<string, string>> = {
    'tab-pending': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'pending', 'variant.theme': 'light' },
    'tab-approved': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'approved', 'variant.theme': 'light' },
    'tab-rejected': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'rejected', 'variant.theme': 'light' },
    approve: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'pending', 'variant.theme': 'light' },
    reject: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'pending', 'variant.theme': 'light' },
    chat: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'approved', 'variant.theme': 'light' },
    checkin: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'approved', 'variant.theme': 'light' },
    edit: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'pending', 'variant.theme': 'light' },
    delete: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'view', 'variant.tab': 'pending', 'variant.theme': 'light' },
    save: { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'edit', 'variant.tab': 'pending', 'variant.theme': 'light' },
    'cancel-edit': { data: 'single', permissions: 'host', interactions: 'click', system: 'idle', 'variant.mode': 'edit', 'variant.tab': 'pending', 'variant.theme': 'light' },
  };
  const matches = (expected: Record<string, string>) => Object.entries(expected).every(([key, value]) => {
    const actual = key.startsWith('variant.')
      ? context.variants[key.slice('variant.'.length)]
      : context.states[key as keyof ComponentStateValues];
    return actual === value;
  });
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.manage-content default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!target || !targetConditions[target] || !matches(targetConditions[target]))) {
    throw new Error(`mate.manage-content received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const createApplication = (id: number, tab: 'pending' | 'approved' | 'rejected'): Application => ({
    id,
    partyId: 8801,
    applicantHandle: `content-applicant-${id}`,
    applicantName: data === 'long-korean'
      ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 신청자 이름'
      : data === 'unbroken-token'
        ? `CONTENT_APPLICANT_${'UNBROKEN'.repeat(14)}`
        : data === 'maximum-supported'
          ? `최대 지원 신청자 ${id}`
          : `신청자 ${id}`,
    applicantBadge: id % 2 === 0 ? 'TRUSTED' : 'VERIFIED',
    applicantRating: 4.2 + (id % 8) / 10,
    message: data === 'long-korean'
      ? '관리 화면에서도 여러 줄로 안전하게 표시되어야 하는 긴 신청 메시지입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `CONTENT_MESSAGE_${'UNBROKEN'.repeat(20)}`
        : `${tab} 신청 메시지 ${id}`,
    isApproved: tab === 'approved',
    isRejected: tab === 'rejected',
    ticketVerified: id % 2 === 1,
    createdAt: '2026-09-19T10:00:00+09:00',
    responseDeadline: tab === 'pending' ? '2099-09-20T18:00:00+09:00' : undefined,
  });
  const count = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1;
  const applications = (tab: 'pending' | 'approved' | 'rejected') => (
    Array.from({ length: count }, (_, index) => createApplication(index + 1, tab))
  );
  const pendingApplications = applications('pending');
  const approvedApplications = applications('approved');
  const rejectedApplications = applications('rejected');
  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_MANAGE_CONTENT_INTERACTION_EVENT,
    { value },
  );
  const hostCanReview = permission === 'host' && approvedApplications.length > 0;
  const primaryMobileAction = target === 'chat'
    ? { label: '채팅방 입장', onClick: emit('chat'), className: 'bg-primary text-white', testId: 'mate-manage-content-mobile-primary' }
    : target === 'checkin'
      ? { label: '체크인 현황', onClick: emit('checkin'), variant: 'outline' as const, className: 'border-violet-300 text-violet-700', testId: 'mate-manage-content-mobile-primary' }
      : target === 'edit'
        ? { label: '정보 수정', onClick: emit('edit'), variant: 'outline' as const, className: 'border-primary text-primary', testId: 'mate-manage-content-mobile-primary' }
        : target === 'delete'
          ? { label: '파티 삭제', onClick: emit('delete'), variant: 'outline' as const, className: 'border-red-200 text-red-600', testId: 'mate-manage-content-mobile-primary' }
          : null;
  const contentProps: MateManageContentRuntimeProps = {
    isEditing: mode === 'edit',
    editForm: {
      section: '1루 응원석',
      seatDetail: data === 'long-korean' ? '모바일에서도 자연스럽게 줄바꿈되는 좌석 설명' : '응원석 중앙',
      maxParticipants: 4,
      ticketPrice: 15000,
      reservationDepositAmount: 0,
      description: data === 'unbroken-token' ? `CONTENT_${'DESCRIPTION'.repeat(16)}` : '관리 화면에서 수정 가능한 합성 파티 설명입니다.',
    },
    descriptionError: system === 'error-503' ? '소개글을 확인해 주세요.' : '',
    pendingApplications,
    approvedApplications,
    rejectedApplications,
    applicationCounts: {
      pending: pendingApplications.length,
      approved: approvedApplications.length,
      rejected: rejectedApplications.length,
    },
    selectedApplicationTab: selectedTab,
    applicationPage: 0,
    applicationTotalPages: count > 0 ? 1 : 0,
    onApplicationPageChange: (page) => emit(`page:${page}`)(),
    canEdit: permission === 'host',
    canReviewCheckIn: hostCanReview,
    isDeleting: system === 'error-503',
    nextStepSummary: pendingApplications.length > 0 ? '신청을 검토해 주세요.' : '다음 참여자 안내를 준비해 주세요.',
    primaryMobileAction,
    secondaryMobileAction: null,
    onSelectApplicationTab: (tab) => emit(`tab:${tab}`)(),
    onStartEdit: emit('edit'),
    onSaveEdit: emit('save'),
    onCancelEdit: emit('cancel-edit'),
    onDeleteParty: emit('delete'),
    onApprove: (id) => emit(`approve:${id}`)(),
    onReject: (id) => emit(`reject:${id}`)(),
    onOpenChat: emit('chat'),
    onOpenCheckIn: emit('checkin'),
    onEditSectionChange: emit('edit-section'),
    onEditSeatDetailChange: emit('edit-seat'),
    onEditTicketPriceChange: emit('edit-price'),
    onEditReservationDepositAmountChange: emit('edit-deposit'),
    onEditMaxParticipantsChange: emit('edit-capacity'),
    onEditDescriptionChange: emit('edit-description'),
    onEditDescriptionBlur: emit('edit-description-blur'),
  };

  return {
    props: contentProps,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_MANAGE_CONTENT_INTERACTION_EVENT,
      testId: 'visual-qa-mate-manage-content-interaction',
    }),
    captureSelector: '[data-testid="mate-manage-content-runtime"]',
    initialPathname: '/mate/manage/8801',
    expectedPathname: '/mate/manage/8801',
    surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateManageEditPanelAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MANAGE_EDIT_PANEL_COMPONENT_ID) {
    throw new Error('mate.manage-edit-panel only supports MateManageEditPanel');
  }
  if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mate.manage-edit-panel only supports data, interactions, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.manage-edit-panel default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && !new Set(['save', 'cancel-edit']).has(target ?? '')) {
    throw new Error(`mate.manage-edit-panel received an unsupported click target: ${target ?? '<missing>'}`);
  }
  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_MANAGE_EDIT_PANEL_INTERACTION_EVENT,
    { value },
  );
  const editForm: MateManageEditFormState = {
    section: data === 'long-korean' ? '1루 응원석 가족 동반 장거리 설명 좌석' : '1루 응원석',
    seatDetail: data === 'unbroken-token' ? `SEAT_${'UNBROKEN'.repeat(18)}` : '응원석 중앙',
    ticketPrice: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 15000,
    reservationDepositAmount: data === 'empty' ? 0 : 5000,
    maxParticipants: data === 'maximum-supported' ? 4 : 3,
    description: data === 'long-korean'
      ? '모바일에서도 자연스럽게 줄바꿈되어야 하는 긴 합성 파티 소개입니다. '.repeat(4)
      : data === 'unbroken-token'
        ? `DESCRIPTION_${'UNBROKEN'.repeat(22)}`
        : '관리 화면에서 수정 가능한 합성 파티 설명입니다.',
  };
  const props: MateManageEditPanelProps = {
    editForm,
    descriptionError: data === 'empty' ? '소개글을 확인해 주세요.' : '',
    onSaveEdit: emit('save'),
    onCancelEdit: emit('cancel-edit'),
    onEditSectionChange: emit('section'),
    onEditSeatDetailChange: emit('seat-detail'),
    onEditTicketPriceChange: emit('ticket-price'),
    onEditReservationDepositAmountChange: emit('deposit'),
    onEditMaxParticipantsChange: emit('max-participants'),
    onEditDescriptionChange: emit('description'),
    onEditDescriptionBlur: emit('description-blur'),
  };
  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_MANAGE_EDIT_PANEL_INTERACTION_EVENT,
      testId: 'visual-qa-mate-manage-edit-panel-interaction',
    }),
    captureSelector: '[data-testid="mate-manage-edit-panel"]',
    initialPathname: '/mate/manage/8801',
    expectedPathname: '/mate/manage/8801',
    surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateManageAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MANAGE_COMPONENT_ID) {
    throw new Error('mate.manage only supports MateManage');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mate.manage only supports data, permissions, interactions, system, and theme');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    host: 'host',
    'non-owner': 'non-owner',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
    'error-503': 'error-503',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  if (interaction !== 'default' || context.interactionTargetId !== undefined) {
    throw new Error(`mate.manage only supports the default interaction: ${context.interactionTargetId ?? interaction}`);
  }

  const party = {
    ...createMatePartyCardFixture(data === 'empty' ? 'single' : data, data === 'maximum-supported' ? 'MATCHED' : 'PENDING', false),
    id: 8801,
    hostId: 1001,
    ...(data === 'empty' ? { currentParticipants: 0, description: '', section: '' } : {}),
  } satisfies Party;
  const makeApplication = (id: number, tab: 'pending' | 'approved' | 'rejected'): Application => ({
    id,
    partyId: party.id,
    applicantHandle: `manage-applicant-${id}`,
    applicantName: data === 'long-korean'
      ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 관리 신청자 이름'
      : data === 'unbroken-token'
        ? `MANAGE_APPLICANT_${'UNBROKEN'.repeat(14)}`
        : `관리 신청자 ${id}`,
    applicantBadge: id % 2 === 0 ? 'TRUSTED' : 'VERIFIED',
    applicantRating: 4.2 + (id % 7) / 10,
    message: data === 'long-korean'
      ? '관리 화면에서도 여러 줄로 안전하게 표시되어야 하는 긴 신청 메시지입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `MANAGE_MESSAGE_${'UNBROKEN'.repeat(18)}`
        : `${tab} 관리 신청 메시지 ${id}`,
    isApproved: tab === 'approved',
    isRejected: tab === 'rejected',
    ticketVerified: id % 2 === 1,
    createdAt: '2099-04-01T00:00:00Z',
    responseDeadline: tab === 'pending' ? '2099-05-01T18:00:00+09:00' : undefined,
  });
  const applicationCount = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1;
  const applications: Application[] = [
    ...Array.from({ length: applicationCount }, (_, index) => makeApplication(index + 1, 'pending')),
    ...(data === 'populated' ? [makeApplication(11, 'approved'), makeApplication(12, 'rejected')] : []),
  ];
  const isLoading = system === 'loading';
  const isError = system === 'error-503';
  const stateOverride: MateManageVisualQaStateOverride = {
    party: isLoading || isError ? null : party,
    applications: permission === 'host' && !isLoading && !isError ? applications : [],
    currentUserId: permission === 'host' ? 1001 : 2002,
    currentUserHandle: permission === 'host' ? 'visual-host' : 'visual-member',
    isPartyLoading: isLoading,
    isPartyRevalidating: false,
    partyError: isError ? '관리 화면 데이터를 불러오지 못했습니다.' : null,
    applicationsLoading: false,
    applicationsErrorStatus: null,
  };

  return {
    props: { visualQaStateOverride: stateOverride },
    captureSelector: isLoading
      ? '[data-testid="mate-manage-runtime-loading"]'
      : isError
        ? '[data-testid="mate-manage-runtime-error"]'
        : permission === 'non-owner'
          ? '[data-testid="mate-manage-runtime-access"]'
          : '[data-testid="mate-manage-overview-runtime"]',
    initialPathname: '/mate/8801/manage',
    expectedPathname: '/mate/8801/manage',
    surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveMateMyPartiesPanelAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_MY_PARTIES_PANEL_COMPONENT_ID) {
    throw new Error('mate.my-parties-panel only supports MateMyPartiesPanel');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mate.my-parties-panel only supports data, permissions, interactions, system, and theme');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && permission === 'user'
    && system === 'idle'
    && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.my-parties-panel default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || target !== 'party')) {
    throw new Error(`mate.my-parties-panel received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_MY_PARTIES_PANEL_INTERACTION_EVENT,
    { value },
  );
  const partyCount = data === 'empty'
    ? 0
    : data === 'maximum-supported'
      ? 6
      : data === 'populated'
        ? 4
        : 1;
  const parties = permission === 'user' && system === 'idle'
    ? Array.from({ length: partyCount }, (_, index) => ({
      ...createMatePartyCardFixture(data === 'empty' ? 'single' : data, index % 2 === 0 ? 'PENDING' : 'MATCHED', false),
      id: 7601 + index,
      hostId: 1001,
    }))
    : [];
  const visualQaStateOverride: MateMyPartiesPanelVisualQaStateOverride = {
    userId: permission === 'user' ? 1001 : null,
    userHandle: permission === 'user' ? 'visual-host' : undefined,
    parties,
    isLoading: system === 'loading',
  };

  return {
    props: {
      onPartyClick: (party: Party) => emit(`party:${party.id}`)(),
      visualQaStateOverride,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_MY_PARTIES_PANEL_INTERACTION_EVENT,
      testId: 'visual-qa-mate-my-parties-panel-interaction',
    }),
    captureSelector: '[data-testid="mate-my-parties-panel"]',
    initialPathname: '/mate',
    expectedPathname: '/mate',
    surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateDetailContentAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_DETAIL_CONTENT_COMPONENT_ID) {
    throw new Error('mate.detail-content only supports MateDetailContentRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))
    || Object.keys(context.variants).some((key) => !['status', 'theme'].includes(key))) {
    throw new Error('mate.detail-content only supports data, permissions, interactions, status, and theme');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
    host: 'host',
    'approved-member': 'approved-member',
    'mate-applicant-pending': 'mate-applicant-pending',
    'mate-applicant-rejected': 'mate-applicant-rejected',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const status = resolveDeclaredVariant<Party['status']>(context, 'status', {
    pending: 'PENDING',
    selling: 'SELLING',
    matched: 'MATCHED',
    completed: 'COMPLETED',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const targetConditions: Record<string, Record<string, string>> = {
    apply: { data: 'single', permissions: 'user', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    manage: { data: 'single', permissions: 'host', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    chat: { data: 'single', permissions: 'approved-member', interactions: 'click', 'variant.status': 'matched', 'variant.theme': 'light' },
    checkin: { data: 'single', permissions: 'approved-member', interactions: 'click', 'variant.status': 'matched', 'variant.theme': 'light' },
    cancel: { data: 'single', permissions: 'mate-applicant-pending', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    browse: { data: 'single', permissions: 'mate-applicant-rejected', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    'seat-guide': { data: 'single', permissions: 'user', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    'host-chat': { data: 'single', permissions: 'user', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    qr: { data: 'single', permissions: 'approved-member', interactions: 'click', 'variant.status': 'matched', 'variant.theme': 'light' },
    share: { data: 'single', permissions: 'user', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
    'cheer-share': { data: 'single', permissions: 'host', interactions: 'click', 'variant.status': 'pending', 'variant.theme': 'light' },
  };
  const matches = (expected: Record<string, string>) => Object.entries(expected).every(([key, value]) => {
    const actual = key.startsWith('variant.')
      ? context.variants[key.slice('variant.'.length)]
      : context.states[key as keyof ComponentStateValues];
    return actual === value;
  });
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.detail-content default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!target || !targetConditions[target] || !matches(targetConditions[target]))) {
    throw new Error(`mate.detail-content received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const party = {
    ...createMatePartyCardFixture(data === 'empty' ? 'single' : data, status, false),
    id: 8801,
    description: data === 'long-korean'
      ? '모바일 상세 화면에서도 여러 줄로 자연스럽게 표시되어야 하는 긴 파티 소개입니다. '.repeat(4)
      : data === 'unbroken-token'
        ? `DETAIL_${'UNBROKEN'.repeat(26)}`
        : '잠실에서 함께 응원할 메이트를 찾습니다. #응원분위기 #시간약속',
    seatDetail: data === 'long-korean'
      ? '모바일에서도 잘리지 않고 줄바꿈되어야 하는 긴 좌석 상세 위치 안내'
      : data === 'unbroken-token'
        ? `SEAT_${'UNBROKEN'.repeat(20)}`
        : '101블록 1열',
    hostTrustMetrics: {
      averageResponseMinutes: 18,
      completedMateCount: 12,
      recentNoShowCount: 0,
      reviewKeywordSummary: [{ label: '친절한 안내', count: 12 }],
      recentHostReviews: [],
    },
  } satisfies Party;
  const makeApplication = (id: number, applicationState: 'pending' | 'approved' | 'rejected'): Application => ({
    id,
    partyId: party.id,
    applicantHandle: `detail-applicant-${id}`,
    applicantName: data === 'long-korean'
      ? '모바일 상세에서도 여러 줄로 표시되어야 하는 긴 신청자 이름'
      : data === 'unbroken-token'
        ? `DETAIL_APPLICANT_${'UNBROKEN'.repeat(14)}`
        : `상세 신청자 ${id}`,
    applicantBadge: id % 2 === 0 ? 'TRUSTED' : 'VERIFIED',
    applicantRating: 4.7,
    message: data === 'long-korean'
      ? '상세 화면에서 안전하게 줄바꿈되어야 하는 긴 신청 메시지입니다. '.repeat(3)
      : data === 'unbroken-token'
        ? `DETAIL_MESSAGE_${'UNBROKEN'.repeat(18)}`
        : '경기 전 채팅으로 만날 장소를 조율하고 싶습니다.',
    isApproved: applicationState === 'approved',
    isRejected: applicationState === 'rejected',
    ticketVerified: true,
    createdAt: '2099-04-01T00:00:00Z',
    responseDeadline: applicationState === 'pending' ? '2099-05-01T17:00:00Z' : undefined,
  });
  const hostApplications = permission === 'host'
    ? [makeApplication(1, 'pending'), ...(data === 'empty' ? [] : [makeApplication(2, 'approved')])]
    : [];
  const myApplication = permission === 'approved-member'
    ? makeApplication(31, 'approved')
    : permission === 'mate-applicant-pending'
      ? makeApplication(31, 'pending')
      : permission === 'mate-applicant-rejected'
        ? makeApplication(31, 'rejected')
        : null;
  const isHost = permission === 'host';
  const isApproved = permission === 'approved-member';
  const currentUserId = permission === 'anonymous' ? null : isHost ? party.hostId ?? 1001 : 2001;
  const applicationsForReview = isHost && status === 'COMPLETED'
    ? [makeApplication(1, 'approved')]
    : [];
  const infoOverride: MateDetailContentRuntimeVisualQaStateOverride['infoSections'] = {
    reviewsPhase: 'runtime',
    seatPhotoCount: data === 'empty' ? 0 : data === 'maximum-supported' ? 9 : 2,
    reviews: {
      reviews: [],
      applications: applicationsForReview,
      reviewsIsLoading: false,
      applicationsIsLoading: false,
      reviewsIsError: false,
      applicationsIsError: false,
    },
  };
  const actionTargetIds = new Set(['apply', 'manage', 'chat', 'checkin', 'cancel', 'browse']);
  const actionSection = interaction === 'click' && actionTargetIds.has(target ?? '')
    ? { layout: 'mobile' as const, sheetOpen: true }
    : interaction === 'click'
      ? { layout: 'desktop' as const, sheetOpen: false }
      : undefined;
  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_DETAIL_CONTENT_INTERACTION_EVENT,
    { value },
  );
  const props: MateDetailContentRuntimeProps = {
    party,
    routePartyId: String(party.id),
    currentUserId,
    currentUserHandle: currentUserId === null ? undefined : 'visual-detail-user',
    isHost,
    isApproved,
    canAccessCheckIn: isHost || isApproved,
    myApplication,
    hostApplications,
    onApply: emit('apply'),
    onOpenCheckInPage: emit('checkin'),
    onManageParty: emit('manage'),
    onOpenChat: emit('chat'),
    onBrowsePartyList: emit('browse'),
    onOpenSeatViewGuide: emit('seat-guide'),
    onOpenQrPanel: emit('qr'),
    onShare: emit('share'),
    onShareToCheer: emit('cheer-share'),
    isShareToCheerPending: false,
    visualQaStateOverride: {
      actionSection,
      infoSections: infoOverride,
    },
  };

  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_DETAIL_CONTENT_INTERACTION_EVENT,
      testId: 'visual-qa-mate-detail-content-interaction',
    }),
    captureSelector: '[data-testid="mate-detail-content-runtime"]',
    initialPathname: `/mate/party/${party.id}`,
    expectedPathname: `/mate/party/${party.id}`,
    surfaceClassName: 'block min-h-0 w-full max-w-[1120px] overflow-visible bg-gray-50 p-3 shadow-none dark:bg-background',
    theme,
  };
};

const resolveMateDetailRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_DETAIL_RUNTIME_COMPONENT_ID) {
    throw new Error('mate.detail-runtime only supports MateDetailRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => !['status', 'surface', 'theme'].includes(key))) {
    throw new Error('mate.detail-runtime only supports data, permissions, interactions, system, status, surface, and theme');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
    host: 'host',
    'approved-member': 'approved-member',
    'mate-applicant-pending': 'mate-applicant-pending',
    'mate-applicant-rejected': 'mate-applicant-rejected',
  });
  requireStateValue(context, 'interactions', 'default');
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
    retrying: 'retrying',
    'error-503': 'error-503',
  });
  const status = resolveDeclaredVariant<Party['status']>(context, 'status', {
    pending: 'PENDING',
    selling: 'SELLING',
    matched: 'MATCHED',
    completed: 'COMPLETED',
  });
  const surface = resolveDeclaredVariant<'page' | 'panel'>(context, 'surface', {
    page: 'page',
    panel: 'panel',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const contentResult = resolveMateDetailContentAdapter({
    componentId: MATE_DETAIL_CONTENT_COMPONENT_ID,
    states: {
      data,
      permissions: permission,
      interactions: 'default',
    },
    variants: {
      status: context.variants.status,
      theme: context.variants.theme,
    },
  });
  const contentProps = contentResult.props as MateDetailContentRuntimeProps;
  const runtimeOverride: MateDetailRuntimeVisualQaStateOverride = {
    controller: {
      id: String(contentProps.party.id),
      party: system === 'loading' || system === 'error-503' ? null : contentProps.party,
      partyError: system === 'error-503' ? '합성 상세 데이터를 불러오지 못했습니다.' : null,
      partyStatusCode: system === 'error-503' ? 503 : null,
      isLoading: system === 'loading',
      isRevalidating: system === 'retrying',
      currentUserId: contentProps.currentUserId,
      currentUserHandle: contentProps.currentUserHandle,
      isHost: contentProps.isHost,
      isApproved: contentProps.isApproved,
      canAccessCheckIn: contentProps.canAccessCheckIn,
      myApplication: contentProps.myApplication,
      hostApplications: contentProps.hostApplications,
      fallbackCheckInUrl: `/mate/${contentProps.party.id}/checkin?source=visual-qa`,
    },
    content: contentProps.visualQaStateOverride,
    qr: {
      qrCodeValue: 'VISUAL-QA-CHECKIN-SESSION',
      qrSessionExpiresAt: '2099-05-01T19:30:00Z',
      manualCode: 'ABCD-1234',
      isQrLoading: false,
      qrSessionError: null,
    },
    seat: {
      isLoading: false,
      photos: [],
      lightboxPhoto: null,
    },
  };

  return {
    props: {
      id: String(contentProps.party.id),
      variant: surface,
      visualQaStateOverride: runtimeOverride,
    },
    captureSelector: '[data-testid="mate-detail-runtime"]',
    initialPathname: `/mate/${contentProps.party.id}`,
    expectedPathname: `/mate/${contentProps.party.id}`,
    surfaceClassName: surface === 'panel'
      ? 'block min-h-[844px] w-full max-w-none overflow-visible bg-background p-0 shadow-none'
      : 'block min-h-[844px] w-full max-w-[1120px] overflow-visible bg-gray-50 p-0 shadow-none dark:bg-background',
    theme,
  };
};

const resolveMateListControlsRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_LIST_CONTROLS_RUNTIME_COMPONENT_ID) {
    throw new Error('mate.list-controls-runtime only supports MateListControlsRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => !['tab', 'layout', 'theme'].includes(key))) {
    throw new Error('mate.list-controls-runtime only supports data, permissions, interactions, system, tab, layout, and theme');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
    'error-503': 'error-503',
  });
  const activeTab = resolveDeclaredVariant<'all' | 'recruiting' | 'matched' | 'selling'>(context, 'tab', {
    all: 'all',
    recruiting: 'recruiting',
    matched: 'matched',
    selling: 'selling',
  });
  const layout = resolveDeclaredVariant<'mobile' | 'desktop'>(context, 'layout', {
    mobile: 'mobile',
    desktop: 'desktop',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && permission === 'user'
    && system === 'idle'
    && layout === 'mobile'
    && theme === 'light';
  const targetConditions: Record<string, boolean> = {
    guide: true,
    create: true,
    'mobile-filter': true,
  };
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mate.list-controls-runtime default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !target || !targetConditions[target])) {
    throw new Error(`mate.list-controls-runtime received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const emit = (value: string) => () => emitVisualQaInteraction(
    MATE_LIST_CONTROLS_RUNTIME_INTERACTION_EVENT,
    { value },
  );
  const noop = () => {};
  const inputValue = data === 'long-korean'
    ? '잠실야구장 1루 응원석 가족 동반 장거리 메이트 검색어'
    : data === 'unbroken-token'
      ? `MATE_SEARCH_${'UNBROKEN'.repeat(18)}`
      : '';
  const fixtureParty = (fixtureData: string, index: number): Party => ({
    ...createMatePartyCardFixture(fixtureData === 'empty' ? 'single' : fixtureData, 'PENDING', false),
    id: 7201 + index,
  });
  const parties = data === 'empty' || system !== 'idle'
    ? []
    : data === 'populated'
      ? [fixtureParty('single', 0), fixtureParty('long-korean', 1)]
      : data === 'maximum-supported'
        ? Array.from({ length: 4 }, (_, index) => fixtureParty('maximum-supported', index))
        : [fixtureParty(data, 0)];
  const controller: MateListControlsRuntimeController = {
    activeMobileFilterCount: data === 'maximum-supported' ? 4 : data === 'empty' ? 0 : 1,
    activeSortKey: 'latest',
      activeSortOption: {
        key: 'latest',
        label: '최신순',
        description: '새로 열린 파티 먼저',
        sortBy: 'createdAt',
        sortDir: 'desc',
      },
    activeTab,
    applySearchTerm: emit('search-term'),
    applyMobileFilters: emit('apply-filters'),
    authUserId: permission === 'user' ? 2001 : null,
    closeGuide: emit('guide-close'),
    closeMobileFilter: emit('mobile-filter-close'),
    dateItems: Array.from({ length: 14 }, (_, index) => new Date(2099, 4, 1 + index, 12, 0, 0)),
    favoriteTeamId: permission === 'user' ? 'LG' : null,
    favoriteUpdatingPartyId: null,
    fetchError: system === 'error-503',
    handleCreatePartyClick: emit('create'),
    handleDateSelect: emit('date'),
    handleMyTeamOnlyChange: emit('team'),
    handlePartyClick: (party: Party) => emit(`party:${party.id}`)(),
    handleFavoriteToggle: async (party: Party) => emit(`favorite:${party.id}`)(),
    handleResetFilters: emit('reset-filters'),
    handleRetry: emit('retry'),
    handleSearchInputChange: emit('search-input'),
    handleSortChange: emit('sort'),
    handleTabChange: emit('tab'),
    hasActiveFilters: inputValue.length > 0 || data === 'maximum-supported',
    inputValue,
    isDesktopListLayout: layout === 'desktop',
    isGuideOpen: target === 'guide',
    isLoading: system === 'loading',
    isMobileFilterOpen: false,
    mobileFilterButtonLabel: '팀과 좌석 필터 열기',
    myTeamOnly: data === 'maximum-supported',
    openMobileFilter: emit('mobile-filter'),
    parties,
    queryPage: 0,
    selectedDate: data === 'empty' ? null : new Date(2099, 4, 1, 12, 0, 0),
    setCurrentPage: emit('page'),
    toggleGuideOpen: emit('guide'),
    toggleMyTeamOnly: emit('team'),
    toggleSearchQuery: emit('seat-filter'),
    totalPages: data === 'maximum-supported' ? 4 : parties.length > 0 ? 2 : 0,
  };
  const props: MateListControlsRuntimeProps = {
    controller,
    recordedSearchTermsRef: { current: new Set<string>() },
    children: createElement(
      'div',
      {
        'data-testid': 'mate-list-controls-results-slot',
        className: 'min-h-24 rounded-2xl border border-dashed border-border bg-card p-4 text-body text-muted-foreground',
      },
      system === 'loading'
        ? '메이트 결과를 불러오는 중입니다.'
        : system === 'error-503'
          ? '메이트 결과를 불러오지 못했습니다.'
          : `${parties.length}개의 합성 메이트 결과`,
    ),
    visualQaStateOverride: { suppressNetworkChildren: true },
  };

  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_LIST_CONTROLS_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-mate-list-controls-runtime-interaction',
    }),
    captureSelector: '[data-testid="mate-list-controls-runtime"]',
    initialPathname: '/mate',
    expectedPathname: '/mate',
    surfaceClassName: 'block min-h-[844px] w-full max-w-[1120px] overflow-visible bg-gray-50 p-0 shadow-none dark:bg-background',
    theme,
  };
};

const createMateFilterBottomSheetFixture = (data: string) => {
  const longTerm = '잠실 야구장에서 가족과 함께 관람하기 좋은 최근 검색어입니다';
  const unbrokenTerm = `MATE_FILTER_${'UNBROKEN'.repeat(24)}`;
  const base = {
    inputValue: '',
    recentSearches: [] as string[],
    popularTerms: [] as MatePopularSearchTerm[],
    queryState: 'success' as const,
  };

  switch (data) {
    case 'single':
      return {
        ...base,
        inputValue: '응원석',
        recentSearches: ['잠실'],
        popularTerms: [{ term: '잠실', count: 42, rank: 1 }],
      };
    case 'maximum-supported':
      return {
        ...base,
        inputValue: '응원석 테이블석 프리미엄 익사이팅',
        recentSearches: ['잠실', '문학', '수원', '사직', '고척', '대전'],
        popularTerms: [
          { term: '잠실', count: 120, rank: 1 },
          { term: '문학', count: 98, rank: 2 },
          { term: '수원', count: 76, rank: 3 },
          { term: '사직', count: 54, rank: 4 },
          { term: '고척', count: 31, rank: 5 },
        ],
      };
    case 'long-korean':
      return {
        ...base,
        inputValue: '모바일 화면에서 여러 줄로 자연스럽게 줄바꿈되어야 하는 긴 메이트 검색 조건',
        recentSearches: [longTerm],
        popularTerms: [{ term: longTerm, count: 12, rank: 1 }],
      };
    case 'unbroken-token':
      return {
        ...base,
        inputValue: unbrokenTerm,
        recentSearches: [unbrokenTerm],
        popularTerms: [{ term: unbrokenTerm, count: 7, rank: 1 }],
      };
    case 'empty':
    default:
      return base;
  }
};

const resolveMateFilterBottomSheetAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const failClosed = (): never => {
    throw new Error(
      `지원하지 않는 MateFilterBottomSheet state: ${JSON.stringify({
        componentId: context.componentId,
        states: context.states,
        variants: context.variants,
        target: context.interactionTargetId,
      })}`,
    );
  };

  if (
    context.componentId !== 'src/components/mate/MateFilterBottomSheet.tsx#MateFilterBottomSheet'
    || Object.keys(context.states).sort().join(',') !== 'data,interactions'
    || Object.keys(context.variants).sort().join(',') !== 'favoriteTeam,selection,theme'
  ) {
    return failClosed();
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const favoriteTeam = resolveDeclaredVariant<'with-team' | 'without-team'>(context, 'favoriteTeam', {
    'with-team': 'with-team',
    'without-team': 'without-team',
  });
  const selection = resolveDeclaredVariant<'active' | 'idle'>(context, 'selection', {
    active: 'active',
    idle: 'idle',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  if (favoriteTeam === 'without-team' && selection === 'active') return failClosed();

  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && favoriteTeam === 'with-team'
    && selection === 'idle'
    && theme === 'light';
  const targetSelectors: Record<string, string> = {
    close: '[data-testid="mate-filter-sheet"] button[aria-label="닫기"]',
    apply: '[data-testid="mate-filter-apply"]',
    reset: '[data-testid="mate-filter-reset"]',
    team: '[data-testid="mate-filter-team-toggle"]',
    seat: '[data-testid="mate-filter-seat-CHEERING"]',
    recent: '[data-testid="mate-recent-search-term-1"]',
    popular: '[data-testid="mate-popular-search-term-1"]',
  };
  if (interaction === 'default' && target !== undefined) return failClosed();
  if (interaction === 'click' && (!canonicalInteraction || !Object.prototype.hasOwnProperty.call(targetSelectors, target ?? ''))) {
    return failClosed();
  }

  const fixture = createMateFilterBottomSheetFixture(data);
  const emitFilterInteraction = (value: string) => emitVisualQaInteraction(
    MATE_FILTER_BOTTOM_SHEET_INTERACTION_EVENT,
    { value },
  );
  return {
    props: {
      open: true,
      favoriteTeamId: favoriteTeam === 'with-team' ? 'lg' : null,
      myTeamOnly: selection === 'active',
      inputValue: fixture.inputValue,
      onClose: () => emitFilterInteraction('close'),
      onSearchTermSelect: (term: string) => emitFilterInteraction(`search:${term}`),
      onApplyFilters: (myTeamOnly: boolean, searchQuery: string) => emitFilterInteraction(
        `apply:${myTeamOnly}:${searchQuery}`,
      ),
      onPopularTermSelect: () => emitFilterInteraction('popular-close'),
      onResetFilters: () => emitFilterInteraction('reset'),
      visualQaStateOverride: {
        recentSearches: {
          recentSearches: fixture.recentSearches,
          onRemoveRecentSearch: (term: string) => emitFilterInteraction(`delete:${term}`),
          onClearRecentSearches: () => emitFilterInteraction('clear-recent'),
        },
        popularSearches: {
          popularTerms: fixture.popularTerms,
          queryState: fixture.queryState,
        },
      },
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_FILTER_BOTTOM_SHEET_INTERACTION_EVENT,
      testId: 'visual-qa-mate-filter-bottom-sheet-interaction',
    }),
    captureSelector: '[data-testid="mate-filter-sheet"]',
    surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible rounded-t-3xl border-0 bg-background p-0 shadow-none',
    theme,
  };
};

const createMateDetailSeatPanelPhotos = (data: string): SeatViewPhoto[] => {
  if (data === 'empty') return [];
  const count = data === 'single' ? 1 : data === 'maximum-supported' ? 9 : 3;
  return Array.from({ length: count }, (_, index) => ({
    block: data === 'unbroken-token' ? `BLOCK-${'X'.repeat(80)}` : `${index + 1}구역`,
    diaryDate: `2099-05-${String(index + 1).padStart(2, '0')}`,
    photoUrl: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480'%3E%3Crect width='640' height='480' fill='%232b5f4f'/%3E%3Ccircle cx='${160 + index * 32}' cy='240' r='90' fill='%23d8b36a'/%3E%3C/svg%3E`,
    section: data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 줄바꿈되는 매우 긴 시야 구역 이름'
      : data === 'unbroken-token'
        ? `SECTION-${'S'.repeat(120)}`
        : `시야 ${index + 1}`,
    stadium: 'JAMSIL',
  }));
};

const resolveMateDetailSeatPanelAdapter = (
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
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 MateDetailSeatPanel state: ${data}:${interaction}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['close', 'photo-0']).has(target ?? ''))) {
    throw new Error(`지원하지 않는 MateDetailSeatPanel state: ${data}:${interaction}:${theme}:${target ?? '<none>'}`);
  }
  const photos = createMateDetailSeatPanelPhotos(data);
  return {
    props: {
      open: true,
      stadium: '잠실야구장',
      section: data === 'long-korean'
        ? '1루 응원석 가족 동반 장거리 설명 좌석'
        : data === 'unbroken-token'
          ? `SECTION_${'UNBROKEN'.repeat(18)}`
          : '1루 응원석',
      seatDetail: data === 'long-korean'
        ? '모바일 화면에서 여러 줄로 자연스럽게 줄바꿈되어야 하는 긴 좌석 상세 위치 안내입니다.'.repeat(3)
        : data === 'unbroken-token'
          ? `SEAT_${'UNBROKEN'.repeat(22)}`
          : '101블록 1열',
      onClose: () => emitVisualQaInteraction(MATE_DETAIL_SEAT_PANEL_INTERACTION_EVENT, { value: 'close' }),
      visualQaStateOverride: {
        isLoading: false,
        lightboxPhoto: null,
        photos,
      },
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_DETAIL_SEAT_PANEL_INTERACTION_EVENT,
      testId: 'visual-qa-mate-detail-seat-panel-interaction',
    }),
    captureSelector: '[data-testid="mate-seat-panel"]',
    surfaceClassName: 'block min-h-[844px] w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const createMateDetailQrPanelFixture = (data: string) => {
  const longCopy = '체크인 세션이 끊겨도 모바일 화면 안에서 안내 문장이 자연스럽게 줄바꿈되어야 하는 긴 오류 설명입니다.'.repeat(3);
  const unbrokenCopy = `QR_SESSION_${'UNBROKEN'.repeat(20)}`;
  return {
    qrCodeValue: 'VISUAL-QA-CHECKIN-SESSION',
    isQrLoading: data === 'loading',
    qrSessionExpiresAt: ['available', 'manual', 'maximum-supported'].includes(data)
      ? '2099-05-01T19:30:00+09:00'
      : null,
    qrSessionError: data === 'request-error-recovery'
      ? 'QR 코드를 만들지 못했습니다.'
      : data === 'long-korean'
        ? longCopy
        : data === 'unbroken-token'
          ? unbrokenCopy
          : null,
    manualCode: ['manual', 'maximum-supported'].includes(data)
      ? data === 'maximum-supported' ? '9'.repeat(12) : 'ABCD-1234'
      : null,
  };
};

const resolveMateDetailQrPanelAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    available: 'available',
    loading: 'loading',
    manual: 'manual',
    'request-error-recovery': 'request-error-recovery',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'available' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 MateDetailQrPanel state: ${data}:${interaction}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['close', 'open-check-in']).has(target ?? ''))) {
    throw new Error(`지원하지 않는 MateDetailQrPanel state: ${data}:${interaction}:${theme}:${target ?? '<none>'}`);
  }
  const fixture = createMateDetailQrPanelFixture(data);
  return {
    props: {
      open: true,
      ...fixture,
      onClose: () => emitVisualQaInteraction(MATE_DETAIL_QR_PANEL_INTERACTION_EVENT, { value: 'close' }),
      onOpenCheckInPage: () => emitVisualQaInteraction(MATE_DETAIL_QR_PANEL_INTERACTION_EVENT, { value: 'open-check-in' }),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_DETAIL_QR_PANEL_INTERACTION_EVENT,
      testId: 'visual-qa-mate-detail-qr-panel-interaction',
    }),
    captureSelector: '[data-testid="mate-qr-panel"]',
    surfaceClassName: 'block min-h-[844px] w-full max-w-[360px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateDetailQrRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    available: 'available',
    loading: 'loading',
    manual: 'manual',
    'request-error-recovery': 'request-error-recovery',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'available' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 MateDetailQrRuntime state: ${data}:${interaction}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['close', 'open-check-in']).has(target ?? ''))) {
    throw new Error(`지원하지 않는 MateDetailQrRuntime state: ${data}:${interaction}:${theme}:${target ?? '<none>'}`);
  }

  const fixture: MateDetailQrRuntimeVisualQaStateOverride = createMateDetailQrPanelFixture(data);
  return {
    props: {
      partyId: 77,
      fallbackCheckInUrl: '/mate/77/check-in?source=visual-qa',
      canAccessCheckIn: true,
      onClose: () => emitVisualQaInteraction(MATE_DETAIL_QR_RUNTIME_INTERACTION_EVENT, { value: 'close' }),
      onOpenCheckInPage: () => emitVisualQaInteraction(MATE_DETAIL_QR_RUNTIME_INTERACTION_EVENT, { value: 'open-check-in' }),
      visualQaStateOverride: fixture,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_DETAIL_QR_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-mate-detail-qr-runtime-interaction',
    }),
    captureSelector: '[data-testid="mate-qr-panel"]',
    surfaceClassName: 'block min-h-[844px] w-full max-w-[360px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMateDetailInfoSectionsAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'status-completed': 'status-completed',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    'approved-member': 'approved-member',
    host: 'host',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const phase = resolveDeclaredVariant<'fallback' | 'runtime'>(context, 'phase', {
    fallback: 'fallback',
    runtime: 'runtime',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'status-completed'
    && permission === 'approved-member'
    && phase === 'runtime'
    && theme === 'light';
  const interactionTargets = new Set(['seat-guide', 'chat', 'profile', 'host-reviews', 'write-review']);
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 MateDetailInfoSections state: ${data}:${permission}:${phase}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !interactionTargets.has(target ?? ''))) {
    throw new Error(`지원하지 않는 MateDetailInfoSections state: ${data}:${permission}:${phase}:${theme}:${target ?? '<none>'}`);
  }

  const party = {
    ...createMatePartyCardFixture(data === 'status-completed' ? 'single' : data, data === 'status-completed' ? 'COMPLETED' : 'PENDING', false),
    hostHandle: data === 'empty' ? undefined : 'visual-host',
    hostName: data === 'long-korean'
      ? '모바일 상세 섹션에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 메이트 호스트 이름'
      : data === 'unbroken-token'
        ? `HOST_${'UNBROKEN'.repeat(18)}`
        : data === 'empty'
          ? '새 호스트'
          : '시각 정합성 호스트',
    hostReviewCount: data === 'empty' ? 0 : 24,
    hostTrustMetrics: data === 'empty' ? null : {
      completedMateCount: 12,
      recentNoShowCount: 0,
      averageResponseMinutes: 18,
      reviewKeywordSummary: [{ label: '친절함', count: 12 }],
      recentHostReviews: [],
    },
  } satisfies Party;
  const targetHandle = permission === 'host' ? 'visual-applicant' : 'visual-host';
  const pressureComment = data === 'long-korean'
    ? '모바일 화면에서도 후기 본문이 경계를 넘지 않고 여러 줄로 표시되어야 하는 긴 후기입니다.'.repeat(3)
    : data === 'unbroken-token'
      ? `REVIEW_${'UNBROKEN'.repeat(24)}`
      : '약속 시간을 잘 지키고 친절하게 안내해주셨어요.';
  const reviews: PartyReview[] = [];
  const applications: Application[] = permission === 'host' && data === 'status-completed'
    ? [{
      id: 1,
      partyId: party.id,
      applicantHandle: targetHandle,
      applicantName: '리뷰 대상 메이트',
      applicantBadge: 'VERIFIED',
      applicantRating: 4.7,
      message: pressureComment,
      isApproved: true,
      isRejected: false,
      createdAt: '2099-04-01T00:00:00Z',
    }]
    : [];
  const override: MateDetailInfoSectionsVisualQaStateOverride = {
    reviewsPhase: phase,
    seatPhotoCount: data === 'empty' ? 0 : data === 'status-completed' ? 2 : 1,
    hostReviews: {
      isLoading: false,
      isError: false,
      reviews: data === 'empty' ? [] : [{
        id: 1,
        partyId: party.id,
        reviewerHandle: 'reviewer',
        revieweeHandle: party.hostHandle,
        rating: 5,
        comment: pressureComment,
        createdAt: '2099-04-01T00:00:00Z',
      }],
    },
    reviews: {
      reviews,
      applications,
      reviewsIsLoading: false,
      applicationsIsLoading: false,
      reviewsIsError: false,
      applicationsIsError: false,
    },
  };

  return {
    props: {
      party,
      isHost: permission === 'host',
      isApproved: permission === 'approved-member',
      summaryPolicyText: data === 'long-korean'
        ? '모바일에서도 여러 줄로 안전하게 표시되어야 하는 긴 안내 정책 문구입니다.'.repeat(2)
        : '승인 후 채팅에서 장소 조율',
      currentUserId: permission === 'anonymous' ? null : 9001,
      currentUserHandle: permission === 'anonymous' ? undefined : 'visual-viewer',
      onOpenHostProfile: () => emitVisualQaInteraction(MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT, { value: 'profile' }),
      onOpenSeatViewGuide: () => emitVisualQaInteraction(MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT, { value: 'seat-guide' }),
      onOpenChat: () => emitVisualQaInteraction(MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT, { value: 'chat' }),
      onRequestReview: (targetReview: { handle: string }) => emitVisualQaInteraction(
        MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT,
        { value: `request-review:${targetReview.handle}` },
      ),
      visualQaStateOverride: override,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_DETAIL_INFO_SECTIONS_INTERACTION_EVENT,
      testId: 'visual-qa-mate-detail-info-sections-interaction',
    }),
    captureSelector: '[data-testid="mate-detail-seat-view-block"]',
    surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateGuidePanelAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MATE_GUIDE_PANEL_COMPONENT_ID) {
    throw new Error('mate.guide-panel only supports MateGuidePanelRuntime');
  }
  if (Object.keys(context.states).some((key) => key !== 'interactions')
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mate.guide-panel only supports the theme variant');
  }
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  if (interaction === 'default' && context.interactionTargetId !== undefined) {
    throw new Error('mate.guide-panel default state does not accept an interaction target');
  }
  if (interaction === 'click' && context.interactionTargetId !== 'close') {
    throw new Error(`mate.guide-panel expected close target, received ${context.interactionTargetId ?? '<missing>'}`);
  }
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });

  return {
    props: {
      onClose: () => emitVisualQaInteraction(MATE_GUIDE_PANEL_INTERACTION_EVENT, { value: 'close' }),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_GUIDE_PANEL_INTERACTION_EVENT,
      testId: 'visual-qa-mate-guide-panel-interaction',
    }),
    captureSelector: '[data-testid="mate-guide-panel-runtime"]',
    surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveMateHostDirectMessageCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    single: 'single',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });

  return {
    props: {
      hostHandle: 'visual-host',
      hostName: data === 'long-korean'
        ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 메이트 호스트 이름'
        : data === 'unbroken-token'
          ? `HOST_${'UNBROKEN'.repeat(18)}`
          : '시각 정합성 호스트',
      section: '1루 네이비',
    },
    captureSelector: '[data-testid="mate-host-dm-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateHostTrustSummaryCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'long-korean': 'long-korean',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });

  const isEmpty = data === 'empty';
  const isLongKorean = data === 'long-korean';

  return {
    props: {
      hostHandle: isEmpty ? '@newhost' : '@jamsilhost',
      hostName: isLongKorean
        ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 메이트 호스트 이름'
        : isEmpty
          ? '뉴호스트'
          : '잠실호스트',
      onOpenHostReviews: () => {},
      initialSummary: isEmpty
        ? {
          hostHandle: '@newhost',
          hostName: '뉴호스트',
          completedHostPartyCount: 0,
          totalReviewCount: 0,
          averageRating: 0,
          positiveReviewRate: 0,
          trustBadge: '신규 호스트',
          recentHighlights: [],
        }
        : {
          hostHandle: '@jamsilhost',
          hostName: isLongKorean
            ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 메이트 호스트 이름'
            : '잠실호스트',
          completedHostPartyCount: 4,
          totalReviewCount: 5,
          averageRating: 4.8,
          positiveReviewRate: 100,
          trustBadge: '베테랑 호스트',
          recentHighlights: isLongKorean
            ? [
              {
                rating: 5,
                comment: '좁은 모바일 화면에서도 말줄임이나 가로 넘침 없이 깔끔하게 줄바꿈되는 매우 긴 동행 후기 하이라이트 코멘트입니다. 시간 약속과 자리 안내 모두 아주 만족스러웠습니다.',
                createdAt: '2026-05-12T10:00:00Z',
              },
              {
                rating: 4,
                comment: '응원 분위기 안내와 경기 전 집합 안내가 정말 친절했고 다음에도 함께 직관 가고 싶습니다.',
                createdAt: '2026-05-09T10:00:00Z',
              },
            ]
            : [
              { rating: 5, comment: '다음에도 같이 가고 싶어요', createdAt: '2026-05-12T10:00:00Z' },
              { rating: 4, comment: '자리 안내가 친절해요', createdAt: '2026-05-09T10:00:00Z' },
            ],
        },
    },
    captureSelector: '[data-testid="mate-host-trust-summary-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateApplySectionAdapter = (
  context: ComponentStateAdapterContext,
  section: 'amount-policy' | 'message' | 'party-summary',
): ComponentStateAdapterResult => {
  requireStateValueFromMap(context, 'data', { single: 'single' });
  const status = section === 'message'
    ? 'MATCHED'
    : resolveDeclaredVariant<'MATCHED' | 'SELLING'>(context, 'flow', {
      participation: 'MATCHED',
      selling: 'SELLING',
    });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const party: Party = { ...matePartyFixture('single', false, status), price: 35000 };
  const message = '함께 즐겁고 안전하게 관람하고 싶어요!';
  const presentation = deriveMateApplyPresentation({
    party,
    paymentCapabilityState: { isPending: false, isError: false, sellingPaymentRequired: false },
    isSubmitting: false,
    message,
  });

  return {
    props: {
      'amount-policy': { presentation, isSubmitting: false, onSubmit: () => undefined },
      message: { message, onChange: () => undefined },
      'party-summary': { party, presentation },
    }[section],
    surfaceClassName: 'block min-h-0 w-full max-w-3xl overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateQuickCheckInCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  requireStateValue(context, 'data', 'single');
  const phase = resolveDeclaredVariant(context, 'phase', {
    upcoming: { now: '2026-05-01T17:00:00+09:00', checkedIn: false },
    started: { now: '2026-05-01T19:00:00+09:00', checkedIn: false },
    done: { now: '2026-05-01T18:00:00+09:00', checkedIn: true },
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });

  return {
    props: {
      partyId: 1,
      gameDate: '2026-05-01',
      gameTime: '18:30:00',
      onOpenCheckInPage: () => {},
      initialNow: new Date(phase.now),
      initialCheckedIn: phase.checkedIn,
    },
    captureSelector: '[data-testid="mate-quick-checkin-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMatePendingReviewCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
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
      authUserId: 10,
      initialSummary: {
        totalPendingCount: isLongKorean ? 12 : 1,
        items: [{
          partyId: 101,
          stadium: '잠실야구장',
          gameDate: '2026-08-15',
          section: isLongKorean ? '1루 내야 지정석 응원단상 바로 앞 통로 쪽 구역' : '1루 응원석',
          revieweeHandle: '@jamsilhost',
          revieweeName: isLongKorean
            ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 메이트 호스트 이름'
            : '잠실호스트',
          revieweeRole: 'HOST',
          myRole: 'PARTICIPANT',
        }],
      },
    },
    captureSelector: '[data-testid="mate-pending-review-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateCheckInDiaryPrefillCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const isLongKorean = data === 'long-korean';
  const section = isLongKorean ? '1루 내야 지정석 응원단상 바로 앞 통로 쪽 구역' : '레드석';

  return {
    props: {
      partyId: 101,
      initialPrefill: {
        eligible: true,
        partyId: 101,
        gameDate: '2026-08-15',
        stadium: '잠실야구장',
        section,
        seatDetail: '105블록',
        alreadyWritten: data === 'populated',
        existingDiaryId: data === 'populated' ? 555 : null,
        suggestedMemo: `잠실야구장 ${section} 105블록에서 OB vs LG 메이트 직관!`,
      },
    },
    captureSelector: '[data-testid="mate-checkin-diary-prefill-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateFavoriteClosingSoonViewAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'long-korean': 'long-korean',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const isEmpty = data === 'empty';
  const isLongKorean = data === 'long-korean';

  return {
    props: {
      summary: {
        totalFavoriteCount: isLongKorean ? 12 : 1,
        closingSoonCount: isEmpty ? 0 : 1,
        remainingSeatTotal: isEmpty ? 0 : 2,
        closingSoonDays: 3,
        closingSoonOnly: isEmpty,
        items: isEmpty ? [] : [{
          partyId: 101,
          homeTeam: 'LG',
          awayTeam: 'OB',
          stadium: '잠실야구장',
          section: isLongKorean ? '1루 내야 지정석 응원단상 바로 앞 통로 쪽 구역' : '1루 응원석',
          gameDate: '2026-08-15',
          status: 'PENDING',
          currentParticipants: 2,
          maxParticipants: 4,
          remainingSeats: 2,
          daysUntilGame: 1,
          closingSoon: true,
        }],
      },
      closingSoonOnly: isEmpty,
      onFilterChange: () => {},
    },
    captureSelector: '[data-testid="mate-favorites-closing-soon-card"]',
    surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
    theme,
  };
};

const resolveMateFavoriteClosingSoonCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const view = resolveMateFavoriteClosingSoonViewAdapter(context);
  return { ...view, props: { initialSummary: view.props.summary } };
};

export const mateStateAdapters: Record<string, ComponentStateAdapter> = {
  'mate.apply-amount-policy': (context) => resolveMateApplySectionAdapter(context, 'amount-policy'),
  'mate.apply-message': (context) => resolveMateApplySectionAdapter(context, 'message'),
  'mate.apply-party-summary': (context) => resolveMateApplySectionAdapter(context, 'party-summary'),
  'mate.checkin-diary-prefill-card': (context) => resolveMateCheckInDiaryPrefillCardAdapter(context),
  'mate.quick-check-in-card': (context) => resolveMateQuickCheckInCardAdapter(context),
  'mate.pending-review-card': (context) => resolveMatePendingReviewCardAdapter(context),
  'mate.favorite-closing-soon-card': (context) => resolveMateFavoriteClosingSoonCardAdapter(context),
  'mate.favorite-closing-soon-view': (context) => resolveMateFavoriteClosingSoonViewAdapter(context),
  'mate.guide-panel': (context) => resolveMateGuidePanelAdapter(context),
  'mate.host-direct-message-card': (context) => resolveMateHostDirectMessageCardAdapter(context),
  'mate.host-trust-summary-card': (context) => resolveMateHostTrustSummaryCardAdapter(context),
  'mate.manage-applications': (context) => resolveMateManageApplicationsAdapter(context),
  'mate.manage': (context) => resolveMateManageAdapter(context),
  'mate.manage-content': (context) => resolveMateManageContentAdapter(context),
  'mate.manage-edit-panel': (context) => resolveMateManageEditPanelAdapter(context),
  'mate.manage-overview': (context) => resolveMateManageOverviewAdapter(context),
  'mate.my-parties-panel': (context) => resolveMateMyPartiesPanelAdapter(context),
  'mate.detail-content': (context) => resolveMateDetailContentAdapter(context),
  'mate.detail-runtime': (context) => resolveMateDetailRuntimeAdapter(context),
  'mate.list-controls-runtime': (context) => resolveMateListControlsRuntimeAdapter(context),
  'mate.results': (context) => resolveMateResultsAdapter(context),
  'mate.apply': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'error',
      online: 'available',
      timeout: 'pending',
    });
    const flow = resolveDeclaredVariant(context, 'flow', {
      participation: 'participation',
      selling: 'selling',
    });
    const submission = resolveDeclaredVariant(context, 'submission', {
      idle: false,
      pending: true,
    });
    const ticketPanelPhase = resolveDeclaredVariant(context, 'ticketPanel', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const targetIsValid = interaction === 'default'
      ? targetId === undefined
      : interaction === 'input'
        ? flow === 'participation' && targetId === 'message'
        : interaction === 'focus-visible' && flow === 'participation'
          ? ['back', 'message', 'submit-mobile'].includes(targetId ?? '')
          : ['back', 'submit-mobile'].includes(targetId ?? '');
    if (!targetIsValid) {
      throw new Error(`지원하지 않는 MateApply interaction target: ${targetId ?? '<missing>'}`);
    }

    const pressure = {
      'long-korean': {
        hostName: '모바일에서도 길게 이어지는 호스트 이름과 신뢰 정보를 안전하게 표시하는 사용자',
        message: '함께 응원하고 주변 관람객을 배려하면서 경기 종료까지 즐겁게 관람하고 싶습니다. '.repeat(5).slice(0, 190),
        section: '중앙 테이블석과 응원석 사이의 매우 긴 좌석 구역 설명이 두 줄을 넘어가도 카드 안에 머무는 구역',
        stadium: '서울특별시 종합운동장 야구장 공식 관람 구역 안내 명칭',
      },
      'maximum-supported': {
        hostName: '최대 금액 경계 호스트',
        message: '최대 입력 길이 확인 '.repeat(30).slice(0, 200),
        section: '최대 지원 좌석 정보',
        stadium: '잠실',
      },
      single: {
        hostName: '비가 호스트',
        message: '함께 즐겁고 안전하게 관람하고 싶어요!',
        section: '1루 내야 101구역',
        stadium: '잠실',
      },
      'unbroken-token': {
        hostName: `HOST-${'UNBROKEN'.repeat(16)}`,
        message: `MESSAGE-${'UNBROKEN'.repeat(20)}`.slice(0, 200),
        section: `SECTION-${'UNBROKEN'.repeat(18)}`,
        stadium: `STADIUM-${'UNBROKEN'.repeat(18)}`,
      },
    }[data as 'long-korean' | 'maximum-supported' | 'single' | 'unbroken-token'];
    const maximumAmount = data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : undefined;
    const party = pressure ? {
      id: 77,
      hostId: 11,
      hostHandle: '@visual_qa_host',
      hostName: pressure.hostName,
      hostBadge: 'TRUSTED',
      hostAverageRating: 4.9,
      hostReviewCount: 27,
      teamId: 'LG',
      cheeringSide: 'HOME',
      gameDate: '2026-09-05',
      gameTime: '18:30:00',
      stadium: pressure.stadium,
      homeTeam: 'LG',
      awayTeam: 'OB',
      section: pressure.section,
      maxParticipants: 4,
      currentParticipants: 2,
      description: 'Visual QA 신청 fixture',
      ticketVerified: data !== 'single',
      status: flow === 'selling' ? 'SELLING' : 'PENDING',
      price: flow === 'selling' ? maximumAmount ?? 45000 : undefined,
      ticketPrice: maximumAmount ?? 28000,
      reservationDepositAmount: maximumAmount ?? 10000,
      hostTrustMetrics: null,
      createdAt: '2026-08-27T00:00:00',
    } : null;
    const isTerminal = data === 'loading' || data === 'error-503';
    if (isTerminal && interaction !== 'default') {
      throw new Error(`지원하지 않는 MateApply terminal interaction: ${data}:${interaction}`);
    }

    return {
      props: {
        visualQaStateOverride: {
          currentUserId: 42,
          isAuthLoading: data === 'loading',
          isPartyLoading: data === 'loading',
          isPartyRevalidating: false,
          isSubmitting: submission,
          message: pressure?.message ?? '',
          party: data === 'error-503' ? null : party,
          partyError: data === 'error-503'
            ? '파티 정보를 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해주세요.'
            : null,
          paymentCapability: system,
          showVerificationDialog: false,
          ticketInfo: null,
          ticketPanelPhase,
          ticketVerified: false,
        },
      },
      captureSelector: data === 'loading'
        ? '[data-testid="mate-apply-loading"]'
        : data === 'error-503'
          ? '[data-testid="mate-apply-error"]'
          : '[data-testid="mate-apply"]',
      initialPathname: '/mate/77/apply',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.apply-page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const runtimeState = phase === 'runtime'
      ? mateStateAdapters['mate.apply']({
        componentId: 'src/components/mate/MateApply.tsx#MateApply',
        states: {
          data: 'single',
          interactions: 'default',
          system: 'online',
        },
        variants: {
          flow: 'participation',
          submission: 'idle',
          ticketPanel: 'resolved',
          theme,
        },
      })
      : undefined;

    return {
      props: {
        visualQaPhase: phase,
        ...(runtimeState ? {
          visualQaRuntimeStateOverride: runtimeState.props.visualQaStateOverride,
        } : {}),
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mate-apply-page-fallback"]'
        : '[data-testid="mate-apply"]',
      initialPathname: '/mate/77/apply',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.chat': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      'mate-applicant-pending': 'mate-applicant-pending',
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      access: 'access',
      approval: 'approval',
      'approved-fallback': 'approved-fallback',
      auth: 'auth',
      party: 'party',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const pressureBranchSuffix = data === 'long-korean'
      ? '-long-korean'
      : data === 'unbroken-token'
        ? '-unbroken-token'
        : '';
    const branch = phase === 'auth' && data === 'loading' && permission === 'anonymous'
      ? 'auth-loading'
      : phase === 'party' && data === 'loading' && permission === 'anonymous'
        ? 'party-loading'
        : phase === 'access' && permission === 'anonymous' && data === 'single'
          ? 'unauthenticated'
          : phase === 'access'
            && permission === 'anonymous'
            && ['error-503', 'long-korean', 'unbroken-token'].includes(data)
            ? `party-error${pressureBranchSuffix}`
            : phase === 'access' && permission === 'mate-applicant-pending' && data === 'single'
              ? 'not-approved'
              : phase === 'approval'
                && permission === 'mate-applicant-pending'
                && data === 'loading'
                ? 'approval-loading'
                : phase === 'approval'
                  && permission === 'mate-applicant-pending'
                  && ['error-503', 'long-korean', 'unbroken-token'].includes(data)
                  ? `approval-error${pressureBranchSuffix}`
                  : phase === 'approved-fallback'
                    && data === 'single'
                    && (permission === 'mate-member-approved' || permission === 'mate-host')
                    ? 'approved-fallback'
                    : null;
    const interactiveTargets = branch?.startsWith('party-error')
      ? ['party-error-list']
      : branch === 'unauthenticated'
        ? ['login']
        : branch?.startsWith('approval-error')
          ? ['approval-retry', 'approval-detail']
          : branch === 'not-approved'
            ? ['not-approved-back', 'not-approved-detail']
            : [];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : interactiveTargets.includes(context.interactionTargetId ?? '');
    if (branch == null || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateChat state: ${phase}:${data}:${permission}:${interaction}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const partyError = branch === 'party-error'
      ? '파티 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.'
      : branch === 'party-error-long-korean'
        ? '파티 정보를 불러오지 못했습니다. 네트워크 연결 상태와 로그인 상태를 다시 확인한 뒤 잠시 후 목록 화면에서 다시 시도해주세요. 같은 문제가 계속되면 운영팀에 문의해주세요.'
        : branch === 'party-error-unbroken-token'
          ? `PARTY-ERROR-${'UNBROKEN'.repeat(24)}`
          : null;
    const approvalLoadError = branch === 'approval-error'
      ? '신청 정보를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.'
      : branch === 'approval-error-long-korean'
        ? '채팅 승인 상태를 확인하지 못했습니다. 연결 상태를 확인하고 다시 시도하거나 메이트 상세 화면으로 돌아가 신청 상태를 확인해주세요.'
        : branch === 'approval-error-unbroken-token'
          ? `APPROVAL-ERROR-${'UNBROKEN'.repeat(24)}`
          : null;
    const party = new Set([
      'auth-loading',
      'party-loading',
      'party-error',
      'party-error-long-korean',
      'party-error-unbroken-token',
    ]).has(branch)
      ? null
      : {
        id: 77,
        hostId: 11,
        hostHandle: '@visual_qa_host',
        hostName: '비주얼 QA 호스트',
        hostBadge: 'TRUSTED',
        hostAverageRating: 4.9,
        hostReviewCount: 27,
        teamId: 'LG',
        cheeringSide: 'HOME',
        gameDate: '2026-09-05',
        gameTime: '18:30:00',
        stadium: '잠실',
        homeTeam: 'LG',
        awayTeam: 'OB',
        section: '1루 내야 101구역',
        maxParticipants: 4,
        currentParticipants: 2,
        description: 'Visual QA 채팅 fixture',
        ticketVerified: true,
        status: 'PENDING',
        ticketPrice: 28000,
        reservationDepositAmount: 10000,
        hostTrustMetrics: null,
        createdAt: '2026-08-27T00:00:00',
      };
    const currentUser = permission === 'anonymous'
      ? null
      : permission === 'mate-host'
        ? { id: 11, name: '비주얼 QA 호스트', handle: '@visual_qa_host' }
        : { id: 42, name: '비주얼 QA 신청자', handle: '@visual_qa_applicant' };
    const captureSelector = branch === 'auth-loading' || branch === 'party-loading'
      ? '[data-testid="mate-chat-loading"]'
      : branch === 'approval-loading'
        ? '[data-testid="mate-chat-approval-loading"]'
        : branch === 'approved-fallback'
          ? '[data-testid="mate-chat-approved-fallback"]'
          : '[data-testid="mate-chat-access-state"]';

    return {
      props: {
        visualQaStateOverride: {
          approvalLoadError,
          approvedPhase: 'fallback',
          currentUser,
          isAuthLoading: branch === 'auth-loading',
          isCheckingApproval: branch === 'approval-loading',
          isPartyLoading: branch === 'party-loading',
          isPartyRevalidating: false,
          myApplication: branch === 'approved-fallback' && permission === 'mate-member-approved'
            ? { isApproved: true }
            : branch === 'not-approved'
              ? { isApproved: false }
              : null,
          party,
          partyError,
        },
      },
      captureSelector,
      initialPathname: '/mate/77/chat',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.chat-access': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      'mate-applicant-pending': 'mate-applicant-pending',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const state = resolveDeclaredVariant(context, 'state', {
      'approval-error': 'approval-error',
      'not-approved': 'not-approved',
      'party-error': 'party-error',
      unauthenticated: 'unauthenticated',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const pressureData = ['error-503', 'long-korean', 'unbroken-token'].includes(data);
    const validState = state === 'party-error'
      ? permission === 'anonymous' && pressureData
      : state === 'unauthenticated'
        ? permission === 'anonymous' && data === 'single'
        : state === 'approval-error'
          ? permission === 'mate-applicant-pending' && pressureData
          : state === 'not-approved'
            && permission === 'mate-applicant-pending'
            && data === 'single';
    const interactiveTargets = state === 'party-error'
      ? ['party-error-list']
      : state === 'unauthenticated'
        ? ['login']
        : state === 'approval-error'
          ? ['approval-retry', 'approval-detail']
          : ['not-approved-back', 'not-approved-detail'];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : interactiveTargets.includes(context.interactionTargetId ?? '');
    if (!validState || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateChat access state: ${state}:${data}:${permission}:${interaction}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const pressureCopy = state === 'party-error'
      ? data === 'error-503'
        ? '파티 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.'
        : data === 'long-korean'
          ? '파티 정보를 불러오지 못했습니다. 네트워크 연결 상태와 로그인 상태를 다시 확인한 뒤 잠시 후 목록 화면에서 다시 시도해주세요. 같은 문제가 계속되면 운영팀에 문의해주세요.'
          : `PARTY-ERROR-${'UNBROKEN'.repeat(24)}`
      : data === 'error-503'
        ? '신청 정보를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.'
        : data === 'long-korean'
          ? '채팅 승인 상태를 확인하지 못했습니다. 연결 상태를 확인하고 다시 시도하거나 메이트 상세 화면으로 돌아가 신청 상태를 확인해주세요.'
          : `APPROVAL-ERROR-${'UNBROKEN'.repeat(24)}`;
    const props = state === 'party-error'
      ? { message: pressureCopy, partyId: '77', state: 'partyError' }
      : state === 'unauthenticated'
        ? { partyId: '77', state: 'unauthenticated' }
        : state === 'approval-error'
          ? {
            message: pressureCopy,
            onRetry: () => undefined,
            partyId: '77',
            state: 'approvalError',
          }
          : { partyId: '77', state: 'notApproved' };

    return {
      props,
      captureSelector: '[data-testid="mate-chat-access-state"]',
      initialPathname: '/mate/77/chat',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.chat-approved': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-403': 'error-403',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
    });
    const history = resolveDeclaredVariant(context, 'history', {
      available: 'available',
      loading: 'loading',
      none: 'none',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      'messages-loading': 'messages-loading',
      runtime: 'runtime',
      'view-fallback': 'view-fallback',
    });
    const revalidating = resolveDeclaredVariant(context, 'revalidating', {
      false: false,
      true: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const runtimeData = ['empty', 'error-403', 'error-503', 'long-korean', 'populated', 'unbroken-token'];
    const historyData = ['long-korean', 'populated', 'unbroken-token'];
    const validState = phase === 'messages-loading'
      ? data === 'loading' && system === 'online' && history === 'none' && !revalidating
      : phase === 'view-fallback'
        ? data === 'empty' && system === 'online' && history === 'none' && !revalidating
        : runtimeData.includes(data)
          && (history === 'none' || historyData.includes(data));
    if (!validState) {
      throw new Error(
        `지원하지 않는 MateChat approved state: ${phase}:${data}:${permission}:${system}:${history}:${revalidating}`,
      );
    }

    const isHost = permission === 'mate-host';
    const currentUser = isHost
      ? { id: 11, name: '비주얼 QA 호스트' }
      : { id: 42, name: '비주얼 QA 참여자' };
    const baseMessages = [
      {
        id: 101,
        partyId: 77,
        senderId: 11,
        senderName: '비주얼 QA 호스트',
        message: '경기 시작 한 시간 전에 1루 출입구에서 만나요.',
        createdAt: '2026-08-26T18:30:00+09:00',
      },
      {
        id: 102,
        partyId: 77,
        senderId: 42,
        senderName: '비주얼 QA 참여자',
        message: '네, 도착하면 채팅 남기겠습니다.',
        createdAt: '2026-08-27T10:15:00+09:00',
      },
      {
        id: 103,
        partyId: 77,
        senderId: 11,
        senderName: '비주얼 QA 호스트',
        message: '좌석 전달과 체크인 순서도 현장에서 함께 확인해요.',
        createdAt: '2026-08-27T10:18:00+09:00',
      },
    ];
    const messages = data === 'populated'
      ? baseMessages
      : data === 'long-korean'
        ? [{
          ...baseMessages[0],
          message: '경기장 입구가 혼잡할 수 있으니 약속한 시간보다 조금 일찍 도착해서 정확한 출입구 번호와 현재 위치를 채팅으로 공유하고 티켓 전달과 체크인 순서를 차례대로 확인해주세요.',
        }]
        : data === 'unbroken-token'
          ? [{
            ...baseMessages[0],
            message: `MESSAGE-${'UNBROKEN'.repeat(32)}`,
          }]
          : [];
    const chatLoadError = data === 'error-403'
      ? '승인된 참여자와 호스트만 채팅 기록을 조회할 수 있습니다.'
      : data === 'error-503'
        ? '이전 메시지를 불러오지 못했습니다. 다시 시도해주세요.'
        : null;

    return {
      props: {
        party: {
          id: 77,
          hostId: 11,
          hostHandle: '@visual_qa_host',
          hostName: '비주얼 QA 호스트',
          hostBadge: 'TRUSTED',
          hostAverageRating: 4.9,
          hostReviewCount: 27,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-05',
          gameTime: '18:30:00',
          stadium: '잠실',
          homeTeam: 'LG',
          awayTeam: 'OB',
          section: '1루 내야 101구역',
          maxParticipants: 4,
          currentParticipants: 2,
          description: 'Visual QA 승인 채팅 fixture',
          ticketVerified: true,
          status: 'MATCHED',
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          hostTrustMetrics: null,
          createdAt: '2026-08-27T00:00:00+09:00',
        },
        partyId: '77',
        currentUser,
        isHost,
        isPartyRevalidating: revalidating,
        visualQaStateOverride: {
          chatLoadError,
          hasOlderMessages: history !== 'none',
          isConnected: system === 'online',
          isLoadingOlderMessages: history === 'loading',
          isUploadingImage: false,
          imagePreviewUrl: null,
          messageText: '',
          messages,
          messagesPending: data === 'loading',
          nowIso: '2026-08-27T12:00:00+09:00',
          viewPhase: phase,
        },
      },
      captureSelector: phase === 'runtime'
        ? '[data-testid="mate-chat-view"]'
        : '[data-testid="mate-chat-approved-runtime-fallback"]',
      initialPathname: '/mate/77/chat',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.chat-composer': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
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
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
    });
    const media = resolveDeclaredVariant(context, 'media', {
      none: 'none',
      preview: 'preview',
      uploading: 'uploading',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const hasMessage = ['long-korean', 'single', 'unbroken-token'].includes(data);
    const hasPreview = media !== 'none';
    const submitEnabled = hasMessage || hasPreview;
    const validBase = (data !== 'broken-image' || hasPreview)
      && (data === 'broken-image' || data === 'empty' || system === 'online');
    const interactiveTargets = media === 'uploading'
      ? []
      : [
        'upload',
        ...(interaction === 'focus-visible' ? ['input'] : []),
        ...(media === 'preview' ? ['cancel'] : []),
        ...(media === 'preview' && submitEnabled ? ['submit-preview'] : []),
        ...(media === 'none' && submitEnabled ? ['submit-message'] : []),
      ];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : interactiveTargets.includes(context.interactionTargetId ?? '');
    if (!validBase || !targetIsValid || (media === 'uploading' && interaction !== 'default')) {
      throw new Error(
        `지원하지 않는 MateChat composer state: ${media}:${data}:${system}:${interaction}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const messageText = data === 'single'
      ? '경기 시작 전에 1루 출입구에서 만나요.'
      : data === 'long-korean'
        ? '경기장 입구가 혼잡할 수 있으니 도착 예정 시간과 정확한 출입구 번호를 확인한 뒤 현재 위치를 채팅으로 알려주세요.'
        : data === 'unbroken-token'
          ? `MESSAGE-${'UNBROKEN'.repeat(24)}`
          : '';
    const validPreview = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"%3E%3Crect width="96" height="96" fill="%2316a34a"/%3E%3Ccircle cx="48" cy="38" r="18" fill="white"/%3E%3Cpath d="M18 82c7-17 18-25 30-25s23 8 30 25" fill="%23dcfce7"/%3E%3C/svg%3E';
    const imagePreviewUrl = media === 'none'
      ? null
      : data === 'broken-image'
        ? 'data:image/png;base64,bm90LXZhbGlk'
        : validPreview;
    const noop = () => undefined;

    return {
      props: {
        chatImageInputId: 'visual-qa-mate-chat-image-upload',
        fileInputRef: { current: null },
        messageText,
        imagePreviewUrl,
        isUploadingImage: media === 'uploading',
        isConnected: system === 'online',
        onMessageTextChange: noop,
        onImageSelect: noop,
        onOpenImagePicker: noop,
        onCancelImageSelection: noop,
        onSubmit: noop,
      },
      captureSelector: '[data-testid="mate-chat-composer-panel"]',
      surfaceClassName: 'block min-h-0 w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background px-4 py-1 shadow-none',
      theme,
    };
  },
  'mate.chat-conversation': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'error-403': 'error-403',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
    });
    const history = resolveDeclaredVariant(context, 'history', {
      available: 'available',
      loading: 'loading',
      none: 'none',
    });
    const composer = resolveDeclaredVariant(context, 'composer', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const ownership = resolveDeclaredVariant(context, 'ownership', {
      mine: 'mine',
      mixed: 'mixed',
      theirs: 'theirs',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const permissionIsValid = data === 'empty'
      ? permission === 'mate-member-approved' || permission === 'mate-host'
      : permission === 'mate-member-approved';
    const historyIsValid = data === 'populated' ? true : history === 'none';
    const ownershipIsValid = data === 'populated'
      || (data === 'broken-image' && ownership === 'theirs')
      || (['long-korean', 'unbroken-token'].includes(data) && ownership === 'mixed')
      || (['empty', 'error-403', 'error-503'].includes(data) && ownership === 'mine');
    const fallbackIsValid = composer === 'runtime' || (
      data === 'empty'
      && permission === 'mate-member-approved'
      && interaction === 'default'
      && system === 'online'
      && history === 'none'
      && ownership === 'mine'
    );
    const allowedTargets = [
      ...(['error-403', 'error-503'].includes(data) ? ['retry'] : []),
      ...(data === 'populated' && history === 'available' ? ['load-older'] : []),
    ];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : allowedTargets.includes(context.interactionTargetId ?? '');
    if (!permissionIsValid || !historyIsValid || !ownershipIsValid
      || !fallbackIsValid || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateChat conversation state: ${data}:${permission}:${interaction}:${system}:${history}:${composer}:${ownership}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const currentUserId = 21;
    const baseMessage = {
      partyId: 77,
      createdAt: '2026-08-27T18:30:00+09:00',
    };
    const mine = {
      ...baseMessage,
      id: 'mine-1',
      senderId: currentUserId,
      senderName: '나',
      message: '1루 출입구 앞에서 먼저 기다릴게요.',
    };
    const theirs = {
      ...baseMessage,
      id: 'theirs-1',
      senderId: 42,
      senderName: '비주얼 QA 참여자',
      message: data === 'long-korean'
        ? '경기장 입구가 혼잡할 수 있으니 도착 예정 시간과 정확한 출입구 번호를 확인한 뒤 현재 위치를 채팅으로 알려주세요.'
        : data === 'unbroken-token'
          ? `MESSAGE-${'UNBROKEN'.repeat(24)}`
          : '확인했습니다. 도착하면 바로 연락드릴게요.',
      ...(data === 'broken-image'
        ? { imageUrl: 'data:image/png;base64,bm90LXZhbGlk' }
        : {}),
    };
    const messages = ['empty', 'error-403', 'error-503'].includes(data)
      ? []
      : ownership === 'mine'
        ? [mine]
        : ownership === 'theirs'
          ? [theirs]
          : [theirs, mine];
    const groupedMessages = messages.length === 0
      ? []
      : [{ date: '2026년 8월 27일 오늘', messages }];
    const noop = () => undefined;

    return {
      props: {
        currentUserId,
        isHost: permission === 'mate-host',
        isConnected: system === 'online',
        groupedMessages,
        chatLoadError: data === 'error-403'
          ? '채팅 기록을 볼 권한이 없습니다.'
          : data === 'error-503'
            ? '채팅 서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.'
            : null,
        hasOlderMessages: history !== 'none',
        isLoadingOlderMessages: history === 'loading',
        messageText: '',
        imagePreviewUrl: null,
        isUploadingImage: false,
        fileInputRef: { current: null },
        scrollAreaRef: { current: null },
        onMessageTextChange: noop,
        onImageSelect: noop,
        onOpenImagePicker: noop,
        onCancelImageSelection: noop,
        onSubmit: noop,
        onRefetchMessages: noop,
        onLoadOlderMessages: noop,
        formatMessageTime: () => '오후 6:30',
        visualQaComposerPhase: composer,
      },
      captureSelector: '[data-testid="mate-chat-conversation-panel"]',
      surfaceClassName: 'block min-h-0 w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background px-4 py-1 shadow-none',
      theme,
    };
  },
  'mate.chat-page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const runtimeState = phase === 'runtime'
      ? mateStateAdapters['mate.chat']({
        componentId: 'src/components/mate/MateChat.tsx#MateChat',
        states: {
          data: 'single',
          interactions: 'default',
          permissions: 'mate-member-approved',
        },
        variants: {
          phase: 'approved-fallback',
          theme,
        },
      })
      : undefined;

    return {
      props: {
        visualQaPhase: phase,
        ...(runtimeState ? {
          visualQaRuntimeStateOverride: runtimeState.props.visualQaStateOverride,
        } : {}),
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mate-chat-page-fallback"]'
        : '[data-testid="mate-chat-approved-fallback"]',
      initialPathname: '/mate/77/chat',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.chat-view': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
    });
    const state = resolveDeclaredVariant(context, 'state', {
      base: 'base',
      checkin: 'checkin',
      'conversation-fallback': 'conversation-fallback',
      revalidating: 'revalidating',
      'ticket-unverified': 'ticket-unverified',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isHost = permission === 'mate-host';
    const isPressureData = data !== 'single';
    const stateIsValid = isPressureData
      ? permission === 'mate-member-approved'
        && interaction === 'default'
        && system === 'online'
        && state === 'base'
      : state === 'base'
        ? true
        : state === 'checkin'
          ? permission === 'mate-member-approved' && system === 'online'
          : state === 'ticket-unverified'
            ? system === 'online' && interaction === 'default'
            : permission === 'mate-member-approved'
              && system === 'online'
              && interaction === 'default';
    const allowedTargets = state === 'checkin'
      ? ['check-in']
      : state === 'base'
        ? ['back', 'detail', ...(isHost ? ['manage'] : [])]
        : [];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : system === 'online' && allowedTargets.includes(context.interactionTargetId ?? '');
    if (!stateIsValid || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateChat view state: ${data}:${permission}:${interaction}:${system}:${state}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const stadium = data === 'long-korean'
      ? '서울특별시 종합운동장 야구장 중앙 출입구와 내야 관람석 연결 통로 안내 구역'
      : data === 'unbroken-token'
        ? `STADIUM-${'UNBROKEN'.repeat(24)}`
        : '잠실';
    const section = data === 'long-korean'
      ? '1루 내야 응원석 앞쪽 통로와 가까운 101구역 가장 안쪽 좌석'
      : data === 'unbroken-token'
        ? `SECTION-${'UNBROKEN'.repeat(24)}`
        : '1루 내야 101구역';
    const noop = () => undefined;

    return {
      props: {
        party: {
          id: 77,
          hostId: 11,
          hostHandle: '@visual_qa_host',
          hostName: '비주얼 QA 호스트',
          hostBadge: 'TRUSTED',
          hostAverageRating: 4.9,
          hostReviewCount: 27,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-05',
          gameTime: '18:30:00',
          stadium,
          homeTeam: 'LG',
          awayTeam: 'OB',
          section,
          maxParticipants: 4,
          currentParticipants: 2,
          description: 'Visual QA 채팅 화면 fixture',
          ticketVerified: state !== 'ticket-unverified',
          status: 'MATCHED',
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          hostTrustMetrics: null,
          createdAt: '2026-08-27T00:00:00+09:00',
        },
        currentUserId: 21,
        isHost,
        isConnected: system === 'online',
        isPartyRevalidating: state === 'revalidating',
        canAccessCheckIn: state === 'checkin',
        groupedMessages: [],
        chatLoadError: null,
        hasOlderMessages: false,
        isLoadingOlderMessages: false,
        messageText: '',
        imagePreviewUrl: null,
        isUploadingImage: false,
        fileInputRef: { current: null },
        scrollAreaRef: { current: null },
        onMessageTextChange: noop,
        onImageSelect: noop,
        onOpenImagePicker: noop,
        onCancelImageSelection: noop,
        onSubmit: noop,
        onNavigateBack: noop,
        onNavigateDetail: noop,
        onNavigateManage: noop,
        onNavigateCheckIn: noop,
        onRefetchMessages: noop,
        onLoadOlderMessages: noop,
        formatMessageTime: () => '오후 6:30',
        visualQaConversationPhase: state === 'conversation-fallback' ? 'fallback' : 'runtime',
      },
      captureSelector: '[data-testid="mate-chat-view"]',
      initialPathname: '/mate/77/chat',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'error-404': 'error-404',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      'auth-loading': 'auth-loading',
      'auth-required': 'auth-required',
      'content-fallback': 'content-fallback',
      'party-error': 'party-error',
      'party-loading': 'party-loading',
      runtime: 'runtime',
    });
    const entry = resolveDeclaredVariant(context, 'entry', {
      manual: 'manual',
      qr: 'qr',
    });
    const validation = resolveDeclaredVariant(context, 'validation', {
      idle: 'idle',
      invalid: 'invalid',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const pressureErrors = ['error-404', 'error-503', 'long-korean', 'unbroken-token'];
    const baseIsValid = phase === 'auth-loading'
      ? data === 'loading' && permission === 'anonymous'
      : phase === 'party-loading'
        ? data === 'loading' && permission === 'mate-member-approved'
        : phase === 'party-error'
          ? pressureErrors.includes(data) && permission === 'mate-member-approved'
          : phase === 'auth-required'
            ? data === 'single' && permission === 'anonymous'
            : data === 'single' && permission !== 'anonymous';
    const entryIsValid = ['content-fallback', 'runtime'].includes(phase)
      || entry === 'manual';
    const validationIsValid = validation === 'idle' || (
      phase === 'runtime'
      && permission === 'mate-member-approved'
      && entry === 'manual'
      && interaction === 'default'
    );
    const allowedTargets = phase === 'party-error' && data === 'error-404'
      ? ['error-list']
      : phase === 'auth-required'
        ? ['login', 'auth-list']
        : phase === 'content-fallback'
          && permission === 'mate-member-approved'
          && entry === 'manual'
          && validation === 'idle'
          && interaction !== 'pressed'
          ? ['back']
          : phase === 'runtime'
            && permission === 'mate-member-approved'
            && entry === 'manual'
            && validation === 'idle'
            ? [
              'back',
              ...(['hover', 'focus-visible'].includes(interaction) ? ['manual-code'] : []),
            ]
            : [];
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : allowedTargets.includes(context.interactionTargetId ?? '');
    if (!baseIsValid || !entryIsValid || !validationIsValid || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateCheckIn state: ${phase}:${data}:${permission}:${interaction}:${entry}:${validation}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const partyError = phase !== 'party-error'
      ? null
      : data === 'error-404'
        ? '파티 정보를 찾을 수 없습니다.'
        : data === 'error-503'
          ? '체크인 파티 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.'
          : data === 'long-korean'
            ? '체크인할 파티 정보를 확인하지 못했습니다. 네트워크 연결과 로그인 상태를 확인한 뒤 메이트 목록으로 돌아가 파티가 계속 유효한지 다시 확인해주세요.'
            : `CHECK-IN-PARTY-${'UNBROKEN'.repeat(24)}`;
    const currentUser = permission === 'anonymous'
      ? null
      : permission === 'mate-host'
        ? { id: 11, handle: '@visual_qa_host' }
        : { id: 42, handle: '@visual_qa_member' };

    return {
      props: {
        visualQaStateOverride: {
          checkInStatus: [],
          currentUser,
          isAuthLoading: phase === 'auth-loading',
          isChecking: false,
          isPartyLoading: phase === 'party-loading',
          isPartyRevalidating: false,
          manualCode: validation === 'invalid' ? '12' : '',
          manualCodeError: validation === 'invalid'
            ? '수동 체크인 코드를 4자리 숫자로 입력해주세요.'
            : null,
          party: ['auth-loading', 'party-loading', 'party-error'].includes(phase)
            ? null
            : {
              id: 77,
              hostId: 11,
              hostHandle: '@visual_qa_host',
              hostName: '비주얼 QA 호스트',
              hostBadge: 'TRUSTED',
              hostAverageRating: 4.9,
              hostReviewCount: 27,
              teamId: 'LG',
              cheeringSide: 'HOME',
              gameDate: '2026-09-05',
              gameTime: '18:30:00',
              stadium: '잠실',
              homeTeam: 'LG',
              awayTeam: 'OB',
              section: '1루 내야 101구역',
              maxParticipants: 4,
              currentParticipants: 2,
              description: 'Visual QA 체크인 fixture',
              ticketVerified: true,
              status: 'MATCHED',
              ticketPrice: 28000,
              reservationDepositAmount: 10000,
              hostTrustMetrics: null,
              createdAt: '2026-08-27T00:00:00+09:00',
            },
          partyError,
          ...(entry === 'qr' ? { qrSessionId: 'visual-qa-session' } : {}),
          statusLoadError: null,
          visualQaContentPhase: phase === 'content-fallback' ? 'fallback' : 'runtime',
        },
      },
      captureSelector: phase === 'auth-loading' || phase === 'party-loading'
        ? '[data-testid="mate-check-in-loading"]'
        : phase === 'party-error'
          ? '[data-testid="mate-check-in-error"]'
          : phase === 'auth-required'
            ? '[data-testid="mate-check-in-auth-required"]'
            : '[data-testid="mate-check-in"]',
      initialPathname: '/mate/77/check-in',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in-action': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const state = resolveDeclaredVariant<'checking' | 'complete' | 'ready' | 'waiting'>(context, 'state', {
      checking: 'checking',
      complete: 'complete',
      ready: 'ready',
      waiting: 'waiting',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isDefault = interaction === 'default';
    const allowedTargets = state === 'ready' || state === 'complete'
      ? ['chat', 'primary']
      : ['chat'];
    const validPressureState = data === 'single' || (
      permission === 'mate-member-approved'
      && state === 'ready'
      && isDefault
    );
    const validInteractiveState = isDefault || (
      data === 'single'
      && permission === 'mate-member-approved'
      && allowedTargets.includes(context.interactionTargetId ?? '')
    );
    const targetIsValid = isDefault
      ? context.interactionTargetId === undefined
      : context.interactionTargetId !== undefined;
    if (!validPressureState || !validInteractiveState || !targetIsValid) {
      throw new Error(
        `지원하지 않는 MateCheckInActionRuntime state: ${data}:${permission}:${interaction}:${state}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const countByState = {
      checking: 1,
      complete: 4,
      ready: 1,
      waiting: 2,
    } as const;
    const maximumCount = Number.MAX_SAFE_INTEGER;
    const noop = () => {};

    return {
      props: {
        isCheckedIn: state === 'waiting' || state === 'complete',
        isChecking: state === 'checking',
        allCheckedIn: state === 'complete',
        isHost: permission === 'mate-host',
        checkedInCount: data === 'maximum-supported' ? maximumCount : countByState[state],
        totalParticipants: data === 'maximum-supported' ? maximumCount : 4,
        onCheckIn: noop,
        onComplete: noop,
        onNavigateToChat: noop,
      },
      captureSelector: '[data-testid="mate-check-in-action-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in-content': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const phase = resolveDeclaredVariant<
      'action-fallback' | 'overview-fallback' | 'roster-fallback' | 'runtime' | 'status-fallback'
    >(context, 'phase', {
      'action-fallback': 'action-fallback',
      'overview-fallback': 'overview-fallback',
      'roster-fallback': 'roster-fallback',
      runtime: 'runtime',
      'status-fallback': 'status-fallback',
    });
    const state = resolveDeclaredVariant<'checking' | 'complete' | 'ready' | 'waiting'>(context, 'state', {
      checking: 'checking',
      complete: 'complete',
      ready: 'ready',
      waiting: 'waiting',
    });
    const entry = resolveDeclaredVariant<'manual' | 'qr'>(context, 'entry', {
      manual: 'manual',
      qr: 'qr',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isDefault = interaction === 'default';
    const hasNoTarget = context.interactionTargetId === undefined;
    const isRepresentativeBase = permission === 'mate-member-approved'
      && state === 'ready'
      && entry === 'manual';
    const fallbackIsValid = phase !== 'runtime'
      && data === 'single'
      && system === 'online'
      && state === 'ready'
      && entry === 'manual'
      && isDefault
      && hasNoTarget;
    const runtimeDefaultIsValid = phase === 'runtime' && isDefault && hasNoTarget && (
      (data === 'single' && (
        system === 'online'
        || (['offline', 'timeout'].includes(system) && isRepresentativeBase)
      ))
      || (['long-korean', 'unbroken-token'].includes(data)
        && system === 'offline'
        && isRepresentativeBase)
      || (data === 'maximum-supported'
        && system === 'online'
        && permission === 'mate-member-approved'
        && state === 'waiting'
        && entry === 'manual')
    );
    const runtimeInteractionIsValid = phase === 'runtime'
      && !isDefault
      && data === 'single'
      && system === 'offline'
      && isRepresentativeBase
      && context.interactionTargetId === 'retry';
    if (!fallbackIsValid && !runtimeDefaultIsValid && !runtimeInteractionIsValid) {
      throw new Error(
        `지원하지 않는 MateCheckInContentRuntime state: ${data}:${permission}:${interaction}:${system}:${phase}:${state}:${entry}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isMaximum = data === 'maximum-supported';
    const regularCountByState = {
      checking: 1,
      complete: 4,
      ready: 0,
      waiting: 2,
    } as const;
    const totalParticipants = isMaximum ? 12 : 4;
    const checkedInCount = isMaximum ? 11 : regularCountByState[state];
    const isCheckedIn = isMaximum || state === 'waiting' || state === 'complete';
    const currentUserHandle = permission === 'mate-host'
      ? '@visual_qa_host'
      : '@visual_qa_member';
    const checkInStatus = Array.from({ length: checkedInCount }, (_, index) => ({
      id: index + 1,
      partyId: 77,
      userHandle: index === 0
        ? '@visual_qa_host'
        : index === 1
          ? '@visual_qa_member'
          : `@visual_qa_guest_${index}`,
      userName: index === 0
        ? '비주얼 QA 호스트'
        : index === 1
          ? '비주얼 QA 참여자'
          : `참여자 ${index}`,
      location: '잠실야구장',
      checkedInAt: `2026-09-05T17:${String(30 + index).padStart(2, '0')}:00+09:00`,
    }));
    const myCheckIn = isCheckedIn
      ? checkInStatus.find((checkIn) => checkIn.userHandle === currentUserHandle)
      : undefined;
    const statusLoadError = system !== 'offline'
      ? null
      : data === 'long-korean'
        ? '체크인 현황을 불러오지 못했습니다. 네트워크 연결 상태를 확인한 뒤 잠시 기다렸다가 다시 시도해주세요. 문제가 계속되면 메이트 채팅에서 다른 참여자의 도착 상태를 먼저 확인할 수 있습니다.'
        : data === 'unbroken-token'
          ? `CHECK-IN-STATUS-${'UNBROKEN'.repeat(24)}`
          : '체크인 현황을 불러오지 못했습니다.';
    const noop = () => {};

    return {
      props: {
        party: {
          id: 77,
          hostId: 11,
          hostHandle: '@visual_qa_host',
          hostName: '비주얼 QA 호스트',
          hostBadge: 'TRUSTED',
          hostAverageRating: 4.9,
          hostReviewCount: 27,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-05',
          gameTime: '18:30:00',
          stadium: '잠실',
          homeTeam: 'LG',
          awayTeam: 'OB',
          section: '1루 내야 101구역',
          maxParticipants: totalParticipants,
          currentParticipants: totalParticipants,
          description: 'Visual QA 체크인 content fixture',
          ticketVerified: true,
          status: 'MATCHED',
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          hostTrustMetrics: null,
          createdAt: '2026-08-27T00:00:00+09:00',
        },
        isHost: permission === 'mate-host',
        isCheckedIn,
        isChecking: state === 'checking',
        ...(entry === 'qr' ? { qrSessionId: 'visual-qa-session' } : {}),
        isPartyRevalidating: system === 'timeout',
        statusLoadError,
        hostCheckedIn: checkInStatus.some((checkIn) => checkIn.userHandle === '@visual_qa_host'),
        allCheckedIn: state === 'complete',
        checkedInCount,
        totalParticipants,
        remainingCount: totalParticipants - checkedInCount,
        progressValue: Math.round((checkedInCount / totalParticipants) * 100),
        currentUserHandle,
        myCheckIn,
        checkInStatus,
        onRetryStatus: noop,
        onCheckIn: noop,
        onComplete: noop,
        onNavigateToChat: noop,
        visualQaStateOverride: {
          actionPhase: phase === 'action-fallback' ? 'fallback' : 'runtime',
          overviewPhase: phase === 'overview-fallback' ? 'fallback' : 'runtime',
          rosterPhase: phase === 'roster-fallback' ? 'fallback' : 'runtime',
          statusPhase: phase === 'status-fallback' ? 'fallback' : 'runtime',
        },
      },
      captureSelector: '[data-testid="mate-check-in-content"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in-overview': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const state = resolveDeclaredVariant<'complete' | 'ready' | 'waiting'>(context, 'state', {
      complete: 'complete',
      ready: 'ready',
      waiting: 'waiting',
    });
    const entry = resolveDeclaredVariant<'manual' | 'qr'>(context, 'entry', {
      manual: 'manual',
      qr: 'qr',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isRepresentativePressure = permission === 'mate-member-approved'
      && state === 'ready'
      && entry === 'manual';
    const isMaximum = data === 'maximum-supported';
    const validDataState = data === 'single'
      || (['long-korean', 'unbroken-token'].includes(data) && isRepresentativePressure)
      || (isMaximum
        && permission === 'mate-member-approved'
        && state === 'waiting'
        && entry === 'manual');
    if (
      !validDataState
      || context.states.interactions !== undefined
      || context.states.system !== undefined
      || context.interactionTargetId !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCheckInOverviewRuntime state: ${data}:${permission}:${state}:${entry}`,
      );
    }

    const totalParticipants = isMaximum ? Number.MAX_SAFE_INTEGER : 4;
    const checkedInCount = isMaximum
      ? Number.MAX_SAFE_INTEGER - 1
      : { complete: 4, ready: 0, waiting: 2 }[state];
    const remainingCount = totalParticipants - checkedInCount;
    const isCheckedIn = state === 'waiting' || state === 'complete';
    const stadium = data === 'long-korean'
      ? '서울특별시 종합운동장 야구장 공식 좌석 안내 경기장'
      : data === 'unbroken-token'
        ? `STADIUM${'UNBROKEN'.repeat(20)}`
        : '잠실';
    const section = data === 'long-korean'
      ? '1루 내야 응원단상 바로 아래 통로와 좌석 열이 매우 길게 이어지는 공식 좌석 안내 구역'
      : data === 'unbroken-token'
        ? `SECTION${'UNBROKEN'.repeat(24)}`
        : '1루 내야 101구역';

    return {
      props: {
        party: {
          id: 77,
          hostId: 11,
          hostHandle: '@visual_qa_host',
          hostName: '비주얼 QA 호스트',
          hostBadge: 'TRUSTED',
          hostAverageRating: 4.9,
          hostReviewCount: 27,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-05',
          gameTime: '18:30:00',
          stadium,
          homeTeam: 'LG',
          awayTeam: 'OB',
          section,
          maxParticipants: totalParticipants,
          currentParticipants: totalParticipants,
          description: 'Visual QA 체크인 overview fixture',
          ticketVerified: true,
          status: { complete: 'COMPLETED', ready: 'MATCHED', waiting: 'CHECKED_IN' }[state],
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          hostTrustMetrics: null,
          createdAt: '2026-08-27T00:00:00+09:00',
        },
        isHost: permission === 'mate-host',
        isCheckedIn,
        ...(entry === 'qr' ? { qrSessionId: 'visual-qa-session' } : {}),
        allCheckedIn: state === 'complete',
        checkedInCount,
        totalParticipants,
        remainingCount,
        ...(isCheckedIn ? {
          myCheckIn: {
            id: 2,
            partyId: 77,
            userHandle: permission === 'mate-host' ? '@visual_qa_host' : '@visual_qa_member',
            userName: permission === 'mate-host' ? '비주얼 QA 호스트' : '비주얼 QA 참여자',
            location: '잠실야구장',
            checkedInAt: '2026-09-05T17:31:00+09:00',
          },
        } : {}),
      },
      captureSelector: '[data-testid="mate-check-in-overview"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.party-card': (context) => {
    const data = requireStateValueFromMap<'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const favorite = resolveDeclaredVariant<boolean>(context, 'favorite', { off: false, on: true });
    const status = resolveDeclaredVariant<'MATCHED' | 'SELLING'>(context, 'status', {
      matched: 'MATCHED',
      selling: 'SELLING',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (context.states.interactions !== undefined || context.states.system !== undefined
      || context.interactionTargetId !== undefined) {
      throw new Error(`지원하지 않는 MatePartyCard state: ${data}:${favorite}:${status}`);
    }
    return {
      props: {
        party: matePartyFixture(data, favorite, status),
        todayKey: matePartyTodayKey,
        onClick: () => {},
        onFavoriteToggle: () => {},
        favoriteUpdating: false,
      },
      captureSelector: '[data-testid="mate-party-card"]',
      surfaceClassName: 'block w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.party-row': (context) => {
    const data = requireStateValueFromMap<'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const favorite = resolveDeclaredVariant<boolean>(context, 'favorite', { off: false, on: true });
    const status = resolveDeclaredVariant<'MATCHED' | 'SELLING'>(context, 'status', {
      matched: 'MATCHED',
      selling: 'SELLING',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (context.states.interactions !== undefined || context.states.system !== undefined
      || context.interactionTargetId !== undefined) {
      throw new Error(`지원하지 않는 PartyRow state: ${data}:${favorite}:${status}`);
    }
    return {
      props: {
        party: matePartyFixture(data, favorite, status),
        todayKey: matePartyTodayKey,
        onClick: () => {},
        onFavoriteToggle: () => {},
        favoriteUpdating: false,
      },
      captureSelector: '[data-testid="mate-party-row"]',
      surfaceClassName: matePartyDesktopSurface,
      theme,
    };
  },
  'mate.party-compact': (context) => {
    const data = requireStateValueFromMap<'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const favorite = resolveDeclaredVariant<boolean>(context, 'favorite', { off: false, on: true });
    const status = resolveDeclaredVariant<'MATCHED' | 'SELLING'>(context, 'status', {
      matched: 'MATCHED',
      selling: 'SELLING',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (context.states.interactions !== undefined || context.states.system !== undefined
      || context.interactionTargetId !== undefined) {
      throw new Error(`지원하지 않는 PartyCompact state: ${data}:${favorite}:${status}`);
    }
    return {
      props: {
        party: matePartyFixture(data, favorite, status),
        todayKey: matePartyTodayKey,
        onClick: () => {},
        onFavoriteToggle: () => {},
        favoriteUpdating: false,
      },
      captureSelector: '[data-testid="mate-party-compact"]',
      surfaceClassName: matePartyDesktopSurface,
      theme,
    };
  },
  'mate.guest-sample-list': (context) => {
    requireStateValue(context, 'data', 'single');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (context.states.permissions !== undefined || context.states.interactions !== undefined
      || context.states.system !== undefined || context.interactionTargetId !== undefined) {
      throw new Error('지원하지 않는 MateGuestSampleList state');
    }
    return {
      props: {},
      captureSelector: '[data-testid="mate-guest-sample-list"]',
      surfaceClassName: 'block w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.check-in-page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant<'fallback' | 'runtime'>(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const runtimeState = phase === 'runtime'
      ? mateStateAdapters['mate.check-in']({
        componentId: 'src/components/mate/MateCheckIn.tsx#MateCheckIn',
        states: {
          data: 'single',
          permissions: 'mate-member-approved',
          interactions: 'default',
        },
        variants: {
          phase: 'runtime',
          entry: 'manual',
          validation: 'idle',
          theme,
        },
      })
      : undefined;

    return {
      props: {
        visualQaPhase: phase,
        ...(runtimeState ? {
          visualQaRuntimeStateOverride: runtimeState.props.visualQaStateOverride,
        } : {}),
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mate-check-in-page-fallback"]'
        : '[data-testid="mate-check-in"]',
      initialPathname: '/mate/77/check-in',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in-roster': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const state = resolveDeclaredVariant<'complete' | 'empty' | 'host-only' | 'partial'>(context, 'state', {
      complete: 'complete',
      empty: 'empty',
      'host-only': 'host-only',
      partial: 'partial',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isDefault = interaction === 'default';
    const targetIsValid = isDefault
      ? context.interactionTargetId === undefined
      : context.interactionTargetId === 'chat';
    const isPressureRepresentative = permission === 'mate-member-approved'
      && state === 'partial'
      && isDefault;
    const validDataState = data === 'single'
      || (['long-korean', 'unbroken-token', 'maximum-supported'].includes(data)
        && isPressureRepresentative);
    if (!validDataState || !targetIsValid || context.states.system !== undefined) {
      throw new Error(
        `지원하지 않는 MateCheckInRosterRuntime state: ${data}:${permission}:${interaction}:${state}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isMaximum = data === 'maximum-supported';
    const otherCount = state === 'partial' || state === 'complete'
      ? isMaximum ? 9 : 2
      : 0;
    const hostName = data === 'long-korean'
      ? '비주얼 QA 호스트 이름이 모바일 카드에서 여러 줄로 표시되어야 하는 매우 긴 한국어 이름'
      : data === 'unbroken-token'
        ? `HOST${'UNBROKEN'.repeat(18)}`
        : '비주얼 QA 호스트';
    const otherCheckIns = Array.from({ length: otherCount }, (_, index) => ({
      id: index + 3,
      partyId: 77,
      userHandle: `@visual_qa_guest_${index}`,
      userName: data === 'long-korean'
        ? `모바일 체크인 로스터에서 여러 줄로 표시되어야 하는 참여자 이름 ${index + 1}`
        : data === 'unbroken-token'
          ? `PARTICIPANT${'UNBROKEN'.repeat(16)}${index + 1}`
          : `참여자 ${index + 1}`,
      location: '잠실야구장',
      checkedInAt: `2026-09-05T17:${String(32 + index).padStart(2, '0')}:00+09:00`,
    }));
    const isHost = permission === 'mate-host';
    const hostCheckedIn = state !== 'empty';
    const isCheckedIn = state === 'partial'
      || state === 'complete'
      || (isHost && state === 'host-only');
    const remainingCount = isMaximum
      ? 1
      : state === 'empty'
        ? 4
        : state === 'host-only'
          ? 3
          : state === 'partial'
            ? isHost ? 3 : 2
            : 0;

    return {
      props: {
        party: {
          id: 77,
          hostId: 11,
          hostHandle: '@visual_qa_host',
          hostName,
          hostBadge: 'TRUSTED',
          hostAverageRating: 4.9,
          hostReviewCount: 27,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-05',
          gameTime: '18:30:00',
          stadium: '잠실',
          homeTeam: 'LG',
          awayTeam: 'OB',
          section: '1루 내야 101구역',
          maxParticipants: isMaximum ? 12 : 6,
          currentParticipants: isMaximum ? 12 : 6,
          description: 'Visual QA 체크인 roster fixture',
          ticketVerified: true,
          status: state === 'complete' ? 'COMPLETED' : 'MATCHED',
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          hostTrustMetrics: null,
          createdAt: '2026-08-27T00:00:00+09:00',
        },
        isHost,
        isCheckedIn,
        hostCheckedIn,
        otherCheckIns,
        remainingCount,
        hasAnyCheckIn: state !== 'empty',
        onNavigateToChat: () => {},
      },
      captureSelector: '[data-testid="mate-check-in-roster"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.check-in-status': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const state = resolveDeclaredVariant<'checking' | 'complete' | 'ready' | 'waiting'>(context, 'state', {
      checking: 'checking',
      complete: 'complete',
      ready: 'ready',
      waiting: 'waiting',
    });
    const entry = resolveDeclaredVariant<'manual' | 'qr'>(context, 'entry', {
      manual: 'manual',
      qr: 'qr',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isDefault = interaction === 'default';
    const expectedTarget = state === 'ready'
      ? 'check-in'
      : state === 'complete'
        ? 'complete'
        : undefined;
    const targetIsValid = isDefault
      ? context.interactionTargetId === undefined
      : context.interactionTargetId === expectedTarget;
    const isPressureRepresentative = state === 'waiting'
      && entry === 'manual'
      && isDefault;
    const validDataState = data === 'single'
      || (['long-korean', 'unbroken-token', 'maximum-supported'].includes(data)
        && isPressureRepresentative);
    if (
      !validDataState
      || !targetIsValid
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCheckInStatusRuntime state: ${data}:${interaction}:${state}:${entry}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isMaximum = data === 'maximum-supported';
    const totalParticipants = isMaximum ? Number.MAX_SAFE_INTEGER : 4;
    const checkedInCount = isMaximum
      ? Number.MAX_SAFE_INTEGER - 1
      : { checking: 0, complete: 4, ready: 0, waiting: 2 }[state];
    const remainingCount = totalParticipants - checkedInCount;
    const progressValue = Math.round((checkedInCount / totalParticipants) * 100);
    const isCheckedIn = state === 'waiting' || state === 'complete';
    const sessionLabel = data === 'long-korean'
      ? '상세 페이지의 QR 링크를 통해 연결된 매우 긴 한국어 체크인 진입 방식 안내'
      : data === 'unbroken-token'
        ? `SESSION${'UNBROKEN'.repeat(24)}`
        : entry === 'qr'
          ? 'QR 코드'
          : '직접 접속';

    return {
      props: {
        isCheckedIn,
        isChecking: state === 'checking',
        allCheckedIn: state === 'complete',
        checkedInCount,
        totalParticipants,
        remainingCount,
        progressValue,
        sessionLabel,
        ...(isCheckedIn ? {
          myCheckIn: {
            id: 2,
            partyId: 77,
            userHandle: '@visual_qa_member',
            userName: '비주얼 QA 참여자',
            location: '잠실야구장',
            checkedInAt: '2026-09-05T17:31:00+09:00',
          },
        } : {}),
        onCheckIn: () => {},
        onComplete: () => {},
      },
      captureSelector: '[data-testid="mate-check-in-status"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.view-toggle': (context) => {
    if (context.componentId !== 'src/components/mate/MateViewToggle.tsx#MateViewToggle') {
      throw new Error('mate.view-toggle only supports MateViewToggle');
    }
    if (Object.keys(context.states).some((key) => key !== 'interactions')) {
      throw new Error('mate.view-toggle only supports its interactions state');
    }
    if (Object.keys(context.variants).some((key) => !['activeView', 'theme'].includes(key))) {
      throw new Error('mate.view-toggle only supports activeView and theme variants');
    }
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      selected: 'selected',
    });
    const activeView = resolveDeclaredVariant<'compact' | 'grid' | 'list'>(context, 'activeView', {
      compact: 'compact',
      grid: 'grid',
      list: 'list',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const selectedTarget = {
      compact: 'grid',
      grid: 'list',
      list: 'compact',
    }[activeView];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('mate.view-toggle default state does not accept interaction targets');
    }
    if (interaction === 'selected' && context.interactionTargetId !== selectedTarget) {
      throw new Error(`mate.view-toggle expected ${selectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        forceVisible: true,
        onViewModeChangeOverride: (mode: string) => emitVisualQaInteraction(
          MATE_VIEW_TOGGLE_INTERACTION_EVENT,
          { value: `view:${mode}` },
        ),
        viewModeOverride: activeView,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: MATE_VIEW_TOGGLE_INTERACTION_EVENT,
        testId: 'visual-qa-mate-view-toggle-interaction',
      }),
      captureSelector: '[data-testid="mate-view-toggle"]',
      surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-center overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
  'mate.create': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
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
    const phase = resolveDeclaredVariant(context, 'phase', {
      'confirm-fallback': 'confirm-fallback',
      'confirm-runtime': 'confirm-runtime',
      'description-fallback': 'description-fallback',
      'description-runtime': 'description-runtime',
      'match-fallback': 'match-fallback',
      'match-runtime': 'match-runtime',
      'seat-fallback': 'seat-fallback',
      'seat-runtime': 'seat-runtime',
      'ticket-fallback': 'ticket-fallback',
      'ticket-runtime': 'ticket-runtime',
      'verification-fallback': 'verification-fallback',
      'verification-runtime': 'verification-runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const step = phase.startsWith('ticket')
      ? 1
      : phase.startsWith('match')
        ? 2
        : phase.startsWith('seat')
          ? 3
          : 4;
    const expectedTargets: Record<string, string[]> = {
      'description-runtime': ['back', 'prev', 'submit'],
      'match-runtime': ['back', 'prev', 'next'],
      'seat-runtime': ['back', 'prev', 'next'],
      'ticket-runtime': ['back', 'next'],
    };
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : expectedTargets[phase]?.includes(context.interactionTargetId ?? '') === true;
    const isPressureRepresentative = phase === 'description-runtime'
      && interaction === 'default';
    const validDataState = data === 'single'
      || ((data === 'long-korean' || data === 'unbroken-token') && isPressureRepresentative);
    if (
      !validDataState
      || !targetIsValid
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCreate state: ${data}:${interaction}:${phase}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const noop = () => {};
    const description = data === 'long-korean'
      ? '모바일 화면에서 파티 소개 문장이 자연스럽게 여러 줄로 흐르며 버튼이나 글자 수 안내를 가리지 않는지 확인하기 위한 매우 긴 한국어 설명입니다. 함께 즐겁고 안전하게 응원할 메이트를 찾고 있습니다.'
      : data === 'unbroken-token'
        ? `DESCRIPTION${'UNBROKEN'.repeat(18)}`
        : '즐겁고 안전하게 함께 응원할 직관 메이트를 찾습니다.';
    const blockedStepMessage = data === 'long-korean'
      ? '모바일 화면에서 매우 긴 단계 안내 문장이 카드 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
      : data === 'unbroken-token'
        ? `BLOCKED${'UNBROKEN'.repeat(20)}`
        : '';
    const formData = {
      gameDate: '2026-09-05',
      gameTime: '18:30',
      homeTeam: 'doosan',
      awayTeam: 'lg',
      stadium: '잠실야구장',
      section: '1루 내야',
      cheeringSide: 'HOME',
      seatCategory: '일반/시야',
      seatDetail: '305블록 12열 15번',
      maxParticipants: 2,
      ticketPrice: 28000,
      reservationDepositAmount: 10000,
      description,
      ticketFile: new File(['visual-qa'], 'visual-qa-ticket.jpg', { type: 'image/jpeg' }),
      reservationNumber: 'VISUAL-QA-2026',
    };
    const isConfirming = phase === 'confirm-fallback' || phase === 'confirm-runtime';
    const showVerificationDialog = phase === 'verification-fallback'
      || phase === 'verification-runtime';

    return {
      props: {
        visualQaStateOverride: {
          phase,
          controller: {
            createStep: step,
            canGoNext: true,
            canGoPrev: step > 1,
            isScanning: false,
            isSubmitting: false,
            isSubmitDisabled: false,
            isLoadingMatches: false,
            isConfirming,
            availableMatches: [{
              id: 'visual-qa-internal-fixture',
              gameTime: '18:30',
              homeTeam: 'doosan',
              awayTeam: 'lg',
              stadium: '잠실야구장',
            }],
            errorType: null,
            formData,
            formErrors: { description: '', ticketFile: '' },
            updateFormData: noop,
            goNext: noop,
            goPrev: noop,
            confirmSubmit: noop,
            cancelSubmit: noop,
            retry: noop,
            availableCategoryKeys: [
              'CHEERING',
              'TABLE',
              'PREMIUM',
              'EXCITING',
              'COMFORT',
              'SPECIAL',
              'OUTFIELD',
            ],
            blockedStepMessage,
            fileErrorMessage: '',
            handleBack: noop,
            handleDescriptionBlur: noop,
            handleDescriptionChange: noop,
            handleFileUpload: noop,
            handleSubmit: noop,
            knownStadiumNames: ['잠실야구장'],
            matchLoadErrorMessage: '',
            progressValue: (step / 4) * 100,
            selectMatch: noop,
            setShowVerificationDialog: noop,
            showVerificationDialog,
          },
        },
      },
      captureSelector: '[data-testid="mate-create"]',
      initialPathname: '/mate/create',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.create-confirm-dialog': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const submission = resolveDeclaredVariant(context, 'submission', {
      idle: 'idle',
      pending: 'pending',
    });
    const deposit = resolveDeclaredVariant(context, 'deposit', {
      none: 'none',
      present: 'present',
    });
    const seat = resolveDeclaredVariant(context, 'seat', {
      detailed: 'detailed',
      'legacy-section': 'legacy-section',
    });
    const time = resolveDeclaredVariant(context, 'time', {
      fallback: 'fallback',
      provided: 'provided',
    });
    const cheeringSide = resolveDeclaredVariant<'AWAY' | 'HOME' | 'NEUTRAL'>(
      context,
      'cheering',
      {
        away: 'AWAY',
        home: 'HOME',
        neutral: 'NEUTRAL',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : submission === 'idle'
        && (context.interactionTargetId === 'cancel' || context.interactionTargetId === 'confirm');
    const isPressureRepresentative = interaction === 'default'
      && submission === 'idle'
      && deposit === 'present'
      && seat === 'detailed'
      && time === 'provided'
      && cheeringSide === 'HOME';
    const validDataState = data === 'single'
      || (data !== 'single' && isPressureRepresentative);
    if (
      !validDataState
      || !targetIsValid
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCreateConfirmDialog state: ${data}:${interaction}:${submission}:${deposit}:${seat}:${time}:${cheeringSide}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isMaximum = data === 'maximum-supported';
    const stadium = data === 'long-korean'
      ? '서울 지역에서 대중교통으로 이동할 수 있는 매우 긴 이름의 야구 경기장 안내 구역'
      : data === 'unbroken-token'
        ? `STADIUM${'UNBROKEN'.repeat(20)}`
        : isMaximum
          ? '최대길이경기장'.repeat(24)
          : '잠실야구장';
    const seatDetail = data === 'long-korean'
      ? '중앙 테이블석 상단 출입구에서 오른쪽으로 이동한 열두 번째 좌석'
      : data === 'unbroken-token'
        ? `SEAT${'UNBROKEN'.repeat(20)}`
        : isMaximum
          ? '최대길이좌석정보'.repeat(24)
          : '305블록 12열 15번';
    const description = data === 'long-korean'
      ? '모바일 확인 창에서 파티 소개 문장이 자연스럽게 여러 줄로 표시되고 아래 버튼을 가리지 않는지 확인하기 위한 긴 한국어 소개글입니다.'
      : data === 'unbroken-token'
        ? `DESCRIPTION${'UNBROKEN'.repeat(18)}`
        : isMaximum
          ? '가'.repeat(200)
          : '즐겁고 안전하게 함께 응원할 직관 메이트를 찾습니다.';

    return {
      props: {
        formData: {
          gameDate: '2026-09-05',
          gameTime: time === 'provided' ? '18:30' : '',
          homeTeam: 'doosan',
          awayTeam: 'lg',
          stadium,
          section: '1루 내야 101구역',
          cheeringSide,
          seatCategory: '일반/시야',
          seatDetail: seat === 'detailed' ? seatDetail : '',
          maxParticipants: isMaximum ? 4 : 2,
          ticketPrice: isMaximum ? Number.MAX_SAFE_INTEGER : 28000,
          reservationDepositAmount: deposit === 'present'
            ? (isMaximum ? Number.MAX_SAFE_INTEGER : 10000)
            : 0,
          description,
          ticketFile: null,
          reservationNumber: 'VISUAL-QA-2026',
        },
        isSubmitting: submission === 'pending',
        onCancel: () => {},
        onConfirm: () => {},
      },
      captureSelector: '[data-testid="mate-create-confirm-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.create-description-step': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const validation = resolveDeclaredVariant(context, 'validation', {
      error: 'error',
      none: 'none',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isTagTarget = /^tag-[0-5]$/.test(context.interactionTargetId ?? '');
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : interaction === 'focus-visible'
        ? context.interactionTargetId === 'description' || isTagTarget
        : isTagTarget;
    const isPressureRepresentative = interaction === 'default' && validation === 'none';
    const validDataState = data === 'single'
      || (data !== 'single' && isPressureRepresentative);
    if (
      !validDataState
      || !targetIsValid
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCreateDescriptionStep state: ${data}:${interaction}:${validation}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const styleTags = [
      '#열정응원🔥',
      '#공격때_기립🧍',
      '#조용한관람🤫',
      '#먹방진심🍗',
      '#유니폼필수👕',
      '#직관승요🧚',
    ];
    const descriptions: Record<string, string> = {
      empty: '',
      'long-korean': '모바일 화면에서 소개글과 글자 수 안내가 자연스럽게 줄바꿈되는지 확인하기 위한 긴 한국어 문장입니다. 함께 안전하고 즐겁게 응원할 직관 메이트를 찾으며 경기 시작 전 약속 장소와 관람 성향을 충분히 이야기합니다.'.repeat(3).slice(0, 170),
      'maximum-supported': `${styleTags.join(' ')} ${'가'.repeat(200)}`.slice(0, 200),
      single: `함께 즐겁고 안전하게 응원할 직관 메이트를 찾습니다. ${styleTags[0]}`,
      'unbroken-token': `DESCRIPTION${'UNBROKEN'.repeat(30)}`.slice(0, 200),
    };

    return {
      props: {
        formData: {
          gameDate: '2026-09-05',
          gameTime: '18:30',
          homeTeam: 'doosan',
          awayTeam: 'lg',
          stadium: '잠실야구장',
          section: '1루 내야 101구역',
          cheeringSide: 'HOME',
          seatCategory: '일반/시야',
          seatDetail: '305블록 12열 15번',
          maxParticipants: 2,
          ticketPrice: 28000,
          reservationDepositAmount: 10000,
          description: descriptions[data],
          ticketFile: null,
          reservationNumber: 'VISUAL-QA-2026',
        },
        formErrors: {
          description: validation === 'error'
            ? '소개글에 사용할 수 없는 표현이 포함되어 있습니다.'
            : '',
          ticketFile: '',
        },
        onDescriptionBlur: () => {},
        onDescriptionChange: () => {},
      },
      captureSelector: '[data-testid="mate-create-description-step"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.ticket-autofill-summary': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      partial: 'partial',
      single: 'single',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetIsValid = interaction === 'default'
      ? context.interactionTargetId === undefined
      : context.interactionTargetId === 'dismiss';
    if (
      !targetIsValid
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateTicketAutoFillSummary state: ${data}:${interaction}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isPartial = data === 'partial';

    return {
      props: {
        summary: {
          filledFields: isPartial ? ['gameDate', 'stadium'] : ['gameDate', 'stadium', 'cheeringSide', 'ticketPrice'],
          filledLabels: isPartial ? ['경기일', '구장'] : ['경기일', '구장', '응원 방향', '티켓 가격'],
          missingFields: isPartial ? ['cheeringSide', 'ticketPrice'] : [],
          missingLabels: isPartial ? ['응원 방향', '티켓 가격'] : [],
          confidence: isPartial ? null : 0.93,
          gameMatched: !isPartial,
        },
        onDismiss: () => {},
      },
      captureSelector: '[data-testid="mate-ticket-autofill-summary"]',
      surfaceClassName: 'block min-h-dvh w-80 max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-match-step': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      'date-only': 'date-only',
      error: 'error',
      loading: 'loading',
      'manual-complete': 'manual-complete',
      'manual-empty': 'manual-empty',
      'results-selected': 'results-selected',
      'results-unselected': 'results-unselected',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isError = phase === 'error';
    const isManual = isError || phase === 'manual-empty' || phase === 'manual-complete';
    const isResults = phase === 'results-selected' || phase === 'results-unselected';
    const target = context.interactionTargetId;
    const targetIsValid = interaction === 'default'
      ? target === undefined
      : interaction === 'focus-visible'
        ? target === 'date'
          || (isError && target === 'retry')
          || (isManual && new Set([
            'manual-time',
            'manual-stadium',
            'manual-away',
            'manual-home',
          ]).has(target ?? ''))
          || (isResults && (target === 'match-first' || target === 'match-last'))
        : (isError && target === 'retry')
          || (isResults && (target === 'match-first' || target === 'match-last'));
    const validSystemState = system === 'online' || isError;
    const isPressureRepresentative = interaction === 'default'
      && (
        (data === 'long-korean' && phase === 'error' && system === 'timeout')
        || (data === 'unbroken-token' && phase === 'results-unselected' && system === 'online')
        || (data === 'maximum-supported' && phase === 'results-selected' && system === 'online')
      );
    const validDataState = data === 'single' || isPressureRepresentative;
    if (
      !targetIsValid
      || !validSystemState
      || !validDataState
      || context.states.permissions !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateCreateMatchStep state: ${data}:${interaction}:${system}:${phase}:${target ?? '<none>'}`,
      );
    }

    const unbrokenStadium = `STADIUM${'UNBROKEN'.repeat(24)}`;
    const ordinaryMatches = [
      {
        id: 'visual-qa-match-1',
        gameTime: '18:30',
        awayTeam: 'lg',
        homeTeam: 'doosan',
        stadium: data === 'unbroken-token' ? unbrokenStadium : '잠실야구장',
      },
      {
        id: 'visual-qa-match-2',
        gameTime: '18:30',
        awayTeam: 'kt',
        homeTeam: 'hanwha',
        stadium: data === 'unbroken-token'
          ? `${unbrokenStadium}SECOND`
          : '대전 한화생명볼파크',
      },
    ];
    const maximumMatches = Array.from({ length: 12 }, (_, index) => ({
      id: `visual-qa-match-${index + 1}`,
      gameTime: index % 2 === 0 ? '18:30' : '19:00',
      awayTeam: index % 2 === 0 ? 'lg' : 'kt',
      homeTeam: index % 2 === 0 ? 'doosan' : 'hanwha',
      stadium: `최대 경기 목록 ${index + 1}번 구장`,
    }));
    const availableMatches = isResults
      ? (data === 'maximum-supported' ? maximumMatches : ordinaryMatches)
      : [];
    const selectedMatch = availableMatches[0];
    const hasSelectedResult = phase === 'results-selected' && selectedMatch != null;
    const isManualComplete = phase === 'manual-complete';
    const matchLoadErrorMessage = isError
      ? system === 'offline'
        ? '네트워크에 연결할 수 없습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.'
        : system === 'timeout'
          ? data === 'long-korean'
            ? '경기 목록 조회가 제한 시간 안에 완료되지 않았습니다. 모바일 화면에서 이 긴 안내 문구가 다시 시도 버튼과 수동 입력 영역을 밀어내거나 가리지 않는지 확인해주세요.'
            : '경기 목록 조회가 제한 시간 안에 완료되지 않았습니다.'
          : '경기 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.'
      : '';

    return {
      props: {
        formData: {
          gameDate: phase === 'date-only' ? '' : '2026-09-05',
          gameTime: hasSelectedResult
            ? selectedMatch.gameTime
            : isManualComplete
              ? '18:30'
              : '',
          homeTeam: hasSelectedResult
            ? selectedMatch.homeTeam
            : isManualComplete
              ? 'doosan'
              : '',
          awayTeam: hasSelectedResult
            ? selectedMatch.awayTeam
            : isManualComplete
              ? 'lg'
              : '',
          stadium: hasSelectedResult
            ? selectedMatch.stadium
            : isManualComplete
              ? '잠실야구장'
              : '',
          section: '',
          cheeringSide: '',
          seatCategory: '',
          seatDetail: '',
          maxParticipants: 2,
          ticketPrice: 0,
          reservationDepositAmount: 0,
          description: '',
          ticketFile: null,
          reservationNumber: '',
        },
        matchLoadErrorMessage,
        isLoadingMatches: phase === 'loading',
        availableMatches,
        retry: () => {},
        selectMatch: () => {},
        updateFormData: () => {},
        knownStadiumNames: [
          '잠실야구장',
          '고척스카이돔',
          '대전 한화생명볼파크',
        ],
      },
      captureSelector: '[data-testid="mate-create-match-step"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant<'fallback' | 'runtime'>(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const runtimeState = phase === 'runtime'
      ? mateStateAdapters['mate.create']({
        componentId: 'src/components/mate/MateCreate.tsx#MateCreate',
        states: {
          data: 'single',
          interactions: 'default',
        },
        variants: {
          phase: 'ticket-runtime',
          theme,
        },
      })
      : undefined;

    return {
      props: {
        visualQaPhase: phase,
        ...(runtimeState ? {
          visualQaRuntimeStateOverride: runtimeState.props.visualQaStateOverride,
        } : {}),
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mate-create-page-fallback"]'
        : '[data-testid="mate-create"]',
      initialPathname: '/mate/create',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.manage-page': (context) => {
    if (context.componentId !== MATE_MANAGE_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('mate.manage-page only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const surfaceClassName = 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none';

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="mate-manage-route-loading"]',
        initialPathname: '/mate/visual-qa-missing-id/manage',
        surfaceClassName,
        theme,
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'mate-manage-page-runtime-probe',
          },
          'MateManageRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="mate-manage-page-runtime-probe"]',
      initialPathname: '/mate/visual-qa-missing-id/manage',
      surfaceClassName,
      theme,
    };
  },
  'mate.detail-page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant<'fallback' | 'runtime'>(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    return {
      props: { visualQaPhase: phase },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mate-detail-page-fallback"]'
        : '[data-testid="mate-detail-runtime"][data-phase="error"]',
      initialPathname: '/mate/visual-qa-missing-id',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.detail-action-dialog': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
      selected: 'selected',
      submitting: 'submitting',
    });
    const dialog = resolveDeclaredVariant<'cancel' | 'sale'>(context, 'dialog', {
      cancel: 'cancel',
      sale: 'sale',
    });
    const pending = resolveDeclaredVariant(context, 'pending', {
      idle: false,
      pending: true,
    });
    const selection = resolveDeclaredVariant<'first' | 'last'>(context, 'selection', {
      first: 'first',
      last: 'last',
    });
    const validation = resolveDeclaredVariant<'error' | 'none'>(context, 'validation', {
      error: 'error',
      none: 'none',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validPresentation = dialog === 'cancel'
      ? validation === 'none'
      : selection === 'first'
        && !((data === 'long-korean' || data === 'unbroken-token') && validation !== 'error')
        && !(data === 'maximum-supported' && validation !== 'none');
    const cancelTargets = new Set([
      'cancel-close',
      'cancel-reason-first',
      'cancel-reason-last',
      'cancel-memo',
      'cancel-back',
      'cancel-confirm',
    ]);
    const saleTargets = new Set(['sale-close', 'sale-price', 'sale-cancel', 'sale-confirm']);
    const targetId = context.interactionTargetId;
    const isCanonicalInteractionState = data === 'single'
      && !pending
      && validation === 'none'
      && selection === 'first';
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : (interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
        ? isCanonicalInteractionState
          && (dialog === 'cancel' ? cancelTargets.has(targetId ?? '') : saleTargets.has(targetId ?? ''))
        : interaction === 'input'
          ? isCanonicalInteractionState
            && targetId === (dialog === 'cancel' ? 'cancel-memo' : 'sale-price')
          : interaction === 'submitting'
            ? isCanonicalInteractionState
              && targetId === (dialog === 'cancel' ? 'cancel-confirm' : 'sale-confirm')
            : interaction === 'selected'
              ? dialog === 'cancel'
                && data === 'single'
                && !pending
                && validation === 'none'
                && (
                  (selection === 'first' && targetId === 'cancel-reason-last')
                  || (selection === 'last' && targetId === 'cancel-reason-first')
                )
              : false;
    if (
      !validPresentation
      || !validInteraction
      || context.states.permissions !== undefined
      || context.states.system !== undefined
    ) {
      throw new Error(
        `지원하지 않는 MateDetailActionDialogs state: ${data}:${interaction}:${dialog}:${pending ? 'pending' : 'idle'}:${selection}:${validation}:${targetId ?? '<none>'}`,
      );
    }

    const productionOptions = [
      {
        value: 'BUYER_CHANGED_MIND',
        label: '단순변심(구매자)',
        description: '직거래 신청 취소(플랫폼 결제/환불 없음)',
      },
      {
        value: 'SELLER_CHANGED_MIND',
        label: '단순변심(판매자)',
        description: '직거래 신청 취소(플랫폼 결제/환불 없음)',
      },
      {
        value: 'OTHER',
        label: '기타 사유',
        description: '사유 확인 후 신청 취소(플랫폼 결제/환불 없음)',
      },
    ];
    const cancelReasonOptions = data === 'long-korean'
      ? productionOptions.map((option, index) => ({
        ...option,
        label: `${index + 1}번째 취소 사유를 모바일 화면에서도 이해할 수 있도록 설명하는 긴 한국어 선택 항목`,
        description: '직거래 취소 정책과 처리 범위를 여러 줄로 확인해도 아래 선택지나 입력 영역을 가리지 않아야 합니다.',
      }))
      : data === 'unbroken-token'
        ? productionOptions.map((option, index) => ({
          ...option,
          label: `CANCELREASON-${index}-${'X'.repeat(96)}`,
          description: `CANCELDESCRIPTION-${index}-${'Y'.repeat(128)}`,
        }))
        : productionOptions;
    const cancelMemo = data === 'long-korean'
      ? '모바일 다이얼로그의 본문과 하단 작업 버튼 사이에서 긴 추가 메모가 자연스럽게 줄바꿈되고 스크롤되는지 확인합니다.'.repeat(3)
      : data === 'unbroken-token'
        ? `CANCELMEMO-${'Z'.repeat(240)}`
        : data === 'maximum-supported'
          ? '가'.repeat(500)
          : '';
    const salePrice = data === 'maximum-supported' ? `${Number.MAX_SAFE_INTEGER}` : '';
    const salePriceError = validation === 'error'
      ? data === 'long-korean'
        ? '판매 가격은 100원 이상의 양의 정수여야 하며 입력값을 다시 확인한 뒤 판매 전환을 진행해주세요.'.repeat(2)
        : data === 'unbroken-token'
          ? `SALEPRICEERROR-${'X'.repeat(180)}`
          : '양의 정수를 입력해주세요.'
      : '';

    return {
      props: {
        showCancelDialog: dialog === 'cancel',
        showSaleDialog: dialog === 'sale',
        isCancelling: dialog === 'cancel' && pending,
        isConvertingToSale: dialog === 'sale' && pending,
        cancelReasonOptions,
        selectedCancelReason: selection === 'last' ? 'OTHER' : 'BUYER_CHANGED_MIND',
        cancelMemo,
        salePrice,
        salePriceError,
        onCloseCancelDialog: () => {},
        onExecuteCancelApplication: () => {},
        onSelectCancelReason: () => {},
        onChangeCancelMemo: () => {},
        onCloseSaleDialog: () => {},
        onConfirmSale: () => {},
        onChangeSalePrice: () => {},
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: dialog === 'cancel'
        ? '[data-testid="mate-detail-cancel-dialog"]'
        : '[data-testid="mate-detail-sale-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.detail-action-section': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      disabled: 'disabled',
      'mate-applicant-pending': 'mate-applicant-pending',
      'mate-applicant-rejected': 'mate-applicant-rejected',
      'mate-host': 'mate-host',
      'mate-member-approved': 'mate-member-approved',
      'non-owner': 'non-owner',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      open: 'open',
      pressed: 'pressed',
    });
    const actions = resolveDeclaredVariant<'maximum' | 'minimal'>(context, 'actions', {
      maximum: 'maximum',
      minimal: 'minimal',
    });
    const pending = resolveDeclaredVariant<'action' | 'idle' | 'share'>(context, 'pending', {
      action: 'action',
      idle: 'idle',
      share: 'share',
    });
    const surface = resolveDeclaredVariant<'desktop-rail' | 'mobile-bar' | 'mobile-sheet'>(
      context,
      'surface',
      {
        'desktop-rail': 'desktop-rail',
        'mobile-bar': 'mobile-bar',
        'mobile-sheet': 'mobile-sheet',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isHost = permission === 'mate-host';
    const isApproved = permission === 'mate-member-approved';
    const isAwaitingApproval = permission === 'mate-applicant-pending';
    const supportsMaximumActions = isHost || isApproved;
    const actionPendingIsVisible = (
      (isHost && actions === 'maximum')
      || (isApproved && actions === 'maximum')
      || isAwaitingApproval
    ) && (surface !== 'mobile-bar' || isAwaitingApproval);
    const sharePendingIsVisible = isHost && surface !== 'mobile-bar';
    const validPresentation = (actions === 'minimal' || supportsMaximumActions)
      && (pending !== 'action' || actionPendingIsVisible)
      && (pending !== 'share' || sharePendingIsVisible)
      && (permission !== 'disabled' || surface === 'desktop-rail');
    const surfaceTargets: Record<typeof surface, Set<string>> = {
      'mobile-bar': new Set(['mobile-primary', 'mobile-summary']),
      'mobile-sheet': new Set([
        'sheet-action-chat',
        'sheet-action-checkin',
        'sheet-action-manage',
        'sheet-action-sale',
        'sheet-close',
        'sheet-share-cheer',
      ]),
      'desktop-rail': new Set([
        'desktop-action-chat',
        'desktop-action-checkin',
        'desktop-action-manage',
        'desktop-action-sale',
        'desktop-browse',
        'desktop-qr',
        'desktop-share-cheer',
        'desktop-share-friend',
      ]),
    };
    const targetId = context.interactionTargetId;
    const canonicalInteractionState = data === 'single'
      && isHost
      && actions === 'maximum'
      && pending === 'idle';
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : (interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
        ? canonicalInteractionState && surfaceTargets[surface].has(targetId ?? '')
        : interaction === 'open'
          ? canonicalInteractionState
            && surface === 'mobile-bar'
            && (targetId === 'mobile-summary' || targetId === 'mobile-primary')
          : interaction === 'keyboard-navigation'
            ? canonicalInteractionState
              && surface === 'mobile-sheet'
              && targetId === 'sheet-close'
            : false;
    if (!validPresentation || !validInteraction || context.states.system !== undefined) {
      throw new Error(
        `지원하지 않는 MateDetailActionSection state: ${data}:${permission}:${interaction}:${actions}:${pending}:${surface}:${targetId ?? '<none>'}`,
      );
    }

    const noop = () => {};
    const status = permission === 'mate-member-approved'
      ? 'MATCHED'
      : permission === 'disabled'
        ? 'SELLING'
        : 'PENDING';
    const copy = data === 'long-korean'
      ? {
        eyebrow: '모바일 상세 액션 안내',
        title: '핵심 정보와 참여 조건을 모바일 화면에서도 충분히 이해한 뒤 안전하게 다음 행동을 선택할 수 있습니다.',
        detail: '승인 이후 채팅에서 만날 시간과 장소, 티켓 전달 방식, 체크인 순서를 차근차근 조율합니다.',
        section: '잠실야구장 1루 측 내야 지정석 중 시야와 이동 동선을 함께 확인해야 하는 매우 긴 구역 이름',
        seatDetail: '출입구에서 여러 계단을 지난 뒤 도착하는 101블록 12열 통로 쪽 좌석 상세 안내',
      }
      : data === 'unbroken-token'
        ? {
          eyebrow: `ACTIONEYEBROW-${'X'.repeat(96)}`,
          title: `ACTIONTITLE-${'Y'.repeat(160)}`,
          detail: `ACTIONDETAIL-${'Z'.repeat(220)}`,
          section: `SECTION-${'S'.repeat(140)}`,
          seatDetail: `SEATDETAIL-${'D'.repeat(180)}`,
        }
        : {
          eyebrow: isHost ? '호스트 모드' : '메이트 안내',
          title: isHost ? '신청을 검토하고 파티를 관리하세요.' : '핵심 정보 확인 후 바로 참여할 수 있습니다.',
          detail: '승인 후 채팅에서 거래 시간과 장소를 조율합니다.',
          section: '1루 네이비석',
          seatDetail: '101블록 12열 통로 쪽',
        };
    const maxParticipants = data === 'single' ? 2 : 4;
    const currentParticipants = data === 'single'
      ? 1
      : data === 'unbroken-token'
        ? 3
        : data === 'maximum-supported'
          ? 0
          : 2;
    const maximumAmount = Number.MAX_SAFE_INTEGER;
    const party = {
      id: 9042,
      hostId: 77,
      hostHandle: '@visual-qa-host',
      hostName: data === 'unbroken-token' ? `HOST-${'H'.repeat(80)}` : '비가 호스트',
      hostBadge: 'TRUSTED',
      hostAverageRating: 4.9,
      hostReviewCount: 128,
      teamId: 'lg',
      cheeringSide: 'HOME',
      gameDate: '2026-09-12',
      gameTime: '18:30:00',
      stadium: '잠실야구장',
      homeTeam: 'LG 트윈스',
      awayTeam: '두산 베어스',
      section: copy.section,
      seatDetail: copy.seatDetail,
      maxParticipants,
      currentParticipants,
      description: 'Visual QA 정적 fixture',
      ticketVerified: true,
      status,
      price: data === 'maximum-supported' ? maximumAmount : 78000,
      ticketPrice: data === 'maximum-supported' ? maximumAmount : 18000,
      reservationDepositAmount: data === 'maximum-supported'
        ? maximumAmount
        : data === 'single'
          ? 5000
          : 0,
      favorited: false,
      createdAt: '2026-08-28T00:00:00Z',
    };
    const actionLabel = (key: string, fallback: string) => data === 'long-korean'
      ? `${fallback} — 모바일에서도 행동의 결과를 충분히 이해할 수 있는 긴 한국어 버튼 문구`
      : data === 'unbroken-token'
        ? `${key.toUpperCase()}-${'A'.repeat(150)}`
        : fallback;
    let actionButtons: Array<{
      className?: string;
      disabled?: boolean;
      key: string;
      label: string;
      onClick: () => void;
      variant?: 'default' | 'ghost' | 'outline';
    }>;
    if (isHost) {
      actionButtons = [{
        key: 'manage',
        label: actionLabel('manage', '신청 관리 (2)'),
        onClick: noop,
        className: 'w-full h-14 text-lg font-bold text-white bg-primary',
      }];
      if (actions === 'maximum') {
        actionButtons.push(
          { key: 'chat', label: actionLabel('chat', '채팅방 입장'), onClick: noop, variant: 'outline', className: 'w-full h-12 border-primary text-primary' },
          { key: 'checkin', label: actionLabel('checkin', '체크인 페이지'), onClick: noop, variant: 'outline', className: 'w-full h-12 border-[#5b21b6] text-violet-800' },
          { key: 'sale', label: actionLabel('sale', '판매 전환'), onClick: noop, variant: 'outline', className: 'w-full h-12 border-orange-600 text-orange-700' },
        );
      }
    } else if (isApproved) {
      actionButtons = [{
        key: 'chat',
        label: actionLabel('chat', '채팅방 입장'),
        onClick: noop,
        className: 'w-full h-14 text-lg font-bold text-white bg-primary',
      }];
      if (actions === 'maximum') {
        actionButtons.push(
          { key: 'checkin', label: actionLabel('checkin', '체크인 페이지'), onClick: noop, variant: 'outline', className: 'w-full h-12 border-[#5b21b6] text-violet-800' },
          { key: 'cancel', label: actionLabel('cancel', '참여 취소'), onClick: noop, variant: 'outline', className: 'w-full h-10 border-red-200 text-red-500' },
        );
      }
    } else if (isAwaitingApproval) {
      actionButtons = [{ key: 'cancel', label: actionLabel('cancel', '신청 취소'), onClick: noop, variant: 'ghost', className: 'w-full text-red-500' }];
    } else if (permission === 'mate-applicant-rejected') {
      actionButtons = [{ key: 'back', label: actionLabel('back', '다른 파티 보기'), onClick: noop, variant: 'outline', className: 'w-full h-12 border-primary text-primary' }];
    } else if (permission === 'non-owner') {
      actionButtons = [{ key: 'apply', label: actionLabel('apply', '참여하기'), onClick: noop, className: 'w-full h-14 text-xl font-bold text-white bg-primary' }];
    } else {
      actionButtons = [];
    }
    if (pending === 'action') {
      const pendingKey = isHost ? 'sale' : 'cancel';
      actionButtons = actionButtons.map((action) => action.key === pendingKey
        ? {
          ...action,
          disabled: true,
          label: isHost ? '전환 중...' : '취소 중...',
        }
        : action);
    }
    const primaryMobileAction = actionButtons.find((action) => !action.disabled)
      ?? actionButtons[0]
      ?? null;
    const isMobileSurface = surface !== 'desktop-rail';

    return {
      props: {
        party,
        actionContext: {
          eyebrow: copy.eyebrow,
          title: copy.title,
          detail: copy.detail,
        },
        actionButtons,
        isAwaitingApproval,
        primaryMobileAction,
        canAccessCheckIn: actions === 'maximum' && (isHost || isApproved),
        isHost,
        onOpenQrPanel: noop,
        onShare: noop,
        onShareToCheer: noop,
        isShareToCheerPending: pending === 'share',
        onBrowsePartyList: noop,
        visualQaStateOverride: {
          layout: isMobileSurface ? 'mobile' : 'desktop',
          sheetOpen: surface === 'mobile-sheet',
        },
      },
      captureSelector: interaction === 'open'
        ? '[data-testid="mate-detail-action-sheet"]'
        : interaction === 'keyboard-navigation'
          ? '[data-testid="mate-mobile-action-bar"]'
          : surface === 'mobile-bar'
            ? '[data-testid="mate-mobile-action-bar"]'
            : surface === 'mobile-sheet'
              ? '[data-testid="mate-detail-action-sheet"]'
              : '[data-testid="mate-desktop-action-rail"]',
      surfaceClassName: isMobileSurface
        ? 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none'
        : 'block min-h-[844px] w-[360px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-hero-block': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: 'single',
      'invalid-date': 'invalid-date',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'unknown-team': 'unknown-team',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const compact = resolveDeclaredVariant(context, 'layout', {
      compact: true,
      full: false,
    });
    const favorited = resolveDeclaredVariant(context, 'favorite', {
      off: false,
      on: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single'
        && compact === false
        && favorited === false
        && targetId === 'favorite';
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateDetailHeroBlock state: ${data}:${interaction}:${context.variants.layout}:${context.variants.favorite}:${targetId ?? '<none>'}`,
      );
    }

    const homeTeam = data === 'unbroken-token'
      ? `TEAM-${'T'.repeat(220)}`
      : data === 'unknown-team'
        ? 'UNKNOWN_HOME'
        : 'LG';
    const awayTeam = data === 'unbroken-token'
      ? `AWAY-${'A'.repeat(220)}`
      : data === 'unknown-team'
        ? 'UNKNOWN_AWAY'
        : 'DOOSAN';
    const stadium = data === 'unbroken-token'
      ? `STADIUM-${'S'.repeat(240)}`
      : data === 'long-korean'
        ? '가장 좁은 모바일 화면에서도 찜 버튼 아래로 숨어버리지 않고 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 경기장 이름'
        : 'QA 테스트 구장';

    return {
      props: {
        party: {
          id: 2026082805,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: 12,
          teamId: homeTeam,
          cheeringSide: 'HOME',
          gameDate: data === 'invalid-date' ? 'not-a-date' : '2026-09-01',
          gameTime: '18:30',
          stadium,
          homeTeam,
          awayTeam,
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: 4,
          currentParticipants: 2,
          description: '모바일 히어로 블록 검증용 파티입니다.',
          ticketVerified: true,
          status: 'PENDING',
          createdAt: '2026-08-28T09:00:00+09:00',
        },
        compact,
        favorited,
        onToggleFavorite: () => undefined,
      },
      captureSelector: '[data-testid="mate-detail-hero-block"]',
      surfaceClassName: MATE_NARROW_SURFACE_CLASS_NAME,
      theme,
    };
  },
  'mate.detail-info-sections': (context) => resolveMateDetailInfoSectionsAdapter(context),
  'mate.detail-settlement-timeline': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      pending: 'pending',
      fail: 'refund-failed',
      error: 'settlement-failed',
      completed: 'completed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    return {
      props: {
        application: {
          isApproved: data === 'settlement-failed' || data === 'completed',
          isRejected: false,
          paymentStatus: data === 'refund-failed' ? 'REFUND_FAILED' : 'PAID',
          settlementStatus: data === 'completed'
            ? 'COMPLETED'
            : data === 'settlement-failed' ? 'FAILED' : 'PENDING',
        },
        partyStatus: data === 'completed'
          ? 'COMPLETED'
          : data === 'settlement-failed' ? 'CHECKED_IN' : 'PENDING',
      },
      captureSelector: '[data-testid="mate-detail-settlement-timeline"]',
      surfaceClassName: MATE_NARROW_SURFACE_CLASS_NAME,
      theme,
    };
  },
  'mate.detail-host-block': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      unverified: 'unverified',
      'broken-image': 'broken-image',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single' && new Set(['chat', 'profile']).has(targetId ?? '');
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateDetailHostBlock state: ${data}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const isSparse = data === 'empty';
    const isMaximum = data === 'maximum-supported';
    const hostName = data === 'unbroken-token'
      ? `HOST-${'Z'.repeat(260)}`
      : data === 'long-korean'
        ? '가장 좁은 모바일 화면에서도 프로필과 평점 및 배지를 밀어내지 않고 여러 줄로 표시되어야 하는 매우 긴 한국어 호스트 이름'
        : isSparse
          ? '신규 호스트'
          : '김호스트';
    const hostProfileImageUrl = data === 'broken-image'
      ? '/__visual-qa__/missing-mate-host-avatar.png'
      : isSparse
        ? undefined
        : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" rx="32" fill="%2316a34a"/%3E%3C/svg%3E';
    const metricValue = isMaximum ? Number.MAX_SAFE_INTEGER : 38;

    return {
      props: {
        party: {
          id: 2026082802,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName,
          hostProfileImageUrl,
          hostBadge: 'VERIFIED',
          hostAverageRating: isSparse ? null : 4.8,
          hostReviewCount: isSparse ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: 4,
          currentParticipants: 2,
          description: '모바일 호스트 블록 검증용 파티입니다.',
          ticketVerified: data !== 'unverified' && !isSparse,
          status: 'PENDING',
          hostTrustMetrics: isSparse
            ? null
            : {
              averageResponseMinutes: isMaximum ? Number.MAX_SAFE_INTEGER : 25,
              completedMateCount: metricValue,
              recentNoShowCount: isMaximum ? Number.MAX_SAFE_INTEGER : 0,
            },
          createdAt: '2026-08-28T09:00:00+09:00',
        },
        onOpenChat: () => undefined,
        onOpenHostProfile: () => undefined,
      },
      captureSelector: '[data-testid="mate-detail-host-block"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-intro-block': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      unverified: 'unverified',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMaximum = data === 'maximum-supported';
    const description = data === 'empty'
      ? ''
      : data === 'long-korean'
        ? `${'가장 좁은 모바일 화면에서도 소개 본문과 준비 사항이 카드 밖으로 벗어나지 않고 자연스럽게 여러 줄로 이어져야 합니다. '.repeat(4)}#열정응원 #통로선호 #첫직관환영`
        : data === 'unbroken-token'
          ? `INTRO-${'I'.repeat(260)} #TAG-${'T'.repeat(220)}`
          : isMaximum
            ? '최대 지원 항목을 확인합니다. #열정응원 #통로선호 #첫직관환영'
            : '함께 즐겁게 응원할 메이트를 찾습니다. #열정응원';
    const summaryPolicyText = data === 'unbroken-token'
      ? `POLICY-${'P'.repeat(240)}`
      : data === 'long-korean'
        ? '승인 후 채팅에서 만남 위치와 이동 동선 및 경기 종료 뒤 귀가 계획까지 충분히 조율합니다.'.repeat(3)
        : '승인 후 채팅에서 장소 조율';

    return {
      props: {
        party: {
          id: 2026082803,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: isMaximum ? Number.MAX_SAFE_INTEGER : 4,
          currentParticipants: data === 'empty'
            ? 0
            : isMaximum
              ? Number.MAX_SAFE_INTEGER
              : 2,
          description,
          ticketVerified: data !== 'empty' && data !== 'unverified',
          status: 'PENDING',
          createdAt: '2026-08-28T09:00:00+09:00',
        },
        summaryPolicyText,
      },
      captureSelector: '[data-testid="mate-detail-intro-block"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-participation-block': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      zero: 'zero',
      single: 'single',
      full: 'full',
      'roster-provided': 'roster-provided',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
      'status-matched': 'status-matched',
      'status-failed': 'status-failed',
      'status-selling': 'status-selling',
      'status-sold': 'status-sold',
      'status-checked-in': 'status-checked-in',
      'status-completed': 'status-completed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const status = ({
      'status-matched': 'MATCHED',
      'status-failed': 'FAILED',
      'status-selling': 'SELLING',
      'status-sold': 'SOLD',
      'status-checked-in': 'CHECKED_IN',
      'status-completed': 'COMPLETED',
    } as const)[data as keyof {
      'status-matched': 'MATCHED';
      'status-failed': 'FAILED';
      'status-selling': 'SELLING';
      'status-sold': 'SOLD';
      'status-checked-in': 'CHECKED_IN';
      'status-completed': 'COMPLETED';
    }] ?? 'PENDING';
    const isZero = data === 'zero';
    const isFull = data === 'full';
    const isMaximum = data === 'maximum-supported';
    const hasRoster = new Set(['roster-provided', 'long-korean', 'unbroken-token']).has(data);
    const role = data === 'unbroken-token'
      ? `ROLE-${'R'.repeat(220)}`
      : data === 'long-korean'
        ? '가장 좁은 모바일 참여 타일에서도 주변 칸을 밀어내지 않고 한 줄 안에서 안전하게 생략되어야 하는 매우 긴 한국어 역할 이름'
        : '호스트';

    return {
      props: {
        party: {
          id: 2026082806,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: isZero ? 0 : isMaximum ? 5_000 : 4,
          currentParticipants: isZero ? 0 : isMaximum ? 4_999 : isFull ? 4 : hasRoster ? 2 : 1,
          description: '모바일 참여 현황 검증용 파티입니다.',
          ticketVerified: true,
          status,
          members: hasRoster
            ? [
                {
                  initial: 'H',
                  profileImageUrl: data === 'roster-provided' ? '/visual-qa-test-image.png' : null,
                  role,
                  host: true,
                },
                {
                  initial: 'M',
                  profileImageUrl: null,
                  role: data === 'roster-provided' ? '메이트' : role,
                  host: false,
                },
              ]
            : undefined,
          createdAt: '2026-08-28T09:00:00+09:00',
        },
      },
      captureSelector: '[data-testid="mate-detail-participation-block"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.detail-price-box': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      zero: 'zero',
      missing: 'missing',
      'ticket-only': 'ticket-only',
      'deposit-only': 'deposit-only',
      'deposit-ticket': 'deposit-ticket',
      selling: 'selling',
      'maximum-supported': 'maximum-supported',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMissing = data === 'missing';
    const isSelling = data === 'selling' || data === 'maximum-supported';
    const hasDeposit = new Set(['deposit-only', 'deposit-ticket', 'maximum-supported']).has(data);
    const hasTicket = new Set(['ticket-only', 'deposit-ticket', 'selling', 'maximum-supported']).has(data);
    const maximumAmount = Number.MAX_SAFE_INTEGER;

    return {
      props: {
        party: {
          id: 2026082807,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: 4,
          currentParticipants: 2,
          description: '모바일 가격 박스 검증용 파티입니다.',
          ticketVerified: true,
          status: isSelling ? 'SELLING' : 'PENDING',
          price: isSelling ? (data === 'maximum-supported' ? maximumAmount : 125_000) : undefined,
          ticketPrice: isMissing ? undefined : hasTicket && !isSelling ? 55_000 : 0,
          reservationDepositAmount: isMissing
            ? null
            : hasDeposit
              ? (data === 'maximum-supported' ? maximumAmount : 10_000)
              : 0,
          createdAt: '2026-08-28T09:00:00+09:00',
        },
      },
      captureSelector: '[data-testid="mate-detail-price-box"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.detail-qr-hint': (context) => {
    const permissions = requireStateValueFromMap(context, 'permissions', {
      locked: 'locked',
      'check-in-access': 'check-in-access',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : permissions === 'check-in-access' && targetId === 'open';
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateDetailQrHint state: ${permissions}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    return {
      props: {
        canAccessCheckIn: permissions === 'check-in-access',
        onOpenQrPanel: () => undefined,
      },
      captureSelector: '[data-testid="mate-open-qr-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.detail-qr-panel': (context) => resolveMateDetailQrPanelAdapter(context),
  'mate.detail-qr-runtime': (context) => resolveMateDetailQrRuntimeAdapter(context),
  'mate.detail-seat-panel': (context) => resolveMateDetailSeatPanelAdapter(context),
  'mate.detail-reference-card': (context) => {
    const children = requireStateValueFromMap(context, 'data', {
      empty: null,
      single: '메이트 상세 카드',
      'long-korean': '가장 좁은 모바일 화면에서도 카드 안쪽 여백과 테두리를 유지하며 자연스럽게 여러 줄로 표시되어야 하는 긴 한국어 콘텐츠입니다.'.repeat(4),
      'unbroken-token': `CARD-${'K'.repeat(300)}`,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { children },
      captureSelector: '[data-testid="mate-detail-reference-card"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-review-block': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'missing-host-handle': 'missing-host-handle',
      'no-comment': 'no-comment',
      'rating-below-minimum': 'rating-below-minimum',
      'rating-above-maximum': 'rating-above-maximum',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single' && targetId === 'open-reviews';
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateDetailReviewBlock state: ${data}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const isMaximum = data === 'maximum-supported';
    const makeSummary = (index: number) => ({
      label: data === 'unbroken-token'
        ? `LABEL-${'L'.repeat(220)}`
        : data === 'long-korean'
          ? '모바일에서도 숫자를 밀어내지 않고 자연스럽게 말줄임되어야 하는 매우 긴 후기 키워드'
          : isMaximum
            ? `최대 후기 키워드 ${index + 1}`
            : '친절한 안내',
      count: data === 'unbroken-token' || isMaximum ? Number.MAX_SAFE_INTEGER : 12,
    });
    const makeReview = (index: number) => ({
      reviewerHandle: data === 'no-comment'
        ? null
        : data === 'unbroken-token'
          ? `reviewer-${'R'.repeat(220)}`
          : data === 'long-korean'
            ? '모바일에서여러줄로표시되어야하는매우긴후기작성자'
            : `reviewer-${index + 1}`,
      rating: data === 'rating-below-minimum'
        ? 0
        : data === 'rating-above-maximum'
          ? 99
          : 5,
      comment: data === 'no-comment'
        ? null
        : data === 'unbroken-token'
          ? `COMMENT-${'C'.repeat(300)}`
          : data === 'long-korean'
            ? '가장 좁은 모바일 화면에서도 후기 본문이 카드 경계를 벗어나지 않고 자연스럽게 여러 줄로 이어져야 합니다.'.repeat(4)
            : isMaximum
              ? `최대 목록 후기 ${index + 1}`
              : '약속 시간을 잘 지키고 친절하게 안내해주셨어요.',
      createdAt: `2026-08-${String((index % 28) + 1).padStart(2, '0')}T10:00:00+09:00`,
    });
    const reviewKeywordSummary = data === 'empty'
      ? []
      : Array.from({ length: isMaximum ? 50 : 1 }, (_, index) => makeSummary(index));
    const recentHostReviews = data === 'empty'
      ? []
      : Array.from({ length: isMaximum ? 50 : 1 }, (_, index) => makeReview(index));
    const hasHostHandle = data !== 'missing-host-handle';

    return {
      props: {
        party: {
          id: 2026082804,
          hostId: 7,
          hostHandle: hasHostHandle ? 'qa-host' : undefined,
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: data === 'empty' ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section: '1루 내야석',
          seatDetail: '101블록 1열',
          maxParticipants: 4,
          currentParticipants: 2,
          description: '모바일 후기 블록 검증용 파티입니다.',
          ticketVerified: true,
          status: 'PENDING',
          hostTrustMetrics: {
            reviewKeywordSummary,
            recentHostReviews,
          },
          createdAt: '2026-08-28T09:00:00+09:00',
        },
        onOpenHostReviews: hasHostHandle ? () => undefined : undefined,
      },
      captureSelector: '[data-testid="mate-detail-review-block"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-seat-view': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single'
        && new Set(['photo-gallery', 'official-map']).has(targetId ?? '');
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateDetailSeatViewBlock state: ${data}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const section = data === 'unbroken-token'
      ? `SECTION-${'X'.repeat(220)}`
      : data === 'long-korean'
        ? `가장 좁은 모바일 화면에서도 배지와 제목을 밀어내지 않고 자연스럽게 여러 줄로 표시되어야 하는 좌석 구역 ${'가'.repeat(60)}`
        : '1루 내야석';
    const seatDetail = data === 'unbroken-token'
      ? `SEAT-${'Y'.repeat(260)}`
      : data === 'long-korean'
        ? '통로에서 안쪽으로 이동한 뒤 좌석 번호와 열 정보를 확인해야 하는 매우 긴 상세 위치 안내입니다.'.repeat(3)
        : '101블록 1열';
    const visualQaPhotoCountOverride = {
      empty: 0,
      single: 1,
      'long-korean': 3,
      'unbroken-token': 3,
      'maximum-supported': 9,
    }[data];

    return {
      props: {
        party: {
          id: 2026082801,
          hostId: 7,
          hostHandle: 'qa-host',
          hostName: 'QA 호스트',
          hostBadge: 'VERIFIED',
          hostAverageRating: 4.8,
          hostReviewCount: 12,
          teamId: 'LG',
          cheeringSide: 'HOME',
          gameDate: '2026-09-01',
          gameTime: '18:30',
          stadium: 'QA 테스트 구장',
          homeTeam: 'LG',
          awayTeam: 'DOOSAN',
          section,
          seatDetail,
          maxParticipants: 4,
          currentParticipants: 2,
          description: '모바일 좌석 블록 검증용 파티입니다.',
          ticketVerified: true,
          status: 'PENDING',
          createdAt: '2026-08-28T09:00:00+09:00',
        },
        onOpenSeatViewGuide: () => undefined,
        visualQaPhotoCountOverride,
      },
      captureSelector: '[data-testid="mate-detail-seat-view-block"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.detail-reviews-section': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      reviewed: 'reviewed',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      'approved-member': 'approved-member',
      host: 'host',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validTransport = data === 'loading'
      ? system === 'timeout'
      : data === 'error-503'
        ? system === 'offline'
        : system === 'online';
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : (data === 'single' && system === 'online' && targetId === 'write-review')
        || (data === 'error-503' && system === 'offline' && targetId === 'retry');
    if (
      !validTransport
      || !validInteraction
      || (data === 'maximum-supported' && permission !== 'host')
    ) {
      throw new Error(
        `지원하지 않는 MateDetailReviewsSection state: ${data}:${permission}:${interaction}:${system}:${targetId ?? '<none>'}`,
      );
    }

    const isHost = permission === 'host';
    const targetHandle = data === 'unbroken-token'
      ? `mate-${'x'.repeat(160)}`
      : data === 'long-korean'
        ? 'mobile-pressure-mate'
        : 'host-kim';
    const targetName = data === 'unbroken-token'
      ? `MATE-${'Z'.repeat(180)}`
      : data === 'long-korean'
        ? `모바일에서도 리뷰 버튼과 배지를 가리지 않고 여러 줄로 표시되어야 하는 메이트 이름 ${'가'.repeat(70)}`
        : isHost
          ? '이메이트'
          : '김호스트';
    const application = (id: number, handle: string, name: string) => ({
      id,
      partyId: 20260828,
      applicantHandle: handle,
      applicantName: name,
      applicantBadge: 'VERIFIED',
      applicantRating: 4.5,
      message: `동행 신청 ${id}`,
      isApproved: true,
      isRejected: false,
      createdAt: '2026-08-28T09:00:00+09:00',
    });
    const applications = !isHost || new Set(['empty', 'error-503', 'loading']).has(data)
      ? []
      : data === 'maximum-supported'
        ? Array.from({ length: 50 }, (_, index) => application(
          index + 1,
          `mate-${String(index + 1).padStart(2, '0')}`,
          `최대 목록 검증 메이트 ${index + 1}`,
        ))
        : [application(1, targetHandle, targetName)];
    const hasReview = new Set(['reviewed', 'long-korean', 'unbroken-token']).has(data);
    const revieweeHandle = targetHandle;
    const reviewComment = data === 'long-korean'
      ? '모바일에서도 별점과 완료 배지 사이에서 후기 전체가 자연스럽게 여러 줄로 표시되어야 합니다.'.repeat(3)
      : data === 'unbroken-token'
        ? `REVIEW-${'Y'.repeat(260)}`
        : '약속 시간을 잘 지키고 친절하게 안내해주셨어요.';
    const reviews = hasReview
      ? [{
        id: 1,
        partyId: 20260828,
        reviewerHandle: 'viewer',
        revieweeHandle,
        rating: 5,
        comment: reviewComment,
        createdAt: '2026-08-28T10:00:00+09:00',
      }]
      : [];
    const isLoading = data === 'loading';
    const isError = data === 'error-503';

    return {
      props: {
        partyId: 20260828,
        partyStatus: 'COMPLETED',
        partyHostHandle: isHost || data === 'empty' ? undefined : targetHandle,
        partyHostName: targetName,
        currentUserId: 7,
        currentUserHandle: 'viewer',
        isHost,
        sectionCardClass: 'border border-gray-200/90 bg-white dark:border-white/15 dark:bg-[#000000]',
        insetPanelClass: 'rounded-13 border border-gray-200/80 bg-gray-50 dark:border-border dark:bg-secondary/70',
        onRequestReview: () => undefined,
        visualQaStateOverride: {
          reviews,
          applications,
          reviewsIsLoading: isLoading,
          applicationsIsLoading: isHost && isLoading,
          reviewsIsError: isError,
          applicationsIsError: isHost && isError,
        },
      },
      captureSelector: '[data-testid="mate-detail-reviews-section"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-2 shadow-none',
      theme,
    };
  },
  'mate.host-reviews-modal': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validTransport = data === 'loading'
      ? system === 'timeout'
      : data === 'error-503'
        ? system === 'offline'
        : system === 'online';
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single'
        && system === 'online'
        && new Set(['header-close', 'footer-close']).has(targetId ?? '');
    if (!validTransport || !validInteraction || context.states.permissions !== undefined) {
      throw new Error(
        `지원하지 않는 MateHostReviewsModal state: ${data}:${interaction}:${system}:${targetId ?? '<none>'}`,
      );
    }

    const baseReview = {
      id: 1,
      partyId: 20260828,
      reviewerHandle: 'mate-reviewer',
      revieweeHandle: 'host-kim',
      rating: 5,
      comment: '약속 시간을 잘 지키고 좌석 안내도 친절했어요.',
      createdAt: '2026-08-18T09:30:00+09:00',
    };
    const reviews = data === 'single'
      ? [baseReview]
      : data === 'long-korean'
        ? Array.from({ length: 4 }, (_, index) => ({
          ...baseReview,
          id: index + 1,
          reviewerHandle: `모바일에서도후기작성자를구분할수있는긴한국어핸들-${index + 1}`,
          rating: (index % 5) + 1,
          comment: '경기장 입구에서 만나는 위치와 티켓 전달 순서를 차근차근 설명해주고 긴 대화에도 친절하게 답변해준 호스트였습니다.'.repeat(2),
        }))
        : data === 'unbroken-token'
          ? Array.from({ length: 4 }, (_, index) => ({
            ...baseReview,
            id: index + 1,
            reviewerHandle: `REVIEWER-${index}-${'X'.repeat(96)}`,
            rating: (index % 5) + 1,
            comment: `REVIEWCOMMENT-${index}-${'Y'.repeat(220)}`,
          }))
          : data === 'maximum-supported'
            ? Array.from({ length: 50 }, (_, index) => ({
              ...baseReview,
              id: index + 1,
              reviewerHandle: `mate-${String(index + 1).padStart(2, '0')}`,
              rating: (index % 5) + 1,
              comment: `최대 목록 스크롤 검증용 호스트 후기 ${index + 1}`,
              createdAt: `2026-08-${String((index % 28) + 1).padStart(2, '0')}T09:30:00+09:00`,
            }))
            : [];
    const hostName = data === 'long-korean'
      ? '모바일 화면에서도 후기 제목 전체가 자연스럽게 여러 줄로 표시되어야 하는 호스트 이름'
      : data === 'unbroken-token'
        ? `HOST-${'Z'.repeat(128)}`
        : data === 'maximum-supported'
          ? '후기 50건 보유 호스트'
          : '김호스트';
    const hostHandle = data === 'unbroken-token'
      ? `host-${'q'.repeat(120)}`
      : 'host-kim';

    return {
      props: {
        hostHandle,
        hostName,
        onClose: () => undefined,
        visualQaStateOverride: {
          isError: data === 'error-503',
          isLoading: data === 'loading',
          reviews,
        },
      },
      captureSelector: '[data-testid="mate-host-reviews-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.create-field-label': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      single: '티켓 가격 (1인당)',
      'long-korean': '모바일 화면에서도 필수 입력 여부와 의미가 명확하게 전달되어야 하는 매우 긴 필드 이름',
      'unbroken-token': `FIELDLABEL-${'X'.repeat(160)}`,
    });
    const htmlFor = resolveDeclaredVariant(context, 'association', {
      associated: 'visual-qa-field',
      unassociated: undefined,
    });
    const className = resolveDeclaredVariant(context, 'emphasis', {
      default: undefined,
      prominent: 'text-base font-bold sm:text-lg',
    });
    const required = resolveDeclaredVariant(context, 'required', {
      optional: false,
      required: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const requiredMarker = createElement('span', {
      'aria-hidden': 'true',
      className: 'ml-0.5 shrink-0 text-red-500',
      key: 'required',
    }, '*');

    return {
      props: {
        children: required ? [copy, requiredMarker] : copy,
        className,
        'data-testid': 'mate-create-field-label',
        htmlFor,
      },
      captureSelector: '[data-testid="mate-create-field-label"]',
      surfaceClassName: 'block min-h-28 w-[320px] max-w-none overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-seat-pricing': (context) => {
    const seatCategory = requireStateValueFromMap(context, 'data', {
      empty: '',
      single: '응원석',
      'long-korean': '홈 팀과 함께 열정적으로 응원하는 좌석 구역 중 모바일에서 여러 줄로 표시되는 매우 긴 분류 이름',
      'unbroken-token': `SEATCATEGORY-${'X'.repeat(140)}`,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
    });
    const maxParticipants = resolveDeclaredVariant(context, 'participants', {
      two: 2,
      three: 3,
      four: 4,
    });
    const ticketPrice = resolveDeclaredVariant(context, 'ticket', {
      empty: 0,
      ordinary: 12_000,
      'maximum-supported': 2_147_483_647,
    });
    const reservationDepositAmount = resolveDeclaredVariant(context, 'deposit', {
      empty: 0,
      ordinary: 5_000,
      'maximum-supported': 2_147_483_647,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isCanonicalCopy = context.states.data === 'single';
    const isCanonicalParticipants = context.variants.participants === 'two';
    const hasOrdinaryPrices = context.variants.ticket === 'ordinary'
      && context.variants.deposit === 'ordinary';
    const hasEmptyPrices = context.variants.ticket === 'empty'
      && context.variants.deposit === 'empty';
    const target = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      || (
        interaction === 'focus-visible'
        && isCanonicalCopy
        && isCanonicalParticipants
        && hasOrdinaryPrices
        && ['max-participants', 'ticket-price', 'reservation-deposit'].includes(target ?? '')
      )
      || (
        interaction === 'input'
        && isCanonicalCopy
        && isCanonicalParticipants
        && hasEmptyPrices
        && ['ticket-price', 'reservation-deposit'].includes(target ?? '')
      )
      || (
        interaction === 'keyboard-navigation'
        && isCanonicalCopy
        && isCanonicalParticipants
        && hasOrdinaryPrices
        && target === 'max-participants'
      );
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateCreateSeatPricingFields state: interactions=${interaction}, target=${target ?? '<missing>'}`,
      );
    }

    return {
      props: {
        formData: {
          gameDate: '2026-09-05',
          gameTime: '18:30',
          homeTeam: 'home-team',
          awayTeam: 'away-team',
          stadium: '내부 테스트 구장',
          section: '305블록',
          cheeringSide: 'HOME',
          seatCategory,
          seatDetail: '305블록 12열 15번',
          maxParticipants,
          ticketPrice,
          reservationDepositAmount,
          description: '',
          ticketFile: null,
          reservationNumber: '',
        },
        updateFormData: () => {},
        visualQaInteractive: true,
      },
      captureSelector: '[data-testid="mate-create-seat-pricing-fields"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-seat-selection': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: { homeTeam: '', awayTeam: '', seatDetail: '' },
      single: { homeTeam: 'KT', awayTeam: 'KIA', seatDetail: '305블록 12열 15번' },
      'long-korean': {
        homeTeam: 'KT',
        awayTeam: 'KIA',
        seatDetail: '가족과 함께 편안하게 관람할 수 있는 긴 좌석 구역 '.repeat(10).slice(0, 100),
      },
      'unbroken-token': {
        homeTeam: 'KT',
        awayTeam: 'KIA',
        seatDetail: 'X'.repeat(100),
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
    });
    const availableCategoryKeys = resolveDeclaredVariant(context, 'inventory', {
      'jamsil-daegu': ['CHEERING', 'TABLE', 'PREMIUM', 'EXCITING', 'COMFORT', 'OUTFIELD'],
      incheon: ['CHEERING', 'TABLE', 'PREMIUM', 'COMFORT', 'SPECIAL', 'OUTFIELD'],
      'gwangju-all': ['CHEERING', 'TABLE', 'PREMIUM', 'EXCITING', 'COMFORT', 'SPECIAL', 'OUTFIELD'],
      suwon: ['CHEERING', 'PREMIUM', 'EXCITING', 'COMFORT', 'SPECIAL', 'OUTFIELD'],
      changwon: ['CHEERING', 'PREMIUM', 'COMFORT', 'SPECIAL'],
      sajik: ['CHEERING', 'TABLE', 'COMFORT'],
      gocheok: ['CHEERING', 'TABLE', 'PREMIUM', 'COMFORT', 'OUTFIELD'],
      daejeon: ['CHEERING', 'TABLE', 'PREMIUM', 'EXCITING', 'SPECIAL', 'OUTFIELD'],
    });
    const category = resolveDeclaredVariant(context, 'category', {
      none: { key: '', label: '' },
      cheering: { key: 'CHEERING', label: '응원석' },
      table: { key: 'TABLE', label: '테이블석' },
      premium: { key: 'PREMIUM', label: '프리미엄' },
      exciting: { key: 'EXCITING', label: '익사이팅' },
      comfort: { key: 'COMFORT', label: '일반/시야' },
      special: { key: 'SPECIAL', label: '이색좌석' },
      outfield: { key: 'OUTFIELD', label: '외야석' },
    });
    const cheeringSide = resolveDeclaredVariant(context, 'cheering', {
      none: '',
      home: 'HOME',
      neutral: 'NEUTRAL',
      away: 'AWAY',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (category.key && !availableCategoryKeys.includes(category.key)) {
      throw new Error(
        `지원하지 않는 MateCreateSeatSelectionFields state: inventory=${context.variants.inventory}, category=${context.variants.category}`,
      );
    }

    const target = context.interactionTargetId;
    const isCanonical = context.states.data === 'single'
      && context.variants.inventory === 'gwangju-all'
      && context.variants.cheering === 'none';
    const selectionTargets = [
      'select-cheer-home',
      'select-cheer-neutral',
      'select-cheer-away',
      'select-category-cheering',
      'select-category-table',
      'select-category-premium',
      'select-category-exciting',
      'select-category-comfort',
      'select-category-special',
      'select-category-outfield',
    ];
    const buttonTargets = [
      'cheer-home',
      'cheer-neutral',
      'cheer-away',
      'category-cheering',
      'category-table',
      'category-premium',
      'category-exciting',
      'category-comfort',
      'category-special',
      'category-outfield',
    ];
    const focusTargets = [...buttonTargets, 'seat-block', 'seat-row', 'seat-seat'];
    const inputTargets = ['seat-block', 'seat-row', 'seat-seat'];
    const clearTarget = category.key ? `clear-category-${context.variants.category}` : '';
    const validInteraction = interaction === 'default'
      ? target === undefined
      : isCanonical && (
        (interaction === 'focus-visible'
          && context.variants.category === 'none'
          && focusTargets.includes(target ?? ''))
        || ((interaction === 'hover' || interaction === 'pressed' || interaction === 'keyboard-navigation')
          && context.variants.category === 'none'
          && buttonTargets.includes(target ?? ''))
        || (interaction === 'input'
          && context.variants.category === 'none'
          && inputTargets.includes(target ?? ''))
        || (interaction === 'selected' && (
          (context.variants.category === 'none' && selectionTargets.includes(target ?? ''))
          || (context.variants.category !== 'none' && target === clearTarget)
        ))
      );
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateCreateSeatSelectionFields state: interactions=${interaction}, target=${target ?? '<missing>'}`,
      );
    }

    return {
      props: {
        formData: {
          gameDate: '2026-09-05',
          gameTime: '18:30',
          homeTeam: data.homeTeam,
          awayTeam: data.awayTeam,
          stadium: '내부 테스트 구장',
          section: '305블록',
          cheeringSide,
          seatCategory: category.label,
          seatDetail: data.seatDetail,
          maxParticipants: 2,
          ticketPrice: 12_000,
          reservationDepositAmount: 5_000,
          description: '',
          ticketFile: null,
          reservationNumber: '',
        },
        availableCategoryKeys,
        updateFormData: () => {},
        visualQaInteractive: true,
      },
      captureSelector: '[data-testid="mate-create-seat-selection-fields"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-seat-step': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = context.states.interactions;
    const selectionPhase = resolveDeclaredVariant<'fallback' | 'runtime'>(
      context,
      'selection',
      {
        fallback: 'fallback',
        runtime: 'runtime',
      },
    );
    const pricingPhase = resolveDeclaredVariant<'fallback' | 'runtime'>(
      context,
      'pricing',
      {
        fallback: 'fallback',
        runtime: 'runtime',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const bothFallback = selectionPhase === 'fallback' && pricingPhase === 'fallback';
    if (
      interaction !== 'default'
      || context.interactionTargetId !== undefined
      || context.states.permissions !== undefined
      || context.states.system !== undefined
      || (bothFallback && data !== 'single')
    ) {
      throw new Error(
        `지원하지 않는 MateCreateSeatStep state: ${data}:${interaction}:${selectionPhase}:${pricingPhase}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const isEmpty = data === 'empty';
    const isMaximum = data === 'maximum-supported';
    const pressureCopy = data === 'long-korean'
      ? {
        awayTeam: '모바일 화면에서 여러 줄로 표시되는 매우 긴 원정 팀 이름',
        homeTeam: '모바일 화면에서 여러 줄로 표시되는 매우 긴 홈 팀 이름',
        seatCategory: '모바일 화면에서 여러 줄로 표시되는 매우 긴 좌석 분류 이름',
        seatDetail: '가족과 함께 편안하게 관람할 수 있는 긴 좌석 구역 '.repeat(10).slice(0, 100),
      }
      : data === 'unbroken-token'
        ? {
          awayTeam: `AWAY${'UNBROKEN'.repeat(12)}`,
          homeTeam: `HOME${'UNBROKEN'.repeat(12)}`,
          seatCategory: `SEATCATEGORY-${'X'.repeat(140)}`,
          seatDetail: 'X'.repeat(100),
        }
        : {
          awayTeam: 'KIA',
          homeTeam: 'KT',
          seatCategory: isMaximum ? '외야석' : '응원석',
          seatDetail: isMaximum ? '가'.repeat(100) : '305블록 12열 15번',
        };
    const availableCategoryKeys = isMaximum
      ? ['CHEERING', 'TABLE', 'PREMIUM', 'EXCITING', 'COMFORT', 'SPECIAL', 'OUTFIELD']
      : ['CHEERING', 'TABLE', 'PREMIUM', 'COMFORT', 'OUTFIELD'];

    return {
      props: {
        formData: {
          gameDate: '2026-09-05',
          gameTime: '18:30',
          homeTeam: isEmpty ? '' : pressureCopy.homeTeam,
          awayTeam: isEmpty ? '' : pressureCopy.awayTeam,
          stadium: '내부 테스트 구장',
          section: '305블록',
          cheeringSide: isEmpty ? '' : 'HOME',
          seatCategory: isEmpty ? '' : pressureCopy.seatCategory,
          seatDetail: isEmpty ? '' : pressureCopy.seatDetail,
          maxParticipants: isMaximum ? 4 : 2,
          ticketPrice: isEmpty ? 0 : isMaximum ? 2_147_483_647 : 12_000,
          reservationDepositAmount: isEmpty ? 0 : isMaximum ? 2_147_483_647 : 5_000,
          description: '',
          ticketFile: null,
          reservationNumber: '',
        },
        availableCategoryKeys,
        updateFormData: () => {},
        visualQaStateOverride: {
          pricingPhase,
          selectionPhase,
        },
      },
      captureSelector: '[data-testid="mate-create-seat-step"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.create-ticket-step': (context) => {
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
    const phase = resolveDeclaredVariant(context, 'phase', {
      idle: 'idle',
      'scan-error': 'scan-error',
      scanning: 'scanning',
      'validation-size': 'validation-size',
      'validation-type': 'validation-type',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validDataSystem = (
      phase === 'idle'
      || (phase === 'scanning' && data === 'single')
      || (phase === 'scan-error' && data !== 'empty')
      || ((phase === 'validation-size' || phase === 'validation-type')
        && (data === 'empty' || data === 'single'))
    );
    const validInteraction = interaction === 'default'
      ? context.interactionTargetId === undefined
      : (
        (phase === 'idle' && data === 'empty' && context.interactionTargetId === 'picker-idle')
        || (phase === 'scan-error'
          && data === 'single'
          && (context.interactionTargetId === 'picker-scan-error' || context.interactionTargetId === 'retry'))
      );
    if (!validDataSystem || !validInteraction) {
      throw new Error(
        `지원하지 않는 MateCreateTicketStep state: ${data}:${interaction}:${phase}:${context.interactionTargetId ?? '<none>'}`,
      );
    }

    const ticketFile = data === 'empty'
      ? null
      : new File(
        ['visual-qa-ticket'],
        data === 'long-korean'
          ? `${'모바일에서 자연스럽게 여러 줄로 표시되어야 하는 예매내역 티켓 이미지 '.repeat(5).trim()}.jpg`
          : data === 'unbroken-token'
            ? `TICKET-${'UNBROKEN'.repeat(28)}.jpg`
            : 'visual-qa-ticket.jpg',
        { type: 'image/jpeg' },
      );
    const fileErrorMessage = phase === 'scan-error'
      ? '이미지 분석에 실패했습니다. 같은 파일 또는 다른 파일로 다시 시도해주세요.'
      : phase === 'validation-size'
        ? '파일 크기는 10MB 이하여야 합니다.'
        : phase === 'validation-type'
          ? '이미지 파일만 업로드 가능합니다.'
          : '';

    return {
      props: {
        errorType: phase === 'scan-error' ? 'scan' : null,
        fileErrorMessage,
        goNext: () => {},
        isScanning: phase === 'scanning',
        onFileUpload: () => {},
        retry: () => {},
        ticketFile,
        updateFormData: () => {},
        visualQaStateOverride: { showDevelopmentFixture: false },
      },
      captureSelector: '[data-testid="mate-create-ticket-step"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mate.date-rail-filter': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'boundary-maximum': 8,
      empty: 0,
      'maximum-supported': 14,
      single: 1,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    const expansion = resolveDeclaredVariant<'collapsed' | 'expanded'>(context, 'expansion', {
      collapsed: 'collapsed',
      expanded: 'expanded',
    });
    const selection = resolveDeclaredVariant(context, 'selection', {
      all: 'all',
      eighth: 'eighth',
      first: 'first',
      last: 'last',
      ninth: 'ninth',
      'outside-range': 'outside-range',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validSelection = selection === 'all'
      || selection === 'outside-range'
      || (selection === 'first' && data >= 1)
      || (selection === 'eighth' && data >= 8)
      || ((selection === 'ninth' || selection === 'last') && data === 14);
    const validExpansion = expansion === 'collapsed' || data === 14;
    const target = context.interactionTargetId;
    const collapsedAllTargets = new Set(['all', 'date-first', 'date-eighth', 'expand']);
    const expandedAllTargets = new Set(['date-ninth', 'date-last', 'collapse']);
    const validInteraction = interaction === 'default'
      ? target === undefined
      : data === 14 && (
        (target === 'clear-outside'
          && expansion === 'collapsed'
          && selection === 'outside-range')
        || (collapsedAllTargets.has(target ?? '')
          && expansion === 'collapsed'
          && selection === (interaction === 'selected' && target === 'all' ? 'first' : 'all'))
        || (expandedAllTargets.has(target ?? '')
          && expansion === 'expanded'
          && selection === 'all')
      );
    if (!validSelection || !validExpansion || !validInteraction) {
      throw new Error(
        `지원하지 않는 MateDateRailFilter state: ${data}:${interaction}:${expansion}:${selection}:${target ?? '<none>'}`,
      );
    }

    const dateItems = Array.from({ length: data }, (_, index) => (
      new Date(2027, 11, 24 + index)
    ));
    const selectedDate = selection === 'all'
      ? null
      : selection === 'outside-range'
        ? new Date(2028, 0, 22)
        : selection === 'first'
          ? dateItems[0]!
          : selection === 'eighth'
            ? dateItems[7]!
            : selection === 'ninth'
              ? dateItems[8]!
              : dateItems.at(-1)!;

    return {
      props: {
        dateItems,
        onDateSelect: () => {},
        selectedDate,
        visualQaStateOverride: {
          expanded: expansion === 'expanded',
          interactive: true,
        },
      },
      captureSelector: '[data-testid="mate-date-rail-filter"]',
      surfaceClassName: 'block min-h-[844px] w-[264px] max-w-none overflow-visible rounded-2xl border border-gray-200/80 bg-background p-4 shadow-none dark:border-white/10',
      theme,
    };
  },
  'mate.mobile-date-filter': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 MateMobileDateFilter state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/mate/MateMobileDateFilter.tsx#MateMobileDateFilter'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'selection,theme'
    ) {
      return failClosed();
    }
    const dataMap = {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'boundary-minimum': 'boundary-minimum',
      'maximum-supported': 'maximum-supported',
    } as const;
    const interactionMap = {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
      selected: 'selected',
    } as const;
    const selectionMap = {
      all: 'all',
      first: 'first',
      middle: 'middle',
      last: 'last',
      'outside-range': 'outside-range',
    } as const;
    const themeMap = {
      dark: 'dark',
      light: 'light',
    } as const;
    const data = dataMap[context.states.data as keyof typeof dataMap];
    const interaction = interactionMap[
      context.states.interactions as keyof typeof interactionMap
    ];
    const selection = selectionMap[context.variants.selection as keyof typeof selectionMap];
    const theme = themeMap[context.variants.theme as keyof typeof themeMap];
    if (!data || !interaction || !selection || !theme) return failClosed();
    const counts = {
      empty: 0,
      single: 1,
      'long-korean': 1,
      'boundary-minimum': 4,
      'maximum-supported': 14,
    } as const;
    const count = counts[data];
    const validSelection = selection === 'all'
      || selection === 'outside-range'
      || (selection === 'first' && count >= 1)
      || ((selection === 'middle' || selection === 'last') && count >= 4);
    const target = context.interactionTargetId;
    const anchoredTarget = new Set(['all', 'first', 'middle', 'last']);
    const selectedTargets: Record<string, string> = {
      'all-to-first': 'all',
      'first-to-all': 'first',
      'all-to-middle': 'all',
      'all-to-last': 'all',
      'outside-to-all': 'outside-range',
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : data === 'maximum-supported'
        && theme === 'light'
        && (
          ((interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
            && selection === 'all'
            && anchoredTarget.has(target ?? ''))
          || (interaction === 'selected' && selectedTargets[target ?? ''] === selection)
          || (interaction === 'keyboard-navigation'
            && selection === 'all'
            && (target === 'scroll-arrow-right' || target === 'scroller-to-all'))
        );
    if (!validSelection || !validInteraction) return failClosed();

    const dateItems = data === 'long-korean'
      ? [new Date(2027, 11, 31)]
      : Array.from({ length: count }, (_, index) => new Date(2027, 11, 24 + index));
    const initialSelectedDate = selection === 'all'
      ? null
      : selection === 'outside-range'
        ? new Date(2028, 0, 7)
        : selection === 'first'
          ? dateItems[0]!
          : selection === 'middle'
            ? dateItems[Math.floor(dateItems.length / 2)]!
            : dateItems.at(-1)!;

    return {
      props: {
        dateItems,
        initialSelectedDate,
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${selection}:${theme}`,
      },
      captureSelector: '[data-testid="mate-mobile-date-filter"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.team-filter-button': (context) => {
    if (context.componentId !== 'src/components/mate/MateTeamFilterButton.tsx#$default') {
      throw new Error('mate.team-filter-button only supports the MateTeamFilterButton default export');
    }
    requireStateValue(context, 'data', 'single');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const layout = resolveDeclaredVariant<'rail' | 'toolbar'>(context, 'layout', {
      rail: 'rail',
      toolbar: 'toolbar',
    });
    const selection = resolveDeclaredVariant<'active' | 'idle'>(context, 'selection', {
      active: 'active',
      idle: 'idle',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('mate.team-filter-button default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'team-filter') {
      throw new Error(`mate.team-filter-button expected team-filter target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        favoriteTeamId: 'lg',
        layout,
        myTeamOnly: selection === 'active',
        onClick: () => emitVisualQaInteraction(MATE_TEAM_FILTER_INTERACTION_EVENT, { value: context.interactionTargetId ?? 'interaction' }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: MATE_TEAM_FILTER_INTERACTION_EVENT,
        testId: 'visual-qa-mate-team-filter-interaction',
      }),
      captureSelector: '[data-testid="mate-team-filter-button"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'mate.filter-bottom-sheet': (context) => resolveMateFilterBottomSheetAdapter(context),
  'mate.popular-searches-panel': (context) => {
    if (context.componentId !== 'src/components/mate/MatePopularSearchesPanel.tsx#MatePopularSearchesPanel') {
      throw new Error('mate.popular-searches-panel only supports MatePopularSearchesPanel');
    }
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      single: 'single',
      'maximum-supported': 'maximum-supported',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? target === undefined
      : data === 'single' && theme === 'light' && target === 'term-1';
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MatePopularSearchesPanel state: ${data}:${interaction}:${theme}:${target ?? '<none>'}`,
      );
    }

    const longKoreanTerm = '잠실 야구장에서 가족과 함께 관람하기 좋은 응원석 검색어입니다';
    const terms: Record<string, MatePopularSearchTerm[]> = {
      loading: [],
      empty: [],
      single: [{ term: '잠실', count: 42, rank: 1 }],
      'maximum-supported': [
        { term: '잠실', count: 120, rank: 1 },
        { term: '문학', count: 98, rank: 2 },
        { term: '수원', count: 76, rank: 3 },
        { term: '사직', count: 54, rank: 4 },
        { term: '고척', count: 31, rank: 5 },
      ],
      'long-korean': [{ term: longKoreanTerm, count: 12, rank: 1 }],
      'unbroken-token': [{ term: `MATE_SEARCH_${'UNBROKEN'.repeat(24)}`, count: 7, rank: 1 }],
    };
    return {
      props: {
        onTermClick: (term: string) => emitVisualQaInteraction(
          MATE_POPULAR_SEARCHES_INTERACTION_EVENT,
          { value: term },
        ),
        visualQaStateOverride: {
          popularTerms: terms[data] ?? [],
          queryState: data === 'loading' ? 'loading' : 'success',
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: MATE_POPULAR_SEARCHES_INTERACTION_EVENT,
        testId: 'visual-qa-mate-popular-searches-interaction',
      }),
      captureSelector: '[data-testid="mate-popular-searches-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'mate.recent-searches-panel': (context) => {
    if (context.componentId !== 'src/components/mate/MateRecentSearchesPanel.tsx#MateRecentSearchesPanel') {
      throw new Error('mate.recent-searches-panel only supports MateRecentSearchesPanel');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'maximum-supported': 'maximum-supported',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? target === undefined
      : (data === 'single' || data === 'maximum-supported')
        && theme === 'light'
        && new Set(['selected', 'deleted', 'cleared']).has(target ?? '');
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 MateRecentSearchesPanel state: ${data}:${interaction}:${theme}:${target ?? '<none>'}`,
      );
    }

    const longKoreanTerm = '잠실 야구장에서 가족과 함께 관람하기 좋은 최근 검색어입니다';
    const recentSearches: Record<string, string[]> = {
      empty: [],
      single: ['잠실'],
      'maximum-supported': ['잠실', '문학', '수원', '사직', '고척', '대전'],
      'long-korean': [longKoreanTerm],
      'unbroken-token': [`MATE_RECENT_${'UNBROKEN'.repeat(24)}`],
    };
    return {
      props: {
        onTermClick: (term: string) => emitVisualQaInteraction(
          MATE_RECENT_SEARCHES_INTERACTION_EVENT,
          { value: `selected:${term}` },
        ),
        visualQaStateOverride: {
          recentSearches: recentSearches[data] ?? [],
          onRemoveRecentSearch: (term: string) => emitVisualQaInteraction(
            MATE_RECENT_SEARCHES_INTERACTION_EVENT,
            { value: `deleted:${term}` },
          ),
          onClearRecentSearches: () => emitVisualQaInteraction(
            MATE_RECENT_SEARCHES_INTERACTION_EVENT,
            { value: 'cleared' },
          ),
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: MATE_RECENT_SEARCHES_INTERACTION_EVENT,
        testId: 'visual-qa-mate-recent-searches-interaction',
      }),
      captureSelector: '[data-testid="mate-recent-searches-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'mate.seat-filter-buttons': (context) => {
    const inputValue = requireStateValueFromMap(context, 'data', {
      empty: '',
      single: '응원석',
      populated: 'lg 오렌지석 레드석',
      'boundary-minimum': 'kt',
      'boundary-maximum': 'hanwha 홈 플레이트 테이블석',
      'long-korean': '삼성 블루존에서 관람할 좌석을 선택합니다',
      'unbroken-token': 'ssg으쓱이존UNBROKENTOKENWITHOUTSPACES',
      'maximum-supported': 'lg 오렌지석 레드석 프리미엄석 테이블석',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
      selected: 'selected',
    });
    const layout = resolveDeclaredVariant<'rail' | 'toolbar'>(context, 'layout', {
      rail: 'rail',
      toolbar: 'toolbar',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const targets: Record<string, ReadonlySet<string>> = {
      hover: new Set(['orange', 'red', 'premium', 'table']),
      'focus-visible': new Set(['orange', 'red', 'premium', 'table']),
      pressed: new Set(['orange', 'red', 'premium', 'table']),
      selected: new Set(['orange', 'red', 'premium', 'table']),
      'keyboard-navigation': new Set(['orange-to-red']),
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : inputValue === 'lg 오렌지석 레드석 프리미엄석 테이블석'
        && layout === 'toolbar'
        && theme === 'light'
        && targets[interaction]?.has(target ?? '') === true;
    if (
      Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'layout,theme'
      || !validInteraction
    ) {
      throw new Error(
        `지원하지 않는 MateSeatFilterButtons state: ${context.states.data ?? '<none>'}:${interaction}:${layout}:${theme}:${target ?? '<none>'}`,
      );
    }
    return {
      props: {
        initialInputValue: inputValue,
        layout,
        scenarioKey: `${context.states.data}:${interaction}:${target ?? 'none'}:${layout}:${theme}`,
      },
      captureSelector: '[data-testid="mate-seat-filter-buttons"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.sort-dropdown': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      open: 'open',
      pressed: 'pressed',
      selected: 'selected',
    });
    const activeSort = resolveDeclaredVariant<'dDay' | 'latest' | 'popular'>(context, 'activeSort', {
      dDay: 'dDay',
      latest: 'latest',
      popular: 'popular',
    });
    const phase = resolveDeclaredVariant<'closed' | 'open'>(context, 'phase', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const targets: Record<string, ReadonlySet<string>> = {
      hover: new Set(['trigger', 'latest', 'dDay', 'popular']),
      'focus-visible': new Set(['trigger', 'latest', 'dDay', 'popular']),
      pressed: new Set(['trigger', 'latest', 'dDay', 'popular']),
      open: new Set(['trigger']),
      selected: new Set(['latest', 'dDay', 'popular']),
      'keyboard-navigation': new Set(['trigger-to-first-option', 'escape']),
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : activeSort === 'latest'
        && phase === 'closed'
        && theme === 'light'
        && targets[interaction]?.has(target ?? '') === true;
    if (
      Object.keys(context.states).sort().join(',') !== 'interactions'
      || Object.keys(context.variants).sort().join(',') !== 'activeSort,phase,theme'
      || !validInteraction
    ) {
      throw new Error(
        `지원하지 않는 MateSortDropdown state: ${interaction}:${activeSort}:${phase}:${theme}:${target ?? '<none>'}`,
      );
    }
    return {
      props: {
        initialActiveSortKey: activeSort,
        initialOpen: phase === 'open',
        scenarioKey: `${interaction}:${target ?? 'none'}:${activeSort}:${phase}:${theme}`,
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.status-tabs': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
      selected: 'selected',
    });
    const activeTab = resolveDeclaredVariant<'all' | 'matched' | 'recruiting' | 'selling'>(context, 'activeTab', {
      all: 'all',
      matched: 'matched',
      recruiting: 'recruiting',
      selling: 'selling',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const targets: Record<string, ReadonlySet<string>> = {
      hover: new Set(['recruiting', 'matched', 'selling']),
      'focus-visible': new Set(['recruiting']),
      pressed: new Set(['all', 'recruiting', 'matched', 'selling']),
      selected: new Set(['all', 'recruiting', 'matched', 'selling']),
      'keyboard-navigation': new Set(['all-to-recruiting']),
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : activeTab === 'all'
        && theme === 'light'
        && targets[interaction]?.has(target ?? '') === true;
    if (
      Object.keys(context.states).sort().join(',') !== 'interactions'
      || Object.keys(context.variants).sort().join(',') !== 'activeTab,theme'
      || !validInteraction
    ) {
      throw new Error(
        `지원하지 않는 MateStatusTabs state: ${interaction}:${activeTab}:${theme}:${target ?? '<none>'}`,
      );
    }
    return {
      props: {
        initialActiveTab: activeTab,
        scenarioKey: `${interaction}:${target ?? 'none'}:${activeTab}:${theme}`,
      },
      captureSelector: '[data-testid="mate-status-tabs"]',
      surfaceClassName: 'block min-h-[844px] w-[calc(100%_+_3rem)] max-w-[320px] -mx-6 min-[368px]:mx-auto overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.page': (context) => {
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant(context, 'phase', {
      'controls-fallback': 'controls-fallback',
      'results-fallback': 'results-fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const noop = () => {};
    const visualQaStateOverride = phase === 'controls-fallback'
      ? { phase }
      : {
        phase,
        controller: {
          activeMobileFilterCount: 0,
          activeSortKey: 'latest',
          activeSortOption: {
            key: 'latest',
            label: '최신순',
            sortBy: 'createdAt',
            sortDir: 'desc',
          },
          activeTab: 'all',
          applySearchTerm: noop,
          applyMobileFilters: noop,
          authUserId: null,
          closeGuide: noop,
          closeMobileFilter: noop,
          dateItems: Array.from({ length: 14 }, (_, index) => (
            new Date(2026, 7, 27 + index, 12, 0, 0)
          )),
          favoriteTeamId: null,
          favoriteUpdatingPartyId: null,
          fetchError: false,
          handleCreatePartyClick: noop,
          handleDateSelect: noop,
          handleMyTeamOnlyChange: noop,
          handlePartyClick: noop,
          handleFavoriteToggle: async () => {},
          handleResetFilters: noop,
          handleRetry: noop,
          handleSearchInputChange: noop,
          handleSortChange: noop,
          handleTabChange: noop,
          hasActiveFilters: false,
          inputValue: '',
          isDesktopListLayout: false,
          isGuideOpen: false,
          isLoading: false,
          isMobileFilterOpen: false,
          mobileFilterButtonLabel: '팀과 좌석 필터 열기',
          myTeamOnly: false,
          openMobileFilter: noop,
          parties: [],
          queryPage: 0,
          selectedDate: null,
          setCurrentPage: noop,
          toggleGuideOpen: noop,
          toggleMyTeamOnly: noop,
          toggleSearchQuery: noop,
          totalPages: 0,
        },
      };

    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="mate-page"]',
      initialPathname: '/mate',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'mate.page-wrapper': (context) => {
    if (
      context.componentId !== MATE_PAGE_WRAPPER_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase' && key !== 'theme')
    ) {
      throw new Error('mate.page-wrapper only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      'auth-loading': 'auth-loading',
      'logged-out': 'logged-out',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const surfaceClassName = 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none';

    if (phase === 'auth-loading') {
      return {
        props: {
          visualQaStateOverride: {
            authBootstrapMode: 'bootstrapping',
            isAuthBootstrapPending: true,
            isAuthLoading: true,
            isLoggedIn: false,
          },
        },
        captureSelector: '[data-testid="mate-page-route-loading"]',
        initialPathname: '/mate',
        surfaceClassName,
        theme,
      };
    }

    if (phase === 'logged-out') {
      return {
        props: {
          visualQaStateOverride: {
            authBootstrapMode: 'skip',
            isAuthBootstrapPending: false,
            isAuthLoading: false,
            isLoggedIn: false,
          },
        },
        captureSelector: '[data-testid="mate-logged-out-entry"]',
        initialPathname: '/mate',
        surfaceClassName,
        theme,
      };
    }

    return {
      props: {
        visualQaStateOverride: {
          authBootstrapMode: 'skip',
          isAuthBootstrapPending: false,
          isAuthLoading: false,
          isLoggedIn: true,
        },
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-h-[844px] w-full bg-background px-4 py-8 text-center text-body text-muted-foreground',
            'data-testid': 'mate-page-runtime-probe',
          },
          'MateRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="mate-page-runtime-probe"]',
      initialPathname: '/mate',
      surfaceClassName,
      theme,
    };
  },
  'mate.ticket-verification': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'null-optional': 'null-optional',
      partial: 'partial',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      idle: 'idle',
      scanning: 'scanning',
      verified: 'verified',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    const targetIsValid = interaction === 'default'
      ? targetId === undefined
      : phase === 'idle'
        ? targetId === 'upload'
        : phase === 'verified'
          ? targetId === 'reset'
          : false;
    if (
      (phase !== 'verified' && data !== 'single')
      || (interaction !== 'default' && data !== 'single')
      || !targetIsValid
    ) {
      throw new Error(
        `지원하지 않는 Mate ticket verification state: ${data}:${interaction}:${phase}:${targetId ?? '<none>'}`,
      );
    }

    const baseTicketInfo = {
      date: '2026-09-05',
      time: '18:30',
      stadium: '잠실',
      homeTeam: 'LG',
      awayTeam: 'OB',
      section: '1루 내야 101구역',
      row: '12열',
      seat: '34번',
      peopleCount: 1,
      price: 28000,
      reservationNumber: 'VQA-2026-0905',
      gameId: 77,
      verificationToken: 'visual-qa-ticket-token',
    };
    const ticketInfo = phase !== 'verified' || data === 'null-optional'
      ? null
      : data === 'partial'
        ? {
          ...baseTicketInfo,
          date: null,
          stadium: null,
          section: null,
          row: '12열',
          seat: '34번',
        }
        : data === 'long-korean'
          ? {
            ...baseTicketInfo,
            stadium: '서울특별시 종합운동장 야구장 공식 티켓 인증 구장 명칭이 모바일 카드 안에서 자연스럽게 줄바꿈되는지 확인하는 구장',
            section: '중앙 테이블석과 응원석 사이의 매우 긴 좌석 구역 안내 문구',
            row: '가장 안쪽 통로에서 여러 좌석을 지나야 하는 긴 열 정보',
            seat: '모바일 줄바꿈을 확인하는 긴 좌석 번호 설명',
          }
          : data === 'unbroken-token'
            ? {
              ...baseTicketInfo,
              stadium: `STADIUM-${'UNBROKEN'.repeat(18)}`,
              section: `SECTION-${'UNBROKEN'.repeat(18)}`,
              row: `ROW-${'UNBROKEN'.repeat(12)}`,
              seat: `SEAT-${'UNBROKEN'.repeat(12)}`,
            }
            : baseTicketInfo;

    return {
      props: {
        gameDate: '2026-09-05',
        onReset: () => undefined,
        onVerified: () => undefined,
        ticketInfo,
        ticketVerified: phase === 'verified',
        visualQaStateOverride: {
          isScanning: phase === 'scanning',
        },
      },
      captureSelector: '[data-testid="mate-apply-ticket-panel"]',
      surfaceClassName: 'block w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-5 shadow-none',
      theme,
    };
  },
  'mate.today-count-badge': (context) => {
    const props = requireStateValueFromMap(context, 'data', {
      'boundary-maximum': { countOverride: 99 },
      empty: { countOverride: 0 },
      'error-503': { stateOverride: 'error' },
      loading: { stateOverride: 'loading' },
      'maximum-supported': { countOverride: Number.MAX_SAFE_INTEGER },
      overflow: { countOverride: 100 },
      single: { countOverride: 1 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props,
      surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-start overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
};
