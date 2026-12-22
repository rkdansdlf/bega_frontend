import baseballLogo from '../assets/d8ca714d95aedcc16fe63c80cbc299c6e3858c70.png';
import { MOBILE_MENU_OPEN_EVENT, reservesMobileActionSpace } from './mobilePageActionRoutes';
import './NavigationMenu.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import {
  NavbarCloseIcon as CloseIcon,
  NavbarLineChartIcon as LineChartIcon,
  NavbarLogOutIcon as LogOutIcon,
  NavbarMapIcon as MapIcon,
  NavbarMegaphoneIcon as MegaphoneIcon,
  NavbarMenuIcon as MenuIcon,
  NavbarMessageSquareIcon as MessageSquareIcon,
  NavbarShieldAlertIcon as ShieldAlertIcon,
  NavbarUsersIcon as UsersIcon,
} from './icons/NavbarIcons';
import { isAdminRole, useAuthAccessActions, useAuthProfileSnapshot, useAuthSession } from '../store/authStore';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { buildLoginPath, getCurrentRelativeUrl } from '../utils/loginRedirect';
import { requestChatbotOpen } from '../utils/chatbotLauncher';
import { useTheme } from '../hooks/useTheme';
import ThemeToggleButton from './ThemeToggleButton';
import NavbarNotificationControls from './NavbarNotificationControls';
import PublicNavbarDesktopAuthControls from './PublicNavbarDesktopAuthControls';
import { getDesktopAuthControlsCompactSavings } from './layout/navbarAuthControlsMetrics';

import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { CHAT_UNREAD_QUERY_KEY, getChatUnreadQueryOptions } from '../hooks/chatUnreadQueryOptions';
import { refreshChatUnreadCount } from '../hooks/chatUnreadRefresh';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { mergeNavbarCompactProgress, useNavbarViewportCompactProgress } from '../hooks/useNavbarViewportCompactProgress';
import { useNavbarNavCrowding } from '../hooks/useNavbarNavCrowding';
import { useScrollMetrics } from '../hooks/useScrollStage';
import { cn } from '../lib/utils';
import { buildNavbarNavPath, isNavbarNavItemActive } from '../utils/navbarNavigation';
import { ProfileAvatar } from './ui/ProfileAvatar';
import { PRIVATE_QUERY_KEYS } from '../utils/privateQueryKeys';
import MobileChromeLabelText from './MobileChromeLabelText';

const CHAT_UNREAD_UPDATED_EVENT = 'chat-unread-updated';
const MOBILE_MENU_TRANSITION_MS = 280;
const DESKTOP_NAVBAR_GUEST_WIDTH = 980;
const DESKTOP_NAVBAR_GUEST_COMPACT_WIDTH = 760;
const DESKTOP_NAVBAR_AUTH_WIDTH = 1180;
const DESKTOP_NAVBAR_AUTH_COMPACT_WIDTH = 1040;
const NAVBAR_MOTION_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const NAVBAR_NAV_ITEMS = [
  { id: 'cheer', label: '응원석', icon: MegaphoneIcon },
  { id: 'stadium', label: '구장가이드', icon: MapIcon },
  { id: 'prediction', label: '전력분석실', icon: LineChartIcon },
  { id: 'mate', label: '같이가요', icon: UsersIcon },
] as const;

type NavbarNavItemId = typeof NAVBAR_NAV_ITEMS[number]['id'];

type ActivePillMetrics = {
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
};

const EMPTY_ACTIVE_PILL_METRICS: ActivePillMetrics = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  opacity: 0,
};

type NavbarProps = {
  authenticatedShell?: boolean;
  visualQaStateOverride?: NavbarVisualQaStateOverride;
};

type NavbarVisualQaStateOverride = {
  chatUnreadCount: number;
  compactProgress: number;
  dmUnreadCount: number;
  fastCompactProgress: number;
  isDesktop: boolean;
  isLoggedIn: boolean;
  isMenuOpen: boolean;
  isMobileMenuMounted: boolean;
  isMobileMenuVisible: boolean;
  notificationUnreadCount: number;
  shrinkProgress: number;
  userName?: string | null;
  userProfileImageUrl?: string | null;
  userRole?: string;
  viewportFitProgress: number;
};

