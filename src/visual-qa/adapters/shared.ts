import { createElement, useEffect, useState, type ReactNode } from 'react';
import type { VisualQaSemanticHost } from '../semanticHost';
import type { Game } from '../../types/home';
import type { NotificationData, NotificationType } from '../../types/notification';
import { toast, type ToastOptions } from 'sonner';

export const emitVisualQaInteraction = (eventName: string, detail: Record<string, unknown>) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(eventName, { detail }));
};

export function VisualQaInteractionMarker({ eventName, testId }: { eventName: string; testId: string }) {
  const [value, setValue] = useState('대기 중');

  useEffect(() => {
    const handleInteraction = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail;
      const detailValue = typeof detail?.value === 'string' ? detail.value : '완료';
      setValue(detailValue);
    };
    window.addEventListener(eventName, handleInteraction);
    return () => window.removeEventListener(eventName, handleInteraction);
  }, [eventName]);

  return createElement(
    'output',
    {
      'aria-live': 'polite',
      'data-testid': testId,
      className: 'sr-only',
    },
    value,
  );
}

export type ComponentStateValues = Partial<Record<
  'data' | 'permissions' | 'interactions' | 'system',
  string
>>;

export type ComponentVariantValues = Record<string, string>;

export type ComponentStateAdapterContext = {
  componentId: string;
  states: ComponentStateValues;
  variants: ComponentVariantValues;
  interactionTargetId?: string;
};

export type ComponentStateAdapterResult = {
  // Adapter props intentionally vary by component; concrete builders retain
  // the component prop type before crossing the dynamic harness boundary.
  props: any;
  captureSelector?: string;
  companion?: ReactNode;
  expectedHash?: string;
  expectedPathname?: string;
  expectedSearch?: string;
  harnessAuthState?: {
    user: {
      id: number;
      email: string;
      name: string;
      handle?: string;
      favoriteTeam?: string;
      favoriteTeamColor?: string;
      role?: string;
      profileImageUrl?: string | null;
      provider?: string;
      bio?: string | null;
      cheerPoints?: number;
      hasPassword?: boolean;
    } | null;
  };
  initialPathname?: string;
  /** Seeded into the harness QueryClient before render, for components that read hook-backed data. */
  queryData?: ReadonlyArray<{ queryKey: readonly unknown[]; data: unknown }>;
  semanticHost?: VisualQaSemanticHost;
  surfaceClassName?: string;
  theme?: 'light' | 'dark';
};

export type ComponentStateAdapter = (
  context: ComponentStateAdapterContext,
) => ComponentStateAdapterResult;

export const resolveDeclaredVariant = <T>(
  context: ComponentStateAdapterContext,
  name: string,
  values: Record<string, T>,
): T => {
  const value = context.variants[name];
  if (value === undefined || !Object.prototype.hasOwnProperty.call(values, value)) {
    throw new Error(`지원하지 않는 Visual QA variant: ${name}=${value ?? '<missing>'}`);
  }
  return values[value];
};

export const requireStateValue = (
  context: ComponentStateAdapterContext,
  name: keyof ComponentStateValues,
  expected: string,
) => {
  const actual = context.states[name];
  if (actual !== expected) {
    throw new Error(`지원하지 않는 Visual QA state: ${name}=${actual ?? '<missing>'}`);
  }
};

export const requireStateValueFromMap = <T>(
  context: ComponentStateAdapterContext,
  name: keyof ComponentStateValues,
  values: Record<string, T>,
): T => {
  const value = context.states[name];
  if (value === undefined || !Object.prototype.hasOwnProperty.call(values, value)) {
    throw new Error(`지원하지 않는 Visual QA state: ${name}=${value ?? '<missing>'}`);
  }
  return values[value];
};

export const resolvePredictionRuntimeBoundary = (
  context: ComponentStateAdapterContext,
  componentId: string,
  adapterId: string,
  fallbackTestId: string,
  resolvedTestId: string,
  fallbackCopy: string,
  resolvedCopy: string,
) => {
  if (context.componentId !== componentId
    || Object.keys(context.states).length > 0
    || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
    throw new Error(`${adapterId} only supports its declared phase and theme variants`);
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
            'data-testid': resolvedTestId,
          },
          resolvedCopy,
        )
        : undefined,
    },
    captureSelector: `[data-testid="${phase === 'fallback' ? fallbackTestId : resolvedTestId}"]`,
    surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-0 shadow-none',
    theme,
    fallbackCopy,
  };
};

