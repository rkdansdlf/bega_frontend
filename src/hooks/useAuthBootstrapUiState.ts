import { useLocation } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';

import { isAdminRole, useAuthStore } from '../store/authStore';
import {
  getPersistedAuthBootstrapMeta,
  hasPersistedAuthBootstrapHint,
  resolveAuthBootstrapMode,
} from '../utils/authBootstrap';

export const useAuthBootstrapUiState = () => {
  const location = useLocation();
  const {
    isAdmin,
    isAuthLoading,
    isLoggedIn,
    publicAuthBootstrapPhase,
    userId,
  } = useAuthStore(
    useShallow((state) => ({
      isAdmin: isAdminRole(state.user?.role),
      isAuthLoading: state.isAuthLoading,
      isLoggedIn: Boolean(state.user),
      publicAuthBootstrapPhase: state.publicAuthBootstrapPhase,
      userId: state.user?.id ?? null,
    })),
  );
  const authBootstrapMode = resolveAuthBootstrapMode(location.pathname, {
    isLoggedIn,
    hasPersistedAuthHint: hasPersistedAuthBootstrapHint(),
    authBootstrapMeta: getPersistedAuthBootstrapMeta(),
  });

  return {
    authBootstrapMode,
    isAdmin,
    isAuthBootstrapPending: !isLoggedIn && publicAuthBootstrapPhase !== 'idle',
    isAuthLoading,
    isLoggedIn,
    userId,
  };
};
