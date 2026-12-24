import { lazy, Suspense, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuthBootstrapUiState } from '../hooks/useAuthBootstrapUiState';
import { buildLoginPath } from '../utils/loginRedirect';
import { MateUsersIcon } from '../components/icons/MateFlowIcons';
import { Button } from '../components/ui/button';

const MateRuntime = lazy(() => import('../components/mate/Mate'));
const MateGuestMobileActions = lazy(() => import('../components/mate/MateGuestMobileActions'));
const MateGuestSampleList = lazy(() => import('../components/mate/MateGuestSampleList'));
const AppQueryProvider = lazy(() => import('../components/layout/AppQueryProvider'));

const MateFallback = () => (
  <div
    className="min-h-screen bg-background py-8"
    data-testid="mate-page-route-loading"
  >
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-border bg-card px-6 py-10 text-center text-body text-muted-foreground shadow-surface">
        메이트 목록을 준비하고 있습니다.
      </div>
    </div>
  </div>
);

function MateLoggedOutEntry() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background transition-colors duration-200">
      <Suspense fallback={null}>
        <MateGuestMobileActions />
      </Suspense>
      {/* 하단 메뉴는 lg 미만에서 떠 있으므로 그 구간까지 아래 여백을 넉넉히 둔다. */}
      <section
        data-testid="mate-logged-out-entry"
        className="mx-auto max-w-2xl px-4 pb-28 pt-8 text-center sm:pt-14 lg:pb-16"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 dark:bg-primary/25 dark:text-primary-light dark:ring-primary-light/20">
          <MateUsersIcon className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1
          className="break-keep text-2xl font-black tracking-tight text-foreground sm:text-3xl"
          style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}
        >
          로그인하고 직관 메이트를 찾아보세요
        </h1>
        <p className="mt-3 break-keep text-body leading-relaxed text-muted-foreground">
          경기 날짜, 좌석, 응원 팀이 맞는 파티를 찾아 함께 가요.
        </p>
        <div className="mt-6 flex flex-col items-center gap-1">
          <Button
            data-testid="mate-login-cta"
            size="touchLg"
            onClick={() => navigate(buildLoginPath('/mate'))}
            className="w-full py-3 font-semibold max-sm:break-keep sm:w-auto sm:min-w-72"
          >
            로그인하고 같이가요 시작
          </Button>
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="min-h-11 rounded-lg px-3 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            홈에서 경기 보기
          </button>
        </div>
        <Suspense fallback={null}>
          <MateGuestSampleList />
        </Suspense>
      </section>
    </div>
  );
}

export type MatePageVisualQaStateOverride = Partial<ReturnType<typeof useAuthBootstrapUiState>>;

export type MatePageProps = {
  visualQaStateOverride?: MatePageVisualQaStateOverride;
  runtimeOverride?: ReactNode;
};

export default function MatePage({ visualQaStateOverride, runtimeOverride }: MatePageProps = {}) {
  const authState = useAuthBootstrapUiState();
  const {
    authBootstrapMode,
    isAuthBootstrapPending,
    isAuthLoading,
    isLoggedIn,
  } = import.meta.env.PROD
    ? authState
    : { ...authState, ...visualQaStateOverride };
  const shouldShowAuthLoading = !isLoggedIn
    && authBootstrapMode !== 'public-home'
    && authBootstrapMode !== 'skip'
    && (isAuthLoading || isAuthBootstrapPending);

  if (shouldShowAuthLoading) {
    return <MateFallback />;
  }

  if (!isLoggedIn) {
    return <MateLoggedOutEntry />;
  }

  return (
    <Suspense fallback={<MateFallback />}>
      <AppQueryProvider>
        {runtimeOverride !== undefined ? runtimeOverride : <MateRuntime />}
      </AppQueryProvider>
    </Suspense>
  );
}
