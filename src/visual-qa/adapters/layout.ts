import { createElement, type ReactNode } from 'react';
import {
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  visualQaNotificationNow,
  visualQaNotificationData,
  VisualQaToastSeed,
} from './shared';

function VisualQaAuthenticatedLayoutNullRuntime() {
  return null;
}

function VisualQaAuthenticatedLayoutChatBot({ autoOpen }: { autoOpen?: boolean }) {
  return createElement(
    'div',
    {
      className: 'fixed inset-0 z-[9999] flex min-h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-border bg-background text-foreground',
      'data-testid': 'authenticated-layout-chatbot-stub',
      role: 'dialog',
      'aria-label': '인증 레이아웃 챗봇 상태',
    },
    createElement(
      'header',
      { className: 'flex min-w-0 items-center justify-between gap-3 bg-primary p-4 text-white' },
      createElement(
        'div',
        { className: 'min-w-0' },
        createElement('p', { className: 'truncate text-base font-bold' }, '야구 가이드 BEGA'),
        createElement('p', { className: 'text-sm text-white/80' }, '인증 레이아웃에서 자동으로 열림'),
      ),
      createElement(
        'span',
        { className: 'inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/30 px-3 text-sm font-semibold' },
        'Beta',
      ),
    ),
    createElement(
      'div',
      { className: 'flex min-h-0 flex-1 items-center justify-center p-4' },
      createElement(
        'div',
        { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
        autoOpen
          ? '챗봇 요청 상태가 열림으로 전달되어 모바일 전체 화면 패널을 준비했습니다.'
          : '챗봇 요청 상태가 닫힘입니다.',
      ),
    ),
  );
}

function VisualQaAuthenticatedLayoutLauncher({
  className,
  onClick,
  testId,
}: {
  className?: string;
  onClick: () => void;
  testId?: string;
}) {
  return createElement(
    'button',
    {
      'aria-label': '챗봇 열기',
      className: `fixed z-[9999] h-12 w-12 rounded-full bg-green-900 text-white ${className ?? ''}`,
      'data-testid': testId,
      onClick,
      type: 'button',
    },
    'BEGA',
  );
}

function VisualQaLayoutPublicNavbar() {
  return createElement(
    'header',
    {
      className: 'relative z-[60] px-3 py-2',
      'data-testid': 'visual-qa-layout-public-navbar',
    },
    createElement(
      'div',
      { className: 'flex h-12 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3 shadow-sm' },
      createElement(
        'span',
        { className: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-white' },
        'B',
      ),
      createElement('strong', { className: 'min-w-0 flex-1 truncate text-primary' }, 'BEGA'),
      createElement('span', { className: 'shrink-0 text-xs text-muted-foreground' }, '공개'),
    ),
  );
}

function VisualQaLayoutNavbar() {
  return createElement(
    'header',
    {
      className: 'relative z-[60] px-3 py-2',
      'data-testid': 'visual-qa-layout-navbar',
    },
    createElement(
      'div',
      { className: 'flex h-12 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3 shadow-sm' },
      createElement(
        'span',
        { className: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-white' },
        'B',
      ),
      createElement('strong', { className: 'min-w-0 flex-1 truncate text-primary' }, 'BEGA'),
      createElement('span', { className: 'shrink-0 text-xs text-muted-foreground' }, '로그인'),
    ),
  );
}

function VisualQaLayoutChrome() {
  return createElement(
    'span',
    {
      className: 'sr-only',
      'data-testid': 'visual-qa-layout-chat-chrome',
    },
    '인증 레이아웃 크롬 마운트',
  );
}

export const layoutStateAdapters: Record<string, ComponentStateAdapter> = {
  'navbar.notification-controls': (context) => {
    const unreadCountOverride = requireStateValueFromMap(context, 'data', {
      negative: -1,
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== undefined
      && context.interactionTargetId !== 'trigger'
    ) {
      throw new Error(`지원하지 않는 Visual QA notification trigger target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const openOverride = resolveDeclaredVariant(context, 'disclosure', {
      closed: false,
      open: true,
    });
    const panelProps = resolveDeclaredVariant(context, 'panel', {
      'resolved-empty': {
        notificationPanelPropsOverride: {
          browserPermissionOverride: 'granted',
          isLoggedInOverride: true,
          notificationsOverride: visualQaNotificationData.empty,
          nowOverride: visualQaNotificationNow,
        },
      },
      'resolved-long-korean': {
        notificationPanelPropsOverride: {
          browserPermissionOverride: 'default',
          isLoggedInOverride: true,
          notificationsOverride: visualQaNotificationData['long-korean'],
          nowOverride: visualQaNotificationNow,
        },
      },
      loading: {
        panelContentOverride: createElement(
          'div',
          {
            className: 'flex min-h-[300px] items-center justify-center px-4 text-center text-body text-muted-foreground',
            'data-testid': 'navbar-notification-panel-fallback',
          },
          '알림을 불러오는 중...',
        ),
      },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        buttonClassName: 'rounded-full bg-muted text-foreground',
        onOpenChangeOverride: () => {},
        openOverride,
        ...panelProps,
        unreadCountOverride,
      },
      captureSelector: openOverride
        ? '[data-testid="navbar-notification-popover"]'
        : '[data-testid="navbar-notification-trigger"]',
      surfaceClassName: 'relative flex min-h-[720px] w-[320px] max-w-none items-start justify-end overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'navbar.shell': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '모바일 내비게이션 계정 카드에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `NAVBAR-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-navbar-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: { isLoggedIn: false, userRole: undefined },
      user: { isLoggedIn: true, userRole: 'ROLE_USER' },
      admin: { isLoggedIn: true, userRole: 'ROLE_ADMIN' },
      'super-admin': { isLoggedIn: true, userRole: 'ROLE_SUPER_ADMIN' },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const shell = resolveDeclaredVariant(context, 'shell', {
      authenticated: 'authenticated',
      public: 'public',
    });
    const menu = resolveDeclaredVariant(context, 'menu', {
      closed: 'closed',
      entering: 'entering',
      exiting: 'exiting',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': 'cheer-deferred',
      mate: 'mate',
      prediction: 'prediction',
      regular: 'regular',
      stadium: 'stadium',
    });
    const unreadValues = {
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    };
    const chatUnreadCount = resolveDeclaredVariant(context, 'chat-unread', unreadValues);
    const dmUnreadCount = resolveDeclaredVariant(context, 'dm-unread', unreadValues);
    const scroll = resolveDeclaredVariant(context, 'scroll', {
      scrolled: { compactProgress: 1, fastCompactProgress: 1, shrinkProgress: 1 },
      top: { compactProgress: 0, fastCompactProgress: 0, shrinkProgress: 0 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const menuState = {
      closed: {
        isMenuOpen: false,
        isMobileMenuMounted: false,
        isMobileMenuVisible: false,
      },
      entering: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      exiting: {
        isMenuOpen: false,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      open: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: true,
      },
    }[menu];
    const isTransition = menu === 'entering' || menu === 'exiting';
    const dataIsVisible = permission.isLoggedIn && menu === 'open';
    const chatUnreadIsVisible = shell === 'authenticated'
      && permission.isLoggedIn
      && (menu === 'open' || (menu === 'closed' && route !== 'cheer-deferred'));
    const dmUnreadIsVisible = shell === 'authenticated'
      && permission.isLoggedIn
      && menu === 'closed';
    const interactionIsCanonical = interaction === 'default' || (
      context.states.data === 'single'
      && chatUnreadCount === 0
      && dmUnreadCount === 0
      && !isTransition
      && context.variants.scroll === 'top'
    );
    const transitionIsCanonical = !isTransition || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && shell === 'authenticated'
      && route === 'regular'
      && chatUnreadCount === 0
      && dmUnreadCount === 0
      && context.variants.scroll === 'top'
    );
    if (
      (!dataIsVisible && context.states.data !== 'single')
      || (!chatUnreadIsVisible && chatUnreadCount !== 0)
      || (!dmUnreadIsVisible && dmUnreadCount !== 0)
      || !interactionIsCanonical
      || !transitionIsCanonical
    ) {
      throw new Error(
        `지원하지 않는 Visual QA navbar state: ${context.states.data}:${context.states.permissions}:${interaction}:${shell}:${menu}:${route}:${context.variants['chat-unread']}:${context.variants['dm-unread']}:${context.variants.scroll}`,
      );
    }
    const pathname = route === 'cheer-deferred'
      ? '/cheer'
      : route === 'mate'
        ? '/mate'
        : route === 'prediction'
          ? '/prediction'
          : route === 'stadium'
            ? '/stadium'
            : '/mypage';
    return {
      props: {
        authenticatedShell: shell === 'authenticated',
        visualQaStateOverride: {
          chatUnreadCount,
          compactProgress: scroll.compactProgress,
          dmUnreadCount,
          fastCompactProgress: scroll.fastCompactProgress,
          isDesktop: false,
          isLoggedIn: permission.isLoggedIn,
          ...menuState,
          notificationUnreadCount: shell === 'authenticated' ? 100 : 0,
          shrinkProgress: scroll.shrinkProgress,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
          viewportFitProgress: 1,
        },
      },
      initialPathname: pathname,
      surfaceClassName: 'fixed inset-0 z-[100] block h-[844px] min-h-[844px] w-[320px] max-w-none overflow-hidden rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.shell': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 모바일 내비게이션 계정 카드에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-NAVBAR-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-navbar-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: {
        isLoggedIn: false,
        userRole: undefined,
      },
      user: {
        isLoggedIn: true,
        userRole: 'ROLE_USER',
      },
      admin: {
        isLoggedIn: true,
        userRole: 'ROLE_ADMIN',
      },
      'super-admin': {
        isLoggedIn: true,
        userRole: 'ROLE_SUPER_ADMIN',
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const menu = resolveDeclaredVariant(context, 'menu', {
      closed: 'closed',
      entering: 'entering',
      exiting: 'exiting',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': 'cheer-deferred',
      home: 'home',
      mate: 'mate',
      prediction: 'prediction',
      'public-standard': 'public-standard',
      stadium: 'stadium',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const unreadValues = {
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    };
    const dmUnreadCount = resolveDeclaredVariant(context, 'dm-unread', unreadValues);
    const notificationUnreadCount = resolveDeclaredVariant(
      context,
      'notification-unread',
      unreadValues,
    );
    const scroll = resolveDeclaredVariant(context, 'scroll', {
      scrolled: { compactProgress: 1, fastCompactProgress: 1, shrinkProgress: 1 },
      top: { compactProgress: 0, fastCompactProgress: 0, shrinkProgress: 0 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const menuState = {
      closed: {
        isMenuOpen: false,
        isMobileMenuMounted: false,
        isMobileMenuVisible: false,
      },
      entering: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      exiting: {
        isMenuOpen: false,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      open: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: true,
      },
    }[menu];
    const isTransition = menu === 'entering' || menu === 'exiting';
    const isLoggedInPermission = permission.isLoggedIn;
    const dataIsVisible = isLoggedInPermission && menu === 'open';
    const unreadIsVisible = isLoggedInPermission && menu === 'closed';
    const interactionIsCanonical = interaction === 'default' || (
      context.states.data === 'single'
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
      && !isTransition
      && context.variants.scroll === 'top'
    );
    const transitionIsCanonical = !isTransition || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && route === 'home'
      && !isAuthBootstrapPending
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
      && context.variants.scroll === 'top'
    );
    const scrolledIsCanonical = context.variants.scroll !== 'scrolled' || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && menu === 'closed'
      && route === 'home'
      && !isAuthBootstrapPending
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
    );
    if (
      (!dataIsVisible && context.states.data !== 'single')
      || (!unreadIsVisible && dmUnreadCount !== 0)
      || (!unreadIsVisible && notificationUnreadCount !== 0)
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || !interactionIsCanonical
      || !transitionIsCanonical
      || !scrolledIsCanonical
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public navbar state: ${context.states.data}:${context.states.permissions}:${interaction}:${menu}:${route}:${context.variants.auth}:${context.variants['notification-unread']}:${context.variants['dm-unread']}:${context.variants.scroll}`,
      );
    }
    const pathname = route === 'cheer-deferred'
      ? '/cheer'
      : route === 'home'
        ? '/home'
        : route === 'mate'
          ? '/mate'
          : route === 'prediction'
            ? '/prediction'
            : route === 'stadium'
              ? '/stadium'
              : '/terms';
    return {
      props: {
        visualQaStateOverride: {
          compactProgress: scroll.compactProgress,
          dmUnreadCount,
          fastCompactProgress: scroll.fastCompactProgress,
          isAuthBootstrapPending,
          isDesktop: false,
          isLoggedIn: permission.isLoggedIn,
          ...menuState,
          notificationUnreadCount,
          shrinkProgress: scroll.shrinkProgress,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
          viewportFitProgress: 1,
        },
      },
      captureSelector: menu === 'closed' ? undefined : '.mobile-menu-layer',
      initialPathname: pathname,
      surfaceClassName: 'fixed inset-0 z-[100] block h-[844px] min-h-[844px] w-[320px] max-w-none overflow-hidden rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.desktop-auth-controls': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 데스크톱 인증 컨트롤에서 말줄임되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-DESKTOP-AUTH-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-desktop-auth-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: { isLoggedIn: false, userRole: undefined },
      user: { isLoggedIn: true, userRole: 'ROLE_USER' },
      admin: { isLoggedIn: true, userRole: 'ROLE_ADMIN' },
      'super-admin': { isLoggedIn: true, userRole: 'ROLE_SUPER_ADMIN' },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const compactProgress = resolveDeclaredVariant(context, 'compact', {
      expanded: 0,
      compact: 1,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const allowedTargets = permission.isLoggedIn
      ? new Set([
          'profile',
          ...(permission.userRole === 'ROLE_USER' ? [] : ['admin']),
          'logout',
        ])
      : new Set(isAuthBootstrapPending ? [] : ['login']);
    if (
      (!permission.isLoggedIn && context.states.data !== 'single')
      || (interaction !== 'default' && context.states.data !== 'single')
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || (isAuthBootstrapPending && interaction !== 'default')
      || (!permission.isLoggedIn
        && !isAuthBootstrapPending
        && context.variants.compact !== 'expanded')
      || (interaction !== 'default' && !allowedTargets.has(context.interactionTargetId ?? ''))
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public desktop auth controls state: ${context.states.data}:${context.states.permissions}:${interaction}:${context.variants.auth}:${context.variants.compact}`,
      );
    }
    return {
      props: {
        compactProgress,
        isAuthBootstrapPending,
        visualQaStateOverride: {
          isLoggedIn: permission.isLoggedIn,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
        },
      },
      surfaceClassName: 'flex min-h-24 w-[320px] max-w-none flex-wrap items-center justify-center gap-2 overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'app.browser-shell': (context) => {
    requireStateValue(context, 'data', 'single');
    const theme = resolveDeclaredVariant(context, 'theme', {
      dark: 'dark' as const,
      light: 'light' as const,
    });
    return {
      props: {
        routerOverride: (children: ReactNode) => children,
        runtimeOverride: createElement(
          'div',
          {
            className: 'flex min-h-[844px] w-[320px] min-w-0 items-center justify-center bg-background p-4 text-foreground',
            'data-testid': 'app-browser-shell-runtime',
          },
          createElement(
            'div',
            { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
            '테마·라우터·문서 헤드 공급자 안에서 앱 브라우저 셸이 준비되었습니다.',
          ),
        ),
      },
      captureSelector: '[data-testid="app-browser-shell-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'app.layout': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '레이아웃 본문 콘텐츠입니다.',
      'long-korean': '공개·인증 레이아웃의 긴 한국어 본문이 모바일 내비게이션과 푸터 사이에서 잘리거나 화면 너비를 밀어내지 않고 자연스럽게 여러 줄로 표시되는지 확인합니다.',
      'unbroken-token': `LAYOUT-${'UNBROKEN'.repeat(36)}`,
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'authenticated-mate': 'authenticated-mate',
      'authenticated-regular': 'authenticated-regular',
      'public-home': 'public-home',
      'public-standard': 'public-standard',
    });
    const chromeStage = resolveDeclaredVariant(context, 'chrome-stage', {
      complete: 'complete',
      initial: 'initial',
      navigation: 'navigation',
    });
    const navbar = resolveDeclaredVariant(context, 'navbar', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const footer = resolveDeclaredVariant(context, 'footer', {
      hidden: 'hidden',
      loading: 'loading',
      resolved: 'resolved',
    });
    const chatChrome = resolveDeclaredVariant(context, 'chat-chrome', {
      absent: 'absent',
      loading: 'loading',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const authenticated = route === 'authenticated-regular' || route === 'authenticated-mate';
    const isPublicHome = route === 'public-home';
    const expectedPermission = authenticated ? 'user' : 'anonymous';
    const stageValue = chromeStage === 'initial' ? 0 : chromeStage === 'navigation' ? 1 : 2;
    const shouldMountChatChrome = authenticated || (isPublicHome && stageValue === 2);
    const chatChromeIsValid = shouldMountChatChrome
      ? chatChrome !== 'absent'
      : chatChrome === 'absent';
    const stageIsValid = isPublicHome || chromeStage === 'complete';
    const navbarIsValid = !isPublicHome || chromeStage !== 'initial' || navbar === 'fallback';
    if (
      permission !== expectedPermission
      || !stageIsValid
      || !navbarIsValid
      || !chatChromeIsValid
    ) {
      throw new Error(
        `지원하지 않는 Visual QA layout state: ${permission}:${route}:${chromeStage}:${navbar}:${footer}:${chatChrome}`,
      );
    }
    const isFooterRequested = footer !== 'hidden';
    const navbarRuntimePhase = navbar === 'fallback' ? 'loading' : 'resolved';
    const footerRuntimePhase = footer === 'loading' ? 'loading' : 'resolved';
    const chatChromeRuntimePhase = chatChrome === 'loading' ? 'loading' : 'resolved';
    const pathname = route === 'public-home'
      ? '/home'
      : route === 'public-standard'
        ? '/terms'
        : route === 'authenticated-mate'
          ? '/mate/visual-qa/apply'
          : '/mypage';
    const statusCopy = [
      permission === 'user' ? '권한: 로그인 사용자' : '권한: 익명 사용자',
      `경로: ${route}`,
      `공개 홈 크롬 단계: ${chromeStage}`,
      `내비게이션: ${navbar}`,
      `푸터: ${footer}`,
      `챗 크롬: ${chatChrome}`,
    ];
    return {
      props: {
        authenticated,
        visualQaOutletOverride: createElement(
          'section',
          {
            className: 'mx-4 mt-4 min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm [overflow-wrap:anywhere]',
            'data-testid': 'visual-qa-layout-outlet',
          },
          createElement('p', { className: 'font-bold' }, data),
          createElement(
            'div',
            { className: 'mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground' },
            ...statusCopy.map((copy) => createElement('p', { key: copy }, copy)),
          ),
        ),
        visualQaRuntimeOverrides: {
          authenticatedLayoutChrome: VisualQaLayoutChrome,
          navbar: VisualQaLayoutNavbar,
          publicNavbar: VisualQaLayoutPublicNavbar,
        },
        visualQaRuntimePhases: {
          authenticatedLayoutChrome: chatChromeRuntimePhase,
          footer: footerRuntimePhase,
          navbar: navbarRuntimePhase,
          publicNavbar: navbarRuntimePhase,
        },
        visualQaStateOverride: {
          isFooterRequested,
          publicHomeChromeReadyStage: stageValue,
        },
      },
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'app.shell-runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '앱 라우트와 세션 경계가 준비되었습니다.',
      'long-korean': '앱 라우트와 인증 세션 경계의 긴 운영 안내 문구가 모바일 화면에서도 카드 바깥으로 넘치지 않고 자연스럽게 여러 줄로 표시됩니다.',
      'unbroken-token': `APP-SHELL-${'UNBROKEN'.repeat(32)}`,
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant(context, 'theme', {
      dark: 'dark' as const,
      light: 'light' as const,
    });
    if (phase === 'fallback' && context.states.data !== 'single') {
      throw new Error(`지원하지 않는 Visual QA app-shell state: ${context.states.data}:${phase}`);
    }
    if (phase === 'fallback') {
      return {
        props: { phaseOverride: 'fallback' },
        captureSelector: '[data-vqa-harness-surface] main',
        surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
        theme,
      };
    }
    return {
      props: {
        phaseOverride: 'resolved',
        runtimeOverride: createElement(
          'main',
          {
            className: 'flex min-h-[844px] w-[320px] min-w-0 items-center justify-center bg-background p-4 text-foreground',
            'data-testid': 'app-shell-resolved',
          },
          createElement(
            'div',
            { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
            data,
          ),
        ),
      },
      captureSelector: '[data-testid="app-shell-resolved"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.dm-unread-badge': (context) => {
    const props = requireStateValueFromMap(context, 'data', {
      'boundary-maximum': { unreadCountOverride: 99 },
      empty: { unreadCountOverride: 0 },
      'error-503': { stateOverride: 'error' },
      loading: { stateOverride: 'loading' },
      overflow: { unreadCountOverride: 100 },
      single: { unreadCountOverride: 1 },
    });
    requireStateValue(context, 'permissions', 'user');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props,
      surfaceClassName: 'relative block h-11 w-11 overflow-visible rounded-full bg-muted p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.menu-panel': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 모바일 메뉴 계정 카드에서도 자연스럽게 두 줄 안에 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-MENU-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-navbar-menu-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: {
        isLoggedIn: false,
        userRole: undefined,
      },
      user: {
        isLoggedIn: true,
        userRole: 'ROLE_USER',
      },
      admin: {
        isLoggedIn: true,
        userRole: 'ROLE_ADMIN',
      },
      'super-admin': {
        isLoggedIn: true,
        userRole: 'ROLE_SUPER_ADMIN',
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const pathname = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': '/cheer',
      home: '/home',
      mate: '/mate',
      prediction: '/prediction',
      stadium: '/stadium',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (
      (!permission.isLoggedIn && context.states.data !== 'single')
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || (interaction !== 'default' && context.states.data !== 'single')
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public navbar menu panel state: ${context.states.data}:${context.states.permissions}:${interaction}:${context.variants.auth}`,
      );
    }
    return {
      props: {
        isAuthBootstrapPending,
        onClose: () => undefined,
        prefetchPredictionPage: () => undefined,
        visualQaStateOverride: {
          isLoggedIn: permission.isLoggedIn,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
        },
      },
      initialPathname: pathname,
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'layout.footer': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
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
  'authenticated-layout.chrome': (context) => {
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const chatbot = resolveDeclaredVariant(context, 'chatbot', {
      launcher: 'launcher',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'mate-action': 'mate-action',
      regular: 'regular',
    });
    if (chatbot === 'open' && route === 'mate-action') {
      throw new Error(`지원하지 않는 Visual QA authenticated-layout state: ${chatbot}:${route}`);
    }
    const enableAuthenticatedServices = permission === 'user';
    const isChatBotRequestedOverride = chatbot === 'open';
    const pathname = route === 'mate-action' ? '/mate/visual-qa/apply' : '/home';
    const toasterMounted = enableAuthenticatedServices || isChatBotRequestedOverride;
    const statusCopy = [
      permission === 'user' ? '인증 서비스: 사용' : '인증 서비스: 사용 안 함',
      toasterMounted ? '전역 알림: 마운트' : '전역 알림: 미마운트',
      enableAuthenticatedServices ? '실시간 알림: 마운트' : '실시간 알림: 미마운트',
      chatbot === 'open' ? '챗봇: 열림' : '모바일 런처: 숨김',
      route === 'mate-action' ? 'Mate 하단 액션 간격 적용' : '기본 안전 영역 간격 적용',
    ];
    return {
      props: {
        enableAuthenticatedServices,
        isChatBotRequestedOverride,
        runtimeOverrides: {
          authenticatedLayoutToaster: VisualQaAuthenticatedLayoutNullRuntime,
          authenticatedNotificationSocketBridge: VisualQaAuthenticatedLayoutNullRuntime,
          chatBot: VisualQaAuthenticatedLayoutChatBot,
          chatBotFloatingButton: VisualQaAuthenticatedLayoutLauncher,
        },
      },
      captureSelector: chatbot === 'open'
        ? '[data-testid="authenticated-layout-chatbot-stub"]'
        : '[data-testid="authenticated-layout-chrome-state"]',
      companion: createElement(
        'div',
        {
          className: 'mx-4 mt-4 min-w-0 max-w-[272px] break-words rounded-2xl border border-border bg-card p-4 text-sm text-foreground shadow-sm [overflow-wrap:anywhere]',
          'data-testid': 'authenticated-layout-chrome-state',
          role: 'status',
        },
        ...statusCopy.map((copy) => createElement('p', { className: 'mt-1 first:mt-0', key: copy }, copy)),
      ),
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
    };
  },
  'authenticated-layout.toaster': (context) => {
    requireStateValue(context, 'data', 'single');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      captureSelector: '.toaster',
      companion: createElement(VisualQaToastSeed, {
        count: 1,
        description: '인증 레이아웃 전역 알림 경계가 모바일 안전 영역 안에서 동작합니다.',
        duration: 0,
        title: '알림 연결 완료',
        tone: 'success',
      }),
      surfaceClassName: 'block min-h-[560px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
};
