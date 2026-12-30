import { createElement } from 'react';
import type { DmInboxRuntimeVisualQaStateOverride } from '../../components/dm/DmInboxRuntime';
import type { DmInboxRoom } from '../../types/dm';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValueFromMap,
} from './shared';

const DM_PAGE_COMPONENT_ID = 'src/pages/DirectMessagePage.tsx#DirectMessagePage';

const DIRECT_MESSAGE_RUNTIME_COMPONENT_ID = 'src/components/dm/DirectMessageRuntime.tsx#DirectMessageRuntime';

const DM_INBOX_PAGE_COMPONENT_ID = 'src/pages/DmInboxPage.tsx#DmInboxPage';

const DM_INBOX_RUNTIME_COMPONENT_ID = 'src/components/dm/DmInboxRuntime.tsx#DmInboxRuntime';

const DM_INBOX_RUNTIME_INTERACTION_EVENT = 'visual-qa:dm-inbox-runtime-interaction';

const createVisualQaDmInboxRooms = (data: string): DmInboxRoom[] => {
  const createRoom = (roomId: number, overrides: Partial<DmInboxRoom> = {}): DmInboxRoom => ({
    roomId,
    targetUser: {
      id: roomId + 9000,
      name: `비주얼 QA 상대 ${roomId}`,
      handle: `visual-qa-target-${roomId}`,
      favoriteTeam: 'LG',
      profileImageUrl: null,
    },
    lastMessage: {
      content: '로컬 inbox fixture 메시지입니다.',
      createdAt: '2026-09-20T10:00:00+09:00',
      senderId: roomId + 9000,
    },
    hasUnread: false,
    ...overrides,
  });

  if (data === 'empty') return [];
  if (data === 'single') return [createRoom(1)];
  if (data === 'long-korean') {
    return [createRoom(2, {
      targetUser: {
        id: 9002,
        name: '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 한국어 상대 이름',
        handle: 'visual-qa-long-korean-target',
        favoriteTeam: 'LG',
        profileImageUrl: null,
      },
      lastMessage: {
        content: '모바일 inbox 카드 안에서 긴 한국어 최근 메시지가 영역 밖으로 넘치지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.',
        createdAt: '2026-09-19T10:00:00+09:00',
        senderId: 9002,
      },
      hasUnread: true,
    })];
  }
  if (data === 'unbroken-token') {
    return [createRoom(3, {
      targetUser: {
        id: 9003,
        name: `USER_${'UNBROKEN'.repeat(18)}`,
        handle: `target_${'TOKEN'.repeat(18)}`,
        favoriteTeam: 'LG',
        profileImageUrl: null,
      },
      lastMessage: {
        content: `MESSAGE_${'UNBROKEN'.repeat(70)}`,
        createdAt: '2026-09-19T09:00:00+09:00',
        senderId: 9003,
      },
      hasUnread: true,
    })];
  }
  if (data === 'maximum-supported') {
    return Array.from({ length: 8 }, (_, index) => createRoom(index + 10, {
      hasUnread: index % 2 === 0,
      lastMessage: {
        content: index === 0
          ? `최대 지원 inbox 메시지 ${'내용 '.repeat(80)}`
          : `room-${index + 10} 최근 메시지`,
        createdAt: `2026-09-${String(20 - index).padStart(2, '0')}T10:00:00+09:00`,
        senderId: index + 9010,
      },
    }));
  }
  return [createRoom(4), createRoom(5, { hasUnread: true })];
};

const resolveDmInboxRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== DM_INBOX_RUNTIME_COMPONENT_ID) {
    throw new Error('dm.inbox-runtime only supports DmInboxRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
    throw new Error('dm.inbox-runtime only supports data, permissions, interactions, and system state axes');
  }
  if (Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('dm.inbox-runtime only supports the theme variant');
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
    'error-recoverable': 'error-recoverable',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const hasRooms = data !== 'empty' && permission === 'user';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`dm.inbox-runtime default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (system !== 'idle' || !hasRooms || target !== 'room')) {
    throw new Error(`dm.inbox-runtime click requires an idle user room state and room target, received ${permission}:${data}:${system}:${target ?? '<none>'}`);
  }

  const rooms = permission === 'user' ? createVisualQaDmInboxRooms(data) : [];
  const visualQaStateOverride: DmInboxRuntimeVisualQaStateOverride = {
    rooms,
    isLoading: system === 'loading',
    hasLoadError: system === 'error-recoverable',
    onRoomClick: (room) => emitVisualQaInteraction(DM_INBOX_RUNTIME_INTERACTION_EVENT, {
      roomId: room.roomId,
      value: 'room',
    }),
  };

  return {
    props: { visualQaStateOverride },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: DM_INBOX_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-dm-inbox-runtime-interaction',
    }),
    captureSelector: '[data-testid="dm-inbox-runtime"]',
    expectedPathname: '/messages',
    harnessAuthState: {
      user: permission === 'user'
        ? {
            id: 900020,
            email: 'visual-qa-dm-inbox@example.com',
            name: '비주얼 QA 사용자',
            handle: 'visual-qa-dm-inbox',
            favoriteTeam: 'LG',
            favoriteTeamColor: '#2b8a6e',
            role: 'ROLE_USER',
            profileImageUrl: null,
            provider: 'LOCAL',
            bio: 'Visual QA deterministic DM inbox fixture',
            cheerPoints: 100,
            hasPassword: true,
          }
        : null,
    },
    initialPathname: '/messages',
    surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    theme,
  };
};

export const dmStateAdapters: Record<string, ComponentStateAdapter> = {
  'dm.page': (context) => {
    if (context.componentId !== DM_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('dm.page only supports its declared phase variant');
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
        captureSelector: '[data-testid="dm-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'dm-page-runtime-probe',
          },
          'DirectMessageRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="dm-page-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'dm.inbox-page': (context) => {
    if (context.componentId !== DM_INBOX_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('dm.inbox-page only supports its declared phase variant');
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
        captureSelector: '[data-testid="dm-inbox-route-loading"]',
        initialPathname: '/messages',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'dm-inbox-page-runtime-probe',
          },
          'DmInboxRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="dm-inbox-page-runtime-probe"]',
      initialPathname: '/messages',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'dm.inbox-runtime': (context) => resolveDmInboxRuntimeAdapter(context),
  'dm.runtime': (context) => {
    if (context.componentId !== DIRECT_MESSAGE_RUNTIME_COMPONENT_ID) {
      throw new Error('dm.runtime only supports DirectMessageRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('dm.runtime only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('dm.runtime only supports the theme variant');
    }

    requireStateValueFromMap<'populated'>(context, 'data', {
      populated: 'populated',
    });
    requireStateValueFromMap<'user'>(context, 'permissions', {
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'default' | 'input' | 'submitting' | 'retry'>(
      context,
      'interactions',
      {
        default: 'default',
        input: 'input',
        submitting: 'submitting',
        retry: 'retry',
      },
    );
    const system = requireStateValueFromMap<'online' | 'request-failed'>(context, 'system', {
      online: 'online',
      'request-failed': 'request-failed',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });

    const expectedTargetByInteraction = {
      default: undefined,
      input: 'composer',
      submitting: 'send',
      retry: 'retry',
    } as const;
    const expectedTarget = expectedTargetByInteraction[interaction];
    if (expectedTarget === undefined && context.interactionTargetId !== undefined) {
      throw new Error('dm.runtime default state does not accept an interaction target');
    }
    if (expectedTarget !== undefined && context.interactionTargetId !== expectedTarget) {
      throw new Error(`dm.runtime expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'retry' && system !== 'request-failed') {
      throw new Error('dm.runtime retry requires the request-failed system state');
    }
    if (interaction !== 'retry' && system !== 'online') {
      throw new Error(`dm.runtime ${interaction} requires the online system state`);
    }

    return {
      props: {},
      captureSelector: '[data-vqa-harness-surface]',
      expectedHash: '',
      expectedPathname: '/messages/otheruser',
      expectedSearch: '',
      harnessAuthState: {
        user: {
          id: 900002,
          email: 'visual-qa-dm@example.com',
          name: '비주얼 QA 사용자',
          handle: 'visual-qa-dm',
          favoriteTeam: '한화',
          favoriteTeamColor: '#f15a24',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic direct-message fixture',
          cheerPoints: 120,
          hasPassword: true,
        },
      },
      initialPathname: '/messages/otheruser',
      semanticHost: 'protected-route',
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
};
