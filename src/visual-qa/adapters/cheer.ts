import { createElement } from 'react';
import type {
  CheerPost,
  Comment as CheerComment,
  EmbeddedPost,
  LinkedContent,
} from '../../api/cheerApi';
import type { CheerBattleRecapResponse } from '../../api/cheerBattleRecap';
import type { CheerCommunityPulseVisualQaStateOverride } from '../../components/cheer/CheerCommunityPulse';
import type { CheerComposerRuntimeVisualQaStateOverride } from '../../components/cheer/CheerComposerRuntime';
import type { CheerHotVisualQaStateOverride } from '../../components/cheer/CheerHot';
import type { CheerSidebarPanelsVisualQaStateOverride } from '../../components/cheer/CheerSidebarPanels';
import type { CheerFeedRuntimeContentVisualQaStateOverride } from '../../components/cheer/CheerFeedRuntimeContent';
import type { CheerLivePanelVisualQaStateOverride } from '../../components/cheer/CheerLivePanel';
import type { CheerCardInteractionsRuntimeVisualQaStateOverride } from '../../components/cheer/CheerCardInteractionsRuntime';
import type { CheerBookmarksVisualQaStateOverride } from '../../components/cheer/CheerBookmarks';
import type { CheerBookmarksPageProps } from '../../pages/CheerBookmarksPage';
import type { CheerDetailArticleRuntimeProps } from '../../components/cheer/CheerDetailArticleRuntime';
import type {
  CheerDetailContentProps,
  CheerDetailContentVisualQaStateOverride,
} from '../../components/cheer/CheerDetailContent';
import type { CheerDetailVisualQaStateOverride } from '../../components/cheer/CheerDetail';
import type { CheerEditVisualQaStateOverride } from '../../components/cheer/CheerEdit';
import type { CheerRuntimeVisualQaStateOverride } from '../../components/cheer/CheerRuntime';
import type {
  CheerDetailCommentsPanelProps,
  CheerDetailCommentsPanelVisualQaStateOverride,
} from '../../components/cheer/CheerDetailCommentsPanel';
import type {
  CheerWriteModalProps,
  CheerWriteModalVisualQaStateOverride,
  CheerWritePayload,
} from '../../components/cheer/CheerWriteModal';
import type { CommentModalProps, CommentModalVisualQaStateOverride } from '../../components/cheer/CommentModal';
import type { QuoteRepostEditorVisualQaStateOverride } from '../../components/cheer/QuoteRepostEditor';
import type { ReportModalVisualQaStateOverride } from '../../components/common/ReportModal';
import type { LeaderboardEntry } from '../../api/leaderboard';
import { FRANCHISE_TEAM_IDS } from '../../constants/teams';
import { TEAM_DATA_BASE } from '../../constants/teamIdentity';
import type { Game } from '../../types/home';
import type { GameLiveSnapshot } from '../../types/prediction';
import { MANUAL_BASEBALL_DATA_REQUIRED_CODE } from '../../utils/manualBaseballDataContract';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  createHomeGameFixture,
} from './shared';

const franchiseTeamColors = Object.fromEntries(FRANCHISE_TEAM_IDS.map((teamId) => {
  const color = TEAM_DATA_BASE[teamId]?.color;
  if (!color) throw new Error(`Visual QA franchise color is missing: ${teamId}`);
  return [teamId, color];
}));
const CHEER_WRAPPER_COMPONENT_ID = 'src/components/cheer/Cheer.tsx#Cheer';
const CHEER_RUNTIME_COMPONENT_ID = 'src/components/cheer/CheerRuntime.tsx#CheerRuntime';
const CHEER_DETAIL_COMPONENT_ID = 'src/components/cheer/CheerDetail.tsx#CheerDetail';
const CHEER_DETAIL_PAGE_COMPONENT_ID = 'src/pages/CheerDetailPage.tsx#CheerDetailPage';
const CHEER_EDIT_COMPONENT_ID = 'src/components/cheer/CheerEdit.tsx#CheerEdit';
const CHEER_EDIT_PAGE_COMPONENT_ID = 'src/pages/CheerEditPage.tsx#CheerEditPage';
const CHEER_COMPOSER_INTERACTION_EVENT = 'visual-qa:cheer-composer-interaction';
const CHEER_WRITE_MODAL_INTERACTION_EVENT = 'visual-qa:cheer-write-modal-interaction';
const CHEER_COMMENT_MODAL_INTERACTION_EVENT = 'visual-qa:cheer-comment-modal-interaction';
const CHEER_LIVE_PANEL_INTERACTION_EVENT = 'visual-qa:cheer-live-panel-interaction';
const CHEER_COMMUNITY_PULSE_INTERACTION_EVENT = 'visual-qa:cheer-community-pulse-interaction';
const CHEER_BATTLE_RECAP_INTERACTION_EVENT = 'visual-qa:cheer-battle-recap-interaction';
const CHEER_HOT_INTERACTION_EVENT = 'visual-qa:cheer-hot-interaction';
const CHEER_SIDEBAR_PANELS_INTERACTION_EVENT = 'visual-qa:cheer-sidebar-panels-interaction';
const CHEER_FEED_RUNTIME_INTERACTION_EVENT = 'visual-qa:cheer-feed-runtime-interaction';
const CHEER_RUNTIME_INTERACTION_EVENT = 'visual-qa:cheer-runtime-interaction';
const CHEER_BOOKMARKS_INTERACTION_EVENT = 'visual-qa:cheer-bookmarks-interaction';
const CHEER_CARD_INTERACTIONS_INTERACTION_EVENT = 'visual-qa:cheer-card-interactions-interaction';
const CHEER_DETAIL_ARTICLE_INTERACTION_EVENT = 'visual-qa:cheer-detail-article-interaction';
const CHEER_DETAIL_COMMENTS_INTERACTION_EVENT = 'visual-qa:cheer-detail-comments-interaction';
const CHEER_DETAIL_CONTENT_INTERACTION_EVENT = 'visual-qa:cheer-detail-content-interaction';

