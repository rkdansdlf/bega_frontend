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

// Web Locks exist only in secure contexts (HTTPS, localhost) and modern engines.
// Plain-HTTP origins and older in-app webviews lack `navigator.locks`; failing the
// reissue there would silently end the login. In that case operations are
// serialized inside this page and cross-tab exclusion falls back to the
// localStorage marker (`beginSharedAuthReissue`) that the caller already holds
// around the network request. That marker is a best-effort guard, not an atomic
// lock, but it is the strongest cross-tab primitive such a browser offers.
let fallbackTail: Promise<void> = Promise.resolve();

const waitForPreviousFallbackOperation = (previous: Promise<void>, signal?: AbortSignal): Promise<void> => {
  if (!signal) return previous;
  if (signal.aborted) return Promise.reject(signal.reason);

  return new Promise<void>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    previous.then(
      () => { signal.removeEventListener('abort', onAbort); resolve(); },
      () => { signal.removeEventListener('abort', onAbort); resolve(); },
    );
  });
};

const runWithoutWebLocks = <T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> => {
  if (signal?.aborted) return Promise.reject(signal.reason);

  const previous = fallbackTail;
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => { release = resolve; });
  // The next caller waits for this slot even if this caller aborts early, so an
  // aborted waiter can never let two operations overlap.
  fallbackTail = previous.then(() => current);

  return waitForPreviousFallbackOperation(previous, signal)
    .then(() => operation())
    .finally(release);
};

export const withAuthReissueLock = <T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> => {
  const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!lockManager) {
    return typeof window === 'undefined' ? operation() : runWithoutWebLocks(operation, signal);
  }

  return lockManager.request<Promise<T>>(
    AUTH_REISSUE_LOCK_NAME,
    { mode: 'exclusive', signal },
    operation,
  ).then((result) => result);
};
