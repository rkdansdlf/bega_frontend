import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { buildLoginPath } from '../utils/loginRedirect';
import { hasPersistedAuthBootstrapHint } from '../utils/authBootstrap';
import { isAdminRole, useAuthProfileActions, useAuthProfileSnapshot, useAuthSession } from '../store/authStore';
import LoadingSpinner from '../components/common/LoadingSpinner';

export const ADMIN_BOOTSTRAP_TIMEOUT_MS = 10_000;

type BootstrapAttempt = 'idle' | 'pending' | 'done' | 'failed';

type AdminRouteAccessState = {
  isAuthLoading: boolean;
  isLoggedIn: boolean;
  shouldAttemptBootstrap?: boolean;
  userRole?: string;
};

type AdminRouteAccess =
  | { kind: 'allow' }
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string };

type AdminRouteProps = {
  accessOverride?: AdminRouteAccessState;
  outletOverride?: ReactNode;
};

export const resolveAdminRouteAccess = ({
  currentLocation,
  isAuthLoading,
  isLoggedIn,
  shouldAttemptBootstrap = false,
  userRole,
}: AdminRouteAccessState & { currentLocation: string }): AdminRouteAccess => {
  // A second profile check can start after the console is on screen (AuthBootstrap loads late).
  // Keep a confirmed admin's page mounted: a spinner would drop scroll and input and refetch everything.
  // A failed check or a role change clears or updates the user, and the rules below apply then.
  if (isLoggedIn && isAdminRole(userRole)) {
    return { kind: 'allow' };
  }

  if (isAuthLoading || (!isLoggedIn && shouldAttemptBootstrap)) {
    return { kind: 'loading' };
  }

  if (!isLoggedIn) {
    return { kind: 'redirect', to: buildLoginPath(currentLocation) };
  }

  if (!isAdminRole(userRole)) {
    return { kind: 'redirect', to: '/' };
  }

  return { kind: 'allow' };
};

export default function AdminRoute({ accessOverride, outletOverride }: AdminRouteProps = {}) {
  const session = useAuthSession();
  const profile = useAuthProfileSnapshot();
  const { fetchProfileAndAuthenticate } = useAuthProfileActions();
  const location = useLocation();
  const [bootstrapAttempt, setBootstrapAttempt] = useState<BootstrapAttempt>('idle');
  const bootstrapStartedRef = useRef(false);
  const isMountedRef = useRef(false);
  const isLoggedIn = accessOverride?.isLoggedIn ?? session.isLoggedIn;
  const isAuthLoading = accessOverride?.isAuthLoading ?? session.isAuthLoading;
  const shouldAttemptBootstrap = accessOverride === undefined
    && !isLoggedIn
    && hasPersistedAuthBootstrapHint()
    && bootstrapAttempt !== 'failed'
    && bootstrapAttempt !== 'done';
  const access = resolveAdminRouteAccess({
    currentLocation: `${location.pathname}${location.search}${location.hash}`,
    isAuthLoading,
    isLoggedIn,
    shouldAttemptBootstrap,
    userRole: accessOverride === undefined ? profile.userRole : accessOverride.userRole,
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      accessOverride !== undefined
      || isAuthLoading
      || isLoggedIn
      || !shouldAttemptBootstrap
      || bootstrapAttempt !== 'idle'
      || bootstrapStartedRef.current
    ) {
      return;
    }

    bootstrapStartedRef.current = true;
    setBootstrapAttempt('pending');
    // Only a still-pending attempt may settle; a late result after the timeout must not resurrect the spinner.
    const settle = (next: 'done' | 'failed') => {
      if (!isMountedRef.current) return;
      setBootstrapAttempt((current) => (current === 'pending' ? next : current));
    };
    void fetchProfileAndAuthenticate()
      .then((isAuthenticated) => settle(isAuthenticated ? 'done' : 'failed'))
      .catch(() => settle('failed'));
  }, [accessOverride, bootstrapAttempt, fetchProfileAndAuthenticate, isAuthLoading, isLoggedIn, shouldAttemptBootstrap]);

  // A hung bootstrap request must not leave the admin spinner up forever: fall back to the
  // existing failure handling (redirect to login). Kept separate from the start effect so the
  // StrictMode mount/cleanup/mount cycle re-arms the timer.
  useEffect(() => {
    if (bootstrapAttempt !== 'pending') return undefined;
    const timer = globalThis.setTimeout(() => {
      setBootstrapAttempt((current) => (current === 'pending' ? 'failed' : current));
    }, ADMIN_BOOTSTRAP_TIMEOUT_MS);
    return () => globalThis.clearTimeout(timer);
  }, [bootstrapAttempt]);

  if (access.kind === 'loading') {
    return (
      <LoadingSpinner
        variant="auth"
        message="관리자 권한을 확인하고 있습니다."
        subMessage="잠시만 기다려주세요."
      />
    );
  }

  if (access.kind === 'redirect') {
    return <Navigate to={access.to} replace />;
  }

  return outletOverride !== undefined ? outletOverride : <Outlet />;
}