export const createHomeGameFixture = (data: string): Game => {
  const base: Game = {
    gameId: `visual-home-${data}`,
    gameDate: '2026-09-09',
    sourceDate: '2026-09-09',
    time: '18:30',
    stadium: '잠실야구장',
    gameStatus: 'SCHEDULED',
    gameStatusKr: '경기 예정',
    gameInfo: '시각·구장·상태를 확인하세요.',
    leagueType: 'REGULAR',
    homeTeam: 'LG',
    homeTeamFull: 'LG 트윈스',
    awayTeam: 'LT',
    awayTeamFull: '롯데 자이언츠',
  };

  switch (data) {
    case 'populated':
      return {
        ...base,
        gameStatus: 'FINAL',
        gameStatusKr: '경기 종료',
        gameInfo: '최종 스코어',
        homeScore: 4,
        awayScore: 2,
        winner: 'LG 트윈스',
      };
    case 'long-korean':
      return {
        ...base,
        gameStatus: 'LIVE',
        gameStatusKr: '실시간 진행 중',
        stadium: '서울특별시 종합운동장 야구장 공식 좌석 안내 구역',
        gameInfo: '모바일 화면에서도 경기 시간과 구장 정보가 자연스럽게 줄바꿈되어 표시되는 긴 경기 안내 문구입니다.',
        homeTeamFull: '모바일 화면에서 여러 줄로 표시되는 매우 긴 홈 팀 이름 LG 트윈스',
        awayTeamFull: '모바일 화면에서 여러 줄로 표시되는 매우 긴 원정 팀 이름 롯데 자이언츠',
      };
    case 'unbroken-token':
      return {
        ...base,
        gameId: `HOME-GAME-${'UNBROKEN'.repeat(14)}`,
        gameStatusKr: `STATUS-${'UNBROKEN'.repeat(12)}`,
        stadium: `STADIUM-${'UNBROKEN'.repeat(16)}`,
        gameInfo: `GAMEINFO-${'UNBROKEN'.repeat(18)}`,
        homeTeam: 'ZZ',
        homeTeamFull: `HOME-${'UNBROKEN'.repeat(12)}`,
        awayTeam: 'YY',
        awayTeamFull: `AWAY-${'UNBROKEN'.repeat(12)}`,
      };
    case 'missing-image':
      return {
        ...base,
        gameStatus: 'POSTPONED',
        gameStatusKr: '경기 연기',
        gameInfo: '로고 주소가 없는 지연 마운트 상태',
      };
    case 'unknown-team':
      return {
        ...base,
        homeTeam: 'ZZ',
        homeTeamFull: '미등록 홈 팀',
        awayTeam: 'YY',
        awayTeamFull: '미등록 원정 팀',
        gameStatusKr: '상태 미정',
      };
    case 'single':
    default:
      return base;
  }
};

export const stadiumNames = {
  missing: null,
  short: '잠실야구장',
  'long-korean': '서울특별시 종합운동장 야구장 공식 좌석 안내 구역',
};

export const validVisualQaImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"%3E%3Crect width="320" height="180" fill="%231f5c4a"/%3E%3Ccircle cx="160" cy="90" r="48" fill="%23ffffff"/%3E%3C/svg%3E';

export const visualQaNotificationNow = '2026-08-23T12:00:00+09:00';

export const visualQaNotificationTypes: NotificationType[] = [
  'APPLICATION_RECEIVED',
  'APPLICATION_APPROVED',
  'APPLICATION_REJECTED',
  'PARTY_EXPIRED',
  'PARTY_AUTO_COMPLETED',
  'GAME_TOMORROW_REMINDER',
  'GAME_DAY_REMINDER',
  'HOST_RESPONSE_NUDGE',
  'REVIEW_REQUEST',
  'PARTY_CANCELLED_HOST_DELETED',
  'PARTY_PARTICIPANT_LEFT',
  'POST_COMMENT',
  'COMMENT_REPLY',
  'POST_LIKE',
  'POST_REPOST',
  'NEW_FOLLOWER',
  'FOLLOWING_NEW_POST',
  'NEW_DEVICE_LOGIN',
  'RANKING_PREDICTION_SETTLED',
];

export const visualQaNotification = (
  id: number,
  overrides: Partial<NotificationData> = {},
): NotificationData => ({
  id,
  type: 'APPLICATION_RECEIVED',
  title: `알림 ${id}`,
  message: `비주얼 QA 사용자님에게 ${id}번째 알림이 도착했습니다.`,
  relatedId: 1000 + id,
  isRead: false,
  createdAt: '2026-08-23T11:55:00+09:00',
  ...overrides,
});

export const populatedVisualQaNotifications = visualQaNotificationTypes.map((type, index) => (
  visualQaNotification(index + 1, {
    type,
    title: `${type} 알림`,
    createdAt: index < 7
      ? '2026-08-23T11:55:00+09:00'
      : index < 14
        ? '2026-08-20T09:00:00+09:00'
        : '2026-07-01T09:00:00+09:00',
    isRead: index % 3 === 0,
  })
));