export default function Navbar(props: NavbarProps) {
  const { authenticatedShell = true } = props;
  const visualQaStateOverride = import.meta.env.DEV ? props.visualQaStateOverride : undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, resolvedTheme } = useTheme();
  const isDarkMode = /^\/admin\/?$/.test(location.pathname) || (resolvedTheme || theme) === 'dark';

  const [liveIsMenuOpen, setLiveIsMenuOpen] = useState(false);

  const liveSession = useAuthSession();
  const liveProfile = useAuthProfileSnapshot();
  const { logout } = useAuthAccessActions();
  const isLoggedIn = visualQaStateOverride?.isLoggedIn ?? liveSession.isLoggedIn;
  const userName = visualQaStateOverride?.userName ?? liveProfile.userName;
  const userProfileImageUrl = visualQaStateOverride?.userProfileImageUrl
    ?? liveProfile.userProfileImageUrl;
  const userRole = visualQaStateOverride?.userRole ?? liveProfile.userRole;
  const isAdmin = isAdminRole(userRole);
  const displayName = userName?.trim() || '회원';
  const liveIsDesktop = useMediaQuery('(min-width: 1024px)');
  const liveMobileMenuPresence = useAnimatedPresence(
    !liveIsDesktop && liveIsMenuOpen,
    MOBILE_MENU_TRANSITION_MS,
  );
  const isDesktop = visualQaStateOverride?.isDesktop ?? liveIsDesktop;
  const isMenuOpen = visualQaStateOverride?.isMenuOpen ?? liveIsMenuOpen;
  const isMobileMenuMounted = visualQaStateOverride?.isMobileMenuMounted
    ?? liveMobileMenuPresence.isMounted;
  const isMobileMenuVisible = visualQaStateOverride?.isMobileMenuVisible
    ?? liveMobileMenuPresence.isVisible;
  const setIsMenuOpen = (nextOpen: boolean) => {
    if (visualQaStateOverride === undefined) {
      setLiveIsMenuOpen(nextOpen);
    }
  };
  const shouldShowMobileMenuThemeToggle = !isDesktop && isMobileMenuMounted;
  const shouldShowTopThemeToggle = isDesktop;
  const shouldShowDesktopNotificationButton = authenticatedShell && isDesktop;
  const shouldShowMobileNotificationButton = authenticatedShell && !isDesktop && !shouldShowMobileMenuThemeToggle;
  const shouldDeferMobileBottomTabbar = reservesMobileActionSpace(location.pathname);
  const liveScrollMetrics = useScrollMetrics();
  const liveViewportFitProgress = useNavbarViewportCompactProgress();
  const shrinkProgress = visualQaStateOverride?.shrinkProgress ?? liveScrollMetrics.shrinkProgress;
  const compactProgress = visualQaStateOverride?.compactProgress ?? liveScrollMetrics.compactProgress;
  const fastCompactProgress = visualQaStateOverride?.fastCompactProgress
    ?? liveScrollMetrics.fastCompactProgress;
  const viewportFitProgress = visualQaStateOverride?.viewportFitProgress
    ?? liveViewportFitProgress;
  const scrollChromeProgress = isLoggedIn ? fastCompactProgress : compactProgress;
  const capsuleRef = useRef<HTMLDivElement | null>(null);
  const brandLinkRef = useRef<HTMLAnchorElement | null>(null);
  const navSegmentRef = useRef<HTMLDivElement | null>(null);
  const rightControlsRef = useRef<HTMLDivElement | null>(null);
  const isNavCrowded = useNavbarNavCrowding({
    enabled: isDesktop,
    authControlsCompactSavings: getDesktopAuthControlsCompactSavings({ isLoggedIn, isAdmin }),
    isAuthControlsCompactElsewhere: mergeNavbarCompactProgress(scrollChromeProgress, viewportFitProgress) > 0,
    capsuleRef,
    brandRef: brandLinkRef,
    navSegmentRef,
    rightControlsRef,
  });
  const authControlsCompactProgress = mergeNavbarCompactProgress(
    scrollChromeProgress,
    viewportFitProgress,
    isNavCrowded ? 1 : 0,
  );
  const strongestCompactProgress = Math.max(scrollChromeProgress, viewportFitProgress);
  const isScrollCenteredLayout = scrollChromeProgress >= 0.75;
  const logoSubtitleProgress = Math.min(1, shrinkProgress * 1.6);
  const isLogoSubtitleCollapsed = logoSubtitleProgress >= 0.98 || viewportFitProgress >= 0.98;
  const navIconButtonClass = 'relative inline-flex h-11 w-11 shrink-0 transform-gpu items-center justify-center rounded-full p-2 transition-all duration-[220ms] ease-out motion-safe:hover:-translate-y-0.5 motion-safe:focus-visible:-translate-y-0.5 motion-reduce:transform-none focus:outline-none';
  const menuToggleButtonClass = 'relative inline-flex h-11 w-11 shrink-0 transform-gpu items-center justify-center rounded-full p-0 transition-all duration-[220ms] ease-out motion-safe:hover:-translate-y-0.5 motion-safe:focus-visible:-translate-y-0.5 motion-reduce:transform-none focus:outline-none';
  const navIconToggleClass = `${navIconButtonClass} focus-visible:ring-2 focus-visible:ring-primary/50 text-gray-500 hover:text-gray-900 dark:text-white dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8`;
  const navIconSizeClass = 'h-5 w-5';
  const navIconButtonStyle: CSSProperties = { height: 44, width: 44, minHeight: 44, minWidth: 44, padding: 10, flexShrink: 0 };
  const menuToggleButtonStyle: CSSProperties = { height: 44, width: 44, minHeight: 44, minWidth: 44, flexShrink: 0 };
  const navIconSizeStyle: CSSProperties = { height: 24, width: 24 };
  // The theme icon has always been 20px (h-5 w-5); pin it in px so 200% root text cannot grow it past the 44px button.
  const navThemeIconSizeStyle: CSSProperties = { height: 20, width: 20 };
  const navItems = NAVBAR_NAV_ITEMS;
  const isNavItemActive = (id: NavbarNavItemId) => {
    return isNavbarNavItemActive(id, location.pathname);
  };
  const activeNavItemId = navItems.find((item) => isNavItemActive(item.id))?.id ?? null;
  const prefetchPredictionPage = () => {
    void import('./Prediction');
  };

  // 안 읽은 채팅 메시지 수
  const queryClient = useQueryClient();
  const shouldFetchChatUnread = visualQaStateOverride === undefined && authenticatedShell && isLoggedIn;
  const {
    data: chatUnreadQueryData,
    refetch: refetchChatUnread,
  } = useQuery(getChatUnreadQueryOptions(shouldFetchChatUnread));
  const chatUnreadCount = visualQaStateOverride?.chatUnreadCount
    ?? (shouldFetchChatUnread ? (chatUnreadQueryData ?? 0) : 0);

  const { data: dmRoomsData } = useQuery({
    queryKey: PRIVATE_QUERY_KEYS.dmInbox(),
    queryFn: async () => { const { fetchMyDmRooms } = await import('../api/dm'); return fetchMyDmRooms(); },
    staleTime: 30_000,
    enabled: visualQaStateOverride === undefined && authenticatedShell && isLoggedIn,
  });
  const dmUnreadCount = visualQaStateOverride?.dmUnreadCount
    ?? (dmRoomsData?.filter((r) => r.hasUnread).length ?? 0);

  const menuToggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuPopupRef = useRef<HTMLDivElement | null>(null);
  const preMenuFocusRef = useRef<HTMLElement | null>(null);
  const navButtonRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [activePillMetrics, setActivePillMetrics] = useState<ActivePillMetrics>(EMPTY_ACTIVE_PILL_METRICS);

  useBodyScrollLock(shouldShowMobileMenuThemeToggle);

  useEffect(() => {
    if (!shouldFetchChatUnread) {
      queryClient.setQueryData(CHAT_UNREAD_QUERY_KEY, 0);
      return;
    }

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void refetchChatUnread();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [queryClient, refetchChatUnread, shouldFetchChatUnread]);

  // 경로 변경 시(채팅 뷰 진입/이탈 등) 즉각 unread 카운트 갱신
  useEffect(() => {
    if (shouldFetchChatUnread) {
      void refetchChatUnread();
    }
  }, [location.pathname, refetchChatUnread, shouldFetchChatUnread]);

  useEffect(() => {
    if (!authenticatedShell || visualQaStateOverride !== undefined) {
      return;
    }

    const handleChatUnreadUpdated = () => {
      void refreshChatUnreadCount(queryClient);
    };

    window.addEventListener(CHAT_UNREAD_UPDATED_EVENT, handleChatUnreadUpdated as EventListener);
    return () => {
      window.removeEventListener(CHAT_UNREAD_UPDATED_EVENT, handleChatUnreadUpdated as EventListener);
    };
  }, [authenticatedShell, queryClient, visualQaStateOverride]);
  
  // 페이지 이동 시 모바일 메뉴 닫기
  useEffect(() => {
    if (visualQaStateOverride === undefined) {
      setLiveIsMenuOpen(false);
    }
  }, [location.pathname, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride === undefined && isDesktop && liveIsMenuOpen) {
      setLiveIsMenuOpen(false);
    }
  }, [isDesktop, liveIsMenuOpen, visualQaStateOverride]);

  useEffect(() => {
    if (isDesktop || visualQaStateOverride !== undefined) {
      return;
    }

    const openMobileMenu = (event: Event) => {
      preMenuFocusRef.current = (event as CustomEvent<HTMLButtonElement>).detail;
      setLiveIsMenuOpen(true);
    };
    window.addEventListener(MOBILE_MENU_OPEN_EVENT, openMobileMenu);
    return () => window.removeEventListener(MOBILE_MENU_OPEN_EVENT, openMobileMenu);
  }, [isDesktop, visualQaStateOverride]);

  useEffect(() => {
    if (!shouldShowMobileMenuThemeToggle) {
      const returnFocusElement = preMenuFocusRef.current;
      preMenuFocusRef.current = null;
      if (returnFocusElement) {
        returnFocusElement.focus();
      }
      return;
    }

    preMenuFocusRef.current ??= document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const frameId = window.requestAnimationFrame(() => {
      const focusTarget = menuPopupRef.current?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      focusTarget?.focus();
    });

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleEsc);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [shouldShowMobileMenuThemeToggle]);

  const handleLogout = async () => {
    if (await logout()) navigate('/home');
  };

  const handleMobileNav = (path: string) => {
    setIsMenuOpen(false);
    navigate(path);
  };

  useEffect(() => {
    if (!isDesktop || !activeNavItemId) {
      setActivePillMetrics(EMPTY_ACTIVE_PILL_METRICS);
      return;
    }

    const segment = navSegmentRef.current;
    const activeButton = navButtonRefs.current[activeNavItemId];
    if (!segment || !activeButton) {
      setActivePillMetrics(EMPTY_ACTIVE_PILL_METRICS);
      return;
    }

    let frameId = 0;
    const updateActivePill = () => {
      const segmentRect = segment.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      const nextMetrics: ActivePillMetrics = {
        left: buttonRect.left - segmentRect.left,
        top: buttonRect.top - segmentRect.top,
        width: buttonRect.width,
        height: buttonRect.height,
        opacity: 1,
      };

      setActivePillMetrics((prev) => {
        const isSame =
          Math.abs(prev.left - nextMetrics.left) < 0.25
          && Math.abs(prev.top - nextMetrics.top) < 0.25
          && Math.abs(prev.width - nextMetrics.width) < 0.25
          && Math.abs(prev.height - nextMetrics.height) < 0.25
          && prev.opacity === nextMetrics.opacity;

        return isSame ? prev : nextMetrics;
      });
    };
    const scheduleActivePillUpdate = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(updateActivePill);
    };

    scheduleActivePillUpdate();
    window.addEventListener('resize', scheduleActivePillUpdate);
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleActivePillUpdate);
    resizeObserver?.observe(segment);
    resizeObserver?.observe(activeButton);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', scheduleActivePillUpdate);
      resizeObserver?.disconnect();
    };
  }, [
    activeNavItemId,
    isDesktop,
    isScrollCenteredLayout,
    scrollChromeProgress,
    viewportFitProgress,
  ]);

  const desktopCapsuleExpandedWidth = isLoggedIn
    ? DESKTOP_NAVBAR_AUTH_WIDTH
    : DESKTOP_NAVBAR_GUEST_WIDTH;
  const desktopCapsuleCompactWidth = isLoggedIn
    ? DESKTOP_NAVBAR_AUTH_COMPACT_WIDTH
    : DESKTOP_NAVBAR_GUEST_COMPACT_WIDTH;

  const capsuleStyle = {
    '--navbar-capsule-width': `${desktopCapsuleExpandedWidth - ((desktopCapsuleExpandedWidth - desktopCapsuleCompactWidth) * shrinkProgress)}px`,
    '--navbar-capsule-height': `${64 - (8 * shrinkProgress)}px`,
    '--navbar-capsule-px': `${18 - (6 * shrinkProgress) - (6 * viewportFitProgress)}px`,
    '--navbar-capsule-gap': `${14 - (4 * scrollChromeProgress) - (6 * viewportFitProgress)}px`,
    '--navbar-motion-ease': NAVBAR_MOTION_EASE,
    gridTemplateColumns: isScrollCenteredLayout
      ? 'minmax(0, 1fr) auto minmax(0, 1fr)'
      : 'auto minmax(0, 1fr) auto',
  } as CSSProperties;

  const navSegmentStyle: CSSProperties = {
    padding: `${5 - (3 * strongestCompactProgress)}px`,
  };

  const navItemStyle: CSSProperties = {
    height: `${40 - (6 * scrollChromeProgress) - (4 * viewportFitProgress)}px`,
    paddingLeft: `${16 - (10 * viewportFitProgress)}px`,
    paddingRight: `${16 - (10 * viewportFitProgress)}px`,
    fontSize: `${16 - (2 * viewportFitProgress)}px`,
  };

  const logoSubtitleStyle: CSSProperties = {
    lineHeight: '17px',
    maxHeight: isLogoSubtitleCollapsed ? '0px' : '17px',
    opacity: isLogoSubtitleCollapsed ? 0 : 1,
    transform: isLogoSubtitleCollapsed ? 'translateY(-2px)' : 'translateY(0)',
  };

  const rightControlsStyle: CSSProperties = {
    gap: `${Math.max(4, 8 - (2 * scrollChromeProgress) - (4 * viewportFitProgress))}px`,
  };

  const desktopAuthWrapperStyle: CSSProperties = {
    gap: `${Math.max(4, 8 - (2 * scrollChromeProgress) - (4 * viewportFitProgress))}px`,
    marginLeft: `${4 * (1 - strongestCompactProgress)}px`,
  };

  const activeNavPillStyle: CSSProperties = {
    left: `${activePillMetrics.left}px`,
    top: `${activePillMetrics.top}px`,
    width: `${activePillMetrics.width}px`,
    height: `${activePillMetrics.height}px`,
    opacity: activePillMetrics.opacity,
  };

  const capsuleGlass = shouldShowMobileMenuThemeToggle
    ? 'bg-background border-gray-200/80 dark:border-gray-800'
    : 'bg-white/72 dark:bg-black/65 backdrop-blur-xl border-white/80 dark:border-white/8 shadow-navbar-capsule dark:shadow-navbar-capsule-dark';

  return (
    <>
    <header className="sticky top-0 z-[60] px-3 py-2 lg:px-4 lg:py-1.5 relative overflow-x-clip">
      {/* Backdrop tint — visible only at stage 0 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-[220ms] ease-out"
        style={{
          opacity: 1 - shrinkProgress,
          backgroundColor: isDarkMode ? '#050505' : '#f7faf8',
        }}
      />
      {/* Glass capsule */}
      <div
        ref={capsuleRef}
        data-testid="navbar-capsule"
        className={cn(
          'navbar-capsule-mobile relative flex h-auto min-h-12 flex-wrap items-center justify-between gap-2 rounded-full border px-3 transition-all duration-[240ms] ease-[var(--navbar-motion-ease)] lg:left-1/2 lg:grid lg:min-h-[var(--navbar-capsule-height)] lg:w-[var(--navbar-capsule-width)] lg:max-w-[calc(100vw-1rem)] lg:grid-cols-navbar-capsule lg:items-center lg:gap-[var(--navbar-capsule-gap)] lg:-translate-x-1/2 lg:px-[var(--navbar-capsule-px)]',
          capsuleGlass,
        )}
        style={capsuleStyle}
      >
        {/* 1. 로고 */}
        <Link
          to="/home"
          aria-label="BEGA BASEBALL GUIDE 홈"
          ref={brandLinkRef}
          className="navbar-home-link flex min-h-11 items-center gap-2 shrink-0 group rounded-full px-1 lg:justify-self-start"
        >
          <img
            src={baseballLogo}
            alt=""
            aria-hidden="true"
            width={36}
            height={36}
            loading="eager"
            decoding="sync"
            fetchpriority="high"
            className="navbar-logo-image w-8 h-8 lg:w-9 lg:h-9 transition-transform duration-300 group-hover:rotate-12"
          />
          <div className="flex flex-col items-start leading-none">
            <span className="font-black text-17 tracking-widest text-primary dark:text-primary-light leading-none">
              BEGA
            </span>
            {/* 공백 텍스트: 링크의 보이는 글자가 "BEGA BASEBALL GUIDE" 로 읽히게 해
                aria-label 이 보이는 글자를 포함하도록 한다 (WCAG 2.5.3). flex 컨테이너라 화면에는 영향 없음. */}
            {' '}
            <p
              className="hidden overflow-hidden text-10 font-bold text-muted-foreground dark:text-white tracking-tight transition-all duration-150 ease-out lg:block"
              style={logoSubtitleStyle}
            >
              BASEBALL GUIDE
            </p>
          </div>
        </Link>

        {/* 2. 데스크톱 세그먼트 네비게이션 */}
        {isDesktop && (
          <nav className="flex min-w-0 items-center justify-center lg:justify-self-center" aria-label="주 메뉴">
            <div
              ref={navSegmentRef}
              className="relative flex items-center gap-0.5 overflow-hidden rounded-full bg-black/[.035] dark:bg-white/[.045] transition-all duration-[240ms] ease-[var(--navbar-motion-ease)]"
              style={navSegmentStyle}
            >
              {activeNavItemId && (
                <span
                  aria-hidden="true"
                  data-testid="navbar-active-pill"
                  className="pointer-events-none absolute z-0 rounded-full bg-white shadow-navbar-pill transition-all duration-[260ms] ease-[var(--navbar-motion-ease)] dark:bg-primary/70 dark:shadow-navbar-pill-dark motion-reduce:transition-opacity"
                  style={activeNavPillStyle}
                />
              )}
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.id);
                return (
                  <Link
                    key={item.id}
                    to={buildNavbarNavPath(item.id)}
                    ref={(node) => {
                      navButtonRefs.current[item.id] = node;
                    }}
                    data-nav-id={item.id}
                    aria-current={isActive ? 'page' : undefined}
                    onMouseEnter={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                    onFocus={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                    onTouchStart={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                    className={cn(
                      'relative z-10 inline-flex transform-gpu items-center justify-center rounded-full font-bold transition-all duration-[220ms] ease-out whitespace-nowrap motion-safe:hover:-translate-y-0.5 motion-safe:focus-visible:-translate-y-0.5 motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45',
                      isActive
                        ? 'text-primary dark:text-white'
                        : 'text-slate-600 hover:text-foreground hover:shadow-navbar-pill-hover dark:text-white dark:hover:text-gray-100',
                    )}
                    style={navItemStyle}
                  >
                    {item.label}
                    {item.id === 'mate' && chatUnreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-red-600 px-1 text-10 font-bold leading-none text-white">
                        {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* 3. 우측 컨트롤 */}
        <div
          ref={rightControlsRef}
          data-testid="navbar-right-controls"
          className="flex min-w-0 flex-wrap items-center justify-self-end"
          style={rightControlsStyle}
        >
          {shouldShowTopThemeToggle && (
            <ThemeToggleButton
              className={navIconToggleClass}
              iconClassName={navIconSizeClass}
              style={navIconButtonStyle}
              iconStyle={navThemeIconSizeStyle}
            />
          )}

          {shouldShowDesktopNotificationButton && (
              <NavbarNotificationControls buttonClassName={navIconToggleClass} buttonStyle={navIconButtonStyle} iconStyle={navIconSizeStyle} />
          )}

          {authenticatedShell && isLoggedIn && isDesktop && (
            <button
              type="button"
              aria-label="메시지 함"
              onClick={() => navigate('/messages')}
              className={`${navIconToggleClass} relative`}
              style={navIconButtonStyle}
              data-testid="navbar-dm-icon"
            >
              <MessageSquareIcon className={navIconSizeClass} style={navIconSizeStyle} />
              {dmUnreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-red-600 px-1 text-10 font-bold leading-none text-white">
                  {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                </span>
              )}
            </button>
          )}

          {isDesktop && (
            <div data-testid="navbar-auth-controls" className="flex items-center" style={desktopAuthWrapperStyle}>
              <PublicNavbarDesktopAuthControls
                compactProgress={authControlsCompactProgress}
                visualQaStateOverride={visualQaStateOverride ? {
                  isLoggedIn: visualQaStateOverride.isLoggedIn,
                  userName: visualQaStateOverride.userName,
                  userProfileImageUrl: visualQaStateOverride.userProfileImageUrl,
                  userRole: visualQaStateOverride.userRole,
                } : undefined}
              />
            </div>
          )}

          {/* 모바일: 알림 + DM + 햄버거 */}
          {!isDesktop && (
            <>
              {shouldShowMobileNotificationButton && (
                <NavbarNotificationControls
                  buttonClassName={navIconToggleClass}
                  buttonStyle={navIconButtonStyle}
                  iconStyle={navIconSizeStyle}
                  onOpenChangeOverride={visualQaStateOverride ? () => undefined : undefined}
                  openOverride={visualQaStateOverride ? false : undefined}
                  panelContentOverride={visualQaStateOverride ? <div /> : undefined}
                  unreadCountOverride={visualQaStateOverride?.notificationUnreadCount}
                />
              )}
              {authenticatedShell && isLoggedIn && !shouldShowMobileMenuThemeToggle && (
                <button
                  type="button"
                  aria-label="메시지 함"
                  onClick={() => navigate('/messages')}
                  className={`${navIconToggleClass} relative`}
                  style={navIconButtonStyle}
                  data-testid="navbar-dm-icon"
                >
                  <MessageSquareIcon className={navIconSizeClass} style={navIconSizeStyle} />
                  {dmUnreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-red-600 px-1 text-10 font-bold leading-none text-white">
                      {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                ref={menuToggleButtonRef}
                className={cn(
                  menuToggleButtonClass,
                  'focus-visible:ring-2 focus-visible:ring-primary/50',
                  isMenuOpen
                    ? 'text-gray-900 dark:text-white'
                    : 'text-gray-500 hover:text-gray-900 dark:text-white dark:hover:text-white',
                )}
                style={menuToggleButtonStyle}
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                aria-label={isMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
                aria-expanded={isMenuOpen}
                aria-controls={shouldShowMobileMenuThemeToggle ? 'mobile-menu-popup' : undefined}
                data-testid={import.meta.env.DEV ? 'navbar-menu-toggle' : undefined}
              >
                {isMenuOpen ? <CloseIcon className="w-6 h-6 stroke-[2.5]" style={navIconSizeStyle} /> : <MenuIcon className="w-6 h-6" style={navIconSizeStyle} />}
              </button>
            </>
          )}
        </div>
      </div>

      {/* 6. 모바일 풀스크린 메뉴 */}
      {shouldShowMobileMenuThemeToggle && (
        <div className={`mobile-menu-layer ${isMobileMenuVisible ? 'is-open' : ''}`}>
          <div
            className="mobile-menu-backdrop"
            onClick={() => setIsMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="mobile-menu-shell">
            <div
              ref={menuPopupRef}
              id="mobile-menu-popup"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-menu-title"
              tabIndex={-1}
              className="mobile-menu-popup bg-white dark:bg-background"
            >
              {/* 네비게이션 섹션 */}
              <div className="px-6 py-6" data-mobile-menu-section="nav">
                <div className="mb-4 flex items-center justify-between gap-2 px-4">
                  <p
                    id="mobile-menu-title"
                    className="text-body font-semibold text-gray-500 dark:text-white uppercase tracking-wider"
                  >
                    메뉴
                  </p>
                  <span
                    className="inline-flex"
                    data-testid={import.meta.env.DEV ? 'navbar-menu-theme-toggle' : undefined}
                  >
                    <ThemeToggleButton
                      className={navIconToggleClass}
                      iconClassName={navIconSizeClass}
                    />
                  </span>
                </div>
                <div className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === `/${item.id}`;
                    return (
                      <Link
                          key={item.id}
                          to={buildNavbarNavPath(item.id)}
                          data-testid={import.meta.env.DEV ? `navbar-menu-${item.id}` : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => setIsMenuOpen(false)}
                        onMouseEnter={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                        onFocus={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                        onTouchStart={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                        className={`flex items-center gap-4 w-full text-left py-4 px-4 text-lg font-semibold rounded-xl transition-all duration-200 ${isActive
                          ? 'bg-primary/15 text-primary dark:text-primary-light'
                          : isDarkMode
                            ? 'text-gray-100 hover:bg-secondary'
                            : 'text-gray-700 hover:bg-gray-100'
                          }`}
                      >
                        <Icon className={`w-5 h-5 ${isActive ? '' : 'text-gray-400'}`} />
                        <span className="flex items-center gap-2">
                          {item.label}
                          {item.id === 'mate' && chatUnreadCount > 0 && (
                      <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-body font-bold leading-none text-white bg-red-600 rounded-full">
                              {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                            </span>
                          )}
                        </span>
                        {isActive && (
                          <span className="ml-auto w-2 h-2 rounded-full bg-current" />
                        )}
                      </Link>
                    );
                  })}
                  {authenticatedShell && (
                    <button
                      type="button"
                      onClick={() => {
                        requestChatbotOpen(window, location.pathname, Date.now(), preMenuFocusRef.current);
                        setIsMenuOpen(false);
                      }}
                      className="flex min-h-11 w-full items-center gap-4 rounded-xl px-4 py-3 text-left text-lg font-semibold text-gray-700 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-input/50"
                      aria-label="BEGA 챗봇 열기"
                    >
                      <img src={baseballLogo} alt="" className="h-5 w-5 object-contain" />
                      BEGA 챗봇
                    </button>
                  )}
                </div>
              </div>

              {/* 사용자 영역 */}
              <div className="px-6 pb-6" data-mobile-menu-section="account">
                <p className="text-body font-semibold text-gray-500 dark:text-white uppercase tracking-wider mb-3 px-4">
                  계정
                </p>
                {isLoggedIn ? (
                  <div className="space-y-2">
                    {/* 프로필 카드 */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        navigate('/mypage');
                      }}
                      className={`flex min-w-0 items-center gap-4 w-full py-4 px-4 rounded-xl transition-all duration-200 ${isDarkMode
                        ? 'bg-card hover:bg-secondary'
                        : 'bg-gray-50 hover:bg-gray-100'
                        }`}
                      aria-label="마이페이지로 이동"
                      data-testid={import.meta.env.DEV ? 'navbar-menu-profile' : undefined}
                    >
                      <ProfileAvatar
                        src={userProfileImageUrl}
                        alt={`${displayName} 프로필`}
                        fallbackName={displayName}
                        width={48}
                        height={48}
                        showRing
                        ringClassName="bg-primary/15 p-px dark:bg-white/10"
                      />
                      <div className="flex-1 min-w-0 text-left">
                        <p className={`font-bold text-base [overflow-wrap:anywhere] ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                          {displayName} 님
                        </p>
                        <p className="text-body text-gray-500 [overflow-wrap:anywhere] dark:text-white">
                          마이페이지 보기 →
                        </p>
                      </div>
                    </button>

                    {/* 관리자 버튼 - ADMIN 태그 스타일 */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleMobileNav('/admin')}
                        className="flex items-center gap-3 w-full py-4 px-4 rounded-xl transition-all duration-200 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                        aria-label="관리자 페이지로 이동"
                        data-testid={import.meta.env.DEV ? 'navbar-menu-admin' : undefined}
                      >
                        <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
                          <ShieldAlertIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">관리자</span>
                    <span className="hidden lg:inline-flex ml-auto px-2 py-0.5 text-body font-bold rounded bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400">
                          ADMIN
                        </span>
                      </button>
                    )}

                    {/* 로그아웃 버튼 */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex items-center justify-center gap-2 w-full py-4 px-4 rounded-xl text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 font-semibold"
                      aria-label="로그아웃"
                      data-testid={import.meta.env.DEV ? 'navbar-menu-logout' : undefined}
                    >
                      <LogOutIcon className="w-5 h-5" />
                      <span>로그아웃</span>
                    </button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      navigate(buildLoginPath(getCurrentRelativeUrl()));
                    }}
                    className="w-full py-6 text-base font-semibold text-white rounded-xl bg-primary-dark hover:bg-primary"
                    data-testid={import.meta.env.DEV ? 'navbar-menu-login' : undefined}
                  >
                    로그인
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>

    {!shouldShowMobileMenuThemeToggle && !shouldDeferMobileBottomTabbar && (
      <nav
        data-testid="auth-mobile-bottom-nav"
        data-mobile-global-nav
        data-vqa-content-overlay="allowed"
        className="lg:hidden fixed z-50"
        style={{
          left: 8,
          right: 8,
          bottom: 'calc(var(--mobile-chrome-bottom-offset) + env(safe-area-inset-bottom))',
        }}
        aria-label="하단 탭바"
      >
        <div
          className="mobile-bottom-bar grid h-[var(--mobile-chrome-height)] grid-cols-5 gap-0.5 rounded-3xl border border-border bg-card p-1.5 shadow-sm"
          style={{ columnGap: 2, paddingInline: 4 }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === `/${item.id}`;
            return (
              <Link
                key={item.id}
                to={buildNavbarNavPath(item.id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                onMouseEnter={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                onTouchStart={item.id === 'prediction' ? prefetchPredictionPage : undefined}
                data-testid={import.meta.env.DEV ? `auth-navbar-bottom-${item.id}` : undefined}
                className={cn(
                  'relative flex min-w-0 min-h-11 flex-col items-center justify-start gap-0.5 rounded-18 pt-[7.4375px] transition-colors duration-150',
                  isActive
                    ? 'bg-primary text-white dark:bg-primary/80'
                    : 'text-muted-foreground hover:text-foreground dark:text-white',
                )}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span data-mobile-chrome-label className="mobile-chrome-label max-w-full whitespace-normal break-keep text-center text-[length:min(0.65625rem,20px)] font-bold leading-tight"><MobileChromeLabelText label={item.label} /></span>
                {item.id === 'mate' && chatUnreadCount > 0 && (
                  <span className="absolute top-1 right-2 inline-flex min-w-4 h-4 items-center justify-center rounded-full bg-red-600 px-1 text-11 font-bold leading-none text-white">
                    {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => requestChatbotOpen()}
            className="flex min-h-11 min-w-0 flex-col items-center justify-start gap-0.5 rounded-18 pt-[7.4375px] text-muted-foreground transition-colors duration-150 hover:bg-primary/10 hover:text-foreground dark:text-white"
            aria-label="BEGA 챗봇 열기"
            data-testid="auth-mobile-chatbot-tab"
          >
            <img src={baseballLogo} alt="" aria-hidden="true" className="h-5 w-5 object-contain" />
            <span data-mobile-chrome-label className="mobile-chrome-label max-w-full whitespace-normal break-keep text-center text-[length:min(0.65625rem,20px)] font-bold leading-tight">BEGA</span>
          </button>
        </div>
      </nav>
    )}
    </>
  );
}
