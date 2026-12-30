import {
  createElement,
  lazy,
  Suspense,
  type ComponentProps,
  type ReactNode,
} from 'react';
import type { AdminStadium, Place, PlaceFormData } from '../../api/admin';
import { AdminCoachAutoBriefOpsPanel } from '../../components/admin/AdminCoachAutoBriefOpsPanel';
import type AdminDeletePlaceDialogContentComponent from '../../components/admin/AdminDeletePlaceDialogContent';
import type AdminPlaceDialogContentComponent from '../../components/admin/AdminPlaceDialogContent';
import type AdminRoleChangeDialogContentComponent from '../../components/admin/AdminRoleChangeDialogContent';
import type { AdminStadiumsPanel as AdminStadiumsPanelComponent } from '../../components/admin/AdminStadiumsPanel';
import type { ClientErrorAdminEventFilters, ClientErrorAdminPanelVisualQaState } from '../../components/admin/ClientErrorAdminPanel';
import type OffseasonMovementAdminDialogsComponent from '../../components/admin/OffseasonMovementAdminDialogs';
import type OffseasonMovementAdminPanelContentComponent from '../../components/admin/OffseasonMovementAdminPanelContent';
import type OffseasonMovementAdminResultsRuntimeComponent from '../../components/admin/OffseasonMovementAdminResultsRuntime';
import type { MatesAdminPanel as MatesAdminPanelComponent } from '../../components/admin/MatesAdminPanel';
import type { PostsAdminPanel as PostsAdminPanelComponent } from '../../components/admin/PostsAdminPanel';
import type { UsersAdminPanel as UsersAdminPanelComponent } from '../../components/admin/UsersAdminPanel';
import { FRANCHISE_TEAM_IDS } from '../../constants/teams';
import type {
  AdminClientErrorAlertNotification,
  AdminClientErrorDashboard,
  AdminClientErrorEventDetail,
  AdminClientErrorEventPage,
  AdminClientErrorEventSummary,
  AdminClientErrorRecentFeedback,
  AdminGameScoreSyncResult,
  AdminGameStatusMismatch,
  AdminGameStatusMismatchBatchResult,
  AdminGameStatusRepairBatchResult,
  AdminMate,
  AdminNonCanonicalCleanupTrackerEntry,
  AdminNonCanonicalCleanupTrackerStatus,
  AdminNonCanonicalGame,
  AdminOffseasonMovement,
  AdminOffseasonMovementPayload,
  AdminPost,
  AdminReport,
  AdminReportFilters,
  AdminSeatView,
  AdminSeatViewFilters,
  AdminUser,
} from '../../types/admin';
import { MANUAL_BASEBALL_DATA_REQUIRED_CODE } from '../../utils/manualBaseballDataContract';
import {
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
} from './shared';

const VisualQaAdminRoleChangeDialogContent = lazy(() => (
  import('../../components/admin/AdminRoleChangeDialogContent')
));
const VisualQaAdminDeletePlaceDialogContent = lazy(() => (
  import('../../components/admin/AdminDeletePlaceDialogContent')
));
const VisualQaAdminPlaceDialogContent = lazy(() => (
  import('../../components/admin/AdminPlaceDialogContent')
));
const VisualQaAdminStadiumsPanel = lazy(() => (
  import('../../components/admin/AdminStadiumsPanel').then((module) => ({
    default: module.AdminStadiumsPanel,
  }))
));
const VisualQaClientErrorTrendChart = lazy(() => (
  import('../../components/admin/ClientErrorTrendChart')
));
const VisualQaClientErrorAdminInsightsRuntime = lazy(() => (
  import('../../components/admin/ClientErrorAdminInsightsRuntime')
));
const VisualQaClientErrorAdminDetailRuntime = lazy(() => (
  import('../../components/admin/ClientErrorAdminDetailRuntime')
));
const VisualQaMatesAdminPanel = lazy(() => (
  import('../../components/admin/MatesAdminPanel').then((module) => ({
    default: module.MatesAdminPanel,
  }))
));
const VisualQaPostsAdminPanel = lazy(() => (
  import('../../components/admin/PostsAdminPanel').then((module) => ({
    default: module.PostsAdminPanel,
  }))
));
const VisualQaUsersAdminPanel = lazy(() => (
  import('../../components/admin/UsersAdminPanel').then((module) => ({
    default: module.UsersAdminPanel,
  }))
));
const VisualQaOffseasonMovementAdminPanelContent = lazy(() => (
  import('../../components/admin/OffseasonMovementAdminPanelContent')
));
const VisualQaOffseasonMovementAdminResultsRuntime = lazy(() => (
  import('../../components/admin/OffseasonMovementAdminResultsRuntime')
));
const VisualQaOffseasonMovementAdminDialogs = lazy(() => (
  import('../../components/admin/OffseasonMovementAdminDialogs')
));
const renderVisualQaCommunityLazyChild = (child: ReactNode) => createElement(
  Suspense,
  {
    fallback: createElement(
      'div',
      {
        'aria-busy': true,
        'aria-live': 'polite',
        className: 'min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-12 text-center text-slate-400 [overflow-wrap:anywhere]',
        role: 'status',
      },
      '커뮤니티 관리 패널 로딩 중...',
    ),
  },
  child,
);

const renderVisualQaStadiumsLazyChild = (child: ReactNode, label: string) => createElement(
  Suspense,
  {
    fallback: createElement(
      'div',
      {
        'aria-busy': true,
        'aria-live': 'polite',
        className: 'min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-12 text-center text-slate-400 [overflow-wrap:anywhere]',
        role: 'status',
      },
      label,
    ),
  },
  child,
);

const renderVisualQaClientErrorLazyChild = (child: ReactNode, label: string) => createElement(
  Suspense,
  {
    fallback: createElement(
      'div',
      {
        'aria-busy': true,
        'aria-live': 'polite',
        className: 'min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-12 text-center text-slate-400 [overflow-wrap:anywhere]',
        role: 'status',
      },
      label,
    ),
  },
  child,
);

const renderVisualQaOffseasonAdminLazyChild = (child: ReactNode, label: string) => createElement(
  Suspense,
  {
    fallback: createElement(
      'div',
      {
        'aria-busy': true,
        'aria-live': 'polite',
        className: 'min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-12 text-center text-slate-400 [overflow-wrap:anywhere]',
        role: 'status',
      },
      label,
    ),
  },
  child,
);

const VisualQaAdminStatIcon = ({ className }: { className?: string }) => createElement(
  'span',
  { 'aria-hidden': true, className },
  '◆',
);

type VisualQaClientErrorDataState =
  | 'empty'
  | 'populated'
  | 'null-optional'
  | 'boundary-minimum'
  | 'boundary-maximum'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaClientErrorTrendDataState =
  | 'empty'
  | 'single'
  | 'boundary-minimum'
  | 'boundary-maximum'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported'
  | 'zero';

type VisualQaClientErrorTrendPoint = {
  label: string;
  api: number;
  runtime: number;
  feedback: number;
};

const resolveVisualQaClientErrorTrendData = (
  data: VisualQaClientErrorTrendDataState,
): VisualQaClientErrorTrendPoint[] => {
  if (data === 'empty') return [];
  if (data === 'single') {
    return [{ label: '00:00', api: 3, runtime: 2, feedback: 1 }];
  }
  if (data === 'boundary-minimum') {
    return [
      { label: 'M', api: 0, runtime: 1, feedback: 0 },
      { label: 'M', api: 1, runtime: 0, feedback: 1 },
    ];
  }
  if (data === 'boundary-maximum') {
    return [{
      label: 'MAX',
      api: Number.MAX_SAFE_INTEGER,
      runtime: Number.MAX_SAFE_INTEGER,
      feedback: Number.MAX_SAFE_INTEGER,
    }];
  }
  if (data === 'long-korean') {
    const label = '가장 좁은 관리자 모바일 화면에서도 시간 구간 전체 문구가 보존되어야 합니다.';
    return Array.from({ length: 3 }, (_, index) => ({
      label: `${label} ${index + 1}`,
      api: index + 1,
      runtime: index + 2,
      feedback: index,
    }));
  }
  if (data === 'unbroken-token') {
    const label = `MOCK_CLIENT_ERROR_TREND_UNBROKEN_${'TOKEN'.repeat(48)}`;
    return Array.from({ length: 3 }, (_, index) => ({
      label: `${label}_${index + 1}`,
      api: index + 1,
      runtime: index,
      feedback: index + 2,
    }));
  }
  if (data === 'maximum-supported') {
    return Array.from({ length: 20 }, (_, index) => ({
      label: `MOCK ${String(index).padStart(2, '0')}:00`,
      api: (index * 3) % 11,
      runtime: (index * 5) % 13,
      feedback: (index * 7) % 9,
    }));
  }

  return Array.from({ length: 3 }, (_, index) => ({
    label: `ZERO ${index + 1}`,
    api: 0,
    runtime: 0,
    feedback: 0,
  }));
};

const makeVisualQaClientErrorEvent = (
  index: number,
  bucket: AdminClientErrorEventSummary['bucket'],
  source: AdminClientErrorEventSummary['source'],
  overrides: Partial<AdminClientErrorEventSummary> = {},
): AdminClientErrorEventSummary => ({
  eventId: index === 0 ? 'MOCK_EVENT_1' : `MOCK_RECENT_${index}`,
  bucket,
  source,
  message: index === 0 ? 'MOCK 클라이언트 오류' : `MOCK 최근 이벤트 ${index}`,
  statusCode: 500,
  statusGroup: '5xx',
  responseCode: 'MOCK_ERROR',
  route: '/MOCK/route',
  normalizedRoute: '/MOCK/route',
  method: 'GET',
  endpoint: '/api/MOCK',
  normalizedEndpoint: '/api/MOCK',
  fingerprint: 'MOCK_FINGERPRINT',
  occurredAt: `2026-08-29T00:${String(index).padStart(2, '0')}:00.000Z`,
  sessionId: `MOCK_SESSION_${index}`,
  userId: index + 7,
  feedbackCount: index === 0 ? 1 : index,
  ...overrides,
});

const resolveVisualQaClientErrorDetail = (
  data: VisualQaClientErrorDataState,
  bucket: AdminClientErrorEventSummary['bucket'],
  source: AdminClientErrorEventSummary['source'],
): AdminClientErrorEventDetail => {
  const longKorean = '가장 좁은 관리자 모바일 화면에서도 오류 원인과 사용자 피드백이 카드 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다. '.repeat(8).trim();
  const unbroken = `MOCK_CLIENT_ERROR_${'UNBROKEN'.repeat(48)}`;
  const eventOverrides: Partial<AdminClientErrorEventSummary> = {};
  let stack: string | null = 'Error: MOCK stack\n    at MOCK component';
  let componentStack: string | null = 'at MOCKComponent\n    at MOCKBoundary';
  let feedbackCount = 1;
  let recentCount = 1;
  let feedbackComment = 'MOCK 피드백';

  if (data === 'empty') {
    feedbackCount = 0;
    recentCount = 0;
    eventOverrides.feedbackCount = 0;
  } else if (data === 'null-optional') {
    Object.assign(eventOverrides, {
      endpoint: null,
      method: null,
      normalizedEndpoint: null,
      responseCode: null,
      sessionId: null,
      statusCode: null,
      userId: null,
    });
    stack = null;
    componentStack = null;
  } else if (data === 'boundary-minimum') {
    Object.assign(eventOverrides, {
      eventId: 'MOCK_M',
      feedbackCount: 0,
      fingerprint: 'M',
      message: 'M',
      route: '/',
      normalizedRoute: '/',
      statusCode: 0,
      statusGroup: '0xx',
    });
    feedbackCount = 0;
    recentCount = 0;
    stack = 'M';
    componentStack = 'M';
  } else if (data === 'boundary-maximum') {
    Object.assign(eventOverrides, {
      feedbackCount: Number.MAX_SAFE_INTEGER,
      statusCode: Number.MAX_SAFE_INTEGER,
      statusGroup: 'maximum',
      userId: Number.MAX_SAFE_INTEGER,
    });
  } else if (data === 'long-korean') {
    Object.assign(eventOverrides, {
      endpoint: `/api/${longKorean}`,
      eventId: `MOCK_LONG_${longKorean}`,
      fingerprint: longKorean,
      message: longKorean,
      route: `/관리자/${longKorean}`,
    });
    feedbackComment = longKorean;
    stack = `Error: ${longKorean}\n    at 긴한국어컴포넌트`;
    componentStack = `at 긴한국어컴포넌트\n${longKorean}`;
  } else if (data === 'unbroken-token') {
    Object.assign(eventOverrides, {
      endpoint: unbroken,
      eventId: unbroken,
      fingerprint: unbroken,
      message: unbroken,
      route: unbroken,
    });
    feedbackComment = unbroken;
    stack = `Error:${unbroken}`;
    componentStack = `at${unbroken}`;
  } else if (data === 'maximum-supported') {
    feedbackCount = 50;
    recentCount = 50;
    eventOverrides.feedbackCount = 50;
    stack = `Error: MOCK maximum stack\n${'    at MOCKMaximumFrame\n'.repeat(80)}`;
    componentStack = `at MOCKMaximumComponent\n${'    at MOCKMaximumBoundary\n'.repeat(80)}`;
  }

  const event = makeVisualQaClientErrorEvent(0, bucket, source, eventOverrides);
  return {
    event,
    stack,
    componentStack,
    feedback: Array.from({ length: feedbackCount }, (_, index) => ({
      eventId: event.eventId,
      route: event.route,
      actionTaken: `MOCK_ACTION_${index + 1}`,
      comment: feedbackCount === 1 ? feedbackComment : `MOCK 피드백 ${index + 1}`,
      occurredAt: `2026-08-29T01:${String(index).padStart(2, '0')}:00.000Z`,
    })),
    sameFingerprintRecentEvents: Array.from({ length: recentCount }, (_, index) => (
      makeVisualQaClientErrorEvent(index + 1, bucket, source, {
        fingerprint: event.fingerprint,
      })
    )),
  };
};

type VisualQaClientErrorInsightsInventory =
  | 'none'
  | 'feedback-only'
  | 'alerts-only'
  | 'both';

const resolveVisualQaClientErrorInsightsDashboard = (
  data: VisualQaClientErrorDataState,
  inventory: VisualQaClientErrorInsightsInventory,
  bucket: AdminClientErrorAlertNotification['bucket'],
  channel: AdminClientErrorAlertNotification['channel'],
  deliveryStatus: AdminClientErrorAlertNotification['deliveryStatus'],
): AdminClientErrorDashboard | null => {
  if (data === 'empty') return null;

  const longKorean = '가장 좁은 관리자 모바일 화면에서도 최근 피드백과 알림 결과가 카드 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다. '.repeat(8).trim();
  const unbroken = `MOCK_CLIENT_ERROR_INSIGHTS_${'UNBROKEN'.repeat(48)}`;
  const itemCount = data === 'maximum-supported' ? 50 : 1;
  const includeFeedback = inventory === 'feedback-only' || inventory === 'both';
  const includeAlerts = inventory === 'alerts-only' || inventory === 'both';

  const recentFeedback: AdminClientErrorRecentFeedback[] = includeFeedback
    ? Array.from({ length: itemCount }, (_, index) => {
      const sequence = index + 1;
      const baseline: AdminClientErrorRecentFeedback = {
        eventId: `MOCK_FEEDBACK_EVENT_${sequence}`,
        route: `/MOCK/feedback/${sequence}`,
        actionTaken: `MOCK_ACTION_${sequence}`,
        comment: `MOCK 피드백 ${sequence}`,
        occurredAt: `2000-01-01T00:00:${String(index).padStart(2, '0')}.000Z`,
      };
      if (data === 'boundary-minimum') {
        return { ...baseline, eventId: 'M', route: '/', actionTaken: 'M', comment: 'M' };
      }
      if (data === 'boundary-maximum') {
        return {
          ...baseline,
          eventId: `MOCK_${Number.MAX_SAFE_INTEGER}`,
          route: `/MOCK/${Number.MAX_SAFE_INTEGER}`,
          actionTaken: `MOCK_${Number.MAX_SAFE_INTEGER}`,
          comment: `MOCK ${Number.MAX_SAFE_INTEGER}`,
        };
      }
      if (data === 'long-korean') {
        return {
          ...baseline,
          eventId: `MOCK_LONG_${longKorean}`,
          route: `/관리자/${longKorean}`,
          actionTaken: longKorean,
          comment: longKorean,
        };
      }
      if (data === 'unbroken-token') {
        return {
          ...baseline,
          eventId: unbroken,
          route: unbroken,
          actionTaken: unbroken,
          comment: unbroken,
        };
      }
      return baseline;
    })
    : [];

  const recentAlerts: AdminClientErrorAlertNotification[] = includeAlerts
    ? Array.from({ length: itemCount }, (_, index) => {
      const sequence = index + 1;
      const baseline: AdminClientErrorAlertNotification = {
        id: sequence,
        fingerprint: `MOCK_ALERT_FINGERPRINT_${sequence}`,
        bucket,
        source: 'api',
        channel,
        route: `/MOCK/alert/${sequence}`,
        statusGroup: '5xx',
        observedCount: 5,
        thresholdCount: 3,
        windowMinutes: 10,
        latestEventId: `MOCK_ALERT_EVENT_${sequence}`,
        latestMessage: `MOCK 알림 ${sequence}`,
        latestOccurredAt: `2000-01-01T00:00:${String(index).padStart(2, '0')}.000Z`,
        notifiedAt: `2000-01-01T01:00:${String(index).padStart(2, '0')}.000Z`,
        deliveryStatus,
        failureReason: deliveryStatus === 'FAILED' ? `MOCK_DELIVERY_FAILURE_${sequence}` : null,
      };
      if (data === 'null-optional') {
        return {
          ...baseline,
          latestEventId: null,
          latestMessage: null,
          latestOccurredAt: null,
          failureReason: null,
        };
      }
      if (data === 'boundary-minimum') {
        return {
          ...baseline,
          id: 0,
          fingerprint: 'M',
          route: '/',
          statusGroup: '0xx',
          observedCount: 0,
          thresholdCount: 0,
          windowMinutes: 0,
          latestEventId: 'M',
          latestMessage: 'M',
        };
      }
      if (data === 'boundary-maximum') {
        return {
          ...baseline,
          id: Number.MAX_SAFE_INTEGER,
          fingerprint: `MOCK_${Number.MAX_SAFE_INTEGER}`,
          observedCount: Number.MAX_SAFE_INTEGER,
          thresholdCount: Number.MAX_SAFE_INTEGER,
          windowMinutes: Number.MAX_SAFE_INTEGER,
        };
      }
      if (data === 'long-korean') {
        return {
          ...baseline,
          fingerprint: longKorean,
          route: `/관리자/${longKorean}`,
          statusGroup: longKorean,
          latestMessage: longKorean,
          failureReason: deliveryStatus === 'FAILED' ? longKorean : null,
        };
      }
      if (data === 'unbroken-token') {
        return {
          ...baseline,
          fingerprint: unbroken,
          route: unbroken,
          statusGroup: unbroken,
          latestMessage: unbroken,
          failureReason: deliveryStatus === 'FAILED' ? unbroken : null,
        };
      }
      return baseline;
    })
    : [];

  return {
    from: '2000-01-01T00:00:00.000Z',
    to: '2000-01-02T00:00:00.000Z',
    granularity: 'hour',
    totals: {
      api: bucket === 'api' ? recentAlerts.length : 0,
      runtime: bucket === 'runtime' ? recentAlerts.length : 0,
      feedback: recentFeedback.length + (bucket === 'feedback' ? recentAlerts.length : 0),
      uniqueFingerprints: recentAlerts.length,
      affectedRoutes: recentFeedback.length + recentAlerts.length,
    },
    timeSeries: [],
    topFingerprints: [],
    recentFeedback,
    recentAlerts,
  };
};

type VisualQaClientErrorPanelSystem =
  | 'idle'
  | 'inactive'
  | 'dashboard-loading'
  | 'events-loading'
  | 'refresh-loading'
  | 'panel-error'
  | 'detail-error';

type VisualQaClientErrorPanelInventory =
  | 'none'
  | 'dashboard-only'
  | 'events-only'
  | 'both';

interface VisualQaClientErrorPanelPreset {
  data: VisualQaClientErrorDataState;
  system: VisualQaClientErrorPanelSystem;
  inventory: VisualQaClientErrorPanelInventory;
  chartPhase: 'fallback' | 'resolved';
  insightsPhase: 'deferred-fallback' | 'suspense-fallback' | 'resolved';
  detailPhase: 'closed' | 'suspense-fallback' | 'resolved';
  windowKey: '1h' | '24h' | '7d';
  page: 'first' | 'middle' | 'last';
  filters: ClientErrorAdminEventFilters;
}

const visualQaClientErrorEmptyFilters = (): ClientErrorAdminEventFilters => ({
  bucket: 'all',
  source: 'all',
  statusGroup: 'all',
  route: '',
  fingerprint: '',
  search: '',
});

const makeVisualQaClientErrorPanelPreset = (
  data: VisualQaClientErrorDataState,
  system: VisualQaClientErrorPanelSystem,
  inventory: VisualQaClientErrorPanelInventory,
  overrides: Partial<Omit<
    VisualQaClientErrorPanelPreset,
    'data' | 'system' | 'inventory'
  >> = {},
): VisualQaClientErrorPanelPreset => ({
  data,
  system,
  inventory,
  chartPhase: 'resolved',
  insightsPhase: 'resolved',
  detailPhase: 'closed',
  windowKey: '24h',
  page: 'first',
  filters: visualQaClientErrorEmptyFilters(),
  ...overrides,
});

const visualQaClientErrorLongFilter = '가장 좁은 관리자 모바일 화면에서도 검색 필터의 긴 한국어 문장이 입력 영역 밖으로 넘치지 않아야 합니다. '.repeat(4).trim();
const visualQaClientErrorUnbrokenFilter = `MOCK_CLIENT_ERROR_FILTER_UNBROKEN_${'TOKEN'.repeat(48)}`;

const visualQaClientErrorPanelPresets = {
  'none-empty': makeVisualQaClientErrorPanelPreset('empty', 'idle', 'none'),
  'dashboard-only-empty': makeVisualQaClientErrorPanelPreset('empty', 'idle', 'dashboard-only'),
  'dashboard-only-populated': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'dashboard-only'),
  'dashboard-only-null-optional': makeVisualQaClientErrorPanelPreset('null-optional', 'idle', 'dashboard-only'),
  'dashboard-only-boundary-minimum': makeVisualQaClientErrorPanelPreset('boundary-minimum', 'idle', 'dashboard-only'),
  'dashboard-only-boundary-maximum': makeVisualQaClientErrorPanelPreset('boundary-maximum', 'idle', 'dashboard-only'),
  'dashboard-only-long-korean': makeVisualQaClientErrorPanelPreset('long-korean', 'idle', 'dashboard-only'),
  'dashboard-only-unbroken-token': makeVisualQaClientErrorPanelPreset('unbroken-token', 'idle', 'dashboard-only'),
  'dashboard-only-maximum-supported': makeVisualQaClientErrorPanelPreset('maximum-supported', 'idle', 'dashboard-only'),
  'events-only-populated': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'events-only'),
  'events-only-null-optional': makeVisualQaClientErrorPanelPreset('null-optional', 'idle', 'events-only'),
  'events-only-boundary-minimum': makeVisualQaClientErrorPanelPreset('boundary-minimum', 'idle', 'events-only'),
  'events-only-boundary-maximum': makeVisualQaClientErrorPanelPreset('boundary-maximum', 'idle', 'events-only'),
  'events-only-long-korean': makeVisualQaClientErrorPanelPreset('long-korean', 'idle', 'events-only'),
  'events-only-unbroken-token': makeVisualQaClientErrorPanelPreset('unbroken-token', 'idle', 'events-only'),
  'events-only-maximum-supported': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'events-only',
    { page: 'middle' },
  ),
  'both-populated': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both'),
  'both-null-optional': makeVisualQaClientErrorPanelPreset('null-optional', 'idle', 'both'),
  'both-boundary-minimum': makeVisualQaClientErrorPanelPreset('boundary-minimum', 'idle', 'both'),
  'both-boundary-maximum': makeVisualQaClientErrorPanelPreset('boundary-maximum', 'idle', 'both'),
  'both-long-korean': makeVisualQaClientErrorPanelPreset('long-korean', 'idle', 'both'),
  'both-unbroken-token': makeVisualQaClientErrorPanelPreset('unbroken-token', 'idle', 'both'),
  'both-maximum-supported': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { page: 'middle' },
  ),
  inactive: makeVisualQaClientErrorPanelPreset('empty', 'inactive', 'none'),
  'dashboard-loading': makeVisualQaClientErrorPanelPreset('populated', 'dashboard-loading', 'both'),
  'events-loading': makeVisualQaClientErrorPanelPreset('populated', 'events-loading', 'both'),
  'refresh-loading': makeVisualQaClientErrorPanelPreset('populated', 'refresh-loading', 'both'),
  'panel-error': makeVisualQaClientErrorPanelPreset('long-korean', 'panel-error', 'both'),
  'detail-error': makeVisualQaClientErrorPanelPreset(
    'populated',
    'detail-error',
    'both',
    { detailPhase: 'resolved' },
  ),
  'chart-fallback': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { chartPhase: 'fallback', page: 'middle' },
  ),
  'insights-deferred-fallback': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { insightsPhase: 'deferred-fallback', page: 'middle' },
  ),
  'insights-suspense-fallback': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { insightsPhase: 'suspense-fallback', page: 'middle' },
  ),
  'detail-suspense-fallback': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { detailPhase: 'suspense-fallback', page: 'middle' },
  ),
  'detail-resolved-loading': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { detailPhase: 'resolved', page: 'middle' },
  ),
  'detail-resolved-populated': makeVisualQaClientErrorPanelPreset(
    'maximum-supported',
    'idle',
    'both',
    { detailPhase: 'resolved', page: 'middle' },
  ),
  'window-1h': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', { windowKey: '1h' }),
  'window-7d': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', { windowKey: '7d' }),
  'page-middle': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', { page: 'middle' }),
  'page-last': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', { page: 'last' }),
  'filter-bucket-api': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), bucket: 'api' },
  }),
  'filter-bucket-runtime': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), bucket: 'runtime' },
  }),
  'filter-source-api': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), source: 'api' },
  }),
  'filter-source-runtime': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), source: 'runtime' },
  }),
  'filter-source-unhandled-rejection': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), source: 'unhandled_rejection' },
  }),
  'filter-status-5xx': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), statusGroup: '5xx' },
  }),
  'filter-status-4xx': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), statusGroup: '4xx' },
  }),
  'filter-status-none': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), statusGroup: 'none' },
  }),
  'filter-route': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), route: '/MOCK/client-error/route' },
  }),
  'filter-fingerprint': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), fingerprint: 'MOCK_FILTER_FINGERPRINT' },
  }),
  'filter-search': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), search: 'MOCK client error search' },
  }),
  'filter-long-korean': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), search: visualQaClientErrorLongFilter },
  }),
  'filter-unbroken-token': makeVisualQaClientErrorPanelPreset('populated', 'idle', 'both', {
    filters: { ...visualQaClientErrorEmptyFilters(), search: visualQaClientErrorUnbrokenFilter },
  }),
} as const satisfies Record<string, VisualQaClientErrorPanelPreset>;