export const visualQaNotificationData: Record<string, NotificationData[]> = {
  empty: [],
  single: [visualQaNotification(1)],
  populated: populatedVisualQaNotifications,
  'long-korean': [visualQaNotification(1, {
    type: 'POST_COMMENT',
    title: '모바일 알림 목록에서 여러 줄로 자연스럽게 표시되어야 하는 매우 긴 한글 알림 제목입니다',
    message: '아주 긴 사용자 이름님이 작은 화면에서도 삭제 버튼이나 시간 정보와 겹치지 않아야 하는 긴 알림 메시지를 남겼습니다.',
  })],
  'unbroken-token': [visualQaNotification(1, {
    type: 'POST_COMMENT',
    title: `NOTIFICATION-TITLE-${'X'.repeat(180)}`,
    message: `NOTIFICATION-MESSAGE-${'Y'.repeat(240)}`,
  })],
  overflow: Array.from({ length: 24 }, (_, index) => visualQaNotification(index + 1, {
    type: index % 2 === 0 ? 'APPLICATION_RECEIVED' : 'POST_COMMENT',
    title: `스크롤 경계 알림 ${index + 1}`,
    createdAt: index < 8
      ? '2026-08-23T11:55:00+09:00'
      : index < 16
        ? '2026-08-20T09:00:00+09:00'
        : '2026-07-01T09:00:00+09:00',
    isRead: index % 4 === 0,
  })),
};

export const retroFooterInventories = {
  active: {
    activePowerups: ['MAGIC_BAT'],
    powerups: { GOLDEN_GLOVE: 2, MAGIC_BAT: 1, SCOUTER: 3 },
  },
  available: {
    activePowerups: [],
    powerups: { GOLDEN_GLOVE: 2, MAGIC_BAT: 1, SCOUTER: 3 },
  },
  empty: {
    activePowerups: [],
    powerups: { GOLDEN_GLOVE: 0, MAGIC_BAT: 0, SCOUTER: 0 },
  },
  'maximum-supported': {
    activePowerups: [],
    powerups: {
      GOLDEN_GLOVE: Number.MAX_SAFE_INTEGER,
      MAGIC_BAT: Number.MAX_SAFE_INTEGER,
      SCOUTER: Number.MAX_SAFE_INTEGER,
    },
  },
};

export const mobileViewportDirectSurface = 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none';

export const makeVisualQaNoticePost = (
  id: number,
  overrides: Partial<{
    author: string;
    content: string;
    timeAgo: string;
  }> = {},
) => ({
  id,
  teamId: 'LG',
  team: 'LG',
  postType: 'NOTICE' as const,
  author: overrides.author ?? 'BEGA 운영팀',
  authorHandle: '@bega_notice',
  content: overrides.content ?? `서비스 공지사항 ${id}`,
  timeAgo: overrides.timeAgo ?? `${id}분 전`,
  teamColor: '#c30452',
  likeCount: id,
  commentCount: id,
  bookmarkCount: 0,
  repostCount: 0,
  views: id * 10,
  isHot: false,
  createdAt: '2026-08-27T00:00:00Z',
  updatedAt: '2026-08-27T00:00:00Z',
  liked: false,
  bookmarked: false,
  isOwner: false,
  repostedByMe: false,
  imageUrls: [],
});

export function VisualQaThrowingState({ message }: { message: string }): never {
  throw new Error(message);
}

export type VisualQaToastTone = 'default' | 'error' | 'info' | 'loading' | 'success' | 'warning';

export type VisualQaToastSeedProps = {
  count: number;
  description?: string;
  duration: number;
  title: string;
  tone: VisualQaToastTone;
};

export const pushVisualQaToast = (
  tone: VisualQaToastTone,
  title: string,
  options: ToastOptions,
) => {
  if (tone === 'default') return toast(title, options);
  return toast[tone](title, options);
};

export function VisualQaToastSeed({
  count,
  description,
  duration,
  title,
  tone,
}: VisualQaToastSeedProps) {
  useEffect(() => {
    toast.dismiss();
    const ids = Array.from({ length: count }, (_, index) => pushVisualQaToast(
      tone,
      count === 1 ? title : `${title} ${index + 1}`,
      {
        description: count === 1 || description == null
          ? description
          : `${description} ${index + 1}`,
        duration,
        id: `visual-qa-toast-${index}`,
      },
    ));

    return () => {
      ids.forEach((id) => toast.dismiss(id));
    };
  }, [count, description, duration, title, tone]);

  return null;
}

export const retroAvatarDataUrl = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"%3E%3Crect width="32" height="32" fill="%2300ffff"/%3E%3Ccircle cx="16" cy="13" r="6" fill="%231a1a2e"/%3E%3Cpath d="M6 30c1-8 6-11 10-11s9 3 10 11" fill="%231a1a2e"/%3E%3C/svg%3E';

export const brokenVisualQaImage = 'data:image/png;base64,bm90LXZhbGlk';