const rollingNumberValues = {
  negative: -1,
  zero: 0,
  single: 7,
  'boundary-minimum': 99,
  'boundary-maximum': 100,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const EMBEDDED_POST_INTERACTION_EVENT = 'visual-qa:embedded-post-interaction';

const QUOTE_REPOST_EDITOR_INTERACTION_EVENT = 'visual-qa:quote-repost-editor-interaction';

export const cheerStateAdapters: Record<string, ComponentStateAdapter> = {
  'cheer.composer-login-prompt': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerComposerLoginPrompt.tsx#CheerComposerLoginPrompt') {
      throw new Error('cheer.composer-login-prompt only supports CheerComposerLoginPrompt');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.composer-login-prompt only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['team', 'theme'].includes(key))) {
      throw new Error('cheer.composer-login-prompt only supports team and theme variants');
    }
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.composer-login-prompt default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'login') {
      throw new Error(`cheer.composer-login-prompt expected login target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const team = resolveDeclaredVariant(context, 'team', {
      green: { teamColor: '#2b8a6e', teamContrastText: '#ffffff' },
      navy: { teamColor: '#17365d', teamContrastText: '#ffffff' },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        ...team,
        onRequireLogin: () => {},
      },
      captureSelector: '[data-testid="cheer-composer-login-required"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'cheer.safety-check-banner': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerSafetyCheckBanner.tsx#CheerSafetyCheckBanner') {
      throw new Error('cheer.safety-check-banner only supports CheerSafetyCheckBanner');
    }
    requireStateValue(context, 'permissions', 'user');
    requireStateValue(context, 'interactions', 'default');
    const props = requireStateValueFromMap(context, 'data', {
      empty: { content: '' },
      populated: {
        content: 'MOCK 9회말 결과를 알려 드려요',
        initialResult: {
          category: 'SPOILER',
          reason: 'MOCK 경기 결과 스포일러 표현이 감지되었습니다.',
          action: 'ALLOW' as const,
          decisionSource: 'RULE' as const,
          riskLevel: 'MEDIUM' as const,
        },
      },
      'long-korean': {
        content: 'MOCK 부적절 표현 점검 문장',
        initialResult: {
          category: 'INAPPROPRIATE',
          reason: 'MOCK 공격적인 표현이 감지되었습니다. '.repeat(8),
          action: 'BLOCK' as const,
          decisionSource: 'MODEL' as const,
          riskLevel: 'HIGH' as const,
        },
      },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props,
      captureSelector: '[data-testid="cheer-safety-check-banner"]',
      surfaceClassName: 'block min-h-0 w-80 max-w-none overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'cheer.composer-runtime': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerComposerRuntime.tsx#CheerComposerRuntime') {
      throw new Error('cheer.composer-runtime only supports CheerComposerRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.composer-runtime only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['feed', 'theme'].includes(key))) {
      throw new Error('cheer.composer-runtime only supports feed and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'no-team': 'no-team',
      'request-pending': 'request-pending',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const feed = resolveDeclaredVariant<'all' | 'popular' | 'following'>(context, 'feed', {
      all: 'all',
      popular: 'popular',
      following: 'following',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isAnonymous = permission === 'anonymous';
    const isSubmitting = data === 'request-pending';
    const hasContent = data === 'populated' || data === 'long-korean' || isSubmitting;
    const canEdit = !isAnonymous;
    if (interaction === 'input' && !canEdit) {
      throw new Error('cheer.composer-runtime input state requires an authenticated user');
    }
    const allowedTargets = new Set<string>();
    if (isAnonymous) {
      allowedTargets.add('login');
    } else {
      allowedTargets.add('attach');
      allowedTargets.add('composer-input');
      if (hasContent && !isSubmitting) allowedTargets.add('submit');
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.composer-runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !allowedTargets.has(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.composer-runtime expected one of ${Array.from(allowedTargets).join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && context.interactionTargetId !== 'composer-input') {
      throw new Error('cheer.composer-runtime focus-visible state requires composer-input');
    }

    const initialContent = data === 'long-korean'
      ? '모바일 응원 작성 화면에서 긴 한국어 입력이 카드와 버튼을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 Visual QA fixture입니다.'
      : hasContent
        ? '오늘 경기 흐름을 응원하는 메시지를 남깁니다.'
        : '';
    const eventValue = context.interactionTargetId ?? 'interaction';
    return {
      props: {
        openComposerOnMount: false,
        linkedRouteRequested: false,
        linkedTarget: null,
        isAuthLoading: false,
        isLoggedIn: !isAnonymous,
        hasFavoriteTeam: permission === 'user' && data !== 'no-team',
        authUserEmail: 'visual-qa-cheer@example.com',
        authUserHandle: '@visual-qa-cheer',
        authUserName: '응원 QA 사용자',
        authUserFavoriteTeam: permission === 'user' && data !== 'no-team' ? 'LG' : null,
        authUserProfileImageUrl: null,
        activeFeedTab: feed,
        activePostType: 'NORMAL',
        activeSort: 'latest',
        teamColor: '#2b8a6e',
        teamAccent: '#d7f2e5',
        teamContrastText: '#ffffff',
        teamLabel: 'LG 트윈스',
        teamLogoId: 'LG',
        userDisplayName: '응원 QA 사용자',
        onRequireLogin: () => emitVisualQaInteraction(CHEER_COMPOSER_INTERACTION_EVENT, { value: eventValue }),
        visualQaStateOverride: {
          initialContent,
          isSubmitting,
          onSubmit: () => emitVisualQaInteraction(CHEER_COMPOSER_INTERACTION_EVENT, { value: eventValue }),
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_COMPOSER_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-composer-interaction',
      }),
      captureSelector: '[data-testid="cheer-composer-runtime"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-cheer@example.com',
          handle: '@visual-qa-cheer',
          id: 900021,
          name: '응원 QA 사용자',
          favoriteTeam: permission === 'user' && data !== 'no-team' ? 'LG' : undefined,
          favoriteTeamColor: '#2b8a6e',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.write-modal': (context) => {
    const supportedComponentIds = new Set([
      'src/components/cheer/CheerWriteModal.tsx#CheerWriteModal',
      'src/components/cheer/CheerWriteModal.tsx#CheerWriteModalContent',
    ]);
    if (!supportedComponentIds.has(context.componentId)) {
      throw new Error('cheer.write-modal only supports CheerWriteModal and CheerWriteModalContent');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.write-modal only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'theme'].includes(key))) {
      throw new Error('cheer.write-modal only supports mode and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    const system = requireStateValueFromMap(context, 'system', {
      retrying: 'retrying',
      ready: 'ready',
    });
    const mode = resolveDeclaredVariant<'external' | 'internal' | 'linked-checkin' | 'linked-recruitment'>(context, 'mode', {
      external: 'external',
      internal: 'internal',
      'linked-checkin': 'linked-checkin',
      'linked-recruitment': 'linked-recruitment',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isLinked = mode === 'linked-checkin' || mode === 'linked-recruitment';
    const isPending = system === 'retrying';
    const initialContent = data === 'long-korean'
      ? '모바일 응원글 작성 화면에서 긴 한국어 본문이 입력 영역과 버튼을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'maximum-supported'
        ? '최대 지원 길이의 응원글 본문이 모바일 작성 영역 안에서 안전하게 표시되는지 확인합니다. '.repeat(16)
        : data === 'populated'
          ? '오늘도 우리 팀을 응원합니다.'
          : '';
    const shareMode = isLinked
      ? 'INTERNAL_REPOST'
      : mode === 'external'
        ? 'EXTERNAL_LINK'
        : 'INTERNAL_REPOST';
    if (interaction === 'input' && (data !== 'empty' || isPending)) {
      throw new Error('cheer.write-modal input state requires an empty ready draft');
    }
    const targetIds = new Set<string>();
    if (!isPending) {
      targetIds.add('emoji');
      if (!isLinked) targetIds.add('share-mode');
      if (data !== 'empty') targetIds.add('submit');
      targetIds.add('content');
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.write-modal default state does not accept interaction targets');
    }
    if (interaction === 'input' && context.interactionTargetId !== 'content') {
      throw new Error(`cheer.write-modal expected content input target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && context.interactionTargetId !== 'content' && context.interactionTargetId !== 'emoji') {
      throw new Error(`cheer.write-modal expected content or emoji focus target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if ((interaction === 'click' || interaction === 'focus-visible') && !targetIds.has(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.write-modal expected one of ${Array.from(targetIds).join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const linkedContent: LinkedContent | undefined = mode === 'linked-checkin'
      ? {
          kind: 'CHECKIN',
          available: true,
          checkin: {
            verified: true,
            homeTeam: 'LG 트윈스',
            awayTeam: 'KT 위즈',
            gameDate: '2026-09-19',
            stadium: '잠실야구장',
            cheeringTeam: 'LG 트윈스',
          },
          recruitment: null,
          unavailableReason: null,
        }
      : mode === 'linked-recruitment'
        ? {
            kind: 'RECRUITMENT',
            available: true,
            checkin: null,
            recruitment: {
              homeTeam: 'LG 트윈스',
              awayTeam: 'KT 위즈',
              gameDate: '2026-09-19',
              gameTime: '18:30',
              stadium: '잠실야구장',
              section: '1루 응원석',
              currentParticipants: 2,
              maxParticipants: 4,
              status: 'PENDING',
              recruiting: true,
              price: 15000,
              ticketPrice: 12000,
              reservationDepositAmount: 5000,
              description: '로컬 Visual QA 동행 모집 카드입니다.',
              partyId: 43,
            },
            unavailableReason: null,
          }
        : undefined;
    const event = (value: string) => emitVisualQaInteraction(CHEER_WRITE_MODAL_INTERACTION_EVENT, { value });
    const props = {
      isOpen: true,
      onClose: () => event('close'),
      onSubmit: async (payload: CheerWritePayload) => {
        event(`submit:${payload.shareMode}`);
        if (isPending) await new Promise<void>(() => {});
      },
      teamColor: '#2b8a6e',
      teamAccent: '#2b8a6e',
      teamContrastText: '#ffffff',
      teamLabel: 'LG 트윈스',
      teamId: 'LG',
      linkedContent,
      linkedPostType: mode === 'linked-checkin' ? 'CHECKIN' : mode === 'linked-recruitment' ? 'RECRUITMENT' : undefined,
      visualQaStateOverride: {
        content: initialContent,
        isSubmitting: isPending,
        shareMode,
        sourceUrl: mode === 'external' ? 'https://example.invalid/visual-qa-source' : '',
        sourceTitle: 'Visual QA 로컬 출처',
        sourceAuthor: 'BEGA QA',
        sourceLicense: 'CC BY 4.0',
        sourceLicenseUrl: 'https://example.invalid/visual-qa-license',
        sourceChangedNote: '내용 변경 없음',
        sourceSnapshotType: 'fixture',
        showEmojiPicker: false,
      } satisfies CheerWriteModalVisualQaStateOverride,
    } satisfies CheerWriteModalProps;
    return {
      props,
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_WRITE_MODAL_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-write-modal-interaction',
      }),
      captureSelector: '[data-testid="cheer-write-modal-content"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-write@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#2b8a6e',
          role: 'ROLE_USER',
        },
      },
      initialPathname: '/cheer/write',
      surfaceClassName: 'block min-h-0 w-full max-w-[840px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.comment-modal': (context) => {
    if (context.componentId !== 'src/components/cheer/CommentModal.tsx#CommentModal') {
      throw new Error('cheer.comment-modal only supports CommentModal');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.comment-modal only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.comment-modal only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    const system = requireStateValueFromMap(context, 'system', {
      online: 'online',
      retrying: 'retrying',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isSubmitting = system === 'retrying';
    const initialContent = data === 'long-korean'
      ? '모바일 댓글 작성 화면에서 긴 한국어 본문이 입력 영역과 하단 버튼을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'maximum-supported'
        ? '최대 지원 길이의 댓글 본문이 모바일 작성 영역 안에서 안전하게 표시되는지 확인합니다. '.repeat(12)
        : data === 'populated'
          ? '오늘도 좋은 경기였습니다. 함께 응원할 수 있어 즐거워요.'
          : '';
    const targetIds = new Set<string>();
    if (!isSubmitting) {
      targetIds.add('emoji');
      if (permission === 'user' && data !== 'empty') targetIds.add('submit');
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.comment-modal default state does not accept interaction targets');
    }
    if (interaction === 'input' && (data !== 'empty' || isSubmitting)) {
      throw new Error('cheer.comment-modal input state requires an empty ready content target');
    }
    if (interaction === 'input' && context.interactionTargetId !== undefined && context.interactionTargetId !== 'content') {
      throw new Error(`cheer.comment-modal input state expected content target, received ${context.interactionTargetId}`);
    }
    if (interaction === 'focus-visible' && !['content', 'emoji'].includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.comment-modal expected content or emoji focus target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if ((interaction === 'click' || interaction === 'focus-visible') && !targetIds.has(context.interactionTargetId ?? '')
      && context.interactionTargetId !== 'content') {
      throw new Error(`cheer.comment-modal expected one of ${Array.from(targetIds).join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const post: CheerPost = {
      id: 904,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: '응원석 사용자',
      authorId: 902,
      authorHandle: '@visual-qa-fan',
      authorTeamId: 'lg',
      content: '모바일 댓글 모달의 원문과 입력 영역을 검증하는 로컬 fixture입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 12,
      commentCount: 3,
      bookmarkCount: 2,
      repostCount: 1,
      views: 42,
      isHot: false,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const eventValue = context.interactionTargetId ?? 'interaction';
    const props = {
      isOpen: true,
      onClose: () => emitVisualQaInteraction(CHEER_COMMENT_MODAL_INTERACTION_EVENT, { value: 'close' }),
      post,
      targetPostId: post.id,
      visualQaStateOverride: {
        content: initialContent,
        isSubmitting,
        showEmojiPicker: false,
        onSubmit: () => emitVisualQaInteraction(CHEER_COMMENT_MODAL_INTERACTION_EVENT, { value: eventValue }),
      } satisfies CommentModalVisualQaStateOverride,
    } satisfies CommentModalProps;
    return {
      props,
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_COMMENT_MODAL_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-comment-modal-interaction',
      }),
      captureSelector: '[data-testid="comment-modal"]',
      harnessAuthState: permission === 'user'
        ? {
            user: {
              email: 'visual-qa-comment@example.com',
              handle: '@visual-qa-comment',
              id: 900020,
              name: '비주얼 QA 사용자',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#2b8a6e',
              role: 'ROLE_USER',
            },
          }
        : { user: null },
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.linked-content-card': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerLinkedContentCard.tsx#CheerLinkedContentCard') {
      throw new Error('cheer.linked-content-card only supports CheerLinkedContentCard');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('cheer.linked-content-card only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['content', 'layout', 'theme'].includes(key))) {
      throw new Error('cheer.linked-content-card only supports content, layout, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const content = resolveDeclaredVariant<'checkin' | 'recruitment'>(context, 'content', {
      checkin: 'checkin',
      recruitment: 'recruitment',
    });
    const layout = resolveDeclaredVariant<'compact' | 'detail'>(context, 'layout', {
      compact: 'compact',
      detail: 'detail',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.linked-content-card default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'party-link') {
      throw new Error(`cheer.linked-content-card expected party-link target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && (content !== 'recruitment' || !['single', 'long-korean', 'unbroken-token'].includes(data))) {
      throw new Error(`cheer.linked-content-card click is only available for a populated recruitment card, data=${data}, content=${content}`);
    }

    const longDescription = '모바일 화면에서도 연결된 동행 모집 설명이 카드 경계를 넘지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.';
    const unbrokenDescription = `LINKED-CONTENT-${'UNBROKEN'.repeat(24)}`;
    const linkedContent: LinkedContent = data === 'empty' || data === 'manual-required'
      ? {
          kind: content === 'checkin' ? 'CHECKIN' : 'RECRUITMENT',
          available: false,
          checkin: null,
          recruitment: null,
          unavailableReason: data === 'manual-required'
            ? MANUAL_BASEBALL_DATA_REQUIRED_CODE
            : 'NOT_FOUND',
        } as LinkedContent
      : content === 'checkin'
        ? {
            kind: 'CHECKIN',
            available: true,
            checkin: {
              verified: true,
              homeTeam: 'LG 트윈스',
              awayTeam: 'KT 위즈',
              gameDate: '2026-09-19',
              stadium: '잠실야구장',
              cheeringTeam: 'LG 트윈스',
            },
            recruitment: null,
            unavailableReason: null,
          } as LinkedContent
        : {
            kind: 'RECRUITMENT',
            available: true,
            checkin: null,
            recruitment: {
              homeTeam: 'LG 트윈스',
              awayTeam: 'KT 위즈',
              gameDate: '2026-09-19',
              gameTime: '18:30',
              stadium: '잠실야구장',
              section: '1루 응원석',
              currentParticipants: 2,
              maxParticipants: 4,
              status: 'PENDING',
              recruiting: true,
              price: 15000,
              ticketPrice: 12000,
              reservationDepositAmount: 5000,
              description: data === 'long-korean'
                ? longDescription
                : data === 'unbroken-token' ? unbrokenDescription : '함께 경기를 관람할 동행을 모집합니다.',
              partyId: 42,
            },
            unavailableReason: null,
          } as LinkedContent;

    return {
      props: {
        linkedContent,
        variant: layout,
      },
      captureSelector: '[data-vqa-harness-surface] > section',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'cheer.live-event-summary': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerLiveEventSummary.tsx#CheerLiveEventSummary') {
      throw new Error('cheer.live-event-summary only supports CheerLiveEventSummary');
    }
    if (Object.keys(context.states).some((key) => !['data', 'system'].includes(key))) {
      throw new Error('cheer.live-event-summary only supports data and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['density', 'theme'].includes(key))) {
      throw new Error('cheer.live-event-summary only supports density and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const maxEvents = resolveDeclaredVariant(context, 'density', {
      compact: 3,
      default: 5,
      expanded: 8,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const descriptions = data === 'long-korean'
      ? [
          '모바일 화면에서도 긴 한국어 실시간 이벤트 설명이 카드 경계를 넘지 않고 자연스럽게 줄바꿈됩니다.',
          '로컬 Visual QA fixture는 외부 경기 데이터나 네트워크 응답을 사용하지 않습니다.',
          '운영자 제공 내부 이벤트가 연결되면 동일한 표시 영역에 렌더링됩니다.',
        ]
      : data === 'unbroken-token'
        ? [`LIVE-EVENT-${'UNBROKEN'.repeat(18)}`]
        : ['로컬 Visual QA 경기 이벤트 표시 상태입니다.'];
    const snapshot: GameLiveSnapshot | null = system === 'idle' && data !== 'empty'
      ? {
          gameId: 'visual-qa-internal-fixture',
          gameStatus: 'LIVE',
          currentInning: 7,
          currentInningHalf: 'BOTTOM',
          events: descriptions.map((description, index) => ({
            eventSeq: index + 1,
            inning: 7 - Math.min(index, 2),
            inningHalf: index % 2 === 0 ? 'BOTTOM' : 'TOP',
            description,
            eventType: 'VISUAL_QA_FIXTURE',
          })),
        }
      : system === 'idle'
        ? {
            gameId: 'visual-qa-internal-empty-fixture',
            gameStatus: 'LIVE',
            events: [],
          }
        : null;
    const isManualDataRequired = system === 'manual-required';
    return {
      props: {
        snapshot,
        isLoading: system === 'loading',
        errorMessage: system === 'error-503'
          ? '실시간 경기 흐름을 불러오지 못했습니다.'
          : isManualDataRequired
            ? '내부 경기 이벤트 데이터가 필요합니다.'
            : null,
        errorCode: system === 'error-503'
          ? 'HTTP_503'
          : isManualDataRequired ? MANUAL_BASEBALL_DATA_REQUIRED_CODE : null,
        maxEvents,
      },
      captureSelector: '[data-testid="cheer-live-event-summary"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.live-panel': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerLivePanel.tsx#CheerLivePanel') {
      throw new Error('cheer.live-panel only supports CheerLivePanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.live-panel only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['team', 'theme'].includes(key))) {
      throw new Error('cheer.live-panel only supports team and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      loading: 'loading',
      populated: 'populated',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const team = resolveDeclaredVariant<'green' | 'navy'>(context, 'team', {
      green: 'green',
      navy: 'navy',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isError = data === 'error-503';
    const isPopulated = data === 'populated' || data === 'long-korean';
    const targetId = isError ? 'retry' : isPopulated ? 'detail' : data === 'empty' ? 'schedule' : undefined;
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.live-panel default state does not accept interaction targets');
    }
    if (interaction !== 'default' && targetId !== context.interactionTargetId) {
      throw new Error(`cheer.live-panel expected target ${targetId ?? '<none>'}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && targetId === undefined) {
      throw new Error('cheer.live-panel focus-visible state requires an actionable data state');
    }

    const game: Game = {
      gameId: 'visual-qa-live-panel-game',
      time: '18:30',
      stadium: '잠실야구장',
      gameStatus: 'PLAYING',
      gameStatusKr: '경기 중',
      gameInfo: 'Visual QA local fixture',
      leagueType: 'REGULAR',
      homeTeam: 'LG',
      homeTeamFull: data === 'long-korean' ? '모바일 화면에서 자연스럽게 줄바꿈되는 LG 트윈스 홈팀' : 'LG 트윈스',
      awayTeam: 'KT',
      awayTeamFull: data === 'long-korean' ? '긴 한국어 팀명이 경계를 넘지 않는 KT 위즈 원정팀' : 'KT 위즈',
      gameDate: '2026-09-19',
      homeScore: 5,
      awayScore: 3,
    };
    const snapshot: GameLiveSnapshot = {
      gameId: game.gameId,
      gameStatus: 'LIVE',
      homeScore: 5,
      awayScore: 3,
      currentInning: 7,
      currentInningHalf: 'BOTTOM',
      lastEventSeq: 2,
      events: [
        {
          eventSeq: 1,
          inning: 7,
          inningHalf: 'TOP',
          description: data === 'long-korean'
            ? '모바일 실시간 경기 패널에서 긴 한국어 이벤트 설명이 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
            : 'Visual QA 로컬 경기 이벤트입니다.',
          eventType: 'VISUAL_QA_FIXTURE',
        },
        {
          eventSeq: 2,
          inning: 7,
          inningHalf: 'BOTTOM',
          description: '현재 이닝이 진행 중입니다.',
          eventType: 'VISUAL_QA_FIXTURE',
        },
      ],
    };
    const eventValue = context.interactionTargetId ?? 'interaction';
    return {
      props: {
        favoriteTeamId: team === 'green' ? 'LG' : 'SSG',
        favoriteTeamLabel: team === 'green' ? 'LG' : 'SSG',
        favoriteTeamFull: team === 'green' ? 'LG 트윈스' : 'SSG 랜더스',
        teamAccent: team === 'green' ? '#2b8a6e' : '#17365d',
        onGoPrediction: () => emitVisualQaInteraction(CHEER_LIVE_PANEL_INTERACTION_EVENT, { value: eventValue }),
        visualQaStateOverride: {
          games: isPopulated ? [game] : [],
          gamesState: data === 'loading' ? 'loading' : isError ? 'error' : 'ready',
          liveSnapshot: isPopulated ? snapshot : null,
          isLiveSnapshotLoading: false,
          onRetry: () => emitVisualQaInteraction(CHEER_LIVE_PANEL_INTERACTION_EVENT, { value: eventValue }),
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_LIVE_PANEL_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-live-panel-interaction',
      }),
      captureSelector: '[data-testid="cheer-live-panel"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-cheer-live@example.com',
          handle: '@visual-qa-cheer-live',
          id: 900022,
          name: '실시간 QA 사용자',
          favoriteTeam: team === 'green' ? 'LG' : 'SSG',
          favoriteTeamColor: team === 'green' ? '#2b8a6e' : '#17365d',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.mobile-bottom-nav': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerMobileBottomNav.tsx#CheerMobileBottomNav') {
      throw new Error('cheer.mobile-bottom-nav only supports CheerMobileBottomNav');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('cheer.mobile-bottom-nav only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['active', 'team', 'theme'].includes(key))) {
      throw new Error('cheer.mobile-bottom-nav only supports active, team, and theme variants');
    }

    requireStateValue(context, 'data', 'single');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const activeItem = resolveDeclaredVariant<'bookmarks' | 'team'>(context, 'active', {
      bookmarks: 'bookmarks',
      team: 'team',
    });
    const team = resolveDeclaredVariant(context, 'team', {
      green: '#2b8a6e',
      navy: '#17365d',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const validTargets = ['home', 'write', 'menu', activeItem === 'team' ? 'bookmarks' : 'team'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.mobile-bottom-nav default state does not accept interaction targets');
    }
    if (interaction === 'click' && !validTargets.includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.mobile-bottom-nav expected one of ${validTargets.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        activeItem,
        onWriteClick: () => {},
        teamAccent: team,
      },
      captureSelector: '[data-testid="cheer-mobile-bottom-nav"]',
      initialPathname: activeItem === 'team' ? '/cheer' : '/cheer/bookmarks',
      surfaceClassName: 'relative block min-h-[844px] w-full max-w-[390px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.battle-recap': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerBattleRecapCard.tsx#CheerBattleRecapCard') {
      throw new Error('cheer.battle-recap only supports CheerBattleRecapCard');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.battle-recap only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.battle-recap only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      mixed: 'mixed',
      populated: 'populated',
      zero: 'zero',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('cheer.battle-recap default state does not accept interaction targets');
    }
    if (interaction !== 'default' && targetId !== 'write' && targetId !== 'share') {
      throw new Error(`cheer.battle-recap expected write or share, received ${targetId ?? '<missing>'}`);
    }

    const homeVotes = data === 'zero' ? 0 : data === 'mixed' ? 40 : 100;
    const awayVotes = data === 'zero' ? 0 : data === 'mixed' ? 40 : 60;
    const totalVotes = homeVotes + awayVotes;
    const initialRecap: CheerBattleRecapResponse = {
      date: '2026-07-11',
      totalVotesAcrossGames: totalVotes,
      games: [{
        gameId: 'visual-qa-battle',
        stadium: '잠실',
        homeTeam: 'LG',
        awayTeam: 'DB',
        homeScore: data === 'zero' ? null : 5,
        awayScore: data === 'zero' ? null : 3,
        gameStatus: data === 'zero' ? 'SCHEDULED' : 'COMPLETED',
        homeVotes,
        awayVotes,
        totalVotes,
        homeVoteRate: data === 'populated' ? 62.5 : 50,
        awayVoteRate: data === 'populated' ? 37.5 : 50,
        battleWinnerTeam: data === 'populated' ? 'LG' : 'DRAW',
        shareText: '로컬 Visual QA 리캡 문구',
      }],
    };
    return {
      props: {
        initialRecap,
        onOpenComposer: () => emitVisualQaInteraction(CHEER_BATTLE_RECAP_INTERACTION_EVENT, { value: 'write' }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_BATTLE_RECAP_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-battle-recap-interaction',
      }),
      captureSelector: '[data-testid="cheer-battle-recap-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-2xl overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.community-pulse': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerCommunityPulse.tsx#CheerCommunityPulse') {
      throw new Error('cheer.community-pulse only supports CheerCommunityPulse');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.community-pulse only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.community-pulse only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      loading: 'loading',
      populated: 'populated',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPopulated = data === 'populated' || data === 'long-korean';
    const eventValue = context.interactionTargetId ?? 'interaction';
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.community-pulse default state does not accept interaction targets');
    }
    if (interaction !== 'default' && (!isPopulated || context.interactionTargetId !== 'tag')) {
      throw new Error(`cheer.community-pulse expected populated tag target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const longPostCopy = '모바일 화면에서 긴 한국어 응원 태그가 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 Visual QA fixture입니다.';
    const hotPosts: CheerCommunityPulseVisualQaStateOverride['hotPosts'] = data === 'empty'
      ? []
      : [{ content: data === 'long-korean' ? `#LG트윈스 #${longPostCopy}` : '#LG트윈스 #오늘도응원' }, { content: '#오늘도응원 #잠실' }];
    const weeklyLeaders = isPopulated
      ? [
          {
            rank: 1,
            handle: '@visual-qa-leader',
            userName: data === 'long-korean' ? '긴 한국어 리더보드 이름 확인 사용자' : '비주얼 QA 리더',
            level: 12,
            rankTitle: '주간 응원왕',
            score: 12345,
            streak: 5,
          },
          {
            rank: 2,
            handle: null,
            userName: '로컬 응원 사용자',
            level: 8,
            rankTitle: '응원 루키',
            score: 9876,
            streak: 2,
          },
        ]
      : [];
    const override: CheerCommunityPulseVisualQaStateOverride = {
      hotPosts,
      hotPostsState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      weeklyLeaders,
      weeklyLeaderboardState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onNavigate: (path) => emitVisualQaInteraction(CHEER_COMMUNITY_PULSE_INTERACTION_EVENT, { value: eventValue, path }),
    };
    return {
      props: { visualQaStateOverride: override },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_COMMUNITY_PULSE_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-community-pulse-interaction',
      }),
      captureSelector: '[data-testid="cheer-community-pulse"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.sidebar-panels': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerSidebarPanels.tsx#CheerSidebarPanels') {
      throw new Error('cheer.sidebar-panels only supports CheerSidebarPanels');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.sidebar-panels only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['team', 'theme'].includes(key))) {
      throw new Error('cheer.sidebar-panels only supports team and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      loading: 'loading',
      populated: 'populated',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const team = resolveDeclaredVariant<'all' | 'error' | 'loading' | 'selected'>(context, 'team', {
      all: 'all',
      error: 'error',
      loading: 'loading',
      selected: 'selected',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPopulated = data === 'populated' || data === 'long-korean';
    const targetId = team === 'error'
      ? 'team-retry'
      : data === 'error-503'
        ? 'games-retry'
        : isPopulated
          ? 'detail'
          : undefined;
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.sidebar-panels default state does not accept interaction targets');
    }
    if (interaction !== 'default' && targetId !== context.interactionTargetId) {
      throw new Error(`cheer.sidebar-panels expected target ${targetId ?? '<none>'}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && targetId === undefined) {
      throw new Error('cheer.sidebar-panels focus-visible state requires an actionable data state');
    }

    const isSelectedTeam = team !== 'all';
    const game = createHomeGameFixture(data === 'long-korean' ? 'long-korean' : 'populated');
    const longPostCopy = '모바일 화면에서 긴 한국어 인기 응원 글이 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.';
    const post: CheerPost = {
      id: 907,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorId: 80,
      authorHandle: '@visual-qa-sidebar',
      authorTeamId: 'lg',
      content: data === 'long-korean' ? longPostCopy : '#LG트윈스 오늘도 함께 응원하는 로컬 인기 글입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 24,
      commentCount: 12,
      bookmarkCount: 8,
      repostCount: 4,
      views: 128,
      isHot: true,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const weeklyLeaders: LeaderboardEntry[] = isPopulated
      ? [{
          rank: 1,
          handle: '@visual-qa-sidebar-leader',
          userName: '로컬 응원 리더',
          level: 10,
          rankTitle: '주간 응원왕',
          score: 12345,
          streak: 4,
        }]
      : [];
    const eventValue = context.interactionTargetId ?? 'interaction';
    const hotOverride: CheerHotVisualQaStateOverride = {
      hotPosts: isPopulated ? [post] : [],
      hotPostsState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onRetry: () => emitVisualQaInteraction(CHEER_SIDEBAR_PANELS_INTERACTION_EVENT, { value: eventValue }),
    };
    const communityPulseOverride: CheerCommunityPulseVisualQaStateOverride = {
      hotPosts: isPopulated ? [{ content: data === 'long-korean' ? `#LG트윈스 #${longPostCopy}` : '#LG트윈스 #오늘도응원' }] : [],
      hotPostsState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      weeklyLeaders,
      weeklyLeaderboardState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onNavigate: (path) => emitVisualQaInteraction(CHEER_SIDEBAR_PANELS_INTERACTION_EVENT, { value: eventValue, path }),
    };
    const override: CheerSidebarPanelsVisualQaStateOverride = {
      games: isPopulated ? [game] : [],
      gamesState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onRetryGames: () => emitVisualQaInteraction(CHEER_SIDEBAR_PANELS_INTERACTION_EVENT, { value: eventValue }),
      hot: hotOverride,
      communityPulse: communityPulseOverride,
    };
    return {
      props: {
        favoriteTeamFull: isSelectedTeam ? 'LG 트윈스' : null,
        favoriteTeamId: isSelectedTeam ? 'lg' : null,
        favoriteTeamLabel: isSelectedTeam ? 'LG' : null,
        isTeamMetadataError: team === 'error',
        isTeamMetadataLoading: team === 'loading',
        onGoPrediction: () => emitVisualQaInteraction(CHEER_SIDEBAR_PANELS_INTERACTION_EVENT, { value: eventValue }),
        onRefetchTeamMetadata: () => emitVisualQaInteraction(CHEER_SIDEBAR_PANELS_INTERACTION_EVENT, { value: eventValue }),
        teamAccent: isSelectedTeam ? '#2b8a6e' : '#17365d',
        teamDescription: data === 'long-korean'
          ? '모바일 화면에서 팀 소개 문장이 자연스럽게 여러 줄로 표시되는지 확인하는 로컬 fixture입니다.'
          : '로컬 Visual QA 팀 요약 설명입니다.',
        teamId: isSelectedTeam ? 'lg' : 'all',
        teamLabel: isSelectedTeam ? 'LG' : '전체',
        teamLogoId: isSelectedTeam ? 'lg' : undefined,
        teamName: isSelectedTeam ? 'LG 트윈스' : '전체 팀',
        visualQaStateOverride: override,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_SIDEBAR_PANELS_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-sidebar-panels-interaction',
      }),
      captureSelector: '[data-testid="cheer-sidebar-panels"]',
      initialPathname: '/cheer',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.bookmarks-page': (context) => {
    if (context.componentId !== 'src/pages/CheerBookmarksPage.tsx#CheerBookmarksPage') {
      throw new Error('cheer.bookmarks-page only supports CheerBookmarksPage');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.bookmarks-page only supports the page wrapper state axes');
    }
    if (Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('cheer.bookmarks-page only supports phase and theme variants');
    }
    requireStateValue(context, 'data', 'single');
    const phase = resolveDeclaredVariant<'fallback' | 'runtime'>(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (phase === 'fallback') {
      return {
        props: { visualQaPhase: 'fallback' },
        captureSelector: '[data-testid="cheer-bookmarks-page-fallback"]',
        initialPathname: '/cheer/bookmarks',
        surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
        theme,
      };
    }
    const child = cheerStateAdapters['cheer.bookmarks']({
      componentId: 'src/components/cheer/CheerBookmarks.tsx#CheerBookmarks',
      states: { data: 'populated', interactions: 'default', system: 'online' },
      variants: { theme },
    });
    const props = {
      visualQaStateOverride: child.props.visualQaStateOverride as CheerBookmarksVisualQaStateOverride,
      visualQaPhase: 'runtime',
    } satisfies CheerBookmarksPageProps;
    return { ...child, props };
  },
  'cheer.bookmarks': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerBookmarks.tsx#CheerBookmarks') {
      throw new Error('cheer.bookmarks only supports CheerBookmarks');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.bookmarks only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.bookmarks only supports the theme variant');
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
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = data === 'error-503'
      ? 'retry'
      : data === 'empty'
        ? 'empty-cta'
        : 'write';
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.bookmarks default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== targetId) {
      throw new Error(`cheer.bookmarks expected target ${targetId}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;
    const content = data === 'long-korean'
      ? '모바일 북마크 화면에서 긴 한국어 응원 글이 카드와 액션 영역을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
      : data === 'unbroken-token'
        ? `CHEER-BOOKMARK-${'UNBROKEN'.repeat(26)}`
        : '저장해둔 응원 글을 모바일에서도 안정적으로 확인합니다.';
    const post: CheerPost = {
      id: 907,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: data === 'long-korean' ? '모바일 북마크 정합성 검증 응원단' : '북마크 사용자',
      authorId: 78,
      authorHandle: '@visual-qa-bookmarks',
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(24),
      commentCount: count(12),
      bookmarkCount: count(8),
      repostCount: count(4),
      views: count(128),
      isHot: data === 'maximum-supported',
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: true,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const eventValue = context.interactionTargetId ?? 'interaction';
    const override: CheerBookmarksVisualQaStateOverride = {
      posts: ['empty', 'error-503', 'loading'].includes(data) ? [] : [post],
      queryState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onNavigate: (path) => emitVisualQaInteraction(CHEER_BOOKMARKS_INTERACTION_EVENT, { value: eventValue, path }),
      onRetry: () => emitVisualQaInteraction(CHEER_BOOKMARKS_INTERACTION_EVENT, { value: eventValue }),
      onToggleBookmark: (postId) => emitVisualQaInteraction(CHEER_BOOKMARKS_INTERACTION_EVENT, { value: eventValue, postId }),
    };
    return {
      props: { visualQaStateOverride: override },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_BOOKMARKS_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-bookmarks-interaction',
      }),
      captureSelector: '[data-testid="cheer-bookmarks"]',
      initialPathname: '/cheer/bookmarks',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.feed-runtime': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerFeedRuntimeContent.tsx#CheerFeedRuntimeContent') {
      throw new Error('cheer.feed-runtime only supports CheerFeedRuntimeContent');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.feed-runtime only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['feedTab', 'theme'].includes(key))) {
      throw new Error('cheer.feed-runtime only supports feedTab and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'interaction-check': 'interaction-check',
      'request-error-recovery': 'request-error-recovery',
      'request-pending': 'request-pending',
      populated: 'populated',
      zero: 'zero',
      'validation-error': 'validation-error',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const feedTab = resolveDeclaredVariant<'all' | 'following' | 'popular'>(context, 'feedTab', {
      all: 'all',
      following: 'following',
      popular: 'popular',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isLoginRequired = data === 'empty' && feedTab === 'following' && permission === 'anonymous';
    const isPopulated = data === 'populated'
      || data === 'long-korean'
      || data === 'interaction-check'
      || data === 'request-error-recovery'
      || data === 'request-pending';
    const targetId = data === 'error-503'
      ? 'retry'
      : isLoginRequired
        ? 'login'
        : data === 'empty' && feedTab !== 'following'
          ? 'write'
            : data === 'request-error-recovery'
              ? 'next-retry'
            : data === 'interaction-check'
              ? 'new-posts'
              : isPopulated
                ? 'post'
                : undefined;
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.feed-runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && targetId !== context.interactionTargetId) {
      throw new Error(`cheer.feed-runtime expected target ${targetId ?? '<none>'}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && targetId === undefined) {
      throw new Error('cheer.feed-runtime focus-visible state requires an actionable data state');
    }

    const content = data === 'long-korean'
      ? '#LG트윈스 모바일 화면에서 긴 한국어 응원 글이 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
      : '#LG트윈스 오늘도 함께 응원하는 로컬 feed fixture입니다.';
    const post: CheerPost = {
      id: 908,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorId: 81,
      authorHandle: '@visual-qa-feed',
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 24,
      commentCount: 12,
      bookmarkCount: 8,
      repostCount: 4,
      views: 128,
      isHot: feedTab === 'popular',
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const hasPosts = isPopulated;
    const eventValue = context.interactionTargetId ?? 'interaction';
    const override: CheerFeedRuntimeContentVisualQaStateOverride = {
      posts: hasPosts ? [post] : [],
      queryState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      hasNextPage: data === 'pagination-loading' || data === 'pagination-error',
      nextPageState: data === 'request-pending'
        ? 'loading'
        : data === 'request-error-recovery' ? 'error' : 'idle',
      newPostCount: data === 'interaction-check' ? 3 : 0,
      onRetry: () => emitVisualQaInteraction(CHEER_FEED_RUNTIME_INTERACTION_EVENT, { value: eventValue }),
      onNextPage: () => emitVisualQaInteraction(CHEER_FEED_RUNTIME_INTERACTION_EVENT, { value: eventValue }),
      onNewPostsClick: () => emitVisualQaInteraction(CHEER_FEED_RUNTIME_INTERACTION_EVENT, { value: eventValue }),
    };
    const isLoggedIn = permission === 'user';
    return {
      props: {
        activeFeedTab: feedTab,
        activePostType: 'NORMAL',
        activeSort: feedTab === 'popular' ? 'HOT' : 'LATEST',
        authUserId: isLoggedIn ? 900030 : null,
        isLoggedIn,
        onRequireLogin: () => emitVisualQaInteraction(CHEER_FEED_RUNTIME_INTERACTION_EVENT, { value: eventValue }),
        onWriteClick: () => emitVisualQaInteraction(CHEER_FEED_RUNTIME_INTERACTION_EVENT, { value: eventValue }),
        searchQuery: data === 'validation-error' ? 'L' : data === 'zero' ? 'LG' : '',
        teamColor: '#2b8a6e',
        visualQaStateOverride: override,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_FEED_RUNTIME_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-feed-runtime-interaction',
      }),
      captureSelector: '[data-testid="cheer-feed-section"]',
      harnessAuthState: isLoggedIn ? {
        user: {
          email: 'visual-qa-cheer-feed@example.com',
          handle: '@visual-qa-cheer-feed',
          id: 900030,
          name: '응원 feed QA 사용자',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#2b8a6e',
          role: 'ROLE_USER',
        },
      } : undefined,
      initialPathname: '/cheer',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.hot': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerHot.tsx#CheerHot') {
      throw new Error('cheer.hot only supports CheerHot');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.hot only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.hot only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      'long-korean': 'long-korean',
      loading: 'loading',
      populated: 'populated',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isPopulated = data === 'populated' || data === 'long-korean';
    const targetId = data === 'error-503' ? 'retry' : isPopulated ? 'post' : undefined;
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.hot default state does not accept interaction targets');
    }
    if (interaction !== 'default' && targetId !== context.interactionTargetId) {
      throw new Error(`cheer.hot expected target ${targetId ?? '<none>'}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'focus-visible' && targetId === undefined) {
      throw new Error('cheer.hot focus-visible state requires an actionable data state');
    }

    const content = data === 'long-korean'
      ? '#LG트윈스 모바일 화면에서 긴 한국어 인기 응원 글이 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
      : '#LG트윈스 오늘도 함께 응원하는 로컬 인기 글입니다.';
    const post: CheerPost = {
      id: 906,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorId: 79,
      authorHandle: '@visual-qa-hot',
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 24,
      commentCount: 12,
      bookmarkCount: 8,
      repostCount: 4,
      views: 128,
      isHot: true,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const eventValue = context.interactionTargetId ?? 'interaction';
    const override: CheerHotVisualQaStateOverride = {
      hotPosts: isPopulated ? [post] : [],
      hotPostsState: data === 'loading' ? 'loading' : data === 'error-503' ? 'error' : 'ready',
      onRetry: () => emitVisualQaInteraction(CHEER_HOT_INTERACTION_EVENT, { value: eventValue }),
    };
    return {
      props: { visualQaStateOverride: override },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_HOT_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-hot-interaction',
      }),
      captureSelector: '[data-testid="cheer-hot"]',
      initialPathname: '/cheer',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'cheer.card-interactions': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerCardInteractionsRuntime.tsx#CheerCardInteractionsRuntime') {
      throw new Error('cheer.card-interactions only supports CheerCardInteractionsRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.card-interactions only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['menu', 'post', 'theme'].includes(key))) {
      throw new Error('cheer.card-interactions only supports menu, post, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'system', 'online');
    const menu = resolveDeclaredVariant<'closed' | 'open'>(context, 'menu', {
      closed: 'closed',
      open: 'open',
    });
    const postMode = resolveDeclaredVariant<'normal' | 'owner' | 'repost'>(context, 'post', {
      normal: 'normal',
      owner: 'owner',
      repost: 'repost',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isLoggedIn = permission === 'user';
    const isRepost = postMode === 'repost';
    const isOwner = postMode === 'owner' || isRepost;
    const allowedTargets = isLoggedIn
      ? ['comment', 'repost-toggle', 'like', 'bookmark']
      : [];
    if (menu === 'open' && isLoggedIn && postMode === 'normal') {
      allowedTargets.push('repost-simple', 'repost-quote');
    }
    if (menu === 'open' && isLoggedIn && isRepost) {
      allowedTargets.push('repost-cancel');
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.card-interactions default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !allowedTargets.includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.card-interactions expected one of ${allowedTargets.join(', ') || '<none>'}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;
    const originalPost: CheerPost & EmbeddedPost = {
      id: 903,
      deleted: false,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: '원문 작성자',
      authorId: 77,
      authorHandle: '@visual-qa-original',
      authorTeamId: 'lg',
      content: '원문 리포스트 대상입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(18),
      commentCount: count(4),
      bookmarkCount: count(2),
      repostCount: count(1),
      views: count(64),
      isHot: false,
      createdAt: '2026-09-19T02:50:00.000Z',
      updatedAt: '2026-09-19T02:50:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };
    const post: CheerPost = {
      id: 904,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: isOwner ? '비주얼 QA 사용자' : '응원석 사용자',
      authorId: isOwner ? 900020 : 902,
      authorHandle: isOwner ? '@visual-qa-user' : '@visual-qa-fan',
      authorTeamId: 'lg',
      content: data === 'long-korean'
        ? '모바일 응원 액션 영역에서 긴 한국어 상태와 숫자 압박이 주변 조작부를 밀어내지 않는지 확인하는 로컬 fixture입니다.'
        : '응원 카드 조작 영역을 검증하는 로컬 fixture입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(24),
      commentCount: count(12),
      bookmarkCount: count(8),
      repostCount: count(4),
      views: count(128),
      isHot: false,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: data === 'single',
      bookmarked: data === 'maximum-supported',
      isOwner,
      repostedByMe: isRepost,
      imageUrls: [],
      repostOfId: isRepost ? originalPost.id : undefined,
      repostType: isRepost ? 'SIMPLE' : undefined,
      originalPost: isRepost ? originalPost : undefined,
    };
    const eventValue = context.interactionTargetId ?? 'interaction';
    const override: CheerCardInteractionsRuntimeVisualQaStateOverride = {
      currentUserId: isLoggedIn ? 900020 : null,
      currentUserHandle: isLoggedIn ? '@visual-qa-user' : null,
      initialRepostMenuOpen: menu === 'open',
      isLoggedIn,
      onInteraction: (intent) => emitVisualQaInteraction(CHEER_CARD_INTERACTIONS_INTERACTION_EVENT, {
        value: `${eventValue}:${intent}`,
      }),
    };
    return {
      props: {
        onInitialInteractionHandled: () => {},
        post,
        visualQaStateOverride: override,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_CARD_INTERACTIONS_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-card-interactions-interaction',
      }),
      captureSelector: '[data-testid="cheer-card-interactions"]',
      harnessAuthState: isLoggedIn
        ? {
            user: {
              email: 'visual-qa-card-interactions@example.com',
              handle: '@visual-qa-user',
              id: 900020,
              name: '비주얼 QA 사용자',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#2b8a6e',
              role: 'ROLE_USER',
            },
          }
        : undefined,
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.card': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerCard.tsx#CheerCard') {
      throw new Error('cheer.card only supports CheerCard');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.card only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['layout', 'post-type', 'theme'].includes(key))) {
      throw new Error('cheer.card only supports layout, post-type, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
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
    const layout = resolveDeclaredVariant<'default' | 'hot'>(context, 'layout', {
      default: 'default',
      hot: 'hot',
    });
    const postType = resolveDeclaredVariant<'CHECKIN' | 'NORMAL' | 'NOTICE' | 'RECRUITMENT'>(context, 'post-type', {
      checkin: 'CHECKIN',
      normal: 'NORMAL',
      notice: 'NOTICE',
      recruitment: 'RECRUITMENT',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isOwner = permission === 'user';
    const canExpand = data === 'long-korean' || data === 'unbroken-token';
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.card default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'owner-menu') {
      throw new Error(`cheer.card expected owner-menu target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && !isOwner) {
      throw new Error('cheer.card owner-menu interaction requires the user permission state');
    }

    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;
    const content = data === 'long-korean'
      ? '모바일 응원 카드에서 긴 한국어 본문이 작성자 정보와 액션 영역을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'unbroken-token'
        ? `CHEER-CARD-${'UNBROKEN'.repeat(26)}`
        : '오늘도 우리 팀을 응원합니다.';
    const linkedContent: LinkedContent | undefined = postType === 'CHECKIN'
      ? {
          kind: 'CHECKIN',
          available: true,
          checkin: {
            verified: true,
            homeTeam: 'LG 트윈스',
            awayTeam: 'KT 위즈',
            gameDate: '2026-09-19',
            stadium: '잠실야구장',
            cheeringTeam: 'LG 트윈스',
          },
          recruitment: null,
          unavailableReason: null,
        }
      : postType === 'RECRUITMENT'
        ? {
            kind: 'RECRUITMENT',
            available: true,
            checkin: null,
            recruitment: {
              homeTeam: 'LG 트윈스',
              awayTeam: 'KT 위즈',
              gameDate: '2026-09-19',
              gameTime: '18:30',
              stadium: '잠실야구장',
              section: '1루 응원석',
              currentParticipants: 2,
              maxParticipants: 4,
              status: 'PENDING',
              recruiting: true,
              price: 15000,
              ticketPrice: 12000,
              reservationDepositAmount: 5000,
              description: '로컬 Visual QA 동행 모집 카드입니다.',
              partyId: 43,
            },
            unavailableReason: null,
          }
        : undefined;
    const post: CheerPost = {
      id: 902,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType,
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorId: 77,
      authorHandle: '@visual-qa-fan',
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(24),
      commentCount: count(12),
      bookmarkCount: count(8),
      repostCount: count(4),
      views: count(128),
      isHot: layout === 'hot',
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: data === 'single',
      bookmarked: data === 'maximum-supported',
      isOwner,
      repostedByMe: false,
      imageUrls: [],
      linkedContent,
    };
    return {
      props: {
        post,
        isHotItem: layout === 'hot',
        teamColor: '#2b8a6e',
      },
      captureSelector: '[data-vqa-harness-surface]',
      initialPathname: '/cheer/902',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.comment-item': (context) => {
    if (context.componentId !== 'src/components/cheer/CommentItem.tsx#CommentItem') {
      throw new Error('cheer.comment-item only supports CommentItem');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.comment-item only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['depth', 'replies', 'theme'].includes(key))) {
      throw new Error('cheer.comment-item only supports depth, replies, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      populated: 'populated',
      pending: 'pending',
      single: 'single',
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
    const depth = resolveDeclaredVariant<'reply' | 'root'>(context, 'depth', {
      reply: 'reply',
      root: 'root',
    });
    const replies = resolveDeclaredVariant<'coming-soon' | 'enabled'>(context, 'replies', {
      'coming-soon': 'coming-soon',
      enabled: 'enabled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const userHandle = permission === 'user' ? '@visual-qa-user' : null;
    const commentId = 904;
    const maximum = data === 'unbroken-token';
    const likeCount = maximum ? Number.MAX_SAFE_INTEGER : data === 'single' ? 7 : 2;
    const content = data === 'long-korean'
      ? '모바일 댓글 영역에서도 긴 한국어 응원 문장이 작성자 정보와 답글 액션을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'unbroken-token'
        ? `COMMENT-ITEM-${'UNBROKEN'.repeat(26)}`
        : data === 'pending' ? '전송 중인 댓글의 상태를 확인합니다.' : '오늘도 끝까지 응원합니다.';
    const reply: CheerComment = {
      id: 905,
      author: '답글 사용자',
      authorHandle: '@reply-user',
      content: '함께 응원하겠습니다.',
      timeAgo: '5분 전',
      likeCount: 1,
      likedByMe: false,
      replies: [],
    };
    const comment: CheerComment & { isPending?: boolean } = {
      id: commentId,
      author: permission === 'user' ? '내 응원 댓글' : '응원 댓글 사용자',
      authorHandle: userHandle ?? '@commenter',
      content,
      timeAgo: '방금 전',
      likeCount,
      likedByMe: data === 'single',
      isPending: data === 'pending',
      replies: data === 'populated' && depth === 'root' ? [reply] : [],
    };
    const allowedTargets = ['like'];
    if (permission === 'user') allowedTargets.push('delete');
    if (permission === 'user' && replies === 'enabled') allowedTargets.push('reply');
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.comment-item default state does not accept interaction targets');
    }
    if (interaction === 'click' && !allowedTargets.includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.comment-item expected one of ${allowedTargets.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        comment,
        depth: depth === 'reply' ? 1 : 0,
        canInteract: permission === 'user',
        canLike: permission === 'user',
        repliesEnabled: replies === 'enabled',
        repliesComingSoon: replies === 'coming-soon',
        activeReplyId: null,
        replyDraft: '',
        isReplyPending: false,
        isCommentLikePending: false,
        commentLikeAnimating: data === 'single' ? { [commentId]: true } : {},
        onCommentLike: () => {},
        onReplyToggle: () => {},
        onReplyChange: () => {},
        onReplySubmit: () => {},
        onReplyCancel: () => {},
        onDelete: () => {},
        userHandle,
      },
      captureSelector: '[data-vqa-harness-surface]',
      initialPathname: '/cheer/902#comments',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-stats-body': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailStatsBody.tsx#CheerDetailStatsBody') {
      throw new Error('cheer.detail-stats-body only supports CheerDetailStatsBody');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('cheer.detail-stats-body only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.detail-stats-body only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const maximum = data === 'maximum-supported';
    const zero = data === 'zero';
    return {
      props: {
        commentCount: zero ? 0 : maximum ? Number.MAX_SAFE_INTEGER : 12,
        createdAtLabel: data === 'long-korean' ? '2026년 09월 19일 오후 12시 30분' : '2026.09.19 12:30',
        repostedAtLabel: zero ? null : data === 'long-korean' ? '2026년 09월 19일 오후 12시 45분' : '오늘 12:45',
        teamName: data === 'long-korean' ? '시즌 응원 데이터 정합성 검증 구단' : 'LG 트윈스',
        views: zero ? 0 : maximum ? Number.MAX_SAFE_INTEGER : 128,
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-stats-aside': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailStatsAsideRuntime.tsx#CheerDetailStatsAsideRuntime') {
      throw new Error('cheer.detail-stats-aside only supports CheerDetailStatsAsideRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('cheer.detail-stats-aside only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['team', 'theme'].includes(key))) {
      throw new Error('cheer.detail-stats-aside only supports team and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const detailAccent = resolveDeclaredVariant(context, 'team', {
      green: '#2b8a6e',
      navy: '#17365d',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail-stats-aside default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'toggle') {
      throw new Error(`cheer.detail-stats-aside expected toggle target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const maximum = data === 'maximum-supported';
    const zero = data === 'zero';
    return {
      props: {
        commentCount: zero ? 0 : maximum ? Number.MAX_SAFE_INTEGER : 12,
        createdAtLabel: data === 'long-korean' ? '2026년 09월 19일 오후 12시 30분' : '2026.09.19 12:30',
        detailAccent,
        primaryBorderStyle: { borderColor: `${detailAccent}40` },
        repostedAtLabel: zero ? null : data === 'long-korean' ? '2026년 09월 19일 오후 12시 45분' : '오늘 12:45',
        teamName: data === 'long-korean' ? '시즌 응원 데이터 정합성 검증 구단' : 'LG 트윈스',
        views: zero ? 0 : maximum ? Number.MAX_SAFE_INTEGER : 128,
      },
      captureSelector: '[data-vqa-harness-surface] > aside',
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-comments': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailCommentsPanel.tsx#CheerDetailCommentsPanel') {
      throw new Error('cheer.detail-comments only supports CheerDetailCommentsPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('cheer.detail-comments only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['replies', 'theme'].includes(key))) {
      throw new Error('cheer.detail-comments only supports replies and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    const system = requireStateValueFromMap(context, 'system', {
      'error-503': 'error-503',
      loading: 'loading',
      ready: 'ready',
    });
    const replies = resolveDeclaredVariant<'coming-soon' | 'enabled'>(context, 'replies', {
      'coming-soon': 'coming-soon',
      enabled: 'enabled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isLoggedIn = permission === 'user';
    const phase: CheerDetailCommentsPanelVisualQaStateOverride['phase'] = system === 'loading'
      ? 'loading'
      : system === 'error-503'
        ? 'error'
        : data === 'empty'
          ? 'empty'
          : 'populated';
    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;
    const longCopy = data === 'long-korean'
      ? '모바일 댓글 패널에서 긴 한국어 문장이 작성자와 액션 영역을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : maximum
        ? '최대 지원 길이 댓글의 본문과 수치가 모바일 카드 안에서 안전하게 줄바꿈되는지 확인합니다. '.repeat(12)
        : '오늘 경기 응원 흐름을 함께 확인합니다.';
    const comments: CheerComment[] = data === 'empty'
      ? []
      : Array.from({ length: maximum ? 6 : 2 }, (_, index) => ({
          id: 701 + index,
          author: index === 0 && isLoggedIn ? '비주얼 QA 사용자' : `응원 댓글 사용자 ${index + 1}`,
          authorHandle: index === 0 && isLoggedIn ? '@visual-qa-user' : `@visual-qa-comment-${index + 1}`,
          content: index === 0 ? longCopy : '댓글 액션과 답글 조작 영역을 확인하는 로컬 fixture입니다.',
          timeAgo: index === 0 ? '방금 전' : `${index + 1}분 전`,
          likes: count(index + 1),
          likeCount: count(index + 1),
          likedByMe: index === 0 && isLoggedIn,
          replies: index === 0 && replies === 'enabled'
            ? [{
                id: 801,
                author: '원문 응원 사용자',
                authorHandle: '@visual-qa-reply',
                content: '답글도 같은 모바일 줄바꿈 규칙을 사용합니다.',
                timeAgo: '방금 전',
                likes: 1,
                likeCount: 1,
                likedByMe: false,
              }]
            : [],
        }));
    const hasNextPage = maximum;
    const targetIds = new Set<string>();
    if (isLoggedIn) {
      targetIds.add('comment-input');
      targetIds.add('comment-submit');
      if (comments.length > 0) {
        targetIds.add('comment-like');
        targetIds.add('comment-delete');
        if (replies === 'enabled') targetIds.add('reply-toggle');
      }
    } else {
      targetIds.add('login');
    }
    if (system === 'error-503') targetIds.add('retry');
    if (hasNextPage && phase === 'populated') targetIds.add('show-more');
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail-comments default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !targetIds.has(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.detail-comments expected one of ${[...targetIds].join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const onInteraction = (intent: string) => emitVisualQaInteraction(CHEER_DETAIL_COMMENTS_INTERACTION_EVENT, { value: intent });
    const props = {
      resolvedPostId: 904,
      commentCount: count(comments.length),
      onCommentCountChange: (nextCount) => onInteraction(`count:${nextCount}`),
      isLoggedIn,
      authUserId: isLoggedIn ? '900020' : null,
      authUserHandle: isLoggedIn ? '@visual-qa-user' : null,
      authUserDisplayName: '비주얼 QA 사용자',
      authUserProfileImageUrl: null,
      areCommentRepliesAvailable: replies === 'enabled',
      detailAccent: '#2b8a6e',
      primaryBorderStyle: { borderColor: '#2b8a6e40' },
      surfaceTintStyle: { backgroundColor: '#2b8a6e0b' },
      onRedirectToLogin: () => onInteraction('login'),
      confirm: async () => true,
      visualQaStateOverride: {
        phase,
        comments,
        hasNextPage,
        onInteraction,
      },
    } satisfies CheerDetailCommentsPanelProps;
    return {
      props,
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_DETAIL_COMMENTS_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-detail-comments-interaction',
      }),
      captureSelector: '[data-testid="cheer-detail-comments-panel"]',
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-article': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailArticleRuntime.tsx#CheerDetailArticleRuntime') {
      throw new Error('cheer.detail-article only supports CheerDetailArticleRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.detail-article only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['menu', 'post', 'theme'].includes(key))) {
      throw new Error('cheer.detail-article only supports menu, post, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    const menu = resolveDeclaredVariant<'closed' | 'owner-open' | 'repost-open'>(context, 'menu', {
      closed: 'closed',
      'owner-open': 'owner-open',
      'repost-open': 'repost-open',
    });
    const postState = resolveDeclaredVariant<'normal' | 'owner' | 'simple-repost' | 'quote-repost' | 'owned-repost'>(
      context,
      'post',
      {
        normal: 'normal',
        owner: 'owner',
        'simple-repost': 'simple-repost',
        'quote-repost': 'quote-repost',
        'owned-repost': 'owned-repost',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;
    const isRepost = postState === 'simple-repost'
      || postState === 'quote-repost'
      || postState === 'owned-repost';
    const isOwner = postState === 'owner' || postState === 'owned-repost';
    const isLoggedIn = permission === 'user';
    if ((postState === 'owner' || postState === 'owned-repost') && !isLoggedIn) {
      throw new Error('cheer.detail-article owner branches require the user permission state');
    }
    if (menu === 'owner-open' && !isOwner) {
      throw new Error('cheer.detail-article owner menu requires an owner post variant');
    }
    if (menu === 'repost-open' && !isLoggedIn) {
      throw new Error('cheer.detail-article repost menu requires the user permission state');
    }

    const targetIds = ['back', 'profile', 'like', 'comment', 'repost', 'bookmark'];
    if (isOwner) {
      targetIds.push('owner-menu');
    } else if (isLoggedIn) {
      targetIds.push('report');
    }
    if (menu === 'owner-open') {
      targetIds.push('owner-edit', 'owner-delete');
    }
    if (menu === 'repost-open') {
      if (postState === 'owned-repost') {
        targetIds.push('repost-cancel');
      } else if (!isOwner) {
        targetIds.push('repost-simple');
        targetIds.push('repost-quote');
      }
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail-article default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.detail-article expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const currentUserId = isLoggedIn ? 900020 : null;
    const currentUserHandle = isLoggedIn ? '@visual-qa-user' : null;
    const authorIsCurrentUser = isOwner || (isRepost && isLoggedIn);
    const postAuthor = authorIsCurrentUser ? '비주얼 QA 사용자' : '응원석 사용자';
    const postAuthorHandle = authorIsCurrentUser ? '@visual-qa-user' : '@visual-qa-fan';
    const content = data === 'long-korean'
      ? '모바일 응원 상세 화면에서 긴 한국어 본문과 작성자 정보, 통계, 액션 영역이 서로 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'maximum-supported'
        ? '최대 지원 길이의 응원 상세 본문과 수치가 모바일 화면에서 안전하게 표시되는지 확인합니다. '.repeat(24)
        : isRepost
          ? '원문과 함께 표시되는 리포스트 상세 본문입니다.'
          : '오늘도 우리 팀을 응원합니다.';
    const originalPost: EmbeddedPost | undefined = isRepost
      ? {
          id: 903,
          teamId: 'lg',
          teamColor: '#2b8a6e',
          postType: 'NORMAL',
          content: data === 'long-korean'
            ? '인용된 원문의 긴 한국어 문장이 상세 카드 안에서 안전하게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
            : '상세 화면에서 함께 확인하는 원문 응원 게시글입니다.',
          author: '원문 작성자',
          authorHandle: '@visual-qa-original',
          createdAt: '2026-09-19T02:50:00.000Z',
          imageUrls: [],
          deleted: false,
          likeCount: 12,
          commentCount: 3,
          repostCount: 2,
        }
      : undefined;
    const event = (value: string) => () => emitVisualQaInteraction(CHEER_DETAIL_ARTICLE_INTERACTION_EVENT, { value });
    const selectedPost: CheerPost = {
      id: 904,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: postAuthor,
      authorId: authorIsCurrentUser ? currentUserId ?? undefined : 902,
      authorHandle: postAuthorHandle,
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(24),
      commentCount: count(12),
      bookmarkCount: count(8),
      repostCount: count(4),
      views: count(128),
      isHot: postState === 'normal' || postState === 'owner',
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: data === 'single',
      bookmarked: data === 'maximum-supported',
      isOwner,
      repostedByMe: postState === 'simple-repost',
      imageUrls: [],
      repostOfId: isRepost ? 903 : undefined,
      repostType: postState === 'quote-repost' ? 'QUOTE' : isRepost ? 'SIMPLE' : undefined,
      originalPost,
    };
    const props = {
      selectedPost,
      authUserId: currentUserId,
      authUserHandle: currentUserHandle,
      isLoggedIn,
      isOwnerMenuOpen: menu === 'owner-open',
      isRepostMenuOpen: menu === 'repost-open',
      interactionBookmarked: data === 'maximum-supported',
      interactionBookmarkCount: count(8),
      interactionLikeCount: count(24),
      interactionLikedByMe: data === 'single',
      interactionRepostCount: count(4),
      interactionRepostedByMe: postState === 'simple-repost',
      commentCount: count(12),
      detailAccent: '#2b8a6e',
      teamName: 'LG 트윈스',
      primaryBorderStyle: { borderColor: '#2b8a6e40' },
      softBadgeStyle: { borderColor: '#2b8a6e40', backgroundColor: '#2b8a6e0b' },
      surfaceTintStyle: { backgroundColor: '#2b8a6e0b' },
      onDeleteRequested: event('owner-delete'),
      onDisplayEdit: event('owner-edit'),
      onGoBack: event('back'),
      onNavigateToProfile: event('profile'),
      onOwnerMenuOpenChange: event('owner-menu'),
      onQuoteRepost: event('repost-quote'),
      onRedirectToLogin: event('login'),
      onReportModalOpenChange: event('report'),
      onRepostMenuOpenChange: event('repost-menu'),
      onSimpleRepost: event('repost-simple'),
      onToggleBookmark: event('bookmark'),
      onToggleLike: event('like'),
      onCancelRepost: event('repost-cancel'),
    } satisfies CheerDetailArticleRuntimeProps;
    return {
      props,
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_DETAIL_ARTICLE_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-detail-article-interaction',
      }),
      captureSelector: '[data-testid="cheer-detail-article"]',
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-content': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailContent.tsx#CheerDetailContent') {
      throw new Error('cheer.detail-content only supports CheerDetailContent');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.detail-content only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['menu', 'overlay', 'post', 'replies', 'theme'].includes(key))) {
      throw new Error('cheer.detail-content only supports menu, overlay, post, replies, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
    });
    const menu = resolveDeclaredVariant<'closed' | 'owner-open' | 'repost-open'>(context, 'menu', {
      closed: 'closed',
      'owner-open': 'owner-open',
      'repost-open': 'repost-open',
    });
    const overlay = resolveDeclaredVariant<
      'closed' | 'quote-open' | 'quote-submitting' | 'report-open' | 'report-submitting'
    >(context, 'overlay', {
      closed: 'closed',
      'quote-open': 'quote-open',
      'quote-submitting': 'quote-submitting',
      'report-open': 'report-open',
      'report-submitting': 'report-submitting',
    });
    const postState = resolveDeclaredVariant<
      'normal' | 'owner' | 'simple-repost' | 'quote-repost' | 'owned-repost'
    >(context, 'post', {
      normal: 'normal',
      owner: 'owner',
      'simple-repost': 'simple-repost',
      'quote-repost': 'quote-repost',
      'owned-repost': 'owned-repost',
    });
    const replies = resolveDeclaredVariant<'coming-soon' | 'enabled'>(context, 'replies', {
      'coming-soon': 'coming-soon',
      enabled: 'enabled',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const isLoggedIn = permission === 'user';
    const isOwner = postState === 'owner' || postState === 'owned-repost';
    const isRepost = postState === 'simple-repost'
      || postState === 'quote-repost'
      || postState === 'owned-repost';
    const isReportOpen = overlay === 'report-open' || overlay === 'report-submitting';
    const isQuoteOpen = overlay === 'quote-open' || overlay === 'quote-submitting';
    const maximum = data === 'maximum-supported';
    const count = (base: number) => maximum ? Number.MAX_SAFE_INTEGER : base;

    if ((postState === 'owner' || postState === 'owned-repost') && !isLoggedIn) {
      throw new Error('cheer.detail-content owner branches require the user permission state');
    }
    if (menu === 'owner-open' && !isOwner) {
      throw new Error('cheer.detail-content owner menu requires an owner post variant');
    }
    if (menu === 'repost-open' && !isLoggedIn) {
      throw new Error('cheer.detail-content repost menu requires the user permission state');
    }
    if (menu === 'repost-open' && postState === 'owner') {
      throw new Error('cheer.detail-content owner posts do not expose a repost menu');
    }
    if (overlay !== 'closed' && menu !== 'closed') {
      throw new Error('cheer.detail-content overlays require closed article menus');
    }
    if (overlay !== 'closed' && !isLoggedIn) {
      throw new Error('cheer.detail-content overlays require the user permission state');
    }
    if (overlay !== 'closed' && (postState === 'owner' || postState === 'owned-repost')) {
      throw new Error('cheer.detail-content overlays are not available for owned posts');
    }
    if (interaction !== 'default' && (overlay === 'quote-submitting' || overlay === 'report-submitting')) {
      throw new Error('cheer.detail-content submitting overlays only support the default interaction');
    }

    const targetIds = new Set(['back', 'profile', 'like', 'comment', 'repost', 'bookmark']);
    if (isOwner) {
      targetIds.add('owner-menu');
    } else if (isLoggedIn) {
      targetIds.add('report');
    }
    if (menu === 'owner-open') {
      targetIds.add('owner-edit');
      targetIds.add('owner-delete');
    }
    if (menu === 'repost-open') {
      if (postState === 'owned-repost') {
        targetIds.add('repost-cancel');
      } else {
        targetIds.add('repost-simple');
        targetIds.add('repost-quote');
      }
    }

    targetIds.add(isLoggedIn ? 'comment-input' : 'login');
    if (isLoggedIn) {
      targetIds.add('comment-submit');
      targetIds.add('comment-like');
      targetIds.add('comment-delete');
      if (replies === 'enabled') targetIds.add('reply-toggle');
    }
    if (isReportOpen && overlay === 'report-open') {
      targetIds.add('report-cancel');
      targetIds.add('report-submit');
    }
    if (isQuoteOpen && overlay === 'quote-open') {
      targetIds.add('quote-cancel');
      targetIds.add('quote-submit');
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail-content default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !targetIds.has(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.detail-content expected one of ${[...targetIds].join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const event = (value: string) => () => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value });
    const authorIsCurrentUser = isOwner || (isRepost && isLoggedIn);
    const postAuthor = authorIsCurrentUser ? '비주얼 QA 사용자' : '응원석 사용자';
    const postAuthorHandle = authorIsCurrentUser ? '@visual-qa-user' : '@visual-qa-fan';
    const content = data === 'long-korean'
      ? '모바일 응원 상세 컴포지션에서 긴 한국어 본문과 작성자 정보, 통계, 댓글, 모달 액션이 서로 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
      : data === 'maximum-supported'
        ? '최대 지원 길이의 응원 상세 컴포지션과 수치가 모바일 화면에서 안전하게 표시되는지 확인합니다. '.repeat(24)
        : isRepost
          ? '원문과 함께 표시되는 리포스트 상세 컴포지션입니다.'
          : '오늘도 우리 팀을 응원합니다.';
    const originalPost: EmbeddedPost | undefined = isRepost
      ? {
          id: 903,
          teamId: 'lg',
          teamColor: '#2b8a6e',
          postType: 'NORMAL',
          content: '상세 컴포지션에서 함께 확인하는 원문 응원 게시글입니다.',
          author: '원문 작성자',
          authorHandle: '@visual-qa-original',
          createdAt: '2026-09-19T02:50:00.000Z',
          imageUrls: [],
          deleted: false,
          likeCount: 12,
          commentCount: 3,
          repostCount: 2,
        }
      : undefined;
    const selectedPost: CheerPost = {
      id: 904,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: postAuthor,
      authorId: authorIsCurrentUser ? 900020 : 902,
      authorHandle: postAuthorHandle,
      authorTeamId: 'lg',
      content,
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: count(24),
      commentCount: count(12),
      bookmarkCount: count(8),
      repostCount: count(4),
      views: count(128),
      isHot: true,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: data === 'single',
      bookmarked: data === 'maximum-supported',
      isOwner,
      repostedByMe: postState === 'simple-repost',
      imageUrls: [],
      repostOfId: isRepost ? 903 : undefined,
      repostType: postState === 'quote-repost' ? 'QUOTE' : isRepost ? 'SIMPLE' : undefined,
      originalPost,
    };
    const comments: CheerComment[] = Array.from({ length: maximum ? 4 : 2 }, (_, index) => ({
      id: 701 + index,
      author: index === 0 && isLoggedIn ? '비주얼 QA 사용자' : `응원 댓글 사용자 ${index + 1}`,
      authorHandle: index === 0 && isLoggedIn ? '@visual-qa-user' : `@visual-qa-comment-${index + 1}`,
      content: data === 'long-korean'
        ? '상세 컴포지션 댓글의 긴 한국어 문장이 본문과 액션 영역을 밀어내지 않고 자연스럽게 줄바꿈되는지 확인합니다. 실제 API를 호출하지 않는 로컬 fixture입니다.'
        : data === 'maximum-supported'
          ? '최대 지원 길이 댓글의 본문과 수치가 모바일 카드 안에서 안전하게 줄바꿈되는지 확인합니다. '.repeat(8)
          : '댓글 액션과 답글 조작 영역을 확인하는 로컬 fixture입니다.',
      timeAgo: index === 0 ? '방금 전' : `${index + 1}분 전`,
      likes: count(index + 1),
      likeCount: count(index + 1),
      likedByMe: index === 0 && isLoggedIn,
      replies: index === 0 && replies === 'enabled'
        ? [{
            id: 801,
            author: '원문 응원 사용자',
            authorHandle: '@visual-qa-reply',
            content: '답글도 같은 모바일 줄바꿈 규칙을 사용합니다.',
            timeAgo: '방금 전',
            likes: 1,
            likeCount: 1,
            likedByMe: false,
          }]
        : [],
    }));
    const commentsOverride: CheerDetailCommentsPanelVisualQaStateOverride = {
      phase: 'populated',
      comments,
      hasNextPage: maximum,
      onInteraction: (value) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `comments:${value}` }),
    };
    const reportModalOverride: ReportModalVisualQaStateOverride | undefined = isReportOpen
      ? {
          description: data === 'long-korean'
            ? '모바일 상세 컴포지션 신고 폼의 긴 한국어 설명이 안전하게 줄바꿈되는지 확인합니다.'.repeat(3)
            : '상세 컴포지션 신고 폼을 확인하는 로컬 fixture입니다.',
          sourceUrl: 'https://example.invalid/visual-qa-source',
          ownerContact: 'visual-qa@example.invalid',
          license: 'CC BY 4.0',
          evidenceUrl: 'https://example.invalid/visual-qa-evidence',
          requestedAction: 'TAKE_DOWN',
          hasRightEvidence: true,
          isSubmitting: overlay === 'report-submitting',
          onSubmit: event('report-submit'),
        }
      : undefined;
    const quoteRepostEditorOverride: QuoteRepostEditorVisualQaStateOverride | undefined = isQuoteOpen
      ? {
          content: data === 'maximum-supported'
            ? '인용 리포스트 본문을 확인하는 로컬 fixture입니다. '.repeat(18)
            : '상세 컴포지션에서 인용 리포스트 입력 영역을 확인하는 로컬 fixture입니다.',
          isSubmitting: overlay === 'quote-submitting',
          onConfirmClose: async () => true,
          onSubmit: event('quote-submit'),
        }
      : undefined;
    const visualQaStateOverride: CheerDetailContentVisualQaStateOverride = {
      comments: commentsOverride,
      quoteRepostEditor: quoteRepostEditorOverride,
      reportModal: reportModalOverride,
    };
    const props = {
      parsedPostId: 904,
      resolvedPostId: 904,
      selectedPost,
      authUserId: isLoggedIn ? 900020 : null,
      authUserHandle: isLoggedIn ? '@visual-qa-user' : null,
      authUserDisplayName: '비주얼 QA 사용자',
      authUserProfileImageUrl: null,
      areCommentRepliesAvailable: replies === 'enabled',
      commentCount: count(comments.length),
      hasMountedQuoteEditor: isQuoteOpen,
      hasMountedReportModal: isReportOpen,
      interactionBookmarked: data === 'maximum-supported',
      interactionBookmarkCount: count(8),
      interactionLikeCount: count(24),
      interactionLikedByMe: data === 'single',
      interactionRepostCount: count(4),
      interactionRepostedByMe: postState === 'simple-repost',
      isLoggedIn,
      isOwnerMenuOpen: menu === 'owner-open',
      isQuoteEditorOpen: isQuoteOpen,
      isReportModalOpen: isReportOpen,
      isRepostMenuOpen: menu === 'repost-open',
      confirm: async () => true,
      onCommentCountChange: (value) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `comment-count:${value}` }),
      onDeleteRequested: event('owner-delete'),
      onDisplayEdit: event('owner-edit'),
      onGoBack: event('back'),
      onNavigateToProfile: event('profile'),
      onOwnerMenuOpenChange: (open) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `owner-menu:${open}` }),
      onQuoteEditorOpenChange: (open) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `quote-open:${open}` }),
      onQuoteRepost: event('repost-quote'),
      onRedirectToLogin: event('login'),
      onReportModalOpenChange: (open) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `report-open:${open}` }),
      onRepostMenuOpenChange: (open) => emitVisualQaInteraction(CHEER_DETAIL_CONTENT_INTERACTION_EVENT, { value: `repost-menu:${open}` }),
      onSimpleRepost: event('repost-simple'),
      onToggleBookmark: event('bookmark'),
      onToggleLike: event('like'),
      onCancelRepost: event('repost-cancel'),
      visualQaStateOverride,
    } satisfies CheerDetailContentProps;
    return {
      props,
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_DETAIL_CONTENT_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-detail-content-interaction',
      }),
      captureSelector: '[data-testid="cheer-detail-content"]',
      harnessAuthState: isLoggedIn
        ? {
            user: {
              email: 'visual-qa-content@example.com',
              handle: '@visual-qa-user',
              id: 900020,
              name: '비주얼 QA 사용자',
              role: 'ROLE_USER',
            },
          }
        : undefined,
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-action-bar': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailActionBarRuntime.tsx#CheerDetailActionBarRuntime') {
      throw new Error('cheer.detail-action-bar only supports CheerDetailActionBarRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('cheer.detail-action-bar only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['repost', 'theme'].includes(key))) {
      throw new Error('cheer.detail-action-bar only supports repost and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const repost = resolveDeclaredVariant<'cancel' | 'quote' | 'simple' | 'unavailable'>(context, 'repost', {
      cancel: 'cancel',
      quote: 'quote',
      simple: 'simple',
      unavailable: 'unavailable',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const maximum = data === 'maximum-supported';
    const zero = data === 'zero';
    const count = (base: number) => zero ? 0 : maximum ? Number.MAX_SAFE_INTEGER : base;
    const isLoggedIn = permission === 'user';
    const targetIds = ['bookmark', 'comment', 'like', 'repost'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail-action-bar default state does not accept interaction targets');
    }
    if (interaction === 'click' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`cheer.detail-action-bar expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (!isLoggedIn && repost !== 'unavailable') {
      throw new Error(`cheer.detail-action-bar anonymous state only supports unavailable repost, received ${repost}`);
    }

    return {
      props: {
        canCancelRepost: repost === 'cancel',
        canQuoteRepost: repost === 'quote',
        canSimpleRepost: repost === 'simple' || repost === 'quote',
        commentCount: count(12),
        interactionBookmarked: data === 'maximum-supported',
        interactionBookmarkCount: count(8),
        interactionLikeCount: count(24),
        interactionLikedByMe: data === 'single',
        interactionRepostedByMe: repost === 'simple',
        isLoggedIn,
        isRepostMenuOpen: false,
        repostButtonActive: repost === 'cancel' || repost === 'simple',
        repostCount: count(4),
        repostUnavailableMessage: data === 'long-korean'
          ? '현재 게시글 정책상 리포스트할 수 없습니다. 잠시 후 다시 확인해 주세요.'
          : '현재 리포스트할 수 없습니다.',
        onCancelRepost: () => {},
        onQuoteRepost: () => {},
        onRedirectToLogin: () => {},
        onRepostMenuOpenChange: () => {},
        onScrollToComments: () => {},
        onSimpleRepost: () => {},
        onToggleBookmark: () => {},
        onToggleLike: () => {},
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-embedded-post': (context) => {
    if (context.componentId !== 'src/components/cheer/CheerDetailEmbeddedPostRuntime.tsx#CheerDetailEmbeddedPostRuntime') {
      throw new Error('cheer.detail-embedded-post only supports CheerDetailEmbeddedPostRuntime');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('cheer.detail-embedded-post only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'variant'].includes(key))) {
      throw new Error('cheer.detail-embedded-post only supports variant and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const variant = resolveDeclaredVariant<'repost-banner' | 'simple-deleted'>(context, 'variant', {
      'repost-banner': 'repost-banner',
      'simple-deleted': 'simple-deleted',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const detailAccent = variant === 'simple-deleted' ? '#17365d' : '#2b8a6e';
    const originalEmbeddedPost: EmbeddedPost | null = data === 'empty'
      ? null
      : {
          id: 901,
          teamId: 'lg',
          teamColor: detailAccent,
          postType: 'NORMAL',
          content: data === 'long-korean'
            ? '모바일 상세 화면에서도 인용된 원문의 긴 한국어 문장이 카드와 작성자 영역을 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
            : data === 'unbroken-token'
              ? `EMBEDDED-POST-${'UNBROKEN'.repeat(24)}`
              : '인용된 원문을 상세 화면에서 확인합니다.',
          author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
          authorHandle: '@visual-qa-fan',
          createdAt: '2026-09-19T03:00:00.000Z',
          imageUrls: [],
          deleted: variant === 'simple-deleted',
          likeCount: 12,
          commentCount: 3,
          repostCount: 2,
        };

    return {
      props: {
        detailAccent,
        isQuoteRepost: variant === 'repost-banner',
        isSimpleRepost: variant === 'simple-deleted',
        originalEmbeddedPost,
        primaryBorderStyle: { borderColor: `${detailAccent}29` },
        surfaceTintStyle: { backgroundColor: `${detailAccent}0b` },
        variant,
      },
      captureSelector: '[data-vqa-harness-surface]',
      initialPathname: '/cheer/901',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'cheer.theme-control': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== 'system'
      && context.interactionTargetId !== 'light'
      && context.interactionTargetId !== 'dark'
    ) {
      throw new Error(`지원하지 않는 Visual QA cheer theme target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const preference = resolveDeclaredVariant<'dark' | 'light' | 'system'>(context, 'preference', {
      dark: 'dark',
      light: 'light',
      system: 'system',
    });
    const resolvedTheme = resolveDeclaredVariant<'dark' | 'light'>(context, 'resolved-theme', {
      dark: 'dark',
      light: 'light',
    });
    const compact = resolveDeclaredVariant(context, 'density', {
      compact: true,
      regular: false,
    });
    const accentColor = resolveDeclaredVariant(context, 'accent', {
      bright: '#ffcc00',
      dark: '#1a1a4e',
    });
    return {
      props: {
        accentColor,
        compact,
        onThemeChangeOverride: () => {},
        themeStateOverride: {
          resolvedTheme,
          systemTheme: resolvedTheme,
          theme: preference,
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-[var(--cheer-page-bg)] p-4 shadow-none',
      theme: resolvedTheme,
    };
  },
  'cheer.wrapper': (context) => {
    if (context.componentId !== CHEER_WRAPPER_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('cheer.wrapper only supports its declared phase variant');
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
        captureSelector: '[data-testid="cheer-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'cheer-wrapper-runtime-probe',
          },
          'CheerRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="cheer-wrapper-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'cheer.runtime': (context) => {
    if (context.componentId !== CHEER_RUNTIME_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['surface', 'theme'].includes(key))) {
      throw new Error('cheer.runtime only supports its declared data, permissions, interaction, system, surface, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const permission = requireStateValueFromMap<'anonymous' | 'user'>(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'default' | 'focus-visible' | 'submit' | 'tab-change'>(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      submit: 'submit',
      'tab-change': 'tab-change',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const surface = resolveDeclaredVariant<'feed' | 'live' | 'search'>(context, 'surface', {
      feed: 'feed',
      live: 'live',
      search: 'search',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('cheer.runtime default state does not accept interaction targets');
    }
    const targetByInteraction = {
      'focus-visible': 'search-input',
      'tab-change': 'popular-tab',
      submit: 'bottom-write',
    } as const;
    if (interaction !== 'default' && target !== targetByInteraction[interaction]) {
      throw new Error(`cheer.runtime expected ${targetByInteraction[interaction]} target, received ${target ?? '<missing>'}`);
    }

    const childData = data === 'maximum-supported'
      ? 'long-korean'
      : data === 'single' ? 'populated' : data;
    const feedData = system === 'loading'
      ? 'loading'
      : system === 'error-503' || system === 'manual-required'
        ? 'error-503'
        : childData === 'empty'
          ? 'empty'
          : childData;
    const composerData = childData === 'empty' ? 'empty' : childData === 'long-korean' ? 'long-korean' : 'populated';
    const sidebarData = system === 'loading'
      ? 'loading'
      : system === 'error-503' || system === 'manual-required'
        ? 'error-503'
        : childData;
    const liveData = system === 'loading'
      ? 'loading'
      : system === 'error-503' || system === 'manual-required'
        ? 'error-503'
        : childData;
    const eventValue = target ?? 'interaction';
    const emit = (value: string) => emitVisualQaInteraction(CHEER_RUNTIME_INTERACTION_EVENT, {
      value: `${eventValue}:${value}`,
    });
    const composerChild = cheerStateAdapters['cheer.composer-runtime']({
      componentId: 'src/components/cheer/CheerComposerRuntime.tsx#CheerComposerRuntime',
      states: {
        data: composerData,
        permissions: permission,
        interactions: 'default',
        system: 'online',
      },
      variants: { feed: 'all', theme },
    });
    const feedChild = cheerStateAdapters['cheer.feed-runtime']({
      componentId: 'src/components/cheer/CheerFeedRuntimeContent.tsx#CheerFeedRuntimeContent',
      states: {
        data: feedData,
        permissions: permission,
        interactions: 'default',
        system: 'online',
      },
      variants: { feedTab: 'all', theme },
    });
    const sidebarChild = cheerStateAdapters['cheer.sidebar-panels']({
      componentId: 'src/components/cheer/CheerSidebarPanels.tsx#CheerSidebarPanels',
      states: {
        data: sidebarData,
        interactions: 'default',
        system: 'online',
      },
      variants: { team: permission === 'user' ? 'selected' : 'all', theme },
    });
    const liveChild = cheerStateAdapters['cheer.live-panel']({
      componentId: 'src/components/cheer/CheerLivePanel.tsx#CheerLivePanel',
      states: {
        data: liveData,
        interactions: 'default',
        system: 'online',
      },
      variants: { team: permission === 'user' ? 'green' : 'navy', theme },
    });
    const composerOverride = composerChild.props.visualQaStateOverride as CheerComposerRuntimeVisualQaStateOverride;
    const feedOverride = feedChild.props.visualQaStateOverride as CheerFeedRuntimeContentVisualQaStateOverride;
    const sidebarOverride = sidebarChild.props.visualQaStateOverride as CheerSidebarPanelsVisualQaStateOverride;
    const liveOverride = liveChild.props.visualQaStateOverride as CheerLivePanelVisualQaStateOverride;
    const isAuthenticated = permission === 'user';
    const isMetadataError = system === 'error-503' || system === 'manual-required';
    const visualQaStateOverride: CheerRuntimeVisualQaStateOverride = {
      authUserEmail: isAuthenticated ? 'visual-qa-cheer-runtime@example.com' : null,
      authUserFavoriteTeam: isAuthenticated ? 'LG' : null,
      authUserFavoriteTeamColor: '#2b8a6e',
      authUserHandle: isAuthenticated ? '@visual-qa-cheer-runtime' : null,
      authUserId: isAuthenticated ? 900040 : null,
      authUserName: isAuthenticated ? '응원 런타임 QA 사용자' : null,
      authUserProfileImageUrl: null,
      composer: {
        ...composerOverride,
        onSubmit: () => emit('composer-submit'),
      },
      feed: {
        ...feedOverride,
        onNewPostsClick: () => emit('new-posts'),
        onNextPage: () => emit('next-page'),
        onRetry: () => emit('feed-retry'),
      },
      isAuthLoading: system === 'loading',
      isLoggedIn: isAuthenticated,
      live: {
        ...liveOverride,
        onRetry: () => emit('live-retry'),
      },
      onInteraction: (value) => emit(value),
      shouldRenderFeedRuntime: true,
      shouldRenderSidebar: true,
      sidebar: {
        ...sidebarOverride,
        onRetryGames: () => emit('games-retry'),
      },
      teamMetadata: isAuthenticated
        ? {
            summary: data === 'long-korean' || data === 'maximum-supported'
              ? '모바일 화면에서 긴 한국어 팀 소개가 카드 경계를 넘지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.'
              : '응원 런타임 정합성 검증을 위한 로컬 팀 소개입니다.',
          }
        : null,
      teamMetadataState: system === 'loading' ? 'loading' : isMetadataError ? 'error' : 'ready',
    };
    return {
      props: { visualQaStateOverride },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHEER_RUNTIME_INTERACTION_EVENT,
        testId: 'visual-qa-cheer-runtime-interaction',
      }),
      captureSelector: '[data-testid="cheer-runtime-route"]',
      harnessAuthState: isAuthenticated
        ? {
            user: {
              id: 900040,
              email: 'visual-qa-cheer-runtime@example.com',
              name: '응원 런타임 QA 사용자',
              handle: 'visual-qa-cheer-runtime',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#2b8a6e',
              role: 'ROLE_USER',
              profileImageUrl: null,
              provider: 'LOCAL',
              bio: 'Visual QA deterministic cheer runtime fixture',
              cheerPoints: 100,
              hasPassword: true,
            },
          }
        : { user: null },
      initialPathname: surface === 'live'
        ? '/cheer?tab=live'
        : surface === 'search' ? '/cheer?q=LG' : '/cheer',
      surfaceClassName: 'block min-h-[844px] w-screen max-w-none -mx-6 overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'cheer.detail': (context) => {
    if (context.componentId !== CHEER_DETAIL_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.detail only supports its declared data, permissions, interaction, system, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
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
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction !== 'default' || context.interactionTargetId !== undefined) {
      throw new Error('cheer.detail only exposes its default interaction state');
    }
    const contentFixture = data === 'empty'
      ? null
      : cheerStateAdapters['cheer.detail-content']({
          componentId: 'src/components/cheer/CheerDetailContent.tsx#CheerDetailContent',
          states: {
            data: data === 'single' ? 'single' : data,
            permissions: permission,
            interactions: 'default',
          },
          variants: {
            menu: 'closed',
            overlay: 'closed',
            post: 'normal',
            replies: 'coming-soon',
            theme,
          },
        });
    const visualQaStateOverride: CheerDetailVisualQaStateOverride = {
      selectedPost: system === 'idle' && contentFixture
        ? contentFixture.props.selectedPost as CheerPost
        : null,
      loading: system === 'loading',
      error: system === 'error-503' || system === 'manual-required'
        ? new Error('Visual QA local cheer detail fixture is unavailable')
        : null,
      isLoggedIn: permission === 'user',
      authUserId: permission === 'user' ? 900020 : null,
      authUserEmail: permission === 'user' ? 'visual-qa-detail@example.com' : null,
      authUserName: permission === 'user' ? '비주얼 QA 사용자' : null,
      authUserHandle: permission === 'user' ? '@visual-qa-user' : null,
      authUserProfileImageUrl: null,
    };
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="cheer-detail-route"]',
      harnessAuthState: permission === 'user'
        ? {
            user: {
              id: 900020,
              email: 'visual-qa-detail@example.com',
              name: '비주얼 QA 사용자',
              handle: 'visual-qa-user',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#2b8a6e',
              role: 'ROLE_USER',
              profileImageUrl: null,
              provider: 'LOCAL',
              bio: 'Visual QA deterministic cheer detail fixture',
              cheerPoints: 100,
              hasPassword: true,
            },
          }
        : { user: null },
      initialPathname: '/cheer/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.detail-page': (context) => {
    if (context.componentId !== CHEER_DETAIL_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('cheer.detail-page only supports its declared phase variant');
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
        captureSelector: '[data-testid="cheer-detail-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'cheer-detail-page-runtime-probe',
          },
          'CheerDetailRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="cheer-detail-page-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'cheer.edit': (context) => {
    if (context.componentId !== CHEER_EDIT_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('cheer.edit only supports its declared data, permissions, interaction, system, and theme axes');
    }
    const data = requireStateValueFromMap<'broken-image' | 'empty' | 'long-korean' | 'maximum-supported' | 'single'>(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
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
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    if (interaction !== 'default' || context.interactionTargetId !== undefined) {
      throw new Error('cheer.edit only exposes its default interaction state');
    }
    if (data === 'empty' && system === 'idle') {
      throw new Error('cheer.edit empty data requires a loading or unavailable system state');
    }

    const isUnavailable = system === 'error-503' || system === 'manual-required';
    const isAuthenticated = permission === 'user';
    const contentFixture = data === 'empty'
      ? null
      : cheerStateAdapters['cheer.detail-content']({
          componentId: 'src/components/cheer/CheerDetailContent.tsx#CheerDetailContent',
          states: {
            data: data === 'single' || data === 'broken-image' ? 'single' : data,
            permissions: permission,
            interactions: 'default',
          },
          variants: {
            menu: 'closed',
            overlay: 'closed',
            post: isAuthenticated ? 'owner' : 'normal',
            replies: 'coming-soon',
            theme,
          },
        });
    const post = system === 'idle' && contentFixture
      ? contentFixture.props.selectedPost as CheerPost
      : null;
    const visualQaStateOverride: CheerEditVisualQaStateOverride = {
      postId: 904,
      favoriteTeam: isAuthenticated ? 'LG' : null,
      post,
      isLoading: system === 'loading',
      isError: isUnavailable,
      hasAccess: isAuthenticated && post !== null,
      content: post?.content ?? '',
      existingImages: data === 'broken-image' ? [{
        id: 9101,
        storagePath: 'visual-qa/cheer-edit/broken-image.png',
        mimeType: 'image/png',
        bytes: 16,
        isThumbnail: false,
        url: 'data:image/png;base64,bm90LXZhbGlk',
      }] : [],
      newFilePreviews: [],
      deletingImageId: null,
      isDragging: false,
      isSubmitting: false,
      onSubmit: () => {},
      onCancel: () => {},
    };

    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="cheer-edit-route"]',
      harnessAuthState: isAuthenticated
        ? {
            user: {
              id: 900020,
              email: 'visual-qa-edit@example.com',
              name: '비주얼 QA 사용자',
              handle: 'visual-qa-user',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#2b8a6e',
              role: 'ROLE_USER',
              profileImageUrl: null,
              provider: 'LOCAL',
              bio: 'Visual QA deterministic cheer edit fixture',
              cheerPoints: 100,
              hasPassword: true,
            },
          }
        : { user: null },
      initialPathname: '/cheer/edit/904',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'cheer.edit-page': (context) => {
    if (context.componentId !== CHEER_EDIT_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('cheer.edit-page only supports its declared phase variant');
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
        captureSelector: '[data-testid="cheer-edit-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'cheer-edit-page-runtime-probe',
          },
          'CheerEditRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="cheer-edit-page-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'cheer-feed.empty': (context) => {
    requireStateValue(context, 'data', 'empty');
    return {
      props: {
        feedTab: resolveDeclaredVariant(context, 'feedTab', {
          all: 'all',
          popular: 'popular',
          following: 'following',
        }),
        teamColor: resolveDeclaredVariant(context, 'teamId', franchiseTeamColors),
        onWriteClick: () => {},
      },
    };
  },
  'cheer-feed.error': (context) => {
    requireStateValue(context, 'data', 'error-503');
    return { props: { onRetry: () => {} } };
  },
  'cheer-feed.login-required': (context) => {
    requireStateValue(context, 'permissions', 'anonymous');
    return {
      props: {
        teamColor: resolveDeclaredVariant(context, 'teamId', franchiseTeamColors),
        onRequireLogin: () => {},
      },
    };
  },
  'quote-repost.editor': (context) => {
    if (context.componentId !== 'src/components/cheer/QuoteRepostEditor.tsx#QuoteRepostEditor') {
      throw new Error('quote-repost.editor only supports QuoteRepostEditor');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('quote-repost.editor only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'transport'].includes(key))) {
      throw new Error('quote-repost.editor only supports theme and transport variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: '',
      'long-korean': '모바일 인용 리포스트 입력 영역에서 긴 한국어 의견이 자연스럽게 줄바꿈되고 원문 카드와 겹치지 않는지 확인합니다.'.repeat(3),
      'maximum-supported': 'Q'.repeat(500),
      single: '인용 리포스트 의견을 확인합니다.',
      'unbroken-token': `QUOTE-${'X'.repeat(520)}`,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    requireStateValue(context, 'permissions', 'user');
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const transport = resolveDeclaredVariant<'pending' | 'ready'>(context, 'transport', {
      pending: 'pending',
      ready: 'ready',
    });

    if (transport === 'pending' && interaction !== 'default') {
      throw new Error(`quote-repost.editor pending state only supports default interaction, received ${interaction}`);
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('quote-repost.editor default state does not accept interaction targets');
    }
    if (interaction === 'input' && data !== '') {
      throw new Error('quote-repost.editor input state requires empty data');
    }
    const targetIds = interaction === 'input'
      ? ['content']
      : interaction === 'focus-visible'
        ? data === '' ? ['cancel', 'content'] : ['cancel', 'content', 'submit']
        : data === '' ? ['cancel'] : ['cancel', 'submit'];
    if (interaction !== 'default' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`quote-repost.editor expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const post: CheerPost = {
      id: 905,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: '응원석 사용자',
      authorId: 902,
      authorHandle: '@visual-qa-original',
      authorTeamId: 'lg',
      content: '인용 리포스트 원문 카드의 모바일 줄바꿈과 여백을 확인하는 로컬 fixture입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 12,
      commentCount: 3,
      bookmarkCount: 2,
      repostCount: 1,
      views: 42,
      isHot: false,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };

    return {
      props: {
        isOpen: true,
        onClose: () => emitVisualQaInteraction(QUOTE_REPOST_EDITOR_INTERACTION_EVENT, { value: 'close' }),
        post,
        visualQaStateOverride: {
          content: data,
          isSubmitting: transport === 'pending',
          onConfirmClose: interaction === 'click' && context.interactionTargetId === 'cancel'
            ? () => true
            : undefined,
          onSubmit: interaction === 'click' && context.interactionTargetId === 'submit'
            ? () => emitVisualQaInteraction(QUOTE_REPOST_EDITOR_INTERACTION_EVENT, { value: 'submit' })
            : undefined,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: QUOTE_REPOST_EDITOR_INTERACTION_EVENT,
        testId: 'visual-qa-quote-repost-editor-interaction',
      }),
      captureSelector: '[data-testid="quote-repost-editor"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-quote@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'embedded-post': (context) => {
    if (context.componentId !== 'src/components/cheer/EmbeddedPost.tsx#EmbeddedPost') {
      throw new Error('embedded-post only supports EmbeddedPost');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('embedded-post only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['post', 'variant', 'theme'].includes(key))) {
      throw new Error('embedded-post only supports post, variant, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const postState = resolveDeclaredVariant<'active' | 'deleted'>(context, 'post', {
      active: 'active',
      deleted: 'deleted',
    });
    const linkedContentVariant = resolveDeclaredVariant<'compact' | 'detail'>(context, 'variant', {
      compact: 'compact',
      detail: 'detail',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('embedded-post default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'embedded-post') {
      throw new Error(`embedded-post expected embedded-post target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && postState === 'deleted') {
      throw new Error('embedded-post click target requires an active post');
    }
    const content = data === 'empty'
      ? ''
      : data === 'long-korean'
        ? '모바일 상세 화면에서도 인용된 원문의 긴 한국어 문장이 카드와 작성자 영역을 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
        : data === 'maximum-supported'
          ? '최대 지원 길이의 임베디드 게시글 미리보기 '.repeat(24)
          : data === 'unbroken-token'
            ? `EMBEDDED-POST-${'UNBROKEN'.repeat(24)}`
            : '인용된 원문을 상세 화면에서 확인합니다.';
    const postType: EmbeddedPost['postType'] = data === 'long-korean'
      ? 'CHECKIN'
      : data === 'unbroken-token'
        ? 'RECRUITMENT'
        : data === 'maximum-supported'
          ? 'NOTICE'
          : 'NORMAL';
    const post: EmbeddedPost = {
      id: 902,
      teamId: 'LG',
      teamColor: '#2d5f4f',
      postType,
      content,
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorHandle: '@visual-qa-fan',
      createdAt: '2026-09-19T03:00:00.000Z',
      imageUrls: [],
      deleted: postState === 'deleted',
      likeCount: 12,
      commentCount: 3,
      repostCount: 2,
    };
    const interactive = interaction === 'click' && postState === 'active';
    return {
      props: {
        linkedContentVariant,
        onClick: interactive
          ? () => emitVisualQaInteraction(EMBEDDED_POST_INTERACTION_EVENT, { value: 'embedded-post-clicked' })
          : undefined,
        post,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: EMBEDDED_POST_INTERACTION_EVENT,
        testId: 'visual-qa-embedded-post-interaction',
      }),
      captureSelector: postState === 'active' ? '[data-testid="cheer-embedded-post"]' : undefined,
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'rolling.number': (context) => {
    const value = requireStateValueFromMap(context, 'data', rollingNumberValues);
    const phase = resolveDeclaredVariant(context, 'phase', {
      stable: 'stable',
      increase: 'increase',
      decrease: 'decrease',
    });
    if (value === Number.MAX_SAFE_INTEGER && phase === 'decrease') {
      throw new Error('지원하지 않는 Visual QA state/variant 조합: maximum-supported/decrease');
    }
    return {
      props: {
        value,
        transitionPreview: phase === 'stable'
          ? undefined
          : {
            from: phase === 'increase' ? value - 1 : value + 1,
            progress: 0.5,
          },
      },
      captureSelector: '[data-testid="rolling-number"]',
      surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden p-4',
    };
  },
};