type VisualQaClientErrorPanelPresetName = keyof typeof visualQaClientErrorPanelPresets;

const resolveVisualQaClientErrorPanelDashboard = (
  data: VisualQaClientErrorDataState,
): AdminClientErrorDashboard => {
  const boundedInsights = resolveVisualQaClientErrorInsightsDashboard(
    data,
    'both',
    'api',
    'telegram',
    'SENT',
  );
  const dashboard: AdminClientErrorDashboard = boundedInsights ?? {
    from: '2000-01-01T00:00:00.000Z',
    to: '2000-01-02T00:00:00.000Z',
    granularity: 'hour',
    totals: { api: 0, runtime: 0, feedback: 0, uniqueFingerprints: 0, affectedRoutes: 0 },
    timeSeries: [],
    topFingerprints: [],
    recentFeedback: [],
    recentAlerts: [],
  };
  const itemCount = data === 'empty' ? 0 : data === 'maximum-supported' ? 20 : 1;
  const detail = resolveVisualQaClientErrorDetail(data, 'api', 'api');
  const event = detail.event;
  const numericValue = data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum'
      ? Number.MAX_SAFE_INTEGER
      : 1;

  return {
    ...dashboard,
    timeSeries: Array.from({ length: itemCount }, (_, index) => ({
      bucketStart: `2000-01-01T${String(index).padStart(2, '0')}:00:00.000Z`,
      api: numericValue,
      runtime: numericValue,
      feedback: numericValue,
    })),
    topFingerprints: Array.from({ length: itemCount }, (_, index) => ({
      fingerprint: itemCount === 1 ? event.fingerprint : `${event.fingerprint}_${index + 1}`,
      bucket: event.bucket,
      source: event.source,
      message: event.message,
      route: event.route,
      endpoint: event.endpoint,
      statusGroup: event.statusGroup,
      method: event.method,
      count: numericValue,
      uniqueSessions: numericValue,
      latestEventId: itemCount === 1 ? event.eventId : `${event.eventId}_${index + 1}`,
      latestOccurredAt: event.occurredAt,
      latestAlertSentAt: data === 'null-optional' ? null : '2000-01-01T01:00:00.000Z',
      latestAlertChannel: data === 'null-optional' ? null : 'telegram',
    })),
  };
};

const resolveVisualQaClientErrorPanelEventsPage = (
  data: VisualQaClientErrorDataState,
  page: VisualQaClientErrorPanelPreset['page'],
  includeEvents: boolean,
): AdminClientErrorEventPage => {
  const itemCount = includeEvents ? data === 'maximum-supported' ? 20 : 1 : 0;
  const event = resolveVisualQaClientErrorDetail(data, 'api', 'api').event;
  const content = Array.from({ length: itemCount }, (_, index) => ({
    ...event,
    eventId: itemCount === 1 ? event.eventId : `${event.eventId}_${index + 1}`,
    occurredAt: `2000-01-01T00:${String(index).padStart(2, '0')}:00.000Z`,
  }));
  const paginated = includeEvents && page !== 'first';
  const totalPages = includeEvents ? paginated || data === 'maximum-supported' ? 3 : 1 : 0;
  const number = page === 'middle' ? 1 : page === 'last' ? 2 : 0;

  return {
    content,
    totalElements: totalPages > 1 ? 60 : content.length,
    totalPages,
    size: 20,
    number,
    last: totalPages === 0 || number >= totalPages - 1,
    first: number === 0,
    empty: content.length === 0,
    numberOfElements: content.length,
  };
};

const resolveVisualQaClientErrorPanelState = (
  presetName: VisualQaClientErrorPanelPresetName,
  preset: VisualQaClientErrorPanelPreset,
): ClientErrorAdminPanelVisualQaState => {
  const hasDashboard = preset.inventory === 'dashboard-only' || preset.inventory === 'both';
  const hasEvents = preset.inventory === 'events-only' || preset.inventory === 'both';
  const detailOpen = preset.detailPhase !== 'closed';
  const detailLoading = presetName === 'detail-resolved-loading';
  const detailMissing = presetName === 'detail-error' || detailLoading;

  return {
    active: preset.system !== 'inactive',
    windowKey: preset.windowKey,
    filters: { ...preset.filters },
    dashboard: hasDashboard ? resolveVisualQaClientErrorPanelDashboard(preset.data) : null,
    eventsPage: resolveVisualQaClientErrorPanelEventsPage(preset.data, preset.page, hasEvents),
    currentPage: preset.page === 'middle' ? 1 : preset.page === 'last' ? 2 : 0,
    loadingDashboard: preset.system === 'dashboard-loading' || preset.system === 'refresh-loading',
    loadingEvents: preset.system === 'events-loading' || preset.system === 'refresh-loading',
    panelError: preset.system === 'panel-error'
      ? '가장 좁은 관리자 모바일 화면에서도 클라이언트 오류 관제 경고 문구가 패널 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다. '.repeat(4).trim()
      : null,
    detailOpen,
    detailLoading,
    selectedEvent: detailOpen && !detailMissing
      ? resolveVisualQaClientErrorDetail(preset.data, 'api', 'api')
      : null,
    chartPhase: preset.chartPhase,
    insightsPhase: preset.insightsPhase,
    detailPhase: preset.detailPhase,
  };
};

const visualQaClientErrorPanelInteractionTargets = {
  hover: new Set(['refresh', 'fingerprint', 'detail', 'previous', 'next']),
  pressed: new Set(['refresh', 'fingerprint', 'detail', 'previous', 'next']),
  'focus-visible': new Set([
    'refresh',
    'fingerprint',
    'detail',
    'previous',
    'next',
    'window',
    'bucket',
    'source',
    'status',
    'route',
    'fingerprint-input',
    'search',
  ]),
  input: new Set(['route', 'fingerprint-input', 'search']),
  change: new Set(['window', 'bucket', 'source', 'status']),
  'keyboard-navigation': new Set(['filter-tab-path']),
} as const;

type VisualQaReleaseDecisionData =
  | 'empty'
  | 'go'
  | 'no-go'
  | 'pending'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaReleaseDecisionSystem =
  | 'idle'
  | 'presets-loading'
  | 'presets-error'
  | 'eval-cases-loading'
  | 'eval-cases-error'
  | 'artifacts-loading'
  | 'artifacts-error'
  | 'draft-loading'
  | 'draft-error'
  | 'evaluation-loading'
  | 'evaluation-error'
  | 'save-loading'
  | 'save-error'
  | 'save-success'
  | 'artifact-load-loading'
  | 'artifact-markdown-loading'
  | 'artifact-json-loading';

const visualQaReleaseScenario = 'visual-qa-release';
const visualQaReleaseSecondaryScenario = 'visual-qa-release-secondary';

const visualQaReleaseCopy = (data: VisualQaReleaseDecisionData) => {
  if (data === 'long-korean') {
    return '가장 좁은 관리자 모바일 화면에서도 릴리즈 결정 제목과 요약, 차단 사유, 후속 조치, 근거 문구가 카드와 버튼 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다.';
  }
  if (data === 'unbroken-token') return `RELEASE-${'UNBROKEN'.repeat(32)}`;
  return data === 'maximum-supported'
    ? '비생산 Visual QA 최대 지원 릴리즈 결정'
    : '비생산 Visual QA 릴리즈 결정';
};

const visualQaReleaseDecision = (
  data: VisualQaReleaseDecisionData,
): 'GO' | 'NO_GO' | 'PENDING' => {
  if (data === 'no-go' || data === 'unbroken-token') return 'NO_GO';
  if (data === 'pending' || data === 'long-korean') return 'PENDING';
  return 'GO';
};

const visualQaReleaseList = (
  data: VisualQaReleaseDecisionData,
  text: string,
  label: string,
) => Array.from(
  { length: data === 'maximum-supported' ? 50 : 1 },
  (_, index) => `${text} · ${label} ${index + 1}`,
);

const makeVisualQaReleasePreset = (
  scenario: string,
  text: string,
  count = 1,
) => ({
  scenario,
  task_prompt: text,
  seed_paths: Array.from({ length: count }, (_, index) => `docs/visual-qa/seed-${index + 1}.md`),
  allowed_roots: Array.from({ length: count }, (_, index) => `reports/visual-qa/root-${index + 1}`),
});

const makeVisualQaReleaseEvalCase = (
  caseId: string,
  text: string,
  decision: 'GO' | 'NO_GO' | 'PENDING',
  count = 1,
) => ({
  case_id: caseId,
  scenario: visualQaReleaseScenario,
  expected_decision: decision,
  required_keywords: Array.from({ length: count }, (_, index) => `${text} · keyword ${index + 1}`),
  required_sources: Array.from({ length: count }, (_, index) => `docs/visual-qa/source-${index + 1}.md`),
});

const makeVisualQaReleaseDraft = (
  data: Exclude<VisualQaReleaseDecisionData, 'empty'>,
  text: string,
) => {
  const decision = visualQaReleaseDecision(data);
  const blockers = visualQaReleaseList(data, text, 'blocker');
  const risks = visualQaReleaseList(data, text, 'risk');
  const nextActions = visualQaReleaseList(data, text, 'next action');
  const evidence = visualQaReleaseList(data, text, 'evidence').map((item, index) => ({
    claim: item,
    source: `docs/visual-qa/evidence-${index + 1}.md`,
    excerpt: text,
  }));
  return {
    result: {
      scenario: visualQaReleaseScenario,
      model: data === 'unbroken-token' ? `MODEL-${'M'.repeat(220)}` : 'mock-release-model',
      task_prompt: text,
      seed_paths: ['docs/visual-qa/release.md'],
      generated_at_utc: '2026-08-28T00:01:00Z',
      response_id: 'MOCK-RESPONSE-1',
      raw_response_text: text,
      draft: {
        title: text,
        decision,
        summary: text,
        blockers,
        risks,
        next_actions: nextActions,
        evidence,
        confidence: data === 'pending' || data === 'long-korean' ? 'medium' as const : 'high' as const,
      },
      tool_trace: [{
        tool_name: 'mock-internal-document-read',
        arguments: { source: 'operator-provided-visual-qa-fixture' },
        result_preview: text,
      }],
    },
    markdown: `# ${text}\n\n${text}`,
  };
};

const makeVisualQaReleaseArtifact = (
  index: number,
  text: string,
) => ({
  artifact_id: `MOCK-ARTIFACT-${index}`,
  scenario: visualQaReleaseScenario,
  decision: (index % 3 === 0 ? 'NO_GO' : index % 3 === 1 ? 'GO' : 'PENDING') as 'GO' | 'NO_GO' | 'PENDING',
  eval_status: (index % 2 === 0 ? 'FAIL' : 'PASS') as 'PASS' | 'FAIL',
  saved_at_utc: '2026-08-28T00:02:00Z',
  markdown_filename: `${text}-${index}.md`,
  json_filename: `${text}-${index}.json`,
});

type VisualQaAdminCommunityData =
  | 'empty'
  | 'loading'
  | 'long-korean'
  | 'maximum-supported'
  | 'single'
  | 'unbroken-token';

const visualQaAdminCommunityCopy = (
  data: VisualQaAdminCommunityData,
  fallback: string,
) => data === 'long-korean'
  ? '가장 좁은 관리자 모바일 화면에서도 커뮤니티 운영 데이터의 긴 한국어 문구가 표와 다이얼로그 경계를 침범하지 않고 자연스럽게 여러 줄로 표시되어야 합니다.'
  : data === 'unbroken-token'
    ? `ADMIN-COMMUNITY-${'UNBROKEN'.repeat(32)}`
    : fallback;

const makeVisualQaAdminUser = (
  id: number,
  data: VisualQaAdminCommunityData,
): AdminUser => ({
  id,
  email: data === 'unbroken-token'
    ? `visualqa-${'X'.repeat(180)}@example.com`
    : `visualqa-user-${id}@example.com`,
  name: visualQaAdminCommunityCopy(data, `Visual QA 사용자 ${id}`),
  favoriteTeam: id % 2 === 0 ? null : 'LG',
  createdAt: '2026-08-29T09:00:00+09:00',
  postCount: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : id * 3,
  role: id % 11 === 0 ? 'ROLE_ADMIN' : 'ROLE_USER',
});

const makeVisualQaAdminPost = (
  id: number,
  data: VisualQaAdminCommunityData,
): AdminPost => ({
  id,
  team: 'LG',
  content: visualQaAdminCommunityCopy(data, `Visual QA 게시글 ${id}`),
  author: visualQaAdminCommunityCopy(data, `Visual QA 작성자 ${id}`),
  createdAt: '2026-08-29T09:00:00+09:00',
  likeCount: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : id * 7,
  commentCount: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : id * 2,
  views: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : id * 13,
  isHot: id % 2 === 1,
});

const makeVisualQaAdminMate = (
  id: number,
  data: VisualQaAdminCommunityData,
): AdminMate => ({
  id,
  teamId: 'LG',
  title: visualQaAdminCommunityCopy(data, `Visual QA 메이트 모임 ${id}`),
  stadium: visualQaAdminCommunityCopy(data, 'Visual QA 구장'),
  gameDate: '2026-09-01T18:30:00+09:00',
  currentMembers: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER - 1 : 4,
  maxMembers: data === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 8,
  status: id % 2 === 0 ? 'matched' : 'pending',
  createdAt: '2026-08-29T09:00:00+09:00',
  hostName: visualQaAdminCommunityCopy(data, `Visual QA 호스트 ${id}`),
  homeTeam: 'VISUAL_QA_HOME',
  awayTeam: 'VISUAL_QA_AWAY',
  section: visualQaAdminCommunityCopy(data, 'Visual QA 좌석 구역'),
});

const visualQaAdminCommunityInventory = (
  data: VisualQaAdminCommunityData,
) => {
  const count = data === 'maximum-supported'
    ? 50
    : data === 'empty' || data === 'loading'
      ? 0
      : 1;
  return {
    users: Array.from({ length: count }, (_, index) => (
      makeVisualQaAdminUser(index + 1, data)
    )),
    posts: Array.from({ length: count }, (_, index) => (
      makeVisualQaAdminPost(index + 1, data)
    )),
    mates: Array.from({ length: count }, (_, index) => (
      makeVisualQaAdminMate(index + 1, data)
    )),
  };
};

type VisualQaAdminCommunityLeafData =
  | 'empty'
  | 'single'
  | 'populated'
  | 'null-optional'
  | 'boundary-minimum'
  | 'boundary-maximum'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

const visualQaAdminCommunityLeafCopy = (
  data: VisualQaAdminCommunityLeafData,
  fallback: string,
) => data === 'boundary-minimum'
  ? 'M'
  : data === 'boundary-maximum'
    ? `MOCK-${Number.MAX_SAFE_INTEGER}`
    : data === 'long-korean'
      ? '가장 좁은 관리자 모바일 화면에서도 커뮤니티 운영 데이터의 매우 긴 한국어 문구가 표와 다이얼로그 경계를 침범하지 않고 자연스럽게 여러 줄로 표시되어 전체 원문을 확인할 수 있어야 합니다. '.repeat(4).trim()
      : data === 'unbroken-token'
        ? `ADMIN-COMMUNITY-LEAF-${'UNBROKEN'.repeat(40)}`
        : fallback;

const visualQaAdminMateStatuses = [
  'pending',
  'matched',
  'selling',
  'sold',
  'completed',
  'unknown-status',
] as const;

const makeVisualQaAdminLeafMate = (
  index: number,
  data: VisualQaAdminCommunityLeafData,
) => ({
  id: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum'
      ? Number.MAX_SAFE_INTEGER
      : index,
  title: visualQaAdminCommunityLeafCopy(data, `Visual QA 메이트 모임 ${index}`),
  hostName: visualQaAdminCommunityLeafCopy(data, `Visual QA 호스트 ${index}`),
  gameDate: '2000-01-01T18:30:00+09:00',
  maxMembers: data === 'boundary-minimum'
    ? 1
    : data === 'boundary-maximum' || data === 'maximum-supported'
      ? Number.MAX_SAFE_INTEGER
      : 8,
  currentMembers: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum' || data === 'maximum-supported'
      ? Number.MAX_SAFE_INTEGER - 1
      : 4,
  status: visualQaAdminMateStatuses[(index - 1) % visualQaAdminMateStatuses.length],
});

const makeVisualQaAdminLeafPost = (
  index: number,
  data: VisualQaAdminCommunityLeafData,
) => ({
  id: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum'
      ? Number.MAX_SAFE_INTEGER
      : index,
  team: 'LG',
  content: data === 'null-optional'
    ? undefined
    : visualQaAdminCommunityLeafCopy(data, `Visual QA 게시글 ${index}`),
  author: visualQaAdminCommunityLeafCopy(data, `Visual QA 작성자 ${index}`),
  createdAt: '2000-01-01T00:00:00.000Z',
  likeCount: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum' || data === 'maximum-supported'
      ? Number.MAX_SAFE_INTEGER
      : index * 7,
  commentCount: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum' || data === 'maximum-supported'
      ? Number.MAX_SAFE_INTEGER
      : index * 2,
  isHot: data === 'null-optional' ? undefined : index % 2 === 1,
});

const visualQaAdminLeafUserRoles = [
  'ROLE_USER',
  'ROLE_ADMIN',
  'ROLE_SUPER_ADMIN',
  'ROLE_USER',
] as const;

const makeVisualQaAdminLeafUser = (
  index: number,
  data: VisualQaAdminCommunityLeafData,
) => ({
  id: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum'
      ? Number.MAX_SAFE_INTEGER
      : index,
  email: data === 'unbroken-token'
    ? `visualqa-${'X'.repeat(180)}@example.invalid`
    : data === 'long-korean'
      ? `visualqa-${'long'.repeat(40)}@example.invalid`
      : `visualqa-user-${index}@example.invalid`,
  name: visualQaAdminCommunityLeafCopy(data, `Visual QA 사용자 ${index}`),
  favoriteTeam: data === 'null-optional' || index % 2 === 0 ? undefined : 'LG',
  createdAt: '2000-01-01T00:00:00.000Z',
  postCount: data === 'boundary-minimum'
    ? 0
    : data === 'boundary-maximum' || data === 'maximum-supported'
      ? Number.MAX_SAFE_INTEGER
      : index * 3,
  role: visualQaAdminLeafUserRoles[(index - 1) % visualQaAdminLeafUserRoles.length],
});

const visualQaAdminLeafCount = (
  data: VisualQaAdminCommunityLeafData,
  populatedCount = 1,
) => data === 'empty'
  ? 0
  : data === 'maximum-supported'
    ? 50
    : data === 'populated'
      ? populatedCount
      : 1;

type VisualQaAdminGameStatusData =
  | 'empty'
  | 'clean'
  | 'mismatch-only'
  | 'non-canonical-only'
  | 'mixed'
  | 'repair-dry-run'
  | 'repair-applied'
  | 'tracker-draft'
  | 'tracker-requested'
  | 'tracker-done'
  | 'closure-pass'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaAdminGameStatusSystem =
  | 'idle'
  | 'initial-loading'
  | 'diagnosis-loading'
  | 'repair-loading'
  | 'suggestions-loading'
  | 'suggestions-error'
  | 'tracker-loading'
  | 'tracker-saving'
  | 'panel-error'
  | 'tracker-message'
  | 'action-success'
  | 'copy-done'
  | 'copy-error'
  | 'manual-required';

const visualQaAdminGameStatusCopy = (
  data: VisualQaAdminGameStatusData,
  fallback: string,
) => data === 'long-korean'
  ? '비생산 Visual QA에서 가장 좁은 관리자 모바일 화면의 긴 한국어 경기 상태 진단 문구와 정제 이력이 카드 및 표 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다.'
  : data === 'unbroken-token'
    ? `MOCK-GAME-STATUS-${'UNBROKEN'.repeat(34)}`
    : fallback;

const makeVisualQaGameStatusMismatch = (
  index: number,
  data: VisualQaAdminGameStatusData,
): AdminGameStatusMismatch => ({
  gameId: `MOCK-MISMATCH-${index}`,
  gameDate: `2026-08-${String(29 - ((index - 1) % 14)).padStart(2, '0')}`,
  startTime: '18:30:00',
  rawStatus: 'MOCK_RAW_STATUS',
  normalizedRawStatus: 'MOCK_NORMALIZED_STATUS',
  effectiveStatus: 'MOCK_EFFECTIVE_STATUS',
  homeScore: 7,
  awayScore: 4,
  inningScoreCount: 9,
  hasKnownScore: true,
  hasInningScores: true,
  reasons: [visualQaAdminGameStatusCopy(data, `비생산 Visual QA mismatch 사유 ${index}`)],
});

const makeVisualQaNonCanonicalGame = (
  index: number,
  data: VisualQaAdminGameStatusData,
): AdminNonCanonicalGame => ({
  gameId: `MOCK-NON-CANONICAL-${index}`,
  gameDate: `2026-08-${String(29 - ((index - 1) % 14)).padStart(2, '0')}`,
  startTime: '18:30:00',
  rawStatus: 'MOCK_RAW_STATUS',
  homeTeam: visualQaAdminGameStatusCopy(data, `MOCK_HOME_${index}`),
  awayTeam: visualQaAdminGameStatusCopy(data, `MOCK_AWAY_${index}`),
  homeScore: null,
  awayScore: null,
  reasons: [visualQaAdminGameStatusCopy(data, `비생산 Visual QA 비정상 팀 코드 ${index}`)],
});

const makeVisualQaGameScoreSyncResult = (
  index: number,
): AdminGameScoreSyncResult => ({
  gameId: `MOCK-MISMATCH-${index}`,
  homeScore: 7,
  awayScore: 4,
  gameStatus: 'MOCK_EFFECTIVE_STATUS',
  inningScoreCount: 9,
  synced: true,
  usedInningScores: true,
  winningTeam: `MOCK_HOME_${index}`,
  winningScore: 7,
});

const makeVisualQaCleanupTracker = ({
  startDate,
  endDate = startDate,
  status,
  copy,
  gameIds,
  includeArtifacts = false,
  compareStatus,
  updatedAt = '2026-08-29T09:00:00+09:00',
}: {
  startDate: string;
  endDate?: string;
  status: AdminNonCanonicalCleanupTrackerStatus;
  copy: string;
  gameIds: string[];
  includeArtifacts?: boolean;
  compareStatus?: 'PASS' | 'FAIL';
  updatedAt?: string;
}): AdminNonCanonicalCleanupTrackerEntry => ({
  startDate,
  endDate,
  ticketUrl: `https://example.invalid/visual-qa/${encodeURIComponent(startDate)}`,
  assignee: copy,
  status,
  note: [
    copy,
    ...(includeArtifacts ? [
      '- summary_json: reports/visual-qa/mock/summary.json',
      '- handoff_md: reports/visual-qa/mock/handoff.md',
    ] : []),
    ...(compareStatus ? [
      `[closure-sync 2026-08-29T00:00:00Z] compare=${compareStatus} tracker=${status} resolved=${compareStatus === 'PASS' ? 1 : 0} remaining=${compareStatus === 'PASS' ? 0 : 1} new=0`,
    ] : []),
  ].join('\n'),
  updatedAt,
  gameIds,
});

