import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { buildLoginPath } from '../utils/loginRedirect';
import { hasPersistedAuthBootstrapHint } from '../utils/authBootstrap';
import { isAdminRole, useAuthProfileActions, useAuthProfileSnapshot, useAuthSession } from '../store/authStore';
import LoadingSpinner from './LoadingSpinner';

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
  const [bootstrapAttempt, setBootstrapAttempt] = useState<'idle' | 'pending' | 'failed'>('idle');
  const bootstrapStartedRef = useRef(false);
  const isLoggedIn = accessOverride?.isLoggedIn ?? session.isLoggedIn;
  const isAuthLoading = accessOverride?.isAuthLoading ?? session.isAuthLoading;
  const shouldAttemptBootstrap = accessOverride === undefined
    && !isLoggedIn
    && hasPersistedAuthBootstrapHint()
    && bootstrapAttempt !== 'failed';
  const access = resolveAdminRouteAccess({
    currentLocation: `${location.pathname}${location.search}${location.hash}`,
    isAuthLoading,
    isLoggedIn,
    shouldAttemptBootstrap,
    userRole: accessOverride === undefined ? profile.userRole : accessOverride.userRole,
  });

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
    void fetchProfileAndAuthenticate()
      .then((isAuthenticated) => {
        if (!isAuthenticated) {
          setBootstrapAttempt('failed');
        }
      })
      .catch(() => setBootstrapAttempt('failed'));
  }, [accessOverride, bootstrapAttempt, fetchProfileAndAuthenticate, isAuthLoading, isLoggedIn, shouldAttemptBootstrap]);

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
