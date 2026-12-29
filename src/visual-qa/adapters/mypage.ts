import { createElement, type ComponentProps } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import type { CheerPost } from '../../api/cheerApi';
import type { AccountSettingsAdvancedRuntimeProps } from '../../components/mypage/AccountSettingsAdvancedRuntime';
import type { AlertsSectionProps } from '../../components/mypage/AlertsSection';
import type {
  AccountSettingsSectionProps,
  AccountSettingsSectionVisualQaStateOverride,
} from '../../components/mypage/AccountSettingsSection';
import type { BlockedUsersSectionVisualQaStateOverride } from '../../components/mypage/BlockedUsersSection';
import type { DiaryEditModeRuntimeProps } from '../../components/mypage/DiaryEditModeRuntime';
import type { DiaryReadModeProps, DiaryViewSectionProps } from '../../components/mypage/DiaryformRuntime';
import type {
  AccountSettingsSecurityRuntimeProps,
  AccountSettingsSecurityRuntimeVisualQaStateOverride,
} from '../../components/mypage/AccountSettingsSecurityRuntime';
import { MyPageTicketIcon } from '../../components/mypage/MyPageFlowIcons';
import type { MateParty } from '../../types/mate';
import type {
  DiaryEntry,
  DiaryFormData,
  DiaryPhotoFile,
  DiaryScopedStatistics,
  DiaryStatistics,
  Game as DiaryGame,
  SaveDiaryRequest,
  SeatViewCandidate,
} from '../../types/diary';
import type { BrowserNotificationPermission } from '../../utils/browserNotificationPermission';
import type { UserFollowSummary } from '../../api/followShared';
import type { DiaryViewVisualQaStateOverride } from '../../hooks/useDiaryView';
import type { MyCheerPostsVisualQaStateOverride } from '../../hooks/useMyCheerPosts';
import { getViewerQueryScope } from '../../utils/viewerQueryScope';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import type { DiarySeasonReport } from '../../api/diarySeasonReport';
import type { DiaryStatisticsVisualQaStateOverride } from '../../hooks/useDiaryStatistics';
import type MyPageSeasonTimelineRuntimeComponent from '../../components/mypage/MyPageSeasonTimelineRuntime';
import type { MyPageViewRuntimeProps } from '../../components/mypage/MyPageViewRuntime';
import type { ProfileEditProfileRuntimeProps } from '../../components/mypage/ProfileEditProfileRuntime';
import type { ProfileEditSectionRuntimeProps } from '../../components/mypage/ProfileEditSectionRuntime';
import type {
  DeviceSessionItem,
  NicknameCheckState,
  SecurityEventItem,
  TrustedDeviceItem,
  UserProviderDto,
  ViewMode,
} from '../../types/profile';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  validVisualQaImage,
  visualQaNotificationNow,
  visualQaNotificationData,
} from './shared';

const resolveMyPageSeasonEmptyContent = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    empty: {
      title: '시즌 기록이 없습니다',
      description: '새 직관 기록을 남기면 이곳에 표시됩니다.',
      actionLabel: '기록 남기기',
    },
    'long-korean': {
      title: '조건에 맞는 시즌 직관 기록과 경기 관람 추억이 아직 없습니다',
      description: '필터 조건을 바꾸거나 새로운 직관 기록을 남기면 시즌 타임라인과 구장 방문 기록이 이 영역에 다시 표시됩니다.',
      actionLabel: '새로운 직관 기록 작성 화면으로 이동하기',
    },
    'unbroken-token': {
      title: 'X'.repeat(96),
      description: 'Y'.repeat(180),
      actionLabel: 'Z'.repeat(72),
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const MY_PAGE_SIDEBAR_MORE_COMPONENT_ID = 'src/components/mypage/MyPageSidebarMoreRuntime.tsx#MyPageSidebarMoreRuntime';

const MY_PAGE_PROFILE_CARD_COMPONENT_ID = 'src/components/mypage/MyPageProfileCardRuntime.tsx#MyPageProfileCardRuntime';

const MY_PAGE_SIDEBAR_COMPONENT_ID = 'src/components/mypage/MyPageSidebarRuntime.tsx#MyPageSidebarRuntime';

const ACCOUNT_SETTINGS_ADVANCED_RUNTIME_COMPONENT_ID = 'src/components/mypage/AccountSettingsAdvancedRuntime.tsx#AccountSettingsAdvancedRuntime';

const ACCOUNT_SETTINGS_SECURITY_RUNTIME_COMPONENT_ID = 'src/components/mypage/AccountSettingsSecurityRuntime.tsx#AccountSettingsSecurityRuntime';

const ACCOUNT_SETTINGS_SECTION_COMPONENT_ID = 'src/components/mypage/AccountSettingsSection.tsx#AccountSettingsSection';

const MYPAGE_WRAPPER_COMPONENT_ID = 'src/pages/MyPage.tsx#MyPage';

const MY_PAGE_SIDEBAR_MORE_INTERACTION_EVENT = 'visual-qa:mypage-sidebar-more-interaction';

const MY_PAGE_PROFILE_CARD_INTERACTION_EVENT = 'visual-qa:mypage-profile-card-interaction';

const MY_PAGE_SIDEBAR_INTERACTION_EVENT = 'visual-qa:mypage-sidebar-interaction';

const ACCOUNT_SETTINGS_ADVANCED_RUNTIME_INTERACTION_EVENT = 'visual-qa:account-settings-advanced-runtime-interaction';

const ACCOUNT_SETTINGS_SECURITY_RUNTIME_INTERACTION_EVENT = 'visual-qa:account-settings-security-runtime-interaction';

const ACCOUNT_SETTINGS_SECTION_INTERACTION_EVENT = 'visual-qa:account-settings-section-interaction';

const resolveAccountSettingsSecurityRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== ACCOUNT_SETTINGS_SECURITY_RUNTIME_COMPONENT_ID) {
    throw new Error('mypage.account-settings-security only supports AccountSettingsSecurityRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mypage.account-settings-security only supports data, permissions, interactions, system, and theme');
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
    user: 'user',
    'user-social-no-password': 'user-social-no-password',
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
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const targetConditions: Record<string, boolean> = {
    'session-end': true,
    'other-sessions': true,
    'advanced-open': true,
  };
  const canonical = data === 'single' && permission === 'user' && system === 'idle' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.account-settings-security default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!canonical || !target || !targetConditions[target])) {
    throw new Error(`mypage.account-settings-security received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const sessionCount = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 4 : 2;
  const eventCount = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 4 : 2;
  const sessionLabel = data === 'long-korean'
    ? '가장 좁은 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 로그인 기기 이름'
    : data === 'unbroken-token'
      ? `SESSION_${'UNBROKEN'.repeat(14)}`
      : '합성 로그인 기기';
  const deviceSessions: DeviceSessionItem[] = Array.from({ length: sessionCount }, (_, index) => ({
    id: `visual-session-${index + 1}`,
    deviceLabel: `${sessionLabel} ${index + 1}`,
    deviceType: index % 2 === 0 ? 'desktop' : 'mobile',
    browser: data === 'long-korean' ? '모바일에서 줄바꿈되는 긴 브라우저 이름' : 'Chrome',
    os: index % 2 === 0 ? 'macOS' : 'iOS',
    lastActiveAt: '2099-05-01T12:00:00Z',
    lastSeenAt: '2099-05-01T12:00:00Z',
    isCurrent: index === 0,
    isRevoked: index > 0 && index === sessionCount - 1,
    ip: data === 'unbroken-token' ? `192.0.2.${index + 1}` : '192.0.2.1',
  }));
  const securityEvents: SecurityEventItem[] = Array.from({ length: eventCount }, (_, index) => ({
    id: 9401 + index,
    eventType: index % 2 === 0 ? 'LOGIN' : 'SESSION_REVOKED',
    occurredAt: '2099-05-01T12:00:00Z',
    deviceLabel: `${sessionLabel} ${index + 1}`,
    deviceType: index % 2 === 0 ? 'desktop' : 'mobile',
    browser: data === 'long-korean' ? '긴 브라우저 정보' : 'Chrome',
    os: index % 2 === 0 ? 'macOS' : 'iOS',
    ip: '192.0.2.1',
    message: data === 'unbroken-token'
      ? `SECURITY_EVENT_${'UNBROKEN'.repeat(18)}`
      : index % 2 === 0 ? '새 기기에서 로그인했습니다.' : '다른 기기 세션을 정리했습니다.',
  }));
  const trustedDevices: TrustedDeviceItem[] = Array.from({
    length: data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1,
  }, (_, index) => ({
    id: 9501 + index,
    deviceLabel: `${sessionLabel} ${index + 1}`,
    deviceType: index % 2 === 0 ? 'desktop' : 'mobile',
    browser: 'Chrome',
    os: index % 2 === 0 ? 'macOS' : 'iOS',
    firstSeenAt: '2099-01-01T00:00:00Z',
    lastSeenAt: '2099-05-01T12:00:00Z',
    lastLoginAt: '2099-05-01T12:00:00Z',
    lastIp: '192.0.2.1',
  }));
  const emit = (value: string) => () => emitVisualQaInteraction(
    ACCOUNT_SETTINGS_SECURITY_RUNTIME_INTERACTION_EVENT,
    { value },
  );
  const visualQaStateOverride: AccountSettingsSecurityRuntimeVisualQaStateOverride = {
    securityEvents,
    isSecurityEventsLoading: system === 'loading',
    deviceSessions,
    isSessionLoading: system === 'loading',
    isSessionError: system === 'error-503',
    trustedDevices,
    isTrustedDevicesLoading: system === 'loading',
    isDeleteSessionPending: false,
    isDeleteOtherSessionsPending: false,
    onDeleteSession: (sessionId) => emit(`session-end:${sessionId}`)(),
    onDeleteOtherSessions: emit('other-sessions'),
    onAdvancedSectionRequest: emit('advanced-open'),
  };
  const props: AccountSettingsSecurityRuntimeProps = {
    userProvider: permission === 'user' ? 'local' : 'google',
    visualQaStateOverride,
  };

  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: ACCOUNT_SETTINGS_SECURITY_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-account-settings-security-runtime-interaction',
    }),
    captureSelector: '[data-testid="account-settings-security-runtime"]',
    initialPathname: '/mypage',
    expectedPathname: '/mypage',
    surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveAccountSettingsSectionAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== ACCOUNT_SETTINGS_SECTION_COMPONENT_ID) {
    throw new Error('mypage.account-settings-section only supports AccountSettingsSection');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mypage.account-settings-section only supports data, permissions, interactions, system, and theme');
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
    user: 'user',
    'user-social-no-password': 'user-social-no-password',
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
  const canonical = data === 'single' && permission === 'user' && system === 'idle' && theme === 'light';
  const targetConditions: Record<string, boolean> = {
    'provider-google': true,
    'provider-kakao': true,
    logout: true,
  };
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.account-settings-section default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!canonical || !target || !targetConditions[target])) {
    throw new Error(`mypage.account-settings-section received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const connectedProviderCount = data === 'empty' ? 0 : data === 'populated' || data === 'maximum-supported' ? 3 : 1;
  const providerNames: Array<'google' | 'kakao' | 'naver'> = ['google', 'kakao', 'naver'];
  const connectedProviders: UserProviderDto[] = providerNames.slice(0, connectedProviderCount).map((provider, index) => ({
    provider,
    providerId: `visual-provider-${index + 1}`,
    email: data === 'long-korean'
      ? '모바일 화면에서도 안전하게 줄바꿈되어야 하는 긴 계정 이메일 주소@example.com'
      : data === 'unbroken-token'
        ? `ACCOUNT_${'UNBROKEN'.repeat(18)}@example.com`
        : `${provider}@visual-qa.example.com`,
    connectedAt: '2099-05-01T12:00:00Z',
  }));
  const emit = (value: string) => () => emitVisualQaInteraction(
    ACCOUNT_SETTINGS_SECTION_INTERACTION_EVENT,
    { value },
  );
  const securityRuntime = {
    securityEvents: [],
    isSecurityEventsLoading: system === 'loading',
    deviceSessions: [],
    isSessionLoading: system === 'loading',
    isSessionError: false,
    trustedDevices: [],
    isTrustedDevicesLoading: false,
    isDeleteSessionPending: false,
    isDeleteOtherSessionsPending: false,
  } satisfies AccountSettingsSectionVisualQaStateOverride['securityRuntime'];
  const visualQaStateOverride: AccountSettingsSectionVisualQaStateOverride = {
    connectedProviders,
    isProvidersLoading: system === 'loading',
    isLinking: false,
    onLinkAccount: (provider) => emit(`link:${provider}`)(),
    onUnlinkRequest: (provider) => emit(`unlink-request:${provider}`)(),
    onUnlinkConfirm: (provider) => emit(`unlink-confirm:${provider}`)(),
    onLogoutRequest: emit('logout-request'),
    onLogout: emit('logout'),
    securityRuntime,
  };
  const props: AccountSettingsSectionProps = {
    userProvider: permission === 'user' ? 'local' : 'google',
    hasPassword: permission === 'user',
    visualQaStateOverride,
  };

  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: ACCOUNT_SETTINGS_SECTION_INTERACTION_EVENT,
      testId: 'visual-qa-account-settings-section-interaction',
    }),
    captureSelector: '[data-testid="account-settings-section"]',
    initialPathname: '/mypage',
    expectedPathname: '/mypage',
    surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveAccountSettingsAdvancedRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== ACCOUNT_SETTINGS_ADVANCED_RUNTIME_COMPONENT_ID) {
    throw new Error('mypage.account-settings-advanced only supports AccountSettingsAdvancedRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))
    || Object.keys(context.variants).some((key) => !['dialog', 'theme'].includes(key))) {
    throw new Error('mypage.account-settings-advanced only supports data, permissions, interactions, dialog, and theme');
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
    user: 'user',
    'user-social-no-password': 'user-social-no-password',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const dialog = resolveDeclaredVariant<'advanced' | 'delete'>(context, 'dialog', {
    advanced: 'advanced',
    delete: 'delete',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const canonical = data === 'single' && permission === 'user' && theme === 'light';
  const targetConditions: Record<string, boolean> = {
    'advanced-close': dialog === 'advanced',
    'open-delete': dialog === 'advanced',
    'remove-device': dialog === 'advanced' && data !== 'empty',
    'confirm-delete': dialog === 'delete',
  };
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.account-settings-advanced default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (!canonical || !target || !targetConditions[target])) {
    throw new Error(`mypage.account-settings-advanced received an unsupported click target or state: ${target ?? '<missing>'}`);
  }

  const emit = (value: string) => () => emitVisualQaInteraction(
    ACCOUNT_SETTINGS_ADVANCED_RUNTIME_INTERACTION_EVENT,
    { value },
  );
  const deviceCount = data === 'empty' ? 0 : data === 'maximum-supported' ? 8 : data === 'populated' ? 3 : 1;
  const trustedDevices: TrustedDeviceItem[] = Array.from({ length: deviceCount }, (_, index) => ({
    id: 9301 + index,
    deviceLabel: data === 'long-korean'
      ? '가장 좁은 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 신뢰 기기 이름'
      : data === 'unbroken-token'
        ? `TRUSTED_DEVICE_${'UNBROKEN'.repeat(14)}`
        : `합성 신뢰 기기 ${index + 1}`,
    deviceType: index % 2 === 0 ? 'desktop' : 'mobile',
    browser: data === 'long-korean' ? '모바일 화면에서 줄바꿈되는 긴 브라우저 이름' : 'Chrome',
    os: index % 2 === 0 ? 'macOS' : 'iOS',
    firstSeenAt: '2099-01-01T00:00:00Z',
    lastSeenAt: '2099-05-01T12:00:00Z',
    lastLoginAt: '2099-05-01T12:00:00Z',
    lastIp: '192.0.2.1',
  }));
  const isLocalUser = permission === 'user';
  const isDeleteConfirmMatched = data !== 'empty';
  const props: AccountSettingsAdvancedRuntimeProps = {
    showAdvancedSettingsDialog: dialog === 'advanced',
    showDeleteDialog: dialog === 'delete',
    onAdvancedDialogClose: emit('advanced-close'),
    onDeleteDialogClose: emit('delete-close'),
    onDeleteOtherSessions: emit('delete-other-sessions'),
    onTrustedDeviceRemove: (deviceId) => emit(`remove-device:${deviceId}`)(),
    onOpenDeleteDialog: emit('open-delete'),
    onDeleteConfirm: emit('confirm-delete'),
    isDeleteOtherSessionsPending: false,
    hasOtherDeviceSessions: data !== 'empty',
    otherDeviceSessionCount: data === 'maximum-supported' ? 8 : data === 'empty' ? 0 : 1,
    trustedDevices,
    isTrustedDevicesLoading: false,
    isRemoveTrustedDevicePending: false,
    isDeletePending: false,
    isLocalUser,
    password: isLocalUser && data !== 'empty' ? 'visual-qa-password' : '',
    onPasswordChange: emit('password'),
    showPassword: false,
    onToggleShowPassword: emit('toggle-password'),
    deleteConfirmText: isDeleteConfirmMatched ? '삭제하겠습니다' : '',
    onDeleteConfirmTextChange: emit('delete-confirm-text'),
    deleteConfirmTextPlaceholder: '삭제하겠습니다',
    isDeleteConfirmMatched,
    deletePasswordInputClass: 'auth-autofill-input pr-10',
    error: data === 'unbroken-token' ? `ACCOUNT_SETTINGS_ERROR_${'E'.repeat(80)}` : '',
    formatSessionTime: (value?: string) => value ? '2099. 05. 01. 오후 12:00' : '시간 정보 없음',
  };

  return {
    props,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: ACCOUNT_SETTINGS_ADVANCED_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-account-settings-advanced-runtime-interaction',
    }),
    captureSelector: dialog === 'advanced'
      ? '[data-testid="account-settings-advanced-dialog"]'
      : '[data-testid="account-settings-delete-dialog"]',
    initialPathname: '/mypage',
    expectedPathname: '/mypage',
    surfaceClassName: 'block min-h-[844px] w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
    theme,
  };
};

const resolveMyPageSidebarMoreAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MY_PAGE_SIDEBAR_MORE_COMPONENT_ID) {
    throw new Error('mypage.sidebar-more only supports MyPageSidebarMoreRuntime');
  }
  if (Object.keys(context.states).some((key) => key !== 'interactions')
    || Object.keys(context.variants).some((key) => !['theme', 'view'].includes(key))) {
    throw new Error('mypage.sidebar-more only supports interactions, view, and theme');
  }
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const target = context.interactionTargetId;
  const targets = new Set(['diary', 'mate-history', 'cheer-posts', 'stadium', 'alerts', 'badges', 'stats']);
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.sidebar-more default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && !targets.has(target ?? '')) {
    throw new Error(`mypage.sidebar-more expected one of ${Array.from(targets).join(', ')}, received ${target ?? '<missing>'}`);
  }
  const viewMode = resolveDeclaredVariant<ViewMode>(context, 'view', {
    diaryEditor: 'diaryEditor',
    mateHistory: 'mateHistory',
    cheerPosts: 'cheerPosts',
    alerts: 'alerts',
    badges: 'badges',
    stats: 'stats',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });

  return {
    props: {
      onSetViewMode: (mode: ViewMode, options?: { date?: string | null }) => emitVisualQaInteraction(
        MY_PAGE_SIDEBAR_MORE_INTERACTION_EVENT,
        { date: options?.date ?? null, value: mode },
      ),
      todayDate: '2026-09-20',
      viewMode,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MY_PAGE_SIDEBAR_MORE_INTERACTION_EVENT,
      testId: 'visual-qa-mypage-sidebar-more-interaction',
    }),
    captureSelector: '[data-testid="mypage-season-sidebar-more"]',
    expectedPathname: '/mypage',
    initialPathname: '/mypage',
    surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveMyPageProfileCardAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MY_PAGE_PROFILE_CARD_COMPONENT_ID) {
    throw new Error('mypage.profile-card only supports MyPageProfileCardRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('mypage.profile-card only supports data, interactions, system, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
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
  const targets = new Set(['followers', 'following', 'mate-history', 'stats', 'ticket', 'edit']);
  if (system === 'loading' && interaction !== 'default') {
    throw new Error('mypage.profile-card loading state only supports default interaction');
  }
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.profile-card default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && !targets.has(target ?? '')) {
    throw new Error(`mypage.profile-card expected one of ${Array.from(targets).join(', ')}, received ${target ?? '<missing>'}`);
  }

  const interactionCallback = (value: string) => () => emitVisualQaInteraction(
    MY_PAGE_PROFILE_CARD_INTERACTION_EVENT,
    { value },
  );
  const profileByData = {
    empty: {
      name: '베가 팬',
      handle: '',
      email: 'fan@example.com',
      savedFavoriteTeam: '없음',
      cheerPoints: 0,
    },
    single: {
      name: '민지',
      handle: 'minji',
      email: 'minji@example.com',
      savedFavoriteTeam: 'LG',
      cheerPoints: 120,
    },
    'long-korean': {
      name: '긴 이름을 가진 베이스볼 팬 커뮤니티 사용자',
      handle: 'long_korean_profile_handle',
      email: 'very-long-profile-address@example.com',
      savedFavoriteTeam: 'KIA',
      cheerPoints: 12345,
    },
    'maximum-supported': {
      name: '최대 길이 프로필 사용자 이름 가나다라마바사아자차카타파하',
      handle: `profile_${'HANDLE'.repeat(12)}`,
      email: `${'profile.'.repeat(12)}fan@example.com`,
      savedFavoriteTeam: '삼성',
      cheerPoints: 999999,
    },
    'unbroken-token': {
      name: `USER_${'PROFILE'.repeat(14)}`,
      handle: `HANDLE_${'UNBROKEN'.repeat(14)}`,
      email: `${'UNBROKEN'.repeat(16)}@example.com`,
      savedFavoriteTeam: '두산',
      cheerPoints: 777,
    },
  } as const;
  const profile = profileByData[data as keyof typeof profileByData];

  return {
    props: {
      currentUserId: null,
      email: profile.email,
      handle: profile.handle,
      isProfileLoading: system === 'loading',
      isStatsView: data === 'maximum-supported',
      name: profile.name,
      onOpenEditProfile: interactionCallback('edit'),
      onOpenFollowers: interactionCallback('followers'),
      onOpenFollowing: interactionCallback('following'),
      onOpenMateHistory: interactionCallback('mate-history'),
      onOpenTicketUploadModal: interactionCallback('ticket'),
      onToggleStats: interactionCallback('stats'),
      profileImage: null,
      savedFavoriteTeam: profile.savedFavoriteTeam,
      cheerPoints: profile.cheerPoints,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MY_PAGE_PROFILE_CARD_INTERACTION_EVENT,
      testId: 'visual-qa-mypage-profile-card-interaction',
    }),
    captureSelector: '[data-testid="mypage-profile-card-runtime"]',
    initialPathname: '/mypage',
    expectedPathname: '/mypage',
    surfaceClassName: 'block min-h-0 w-full max-w-[900px] overflow-visible bg-transparent p-0 shadow-none',
    theme,
  };
};

const resolveMyPageSidebarAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== MY_PAGE_SIDEBAR_COMPONENT_ID) {
    throw new Error('mypage.sidebar only supports MyPageSidebarRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
    || Object.keys(context.variants).some((key) => !['theme', 'view'].includes(key))) {
    throw new Error('mypage.sidebar only supports data, interactions, system, view, and theme');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
  });
  const viewMode = resolveDeclaredVariant<ViewMode>(context, 'view', {
    diary: 'diary',
    diaryEditor: 'diaryEditor',
    stats: 'stats',
    editProfile: 'editProfile',
    cheerPosts: 'cheerPosts',
    mateHistory: 'mateHistory',
    badges: 'badges',
    alerts: 'alerts',
    settings: 'settings',
    changePassword: 'changePassword',
    accountSettings: 'accountSettings',
    blockedUsers: 'blockedUsers',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const targets = new Set([
    'followers',
    'following',
    'diary',
    'stats',
    'settings',
    'today',
    'mate-history',
    'cheer-posts',
    'stadium',
    'alerts',
    'badges',
    'season-stats',
  ]);
  if (system === 'loading' && interaction !== 'default') {
    throw new Error('mypage.sidebar loading state only supports default interaction');
  }
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`mypage.sidebar default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && !targets.has(target ?? '')) {
    throw new Error(`mypage.sidebar expected one of ${Array.from(targets).join(', ')}, received ${target ?? '<missing>'}`);
  }

  const profileByData = {
    empty: {
      name: '베가 팬',
      handle: '',
      savedFavoriteTeam: '없음',
      cheerPoints: 0,
    },
    single: {
      name: '민지',
      handle: 'minji',
      savedFavoriteTeam: 'LG',
      cheerPoints: 120,
    },
    'long-korean': {
      name: '긴 이름을 가진 베이스볼 팬 커뮤니티 사용자',
      handle: 'long_korean_profile_handle',
      savedFavoriteTeam: 'KIA',
      cheerPoints: 12345,
    },
    'maximum-supported': {
      name: '최대 길이 프로필 사용자 이름 가나다라마바사아자차카타파하',
      handle: `profile_${'HANDLE'.repeat(12)}`,
      savedFavoriteTeam: '삼성',
      cheerPoints: 999999,
    },
    'unbroken-token': {
      name: `USER_${'PROFILE'.repeat(14)}`,
      handle: `HANDLE_${'UNBROKEN'.repeat(14)}`,
      savedFavoriteTeam: '두산',
      cheerPoints: 777,
    },
  } as const;
  const profile = profileByData[data as keyof typeof profileByData];
  const emit = (value: string) => () => emitVisualQaInteraction(
    MY_PAGE_SIDEBAR_INTERACTION_EVENT,
    { value },
  );
  const onSetViewMode = (mode: ViewMode, options?: { date?: string | null }) => {
    emitVisualQaInteraction(MY_PAGE_SIDEBAR_INTERACTION_EVENT, {
      date: options?.date ?? null,
      value: mode,
    });
  };

  return {
    props: {
      cheerPoints: profile.cheerPoints,
      currentUserId: null,
      handle: profile.handle,
      isProfileLoading: system === 'loading',
      name: profile.name,
      onOpenFollowers: emit('followers'),
      onOpenFollowing: emit('following'),
      onSetViewMode,
      profileImage: null,
      savedFavoriteTeam: profile.savedFavoriteTeam,
      todayDate: '2026-09-20',
      viewMode,
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MY_PAGE_SIDEBAR_INTERACTION_EVENT,
      testId: 'visual-qa-mypage-sidebar-interaction',
    }),
    captureSelector: '[data-testid="mypage-season-sidebar"]',
    expectedPathname: '/mypage',
    initialPathname: '/mypage',
    surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const achievementBase = {
  code: 'FIRST_ATTENDANCE',
  description: '처음으로 직관 기록을 남겼습니다!',
  earned: true,
  earnedAt: '2026-08-23T00:00:00',
  iconUrl: null,
  id: 1,
  name: '첫 직관',
  pointsRequired: 0,
  rarity: 'COMMON',
  rarityColor: '#8a8a8a',
  rarityKo: '일반',
};

const achievementPresets = {
  'long-korean': {
    ...achievementBase,
    description: '모바일 화면에서도 새로 획득한 업적의 의미와 다음 행동을 충분히 이해할 수 있도록 상세한 설명이 여러 줄로 자연스럽게 이어집니다.',
    name: '야구장 방문과 응원 기록을 꾸준히 남긴 팬에게 주어지는 특별 업적',
  },
  'maximum-supported': {
    ...achievementBase,
    description: '설명'.repeat(250),
    name: '업적'.repeat(50),
  },
  'null-optional': { ...achievementBase, description: null },
  single: achievementBase,
  'unbroken-token': {
    ...achievementBase,
    description: `DESCRIPTION-${'Y'.repeat(500)}`,
    name: `ACHIEVEMENT-${'X'.repeat(100)}`,
  },
} as const;

const buildVisualQaSeasonReport = (data: 'empty' | 'single' | 'long-korean'): DiarySeasonReport => {
  const isEmpty = data === 'empty';
  const isLong = data === 'long-korean';
  return {
    seasonYear: 2026,
    personaTitle: isEmpty ? '시즌 첫 직관 대기 중' : '직관 불패 승리 요정',
    personaTagline: isEmpty
      ? '올해 첫 직관 일기를 남기면 시즌 리포트가 채워집니다.'
      : '직관 승률 83.3%로 경기장에 갈 때마다 팀에 승리를 부르는 핵심 요정입니다.',
    totalCount: isEmpty ? 0 : 6,
    totalWins: isEmpty ? 0 : 5,
    totalLosses: isEmpty ? 0 : 1,
    totalDraws: 0,
    winRate: isEmpty ? 0 : 83.3,
    yearlyCount: isEmpty ? 0 : 6,
    yearlyWins: isEmpty ? 0 : 5,
    yearlyWinRate: isEmpty ? 0 : 83.3,
    longestWinStreak: isEmpty ? 0 : 4,
    currentWinStreak: isEmpty ? 0 : 3,
    mostVisitedStadium: isEmpty ? null : isLong ? '아주 긴 이름을 가진 광주 기아 챔피언스 필드 야구장' : '잠실야구장',
    mostVisitedCount: isEmpty ? 0 : 4,
    bestOpponent: isEmpty ? null : 'LG',
    luckyDay: isEmpty ? null : '일',
    happiestMonth: isEmpty ? null : '5월',
    highlights: isEmpty
      ? ['첫 직관 일기를 작성하면 구장·상대팀·요일별 승률 분석이 시작됩니다.']
      : ['최장 직관 4연승 달성', isLong
        ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 시즌 직관 하이라이트 문장입니다.'
        : '승률이 가장 높은 요일: 일요일'],
    earnedBadges: [],
    shareSummaryText: '[BEGA 2026 직관 리포트]',
  };
};

export const mypageStateAdapters: Record<string, ComponentStateAdapter> = {
  'mypage.cheer-posts-section': (context) => {
    if (context.componentId !== 'src/components/mypage/MyCheerPostsSection.tsx#MyCheerPostsSection') {
      throw new Error('mypage.cheer-posts-section only supports MyCheerPostsSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.cheer-posts-section supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.cheer-posts-section only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-404': 'error-404',
      error: 'error',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    const allowedTargets = data === 'empty'
      ? ['empty-write']
      : data === 'error' || data === 'error-404'
        ? ['retry']
        : data === 'populated' || data === 'maximum-supported'
          ? ['load-more']
          : [];
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.cheer-posts-section default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA cheer post target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const content = isPressure
      ? data === 'unbroken-token'
        ? `CHEER-${'UNBROKEN'.repeat(48)}`
        : '모바일 마이페이지 응원석 글 목록에서 긴 한국어 본문이 카드 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
      : '오늘 경기 응원하며 남긴 내 응원석 글입니다.';
    const createPost = (id: number): CheerPost => ({
      id,
      teamId: 'LG',
      team: isPressure ? `모바일 응원팀 ${'X'.repeat(24)}` : 'LG 트윈스',
      postType: 'NORMAL',
      author: '응원하는 팬',
      authorId: 42,
      authorHandle: 'visual_qa_fan',
      content,
      timeAgo: '방금 전',
      teamColor: '#C60C30',
      likeCount: 12,
      commentCount: 3,
      bookmarkCount: 2,
      repostCount: 1,
      views: 84,
      isHot: false,
      createdAt: '2026-09-20T10:00:00Z',
      updatedAt: '2026-09-20T10:00:00Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
    });
    const posts = data === 'populated'
      ? [createPost(101)]
      : data === 'maximum-supported'
        ? Array.from({ length: 8 }, (_, index) => createPost(101 + index))
        : data === 'long-korean' || data === 'unbroken-token'
          ? [createPost(101)]
          : [];
    const visualQaStateOverride: MyCheerPostsVisualQaStateOverride = {
      posts,
      isLoading: data === 'loading',
      isFetchingNextPage: false,
      hasNextPage: data === 'populated' || data === 'maximum-supported',
      isError: data === 'error' || data === 'error-404',
      isEmpty: data === 'empty',
      emptyMessage: '작성한 응원석 글이 없습니다',
      errorMessage: data === 'error-404'
        ? '응원석 글 조회 경로를 찾을 수 없습니다.'
        : '응원석 글을 불러오지 못했습니다.',
      fetchNextPage: () => {},
      refetch: () => {},
    };
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-screen-label="응원석 글"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.alerts-section': (context) => {
    if (context.componentId !== 'src/components/mypage/AlertsSection.tsx#AlertsSection') {
      throw new Error('mypage.alerts-section only supports AlertsSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('mypage.alerts-section only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['browser-permission', 'tab', 'theme'].includes(key))) {
      throw new Error('mypage.alerts-section only supports browser-permission, tab, and theme variants');
    }

    const notificationsOverride = requireStateValueFromMap(
      context,
      'data',
      visualQaNotificationData,
    );
    requireStateValueFromMap(context, 'permissions', { user: 'user' });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const supportedTargets = new Set([
      'active-tab-all',
      'active-tab-mate',
      'active-tab-cheer',
      'browser-permission',
      'first-delete-all',
      'first-delete-mate',
      'first-delete-cheer',
      'first-item-all',
      'first-item-mate',
      'first-item-cheer',
      'mark-all-read-all',
      'mark-all-read-mate',
      'mark-all-read-cheer',
    ]);
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error(`mypage.alerts-section default state does not accept an interaction target: ${context.interactionTargetId}`);
    }
    if (interaction === 'click' && !supportedTargets.has(context.interactionTargetId ?? '')) {
      throw new Error(`mypage.alerts-section received an unsupported click target: ${context.interactionTargetId ?? '<missing>'}`);
    }

    const browserPermissionOverride = resolveDeclaredVariant<BrowserNotificationPermission>(context, 'browser-permission', {
      default: 'default',
      denied: 'denied',
      granted: 'granted',
      unsupported: 'unsupported',
    });
    const initialActiveTabOverride = resolveDeclaredVariant<'ALL' | 'CHEER' | 'MATE'>(
      context,
      'tab',
      {
        all: 'ALL',
        cheer: 'CHEER',
        mate: 'MATE',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const props: AlertsSectionProps = {
      notificationPanelPropsOverride: {
        browserPermissionOverride,
        initialActiveTabOverride,
        isLoggedInOverride: true,
        notificationsOverride,
        nowOverride: visualQaNotificationNow,
        runtimeOverride: {
          deleteNotification: async () => {},
          markAllAsRead: async () => ({
            notificationIds: notificationsOverride.filter((notification) => !notification.isRead).map((notification) => notification.id),
          }),
          markAsRead: async () => {},
          navigate: () => {},
          requestBrowserNotificationPermission: async () => 'granted',
        },
      },
    };
    return {
      props,
      captureSelector: '[data-testid="mypage-alerts-section"]',
      initialPathname: '/mypage?view=alerts',
      expectedPathname: '/mypage',
      expectedSearch: '?view=alerts',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.wrapper': (context) => {
    if (context.componentId !== MYPAGE_WRAPPER_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('mypage.wrapper only supports its declared phase variant');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="mypage-route-loading"]',
        initialPathname: '/mypage',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'mypage-wrapper-runtime-probe',
          },
          'MyPageRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="mypage-wrapper-runtime-probe"]',
      initialPathname: '/mypage',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'mypage.runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/MyPageRuntime.tsx#MyPageRuntime'
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('mypage.runtime only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        visualQaPhase: phase,
        visualQaRuntimeOverride: phase === 'resolved'
          ? createElement(
            'div',
            {
              className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
              'data-testid': 'mypage-runtime-probe',
            },
            'MyPageRuntime 위임 경계가 준비되었습니다.',
          )
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="mypage-runtime-fallback"]'
        : '[data-testid="mypage-runtime-probe"]',
      initialPathname: '/mypage',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'mypage.account-settings-advanced': (context) => resolveAccountSettingsAdvancedRuntimeAdapter(context),
  'mypage.account-settings-section': (context) => resolveAccountSettingsSectionAdapter(context),
  'mypage.account-settings-security': (context) => resolveAccountSettingsSecurityRuntimeAdapter(context),
  'mypage.profile-card': (context) => resolveMyPageProfileCardAdapter(context),
  'mypage.sidebar': (context) => resolveMyPageSidebarAdapter(context),
  'mypage.sidebar-more': (context) => resolveMyPageSidebarMoreAdapter(context),
  'mypage.stat-card': (context) => {
    if (context.componentId !== 'src/components/mypage/StatCard.tsx#StatCard') {
      throw new Error('mypage.stat-card only supports StatCard');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.stat-card only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => !['color', 'theme'].includes(key))) {
      throw new Error('mypage.stat-card only supports color and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const color = resolveDeclaredVariant(context, 'color', {
      accent: 'var(--mp-accent)',
      green: '#2d5f4f',
      amber: '#b7791f',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const value = data === 'zero'
      ? 0
      : data === 'maximum-supported'
        ? Number.MAX_SAFE_INTEGER
        : data === 'long-korean' ? '1,234,567' : 128;
    return {
      props: {
        value,
        label: data === 'long-korean' ? '모바일 화면에서 길게 표시되는 응원 기록 통계' : '응원 기록',
        color,
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[220px] overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'mypage.win-rate-chart': (context) => {
    if (context.componentId !== 'src/components/mypage/WinRateChart.tsx#WinRateChart') {
      throw new Error('mypage.win-rate-chart only supports WinRateChart');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.win-rate-chart only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.win-rate-chart only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMaximum = data === 'maximum-supported' || data === 'unbroken-token';
    const wins = data === 'empty' ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : data === 'long-korean' ? 123456 : 1;
    const draws = data === 'empty' ? 0 : isMaximum ? 0 : data === 'long-korean' ? 23456 : 0;
    const losses = data === 'empty' ? 0 : isMaximum ? 1 : data === 'long-korean' ? 3456 : 0;
    const winRate = data === 'empty' ? 0 : isMaximum ? 99.9 : data === 'long-korean' ? 84.6 : 100;
    return {
      props: { wins, draws, losses, winRate },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[420px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.monthly-stats-chart': (context) => {
    if (context.componentId !== 'src/components/mypage/MonthlyStatsChart.tsx#MonthlyStatsChart') {
      throw new Error('mypage.monthly-stats-chart only supports MonthlyStatsChart');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.monthly-stats-chart only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.monthly-stats-chart only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const entries = data === 'empty'
      ? []
      : data === 'single'
        ? [{ month: '9월', count: 1 }]
        : data === 'long-korean'
          ? [
            { month: '2026년 정규시즌 09월', count: 12 },
            { month: '2026년 포스트시즌 10월', count: 8 },
            { month: '2027년 스프링캠프 02월', count: 5 },
          ]
          : data === 'maximum-supported'
            ? [
              { month: '2026년 09월', count: Number.MAX_SAFE_INTEGER },
              { month: '2026년 10월', count: Number.MAX_SAFE_INTEGER - 1 },
            ]
            : [{ month: `MONTH-${'X'.repeat(96)}`, count: 123456789 }];
    return {
      props: { data: entries },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.day-of-week-chart': (context) => {
    if (context.componentId !== 'src/components/mypage/DayOfWeekChart.tsx#DayOfWeekChart') {
      throw new Error('mypage.day-of-week-chart only supports DayOfWeekChart');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.day-of-week-chart only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.day-of-week-chart only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const dayOfWeekStats = data === 'empty'
      ? {}
      : data === 'single'
        ? { 월: { count: 1, wins: 1, winRate: 100 } }
        : Object.fromEntries(['월', '화', '수', '목', '금', '토', '일'].map((day, index) => [
          day,
          {
            count: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - index : 12 + index,
            wins: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - index - 1 : 6 + index,
            winRate: data === 'long-korean' ? 52.4 + index * 6.1 : data === 'unbroken-token' ? 48.8 : 88.8 - index * 5.2,
          },
        ]));
    return {
      props: { dayOfWeekStats },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.opponent-win-rate-chart': (context) => {
    if (context.componentId !== 'src/components/mypage/OpponentWinRateChart.tsx#OpponentWinRateChart') {
      throw new Error('mypage.opponent-win-rate-chart only supports OpponentWinRateChart');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.opponent-win-rate-chart only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.opponent-win-rate-chart only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const opponentStats = data === 'empty'
      ? {}
      : Object.fromEntries(Array.from({ length: data === 'single' ? 1 : 8 }, (_, index) => {
        const team = data === 'unbroken-token'
          ? `OPPONENT-${'X'.repeat(72)}-${index}`
          : data === 'long-korean'
            ? `긴 이름의 상대팀 ${index + 1} · 모바일 줄바꿈 검증`
            : `상대팀 ${index + 1}`;
        const wins = data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - index : data === 'single' ? 1 : 20 - index;
        const losses = data === 'maximum-supported' ? index : data === 'single' ? 0 : index + 1;
        const draws = data === 'maximum-supported' ? 0 : data === 'single' ? 0 : index % 2;
        return [team, {
          wins,
          losses,
          draws,
          winRate: data === 'maximum-supported' ? 99.9 : data === 'single' ? 100 : 62.5 - index * 4.2,
        }];
      }));
    return {
      props: { opponentStats },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.emoji-stats-card': (context) => {
    if (context.componentId !== 'src/components/mypage/EmojiStatsCard.tsx#EmojiStatsCard') {
      throw new Error('mypage.emoji-stats-card only supports EmojiStatsCard');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.emoji-stats-card only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.emoji-stats-card only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const stats = data === 'empty'
      ? []
      : Array.from({ length: data === 'single' ? 1 : 3 }, (_, index) => ({
        name: data === 'long-korean'
          ? `모바일 화면에서 자연스럽게 줄바꿈되는 응원 감정 ${index + 1}`
          : data === 'unbroken-token'
            ? `EMOJI-${'X'.repeat(64)}-${index}`
            : ['즐거움', '응원', '승리'][index],
        emoji: ['⚾', '🔥', '🏆'][index],
        count: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - index : 10 + index,
      }));
    return {
      props: { stats },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.badges-section': (context) => {
    if (context.componentId !== 'src/components/mypage/BadgesSection.tsx#BadgesSection') {
      throw new Error('mypage.badges-section only supports BadgesSection');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.badges-section only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.badges-section only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      full: 'full',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      partial: 'partial',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isEmpty = data === 'empty';
    const isMaximum = data === 'maximum-supported';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const earnedBadges = isEmpty
      ? []
      : data === 'partial'
        ? ['ticket', 'sparkles']
        : ['ticket', 'flame', 'map-pin', 'sparkles', 'crown'];
    const stadiumVisitCounts = isEmpty
      ? {}
      : Object.fromEntries((isPressure
        ? [
          `구장-${'X'.repeat(72)}-A`,
          `구장-${'Y'.repeat(72)}-B`,
          `구장-${'Z'.repeat(72)}-C`,
        ]
        : ['잠실야구장', '고척스카이돔', '문학야구장'])
        .slice(0, data === 'partial' ? 2 : 3)
        .map((stadium, index) => [stadium, isMaximum ? Number.MAX_SAFE_INTEGER - index : index + 1]));
    const statistics: DiaryStatistics = {
      totalCount: isEmpty ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : data === 'full' ? 50 : data === 'partial' ? 7 : 42,
      totalWins: isEmpty ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER - 1 : 24,
      totalLosses: isEmpty ? 0 : isMaximum ? 1 : 12,
      totalDraws: isEmpty ? 0 : 6,
      winRate: isEmpty ? 0 : isMaximum ? 99.9 : data === 'partial' ? 42.9 : 57.1,
      monthlyCount: isEmpty ? 0 : 12,
      yearlyCount: isEmpty ? 0 : 42,
      yearlyWins: isEmpty ? 0 : 24,
      yearlyWinRate: isEmpty ? 0 : 57.1,
      mostVisitedStadium: isEmpty ? null : isPressure ? `구장-${'Y'.repeat(72)}` : '잠실야구장',
      mostVisitedCount: isEmpty ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 8,
      monthlyVisitCounts: {},
      stadiumVisitCounts,
      homeVisitCount: isEmpty ? 0 : 24,
      awayVisitCount: isEmpty ? 0 : 18,
      scheduledCount: isEmpty ? 0 : 2,
      happiestMonth: isEmpty ? null : '9월',
      happiestCount: isEmpty ? 0 : 6,
      firstDiaryDate: isEmpty ? null : '2026-03-01',
      cheerPostCount: isEmpty ? 0 : 9,
      mateParticipationCount: isEmpty ? 0 : 3,
      currentWinStreak: isEmpty ? 0 : 4,
      longestWinStreak: isEmpty ? 0 : 9,
      currentLossStreak: isEmpty ? 0 : 1,
      opponentWinRates: {},
      bestOpponent: isEmpty ? '' : '상대팀 1',
      worstOpponent: isEmpty ? '' : '상대팀 2',
      dayOfWeekStats: {},
      luckyDay: isEmpty ? '' : '월',
      earnedBadges,
    };
    return {
      props: {
        visualQaStateOverride: {
          statistics,
          isLoading: false,
        },
      },
      captureSelector: '[data-testid="mypage-badge-catalog"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.blocked-users-section': (context) => {
    if (context.componentId !== 'src/components/mypage/BlockedUsersSection.tsx#BlockedUsersSection') {
      throw new Error('mypage.blocked-users-section only supports BlockedUsersSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('mypage.blocked-users-section supports only data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.blocked-users-section only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    if (interaction === 'click' && !['long-korean', 'maximum-supported', 'populated', 'single', 'unbroken-token'].includes(data)) {
      throw new Error(`지원하지 않는 Visual QA blocked-users interaction: data=${data}`);
    }
    if (interaction === 'click' && context.interactionTargetId !== 'first-unblock') {
      throw new Error(`지원하지 않는 Visual QA blocked-users target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isLoading = data === 'loading';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const userCount = data === 'empty' || isLoading
      ? 0
      : data === 'single'
        ? 1
        : data === 'maximum-supported'
          ? 24
          : data === 'populated'
            ? 6
            : 3;
    const users: UserFollowSummary[] = Array.from({ length: userCount }, (_, index) => ({
      id: index + 1,
      handle: isPressure
        ? `@blocked-${'X'.repeat(64)}-${index + 1}`
        : `@blocked_user_${index + 1}`,
      name: isPressure
        ? `모바일 화면에서 줄바꿈되는 차단 사용자 이름 ${index + 1}`
        : `차단 사용자 ${index + 1}`,
      profileImageUrl: null,
      favoriteTeam: null,
      isFollowedByMe: false,
    }));
    const visualQaStateOverride: BlockedUsersSectionVisualQaStateOverride = {
      users,
      isLoading,
      hasNextPage: data === 'maximum-supported',
      isFetchingNextPage: false,
      blockToggleResponse: { blocked: false, blockedCount: Math.max(userCount - 1, 0) },
      onNextPage: () => {},
      onBlockChange: () => {},
    };
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="mypage-blocked-users-section"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-blocked-users@example.com',
          handle: 'visualqa-viewer',
          id: 900011,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-edit-mode': (context) => {
    if (context.componentId !== 'src/components/mypage/DiaryEditModeRuntime.tsx#DiaryEditModeRuntime') {
      throw new Error('mypage.diary-edit-mode only supports DiaryEditModeRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.diary-edit-mode supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.diary-edit-mode only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      attended: 'attended',
      editing: 'editing',
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      photos: 'photos',
      'saving': 'saving',
      scheduled: 'scheduled',
      'seat-dialog': 'seat-dialog',
      'ticket-verified': 'ticket-verified',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.diary-edit-mode default state does not accept interaction targets');
    }
    const allowedTargets = data === 'attended'
      ? ['scheduled-type', 'winning-win', 'save']
      : data === 'editing'
        ? ['cancel']
        : data === 'seat-dialog'
          ? ['seat-skip']
          : [];
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA diary edit target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isScheduled = data === 'scheduled';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const formData: DiaryFormData = {
      type: isScheduled ? 'scheduled' : 'attended',
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: isScheduled ? '' : 'WIN',
      gameId: data === 'empty' ? 0 : 20260920,
      memo: isPressure
        ? data === 'unbroken-token'
          ? `DIARY-${'UNBROKEN'.repeat(34)}`
          : '모바일 화면에서도 편집 필드와 저장 영역이 서로 밀어내지 않고 자연스럽게 줄바꿈되는지 확인하는 긴 직관 기록 메모입니다.'
        : '로컬 모바일 정합성 검증용 직관 기록입니다.',
      photos: data === 'photos'
        ? [validVisualQaImage, validVisualQaImage]
        : data === 'maximum-supported'
          ? Array.from({ length: 5 }, () => validVisualQaImage)
          : [],
      photoStoragePaths: [],
      photoFiles: [] as DiaryPhotoFile[],
      section: isPressure ? `1루-${'X'.repeat(42)}` : '1루 응원석',
      block: '101블록',
      seatRow: '5열',
      seatNumber: '13번',
      ticketVerificationToken: data === 'ticket-verified' ? 'visual-qa-ticket-token' : undefined,
      ticketVerified: data === 'ticket-verified',
    };
    const selectedDiary: DiaryEntry | undefined = data === 'editing'
      ? {
        id: 77,
        date: '2026-09-20',
        type: 'attended',
        emoji: '⚾',
        emojiName: '즐거움',
        winningName: 'WIN',
        gameId: 20260920,
        memo: formData.memo,
        photos: formData.photos,
        team: 'LG 트윈스',
        stadium: '잠실야구장',
        ticketVerified: true,
      }
      : undefined;
    const availableGames: DiaryGame[] = data === 'empty'
      ? []
      : [{
        id: 20260920,
        homeTeam: 'LG 트윈스',
        awayTeam: 'KT 위즈',
        stadium: '잠실야구장',
        score: data === 'attended' || data === 'editing' ? '4-2' : undefined,
        date: '2026-09-20',
      }];
    const candidates: SeatViewCandidate[] = data === 'seat-dialog'
      ? [{
        id: 1,
        storagePath: 'visual-qa/seat-view-1.webp',
        previewUrl: validVisualQaImage,
        sourceType: 'DIARY_UPLOAD',
        aiSuggestedLabel: 'SEAT_VIEW',
        aiConfidence: 0.96,
        shareEligible: true,
      }, {
        id: 2,
        storagePath: 'visual-qa/ticket-2.webp',
        previewUrl: validVisualQaImage,
        sourceType: 'TICKET_SCAN',
        aiSuggestedLabel: 'TICKET',
        aiConfidence: 0.88,
        shareEligible: false,
      }]
      : [];
    const saveMutation = {
      isPending: data === 'saving',
    } as unknown as UseMutationResult<unknown, Error, SaveDiaryRequest>;
    const updateMutation = {
      isPending: data === 'saving',
    } as unknown as UseMutationResult<unknown, Error, { id: number; data: SaveDiaryRequest }>;
    const props: DiaryEditModeRuntimeProps = {
      diaryForm: formData,
      updateForm: () => {},
      handlePhotoUpload: () => {},
      removePhoto: () => {},
      availableGames,
      selectedDiary,
      setIsEditMode: () => {},
      handleDateSelect: () => {},
      selectedDate: new Date(2026, 8, 20, 12, 0, 0),
      handleSaveDiary: () => {},
      saveMutation,
      updateMutation,
      seatViewSelectionState: {
        open: data === 'seat-dialog',
        diaryId: data === 'seat-dialog' ? 77 : null,
        candidates,
        selectedIds: data === 'seat-dialog' ? [1] : [],
        submitting: false,
      },
      toggleSeatViewCandidate: () => {},
      handleSeatViewSelectionConfirm: () => {},
      handleSeatViewSelectionSkip: () => {},
    };
    return {
      props,
      captureSelector: '[data-testid="diary-edit-runtime-ready"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.profile-edit-section': (context) => {
    if (context.componentId !== 'src/components/mypage/ProfileEditSection.tsx#ProfileEditSection') {
      throw new Error('mypage.profile-edit-section only supports ProfileEditSection');
    }
    if (Object.keys(context.states).length > 0) {
      throw new Error('mypage.profile-edit-section does not accept state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('mypage.profile-edit-section only supports its phase variant');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    return {
      props: {
        profileImage: null,
        name: '시각 검증 사용자',
        email: 'visual-qa@example.test',
        savedFavoriteTeam: 'LG',
        onCancel: () => {},
        onSave: () => {},
        visualQaPhase: phase,
        visualQaRuntimeOverride: phase === 'resolved'
          ? createElement(
            'div',
            {
              className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
              'data-testid': 'profile-edit-section-runtime-probe',
            },
            'ProfileEditSection 위임 경계가 준비되었습니다.',
          )
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-vqa-harness-surface]'
        : '[data-testid="profile-edit-section-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-0 shadow-none',
      theme: 'light',
    };
  },
  'mypage.profile-edit-section-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/ProfileEditSectionRuntime.tsx#ProfileEditSection') {
      throw new Error('mypage.profile-edit-section-runtime only supports ProfileEditSectionRuntime');
    }
    if (Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('mypage.profile-edit-section-runtime only supports its phase variant');
    }
    const phase = resolveDeclaredVariant<'fallback' | 'resolved'>(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const props: ProfileEditSectionRuntimeProps = {
      profileImage: null,
      name: '시각 검증 사용자',
      email: 'visual-qa@example.test',
      savedFavoriteTeam: 'LG',
      initialBio: 'KBO 직관 기록을 남기는 팬입니다.',
      userRole: 'ROLE_USER',
      userProvider: 'LOCAL',
      onCancel: () => {},
      onSave: () => {},
      activeSection: 'profile',
      hasPassword: true,
      visualQaPhase: phase,
    };
    return {
      props,
      captureSelector: phase === 'fallback'
        ? '[data-testid="profile-edit-section-runtime-fallback"]'
        : '[data-testid="profile-edit-section-runtime"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-0 shadow-none',
      theme: 'light',
    };
  },
  'mypage.profile-edit-profile-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/ProfileEditProfileRuntime.tsx#ProfileEditProfileRuntime') {
      throw new Error('mypage.profile-edit-profile-runtime only supports ProfileEditProfileRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('mypage.profile-edit-profile-runtime supports only data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.profile-edit-profile-runtime only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      changed: 'changed',
      'long-korean': 'long-korean',
      'nickname-available': 'nickname-available',
      'nickname-checking': 'nickname-checking',
      'nickname-taken': 'nickname-taken',
      pristine: 'pristine',
      saving: 'saving',
      'validation-error': 'validation-error',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValueFromMap(context, 'permissions', { user: 'user' });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    const allowedTargets = data === 'changed' || data === 'nickname-available'
      ? ['save']
      : [];
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.profile-edit-profile-runtime default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA profile edit target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const nicknameCheckState: NicknameCheckState = data === 'nickname-available'
      ? 'available'
      : data === 'nickname-checking'
        ? 'checking'
        : data === 'nickname-taken'
          ? 'taken'
          : 'idle';
    const name = isPressure
      ? data === 'unbroken-token' ? `USER-${'UNBROKEN'.repeat(24)}` : '모바일 설정 화면 긴 사용자 이름 검증'
      : data === 'nickname-available' || data === 'nickname-taken' ? '검증팬' : '시각 검증 사용자';
    const props: ProfileEditProfileRuntimeProps = {
      name,
      setName: () => {},
      email: 'visual-qa@example.test',
      bio: isPressure
        ? data === 'unbroken-token'
          ? `BIO-${'UNBROKEN'.repeat(50)}`
          : '모바일 프로필 편집에서 긴 한국어 자기소개가 카드 폭을 넘지 않고 저장 영역을 밀어내지 않는지 확인하는 로컬 fixture입니다.'
        : 'KBO 직관 기록을 남기는 팬입니다.',
      setBio: () => {},
      userRole: 'ROLE_USER',
      editingFavoriteTeam: 'LG',
      selectableTeamIds: ['없음', 'LG', 'KT', 'SSG', '두산'],
      isDesktop: false,
      isLoading: data === 'saving',
      fieldErrors: data === 'validation-error' ? { name: '이름은 2자 이상 입력해주세요.', bio: '자기소개를 확인해주세요.' } : {},
      nicknameCheckState,
      nicknameCheckMessage: data === 'nickname-available'
        ? '사용 가능한 닉네임입니다.'
        : data === 'nickname-taken'
          ? '이미 사용 중인 닉네임입니다.'
          : data === 'nickname-checking'
            ? '닉네임을 확인하고 있습니다...'
            : null,
      saveAttempted: data === 'validation-error',
      hasValidationErrors: data === 'validation-error',
      hasChanges: data !== 'pristine',
      canSubmit: data === 'changed' || data === 'nickname-available',
      lastSavedAt: null,
      saveMessage: null,
      showTeamTest: false,
      setShowTeamTest: () => {},
      handleSave: () => {},
      handleCancelRequest: () => {},
      handleTeamSelect: () => {},
    };
    return {
      props,
      captureSelector: '[data-testid="profile-edit-profile-runtime"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.view-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/MyPageViewRuntime.tsx#MyPageViewRuntime') {
      throw new Error('mypage.view-runtime only supports MyPageViewRuntime');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.view-runtime only supports its data state axis');
    }
    if (Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('mypage.view-runtime only supports phase and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      accountSettings: 'accountSettings',
      alerts: 'alerts',
      badges: 'badges',
      blockedUsers: 'blockedUsers',
      changePassword: 'changePassword',
      cheerPosts: 'cheerPosts',
      diary: 'diary',
      diaryEditor: 'diaryEditor',
      editProfile: 'editProfile',
      mateHistory: 'mateHistory',
      settings: 'settings',
      stats: 'stats',
    }) as ViewMode;
    const phase = resolveDeclaredVariant<'fallback' | 'resolved'>(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const props: MyPageViewRuntimeProps = {
      viewMode: data,
      profileImage: null,
      name: '시각 검증 사용자',
      email: 'visual-qa@example.test',
      savedFavoriteTeam: 'LG',
      cheerPoints: 120,
      userRole: 'USER',
      userProvider: 'local',
      initialBio: null,
      hasPassword: true,
      selectedDiaryDate: '2026-09-20',
      onSetViewMode: () => {},
      onProfileUpdated: () => {},
      onOpenTicketUploadModal: () => {},
      visualQaPhase: phase,
      visualQaRuntimeOverride: phase === 'resolved'
        ? createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'mypage-view-runtime-probe',
          },
          `MyPageViewRuntime ${data} 위임 경계가 준비되었습니다.`,
        )
        : undefined,
    };
    return {
      props,
      captureSelector: phase === 'fallback'
        ? '[data-vqa-harness-surface]'
        : '[data-testid="mypage-view-runtime-probe"]',
      initialPathname: `/mypage?view=${data}`,
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.season-timeline-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/MyPageSeasonTimelineRuntime.tsx#MyPageSeasonTimelineRuntime') {
      throw new Error('mypage.season-timeline-runtime only supports MyPageSeasonTimelineRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.season-timeline-runtime supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.season-timeline-runtime only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      photos: 'photos',
      populated: 'populated',
      scheduled: 'scheduled',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    const hasEntries = data !== 'empty';
    const allowedTargets = hasEntries ? ['edit-entry'] : ['empty-write'];
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.season-timeline-runtime default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA season timeline target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const makeEntry = (id: number, date: string): DiaryEntry => ({
      id,
      date,
      type: data === 'scheduled' ? 'scheduled' : 'attended',
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: data === 'scheduled' ? null : 'WIN',
      gameId: 20260920,
      memo: isPressure
        ? data === 'unbroken-token'
          ? `TIMELINE-${'UNBROKEN'.repeat(42)}`
          : '모바일 시즌 타임라인에서 긴 한국어 메모가 티켓 카드와 사진 영역을 밀어내지 않는지 확인하는 로컬 fixture입니다.'
        : '시즌 타임라인 직관 기록입니다.',
      photos: data === 'photos' || data === 'maximum-supported'
        ? [validVisualQaImage, validVisualQaImage]
        : [],
      photoStoragePaths: [],
      team: isPressure ? `긴 응원팀 이름 ${'X'.repeat(26)}` : 'LG 트윈스 vs KT 위즈',
      stadium: '잠실야구장',
      section: '1루 일반석',
      block: 'A',
      seatRow: '3',
      seatNumber: '12',
      gameScope: 'home',
      ticketVerified: true,
    });
    const entries: DiaryEntry[] = data === 'empty'
      ? []
      : data === 'maximum-supported'
        ? Array.from({ length: 10 }, (_, index) => makeEntry(401 + index, `2026-09-${String(20 - (index % 9)).padStart(2, '0')}`))
        : [makeEntry(401, '2026-09-20')];
    const props = {
      entries,
      scopeLabel: data === 'scheduled' ? '전체' : '홈',
      flashingEntryId: null,
      onOpenDiaryEditor: () => {},
    } satisfies ComponentProps<typeof MyPageSeasonTimelineRuntimeComponent>;
    return {
      props,
      captureSelector: hasEntries ? '[aria-label="2026년 9월 기록"]' : '.mypage-season-empty',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.season-log-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/MyPageSeasonLogRuntime.tsx#MyPageSeasonLogRuntime') {
      throw new Error('mypage.season-log-runtime only supports MyPageSeasonLogRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.season-log-runtime supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.season-log-runtime only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      scheduled: 'scheduled',
      scoped: 'scoped',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    const dataWithEntries = ['long-korean', 'maximum-supported', 'populated', 'scheduled', 'scoped', 'unbroken-token'];
    const allowedTargets = data === 'loading'
      ? []
      : ['ticket', 'write', ...(dataWithEntries.includes(data) ? ['result-filter', 'edit-entry'] : []), ...(data === 'scoped' ? ['home-scope'] : [])];
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.season-log-runtime default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA season log target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const makeEntry = (id: number, date: string, overrides: Partial<DiaryEntry> = {}): DiaryEntry => ({
      id,
      date,
      type: 'attended',
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: id % 3 === 0 ? 'DRAW' : id % 3 === 1 ? 'WIN' : 'LOSE',
      gameId: 20260920,
      memo: isPressure
        ? data === 'unbroken-token'
          ? `SEASON-${'UNBROKEN'.repeat(40)}`
          : '모바일 시즌 로그에서 긴 한국어 기록이 히트맵과 티켓 카드 너비를 넘지 않고 줄바꿈되는지 확인하는 로컬 fixture입니다.'
        : '시즌 로그 모바일 직관 기록입니다.',
      photos: data === 'maximum-supported' ? [validVisualQaImage, validVisualQaImage] : [],
      photoStoragePaths: [],
      team: isPressure ? `모바일 상대팀 ${'X'.repeat(28)}` : id % 2 === 0 ? 'KT 위즈' : 'LG 트윈스',
      stadium: '잠실야구장',
      section: '1루 일반석',
      block: 'A',
      seatRow: '3',
      seatNumber: '12',
      gameScope: 'home',
      ticketVerified: true,
      ...overrides,
    });
    const entries: DiaryEntry[] = data === 'empty' || data === 'loading'
      ? []
      : data === 'maximum-supported'
        ? Array.from({ length: 16 }, (_, index) => makeEntry(300 + index, `2026-${String((index % 8) + 3).padStart(2, '0')}-${String((index % 20) + 1).padStart(2, '0')}`, {
          gameScope: index % 2 === 0 ? 'home' : 'away',
        }))
        : data === 'scheduled'
          ? [makeEntry(301, '2026-09-20', { type: 'scheduled', winningName: null })]
          : data === 'scoped'
            ? [
              makeEntry(301, '2026-09-20', { gameScope: 'home', winningName: 'WIN' }),
              makeEntry(302, '2026-09-21', { gameScope: 'away', winningName: 'DRAW' }),
              makeEntry(303, '2026-09-22', { gameScope: 'neutral', winningName: 'LOSE' }),
            ]
            : [
              makeEntry(301, '2026-09-20', { winningName: 'WIN' }),
              makeEntry(302, '2026-09-21', { winningName: 'DRAW' }),
              makeEntry(303, '2026-09-22', { winningName: 'LOSE' }),
            ];
    const createScopedStats = (scopeEntries: DiaryEntry[]): DiaryScopedStatistics => {
      const attended = scopeEntries.filter((entry) => entry.type === 'attended');
      const totalWins = attended.filter((entry) => entry.winningName === 'WIN').length;
      const totalDraws = attended.filter((entry) => entry.winningName === 'DRAW').length;
      const totalLosses = attended.filter((entry) => entry.winningName === 'LOSE').length;
      const decisionCount = totalWins + totalDraws + totalLosses;
      return {
        totalCount: attended.length,
        totalWins,
        totalDraws,
        totalLosses,
        winRate: decisionCount > 0 ? Math.round((totalWins / decisionCount) * 1000) / 10 : 0,
        mostVisitedStadium: attended.length > 0 ? '잠실야구장' : null,
        mostVisitedCount: attended.length,
        monthlyVisitCounts: { '9': attended.length },
        stadiumVisitCounts: { 잠실야구장: attended.length },
        homeVisitCount: attended.filter((entry) => entry.gameScope === 'home').length,
        awayVisitCount: attended.filter((entry) => entry.gameScope === 'away').length,
        scheduledCount: scopeEntries.filter((entry) => entry.type === 'scheduled').length,
        emojiCounts: { 즐거움: attended.length },
        opponentWinRates: {},
      };
    };
    const allStats = createScopedStats(entries);
    const statistics: DiaryStatistics = {
      ...allStats,
      monthlyCount: allStats.totalCount,
      yearlyCount: allStats.totalCount,
      yearlyWins: allStats.totalWins,
      yearlyWinRate: allStats.winRate,
      happiestMonth: allStats.totalCount > 0 ? '9월' : null,
      happiestCount: allStats.totalCount,
      firstDiaryDate: entries[0]?.date ?? null,
      cheerPostCount: 2,
      mateParticipationCount: 1,
      currentWinStreak: 1,
      longestWinStreak: 3,
      currentLossStreak: 0,
      opponentWinRates: {},
      bestOpponent: 'KT 위즈',
      worstOpponent: '두산 베어스',
      dayOfWeekStats: {},
      luckyDay: '토요일',
      earnedBadges: ['FIRST_GAME'],
      scopedStatistics: data === 'scoped'
        ? {
          all: allStats,
          home: createScopedStats(entries.filter((entry) => entry.gameScope === 'home')),
          away: createScopedStats(entries.filter((entry) => entry.gameScope === 'away')),
        }
        : undefined,
    };
    const visualQaStateOverride: DiaryStatisticsVisualQaStateOverride = {
      diaryEntries: entries,
      statistics,
      isLoading: data === 'loading',
    };
    return {
      props: {
        profileImage: null,
        name: '시각 검증 사용자',
        onOpenDiaryEditor: () => {},
        onOpenTicketUploadModal: () => {},
        visualQaStateOverride,
      },
      captureSelector: data === 'loading'
        ? '[aria-label="시즌 로그 로딩"]'
        : '[data-screen-label="시즌 로그"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-view-runtime': (context) => {
    if (context.componentId !== 'src/components/mypage/DiaryformRuntime.tsx#DiaryViewSection') {
      throw new Error('mypage.diary-view-runtime only supports DiaryViewSection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.diary-view-runtime supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.diary-view-runtime only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      attended: 'attended',
      editing: 'editing',
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      photos: 'photos',
      scheduled: 'scheduled',
      'seat-dialog': 'seat-dialog',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    const allowedTargets = data === 'seat-dialog'
      ? []
      : ['next-week', 'prev-week', ...(data === 'empty' ? ['first-day'] : [])];
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.diary-view-runtime default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA diary runtime target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const date = '2026-09-20';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const photos = data === 'photos' || data === 'maximum-supported'
      ? Array.from({ length: data === 'maximum-supported' ? 8 : 4 }, () => validVisualQaImage)
      : [];
    const diaryForm: DiaryFormData = {
      type: data === 'scheduled' ? 'scheduled' : 'attended',
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: data === 'scheduled' ? null : 'WIN',
      gameId: 20260920,
      memo: isPressure
        ? data === 'unbroken-token'
          ? `RUNTIME-${'UNBROKEN'.repeat(42)}`
          : '모바일 다이어리 런타임에서 긴 한국어 기록이 달력과 상세 영역을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
        : '모바일 다이어리 런타임 직관 기록입니다.',
      photos,
      photoStoragePaths: photos,
      photoFiles: [],
      section: '1루 일반석',
      block: 'A',
      seatRow: '3',
      seatNumber: '12',
      ticketVerified: data === 'attended' || data === 'photos' || data === 'maximum-supported',
    };
    const selectedDiary: DiaryEntry | undefined = data === 'empty'
      ? undefined
      : {
        id: 91,
        date,
        type: data === 'scheduled' ? 'scheduled' : 'attended',
        emoji: validVisualQaImage,
        emojiName: diaryForm.emojiName,
        winningName: diaryForm.winningName,
        gameId: diaryForm.gameId,
        memo: diaryForm.memo,
        photos,
        photoStoragePaths: photos,
        team: isPressure ? `모바일 런타임 응원팀 ${'X'.repeat(30)}` : 'LG 트윈스 vs KT 위즈',
        stadium: isPressure ? `구장-${'Y'.repeat(56)}` : '잠실야구장',
        section: diaryForm.section,
        block: diaryForm.block,
        seatRow: diaryForm.seatRow,
        seatNumber: diaryForm.seatNumber,
        ticketVerified: diaryForm.ticketVerified,
      };
    const diaryEntries: DiaryEntry[] = data === 'maximum-supported'
      ? Array.from({ length: 7 }, (_, index) => ({
        ...selectedDiary!,
        id: 91 + index,
        date: `2026-09-${String(20 + index).padStart(2, '0')}`,
      }))
      : selectedDiary
        ? [selectedDiary]
        : [];
    const availableGames: DiaryGame[] = [{
      id: diaryForm.gameId,
      homeTeam: 'LG 트윈스',
      awayTeam: 'KT 위즈',
      stadium: '잠실야구장',
      score: '4-2',
      date,
    }];
    const visualQaStateOverride: DiaryViewVisualQaStateOverride = {
      selectedDate: new Date(2026, 8, 20, 12, 0, 0),
      currentMonth: new Date(2026, 8, 20, 12, 0, 0),
      isEditMode: data === 'empty' || data === 'editing' || data === 'seat-dialog',
      selectedDiary,
      availableGames,
      diaryEntries,
      diaryForm,
      seatViewSelectionState: {
        open: data === 'seat-dialog',
        diaryId: data === 'seat-dialog' ? 91 : null,
        candidates: [],
        selectedIds: [],
        submitting: false,
      },
    };
    return {
      props: { visualQaStateOverride } satisfies DiaryViewSectionProps,
      captureSelector: '[data-testid="diary-editor-calendar-card"]',
      initialPathname: '/mypage?view=diary',
      surfaceClassName: 'block min-h-0 w-full max-w-5xl overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-view-section': (context) => {
    if (context.componentId !== 'src/components/mypage/Diaryform.tsx#DiaryViewSection') {
      throw new Error('mypage.diary-view-section only supports DiaryViewSection');
    }
    if (Object.keys(context.states).length > 0 || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('mypage.diary-view-section only supports its phase variant');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    return {
      props: {
        visualQaPhase: phase,
        visualQaRuntimeOverride: phase === 'resolved'
          ? createElement(
            'div',
            {
              className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
              'data-testid': 'diary-view-section-runtime-probe',
            },
            'DiaryformRuntime 위임 경계가 준비되었습니다.',
          )
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-vqa-harness-surface]'
        : '[data-testid="diary-view-section-runtime-probe"]',
      initialPathname: '/mypage?view=diary',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-background p-0 shadow-none',
      theme: 'light',
    };
  },
  'mypage.diary-read-mode': (context) => {
    if (context.componentId !== 'src/components/mypage/DiaryformRuntime.tsx#DiaryReadMode') {
      throw new Error('mypage.diary-read-mode only supports DiaryReadMode');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.diary-read-mode supports only data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.diary-read-mode only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'delete-pending': 'delete-pending',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      photos: 'photos',
      'share-pending': 'share-pending',
      single: 'single',
      'ticket-verified': 'ticket-verified',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('mypage.diary-read-mode default state does not accept interaction targets');
    }
    const shareEnabled = ['maximum-supported', 'photos', 'ticket-verified'].includes(data);
    const allowedTargets = data === 'single'
      ? ['delete', 'edit']
      : shareEnabled
        ? ['share']
        : [];
    if (interaction === 'click' && !allowedTargets.includes(target ?? '')) {
      throw new Error(`지원하지 않는 Visual QA diary read target: ${target ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const photos = data === 'photos'
      ? [validVisualQaImage, validVisualQaImage]
      : data === 'maximum-supported'
        ? Array.from({ length: 8 }, () => validVisualQaImage)
        : [];
    const diaryForm: DiaryFormData = {
      type: 'attended',
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: 'WIN',
      gameId: 20260920,
      memo: isPressure
        ? data === 'unbroken-token'
          ? `READ-MODE-${'UNBROKEN'.repeat(38)}`
          : '모바일 읽기 화면에서 긴 한국어 직관 메모가 경기 정보와 액션 버튼을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
        : '오늘의 직관 기록을 모바일에서 확인합니다.',
      photos,
      photoStoragePaths: [],
      photoFiles: [],
      ticketVerified: shareEnabled,
    };
    const selectedDiary: DiaryEntry | undefined = data === 'empty'
      ? undefined
      : {
        id: 81,
        date: '2026-09-20',
        type: 'attended',
        emoji: '⚾',
        emojiName: '즐거움',
        winningName: 'WIN',
        gameId: 20260920,
        memo: diaryForm.memo,
        photos,
        team: isPressure ? `모바일 줄바꿈 검증 응원팀 ${'X'.repeat(30)}` : 'LG 트윈스',
        stadium: isPressure ? `구장-${'Y'.repeat(56)}` : '잠실야구장',
        ticketVerified: shareEnabled,
      };
    const deleteMutation = {
      isPending: data === 'delete-pending',
    } as unknown as DiaryReadModeProps['deleteMutation'];
    const props: DiaryReadModeProps = {
      diaryForm,
      selectedDiary,
      setIsEditMode: () => {},
      handleDeleteDiary: () => {},
      deleteMutation,
      onShareToCheer: () => {},
      isShareToCheerPending: data === 'share-pending',
    };
    return {
      props,
      captureSelector: '[data-testid="diary-read-mode"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-season-report-card': (context) => {
    if (context.componentId !== 'src/components/mypage/DiarySeasonReportCard.tsx#DiarySeasonReportCard') {
      throw new Error('mypage.diary-season-report-card only supports DiarySeasonReportCard');
    }
    const data = requireStateValueFromMap(context, 'data', { single: 'single' });
    return {
      props: {},
      // 카드가 읽는 조회를 미리 채워 요청 없이 렌더링한다.
      queryData: [{
        queryKey: [...PRIVATE_QUERY_KEYS.diaryStatistics(getViewerQueryScope()), 'season-report'],
        data: buildVisualQaSeasonReport(data as 'single'),
      }],
      captureSelector: '[data-testid="diary-season-report-card"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-background p-0 shadow-none',
      theme: resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' }),
    };
  },
  'mypage.diary-season-report-view': (context) => {
    if (context.componentId !== 'src/components/mypage/DiarySeasonReportCard.tsx#DiarySeasonReportView') {
      throw new Error('mypage.diary-season-report-view only supports DiarySeasonReportView');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
    });
    return {
      props: { report: buildVisualQaSeasonReport(data as 'empty' | 'single' | 'long-korean') },
      captureSelector: '[data-testid="diary-season-report-card"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-background p-0 shadow-none',
      theme: resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' }),
    };
  },
  'mypage.badge-showcase': (context) => {
    if (context.componentId !== 'src/components/mypage/BadgeShowcase.tsx#BadgeShowcase') {
      throw new Error('mypage.badge-showcase only supports BadgeShowcase');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.badge-showcase only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.badge-showcase only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      full: 'full',
      partial: 'partial',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        earnedBadges: data === 'empty'
          ? []
          : data === 'partial'
            ? ['ticket', 'sparkles']
            : ['ticket', 'flame', 'map-pin', 'sparkles', 'crown'],
      },
      captureSelector: '[data-testid="mypage-badge-showcase"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-charts-section': (context) => {
    if (context.componentId !== 'src/components/mypage/DiaryChartsSection.tsx#DiaryChartsSection') {
      throw new Error('mypage.diary-charts-section only supports DiaryChartsSection');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.diary-charts-section only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.diary-charts-section only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMaximum = data === 'maximum-supported';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const opponentStats = data === 'empty'
      ? {}
      : Object.fromEntries(Array.from({ length: data === 'populated' ? 3 : 8 }, (_, index) => [
        data === 'unbroken-token'
          ? `OPPONENT-${'X'.repeat(72)}-${index}`
          : data === 'long-korean'
            ? `모바일 화면에서 줄바꿈되는 긴 상대팀 이름 ${index + 1}`
            : `상대팀 ${index + 1}`,
        {
          wins: isMaximum ? Number.MAX_SAFE_INTEGER - index : 18 - index,
          losses: isMaximum ? index : index + 2,
          draws: isMaximum ? 0 : index % 2,
          winRate: isMaximum ? 99.9 : 72.5 - index * 8.5,
        },
      ]));
    const dayOfWeekStats = data === 'empty'
      ? {}
      : Object.fromEntries(['월', '화', '수', '목', '금', '토', '일'].map((day, index) => [
        day,
        {
          count: isMaximum ? Number.MAX_SAFE_INTEGER - index : 8 + index,
          wins: isMaximum ? Number.MAX_SAFE_INTEGER - index - 1 : 4 + index,
          winRate: isPressure ? 52.4 + index * 5.2 : 81.5 - index * 4.1,
        },
      ]));
    const statistics = {
      totalCount: data === 'empty' ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 42,
      totalWins: data === 'empty' ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER - 2 : 24,
      totalLosses: data === 'empty' ? 0 : isMaximum ? 1 : 12,
      totalDraws: data === 'empty' ? 0 : isMaximum ? 0 : 6,
      winRate: data === 'empty' ? 0 : isMaximum ? 99.9 : 57.1,
      monthlyCount: data === 'empty' ? 0 : 12,
      yearlyCount: data === 'empty' ? 0 : 42,
      yearlyWins: data === 'empty' ? 0 : 24,
      yearlyWinRate: data === 'empty' ? 0 : 57.1,
      mostVisitedStadium: data === 'empty' ? null : isPressure ? `구장-${'Y'.repeat(48)}` : '잠실야구장',
      mostVisitedCount: data === 'empty' ? 0 : 8,
      happiestMonth: data === 'empty' ? null : '9월',
      happiestCount: data === 'empty' ? 0 : 6,
      firstDiaryDate: data === 'empty' ? null : '2026-03-01',
      cheerPostCount: data === 'empty' ? 0 : 9,
      mateParticipationCount: data === 'empty' ? 0 : 3,
      currentWinStreak: data === 'empty' ? 0 : 4,
      longestWinStreak: data === 'empty' ? 0 : 9,
      currentLossStreak: data === 'empty' ? 0 : 1,
      opponentWinRates: opponentStats,
      bestOpponent: data === 'empty' ? '' : '상대팀 1',
      worstOpponent: data === 'empty' ? '' : '상대팀 3',
      dayOfWeekStats,
      luckyDay: data === 'empty' ? '' : '월',
      earnedBadges: data === 'empty' ? [] : ['ticket', 'sparkles'],
    };
    const monthlyData = data === 'empty'
      ? []
      : data === 'populated'
        ? [{ month: '7월', count: 3 }, { month: '8월', count: 5 }, { month: '9월', count: 4 }]
        : data === 'long-korean'
          ? [
            { month: '2026년 정규시즌 09월', count: 12 },
            { month: '2026년 포스트시즌 10월', count: 8 },
            { month: '2027년 스프링캠프 02월', count: 5 },
          ]
          : [{ month: `MONTH-${'X'.repeat(96)}`, count: isMaximum ? Number.MAX_SAFE_INTEGER : 123456789 }];
    return {
      props: { statistics, monthlyData },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[1120px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.diary-statistics': (context) => {
    if (context.componentId !== 'src/components/mypage/Diarystatistics.tsx#DiaryStatistics') {
      throw new Error('mypage.diary-statistics only supports DiaryStatistics');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.diary-statistics only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.diary-statistics only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMaximum = data === 'maximum-supported';
    const isPressure = data === 'long-korean' || data === 'unbroken-token';
    const isUnavailable = data === 'empty' || data === 'loading' || data === 'error-503';
    const opponentWinRates = isUnavailable
      ? {}
      : Object.fromEntries(Array.from({ length: isMaximum ? 6 : 4 }, (_, index) => [
        isPressure
          ? `${data === 'unbroken-token' ? 'OPPONENT-' : '긴 이름의 상대팀 '}${'X'.repeat(data === 'unbroken-token' ? 56 : 0)}${index + 1}`
          : `상대팀 ${index + 1}`,
        {
          wins: isMaximum ? Number.MAX_SAFE_INTEGER - index : 18 - index,
          losses: isMaximum ? index : index + 2,
          draws: isMaximum ? 0 : index % 2,
          winRate: isMaximum ? 99.9 : 72.5 - index * 8.5,
        },
      ]));
    const dayOfWeekStats = isUnavailable
      ? {}
      : Object.fromEntries(['월', '화', '수', '목', '금', '토', '일'].map((day, index) => [
        day,
        {
          count: isMaximum ? Number.MAX_SAFE_INTEGER - index : 8 + index,
          wins: isMaximum ? Number.MAX_SAFE_INTEGER - index - 1 : 4 + index,
          winRate: isPressure ? 52.4 + index * 5.2 : 81.5 - index * 4.1,
        },
      ]));
    const statistics = {
      totalCount: isUnavailable ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 42,
      totalWins: isUnavailable ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER - 2 : 24,
      totalLosses: isUnavailable ? 0 : isMaximum ? 1 : 12,
      totalDraws: isUnavailable ? 0 : isMaximum ? 0 : 6,
      winRate: isUnavailable ? 0 : isMaximum ? 99.9 : 57.1,
      monthlyCount: isUnavailable ? 0 : 12,
      yearlyCount: isUnavailable ? 0 : 42,
      yearlyWins: isUnavailable ? 0 : 24,
      yearlyWinRate: isUnavailable ? 0 : 57.1,
      mostVisitedStadium: isUnavailable ? null : isPressure ? `구장-${'Y'.repeat(40)}` : '잠실야구장',
      mostVisitedCount: isUnavailable ? 0 : 8,
      monthlyVisitCounts: isUnavailable
        ? {}
        : Object.fromEntries([3, 4, 5, 6, 7, 8, 9, 10].map((month, index) => [
          String(month), isMaximum ? Number.MAX_SAFE_INTEGER - index : index + 1,
        ])),
      stadiumVisitCounts: isUnavailable
        ? {}
        : Object.fromEntries(['잠실야구장', '고척스카이돔', '문학야구장', '수원KT위즈파크'].map((stadium, index) => [
          isPressure ? `${stadium}-${'Z'.repeat(24)}` : stadium,
          isMaximum ? Number.MAX_SAFE_INTEGER - index : 8 - index,
        ])),
      homeVisitCount: isUnavailable ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER : 24,
      awayVisitCount: isUnavailable ? 0 : isMaximum ? Number.MAX_SAFE_INTEGER - 1 : 18,
      scheduledCount: isUnavailable ? 0 : 2,
      happiestMonth: isUnavailable ? null : '9월',
      happiestCount: isUnavailable ? 0 : 6,
      firstDiaryDate: isUnavailable ? null : '2026-03-01',
      cheerPostCount: isUnavailable ? 0 : 9,
      mateParticipationCount: isUnavailable ? 0 : 3,
      currentWinStreak: isUnavailable ? 0 : 4,
      longestWinStreak: isUnavailable ? 0 : 9,
      currentLossStreak: isUnavailable ? 0 : 1,
      opponentWinRates,
      bestOpponent: isUnavailable ? '' : '상대팀 1',
      worstOpponent: isUnavailable ? '' : '상대팀 4',
      dayOfWeekStats,
      luckyDay: isUnavailable ? '' : '월',
      earnedBadges: isUnavailable ? [] : ['ticket', 'sparkles'],
      emojiCounts: isUnavailable ? {} : { 즐거움: 8, 최고: 5, 분노: 2 },
    };
    const diaryEntries = isUnavailable ? [] : [{
      id: 1,
      date: '2026-09-20',
      type: 'attended' as const,
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: 'WIN' as const,
      gameId: 1,
      memo: isPressure ? `모바일에서 줄바꿈을 확인하는 긴 관람 메모 ${'M'.repeat(64)}` : '즐거운 직관 기록',
      photos: [],
      team: '두산 베어스',
      stadium: '잠실야구장',
    }];
    const emojiStats = isUnavailable
      ? []
      : [
        { name: '즐거움', emoji: '⚾', count: isMaximum ? Number.MAX_SAFE_INTEGER : 8 },
        { name: '최고', emoji: '🔥', count: isMaximum ? Number.MAX_SAFE_INTEGER - 1 : 5 },
        { name: '분노', emoji: '😡', count: isMaximum ? Number.MAX_SAFE_INTEGER - 2 : 2 },
      ];
    return {
      props: {
        cheerPoints: isMaximum ? Number.MAX_SAFE_INTEGER : 1280,
        visualQaStateOverride: {
          statistics,
          emojiStats,
          diaryEntries,
          isLoading: data === 'loading',
          isError: data === 'error-503',
        },
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[1120px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.stadium-visit-list': (context) => {
    if (context.componentId !== 'src/components/mypage/StadiumVisitList.tsx#StadiumVisitList') {
      throw new Error('mypage.stadium-visit-list only supports StadiumVisitList');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('mypage.stadium-visit-list only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.stadium-visit-list only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const entryCount = data === 'empty'
      ? 0
      : data === 'single'
        ? 1
        : data === 'maximum-supported'
          ? 48
          : data === 'populated'
            ? 12
            : 8;
    const stadiumNames = data === 'unbroken-token'
      ? [
        `STADIUM-${'X'.repeat(76)}-A`,
        `STADIUM-${'Y'.repeat(76)}-B`,
        `STADIUM-${'Z'.repeat(76)}-C`,
      ]
      : data === 'long-korean'
        ? [
          '긴 이름의 홈 구장 · 모바일 줄바꿈 검증 A',
          '긴 이름의 원정 구장 · 모바일 줄바꿈 검증 B',
          '긴 이름의 특별 좌석 구장 · 모바일 줄바꿈 검증 C',
        ]
        : ['잠실야구장', '고척스카이돔', '인천SSG랜더스필드', '수원KT위즈파크'];
    const entries = Array.from({ length: entryCount }, (_, index) => ({
      id: index + 1,
      date: `2026-${String((index % 9) + 3).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
      type: 'attended' as const,
      emoji: '⚾',
      emojiName: '즐거움',
      winningName: index % 3 === 0 ? 'WIN' as const : index % 3 === 1 ? 'DRAW' as const : 'LOSE' as const,
      gameId: index + 1,
      memo: 'Visual QA local stadium visit fixture',
      photos: [],
      team: '두산 베어스',
      stadium: stadiumNames[index % stadiumNames.length],
    }));
    return {
      props: { entries },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.mate-history-card': (context) => {
    if (context.componentId !== 'src/components/mypage/MateHistoryCard.tsx#MateHistoryCard') {
      throw new Error('mypage.mate-history-card only supports MateHistoryCard');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.mate-history-card only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.mate-history-card only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('mypage.mate-history-card default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'party-card') {
      throw new Error(`mypage.mate-history-card expected party-card target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const party: MateParty = {
      id: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 4201,
      hostId: 77,
      hostHandle: 'visual-qa-host',
      teamId: 'DOOSAN',
      cheeringSide: 'HOME',
      stadium: data === 'unbroken-token'
        ? `STADIUM-${'X'.repeat(72)}`
        : data === 'long-korean'
          ? '모바일 화면에서 자연스럽게 줄바꿈되는 긴 구장 이름'
          : '잠실야구장',
      gameDate: '2026-09-20',
      gameTime: '18:30:00',
      section: data === 'unbroken-token' ? `SECTION-${'Y'.repeat(42)}` : '1루 블루석',
      currentParticipants: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - 1 : data === 'single' ? 1 : 3,
      maxParticipants: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 4,
      status: data === 'long-korean'
        ? 'CHECKED_IN'
        : data === 'unbroken-token'
          ? 'COMPLETED'
          : data === 'maximum-supported'
            ? 'SOLD'
            : data === 'single'
              ? 'PENDING'
              : 'MATCHED',
      description: data === 'long-korean'
        ? '모바일 카드에서 일정·좌석·상태가 겹치지 않는지 확인하는 긴 동행 설명입니다.'
        : 'Visual QA local mate history fixture',
      homeTeam: '두산 베어스',
      awayTeam: 'LG 트윈스',
    };
    return {
      props: { party },
      captureSelector: '[data-testid="mypage-mate-card"]',
      initialPathname: '/mypage',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.mate-history-section': (context) => {
    if (context.componentId !== 'src/components/mypage/MateHistorySection.tsx#MateHistorySection') {
      throw new Error('mypage.mate-history-section only supports MateHistorySection');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('mypage.mate-history-section only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('mypage.mate-history-section only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('mypage.mate-history-section default state does not accept interaction targets');
    }
    if (interaction === 'click' && !['completed-tab', 'load-more'].includes(context.interactionTargetId ?? '')) {
      throw new Error(`mypage.mate-history-section expected a known target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const unavailable = data === 'empty' || data === 'loading';
    const pressure = data === 'long-korean' || data === 'unbroken-token';
    const maximum = data === 'maximum-supported';
    const makeParty = (id: number, status: MateParty['status'], stadium: string): MateParty => ({
      id,
      hostId: id + 100,
      hostHandle: `history-host-${id}`,
      teamId: 'DOOSAN',
      cheeringSide: 'HOME',
      stadium,
      gameDate: '2026-09-20',
      gameTime: '18:30:00',
      section: pressure ? `SECTION-${'X'.repeat(40)}-${id}` : `${id}루 블루석`,
      currentParticipants: maximum ? Number.MAX_SAFE_INTEGER - id : id + 1,
      maxParticipants: maximum ? Number.MAX_SAFE_INTEGER : 4,
      status,
      description: pressure ? `모바일 카드 정합성 확인용 긴 메이트 기록 ${'M'.repeat(48)}` : 'Visual QA local mate history section fixture',
      homeTeam: '두산 베어스',
      awayTeam: 'LG 트윈스',
    });
    const stadium = data === 'unbroken-token'
      ? `STADIUM-${'Y'.repeat(72)}`
      : data === 'long-korean'
        ? '모바일에서 자연스럽게 줄바꿈되는 긴 구장 이름'
        : '잠실야구장';
    const tabStates = {
      all: {
        parties: unavailable ? [] : [
          makeParty(1, data === 'populated' ? 'MATCHED' : 'CHECKED_IN', stadium),
          makeParty(2, 'COMPLETED', stadium),
        ],
        isLoading: data === 'loading',
        isFetchingNextPage: false,
        hasNextPage: !unavailable,
        emptyMessage: '참여한 메이트 내역이 없습니다',
      },
      completed: {
        parties: unavailable ? [] : [makeParty(3, 'COMPLETED', stadium)],
        isLoading: data === 'loading',
        isFetchingNextPage: false,
        hasNextPage: false,
        emptyMessage: '완료된 메이트 내역이 없습니다',
      },
      ongoing: {
        parties: unavailable ? [] : [makeParty(4, 'CHECKED_IN', stadium)],
        isLoading: data === 'loading',
        isFetchingNextPage: false,
        hasNextPage: false,
        emptyMessage: '진행 중인 메이트가 없습니다',
      },
    } satisfies Record<string, unknown>;
    if (context.interactionTargetId === 'load-more' && !tabStates.all.hasNextPage) {
      throw new Error(`mypage.mate-history-section load-more is unavailable for data=${data}`);
    }
    return {
      props: {
        visualQaStateOverride: {
          initialTab: 'all',
          tabStates,
          onFetchNextPage: () => undefined,
        },
      },
      captureSelector: '[data-testid="mypage-mate-history-section"]',
      initialPathname: '/mypage',
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'mypage.season-empty': (context) => {
    const content = resolveMyPageSeasonEmptyContent(context);
    const actionPresent = resolveDeclaredVariant(context, 'action', {
      missing: false,
      present: true,
    });
    const descriptionPresent = resolveDeclaredVariant(context, 'description', {
      missing: false,
      present: true,
    });
    const iconPresent = resolveDeclaredVariant(context, 'icon', {
      missing: false,
      present: true,
    });
    return {
      props: {
        title: content.title,
        description: descriptionPresent ? content.description : undefined,
        actionLabel: actionPresent ? content.actionLabel : undefined,
        onAction: actionPresent ? () => {} : undefined,
        icon: iconPresent ? createElement(MyPageTicketIcon) : undefined,
        className: resolveDeclaredVariant(context, 'layout', {
          compact: 'is-compact',
          default: '',
          flush: 'mypage-season-empty--flush',
        }),
        tone: resolveDeclaredVariant(context, 'tone', {
          danger: 'danger',
          default: 'default',
        }),
      },
    };
  },
  'mypage.password-change': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'interaction-check': 'interaction-check',
      'request-error-recovery': 'request-error-recovery',
      'request-pending': 'request-pending',
      'request-success': 'request-success',
      'validation-error': 'validation-error',
    });
    requireStateValue(context, 'permissions', 'user');
    const hasPassword = resolveDeclaredVariant(context, 'has-password', {
      false: false,
      true: true,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      submit: 'submit',
    });
    const target = context.interactionTargetId;
    const submitData = new Set([
      'request-error-recovery',
      'request-pending',
      'request-success',
      'validation-error',
    ]);
    if (data === 'empty' && (interaction === 'click' || interaction === 'submit')) {
      throw new Error(`지원하지 않는 Visual QA password-change initial interaction: ${interaction}`);
    }
    if (submitData.has(data) && interaction !== 'submit') {
      throw new Error(`지원하지 않는 Visual QA password-change submit state: ${data}/${interaction}`);
    }
    if (data === 'interaction-check' && interaction !== 'click') {
      throw new Error(`지원하지 않는 Visual QA password-change interaction state: ${data}/${interaction}`);
    }
    if (interaction !== 'default') {
      const sharedTargets = new Set([
        'cancel',
        'confirm-password',
        'confirm-visibility',
        'new-password',
        'new-visibility',
      ]);
      const validTarget = sharedTargets.has(target ?? '')
        || (submitData.has(data) && target?.startsWith('submit-'))
        || (hasPassword && new Set(['current-password', 'current-visibility']).has(target ?? ''));
      if (!validTarget) {
        throw new Error(`지원하지 않는 Visual QA password-change target: ${target ?? '<missing>'}`);
      }
      if (data === 'interaction-check' && !new Set([
        'cancel',
        'confirm-visibility',
        'current-visibility',
        'new-visibility',
      ]).has(target ?? '')) {
        throw new Error(`지원하지 않는 Visual QA password-change interaction-check target: ${target ?? '<missing>'}`);
      }
      if (submitData.has(data) && !target?.startsWith('submit-')) {
        throw new Error(`지원하지 않는 Visual QA password-change submit target: ${target ?? '<missing>'}`);
      }
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        hasPassword,
        onCancel: () => emitVisualQaInteraction('visual-qa-password-change-cancel', {
          value: 'cancelled',
        }),
        onSuccess: () => emitVisualQaInteraction('visual-qa-password-change-success', {
          value: 'completed',
        }),
      },
      captureSelector: '[data-testid="mypage-password-change-section"]',
      expectedHash: '',
      expectedPathname: '/mypage',
      expectedSearch: '?view=changePassword',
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
          bio: 'Visual QA deterministic password-management fixture',
          cheerPoints: 120,
          hasPassword,
        },
      },
      initialPathname: '/mypage?view=changePassword',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'achievement.celebration-overlay': (context) => {
    const achievement = requireStateValueFromMap(context, 'data', achievementPresets);
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== undefined
      && context.interactionTargetId !== 'confirm'
    ) {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { achievement, onClose: () => {} },
      captureSelector: '[data-testid="achievement-celebration-overlay"]',
      surfaceClassName: 'block min-h-11 w-full max-w-[320px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'notification.panel': (context) => {
    const notificationsOverride = requireStateValueFromMap(
      context,
      'data',
      visualQaNotificationData,
    );
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const supportedTargets = new Set([
      'active-tab-all',
      'active-tab-mate',
      'active-tab-cheer',
      'browser-permission',
      'first-delete',
      'first-item',
      'mark-all-read',
    ]);
    if (
      interaction !== 'default'
      && !supportedTargets.has(context.interactionTargetId ?? '')
    ) {
      throw new Error(`지원하지 않는 Visual QA notification panel target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const browserPermissionOverride = resolveDeclaredVariant<BrowserNotificationPermission>(context, 'browser-permission', {
      default: 'default',
      denied: 'denied',
      granted: 'granted',
      unsupported: 'unsupported',
    });
    const initialActiveTabOverride = resolveDeclaredVariant<'ALL' | 'CHEER' | 'MATE'>(
      context,
      'tab',
      {
        all: 'ALL',
        cheer: 'CHEER',
        mate: 'MATE',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        browserPermissionOverride,
        initialActiveTabOverride,
        isLoggedInOverride: true,
        notificationsOverride,
        nowOverride: visualQaNotificationNow,
        runtimeOverride: {
          deleteNotification: async () => {},
          markAllAsRead: async () => ({
            notificationIds: notificationsOverride.filter((notification) => !notification.isRead).map((notification) => notification.id),
          }),
          markAsRead: async () => {},
          navigate: () => {},
          requestBrowserNotificationPermission: async () => 'granted',
        },
      },
      captureSelector: '[data-testid="notification-panel"]',
      surfaceClassName: 'block min-h-[720px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
};