const buildVisualQaAdminGameStatusState = (
  data: VisualQaAdminGameStatusData,
  system: VisualQaAdminGameStatusSystem,
) => {
  const rangeStart = '2026-08-29';
  const rangeEnd = data === 'empty' ? rangeStart : '2026-08-30';
  const copy = visualQaAdminGameStatusCopy(data, '비생산 Visual QA 정제 이력');
  const maximum = data === 'maximum-supported';
  const mismatchCount = maximum
    ? 50
    : data === 'mismatch-only'
      || data === 'mixed'
      || data === 'repair-dry-run'
      || data === 'repair-applied'
      || data === 'long-korean'
      || data === 'unbroken-token'
        ? 1
        : 0;
  const nonCanonicalCount = maximum
    ? 50
    : data === 'non-canonical-only'
      || data === 'mixed'
      || data === 'repair-dry-run'
      || data === 'repair-applied'
      || data === 'tracker-draft'
      || data === 'tracker-requested'
      || data === 'long-korean'
      || data === 'unbroken-token'
        ? 1
        : 0;
  const mismatches = Array.from(
    { length: mismatchCount },
    (_, index) => makeVisualQaGameStatusMismatch(index + 1, data),
  );
  const nonCanonicalGames = Array.from(
    { length: nonCanonicalCount },
    (_, index) => makeVisualQaNonCanonicalGame(index + 1, data),
  );
  const mismatchResult: AdminGameStatusMismatchBatchResult | null = data === 'empty'
    ? null
    : {
      startDate: rangeStart,
      endDate: rangeEnd,
      totalGames: Math.max(1, mismatchCount + nonCanonicalCount),
      mismatchCount,
      mismatches,
      nonCanonicalCount,
      nonCanonicalGames,
    };
  const hasRepairResult = data === 'repair-dry-run'
    || data === 'repair-applied'
    || maximum;
  const repairResult: AdminGameStatusRepairBatchResult | null = hasRepairResult
    ? {
      startDate: rangeStart,
      endDate: rangeEnd,
      dryRun: data === 'repair-dry-run',
      totalGames: Math.max(1, mismatchCount + nonCanonicalCount),
      mismatchCount,
      repairedCount: mismatchCount,
      mismatches,
      repairedGames: Array.from(
        { length: mismatchCount },
        (_, index) => makeVisualQaGameScoreSyncResult(index + 1),
      ),
      nonCanonicalCount,
      nonCanonicalGames,
    }
    : null;
  const trackerStatus: AdminNonCanonicalCleanupTrackerStatus = data === 'tracker-draft'
    ? 'draft'
    : data === 'tracker-requested'
      ? 'requested'
      : data === 'tracker-done'
        ? 'done'
        : 'in_progress';
  const hasCurrentTracker = maximum
    || data === 'mixed'
    || data === 'repair-dry-run'
    || data === 'repair-applied'
    || data === 'tracker-draft'
    || data === 'tracker-requested'
    || data === 'tracker-done'
    || data === 'closure-pass'
    || data === 'long-korean'
    || data === 'unbroken-token';
  const currentTracker = hasCurrentTracker
    ? makeVisualQaCleanupTracker({
      startDate: rangeStart,
      endDate: rangeEnd,
      status: trackerStatus,
      copy,
      gameIds: maximum || data === 'closure-pass'
        ? ['MOCK-RESOLVED-1']
        : nonCanonicalGames.map((game) => game.gameId),
      includeArtifacts: maximum || data === 'mixed' || data === 'repair-applied',
      compareStatus: data === 'closure-pass' ? 'PASS' : hasCurrentTracker ? 'FAIL' : undefined,
    })
    : null;
  const historicalTrackers = maximum
    ? Array.from({ length: 49 }, (_, index) => {
      const historyDate = new Date(Date.UTC(2026, 5, index + 1)).toISOString().slice(0, 10);
      const statuses: AdminNonCanonicalCleanupTrackerStatus[] = [
        'draft',
        'requested',
        'in_progress',
        'done',
      ];
      return makeVisualQaCleanupTracker({
        startDate: historyDate,
        status: statuses[index % statuses.length],
        copy: `비생산 Visual QA 정제 이력 ${index + 1}`,
        gameIds: [`MOCK-HISTORY-${index + 1}`],
        includeArtifacts: index === 0,
        compareStatus: index % 2 === 0 ? 'PASS' : 'FAIL',
        updatedAt: `2026-08-${String(28 - (index % 20)).padStart(2, '0')}T09:00:00+09:00`,
      });
    })
    : [];
  const recommendationCount = maximum ? 14 : data === 'empty' || data === 'clean' ? 0 : 1;
  const recentRecommendations = Array.from({ length: recommendationCount }, (_, index) => ({
    gameDate: `2026-08-${String(29 - index).padStart(2, '0')}`,
    mismatchCount: Math.max(1, mismatchCount),
    nonCanonicalCount: Math.max(1, nonCanonicalCount),
    issueCount: Math.max(2, mismatchCount + nonCanonicalCount),
    effectiveStatuses: ['MOCK_EFFECTIVE_STATUS'],
  }));
  const initialLoading = system === 'initial-loading';
  const panelError = system === 'manual-required'
    ? MANUAL_BASEBALL_DATA_REQUIRED_CODE
    : system === 'panel-error'
      ? visualQaAdminGameStatusCopy(data, '비생산 Visual QA 경기 상태 요청 오류')
      : null;
  const suggestionsError = system === 'suggestions-error'
    ? visualQaAdminGameStatusCopy(data, '비생산 Visual QA 최근 이슈 조회 오류')
    : null;
  const defaultActionMessage = data === 'repair-dry-run'
    ? '비생산 Visual QA dry-run 완료'
    : data === 'repair-applied'
      ? '비생산 Visual QA 실제 복구 완료'
      : null;

  return {
    today: rangeStart,
    startDate: rangeStart,
    endDate: rangeEnd,
    loadingMismatches: initialLoading || system === 'diagnosis-loading',
    loadingRepair: system === 'repair-loading',
    loadingSuggestions: initialLoading || system === 'suggestions-loading',
    loadingCleanupTrackers: initialLoading || system === 'tracker-loading',
    savingCleanupTracker: system === 'tracker-saving',
    panelError,
    suggestionsError,
    lastActionMessage: system === 'action-success'
      ? visualQaAdminGameStatusCopy(data, '비생산 Visual QA 진단 작업 완료')
      : defaultActionMessage,
    mismatchResult,
    repairResult,
    recentRecommendations,
    cleanupTrackers: [...(currentTracker ? [currentTracker] : []), ...historicalTrackers],
    nonCanonicalCopyState: system === 'copy-done'
      ? 'done'
      : system === 'copy-error'
        ? 'error'
        : 'idle',
    cleanupTicketUrl: currentTracker?.ticketUrl ?? (nonCanonicalCount > 0
      ? 'https://example.invalid/visual-qa/draft'
      : ''),
    cleanupAssignee: currentTracker?.assignee ?? (nonCanonicalCount > 0 ? copy : ''),
    cleanupStatus: trackerStatus,
    cleanupNote: currentTracker ? copy : nonCanonicalCount > 0 ? copy : '',
    cleanupSavedAt: currentTracker?.updatedAt ?? null,
    cleanupTrackerMessage: system === 'tracker-message'
      ? visualQaAdminGameStatusCopy(data, '비생산 Visual QA tracker 저장 완료')
      : null,
  };
};

type VisualQaAdminOffseasonData =
  | 'empty'
  | 'populated'
  | 'null-optional'
  | 'boundary-minimum'
  | 'boundary-maximum'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaAdminOffseasonSystem =
  | 'idle'
  | 'list-loading'
  | 'load-error'
  | 'success-message'
  | 'csv-importing'
  | 'csv-success'
  | 'csv-many-errors'
  | 'quality-filter-empty'
  | 'create-dialog'
  | 'edit-dialog'
  | 'delete-dialog'
  | 'create-submitting'
  | 'edit-submitting'
  | 'delete-submitting'
  | 'content-fallback'
  | 'results-fallback'
  | 'dialogs-fallback';

const makeVisualQaAdminOffseasonMovement = (
  id: number,
  overrides: Partial<AdminOffseasonMovement> = {},
): AdminOffseasonMovement => ({
  id,
  movementDate: '2000-01-01',
  section: ['FA', '트레이드', '외국인', '방출/웨이버', '군 관련', '기타'][id % 6],
  teamCode: FRANCHISE_TEAM_IDS[id % FRANCHISE_TEAM_IDS.length] ?? 'LG',
  playerName: `MOCK 비생산 선수 ${id}`,
  summary: `MOCK 비생산 이동 요약 ${id}`,
  details: `MOCK 비생산 이동 상세 메모 ${id}`,
  contractTerm: `MOCK ${id}년`,
  contractValue: `MOCK 계약 규모 ${id}`,
  optionDetails: `MOCK 옵션 ${id}`,
  counterpartyTeam: 'LG',
  counterpartyDetails: `MOCK 반대급부 ${id}`,
  sourceLabel: `MOCK 비생산 출처 ${id}`,
  sourceUrl: `https://example.invalid/visual-qa/offseason/${id}`,
  announcedAt: '2000-01-01T00:00:00',
  createdAt: '2000-01-01T00:00:00',
  updatedAt: '2000-01-01T00:00:00',
  ...overrides,
});

const visualQaAdminOffseasonLongKorean =
  '비생산 Visual QA 모바일 화면에서 선수명과 이동 요약, 계약 조건, 출처, 상세 메모가 카드와 표 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 긴 한국어 문구입니다. '.repeat(4);
const visualQaAdminOffseasonUnbroken = `MOCK_OFFSEASON_${'UNBROKEN'.repeat(44)}`;

const resolveVisualQaAdminOffseasonMovements = (
  data: VisualQaAdminOffseasonData,
): AdminOffseasonMovement[] => {
  switch (data) {
    case 'empty':
      return [];
    case 'populated':
      return Array.from({ length: 6 }, (_, index) => makeVisualQaAdminOffseasonMovement(index + 1));
    case 'null-optional':
      return [makeVisualQaAdminOffseasonMovement(7, {
        summary: null,
        details: null,
        contractTerm: null,
        contractValue: null,
        optionDetails: null,
        counterpartyTeam: null,
        counterpartyDetails: null,
        sourceLabel: null,
        sourceUrl: null,
        announcedAt: null,
        createdAt: null,
        updatedAt: null,
      })];
    case 'boundary-minimum':
      return [makeVisualQaAdminOffseasonMovement(1, {
        playerName: 'MOCK 가',
        summary: 'M',
        details: 'M',
        contractTerm: '1',
        contractValue: '0',
        optionDetails: '0',
        counterpartyDetails: 'M',
        sourceLabel: 'M',
      })];
    case 'boundary-maximum':
      return [makeVisualQaAdminOffseasonMovement(2_147_483_647, {
        playerName: `MOCK 경계 최대 ${'선수'.repeat(24)}`,
        summary: `MOCK 경계 최대 ${'요약'.repeat(56)}`,
        details: `MOCK 경계 최대 ${'상세'.repeat(80)}`,
        contractTerm: `MOCK ${'계약기간'.repeat(20)}`,
        contractValue: `MOCK ${'계약규모'.repeat(20)}`,
        optionDetails: `MOCK ${'옵션'.repeat(24)}`,
        sourceLabel: `MOCK ${'출처'.repeat(24)}`,
      })];
    case 'long-korean':
      return [makeVisualQaAdminOffseasonMovement(8, {
        playerName: `MOCK ${visualQaAdminOffseasonLongKorean}`,
        summary: visualQaAdminOffseasonLongKorean,
        details: visualQaAdminOffseasonLongKorean,
        contractTerm: visualQaAdminOffseasonLongKorean,
        contractValue: visualQaAdminOffseasonLongKorean,
        optionDetails: visualQaAdminOffseasonLongKorean,
        counterpartyDetails: visualQaAdminOffseasonLongKorean,
        sourceLabel: visualQaAdminOffseasonLongKorean,
      })];
    case 'unbroken-token':
      return [makeVisualQaAdminOffseasonMovement(9, {
        playerName: visualQaAdminOffseasonUnbroken,
        summary: visualQaAdminOffseasonUnbroken,
        details: visualQaAdminOffseasonUnbroken,
        contractTerm: visualQaAdminOffseasonUnbroken,
        contractValue: visualQaAdminOffseasonUnbroken,
        optionDetails: visualQaAdminOffseasonUnbroken,
        counterpartyDetails: visualQaAdminOffseasonUnbroken,
        sourceLabel: visualQaAdminOffseasonUnbroken,
      })];
    case 'maximum-supported':
      return Array.from({ length: 50 }, (_, index) => makeVisualQaAdminOffseasonMovement(index + 1, {
        playerName: `MOCK 최대 비생산 선수 ${index + 1}`,
      }));
  }
};

const buildVisualQaAdminOffseasonState = (
  data: VisualQaAdminOffseasonData,
  system: VisualQaAdminOffseasonSystem,
) => {
  const canonicalRows = resolveVisualQaAdminOffseasonMovements(data);
  const dialogMovement = canonicalRows[0] ?? makeVisualQaAdminOffseasonMovement(1);
  const formData = {
    movementDate: dialogMovement.movementDate,
    section: dialogMovement.section,
    teamCode: dialogMovement.teamCode,
    playerName: dialogMovement.playerName,
    summary: dialogMovement.summary ?? '',
    details: dialogMovement.details ?? '',
    contractTerm: dialogMovement.contractTerm ?? '',
    contractValue: dialogMovement.contractValue ?? '',
    optionDetails: dialogMovement.optionDetails ?? '',
    counterpartyTeam: dialogMovement.counterpartyTeam ?? '',
    counterpartyDetails: dialogMovement.counterpartyDetails ?? '',
    sourceLabel: dialogMovement.sourceLabel ?? '',
    sourceUrl: dialogMovement.sourceUrl ?? '',
    announcedAt: dialogMovement.announcedAt ?? '',
  };
  const createDialog = system === 'create-dialog' || system === 'create-submitting' || system === 'dialogs-fallback';
  const editDialog = system === 'edit-dialog' || system === 'edit-submitting';
  const deleteDialog = system === 'delete-dialog' || system === 'delete-submitting';
  const csvManyErrors = Array.from(
    { length: 12 },
    (_, index) => `${index + 2}행: MOCK 비생산 CSV 오류 ${visualQaAdminOffseasonUnbroken}`,
  );

  return {
    active: true as const,
    movements: system === 'list-loading' ? [] : canonicalRows,
    loading: system === 'list-loading',
    submitting: system.endsWith('-submitting'),
    importingCsv: system === 'csv-importing',
    error: system === 'load-error'
      ? `MOCK 비생산 목록 오류 ${visualQaAdminOffseasonLongKorean}`
      : null,
    successMessage: system === 'success-message'
      ? `MOCK 비생산 저장 완료 ${visualQaAdminOffseasonLongKorean}`
      : null,
    csvReport: system === 'csv-success' || system === 'csv-many-errors'
      ? {
        fileName: system === 'csv-many-errors'
          ? `MOCK-${visualQaAdminOffseasonUnbroken}.csv`
          : 'MOCK-offseason-success.csv',
        totalRows: system === 'csv-many-errors' ? 50 : 3,
        createdCount: system === 'csv-many-errors' ? 1 : 2,
        updatedCount: 1,
        failedCount: system === 'csv-many-errors' ? csvManyErrors.length : 0,
        errors: system === 'csv-many-errors' ? csvManyErrors : [],
      }
      : null,
    search: '',
    sectionFilter: 'ALL',
    teamFilter: 'ALL',
    fromDate: '',
    toDate: '',
    qualityFilter: system === 'quality-filter-empty' ? 'MISSING_SUMMARY' as const : 'ALL' as const,
    dialogOpen: createDialog || editDialog,
    editingMovement: editDialog ? dialogMovement : null,
    deleteTarget: deleteDialog ? dialogMovement : null,
    formData,
    contentPhase: system === 'content-fallback' ? 'fallback' as const : 'resolved' as const,
    resultsPhase: system === 'results-fallback' ? 'fallback' as const : 'resolved' as const,
    dialogsPhase: system === 'dialogs-fallback' ? 'fallback' as const : 'resolved' as const,
  };
};

const visualQaAdminOffseasonQualityOptions = [
  { value: 'ALL', label: '전체', hint: 'MOCK 비생산 전체 이동' },
  { value: 'MISSING_SUMMARY', label: '요약 없음', hint: 'MOCK 비생산 요약 누락' },
  { value: 'MISSING_DETAILS', label: '상세 메모 없음', hint: 'MOCK 비생산 상세 누락' },
  { value: 'MISSING_SOURCE', label: '출처 없음', hint: 'MOCK 비생산 출처 누락' },
  { value: 'MISSING_STRUCTURED', label: '구조화 없음', hint: 'MOCK 비생산 구조화 누락' },
] as const;

const buildVisualQaAdminOffseasonContentProps = (
  data: VisualQaAdminOffseasonData,
  preset: Exclude<VisualQaAdminOffseasonSystem, 'content-fallback'>,
  interaction: string,
  targetId: string | undefined,
) => {
  const state = buildVisualQaAdminOffseasonState(data, preset);
  const movements = state.movements;
  const filteredMovements = preset === 'quality-filter-empty' ? [] : movements;
  const qualityCounts = {
    ALL: movements.length,
    MISSING_SUMMARY: movements.filter((movement) => !movement.summary?.trim()).length,
    MISSING_DETAILS: movements.filter((movement) => !movement.details?.trim()).length,
    MISSING_SOURCE: movements.filter((movement) => (
      !movement.sourceLabel?.trim() && !movement.sourceUrl?.trim()
    )).length,
    MISSING_STRUCTURED: movements.filter((movement) => !(
      movement.contractTerm?.trim()
      || movement.contractValue?.trim()
      || movement.optionDetails?.trim()
      || movement.counterpartyTeam?.trim()
      || movement.counterpartyDetails?.trim()
    )).length,
  };
  const activeQualityOption = visualQaAdminOffseasonQualityOptions.find(
    ({ value }) => value === state.qualityFilter,
  ) ?? visualQaAdminOffseasonQualityOptions[0];
  const callbackCounts = new Map<string, number>();
  const trackedCallback = <Args extends unknown[]>(
    name: string,
    validate?: (...args: Args) => void,
  ) => (...args: Args) => {
    const nextCount = (callbackCounts.get(name) ?? 0) + 1;
    callbackCounts.set(name, nextCount);
    if (nextCount !== 1) {
      throw new Error(`Admin offseason content Visual QA callback repeated: ${name}`);
    }
    validate?.(...args);
  };
  const expectValue = (name: string, actual: string, expected: string) => {
    if (actual !== expected) {
      throw new Error(
        `Admin offseason content Visual QA callback ${name} expected ${expected} but received ${actual}`,
      );
    }
  };

  return {
    successMessage: state.successMessage,
    error: state.error,
    movements,
    filteredMovements,
    loading: state.loading,
    importingCsv: state.importingCsv,
    submitting: state.submitting,
    csvReport: state.csvReport,
    search: state.search,
    sectionFilter: state.sectionFilter,
    teamFilter: state.teamFilter,
    fromDate: state.fromDate,
    toDate: state.toDate,
    qualityFilter: state.qualityFilter,
    qualityOptions: [...visualQaAdminOffseasonQualityOptions],
    activeQualityOption,
    qualityCounts,
    summaryCount: movements.filter((movement) => movement.summary?.trim()).length,
    detailsCount: movements.filter((movement) => movement.details?.trim()).length,
    structuredCount: movements.length - qualityCounts.MISSING_STRUCTURED,
    sourcedCount: movements.length - qualityCounts.MISSING_SOURCE,
    dialogOpen: state.dialogOpen,
    editingMovement: state.editingMovement,
    deleteTarget: state.deleteTarget,
    formData: state.formData,
    onSearchChange: trackedCallback<[string]>('onSearchChange', (value) => {
      if (interaction === 'input' && targetId === 'search') {
        expectValue('onSearchChange', value, 'MOCK 모바일 검색 입력');
      }
    }),
    onSectionFilterChange: trackedCallback<[string]>('onSectionFilterChange'),
    onTeamFilterChange: trackedCallback<[string]>('onTeamFilterChange', (value) => {
      if (interaction === 'change' && targetId === 'team-filter') {
        expectValue('onTeamFilterChange', value, 'LG');
      }
    }),
    onFromDateChange: trackedCallback<[string]>('onFromDateChange'),
    onToDateChange: trackedCallback<[string]>('onToDateChange'),
    onApplyFilters: trackedCallback('onApplyFilters'),
    onResetFilters: trackedCallback('onResetFilters'),
    onQualityFilterChange: trackedCallback<[string]>('onQualityFilterChange'),
    onRefresh: trackedCallback('onRefresh'),
    onDownloadCsvTemplate: trackedCallback('onDownloadCsvTemplate'),
    onOpenCsvImport: trackedCallback('onOpenCsvImport'),
    onOpenCreateDialog: trackedCallback('onOpenCreateDialog'),
    onOpenEditDialog: trackedCallback<[AdminOffseasonMovement]>('onOpenEditDialog'),
    onDeleteTargetChange: trackedCallback<[AdminOffseasonMovement | null]>(
      'onDeleteTargetChange',
    ),
    onDialogClose: trackedCallback('onDialogClose'),
    onUpdateField: trackedCallback<[string, string]>('onUpdateField', (field, value) => {
      if (interaction === 'input' && targetId === 'dialog-summary') {
        expectValue('onUpdateField field', field, 'summary');
        expectValue('onUpdateField value', value, 'MOCK 비생산 모바일 요약 입력');
      }
      if (interaction === 'change' && targetId === 'dialog-section') {
        expectValue('onUpdateField field', field, 'section');
        expectValue('onUpdateField value', value, '기타');
      }
    }),
    onSubmit: trackedCallback('onSubmit'),
    onDelete: trackedCallback('onDelete'),
    visualQaControlledState: true as const,
    visualQaStateOverride: {
      resultsPhase: state.resultsPhase,
      dialogsPhase: state.dialogsPhase,
    },
  };
};

type VisualQaAdminOffseasonResultsPreset =
  | 'idle'
  | 'loading'
  | 'filtered-empty'
  | 'csv-success'
  | 'csv-single-error'
  | 'csv-many-errors'
  | 'csv-boundary-maximum'
  | 'csv-pressure'
  | 'csv-success-loading';

type VisualQaAdminOffseasonDialogsPreset =
  | 'create-dialog'
  | 'edit-dialog'
  | 'delete-dialog'
  | 'create-submitting'
  | 'edit-submitting'
  | 'delete-submitting';

const buildVisualQaAdminOffseasonResultsProps = (
  data: VisualQaAdminOffseasonData,
  preset: VisualQaAdminOffseasonResultsPreset,
) => {
  const movements = resolveVisualQaAdminOffseasonMovements(data);
  const selectedMovement = movements[0] ?? makeVisualQaAdminOffseasonMovement(1);
  const callbackCounts = new Map<string, number>();
  const trackedMovementCallback = (name: string) => (movement: AdminOffseasonMovement | null) => {
    const nextCount = (callbackCounts.get(name) ?? 0) + 1;
    callbackCounts.set(name, nextCount);
    if (nextCount !== 1) {
      throw new Error(`Admin offseason results Visual QA callback repeated: ${name}`);
    }
    if (movement !== selectedMovement) {
      throw new Error(`Admin offseason results Visual QA callback identity mismatch: ${name}`);
    }
  };
  const manyErrors = Array.from(
    { length: 12 },
    (_, index) => `${index + 2}행: MOCK 비생산 CSV 오류 ${visualQaAdminOffseasonUnbroken}`,
  );
  const csvReport = (() => {
    if (preset === 'csv-success' || preset === 'csv-success-loading') {
      return {
        fileName: 'MOCK-offseason-success.csv',
        totalRows: 3,
        createdCount: 2,
        updatedCount: 1,
        failedCount: 0,
        errors: [],
      };
    }
    if (preset === 'csv-single-error') {
      return {
        fileName: 'MOCK-offseason-single-error.csv',
        totalRows: 1,
        createdCount: 0,
        updatedCount: 0,
        failedCount: 1,
        errors: ['2행: MOCK 비생산 필수값 누락'],
      };
    }
    if (preset === 'csv-many-errors') {
      return {
        fileName: 'MOCK-offseason-many-errors.csv',
        totalRows: 50,
        createdCount: 1,
        updatedCount: 0,
        failedCount: manyErrors.length,
        errors: manyErrors,
      };
    }
    if (preset === 'csv-boundary-maximum') {
      return {
        fileName: 'MOCK-offseason-boundary-maximum.csv',
        totalRows: 999_999,
        createdCount: 499_999,
        updatedCount: 499_999,
        failedCount: 1,
        errors: ['999999행: MOCK 비생산 최대 행 경계 오류'],
      };
    }
    if (preset === 'csv-pressure') {
      return {
        fileName: `MOCK-${visualQaAdminOffseasonUnbroken}.csv`,
        totalRows: 50,
        createdCount: 0,
        updatedCount: 0,
        failedCount: manyErrors.length,
        errors: manyErrors,
      };
    }
    return null;
  })();

  return {
    csvReport,
    movements,
    filteredMovements: preset === 'filtered-empty' ? [] : movements,
    loading: preset === 'loading' || preset === 'csv-success-loading',
    activeQualityOption: preset === 'filtered-empty'
      ? visualQaAdminOffseasonQualityOptions[1]
      : visualQaAdminOffseasonQualityOptions[0],
    onOpenEditDialog: trackedMovementCallback('onOpenEditDialog'),
    onDeleteTargetChange: trackedMovementCallback('onDeleteTargetChange'),
  };
};

