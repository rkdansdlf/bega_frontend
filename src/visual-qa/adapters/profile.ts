import { createElement } from 'react';
import {
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  resolvePredictionRuntimeBoundary,
} from './shared';

const USER_PROFILE_PAGE_COMPONENT_ID = 'src/components/profile/UserProfilePage.tsx#UserProfilePage';

export const profileStateAdapters: Record<string, ComponentStateAdapter> = {
  'profile.page': (context) => {
    if (context.componentId !== USER_PROFILE_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('profile.page only supports its declared phase and theme variants');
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
        captureSelector: '[data-testid="user-profile-route-loading"]',
        initialPathname: '/profile/@visual-qa-profile',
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
            'data-testid': 'user-profile-page-runtime-probe',
          },
          'UserProfileRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="user-profile-page-runtime-probe"]',
      initialPathname: '/profile/@visual-qa-profile',
      surfaceClassName,
      theme,
    };
  },
  'profile.user-list-modal': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserListModal.tsx#UserListModal',
    'profile.user-list-modal',
    'user-list-modal-fallback',
    'user-list-modal-probe',
    '팔로워 목록을 불러오는 중입니다.',
    'UserListModal 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile-modal': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfileModal.tsx#UserProfileModal',
    'profile.user-profile-modal',
    'user-profile-modal-fallback',
    'user-profile-modal-probe',
    '사용자 프로필을 불러오는 중입니다.',
    'UserProfileModal 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfile.tsx#UserProfile',
    'profile.user-profile',
    'user-profile-fallback',
    'user-profile-probe',
    '사용자 프로필을 불러오는 중입니다.',
    'UserProfile 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile-activity-strip': (context) => {
    if (context.componentId !== 'src/components/profile/UserProfileActivityStrip.tsx#UserProfileActivityStrip') {
      throw new Error('profile.user-profile-activity-strip only supports UserProfileActivityStrip');
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMax = context.states.data === 'maximum-supported';
    return {
      props: {
        handle: '@visual-qa-fan',
        initialSummary: {
          activityTier: isMax ? '열혈 직관러' : '응원 루키',
          cheerPostCount: isMax ? 142 : 1,
          diaryCount: isMax ? 38 : 0,
          favoriteTeamId: 'LG',
          favoriteTeamName: 'LG 트윈스',
          handle: '@visual-qa-fan',
          mateHostedCount: isMax ? 12 : 0,
          mateJoinedCount: isMax ? 18 : 0,
          totalMateCount: isMax ? 30 : 0,
        },
      },
      captureSelector: '[data-testid="user-profile-activity-strip"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'profile.user-profile-posts-section': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfilePostsSection.tsx#UserProfilePostsSection',
    'profile.user-profile-posts-section',
    'user-profile-posts-section-fallback',
    'user-profile-posts-section-probe',
    '게시글을 불러오는 중입니다.',
    'UserProfilePostsSection 위임 경계가 준비되었습니다.',
  ),
  'profile.block-button': (context) => {
    if (context.componentId !== 'src/components/profile/BlockButton.tsx#BlockButton') {
      throw new Error('profile.block-button only supports BlockButton');
    }
    const relation = resolveDeclaredVariant(context, 'relation', {
      blocked: 'blocked',
      unblocked: 'unblocked',
    });
    const size = resolveDeclaredVariant<'sm' | 'default' | 'lg'>(context, 'size', {
      default: 'default',
      lg: 'lg',
      sm: 'sm',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = context.states.interactions ?? 'default';
    if (!['default', 'selected'].includes(interaction)) {
      throw new Error(`지원하지 않는 Visual QA profile.block-button interaction: ${interaction}`);
    }

    return {
      props: {
        handle: 'visualqa-target',
        initialBlocked: relation === 'blocked',
        onBlockChange: () => {},
        size,
        userName: '비주얼 QA 대상',
        variant: 'ghost',
        visualQaToggleBlock: async () => ({
          blocked: relation !== 'blocked',
          blockedCount: relation === 'blocked' ? 0 : 1,
        }),
      },
      captureSelector: '[data-vqa-harness-surface]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-profile@example.com',
          handle: 'visualqa-viewer',
          id: 900010,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
  'profile.follow-button': (context) => {
    if (context.componentId !== 'src/components/profile/FollowButton.tsx#FollowButton') {
      throw new Error('profile.follow-button only supports FollowButton');
    }
    const relation = resolveDeclaredVariant(context, 'relation', {
      available: 'available',
      following: 'following',
      'following-static': 'following-static',
    });
    const size = resolveDeclaredVariant<'sm' | 'default' | 'lg'>(context, 'size', {
      default: 'default',
      lg: 'lg',
      sm: 'sm',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = context.states.interactions ?? 'default';
    if (!['default', 'selected'].includes(interaction)) {
      throw new Error(`지원하지 않는 Visual QA profile.follow-button interaction: ${interaction}`);
    }
    const initialFollowing = relation !== 'available';
    const initialNotify = relation === 'following';

    return {
      props: {
        handle: 'visualqa-target',
        initialFollowing,
        initialNotify,
        onFollowChange: () => {},
        showNotifyOption: relation !== 'following-static',
        size,
        visualQaFollowToggle: async () => ({
          followerCount: initialFollowing ? 124 : 125,
          following: !initialFollowing,
          followingCount: 37,
          notifyNewPosts: false,
        }),
        visualQaNotifyToggle: async () => ({
          followerCount: 125,
          following: true,
          followingCount: 37,
          notifyNewPosts: !initialNotify,
        }),
      },
      captureSelector: '[data-vqa-harness-surface]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-profile@example.com',
          handle: 'visualqa-viewer',
          id: 900010,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
};
