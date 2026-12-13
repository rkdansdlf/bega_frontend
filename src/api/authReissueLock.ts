export const AUTH_REISSUE_LOCK_NAME = 'kbo-platform-auth-reissue';
export const AUTH_REISSUE_PENDING_STORAGE_KEY = 'kbo-platform-auth-reissue-pending';

export const beginSharedAuthReissue = (): boolean => {
  if (typeof window === 'undefined') return true;

  const storage = window.localStorage;
  if (storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) !== null) return false;
  storage.setItem(AUTH_REISSUE_PENDING_STORAGE_KEY, 'pending');
  return true;
};

export const isSharedAuthReissuePending = (): boolean | null => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY) !== null;
};

export const completeSharedAuthReissue = (): void => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
};

export const clearSharedAuthReissueForNewLogin = (): void => {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
    }
  } catch {
    // A fresh login must complete even when browser storage is unavailable.
  }
};

export const withAuthReissueLock = <T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> => {
  const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!lockManager && typeof window === 'undefined') {
    return operation();
  }
  if (!lockManager) {
    throw new Error('Web Locks are required to safely renew a browser session');
  }

  return lockManager.request<Promise<T>>(
    AUTH_REISSUE_LOCK_NAME,
    { mode: 'exclusive', signal },
    operation,
  ).then((result) => result);
};