const buildVisualQaAdminOffseasonDialogsProps = (
  data: VisualQaAdminOffseasonData,
  preset: VisualQaAdminOffseasonDialogsPreset,
  interaction: string,
  targetId: string | undefined,
) => {
  const baseSystem = preset.startsWith('edit')
    ? 'edit-dialog'
    : preset.startsWith('delete')
      ? 'delete-dialog'
      : 'create-dialog';
  const state = buildVisualQaAdminOffseasonState(data, baseSystem);
  const emptyFormData: AdminOffseasonMovementPayload = {
    movementDate: '',
    section: 'FA',
    teamCode: 'DB',
    playerName: '',
    summary: '',
    details: '',
    contractTerm: '',
    contractValue: '',
    optionDetails: '',
    counterpartyTeam: '',
    counterpartyDetails: '',
    sourceLabel: '',
    sourceUrl: '',
    announcedAt: '',
  };
  const movement = state.editingMovement ?? state.deleteTarget
    ?? state.movements[0]
    ?? makeVisualQaAdminOffseasonMovement(1);
  const deleteInteraction = targetId?.startsWith('delete-') === true;
  const callbackCounts = new Map<string, number>();
  const trackedCallback = <Args extends unknown[]>(
    name: string,
    validate?: (...args: Args) => void,
  ) => (...args: Args) => {
    const nextCount = (callbackCounts.get(name) ?? 0) + 1;
    callbackCounts.set(name, nextCount);
    if (nextCount !== 1) {
      throw new Error(`Admin offseason dialogs Visual QA callback repeated: ${name}`);
    }
    validate?.(...args);
  };
  const expectedUpdates: Partial<Record<string, [string, string]>> = {
    'player-name': ['playerName', 'MOCK 직접 모바일 선수 입력'],
    summary: ['summary', 'MOCK 직접 모바일 요약 입력'],
    'source-url': ['sourceUrl', 'https://example.invalid/direct-dialog-source'],
    section: ['section', '기타'],
    team: ['teamCode', 'LG'],
  };

  return {
    dialogOpen: deleteInteraction ? false : state.dialogOpen,
    editingMovement: deleteInteraction ? null : state.editingMovement,
    deleteTarget: deleteInteraction ? movement : state.deleteTarget,
    submitting: preset.endsWith('-submitting'),
    formData: data === 'empty' ? emptyFormData : state.formData,
    onDialogClose: trackedCallback('onDialogClose'),
    onDeleteTargetChange: trackedCallback<[AdminOffseasonMovement | null]>(
      'onDeleteTargetChange',
    ),
    onUpdateField: trackedCallback<[string, string]>('onUpdateField', (field, value) => {
      const expected = targetId ? expectedUpdates[targetId] : undefined;
      if ((interaction === 'input' || interaction === 'change')
        && (!expected || field !== expected[0] || value !== expected[1])) {
        throw new Error(
          `Admin offseason dialogs Visual QA callback expected ${expected?.join(':') ?? '<missing>'} but received ${field}:${value}`,
        );
      }
    }),
    onSubmit: trackedCallback('onSubmit'),
    onDelete: trackedCallback('onDelete'),
    visualQaControlledState: true as const,
  };
};

const ADMIN_AI_MOBILE_SURFACE = 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none';

export const adminStateAdapters: Record<string, ComponentStateAdapter> = {
  'admin.offseason-movement-dialogs': (context) => {
    const supportedData = new Set<VisualQaAdminOffseasonData>([
      'empty', 'populated', 'null-optional', 'boundary-minimum',
      'boundary-maximum', 'long-korean', 'unbroken-token', 'maximum-supported',
    ]);
    const supportedPresets = new Set<VisualQaAdminOffseasonDialogsPreset>([
      'create-dialog', 'edit-dialog', 'delete-dialog',
      'create-submitting', 'edit-submitting', 'delete-submitting',
    ]);
    const interactionTargets = {
      hover: new Set(['create-close', 'create-cancel', 'create-submit', 'delete-close', 'delete-cancel', 'delete-confirm']),
      'focus-visible': new Set([
        'movement-date', 'section', 'team', 'player-name', 'summary', 'details',
        'contract-term', 'source-url', 'create-submit', 'delete-confirm',
      ]),
      pressed: new Set(['create-close', 'create-cancel', 'create-submit', 'delete-close', 'delete-cancel', 'delete-confirm']),
      input: new Set(['player-name', 'summary', 'source-url']),
      change: new Set(['section', 'team']),
      'keyboard-navigation': new Set(['create-focus-loop']),
    } as const;
    const data = context.states.data as VisualQaAdminOffseasonData | undefined;
    const preset = context.variants.preset as VisualQaAdminOffseasonDialogsPreset | undefined;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin offseason dialogs state: ${data ?? 'none'}:${context.states.system ?? 'none'}:${preset ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    };
    if (
      Object.keys(context.states).length !== 4
      || Object.keys(context.variants).length !== 2
      || context.states.permissions !== 'admin'
      || context.states.system !== 'idle'
      || context.variants.theme !== 'dark'
      || !data
      || !supportedData.has(data)
      || !preset
      || !supportedPresets.has(preset)
      || !interaction
    ) return failClosed();
    if (interaction === 'default') {
      if (targetId !== undefined
        || (preset === 'create-dialog' ? true : data === 'populated') === false) {
        return failClosed();
      }
    } else {
      const targets = interactionTargets[interaction as keyof typeof interactionTargets];
      if (data !== 'maximum-supported'
        || preset !== 'create-dialog'
        || !targets
        || !targetId
        || !targets.has(targetId)) {
        return failClosed();
      }
    }
    return {
      props: buildVisualQaAdminOffseasonDialogsProps(data, preset, interaction, targetId),
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.offseason-movement-content': (context) => {
    const supportedData = new Set<VisualQaAdminOffseasonData>([
      'empty', 'populated', 'null-optional', 'boundary-minimum',
      'boundary-maximum', 'long-korean', 'unbroken-token', 'maximum-supported',
    ]);
    const supportedPresets = new Set<Exclude<VisualQaAdminOffseasonSystem, 'content-fallback'>>([
      'idle', 'list-loading', 'load-error', 'success-message', 'csv-importing',
      'csv-success', 'csv-many-errors', 'quality-filter-empty', 'create-dialog',
      'edit-dialog', 'delete-dialog', 'create-submitting', 'edit-submitting',
      'delete-submitting', 'results-fallback', 'dialogs-fallback',
    ]);
    const interactionTargets = {
      hover: new Set(['row-edit', 'row-delete']),
      'focus-visible': new Set(['search', 'create', 'dialog-summary']),
      pressed: new Set(['apply', 'reset', 'delete-confirm']),
      input: new Set(['search', 'dialog-summary']),
      change: new Set(['team-filter', 'dialog-section']),
      'keyboard-navigation': new Set(['dialog-focus-loop']),
    } as const;
    const data = context.states.data as VisualQaAdminOffseasonData | undefined;
    const preset = context.variants.preset as Exclude<
      VisualQaAdminOffseasonSystem,
      'content-fallback'
    > | undefined;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin offseason content state: ${data ?? 'none'}:${context.states.system ?? 'none'}:${preset ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    };

    if (
      Object.keys(context.states).length !== 4
      || Object.keys(context.variants).length !== 2
      || !Object.prototype.hasOwnProperty.call(context.states, 'data')
      || !Object.prototype.hasOwnProperty.call(context.states, 'permissions')
      || !Object.prototype.hasOwnProperty.call(context.states, 'interactions')
      || !Object.prototype.hasOwnProperty.call(context.states, 'system')
      || !Object.prototype.hasOwnProperty.call(context.variants, 'preset')
      || !Object.prototype.hasOwnProperty.call(context.variants, 'theme')
      || context.states.permissions !== 'admin'
      || context.states.system !== 'idle'
      || context.variants.theme !== 'dark'
      || !data
      || !supportedData.has(data)
      || !preset
      || !supportedPresets.has(preset)
      || !interaction
    ) return failClosed();

    if (interaction === 'default') {
      if (targetId !== undefined || (preset !== 'idle' && data !== 'populated')) {
        return failClosed();
      }
    } else {
      const targets = interactionTargets[interaction as keyof typeof interactionTargets];
      if (
        data !== 'maximum-supported'
        || preset !== 'idle'
        || !targets
        || !targetId
        || !targets.has(targetId)
      ) return failClosed();
    }

    const renderResults = (
      props: ComponentProps<typeof OffseasonMovementAdminResultsRuntimeComponent>,
    ) => renderVisualQaOffseasonAdminLazyChild(
      createElement(VisualQaOffseasonMovementAdminResultsRuntime, props),
      '스토브리그 결과를 불러오는 중...',
    );
    const renderDialogs = (
      props: ComponentProps<typeof OffseasonMovementAdminDialogsComponent>,
    ) => renderVisualQaOffseasonAdminLazyChild(
      createElement(VisualQaOffseasonMovementAdminDialogs, props),
      '스토브리그 입력 창을 불러오는 중...',
    );
    const portalPresets = new Set([
      'create-dialog', 'edit-dialog', 'delete-dialog',
      'create-submitting', 'edit-submitting', 'delete-submitting', 'dialogs-fallback',
    ]);
    const portalTargets = new Set([
      'dialog-summary', 'delete-confirm', 'dialog-section', 'dialog-focus-loop',
    ]);

    return {
      props: {
        ...buildVisualQaAdminOffseasonContentProps(data, preset, interaction, targetId),
        visualQaRenderers: { dialogs: renderDialogs, results: renderResults },
      },
      captureSelector: portalPresets.has(preset) || portalTargets.has(targetId ?? '')
        ? 'body'
        : '[data-testid="admin-offseason-content"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.offseason-movement-results': (context) => {
    const supportedData = new Set<VisualQaAdminOffseasonData>([
      'empty', 'populated', 'null-optional', 'boundary-minimum',
      'boundary-maximum', 'long-korean', 'unbroken-token', 'maximum-supported',
    ]);
    const supportedPresets = new Set<VisualQaAdminOffseasonResultsPreset>([
      'idle', 'loading', 'filtered-empty', 'csv-success', 'csv-single-error',
      'csv-many-errors', 'csv-boundary-maximum', 'csv-pressure', 'csv-success-loading',
    ]);
    const interactionTargets = {
      hover: new Set(['source-link', 'edit', 'delete']),
      'focus-visible': new Set(['source-link', 'edit', 'delete']),
      pressed: new Set(['source-link', 'edit', 'delete']),
    } as const;
    const data = context.states.data as VisualQaAdminOffseasonData | undefined;
    const preset = context.variants.preset as VisualQaAdminOffseasonResultsPreset | undefined;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin offseason results state: ${data ?? 'none'}:${context.states.system ?? 'none'}:${preset ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    };
    if (
      Object.keys(context.states).length !== 4
      || Object.keys(context.variants).length !== 2
      || context.states.permissions !== 'admin'
      || context.states.system !== 'idle'
      || context.variants.theme !== 'dark'
      || !data
      || !supportedData.has(data)
      || !preset
      || !supportedPresets.has(preset)
      || !interaction
    ) return failClosed();
    if (interaction === 'default') {
      if (targetId !== undefined || (preset === 'idle' ? true : data === 'populated') === false) {
        return failClosed();
      }
    } else {
      const targets = interactionTargets[interaction as keyof typeof interactionTargets];
      if (data !== 'maximum-supported'
        || preset !== 'idle'
        || !targets
        || !targetId
        || !targets.has(targetId)) {
        return failClosed();
      }
    }
    return {
      props: buildVisualQaAdminOffseasonResultsProps(data, preset),
      captureSelector: '[data-testid="admin-offseason-results-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.offseason-movement-panel': (context) => {
    const supportedData = new Set<VisualQaAdminOffseasonData>([
      'empty', 'populated', 'null-optional', 'boundary-minimum',
      'boundary-maximum', 'long-korean', 'unbroken-token', 'maximum-supported',
    ]);
    const supportedSystems = new Set<VisualQaAdminOffseasonSystem>([
      'idle', 'list-loading', 'load-error', 'success-message', 'csv-importing',
      'csv-success', 'csv-many-errors', 'quality-filter-empty', 'create-dialog',
      'edit-dialog', 'delete-dialog', 'create-submitting', 'edit-submitting',
      'delete-submitting', 'content-fallback', 'results-fallback', 'dialogs-fallback',
    ]);
    const interactionTargets = {
      hover: new Set(['refresh', 'quality-filter', 'row-edit', 'row-delete']),
      'focus-visible': new Set([
        'search', 'section', 'team', 'from-date', 'to-date', 'create', 'dialog-field',
      ]),
      pressed: new Set(['apply', 'reset', 'create', 'delete-confirm']),
      input: new Set(['search', 'dialog-summary']),
      change: new Set(['team-filter', 'dialog-section']),
      'keyboard-navigation': new Set(['dialog-focus-loop']),
    } as const;
    const data = context.states.data as VisualQaAdminOffseasonData | undefined;
    const system = context.states.system;
    const preset = context.variants.preset as VisualQaAdminOffseasonSystem | undefined;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const stateNames = Object.keys(context.states);
    const variantNames = Object.keys(context.variants);
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin offseason movement state: ${data ?? 'none'}:${system ?? 'none'}:${preset ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    };

    if (
      stateNames.length !== 4
      || !stateNames.includes('data')
      || !stateNames.includes('permissions')
      || !stateNames.includes('interactions')
      || !stateNames.includes('system')
      || variantNames.length !== 2
      || !variantNames.includes('preset')
      || !variantNames.includes('theme')
      || context.variants.theme !== 'dark'
      || context.states.permissions !== 'admin'
      || !data
      || !supportedData.has(data)
      || system !== 'idle'
      || !preset
      || !supportedSystems.has(preset)
      || !interaction
    ) return failClosed();

    if (interaction === 'default') {
      if (
        targetId !== undefined
        || (preset === 'idle' ? true : data === 'populated') === false
      ) return failClosed();
    } else {
      const targets = interactionTargets[interaction as keyof typeof interactionTargets];
      if (
        data !== 'maximum-supported'
        || preset !== 'idle'
        || !targets
        || !targetId
        || !targets.has(targetId)
      ) return failClosed();
    }

    const visualQaStateOverride = buildVisualQaAdminOffseasonState(data, preset);
    const renderResults = (
      props: ComponentProps<typeof OffseasonMovementAdminResultsRuntimeComponent>,
    ) => renderVisualQaOffseasonAdminLazyChild(
      createElement(VisualQaOffseasonMovementAdminResultsRuntime, props),
      '스토브리그 결과를 불러오는 중...',
    );
    const renderDialogs = (
      props: ComponentProps<typeof OffseasonMovementAdminDialogsComponent>,
    ) => renderVisualQaOffseasonAdminLazyChild(
      createElement(VisualQaOffseasonMovementAdminDialogs, props),
      '스토브리그 입력 창을 불러오는 중...',
    );
    const portalSystems = new Set<VisualQaAdminOffseasonSystem>([
      'create-dialog', 'edit-dialog', 'delete-dialog',
      'create-submitting', 'edit-submitting', 'delete-submitting', 'dialogs-fallback',
    ]);
    const portalTargets = new Set([
      'dialog-field', 'delete-confirm', 'dialog-summary', 'dialog-section', 'dialog-focus-loop',
    ]);

    return {
      props: {
        active: true,
        visualQaStateOverride,
        visualQaRenderers: {
          content: (
            props: ComponentProps<typeof OffseasonMovementAdminPanelContentComponent>,
          ) => renderVisualQaOffseasonAdminLazyChild(
            createElement(VisualQaOffseasonMovementAdminPanelContent, {
              ...props,
              visualQaRenderers: {
                dialogs: renderDialogs,
                results: renderResults,
              },
            }),
            '스토브리그 관리 패널 로딩 중...',
          ),
        },
      },
      captureSelector: portalSystems.has(preset) || portalTargets.has(targetId ?? '')
        ? 'body'
        : '[data-testid="admin-offseason-movement-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.page-shell': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      single: '관리자 런타임 준비 완료',
      'long-korean': '관리자 화면의 긴 운영 안내가 가장 좁은 모바일 화면에서도 카드 경계와 제목 영역을 침범하지 않고 자연스럽게 여러 줄로 표시됩니다.',
      'unbroken-token': `ADMIN-RUNTIME-${'UNBROKEN'.repeat(24)}`,
    });
    requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      'super-admin': 'super-admin',
    });
    requireStateValue(context, 'interactions', 'default');
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const runtimeContentOverride = phase === 'fallback'
      ? createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-12 text-center text-caption text-slate-300 [overflow-wrap:anywhere]',
          'data-testid': 'admin-page-runtime-fallback',
        },
        '관리자 패널을 준비하고 있습니다.',
      )
      : createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-slate-200 [overflow-wrap:anywhere]',
          'data-testid': 'admin-page-runtime-probe',
        },
        copy,
      );
    return {
      props: { runtimeContentOverride },
      captureSelector: '[data-testid="admin-page-shell"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-slate-950 p-0 shadow-none',
      theme: 'dark',
    };
  },
  'admin.animated-number': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      zero: 'zero',
      single: 'single',
      negative: 'negative',
      decimal: 'decimal',
      'maximum-supported': 'maximum-supported',
      'non-finite': 'non-finite',
    });
    const frame = resolveDeclaredVariant<'initial' | 'midpoint' | 'settled'>(context, 'frame', {
      initial: 'initial',
      midpoint: 'midpoint',
      settled: 'settled',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const valueByData = {
      zero: 0,
      single: 1_000,
      negative: -1_000,
      decimal: 1_234.75,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
      'non-finite': Number.POSITIVE_INFINITY,
    } as const;
    const value = valueByData[data as keyof typeof valueByData];
    const normalizedValue = Number.isFinite(value) ? Math.floor(value) : 0;
    const visualQaDisplayValueOverride = frame === 'initial'
      ? 0
      : frame === 'midpoint'
        ? Math.floor(normalizedValue * 0.9375)
        : normalizedValue;

    return {
      props: {
        value,
        duration: 1_000,
        testId: 'visual-qa-admin-animated-number',
        visualQaDisplayValueOverride,
      },
      captureSelector: '[data-testid="visual-qa-admin-animated-number"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-3xl font-black text-amber-300 shadow-none',
      theme,
    };
  },
  'admin.badge': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    });
    const className = resolveDeclaredVariant<string>(context, 'tone', {
      default: 'border-slate-600 bg-slate-800 text-slate-200',
      'decision-go': 'bg-emerald-500/20 text-emerald-300 border-0',
      'decision-no-go': 'bg-red-500/20 text-red-300 border-0',
      'decision-pending': 'bg-amber-500/20 text-amber-300 border-0',
      'confidence-low': 'bg-slate-700 text-slate-300 border-0',
      'confidence-medium': 'bg-sky-500/20 text-sky-300 border-0',
      'confidence-high': 'bg-amber-500/20 text-amber-300 border-0',
      'eval-pass': 'bg-emerald-500/20 text-emerald-300 border-0',
      'eval-fail': 'bg-red-500/20 text-red-300 border-0',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const children = data === 'empty'
      ? null
      : data === 'long-korean'
        ? '가장 좁은 관리자 모바일 패널에서도 상태 배지가 주변 컨트롤을 밀어내지 않고 여러 줄로 안전하게 표시되어야 합니다.'.repeat(3)
        : data === 'unbroken-token'
          ? `ADMIN-${'A'.repeat(260)}`
          : 'GO';

    return {
      props: {
        children,
        className,
        testId: 'visual-qa-admin-badge',
      },
      captureSelector: '[data-testid="visual-qa-admin-badge"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.client-error-detail': (context) => {
    const data = requireStateValueFromMap<VisualQaClientErrorDataState>(context, 'data', {
      empty: 'empty',
      populated: 'populated',
      'null-optional': 'null-optional',
      'boundary-minimum': 'boundary-minimum',
      'boundary-maximum': 'boundary-maximum',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap<
      'default' | 'focus-visible' | 'hover' | 'pressed' | 'cta'
    >(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      cta: 'cta',
    });
    const system = requireStateValueFromMap<'idle' | 'loading' | 'missing'>(
      context,
      'system',
      { idle: 'idle', loading: 'loading', missing: 'missing' },
    );
    const bucket = resolveDeclaredVariant<AdminClientErrorEventSummary['bucket']>(
      context,
      'bucket',
      { api: 'api', feedback: 'feedback', runtime: 'runtime' },
    );
    const source = resolveDeclaredVariant<AdminClientErrorEventSummary['source']>(
      context,
      'source',
      {
        api: 'api',
        runtime: 'runtime',
        unhandled_rejection: 'unhandled_rejection',
        unknown: 'unknown',
      },
    );
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    resolveDeclaredVariant<'open'>(context, 'visibility', { open: 'open' });

    const variantNames = Object.keys(context.variants);
    const canonicalBadgePair = bucket === 'api' && source === 'api';
    const canonicalTerminalState = data === 'empty'
      && interaction === 'default'
      && canonicalBadgePair
      && context.interactionTargetId === undefined;
    const canonicalInteraction = system === 'idle'
      && data === 'maximum-supported'
      && canonicalBadgePair
      && interaction !== 'default'
      && (context.interactionTargetId === 'close' || context.interactionTargetId === 'recent');
    const defaultIdle = system === 'idle'
      && interaction === 'default'
      && context.interactionTargetId === undefined;

    if (
      variantNames.length !== 4
      || !variantNames.includes('bucket')
      || !variantNames.includes('source')
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
      || (system !== 'idle' && !canonicalTerminalState)
      || (interaction !== 'default' && !canonicalInteraction)
      || (system === 'idle' && interaction === 'default' && !defaultIdle)
    ) {
      throw new Error(
        `지원하지 않는 Admin client-error detail state: ${data}:${system}:${interaction}:${bucket}:${source}:${context.interactionTargetId ?? 'none'}`,
      );
    }

    return {
      props: {
        open: true,
        detailLoading: system === 'loading',
        selectedEvent: system === 'idle'
          ? resolveVisualQaClientErrorDetail(data, bucket, source)
          : null,
        onClose: () => undefined,
        onOpenDetail: () => undefined,
      },
      captureSelector: '[data-testid="admin-client-error-detail"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.client-error-trend-chart': (context) => {
    const data = context.states.data;
    const system = context.states.system;
    const stateNames = Object.keys(context.states);
    const variantNames = Object.keys(context.variants);
    const supportedData = new Set<VisualQaClientErrorTrendDataState>([
      'empty',
      'single',
      'boundary-minimum',
      'boundary-maximum',
      'long-korean',
      'unbroken-token',
      'maximum-supported',
      'zero',
    ]);
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin client-error trend chart state: ${data ?? 'none'}:${system ?? 'none'}`,
      );
    };

    if (
      stateNames.length !== 2
      || !stateNames.includes('data')
      || !stateNames.includes('system')
      || variantNames.length !== 1
      || context.variants.theme !== 'dark'
      || typeof data !== 'string'
      || !supportedData.has(data as VisualQaClientErrorTrendDataState)
      || (system !== 'idle' && system !== 'loading')
      || (system === 'loading' && data !== 'empty')
      || context.interactionTargetId !== undefined
    ) {
      return failClosed();
    }

    return {
      props: {
        chartData: resolveVisualQaClientErrorTrendData(
          data as VisualQaClientErrorTrendDataState,
        ),
        loading: system === 'loading',
      },
      captureSelector: '[data-testid="admin-client-error-trend-chart"]',
      surfaceClassName: 'block min-h-[844px] w-full min-w-0 max-w-full overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.client-error-insights': (context) => {
    const data = requireStateValueFromMap<VisualQaClientErrorDataState>(context, 'data', {
      empty: 'empty',
      populated: 'populated',
      'null-optional': 'null-optional',
      'boundary-minimum': 'boundary-minimum',
      'boundary-maximum': 'boundary-maximum',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    requireStateValue(context, 'permissions', 'admin');
    const inventory = resolveDeclaredVariant<VisualQaClientErrorInsightsInventory>(
      context,
      'inventory',
      {
        none: 'none',
        'feedback-only': 'feedback-only',
        'alerts-only': 'alerts-only',
        both: 'both',
      },
    );
    const bucket = resolveDeclaredVariant<AdminClientErrorAlertNotification['bucket']>(
      context,
      'bucket',
      { api: 'api', feedback: 'feedback', runtime: 'runtime' },
    );
    const channel = resolveDeclaredVariant<AdminClientErrorAlertNotification['channel']>(
      context,
      'channel',
      { slack: 'slack', telegram: 'telegram' },
    );
    const deliveryStatus = resolveDeclaredVariant<AdminClientErrorAlertNotification['deliveryStatus']>(
      context,
      'delivery',
      { failed: 'FAILED', sent: 'SENT' },
    );
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const stateNames = Object.keys(context.states);
    const variantNames = Object.keys(context.variants);
    const canonicalAlertVariants = bucket === 'api'
      && channel === 'telegram'
      && deliveryStatus === 'SENT';
    const supported = data === 'empty'
      ? inventory === 'none' && canonicalAlertVariants
      : data === 'populated'
        ? (inventory === 'feedback-only' && canonicalAlertVariants)
          || inventory === 'alerts-only'
          || inventory === 'both'
        : inventory === 'both';

    if (
      stateNames.length !== 2
      || !stateNames.includes('data')
      || !stateNames.includes('permissions')
      || variantNames.length !== 5
      || !variantNames.includes('bucket')
      || !variantNames.includes('channel')
      || !variantNames.includes('delivery')
      || !variantNames.includes('inventory')
      || !variantNames.includes('theme')
      || context.interactionTargetId !== undefined
      || !supported
    ) {
      throw new Error(
        `지원하지 않는 Admin client-error insights state: ${data}:${inventory}:${bucket}:${channel}:${deliveryStatus}`,
      );
    }

    return {
      props: {
        dashboard: resolveVisualQaClientErrorInsightsDashboard(
          data,
          inventory,
          bucket,
          channel,
          deliveryStatus,
        ),
      },
      captureSelector: '[data-testid="admin-client-error-insights"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.client-error-panel': (context) => {
    const presetName = context.variants.preset;
    const data = context.states.data;
    const system = context.states.system;
    const interaction = context.states.interactions;
    const interactionTargetId = context.interactionTargetId;
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 Admin client-error panel state: ${presetName ?? 'none'}:${data ?? 'none'}:${system ?? 'none'}:${interaction ?? 'none'}:${interactionTargetId ?? 'none'}`,
      );
    };
    const stateNames = Object.keys(context.states);
    const variantNames = Object.keys(context.variants);

    if (
      stateNames.length !== 4
      || !stateNames.includes('data')
      || !stateNames.includes('interactions')
      || !stateNames.includes('permissions')
      || !stateNames.includes('system')
      || variantNames.length !== 2
      || !variantNames.includes('preset')
      || !variantNames.includes('theme')
      || context.states.permissions !== 'admin'
      || context.variants.theme !== 'dark'
      || !presetName
      || !Object.prototype.hasOwnProperty.call(visualQaClientErrorPanelPresets, presetName)
    ) {
      return failClosed();
    }

    const canonicalPresetName = presetName as VisualQaClientErrorPanelPresetName;
    const preset = visualQaClientErrorPanelPresets[canonicalPresetName];
    if (data !== preset.data || system !== preset.system || !interaction) {
      return failClosed();
    }

    if (interaction === 'default') {
      if (interactionTargetId !== undefined) return failClosed();
    } else {
      const allowedTargets = visualQaClientErrorPanelInteractionTargets[
        interaction as keyof typeof visualQaClientErrorPanelInteractionTargets
      ];
      if (
        canonicalPresetName !== 'both-maximum-supported'
        || data !== 'maximum-supported'
        || system !== 'idle'
        || !allowedTargets
        || !interactionTargetId
        || !allowedTargets.has(interactionTargetId)
      ) {
        return failClosed();
      }
    }

    const visualQaStateOverride = resolveVisualQaClientErrorPanelState(
      canonicalPresetName,
      preset,
    );

    return {
      props: {
        active: preset.system !== 'inactive',
        visualQaStateOverride,
        visualQaRenderers: {
          chart: (props: ComponentProps<typeof VisualQaClientErrorTrendChart>) => (
            renderVisualQaClientErrorLazyChild(
              createElement(VisualQaClientErrorTrendChart, props),
              '클라이언트 에러 차트를 불러오는 중...',
            )
          ),
          detail: (props: ComponentProps<typeof VisualQaClientErrorAdminDetailRuntime>) => (
            renderVisualQaClientErrorLazyChild(
              createElement(VisualQaClientErrorAdminDetailRuntime, props),
              '클라이언트 에러 상세를 불러오는 중...',
            )
          ),
          insights: (props: ComponentProps<typeof VisualQaClientErrorAdminInsightsRuntime>) => (
            renderVisualQaClientErrorLazyChild(
              createElement(VisualQaClientErrorAdminInsightsRuntime, props),
              '클라이언트 에러 인사이트를 불러오는 중...',
            )
          ),
        },
      },
      captureSelector: preset.detailPhase === 'closed'
        ? '[data-testid="admin-client-error-panel"]'
        : '[role="dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.ai-feedback-quality-view': (context) => {
    const question = requireStateValueFromMap(context, 'data', {
      empty: '',
      single: '오늘 선발 투수 누구야?',
      'long-korean': '지난 주말 잠실 경기에서 선발 투수가 바뀐 이유와 이번 주 로테이션이 어떻게 달라지는지 순서대로 자세하게 설명해 줄 수 있어?',
      'unbroken-token': `ADMIN-AI-FEEDBACK-${'UNBROKEN'.repeat(32)}`,
    });
    requireStateValueFromMap(context, 'interactions', { default: true, hover: true, 'focus-visible': true });
    const phase = requireStateValueFromMap(context, 'system', {
      loading: 'loading',
      ready: 'ready',
      'request-failed': 'error',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const count = question ? 1 : 0;

    return {
      props: {
        summary: phase === 'ready'
          ? {
            window_days: 7,
            total_count: count,
            up_count: 0,
            down_count: count,
            satisfaction_rate: 0,
            top_negative_questions: question
              ? [{ question, down_count: 1, latest_reason: question }]
              : [],
            recent_negative_items: question
              ? [{
                feedback_id: 1,
                question,
                rating: 'DOWN',
                reason: question,
                corrected_fact: question,
                source: null,
                created_at: '2026-12-29T00:00:00+00:00',
              }]
              : [],
          }
          : null,
        loading: phase === 'loading',
        error: phase === 'error',
        days: 7,
        onDaysChange: () => undefined,
        onRefresh: () => undefined,
      },
      captureSelector: '[data-testid="admin-ai-feedback-quality-panel"]',
      surfaceClassName: ADMIN_AI_MOBILE_SURFACE,
      theme,
    };
  },
  'admin.ai-operations-panel': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      single: '관리자 AI 운영 패널',
      'long-korean': '가장 좁은 관리자 모바일 화면에서도 자동 브리프와 AI 릴리즈 결정 패널의 로딩 경계가 서로를 밀어내지 않고, 긴 운영 안내 문구도 각 패널 경계 안에서 자연스럽게 줄바꿈되어야 합니다.',
      'unbroken-token': `ADMIN-AI-OPERATIONS-${'UNBROKEN'.repeat(32)}`,
    });
    requireStateValue(context, 'interactions', 'default');
    const autoBriefPhase = resolveDeclaredVariant<'fallback' | 'resolved'>(
      context,
      'auto-brief-phase',
      { fallback: 'fallback', resolved: 'resolved' },
    );
    const releaseDecisionPhase = resolveDeclaredVariant<'fallback' | 'resolved'>(
      context,
      'release-phase',
      { fallback: 'fallback', resolved: 'resolved' },
    );
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });

    if (
      autoBriefPhase === 'fallback'
      && releaseDecisionPhase === 'fallback'
      && context.states.data !== 'single'
    ) {
      throw new Error(
        `지원하지 않는 Admin AI operations state: data=${context.states.data ?? '<missing>'}`,
      );
    }

    return {
      props: {
        visualQaStateOverride: {
          autoBriefPhase,
          releaseDecisionPhase,
          copy,
        },
      },
      captureSelector: '[data-testid="admin-ai-operations-panel"]',
      surfaceClassName: ADMIN_AI_MOBILE_SURFACE,
      theme,
    };
  },
  'admin.ai-operations-runtime': (context) => {
    const panelPhase = resolveDeclaredVariant<'fallback' | 'resolved'>(
      context,
      'panel-phase',
      { fallback: 'fallback', resolved: 'resolved' },
    );
    const panelAdapter = adminStateAdapters['admin.coach-auto-brief-ops-panel'](context);
    const panelProps = panelAdapter.props as unknown as ComponentProps<
      typeof AdminCoachAutoBriefOpsPanel
    >;
    const fallbackCanonical = context.states.data === 'empty'
      && context.states.interactions === 'default'
      && context.states.system === 'idle'
      && context.variants.copy === 'idle'
      && context.variants.window === 'today';

    if (panelPhase === 'fallback' && !fallbackCanonical) {
      throw new Error(
        `지원하지 않는 Admin AI operations runtime state: ${context.states.data ?? '<missing>'}:${context.states.system ?? '<missing>'}:${context.variants.window ?? '<missing>'}:${context.variants.copy ?? '<missing>'}:${context.states.interactions ?? '<missing>'}`,
      );
    }

    return {
      props: {
        visualQaStateOverride: {
          panelPhase,
          health: panelProps.health,
          loading: panelProps.loading,
          error: panelProps.error,
          selectedWindow: panelProps.selectedWindow,
          startDate: panelProps.startDate,
          endDate: panelProps.endDate,
          commandCopyState: panelProps.commandCopyState,
        },
        visualQaPanelRenderer: (
          props: ComponentProps<typeof AdminCoachAutoBriefOpsPanel>,
        ) => createElement(AdminCoachAutoBriefOpsPanel, props),
      },
      captureSelector: '[data-testid="admin-ai-operations-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: panelAdapter.theme,
    };
  },
  'admin.mates-panel': (context) => {
    const data = context.states.data;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const supportedData = new Set<VisualQaAdminCommunityLeafData>([
      'empty',
      'single',
      'populated',
      'boundary-minimum',
      'boundary-maximum',
      'long-korean',
      'unbroken-token',
      'maximum-supported',
    ]);
    const dialogTargets = new Set(['delete', 'dialog-cancel', 'dialog-confirm']);
    const interactionValid = interaction === 'default'
      ? targetId === undefined
      : data === 'maximum-supported'
        && (interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed'
          ? dialogTargets.has(targetId ?? '')
          : interaction === 'open' && targetId === 'delete');
    if (
      Object.keys(context.states).length !== 2
      || !context.states.data
      || !context.states.interactions
      || Object.keys(context.variants).length !== 1
      || context.variants.theme !== 'dark'
      || !supportedData.has(data as VisualQaAdminCommunityLeafData)
      || !interactionValid
    ) {
      throw new Error(
        `지원하지 않는 Admin mates panel state: ${data ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    }
    const typedData = data as VisualQaAdminCommunityLeafData;
    const count = visualQaAdminLeafCount(typedData, 6);
    return {
      props: {
        mates: Array.from({ length: count }, (_, index) => (
          makeVisualQaAdminLeafMate(index + 1, typedData)
        )),
        handleDeleteMate: () => undefined,
      },
      captureSelector: interaction === 'default'
        ? '[data-testid="admin-mates-panel"]'
        : 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.posts-panel': (context) => {
    const data = context.states.data;
    const interaction = context.states.interactions;
    const targetId = context.interactionTargetId;
    const supportedData = new Set<VisualQaAdminCommunityLeafData>([
      'empty',
      'single',
      'null-optional',
      'boundary-minimum',
      'boundary-maximum',
      'long-korean',
      'unbroken-token',
      'maximum-supported',
    ]);
    const dialogTargets = new Set(['delete', 'dialog-cancel', 'dialog-confirm']);
    const interactionValid = interaction === 'default'
      ? targetId === undefined
      : data === 'maximum-supported'
        && (interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed'
          ? dialogTargets.has(targetId ?? '')
          : interaction === 'open' && targetId === 'delete');
    if (
      Object.keys(context.states).length !== 2
      || !context.states.data
      || !context.states.interactions
      || Object.keys(context.variants).length !== 1
      || context.variants.theme !== 'dark'
      || !supportedData.has(data as VisualQaAdminCommunityLeafData)
      || !interactionValid
    ) {
      throw new Error(
        `지원하지 않는 Admin posts panel state: ${data ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    }
    const typedData = data as VisualQaAdminCommunityLeafData;
    const count = visualQaAdminLeafCount(typedData);
    return {
      props: {
        posts: Array.from({ length: count }, (_, index) => (
          makeVisualQaAdminLeafPost(index + 1, typedData)
        )),
        handleDeletePost: () => undefined,
      },
      captureSelector: interaction === 'default'
        ? '[data-testid="admin-posts-panel"]'
        : 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.users-panel': (context) => {
    const data = context.states.data;
    const permission = context.states.permissions;
    const interaction = context.states.interactions;
    const system = context.states.system;
    const targetId = context.interactionTargetId;
    const supportedData = new Set<VisualQaAdminCommunityLeafData>([
      'empty',
      'single',
      'null-optional',
      'boundary-minimum',
      'boundary-maximum',
      'long-korean',
      'unbroken-token',
      'maximum-supported',
    ]);
    const dialogTargets = new Set(['delete', 'dialog-cancel', 'dialog-confirm']);
    const focusTargets = new Set([
      'search',
      'role-select',
      'delete',
      'dialog-cancel',
      'dialog-confirm',
    ]);
    const canonicalDefault = system === 'idle'
      && interaction === 'default'
      && targetId === undefined;
    const canonicalLoading = data === 'empty'
      && permission === 'admin'
      && interaction === 'default'
      && system === 'loading'
      && targetId === undefined;
    const canonicalInteraction = data === 'maximum-supported'
      && permission === 'super-admin'
      && system === 'idle'
      && (interaction === 'hover' || interaction === 'pressed'
        ? dialogTargets.has(targetId ?? '')
        : interaction === 'focus-visible'
          ? focusTargets.has(targetId ?? '')
          : interaction === 'input'
            ? targetId === 'search'
            : interaction === 'change'
              ? targetId === 'role-select'
              : interaction === 'open' && targetId === 'delete');
    if (
      Object.keys(context.states).length !== 4
      || !context.states.data
      || !context.states.permissions
      || !context.states.interactions
      || !context.states.system
      || Object.keys(context.variants).length !== 1
      || context.variants.theme !== 'dark'
      || !supportedData.has(data as VisualQaAdminCommunityLeafData)
      || (permission !== 'admin' && permission !== 'super-admin')
      || (!canonicalDefault && !canonicalLoading && !canonicalInteraction)
    ) {
      throw new Error(
        `지원하지 않는 Admin users panel state: ${data ?? 'none'}:${permission ?? 'none'}:${system ?? 'none'}:${interaction ?? 'none'}:${targetId ?? 'none'}`,
      );
    }
    const typedData = data as VisualQaAdminCommunityLeafData;
    const loading = system === 'loading';
    const count = loading ? 0 : visualQaAdminLeafCount(typedData);
    return {
      props: {
        searchTerm: typedData === 'long-korean' || typedData === 'unbroken-token'
          ? visualQaAdminCommunityLeafCopy(typedData, '')
          : '',
        setSearchTerm: () => undefined,
        users: Array.from({ length: count }, (_, index) => (
          makeVisualQaAdminLeafUser(index + 1, typedData)
        )),
        loading,
        isSuperAdmin: permission === 'super-admin',
        currentUserId: 4,
        handleDeleteUser: () => undefined,
        setPendingRoleChange: () => undefined,
        setRoleChangeReason: () => undefined,
        visualQaInteractive: true,
      },
      captureSelector: interaction === 'default'
        ? '[data-testid="admin-users-panel"]'
        : 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme: 'dark',
    };
  },
  'admin.community-runtime': (context) => {
    const data = requireStateValueFromMap<VisualQaAdminCommunityData>(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      'super-admin': 'super-admin',
    });
    requireStateValue(context, 'interactions', 'default');
    const activeTab = resolveDeclaredVariant<'parties' | 'posts' | 'users'>(
      context,
      'active-tab',
      { parties: 'parties', posts: 'posts', users: 'users' },
    );
    const panelPhase = resolveDeclaredVariant<'fallback' | 'resolved'>(
      context,
      'panel-phase',
      { fallback: 'fallback', resolved: 'resolved' },
    );
    const roleDialogPhase = resolveDeclaredVariant<'closed' | 'fallback' | 'resolved'>(
      context,
      'role-dialog-phase',
      { closed: 'closed', fallback: 'fallback', resolved: 'resolved' },
    );
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const fallbackCanonical = data === 'empty'
      && permission === 'admin'
      && roleDialogPhase === 'closed';

    if (panelPhase === 'fallback' && !fallbackCanonical) {
      throw new Error(
        `지원하지 않는 Admin community runtime fallback: ${activeTab}:${data}:${permission}:${roleDialogPhase}`,
      );
    }
    if (panelPhase === 'resolved' && activeTab !== 'users' && permission !== 'admin') {
      throw new Error(
        `지원하지 않는 Admin community runtime permission: ${activeTab}:${permission}`,
      );
    }
    if (panelPhase === 'resolved' && data === 'loading' && activeTab !== 'users') {
      throw new Error(`지원하지 않는 Admin community runtime loading: ${activeTab}`);
    }
    if (
      roleDialogPhase !== 'closed'
      && (
        panelPhase !== 'resolved'
        || activeTab !== 'users'
        || permission !== 'super-admin'
        || data === 'empty'
        || data === 'loading'
      )
    ) {
      throw new Error(
        `지원하지 않는 Admin community runtime role dialog: ${panelPhase}:${activeTab}:${permission}:${data}:${roleDialogPhase}`,
      );
    }

    const inventory = visualQaAdminCommunityInventory(data);
    const pendingUser = inventory.users[0] ?? makeVisualQaAdminUser(1, data);
    const pendingRoleChange = roleDialogPhase === 'closed'
      ? null
      : {
          userId: pendingUser.id,
          userName: pendingUser.name,
          userEmail: pendingUser.email,
          currentRole: 'ROLE_USER',
          targetRole: 'ROLE_ADMIN' as const,
        };
    const roleChangeReason = roleDialogPhase === 'closed'
      ? ''
      : data === 'unbroken-token'
        ? `ROLE-CHANGE-${'UNBROKEN'.repeat(32)}`
        : visualQaAdminCommunityCopy(data, '운영 권한 검토 완료');
    const searchTerm = data === 'empty' || data === 'loading'
      ? ''
      : visualQaAdminCommunityCopy(data, 'Visual QA 검색어');

    return {
      props: {
        activeTab,
        onErrorChange: () => undefined,
        onSuccessMessageChange: () => undefined,
        refreshStats: async () => undefined,
        visualQaStateOverride: {
          panelPhase,
          roleDialogPhase,
          searchTerm,
          ...inventory,
          loading: data === 'loading',
          currentUserId: 7,
          userRole: permission === 'super-admin' ? 'ROLE_SUPER_ADMIN' : 'ROLE_ADMIN',
          pendingRoleChange,
          roleChangeReason,
        },
        visualQaRenderers: {
          users: (props: ComponentProps<typeof UsersAdminPanelComponent>) => (
            renderVisualQaCommunityLazyChild(createElement(VisualQaUsersAdminPanel, props))
          ),
          posts: (props: ComponentProps<typeof PostsAdminPanelComponent>) => (
            renderVisualQaCommunityLazyChild(createElement(VisualQaPostsAdminPanel, props))
          ),
          parties: (props: ComponentProps<typeof MatesAdminPanelComponent>) => (
            renderVisualQaCommunityLazyChild(createElement(VisualQaMatesAdminPanel, props))
          ),
          roleDialog: (props: ComponentProps<typeof AdminRoleChangeDialogContentComponent>) => (
            renderVisualQaCommunityLazyChild(createElement(
              VisualQaAdminRoleChangeDialogContent,
              props,
            ))
          ),
        },
      },
      captureSelector: roleDialogPhase === 'closed'
        ? '[data-testid="admin-community-runtime"]'
        : '[role="dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.delete-place-dialog': (context) => {
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const targetId = context.interactionTargetId;
    const actionTargets = new Set(['close', 'cancel', 'confirm']);
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    resolveDeclaredVariant(context, 'visibility', { open: 'open' });
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : actionTargets.has(targetId ?? '');
    const variantNames = Object.keys(context.variants);

    if (
      !validInteraction
      || context.states.data !== undefined
      || context.states.system !== undefined
      || variantNames.length !== 2
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
    ) {
      throw new Error(
        `지원하지 않는 Admin delete-place dialog state: ${interaction}:${targetId ?? '<none>'}`,
      );
    }

    return {
      props: {
        open: true,
        onOpenChange: () => undefined,
        onConfirm: () => undefined,
      },
      captureSelector: '[data-testid="admin-delete-place-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.place-dialog': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
    });
    const mode = resolveDeclaredVariant<'create' | 'edit'>(context, 'mode', {
      create: 'create',
      edit: 'edit',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    resolveDeclaredVariant(context, 'visibility', { open: 'open' });

    const targetId = context.interactionTargetId;
    const focusTargets = new Set([
      'address',
      'cancel',
      'category',
      'close',
      'close-time',
      'description',
      'lat',
      'lng',
      'name',
      'open-time',
      'phone',
      'rating',
      'submit',
    ]);
    const inputTargets = new Set([
      'address',
      'close-time',
      'description',
      'lat',
      'lng',
      'name',
      'open-time',
      'phone',
      'rating',
    ]);
    const pressedTargets = new Set(['cancel', 'close', 'submit']);
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : interaction === 'hover' || interaction === 'focus-visible'
        ? focusTargets.has(targetId ?? '')
        : interaction === 'pressed'
          ? pressedTargets.has(targetId ?? '')
          : interaction === 'input'
            ? inputTargets.has(targetId ?? '')
            : targetId === 'category';
    const canonicalInteractionState = interaction === 'default'
      || (data === 'maximum-supported' && system === 'idle' && mode === 'create');
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !canonicalInteractionState
      || (data === 'empty' && system === 'loading')
      || variantNames.length !== 3
      || !variantNames.includes('mode')
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
    ) {
      throw new Error(
        `지원하지 않는 Admin place dialog state: ${data}:${system}:${mode}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 화면에서도 장소 이름과 주소가 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_PLACE_${'UNBROKEN'.repeat(24)}`;
    const placeForms: Record<typeof data, PlaceFormData> = {
      empty: {
        name: '',
        category: '',
        lat: 0,
        lng: 0,
      },
      'boundary-maximum': {
        name: 'MOCK 경계 최댓값 장소',
        category: '기타',
        description: '지원 입력 범위의 최댓값 경계',
        address: 'MOCK 최대 경계 주소',
        phone: '000-0000-0000',
        lat: 90,
        lng: 180,
        rating: 5,
        openTime: '23:59',
        closeTime: '23:59',
      },
      'boundary-minimum': {
        name: 'MOCK 경계 최솟값 장소',
        category: '기타',
        description: '지원 입력 범위의 최솟값 경계',
        address: 'MOCK 최소 경계 주소',
        phone: '000-0000-0000',
        lat: -90,
        lng: -180,
        rating: 0,
        openTime: '00:00',
        closeTime: '00:00',
      },
      'long-korean': {
        name: longKorean,
        category: '기타',
        description: `${longKorean} ${longKorean}`,
        address: `${longKorean} ${longKorean}`,
        phone: '000-0000-0000',
        lat: 37.5,
        lng: 127,
        rating: 4.3,
        openTime: '09:00',
        closeTime: '22:00',
      },
      'maximum-supported': {
        name: `MOCK 최대 장소 ${'가나다라마바사'.repeat(8)}`,
        category: '기타',
        description: `MOCK 최대 설명 ${'모바일시각점검'.repeat(24)}`,
        address: `MOCK 최대 주소 ${'긴주소점검'.repeat(24)}`,
        phone: '000-0000-0000',
        lat: 37.5123456789,
        lng: 127.0719876543,
        rating: 4.9,
        openTime: '00:00',
        closeTime: '23:59',
      },
      'null-optional': {
        name: 'MOCK 선택 정보 없음',
        category: '기타',
        lat: 37.5,
        lng: 127,
        rating: undefined,
      },
      populated: {
        name: 'MOCK 모바일 점검 장소',
        category: '카페',
        description: '관리자 장소 입력 다이얼로그 시각 점검용 설명',
        address: 'MOCK 시각 점검 주소',
        phone: '000-0000-0000',
        lat: 37.5,
        lng: 127,
        rating: 4.3,
        openTime: '09:00',
        closeTime: '22:00',
      },
      'unbroken-token': {
        name: unbroken,
        category: '기타',
        description: unbroken,
        address: unbroken,
        phone: '0000000000000000000000000000000000000000',
        lat: 37.5,
        lng: 127,
        rating: 4.3,
        openTime: '090000000000000000000000',
        closeTime: '220000000000000000000000',
      },
    };
    const stadiumError = system === 'error-503'
      ? data === 'unbroken-token'
        ? `MOCK_ERROR_${'UNBROKEN'.repeat(28)}`
        : data === 'long-korean'
          ? `${longKorean} ${longKorean}`
          : '장소 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'
      : null;

    return {
      props: {
        categories: ['음식점', '카페', '편의점', '주차장', '대중교통', '숙박', '관광명소', '기타'],
        mode,
        onOpenChange: () => undefined,
        onSubmit: () => undefined,
        open: true,
        placeForm: placeForms[data],
        placeSubmitting: system === 'loading',
        setPlaceForm: () => undefined,
        stadiumError,
        stadiumName: data === 'unbroken-token'
          ? unbroken
          : data === 'long-korean'
            ? longKorean
            : 'MOCK 시각 점검 구장',
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-place-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.report-detail-drawer': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    resolveDeclaredVariant(context, 'visibility', { open: 'open' });

    const targetId = context.interactionTargetId;
    const focusTargets = new Set([
      'close',
      'memo',
      'take-down',
      'dismiss',
      'restore',
      'require-modification',
      'warning',
    ]);
    const pressedTargets = new Set([
      'close',
      'take-down',
      'dismiss',
      'restore',
      'require-modification',
      'warning',
    ]);
    const canonicalInteractionState = data === 'maximum-supported' && system === 'idle';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover' || interaction === 'focus-visible'
          ? focusTargets.has(targetId ?? '')
          : interaction === 'pressed'
            ? pressedTargets.has(targetId ?? '')
            : targetId === 'memo'
      );
    const canonicalLoadingState = system === 'idle'
      || (data === 'empty' && interaction === 'default');
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !canonicalLoadingState
      || variantNames.length !== 2
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
    ) {
      throw new Error(
        `지원하지 않는 Admin report detail drawer state: ${data}:${system}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 화면에서도 신고 내용과 이의 제기 사유가 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_REPORT_${'UNBROKEN'.repeat(32)}`;
    const baseReport: AdminReport = {
      id: 42,
      postId: 24,
      postPreview: 'MOCK 관리자 신고 상세 패널의 게시물 미리보기입니다.',
      reporterId: 7,
      reporterHandle: 'mock-reporter',
      reason: 'INAPPROPRIATE_CONTENT',
      description: 'MOCK 신고 상세 설명',
      status: 'IN_REVIEW',
      adminAction: null,
      adminMemo: null,
      handledBy: 3,
      handledAt: '2026-08-28T01:00:00.000Z',
      evidenceUrl: 'https://example.invalid/visual-qa/report-evidence',
      requestedAction: 'TAKE_DOWN',
      appealStatus: 'PENDING',
      appealReason: 'MOCK 이의 제기 사유',
      appealCount: 1,
      createdAt: '2026-08-27T01:00:00.000Z',
    };
    const reports: Record<typeof data, AdminReport | null> = {
      empty: null,
      populated: baseReport,
      'null-optional': {
        ...baseReport,
        id: 43,
        postId: null,
        postPreview: null,
        reporterId: null,
        reporterHandle: null,
        reason: null,
        description: null,
        status: null,
        adminAction: null,
        adminMemo: null,
        handledBy: null,
        handledAt: null,
        evidenceUrl: null,
        requestedAction: null,
        appealStatus: null,
        appealReason: null,
        appealCount: null,
      },
      'boundary-minimum': {
        ...baseReport,
        id: 1,
        postId: 1,
        reporterId: 1,
        handledBy: 1,
        appealCount: 0,
      },
      'boundary-maximum': {
        ...baseReport,
        id: 2_147_483_647,
        postId: 2_147_483_647,
        reporterId: 2_147_483_647,
        handledBy: 2_147_483_647,
        appealCount: 2_147_483_647,
      },
      'long-korean': {
        ...baseReport,
        id: 44,
        postPreview: `${longKorean} ${longKorean}`,
        reporterHandle: longKorean,
        reason: longKorean,
        status: longKorean,
        requestedAction: longKorean,
        appealStatus: longKorean,
        appealReason: `${longKorean} ${longKorean}`,
        evidenceUrl: `https://example.invalid/visual-qa/${encodeURIComponent(longKorean)}`,
      },
      'unbroken-token': {
        ...baseReport,
        id: 45,
        postPreview: unbroken,
        reporterHandle: unbroken,
        reason: unbroken,
        status: unbroken,
        requestedAction: unbroken,
        appealStatus: unbroken,
        appealReason: unbroken,
        evidenceUrl: `https://example.invalid/${unbroken}`,
      },
      'maximum-supported': {
        ...baseReport,
        id: 2_147_483_647,
        postId: 2_147_483_647,
        postPreview: `MOCK 최대 게시물 ${'모바일시각점검'.repeat(48)}`,
        reporterId: 2_147_483_647,
        reporterHandle: `mock-${'reporter'.repeat(24)}`,
        reason: `MOCK_REASON_${'LONG'.repeat(32)}`,
        status: `MOCK_STATUS_${'LONG'.repeat(32)}`,
        handledBy: 2_147_483_647,
        evidenceUrl: `https://example.invalid/visual-qa/${'evidence'.repeat(48)}`,
        requestedAction: `MOCK_ACTION_${'LONG'.repeat(32)}`,
        appealStatus: `MOCK_APPEAL_${'LONG'.repeat(32)}`,
        appealReason: `MOCK 최대 이의 제기 ${'긴사유점검'.repeat(48)}`,
        appealCount: 2_147_483_647,
      },
    };
    const selectedReportDetail = reports[data];
    const selectedReportId = selectedReportDetail?.id ?? 42;
    const adminMemo = data === 'unbroken-token'
      ? unbroken
      : data === 'long-korean'
        ? `${longKorean} ${longKorean}`
        : data === 'maximum-supported'
          ? `MOCK 최대 관리자 메모 ${'조치근거점검'.repeat(48)}`
          : data === 'null-optional' || data === 'empty'
            ? ''
            : 'MOCK 운영 정책 검토 완료';

    return {
      props: {
        adminMemo,
        closeReportDetail: () => undefined,
        handleReportAction: async () => undefined,
        reportDetailLoading: system === 'loading',
        selectedReportDetail,
        selectedReportId,
        setAdminMemo: () => undefined,
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-report-detail-drawer"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.report-ai-triage-card': (context) => {
    if (context.componentId !== 'src/components/admin/AdminReportAiTriageCard.tsx#AdminReportAiTriageCard') {
      throw new Error('admin.report-ai-triage-card only supports AdminReportAiTriageCard');
    }
    requireStateValue(context, 'permissions', 'admin');
    requireStateValue(context, 'interactions', 'default');
    const props = requireStateValueFromMap(context, 'data', {
      empty: { reportId: 1 },
      populated: { reportId: 1, postPreview: 'MOCK 신고된 게시물', reportReason: 'ABUSIVE_LANGUAGE' },
      'long-korean': {
        reportId: 1,
        postPreview: 'MOCK 신고된 게시물',
        reportReason: 'ABUSIVE_LANGUAGE',
        onApplyMemo: () => {},
        initialResult: {
          category: 'INAPPROPRIATE',
          reason: 'MOCK 모욕적 표현이 포함되어 있습니다. '.repeat(8),
          action: 'BLOCK' as const,
          decisionSource: 'MODEL' as const,
          riskLevel: 'HIGH' as const,
        },
      },
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    return {
      props,
      captureSelector: '[data-testid="admin-report-ai-triage-card"]',
      surfaceClassName: 'block min-h-0 w-80 max-w-none overflow-visible bg-slate-950 p-3 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.reports-panel': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const filters = resolveDeclaredVariant<'active' | 'default'>(context, 'filters', {
      active: 'active',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });

    const targetId = context.interactionTargetId;
    const hoverTargets = new Set(['reset', 'row', 'detail', 'take-down', 'dismiss']);
    const focusTargets = new Set([
      'status',
      'reason',
      'from-date',
      'to-date',
      'reset',
      'detail',
      'take-down',
      'dismiss',
    ]);
    const pressedTargets = new Set(['reset', 'detail', 'take-down', 'dismiss']);
    const inputTargets = new Set(['from-date', 'to-date']);
    const keyboardTargets = new Set(['status', 'reason']);
    const canonicalInteractionState = data === 'maximum-supported'
      && system === 'idle'
      && filters === 'active';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover'
          ? hoverTargets.has(targetId ?? '')
          : interaction === 'focus-visible'
            ? focusTargets.has(targetId ?? '')
            : interaction === 'pressed'
              ? pressedTargets.has(targetId ?? '')
              : interaction === 'input'
                ? inputTargets.has(targetId ?? '')
                : keyboardTargets.has(targetId ?? '')
      );
    const canonicalLoadingState = system === 'idle'
      || (data === 'empty' && interaction === 'default');
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !canonicalLoadingState
      || variantNames.length !== 2
      || !variantNames.includes('filters')
      || !variantNames.includes('theme')
    ) {
      throw new Error(
        `지원하지 않는 Admin reports panel state: ${data}:${system}:${filters}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 신고 목록에서도 게시물 요약과 신고자 정보가 자연스럽게 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_REPORT_LIST_${'UNBROKEN'.repeat(32)}`;
    const baseReport: AdminReport = {
      id: 42,
      postId: 24,
      postPreview: 'MOCK 관리자 신고 목록의 게시물 미리보기입니다.',
      reporterId: 7,
      reporterHandle: 'mock-reporter',
      reason: 'INAPPROPRIATE_CONTENT',
      description: 'MOCK 신고 목록 설명',
      status: 'IN_REVIEW',
      adminAction: null,
      adminMemo: null,
      handledBy: null,
      handledAt: null,
      evidenceUrl: null,
      requestedAction: 'TAKE_DOWN',
      appealStatus: 'PENDING',
      appealReason: null,
      appealCount: 0,
      createdAt: '2026-08-27T01:00:00.000Z',
    };
    const oneReportByState: Record<Exclude<typeof data, 'empty' | 'maximum-supported'>, AdminReport> = {
      populated: baseReport,
      'null-optional': {
        ...baseReport,
        id: 43,
        postId: null,
        postPreview: null,
        reporterId: null,
        reporterHandle: null,
        reason: null,
        description: null,
        status: null,
        requestedAction: null,
        appealStatus: null,
        appealCount: null,
      },
      'boundary-minimum': {
        ...baseReport,
        id: 1,
        postId: 1,
        reporterId: 1,
        appealCount: 0,
      },
      'boundary-maximum': {
        ...baseReport,
        id: 2_147_483_647,
        postId: 2_147_483_647,
        reporterId: 2_147_483_647,
        appealCount: 2_147_483_647,
      },
      'long-korean': {
        ...baseReport,
        id: 44,
        postPreview: `${longKorean} ${longKorean}`,
        reporterHandle: longKorean,
        reason: longKorean,
        status: longKorean,
      },
      'unbroken-token': {
        ...baseReport,
        id: 45,
        postPreview: unbroken,
        reporterHandle: unbroken,
        reason: unbroken,
        status: unbroken,
      },
    };
    const maximumStatuses = ['PENDING', 'IN_REVIEW', 'RESOLVED', 'CLOSED'];
    const maximumReasons = [
      'SPAM',
      'INAPPROPRIATE_CONTENT',
      'ABUSIVE_LANGUAGE',
      'ADVERTISEMENT',
      'COPYRIGHT_INFRINGEMENT',
      'FAKE_INFORMATION',
      'OTHER',
    ];
    const maximumReports = Array.from({ length: 50 }, (_, index): AdminReport => ({
      ...baseReport,
      id: 2_147_483_647 - index,
      postId: 2_147_483_647 - index,
      postPreview: `MOCK 최대 목록 게시물 ${index + 1} ${'모바일시각점검'.repeat(12)}`,
      reporterId: 2_147_483_647 - index,
      reporterHandle: `mock-reporter-${index + 1}-${'handle'.repeat(8)}`,
      reason: maximumReasons[index % maximumReasons.length],
      status: maximumStatuses[index % maximumStatuses.length],
      appealCount: 2_147_483_647 - index,
    }));
    const reports = data === 'empty'
      ? []
      : data === 'maximum-supported'
        ? maximumReports
        : [oneReportByState[data]];
    const reportFilters: AdminReportFilters = filters === 'active'
      ? {
          status: 'IN_REVIEW',
          reason: 'INAPPROPRIATE_CONTENT',
          fromDate: '2026-08-01',
          toDate: '2026-08-29',
        }
      : {
          status: 'all',
          reason: 'all',
          fromDate: '',
          toDate: '',
        };

    return {
      props: {
        handleReportAction: async () => undefined,
        openReportDetail: () => undefined,
        reportFilters,
        reports,
        reportsLoading: system === 'loading',
        resetReportFilters: () => undefined,
        updateReportFilters: () => undefined,
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-reports-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.role-change-dialog': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'super-admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
    });
    const direction = resolveDeclaredVariant<'demote' | 'promote'>(context, 'direction', {
      demote: 'demote',
      promote: 'promote',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    resolveDeclaredVariant(context, 'visibility', { open: 'open' });

    const targetId = context.interactionTargetId;
    const pointerTargets = new Set(['close', 'cancel', 'confirm']);
    const focusTargets = new Set(['close', 'reason', 'cancel', 'confirm']);
    const canonicalInteractionState = data === 'maximum-supported';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover' || interaction === 'pressed'
          ? pointerTargets.has(targetId ?? '')
          : interaction === 'focus-visible'
            ? focusTargets.has(targetId ?? '')
            : targetId === 'reason'
      );
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || context.states.system !== undefined
      || (data === 'null-optional' && direction === 'demote')
      || variantNames.length !== 3
      || !variantNames.includes('direction')
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
    ) {
      throw new Error(
        `지원하지 않는 Admin role-change dialog state: ${data}:${direction}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 역할 변경 확인 화면에서 사용자 이름과 이메일 및 변경 사유가 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_ROLE_CHANGE_${'UNBROKEN'.repeat(36)}`;
    const identities: Record<
      typeof data,
      null | { userId: number; userName: string; userEmail: string }
    > = {
      empty: { userId: 42, userName: '', userEmail: '' },
      populated: {
        userId: 42,
        userName: 'MOCK 운영 사용자',
        userEmail: 'mock-role-user@example.invalid',
      },
      'null-optional': null,
      'boundary-minimum': { userId: 1, userName: '가', userEmail: 'a@b.co' },
      'boundary-maximum': {
        userId: 2_147_483_647,
        userName: `MOCK 경계 최대 ${'사용자'.repeat(16)}`,
        userEmail: `mock-${'boundary'.repeat(20)}@example.invalid`,
      },
      'long-korean': {
        userId: 43,
        userName: longKorean,
        userEmail: `mock-long-${'identity'.repeat(12)}@example.invalid`,
      },
      'unbroken-token': { userId: 44, userName: unbroken, userEmail: `${unbroken}@example.invalid` },
      'maximum-supported': {
        userId: 2_147_483_647,
        userName: `MOCK 최대 사용자 ${'모바일시각점검'.repeat(16)}`,
        userEmail: `mock-${'maximum'.repeat(24)}@example.invalid`,
      },
    };
    const reasons: Record<typeof data, string> = {
      empty: '',
      populated: 'MOCK 운영 정책에 따른 역할 변경',
      'null-optional': '',
      'boundary-minimum': '',
      'boundary-maximum': `MOCK 경계 최대 사유 ${'근거'.repeat(32)}`,
      'long-korean': `${longKorean} ${longKorean}`,
      'unbroken-token': unbroken,
      'maximum-supported': `MOCK 최대 변경 사유 ${'감사로그시각점검'.repeat(50)}`,
    };
    const identity = identities[data];
    const targetRole = direction === 'promote' ? 'ROLE_ADMIN' : 'ROLE_USER';
    const currentRole = direction === 'promote' ? 'ROLE_USER' : 'ROLE_ADMIN';

    return {
      props: {
        onConfirm: async () => undefined,
        onOpenChange: () => undefined,
        open: true,
        pendingRoleChange: identity === null
          ? null
          : { ...identity, currentRole, targetRole },
        roleChangeReason: reasons[data],
        setRoleChangeReason: () => undefined,
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-role-change-dialog"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'admin.seat-view-detail-drawer': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    resolveDeclaredVariant(context, 'visibility', { open: 'open' });

    const targetId = context.interactionTargetId;
    const focusTargets = new Set([
      'close',
      'memo',
      'approve',
      'ticket',
      'other',
      'inappropriate',
    ]);
    const pressedTargets = new Set([
      'close',
      'approve',
      'ticket',
      'other',
      'inappropriate',
    ]);
    const canonicalInteractionState = data === 'maximum-supported' && system === 'idle';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover' || interaction === 'focus-visible'
          ? focusTargets.has(targetId ?? '')
          : interaction === 'pressed'
            ? pressedTargets.has(targetId ?? '')
            : targetId === 'memo'
      );
    const canonicalLoadingState = system === 'idle'
      || (data === 'empty' && interaction === 'default');
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !canonicalLoadingState
      || variantNames.length !== 2
      || !variantNames.includes('theme')
      || !variantNames.includes('visibility')
    ) {
      throw new Error(
        `지원하지 않는 Admin seat-view detail drawer state: ${data}:${system}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 시야뷰 검토 화면에서 구장과 좌석 및 AI 사유와 사용자 한줄평이 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_SEAT_VIEW_${'UNBROKEN'.repeat(36)}`;
    const photoUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"%3E%3Crect width="640" height="360" fill="%230f172a"/%3E%3Cpath d="M0 250L160 150L320 240L480 120L640 220V360H0Z" fill="%2310b981"/%3E%3Ccircle cx="320" cy="180" r="44" fill="white"/%3E%3C/svg%3E';
    const baseSeatView: AdminSeatView = {
      id: 42,
      diaryId: 24,
      userId: 7,
      photoUrl,
      storagePath: 'MOCK/seat-view/42.svg',
      sourceType: 'MOCK_DIARY',
      aiSuggestedLabel: 'SEAT_VIEW',
      aiConfidence: 0.92,
      aiReason: 'MOCK 좌석 시야 이미지로 판정했습니다.',
      userSelected: true,
      moderationStatus: 'PENDING',
      adminLabel: 'SEAT_VIEW',
      adminMemo: null,
      reviewedBy: 3,
      reviewedAt: '2026-08-28T01:00:00.000Z',
      rewardGranted: false,
      stadium: 'MOCK_STADIUM',
      section: 'MOCK 1루 구역',
      block: 'MOCK 101블록',
      seatRow: 'MOCK 12열',
      seatNumber: 'MOCK 34번',
      diaryDate: '2026-08-28',
      ticketVerified: true,
      ticketVerifiedAt: '2026-08-28T00:30:00.000Z',
      rating: 5,
      comment: 'MOCK 좌석에서 경기장이 잘 보입니다.',
      tags: ['MOCK 시야 좋음', 'MOCK 응원석 근처'],
    };
    const seatViews: Record<typeof data, AdminSeatView | null> = {
      empty: null,
      populated: baseSeatView,
      'null-optional': {
        ...baseSeatView,
        id: 43,
        diaryId: null,
        aiSuggestedLabel: null,
        aiConfidence: null,
        aiReason: null,
        moderationStatus: null,
        adminLabel: null,
        adminMemo: null,
        reviewedBy: null,
        reviewedAt: null,
        section: null,
        block: null,
        seatRow: null,
        seatNumber: null,
        diaryDate: null,
        ticketVerifiedAt: null,
        rating: null,
        comment: null,
        tags: [],
      },
      'boundary-minimum': {
        ...baseSeatView,
        id: 1,
        diaryId: 1,
        userId: 1,
        aiConfidence: 0,
        reviewedBy: 1,
        rating: 1,
        section: '가',
        block: '1',
        seatRow: '1',
        seatNumber: '1',
        tags: ['가'],
      },
      'boundary-maximum': {
        ...baseSeatView,
        id: 2_147_483_647,
        diaryId: 2_147_483_647,
        userId: 2_147_483_647,
        aiConfidence: 1,
        reviewedBy: 2_147_483_647,
        rating: 5,
        section: `MOCK 경계 최대 ${'구역'.repeat(20)}`,
        block: `MOCK 경계 최대 ${'블록'.repeat(20)}`,
        seatRow: `MOCK 경계 최대 ${'열'.repeat(24)}`,
        seatNumber: `MOCK 경계 최대 ${'번호'.repeat(20)}`,
      },
      'long-korean': {
        ...baseSeatView,
        id: 44,
        sourceType: longKorean,
        aiSuggestedLabel: longKorean,
        aiReason: `${longKorean} ${longKorean}`,
        moderationStatus: longKorean,
        adminLabel: longKorean,
        stadium: longKorean,
        section: longKorean,
        block: longKorean,
        seatRow: longKorean,
        seatNumber: longKorean,
        comment: `${longKorean} ${longKorean}`,
        tags: [longKorean, `${longKorean} 두 번째 태그`],
      },
      'unbroken-token': {
        ...baseSeatView,
        id: 45,
        sourceType: unbroken,
        aiSuggestedLabel: unbroken,
        aiReason: unbroken,
        moderationStatus: unbroken,
        adminLabel: unbroken,
        stadium: unbroken,
        section: unbroken,
        block: unbroken,
        seatRow: unbroken,
        seatNumber: unbroken,
        comment: unbroken,
        tags: [`${unbroken}_1`, `${unbroken}_2`],
      },
      'maximum-supported': {
        ...baseSeatView,
        id: 2_147_483_647,
        diaryId: 2_147_483_647,
        userId: 2_147_483_647,
        sourceType: `MOCK_SOURCE_${'LONG'.repeat(32)}`,
        aiSuggestedLabel: `MOCK_LABEL_${'LONG'.repeat(32)}`,
        aiConfidence: 1,
        aiReason: `MOCK 최대 AI 사유 ${'시야판정근거점검'.repeat(48)}`,
        moderationStatus: `MOCK_STATUS_${'LONG'.repeat(32)}`,
        adminLabel: `MOCK_ADMIN_LABEL_${'LONG'.repeat(32)}`,
        reviewedBy: 2_147_483_647,
        stadium: `MOCK_STADIUM_${'LONG'.repeat(32)}`,
        section: `MOCK 최대 구역 ${'모바일시각점검'.repeat(24)}`,
        block: `MOCK 최대 블록 ${'모바일시각점검'.repeat(24)}`,
        seatRow: `MOCK 최대 열 ${'모바일시각점검'.repeat(24)}`,
        seatNumber: `MOCK 최대 번호 ${'모바일시각점검'.repeat(24)}`,
        rating: 5,
        comment: `MOCK 최대 한줄평 ${'좌석시야점검'.repeat(48)}`,
        tags: Array.from({ length: 50 }, (_, index) => (
          `MOCK_TAG_${String(index + 1).padStart(2, '0')}_${'PRESSURE'.repeat(8)}`
        )),
      },
    };
    const selectedSeatViewDetail = seatViews[data];
    const selectedSeatViewId = selectedSeatViewDetail?.id ?? 42;
    const adminMemo = data === 'unbroken-token'
      ? unbroken
      : data === 'long-korean'
        ? `${longKorean} ${longKorean}`
        : data === 'maximum-supported'
          ? `MOCK 최대 관리자 메모 ${'분류근거점검'.repeat(48)}`
          : data === 'null-optional' || data === 'empty'
            ? ''
            : 'MOCK 운영 정책 검토 완료';

    return {
      props: {
        adminMemo,
        closeSeatViewDetail: () => undefined,
        handleSeatViewAction: async () => undefined,
        seatViewDetailLoading: system === 'loading',
        selectedSeatViewDetail,
        selectedSeatViewId,
        setAdminMemo: () => undefined,
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-seat-view-detail-drawer"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.seat-views-panel': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'broken-image': 'broken-image',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const filters = resolveDeclaredVariant<'active' | 'default'>(context, 'filters', {
      active: 'active',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });

    const targetId = context.interactionTargetId;
    const hoverTargets = new Set(['reset', 'row', 'detail', 'approve']);
    const focusTargets = new Set([
      'status',
      'stadium',
      'ai-label',
      'admin-label',
      'ticket',
      'reset',
      'detail',
      'approve',
    ]);
    const pressedTargets = new Set(['reset', 'detail', 'approve']);
    const inputTargets = new Set(['stadium']);
    const keyboardTargets = new Set(['status', 'ai-label', 'admin-label', 'ticket']);
    const canonicalInteractionState = data === 'maximum-supported'
      && system === 'idle'
      && filters === 'active';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover'
          ? hoverTargets.has(targetId ?? '')
          : interaction === 'focus-visible'
            ? focusTargets.has(targetId ?? '')
            : interaction === 'pressed'
              ? pressedTargets.has(targetId ?? '')
              : interaction === 'input'
                ? inputTargets.has(targetId ?? '')
                : keyboardTargets.has(targetId ?? '')
      );
    const canonicalLoadingState = system === 'idle'
      || (data === 'empty' && interaction === 'default');
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !canonicalLoadingState
      || variantNames.length !== 2
      || !variantNames.includes('filters')
      || !variantNames.includes('theme')
    ) {
      throw new Error(
        `지원하지 않는 Admin seat-views panel state: ${data}:${system}:${filters}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 시야뷰 후보 목록에서 구장과 좌석 및 판정 상태가 자연스럽게 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_SEAT_VIEW_LIST_${'UNBROKEN'.repeat(32)}`;
    const photoUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112"%3E%3Crect width="112" height="112" fill="%230f172a"/%3E%3Cpath d="M0 82L28 48L56 76L84 38L112 68V112H0Z" fill="%2310b981"/%3E%3Ccircle cx="56" cy="56" r="12" fill="white"/%3E%3C/svg%3E';
    const baseSeatView: AdminSeatView = {
      id: 42,
      diaryId: 24,
      userId: 7,
      photoUrl,
      storagePath: 'MOCK/seat-view/42.svg',
      sourceType: 'MOCK_DIARY',
      aiSuggestedLabel: 'SEAT_VIEW',
      aiConfidence: 0.92,
      aiReason: 'MOCK 좌석 시야 이미지 판정 근거',
      userSelected: true,
      moderationStatus: 'PENDING',
      adminLabel: 'SEAT_VIEW',
      adminMemo: null,
      reviewedBy: null,
      reviewedAt: null,
      rewardGranted: false,
      stadium: 'MOCK_STADIUM',
      section: 'MOCK 1루 구역',
      block: 'MOCK 101블록',
      seatRow: 'MOCK 12열',
      seatNumber: 'MOCK 34번',
      diaryDate: '2026-08-28',
      ticketVerified: true,
      ticketVerifiedAt: '2026-08-28T00:30:00.000Z',
      rating: 5,
      comment: 'MOCK 좌석 시야 한줄평',
      tags: ['MOCK 시야 좋음'],
    };
    const oneSeatViewByState: Record<
      Exclude<typeof data, 'empty' | 'maximum-supported'>,
      AdminSeatView
    > = {
      populated: baseSeatView,
      'broken-image': { ...baseSeatView, photoUrl: 'data:image/png;base64,bm90LXZhbGlk' },
      'null-optional': {
        ...baseSeatView,
        photoUrl: null,
        id: 43,
        diaryId: null,
        aiSuggestedLabel: null,
        aiConfidence: null,
        aiReason: null,
        moderationStatus: null,
        adminLabel: null,
        adminMemo: null,
        reviewedBy: null,
        reviewedAt: null,
        section: null,
        block: null,
        seatRow: null,
        seatNumber: null,
        diaryDate: null,
        ticketVerifiedAt: null,
        rating: null,
        comment: null,
        tags: [],
      },
      'boundary-minimum': {
        ...baseSeatView,
        id: 1,
        diaryId: 1,
        userId: 1,
        aiConfidence: 0,
        stadium: '가',
        section: '가',
        block: '1',
        seatRow: '1',
        seatNumber: '1',
        rating: 1,
      },
      'boundary-maximum': {
        ...baseSeatView,
        id: 2_147_483_647,
        diaryId: 2_147_483_647,
        userId: 2_147_483_647,
        aiConfidence: 1,
        reviewedBy: 2_147_483_647,
        stadium: `MOCK 경계 최대 ${'구장'.repeat(20)}`,
        section: `MOCK 경계 최대 ${'구역'.repeat(20)}`,
        block: `MOCK 경계 최대 ${'블록'.repeat(20)}`,
        seatRow: `MOCK 경계 최대 ${'열'.repeat(24)}`,
        seatNumber: `MOCK 경계 최대 ${'번호'.repeat(20)}`,
        rating: 5,
      },
      'long-korean': {
        ...baseSeatView,
        id: 44,
        aiSuggestedLabel: longKorean,
        moderationStatus: longKorean,
        adminLabel: longKorean,
        stadium: longKorean,
        section: longKorean,
        block: longKorean,
        seatRow: longKorean,
        seatNumber: longKorean,
      },
      'unbroken-token': {
        ...baseSeatView,
        id: 45,
        aiSuggestedLabel: unbroken,
        moderationStatus: unbroken,
        adminLabel: unbroken,
        stadium: unbroken,
        section: unbroken,
        block: unbroken,
        seatRow: unbroken,
        seatNumber: unbroken,
      },
    };
    const moderationStatuses = ['PENDING', 'APPROVED', 'REJECTED'];
    const maximumSeatViews = Array.from({ length: 50 }, (_, index): AdminSeatView => ({
      ...baseSeatView,
      id: 1001 + index,
      diaryId: 2001 + index,
      userId: 3001 + index,
      storagePath: `MOCK/seat-view/${1001 + index}.svg`,
      aiSuggestedLabel: index % 2 === 0 ? 'SEAT_VIEW' : 'TICKET',
      aiConfidence: index % 2 === 0 ? 1 : 0,
      moderationStatus: moderationStatuses[index % moderationStatuses.length],
      adminLabel: index % 2 === 0 ? 'SEAT_VIEW' : 'OTHER',
      stadium: `MOCK_STADIUM_${index + 1}_${'LONG'.repeat(12)}`,
      section: `MOCK 최대 구역 ${index + 1} ${'모바일시각점검'.repeat(10)}`,
      block: `MOCK 최대 블록 ${index + 1} ${'PRESSURE'.repeat(8)}`,
      seatRow: `MOCK 최대 열 ${index + 1}`,
      seatNumber: `MOCK 최대 번호 ${index + 1}`,
      ticketVerified: index % 2 === 0,
    }));
    const seatViews = data === 'empty'
      ? []
      : data === 'maximum-supported'
        ? maximumSeatViews
        : [oneSeatViewByState[data]];
    const seatViewFilters: AdminSeatViewFilters = filters === 'active'
      ? {
          moderationStatus: 'PENDING',
          stadium: 'MOCK_STADIUM',
          aiSuggestedLabel: 'SEAT_VIEW',
          adminLabel: 'SEAT_VIEW',
          ticketVerified: 'verified',
        }
      : {
          moderationStatus: 'all',
          stadium: '',
          aiSuggestedLabel: 'all',
          adminLabel: 'all',
          ticketVerified: 'all',
        };

    return {
      props: {
        handleSeatViewAction: async () => undefined,
        openSeatViewDetail: () => undefined,
        resetSeatViewFilters: () => undefined,
        seatViewFilters,
        seatViews,
        seatViewsPage: {
          content: seatViews,
          totalElements: seatViews.length,
          totalPages: seatViews.length === 0 ? 0 : 1,
          size: data === 'maximum-supported' ? 50 : 20,
          number: 0,
          last: true,
        },
        seatViewsLoading: system === 'loading',
        updateSeatViewFilters: () => undefined,
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-seat-views-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.stadiums-panel': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      'initial-loading': 'initial-loading',
      loading: 'loading',
      'panel-error': 'panel-error',
    });
    const selection = resolveDeclaredVariant<'none' | 'selected'>(context, 'selection', {
      none: 'none',
      selected: 'selected',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });

    const targetId = context.interactionTargetId;
    const hoverTargets = new Set(['add', 'row', 'edit', 'delete']);
    const focusTargets = new Set(['select', 'add', 'edit', 'delete']);
    const pressedTargets = new Set(['add', 'edit', 'delete']);
    const canonicalInteractionState = data === 'maximum-supported'
      && system === 'idle'
      && selection === 'selected';
    const validTarget = interaction === 'default'
      ? targetId === undefined
      : canonicalInteractionState && (
        interaction === 'hover'
          ? hoverTargets.has(targetId ?? '')
          : interaction === 'focus-visible'
            ? focusTargets.has(targetId ?? '')
            : interaction === 'pressed'
              ? pressedTargets.has(targetId ?? '')
              : targetId === 'select'
      );
    const validLifecycle = system === 'idle' || system === 'panel-error'
      ? selection === 'selected' || data === 'empty'
      : system === 'initial-loading'
        ? data === 'empty' && selection === 'none'
        : data === 'empty' && selection === 'selected';
    const variantNames = Object.keys(context.variants);

    if (
      !validTarget
      || !validLifecycle
      || variantNames.length !== 2
      || !variantNames.includes('selection')
      || !variantNames.includes('theme')
    ) {
      throw new Error(
        `지원하지 않는 Admin stadiums panel state: ${data}:${system}:${selection}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const longKorean = '모바일 구장 주변 장소 목록에서 카테고리와 이름 및 주소와 영업시간이 자연스럽게 표시되는지 확인하는 긴 한국어 시각 점검 문구';
    const unbroken = `MOCK_STADIUM_PLACE_${'UNBROKEN'.repeat(32)}`;
    const baseStadium: AdminStadium = {
      stadiumId: 'MOCK_STADIUM_1',
      stadiumName: 'MOCK 구장',
      team: 'MOCK 팀',
      lat: 37.5,
      lng: 127,
      address: 'MOCK 구장 주소',
      phone: '000-0000-0000',
    };
    const oneStadiumByState: Record<Exclude<typeof data, 'maximum-supported'>, AdminStadium> = {
      empty: baseStadium,
      populated: baseStadium,
      'null-optional': baseStadium,
      'boundary-minimum': {
        ...baseStadium,
        stadiumId: 'M',
        stadiumName: '가',
        team: '',
        lat: -90,
        lng: -180,
        address: '가',
        phone: '',
      },
      'boundary-maximum': {
        ...baseStadium,
        stadiumId: `MOCK_STADIUM_${'MAX'.repeat(24)}`,
        stadiumName: `MOCK 경계 최대 ${'구장'.repeat(20)}`,
        team: `MOCK 경계 최대 ${'팀'.repeat(20)}`,
        lat: 90,
        lng: 180,
        address: `MOCK 경계 최대 ${'주소'.repeat(32)}`,
        phone: `000-${'9'.repeat(32)}`,
      },
      'long-korean': {
        ...baseStadium,
        stadiumId: 'MOCK_STADIUM_LONG_KOREAN',
        stadiumName: longKorean,
        team: longKorean,
        address: longKorean,
      },
      'unbroken-token': {
        ...baseStadium,
        stadiumId: 'MOCK_STADIUM_UNBROKEN',
        stadiumName: unbroken,
        team: unbroken,
        address: unbroken,
        phone: unbroken,
      },
    };
    const basePlace: Place = {
      id: 42,
      stadiumName: 'MOCK 구장',
      category: 'MOCK 카테고리',
      name: 'MOCK 장소',
      description: 'MOCK 장소 설명',
      lat: 37.5,
      lng: 127,
      address: 'MOCK 장소 주소',
      phone: '000-1111-2222',
      rating: 4.5,
      openTime: '09:00',
      closeTime: '22:00',
    };
    const onePlaceByState: Record<Exclude<typeof data, 'empty' | 'maximum-supported'>, Place> = {
      populated: basePlace,
      'null-optional': {
        ...basePlace,
        id: 43,
        description: undefined,
        address: undefined,
        phone: undefined,
        rating: undefined,
        openTime: undefined,
        closeTime: undefined,
      },
      'boundary-minimum': {
        ...basePlace,
        id: 1,
        stadiumName: '가',
        category: '가',
        name: '가',
        description: '',
        lat: -90,
        lng: -180,
        address: '',
        phone: '',
        rating: 0,
        openTime: '00:00',
        closeTime: '00:00',
      },
      'boundary-maximum': {
        ...basePlace,
        id: 2_147_483_647,
        stadiumName: `MOCK 경계 최대 ${'구장'.repeat(20)}`,
        category: `MOCK 경계 최대 ${'카테고리'.repeat(20)}`,
        name: `MOCK 경계 최대 ${'장소'.repeat(24)}`,
        description: `MOCK 경계 최대 ${'설명'.repeat(48)}`,
        lat: 90,
        lng: 180,
        address: `MOCK 경계 최대 ${'주소'.repeat(40)}`,
        phone: `000-${'9'.repeat(32)}`,
        rating: 5,
        openTime: '00:00',
        closeTime: '23:59',
      },
      'long-korean': {
        ...basePlace,
        id: 44,
        stadiumName: longKorean,
        category: longKorean,
        name: longKorean,
        description: `${longKorean} ${longKorean}`,
        address: `${longKorean} ${longKorean}`,
        phone: longKorean,
        openTime: longKorean,
        closeTime: longKorean,
      },
      'unbroken-token': {
        ...basePlace,
        id: 45,
        stadiumName: unbroken,
        category: unbroken,
        name: unbroken,
        description: unbroken,
        address: unbroken,
        phone: unbroken,
        openTime: unbroken,
        closeTime: unbroken,
      },
    };
    const maximumStadiums = Array.from({ length: 50 }, (_, index): AdminStadium => ({
      ...baseStadium,
      stadiumId: `MOCK_STADIUM_${index + 1}`,
      stadiumName: `MOCK 구장 ${index + 1} ${'모바일시각점검'.repeat(8)}`,
      team: `MOCK 팀 ${index + 1} ${'TEAM'.repeat(8)}`,
      address: `MOCK 구장 주소 ${index + 1}`,
      phone: `000-0000-${String(index + 1).padStart(4, '0')}`,
    }));
    const maximumPlaces = Array.from({ length: 50 }, (_, index): Place => ({
      ...basePlace,
      id: 1001 + index,
      stadiumName: 'MOCK 구장 1',
      category: `MOCK 카테고리 ${index + 1} ${'TYPE'.repeat(8)}`,
      name: `MOCK 장소 ${index + 1} ${'모바일시각점검'.repeat(12)}`,
      description: `MOCK 장소 설명 ${index + 1}`,
      address: `MOCK 장소 주소 ${index + 1} ${'PRESSURE'.repeat(10)}`,
      phone: `000-1111-${String(index + 1).padStart(4, '0')}`,
      rating: index % 2 === 0 ? 5 : undefined,
      openTime: index % 2 === 0 ? '00:00' : undefined,
      closeTime: index % 2 === 0 ? '23:59' : undefined,
    }));
    const stadiums = selection === 'none'
      ? []
      : data === 'maximum-supported'
        ? maximumStadiums
        : [oneStadiumByState[data]];
    const places = data === 'empty'
      ? []
      : data === 'maximum-supported'
        ? maximumPlaces
        : [onePlaceByState[data]];
    const selectedStadiumId = selection === 'selected'
      ? stadiums[0]?.stadiumId ?? 'MOCK_STADIUM_1'
      : '';
    const queryError = system === 'panel-error'
      ? data === 'long-korean'
        ? `${longKorean} ${longKorean}`
        : data === 'unbroken-token'
          ? unbroken
          : data === 'maximum-supported'
            ? `MOCK 최대 장소 목록 오류 ${'오류근거시각점검'.repeat(48)}`
            : selection === 'none'
              ? 'MOCK 구장 목록 오류'
              : 'MOCK 장소 목록 오류'
      : null;
    const stadiumsError = selection === 'none' ? queryError : null;
    const placesError = selection === 'selected' ? queryError : null;

    return {
      props: {
        openCreateDialog: () => undefined,
        openEditDialog: () => undefined,
        places,
        placesError,
        placesLoading: system === 'loading',
        selectedStadiumId,
        setDeletingPlaceId: () => undefined,
        setSelectedStadiumId: () => undefined,
        stadiumError: null,
        stadiums,
        stadiumsError,
        stadiumsLoading: system === 'initial-loading',
        visualQaStateOverride: { interactive: true },
      },
      captureSelector: '[data-testid="admin-stadiums-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-0 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.stadiums-runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'boundary-maximum': 'boundary-maximum',
      'boundary-minimum': 'boundary-minimum',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    requireStateValue(context, 'permissions', 'admin');
    requireStateValue(context, 'interactions', 'default');
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      'initial-loading': 'initial-loading',
      loading: 'loading',
      'panel-error': 'panel-error',
    });
    const dialogPhase = resolveDeclaredVariant<
      | 'closed'
      | 'create-fallback'
      | 'create-resolved'
      | 'edit-fallback'
      | 'edit-resolved'
      | 'delete-fallback'
      | 'delete-resolved'
    >(context, 'dialog-phase', {
      closed: 'closed',
      'create-fallback': 'create-fallback',
      'create-resolved': 'create-resolved',
      'edit-fallback': 'edit-fallback',
      'edit-resolved': 'edit-resolved',
      'delete-fallback': 'delete-fallback',
      'delete-resolved': 'delete-resolved',
    });
    const panelPhase = resolveDeclaredVariant<'fallback' | 'resolved'>(
      context,
      'panel-phase',
      { fallback: 'fallback', resolved: 'resolved' },
    );
    const selection = resolveDeclaredVariant<'none' | 'selected'>(context, 'selection', {
      none: 'none',
      selected: 'selected',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const variantNames = Object.keys(context.variants);
    const dialogOpen = dialogPhase !== 'closed';
    const fallbackCanonical = panelPhase === 'fallback'
      && data === 'empty'
      && system === 'idle'
      && selection === 'none'
      && !dialogOpen;
    const dialogCanonical = panelPhase === 'resolved'
      && data === 'maximum-supported'
      && system === 'idle'
      && selection === 'selected';

    if (
      variantNames.length !== 4
      || !variantNames.includes('dialog-phase')
      || !variantNames.includes('panel-phase')
      || !variantNames.includes('selection')
      || !variantNames.includes('theme')
      || (panelPhase === 'fallback' && !fallbackCanonical)
      || (dialogOpen && !dialogCanonical)
    ) {
      throw new Error(
        `지원하지 않는 Admin stadiums runtime state: ${data}:${system}:${panelPhase}:${dialogPhase}:${selection}`,
      );
    }

    let panelAdapter: ComponentStateAdapterResult;
    try {
      panelAdapter = adminStateAdapters['admin.stadiums-panel']({
        componentId: 'src/components/admin/AdminStadiumsPanel.tsx#AdminStadiumsPanel',
        states: context.states,
        variants: { selection, theme },
      });
    } catch {
      throw new Error(
        `지원하지 않는 Admin stadiums runtime state: ${data}:${system}:${panelPhase}:${dialogPhase}:${selection}`,
      );
    }

    const panelProps = panelAdapter.props as unknown as ComponentProps<
      typeof AdminStadiumsPanelComponent
    >;
    const selectedPlace = panelProps.places[0];
    const dialogMode = dialogPhase.startsWith('create')
      ? 'create'
      : dialogPhase.startsWith('edit')
        ? 'edit'
        : dialogPhase.startsWith('delete')
          ? 'delete'
          : null;

    if (dialogOpen && selectedPlace === undefined) {
      throw new Error(
        `지원하지 않는 Admin stadiums runtime state: ${data}:${system}:${panelPhase}:${dialogPhase}:${selection}`,
      );
    }

    const placeForm: PlaceFormData = dialogMode === 'create' || selectedPlace === undefined
      ? {
          name: '',
          category: '',
          description: '',
          address: '',
          phone: '',
          lat: 0,
          lng: 0,
          rating: undefined,
          openTime: '',
          closeTime: '',
        }
      : {
          name: selectedPlace.name,
          category: selectedPlace.category,
          description: selectedPlace.description ?? '',
          address: selectedPlace.address ?? '',
          phone: selectedPlace.phone ?? '',
          lat: selectedPlace.lat,
          lng: selectedPlace.lng,
          rating: selectedPlace.rating,
          openTime: selectedPlace.openTime ?? '',
          closeTime: selectedPlace.closeTime ?? '',
        };

    return {
      props: {
        visualQaStateOverride: {
          panelPhase,
          dialogPhase: dialogPhase === 'closed'
            ? 'closed'
            : dialogPhase.endsWith('fallback')
              ? 'fallback'
              : 'resolved',
          stadiums: panelProps.stadiums,
          stadiumsError: panelProps.stadiumsError,
          stadiumsLoading: panelProps.stadiumsLoading,
          selectedStadiumId: panelProps.selectedStadiumId,
          places: panelProps.places,
          placesError: panelProps.placesError,
          placesLoading: panelProps.placesLoading,
          stadiumError: panelProps.stadiumError,
          placeDialog: dialogMode === 'create'
            ? 'create'
            : dialogMode === 'edit'
              ? selectedPlace
              : null,
          placeForm,
          placeSubmitting: false,
          deletingPlaceId: dialogMode === 'delete' ? selectedPlace?.id ?? null : null,
        },
        visualQaRenderers: {
          panel: (props: ComponentProps<typeof AdminStadiumsPanelComponent>) => (
            renderVisualQaStadiumsLazyChild(
              createElement(VisualQaAdminStadiumsPanel, props),
              '구장 관리 패널 로딩 중...',
            )
          ),
          placeDialog: (props: ComponentProps<typeof AdminPlaceDialogContentComponent>) => (
            renderVisualQaStadiumsLazyChild(
              createElement(VisualQaAdminPlaceDialogContent, props),
              '장소 편집 창 로딩 중...',
            )
          ),
          deleteDialog: (
            props: ComponentProps<typeof AdminDeletePlaceDialogContentComponent>,
          ) => renderVisualQaStadiumsLazyChild(
            createElement(VisualQaAdminDeletePlaceDialogContent, props),
            '장소 삭제 창 로딩 중...',
          ),
        },
      },
      captureSelector: dialogOpen
        ? '[role="dialog"]'
        : '[data-testid="admin-stadiums-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.game-status-repair-panel': (context) => {
    const declaredData = new Set<VisualQaAdminGameStatusData>([
      'empty',
      'clean',
      'mismatch-only',
      'non-canonical-only',
      'mixed',
      'repair-dry-run',
      'repair-applied',
      'tracker-draft',
      'tracker-requested',
      'tracker-done',
      'closure-pass',
      'long-korean',
      'unbroken-token',
      'maximum-supported',
    ]);
    const declaredSystem = new Set<VisualQaAdminGameStatusSystem>([
      'idle',
      'initial-loading',
      'diagnosis-loading',
      'repair-loading',
      'suggestions-loading',
      'suggestions-error',
      'tracker-loading',
      'tracker-saving',
      'panel-error',
      'tracker-message',
      'action-success',
      'copy-done',
      'copy-error',
      'manual-required',
    ]);
    const requestedData = context.states.data as VisualQaAdminGameStatusData | undefined;
    const requestedSystem = context.states.system as VisualQaAdminGameStatusSystem | undefined;

    if (!requestedData || !declaredData.has(requestedData)
      || !requestedSystem || !declaredSystem.has(requestedSystem)) {
      throw new Error(
        `지원하지 않는 Admin game-status repair state: ${requestedData ?? '<missing>'}:${requestedSystem ?? '<missing>'}`,
      );
    }

    requireStateValue(context, 'permissions', 'admin');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
    });
    resolveDeclaredVariant(context, 'active', { active: 'active' });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const targetId = context.interactionTargetId;
    const actionTargets = new Set([
      'apply',
      'copy-current-closure',
      'copy-current-handoff',
      'copy-current-summary',
      'copy-current-sync',
      'copy-history-closure',
      'copy-history-handoff',
      'copy-history-summary',
      'copy-history-sync',
      'copy-template',
      'diagnose',
      'download-mismatches',
      'download-non-canonical',
      'download-repairs',
      'dry-run',
      'history-ticket-link',
      'load-history',
      'mark-done',
      'refresh-suggestions',
      'save',
      'suggestion',
      'ticket-clear',
      'ticket-link',
    ]);
    const formTargets = new Set([
      'start-date',
      'end-date',
      'ticket-url',
      'ticket-assignee',
      'ticket-status',
      'ticket-note',
    ]);
    const pressedTargets = new Set(actionTargets);
    pressedTargets.delete('ticket-link');
    pressedTargets.delete('history-ticket-link');
    const inputTargets = new Set([
      'start-date',
      'end-date',
      'ticket-url',
      'ticket-assignee',
      'ticket-note',
    ]);
    const canonicalInteraction = requestedData === 'maximum-supported'
      && requestedSystem === 'idle';
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : canonicalInteraction && (
        interaction === 'hover'
          ? actionTargets.has(targetId ?? '')
          : interaction === 'pressed'
            ? pressedTargets.has(targetId ?? '')
          : interaction === 'focus-visible'
            ? actionTargets.has(targetId ?? '') || formTargets.has(targetId ?? '')
            : interaction === 'input'
              ? inputTargets.has(targetId ?? '')
              : targetId === 'ticket-status'
      );

    if (!validInteraction || Object.keys(context.variants).length !== 2) {
      throw new Error(
        `지원하지 않는 Admin game-status repair state: ${requestedData}:${requestedSystem}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    return {
      props: {
        active: true,
        visualQaStateOverride: buildVisualQaAdminGameStatusState(
          requestedData,
          requestedSystem,
        ),
      },
      captureSelector: '[data-testid="admin-game-status-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.ai-release-decision-runtime': (context) => {
    const data = requireStateValueFromMap<VisualQaReleaseDecisionData>(context, 'data', {
      empty: 'empty',
      go: 'go',
      'no-go': 'no-go',
      pending: 'pending',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
    });
    const system = requireStateValueFromMap<VisualQaReleaseDecisionSystem>(context, 'system', {
      idle: 'idle',
      'presets-loading': 'presets-loading',
      'presets-error': 'presets-error',
      'eval-cases-loading': 'eval-cases-loading',
      'eval-cases-error': 'eval-cases-error',
      'artifacts-loading': 'artifacts-loading',
      'artifacts-error': 'artifacts-error',
      'draft-loading': 'draft-loading',
      'draft-error': 'draft-error',
      'evaluation-loading': 'evaluation-loading',
      'evaluation-error': 'evaluation-error',
      'save-loading': 'save-loading',
      'save-error': 'save-error',
      'save-success': 'save-success',
      'artifact-load-loading': 'artifact-load-loading',
      'artifact-markdown-loading': 'artifact-markdown-loading',
      'artifact-json-loading': 'artifact-json-loading',
    });
    const artifactsVariant = resolveDeclaredVariant<'empty' | 'single' | 'maximum'>(context, 'artifacts', {
      empty: 'empty',
      single: 'single',
      maximum: 'maximum',
    });
    const copy = resolveDeclaredVariant<'idle' | 'done' | 'error'>(context, 'copy', {
      idle: 'idle',
      done: 'done',
      error: 'error',
    });
    const evaluationVariant = resolveDeclaredVariant<'absent' | 'pass' | 'fail'>(context, 'evaluation', {
      absent: 'absent',
      pass: 'pass',
      fail: 'fail',
    });
    const loadedVariant = resolveDeclaredVariant<'absent' | 'present'>(context, 'loaded', {
      absent: 'absent',
      present: 'present',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const targetId = context.interactionTargetId;
    const allTargets = new Set([
      'refresh-presets',
      'scenario',
      'task-prompt',
      'seed-paths',
      'allowed-roots',
      'generate-draft',
      'refresh-eval-cases',
      'eval-case',
      'run-eval',
      'refresh-artifacts',
      'artifact-load',
      'artifact-markdown',
      'artifact-json',
      'copy-markdown',
      'save-artifact',
    ]);
    const pressedTargets = new Set(allTargets);
    pressedTargets.delete('scenario');
    pressedTargets.delete('eval-case');
    const inputTargets = new Set(['task-prompt', 'seed-paths', 'allowed-roots']);
    const selectedTargets = new Set(['scenario', 'eval-case']);
    const canonical = data === 'go'
      && system === 'idle'
      && artifactsVariant === 'single'
      && copy === 'idle'
      && evaluationVariant === 'pass'
      && loadedVariant === 'present';
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : canonical && (
        (interaction === 'hover' || interaction === 'focus-visible')
          ? allTargets.has(targetId ?? '')
          : interaction === 'pressed'
            ? pressedTargets.has(targetId ?? '')
            : interaction === 'input'
              ? inputTargets.has(targetId ?? '')
              : selectedTargets.has(targetId ?? '')
      );
    const hasDraft = data !== 'empty';
    const artifactAction = system === 'artifact-load-loading'
      || system === 'artifact-markdown-loading'
      || system === 'artifact-json-loading';
    const invalidContentCombination = !hasDraft && (
      evaluationVariant !== 'absent'
      || copy !== 'idle'
      || loadedVariant !== 'absent'
      || system === 'evaluation-loading'
      || system === 'save-loading'
      || system === 'save-success'
    );
    if (!validInteraction || invalidContentCombination || (artifactAction && artifactsVariant === 'empty')) {
      throw new Error(
        `지원하지 않는 Release decision state: ${data}:${system}:${artifactsVariant}:${copy}:${evaluationVariant}:${loadedVariant}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const text = visualQaReleaseCopy(data);
    const decision = visualQaReleaseDecision(data);
    const maximumCount = data === 'maximum-supported' ? 50 : 1;
    const draft = hasDraft
      ? makeVisualQaReleaseDraft(data as Exclude<VisualQaReleaseDecisionData, 'empty'>, text)
      : null;
    const primaryCase = makeVisualQaReleaseEvalCase('MOCK-CASE-1', text, decision, maximumCount);
    const secondaryCase = makeVisualQaReleaseEvalCase(
      'MOCK-CASE-2',
      '비생산 Visual QA 보조 평가 케이스',
      'PENDING',
    );
    const evaluation = evaluationVariant === 'absent'
      ? null
      : {
        case: primaryCase,
        evaluation: {
          case_id: primaryCase.case_id,
          status: evaluationVariant === 'pass' ? 'PASS' as const : 'FAIL' as const,
          decision_ok: evaluationVariant === 'pass',
          keyword_hits: Object.fromEntries(primaryCase.required_keywords.map((item) => [
            item,
            evaluationVariant === 'pass',
          ])),
          source_hits: Object.fromEntries(primaryCase.required_sources.map((item) => [
            item,
            evaluationVariant === 'pass',
          ])),
          missing_keywords: evaluationVariant === 'fail' ? primaryCase.required_keywords : [],
          missing_sources: evaluationVariant === 'fail' ? primaryCase.required_sources : [],
        },
      };
    const artifactCount = artifactsVariant === 'maximum' ? 50 : artifactsVariant === 'single' ? 1 : 0;
    const artifacts = Array.from(
      { length: artifactCount },
      (_, index) => makeVisualQaReleaseArtifact(index + 1, text),
    );
    const loadedArtifact = loadedVariant === 'present' && draft
      ? {
        artifact_id: 'MOCK-ARTIFACT-1',
        saved_at_utc: '2026-08-28T00:02:00Z',
        scenario: visualQaReleaseScenario,
        task_prompt: draft.result.task_prompt,
        seed_paths: draft.result.seed_paths,
        allowed_roots: ['docs/visual-qa'],
        draft_response: draft.result,
        markdown: draft.markdown,
        evaluation,
      }
      : null;
    const errorCopy = data === 'long-korean' || data === 'unbroken-token'
      ? text
      : '비생산 Visual QA 요청을 처리하지 못했습니다.';
    const visualQaStateOverride = {
      releasePresets: [
        makeVisualQaReleasePreset(visualQaReleaseScenario, text, maximumCount),
        makeVisualQaReleasePreset(
          visualQaReleaseSecondaryScenario,
          '비생산 Visual QA 보조 프리셋',
        ),
      ],
      releasePresetsLoading: system === 'presets-loading',
      releaseSelectedScenario: visualQaReleaseScenario,
      releaseTaskPrompt: text,
      releaseSeedPathsInput: Array.from(
        { length: maximumCount },
        (_, index) => `docs/visual-qa/seed-${index + 1}.md`,
      ).join('\n'),
      releaseAllowedRootsInput: Array.from(
        { length: maximumCount },
        (_, index) => `reports/visual-qa/root-${index + 1}`,
      ).join('\n'),
      releaseDraftResult: draft,
      releaseDraftLoading: system === 'draft-loading',
      releaseDraftError: system === 'presets-error' || system === 'draft-error' ? errorCopy : null,
      releaseCopyState: copy,
      releaseEvalCases: [primaryCase, secondaryCase],
      releaseEvalCasesLoading: system === 'eval-cases-loading',
      releaseSelectedCaseId: primaryCase.case_id,
      releaseEvaluationResult: evaluation,
      releaseEvaluationLoading: system === 'evaluation-loading',
      releaseEvaluationError: system === 'eval-cases-error' || system === 'evaluation-error'
        ? errorCopy
        : null,
      releaseArtifacts: artifacts,
      releaseArtifactsLoading: system === 'artifacts-loading',
      releaseArtifactsError: system === 'artifacts-error' ? errorCopy : null,
      releaseLoadedArtifact: loadedArtifact,
      releaseSaveLoading: system === 'save-loading',
      releaseSaveMessage: system === 'save-success'
        ? `비생산 Visual QA 아티팩트가 저장되었습니다: MOCK-ARTIFACT-1 · ${errorCopy}`
        : null,
      releaseSaveError: system === 'save-error'
        ? hasDraft ? errorCopy : '저장할 초안을 먼저 생성하세요.'
        : null,
      releaseArtifactAction: system === 'artifact-load-loading'
        ? { artifactId: 'MOCK-ARTIFACT-1', mode: 'load' }
        : system === 'artifact-markdown-loading'
          ? { artifactId: 'MOCK-ARTIFACT-1', mode: 'markdown' }
          : system === 'artifact-json-loading'
            ? { artifactId: 'MOCK-ARTIFACT-1', mode: 'json' }
            : null,
    };

    return {
      props: {
        autoBriefPanel: createElement(
          'section',
          {
            className: 'min-w-0 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-caption text-slate-300 [overflow-wrap:anywhere]',
            'data-testid': 'visual-qa-release-auto-brief-panel',
          },
          '비생산 Visual QA Coach Auto Brief 경계 fixture',
        ),
        visualQaStateOverride,
      },
      captureSelector: '[data-testid="admin-ai-release-decision-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.coach-auto-brief-ops-panel': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      pass: 'pass',
      warn: 'warn',
      fail: 'fail',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
    });
    const copy = resolveDeclaredVariant<'idle' | 'done' | 'error'>(context, 'copy', {
      idle: 'idle',
      done: 'done',
      error: 'error',
    });
    const selectedWindow = resolveDeclaredVariant<'today' | 'tomorrow' | 'custom'>(context, 'window', {
      today: 'today',
      tomorrow: 'tomorrow',
      custom: 'custom',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const targetId = context.interactionTargetId;
    const expectedTargets = selectedWindow === 'custom'
      ? new Set(['start-date', 'end-date', 'apply-custom'])
      : new Set(['refresh', 'window', 'copy-command']);
    if (interaction === 'pressed') {
      expectedTargets.delete('window');
    }
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'pass'
        && system === 'idle'
        && copy === 'idle'
        && expectedTargets.has(targetId ?? '');
    if (!validInteraction) {
      throw new Error(
        `지원하지 않는 Coach auto brief ops state: ${data}:${system}:${selectedWindow}:${copy}:${interaction}:${targetId ?? '<none>'}`,
      );
    }

    const pressure = data === 'long-korean'
      ? '가장 좁은 관리자 모바일 화면에서도 운영 상태와 오류 원인, 권장 명령, 최근 경기 설명이 카드 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다.'.repeat(4)
      : data === 'unbroken-token'
        ? `OPS-${'X'.repeat(260)}`
        : null;
    const maximum = data === 'maximum-supported';
    const count = maximum ? Number.MAX_SAFE_INTEGER : data === 'empty' ? 0 : 3;
    const verdict = data === 'fail'
      ? 'FAIL'
      : data === 'warn' || pressure
        ? 'WARN'
        : 'PASS';
    const unresolvedCount = maximum ? 50 : data === 'fail' || data === 'warn' || pressure ? 3 : 0;
    const cacheStates = ['FAILED_LOCKED', 'PENDING_WAIT', 'FAILED', 'MISSING', 'UNKNOWN'];
    const qualityStates = ['grounded', 'partial', 'insufficient', 'unknown'];
    const unresolvedTargets = Array.from({ length: unresolvedCount }, (_, index) => ({
      game_id: `MOCK-GAME-${index + 1}`,
      game_date: '2026-08-28',
      away_team_id: `MOCK-AWAY-${index + 1}`,
      home_team_id: `MOCK-HOME-${index + 1}`,
      stage_label: pressure ?? `mock-stage-${index + 1}`,
      game_status_bucket: pressure ?? 'MOCK_STATUS',
      cache_key: pressure ? `${pressure}-${index + 1}` : `mock:coach:auto-brief:${index + 1}`,
      cache_state: cacheStates[index % cacheStates.length],
      data_quality: qualityStates[index % qualityStates.length],
      headline: pressure ?? `비운영 Visual QA 경기 ${index + 1}`,
      reason: pressure ?? (data === 'fail' ? '운영 gate 실패 fixture' : '검토 필요 fixture'),
    }));
    const health = data === 'empty'
      ? null
      : {
        window: selectedWindow,
        date_window: pressure ?? (selectedWindow === 'custom' ? '2026-08-01..2026-08-31' : '2026-08-28'),
        generated_at_utc: '2026-08-28T00:00:00Z',
        runbook_path: pressure ?? 'task/operations/coach-auto-brief-prewarm-runbook.md',
        recommended_command: pressure ?? 'python scripts/mock-coach-auto-brief.py --window today',
        summary: {
          loaded_target_count: count,
          selected_target_count: count,
          generated_success_count: verdict === 'PASS' ? count : 0,
          cache_hit_count: verdict === 'PASS' ? count : 0,
          in_progress_count: verdict === 'WARN' ? count : 0,
          failed_count: verdict === 'FAIL' ? count : 0,
          unresolved_count: maximum ? Number.MAX_SAFE_INTEGER : unresolvedCount,
          completed_count: verdict === 'PASS' ? count : 0,
          cache_state_breakdown: {
            FAILED_LOCKED: verdict === 'FAIL' ? count : 0,
            PENDING_WAIT: verdict === 'WARN' ? count : 0,
          },
          data_quality_breakdown: {
            grounded: verdict === 'PASS' ? count : 0,
            insufficient: verdict === 'FAIL' ? count : 0,
          },
        },
        gate: {
          verdict,
          thresholds: {
            max_unresolved: maximum ? Number.MAX_SAFE_INTEGER : 0,
            max_failed_locked: maximum ? Number.MAX_SAFE_INTEGER : 0,
            max_pending_wait: maximum ? Number.MAX_SAFE_INTEGER : 0,
            max_insufficient_ratio: 0.1,
            min_selected_targets: maximum ? Number.MAX_SAFE_INTEGER : 1,
            fail_on_missing_report: true,
          },
          failed_locked_count: verdict === 'FAIL' ? count : 0,
          pending_wait_count: verdict === 'WARN' ? count : 0,
          insufficient_count: verdict === 'FAIL' ? count : 0,
          insufficient_ratio: verdict === 'FAIL' ? 1 : verdict === 'WARN' ? 0.5 : 0,
          checks: {
            failed: verdict === 'FAIL' ? [pressure ?? 'FAILED_LOCKED 상태가 기준을 초과했습니다.'] : [],
            warnings: verdict === 'WARN' ? [pressure ?? 'PENDING_WAIT 상태를 다시 확인하세요.'] : [],
          },
        },
        unresolved_targets: unresolvedTargets,
        latest_report: data === 'warn'
          ? null
          : {
            path: pressure ?? 'reports/mock-coach-auto-brief.json',
            run_started_at: '2026-08-28T00:00:00Z',
            run_finished_at: '2026-08-28T00:01:00Z',
            date_window: pressure ?? '2026-08-28',
            unresolved_count: maximum ? Number.MAX_SAFE_INTEGER : unresolvedCount,
            completed_count: count,
            cache_state_breakdown: {},
            data_quality_breakdown: {},
          },
      };
    const noop = () => undefined;

    return {
      props: {
        health,
        loading: system === 'loading',
        error: system === 'error-503'
          ? '503 · Coach auto brief 운영 상태를 불러오지 못했습니다.'
          : null,
        selectedWindow,
        startDate: '2026-08-01',
        endDate: '2026-08-31',
        commandCopyState: copy,
        onWindowChange: noop,
        onStartDateChange: noop,
        onEndDateChange: noop,
        onRefresh: noop,
        onApplyCustomWindow: noop,
        onCopyCommand: noop,
      },
      captureSelector: '[data-testid="admin-coach-auto-brief-ops-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.stat-card': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      zero: 'zero',
      single: 'single',
      negative: 'negative',
      'maximum-supported': 'maximum-supported',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    const color = resolveDeclaredVariant<'amber' | 'emerald' | 'sky'>(context, 'color', {
      amber: 'amber',
      emerald: 'emerald',
      sky: 'sky',
    });
    const frame = resolveDeclaredVariant<'animated-initial' | 'animated-midpoint' | 'animated-settled' | 'static'>(context, 'frame', {
      static: 'static',
      'animated-initial': 'animated-initial',
      'animated-midpoint': 'animated-midpoint',
      'animated-settled': 'animated-settled',
    });
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });
    const targetId = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? targetId === undefined
      : data === 'single' && color === 'amber' && frame === 'static' && targetId === 'card';
    if (!validInteraction) {
      throw new Error(`지원하지 않는 StatCard state: ${data}:${color}:${frame}:${interaction}:${targetId ?? '<none>'}`);
    }
    const value = data === 'zero'
      ? 0
      : data === 'negative'
        ? -1_000
        : data === 'maximum-supported'
          ? Number.MAX_SAFE_INTEGER
          : 1_000;
    const label = data === 'long-korean'
      ? '가장 좁은 관리자 모바일 통계 카드에서도 아이콘과 숫자를 밀어내지 않고 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 지표 이름'
      : data === 'unbroken-token'
        ? `LABEL-${'L'.repeat(260)}`
        : '전체 사용자';
    const normalizedValue = Math.floor(value);
    const visualQaDisplayValueOverride = frame === 'animated-initial'
      ? 0
      : frame === 'animated-midpoint'
        ? Math.floor(normalizedValue * 0.9375)
        : frame === 'animated-settled'
          ? normalizedValue
          : undefined;

    return {
      props: {
        animate: frame !== 'static',
        color,
        icon: VisualQaAdminStatIcon,
        label,
        testId: 'visual-qa-admin-stat-card',
        value,
        visualQaDisplayValueOverride,
      },
      captureSelector: '[data-testid="visual-qa-admin-stat-card"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-slate-950 p-4 text-slate-100 shadow-none',
      theme,
    };
  },
  'admin.status-badge': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      pass: 'pass',
      fail: 'fail',
      warn: 'warn',
      go: 'go',
      'no-go': 'no-go',
      pending: 'pending',
      'in-review': 'in-review',
      resolved: 'resolved',
      closed: 'closed',
      draft: 'draft',
      requested: 'requested',
      'in-progress': 'in-progress',
      done: 'done',
      unknown: 'unknown',
      'explicit-long-korean': 'explicit-long-korean',
      'explicit-unbroken': 'explicit-unbroken',
    });
    const size = resolveDeclaredVariant<'md' | 'sm' | 'xs'>(context, 'size', {
      xs: 'xs',
      sm: 'sm',
      md: 'md',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const status = ({
      pass: 'PASS',
      fail: 'FAIL',
      warn: 'WARN',
      go: 'GO',
      'no-go': 'NO_GO',
      pending: 'PENDING',
      'in-review': 'IN_REVIEW',
      resolved: 'RESOLVED',
      closed: 'CLOSED',
      draft: 'DRAFT',
      requested: 'REQUESTED',
      'in-progress': 'IN_PROGRESS',
      done: 'DONE',
      unknown: 'NOT_A_REAL_STATUS',
      'explicit-long-korean': 'IN_PROGRESS',
      'explicit-unbroken': 'IN_PROGRESS',
    } as const)[data];
    const label = data === 'explicit-long-korean'
      ? '가장 좁은 관리자 모바일 패널에서도 상태 배지가 주변 요소를 가리지 않도록 안전하게 생략되어야 하는 매우 긴 한국어 상태 이름'
      : data === 'explicit-unbroken'
        ? `STATUS-${'S'.repeat(260)}`
        : undefined;

    return {
      props: {
        status,
        label,
        size,
        testId: 'visual-qa-admin-status-badge',
      },
      captureSelector: '[data-testid="visual-qa-admin-status-badge"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'admin.page-route': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      'super-admin': 'super-admin',
    });
    requireStateValue(context, 'interactions', 'default');
    const runtimeOverride = data === 'loading'
      ? createElement(
        'div',
        {
          className: 'min-h-screen bg-slate-950 px-4 py-8 text-slate-100',
          'data-testid': 'admin-page-route-fallback',
        },
        createElement(
          'div',
          { className: 'rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-10 text-center text-caption text-slate-300' },
          '관리자 화면을 준비하고 있습니다.',
        ),
      )
      : createElement(
        'div',
        {
          className: 'min-h-screen bg-slate-950 px-4 py-8 text-slate-100',
          'data-testid': 'admin-page-route-resolved',
        },
        '관리자 화면이 준비되었습니다.',
      );
    return {
      props: { runtimeOverride },
      captureSelector: data === 'loading'
        ? '[data-testid="admin-page-route-fallback"]'
        : '[data-testid="admin-page-route-resolved"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-slate-950 p-0 shadow-none',
      theme: 'dark',
    };
  },
  'admin.route': (context) => {
    const permission = requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      anonymous: 'anonymous',
      'super-admin': 'super-admin',
      user: 'user',
    });
    const role = permission === 'admin'
      ? 'ROLE_ADMIN'
      : permission === 'super-admin'
        ? 'ROLE_SUPER_ADMIN'
        : permission === 'user'
          ? 'ROLE_USER'
          : undefined;
    const isAllowed = permission === 'admin' || permission === 'super-admin';
    const isAnonymous = permission === 'anonymous';
    const accessOverride = isAnonymous
      ? { isLoggedIn: false }
      : { isLoggedIn: true, userRole: role };
    const outletOverride = isAllowed
      ? createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-emerald-300 [overflow-wrap:anywhere]',
          'data-testid': 'admin-route-outlet',
          role: 'status',
        },
        permission === 'super-admin'
          ? '슈퍼 관리자 권한으로 관리자 화면에 진입했습니다.'
          : '관리자 권한으로 관리자 화면에 진입했습니다.',
      )
      : undefined;
    const companion = isAllowed
      ? undefined
      : createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-slate-700 bg-slate-900 p-4 text-center text-slate-200 [overflow-wrap:anywhere]',
          'data-testid': 'admin-route-redirect-outcome',
          role: 'status',
        },
        isAnonymous
          ? '로그인이 필요하여 로그인 화면으로 이동했습니다.'
          : '관리자 권한이 없어 첫 화면으로 이동했습니다.',
      );
    return {
      props: { accessOverride, outletOverride },
      captureSelector: isAllowed
        ? '[data-testid="admin-route-outlet"]'
        : '[data-testid="admin-route-redirect-outcome"]',
      companion,
      expectedHash: isAllowed ? '#release' : '',
      expectedPathname: isAllowed ? '/admin' : isAnonymous ? '/login' : '/',
      expectedSearch: isAllowed
        ? '?tab=ai'
        : isAnonymous
          ? '?redirect=%2Fadmin%3Ftab%3Dai%23release'
          : '',
      initialPathname: '/admin?tab=ai#release',
      semanticHost: 'admin-route',
      surfaceClassName: 'flex min-h-48 w-[320px] max-w-none overflow-visible bg-slate-950 p-4 shadow-none',
      theme: 'dark',
    };
  },
  'admin.runtime-content': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      loading: '관리 데이터 로딩 중...',
      single: '선택한 관리자 패널',
      'long-korean': '선택한 관리자 패널의 운영 안내와 작업 상태가 모바일에서도 탭이나 카드 바깥으로 넘치지 않아야 합니다.',
      'unbroken-token': `ADMIN-PANEL-${'UNBROKEN'.repeat(26)}`,
    });
    requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      'super-admin': 'super-admin',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    const activeTab = resolveDeclaredVariant(context, 'active-tab', {
      ai: 'ai',
      clientErrors: 'clientErrors',
      gameStatus: 'gameStatus',
      offseason: 'offseason',
      parties: 'parties',
      posts: 'posts',
      reports: 'reports',
      seatViews: 'seatViews',
      stadiums: 'stadiums',
      users: 'users',
    });
    const nextTab = {
      ai: 'users',
      clientErrors: 'seatViews',
      gameStatus: 'clientErrors',
      offseason: 'stadiums',
      parties: 'reports',
      posts: 'parties',
      reports: 'gameStatus',
      seatViews: 'offseason',
      stadiums: 'ai',
      users: 'posts',
    }[activeTab];
    if (interaction !== 'default') {
      const expectedTarget = interaction === 'selected' ? `select-${nextTab}` : activeTab;
      if (context.interactionTargetId !== expectedTarget) {
        throw new Error(`지원하지 않는 Visual QA admin tab target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    }
    return {
      props: {
        dataRuntimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 break-words p-4 text-slate-200 [overflow-wrap:anywhere]',
            'data-testid': 'admin-runtime-panel-probe',
          },
          copy,
        ),
        initialActiveTabOverride: activeTab,
      },
      captureSelector: '[data-testid="admin-runtime-content"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-slate-950 p-4 shadow-none',
      theme: 'dark',
    };
  },
  'admin.data-runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      zero: 'zero',
      single: 'single',
      'maximum-supported': 'maximum-supported',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'error-503': 'error-503',
    });
    requireStateValueFromMap(context, 'permissions', {
      admin: 'admin',
      'super-admin': 'super-admin',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    if (
      interaction === 'hover'
      && !new Set(['users-stat', 'posts-stat', 'mates-stat']).has(context.interactionTargetId ?? '')
    ) {
      throw new Error(`지원하지 않는 Visual QA admin stat target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const activeTab = resolveDeclaredVariant(context, 'active-tab', {
      ai: 'ai',
      clientErrors: 'clientErrors',
      gameStatus: 'gameStatus',
      offseason: 'offseason',
      parties: 'parties',
      posts: 'posts',
      reports: 'reports',
      seatViews: 'seatViews',
      stadiums: 'stadiums',
      users: 'users',
    });
    const panel = resolveDeclaredVariant(context, 'panel', {
      loading: 'loading',
      resolved: 'resolved',
    });
    const statsValue = data === 'zero'
      ? 0
      : data === 'maximum-supported'
        ? Number.MAX_SAFE_INTEGER
        : 128;
    const initialSuccessMessageOverride = data === 'long-korean'
      ? '관리 작업이 완료되었습니다. 변경된 운영 데이터와 통계가 모든 관리자 화면에 반영되었으며 필요한 후속 작업도 정상적으로 예약되었습니다.'
      : null;
    const initialErrorOverride = data === 'unbroken-token'
      ? `ADMIN-DATA-ERROR-${'UNBROKEN'.repeat(28)}`
      : null;
    const statsErrorOverride = data === 'error-503'
      ? '503: 관리자 통계 서비스를 현재 사용할 수 없습니다.'
      : null;
    return {
      props: {
        activeTab,
        animateStatsOverride: false,
        initialErrorOverride,
        initialSuccessMessageOverride,
        panelContentOverride: createElement(
          'div',
          {
            className: 'min-w-0 break-words rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-12 text-center text-slate-300 [overflow-wrap:anywhere]',
            'data-testid': `admin-${panel}-panel-probe`,
          },
          panel === 'loading' ? '관리 패널 로딩 중...' : `${activeTab} 관리 패널`,
        ),
        statsErrorOverride,
        statsOverride: {
          totalMates: statsValue,
          totalPosts: statsValue,
          totalUsers: statsValue,
        },
      },
      captureSelector: '[data-testid="admin-page-data-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-slate-950 p-4 shadow-none',
      theme: 'dark',
    };
  },
  'admin.moderation-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/admin/AdminModerationRuntime.tsx#AdminModerationRuntime',
    'admin.moderation-runtime',
    'admin-moderation-runtime-fallback',
    'admin-moderation-runtime-probe',
    '관리자 검수 화면을 준비하고 있습니다.',
    'AdminModerationRuntime 위임 경계가 준비되었습니다.',
  ),
};
