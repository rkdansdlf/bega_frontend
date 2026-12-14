import {
  buildApiRequestHeaders,
  buildApiUrl,
  createTimeoutController,
  DEFAULT_API_TIMEOUT_MS,
  toJsonRequestBody,
} from './httpClientCore';
import {
  beginSharedAuthReissue,
  completeSharedAuthReissue,
  clearSharedAuthReissueForNewLogin,
  isSharedAuthReissuePending,
  AUTH_REISSUE_PENDING_STORAGE_KEY,
  withAuthReissueLock,
} from './authReissueLock';
import {
  assertAuthOperationCurrent, AuthOperationSupersededError,
  getAuthLogoutCompletion, getAuthOperationRevision, markAuthSessionRefreshed,
} from './authSessionGeneration';

interface InFlightReissue {
  lockController: AbortController;
  revision: number;
  result: Promise<boolean>;
  started: boolean;
  waiters: number;
}

let reissueInFlight: InFlightReissue | null = null;
let uncertainTransport = false;
const uncertainTransportWaiters = new Set<{
  resume: () => void;
  cancel: () => void;
}>();

const markUncertainTransport = (): void => {
  if (uncertainTransport) return;
  uncertainTransport = true;
};

const clearUncertainTransport = (): void => {
  uncertainTransport = false;
  for (const waiter of [...uncertainTransportWaiters]) waiter.resume();
};

let storageListenerWindow: Window | null = null;
const observeSharedAuthReissueChanges = (): void => {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  if (storageListenerWindow === window) return;

  storageListenerWindow = window;
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === AUTH_REISSUE_PENDING_STORAGE_KEY && event.newValue === null) {
      clearUncertainTransport();
    }
  });
};

const waitForUncertainTransport = (signal?: AbortSignal): Promise<void> => {
  if (!uncertainTransport) return Promise.resolve();
  if (signal?.aborted) return Promise.reject(signal.reason);

  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      uncertainTransportWaiters.delete(waiter);
      signal?.removeEventListener('abort', waiter.cancel);
    };
    const waiter = {
      resume: () => {
        cleanup();
        resolve();
      },
      cancel: () => {
        cleanup();
        reject(signal?.reason);
      },
    };
    uncertainTransportWaiters.add(waiter);
    signal?.addEventListener('abort', waiter.cancel, { once: true });
    if (!uncertainTransport) waiter.resume();
  });
};

export const clearAuthReissueUncertaintyForNewLogin = (): void => {
  observeSharedAuthReissueChanges();
  clearUncertainTransport();
  clearSharedAuthReissueForNewLogin();
};

observeSharedAuthReissueChanges();

const waitForPromiseWithAbort = <T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> => {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason);

  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      reject(signal.reason);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => { cleanup(); resolve(value); },
      (error: unknown) => { cleanup(); reject(error); },
    );
  });
};

const waitForFlight = (flight: InFlightReissue, signal?: AbortSignal): Promise<boolean> => {
  if (signal?.aborted) return Promise.reject(signal.reason);
  flight.waiters += 1;
  return waitForPromiseWithAbort(flight.result, signal).finally(() => {
    flight.waiters -= 1;
    if (flight.waiters === 0 && !flight.started) {
      flight.lockController.abort();
    }
  });
};

export const waitForAuthReissue = async (signal?: AbortSignal): Promise<void> => {
  observeSharedAuthReissueChanges();
  const flight = reissueInFlight;
  if (flight) {
    try {
      await waitForFlight(flight, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }
  // A rejected transport cannot prove that the server stopped mutating cookies.
  if (uncertainTransport) {
    await waitForUncertainTransport(signal);
  }
};

export const requestAuthReissue = async (
  revision = getAuthOperationRevision(),
  signal?: AbortSignal,
): Promise<boolean> => {
  observeSharedAuthReissueChanges();
  if (signal?.aborted) throw signal.reason;
  assertAuthOperationCurrent(revision);
  const logout = getAuthLogoutCompletion();
  if (logout) {
    // Logout may leave cookie mutation uncertain indefinitely; do not park a
    // refresh request behind that barrier or attach an aborting caller to it.
    throw new AuthOperationSupersededError();
  }
  if (uncertainTransport) {
    let sharedPending: boolean | null;
    try {
      sharedPending = isSharedAuthReissuePending();
    } catch {
      throw new AuthOperationSupersededError();
    }
    if (sharedPending !== false) throw new AuthOperationSupersededError();
    clearUncertainTransport();
  }

  while (reissueInFlight?.lockController.signal.aborted && !reissueInFlight.started) {
    const abandoned = reissueInFlight;
    await waitForPromiseWithAbort(abandoned.result.then(() => undefined, () => undefined), signal);
    assertAuthOperationCurrent(revision);
  }
  if (reissueInFlight && reissueInFlight.revision !== revision) {
    await waitForAuthReissue(signal);
    assertAuthOperationCurrent(revision);
  }
  if (!reissueInFlight) {
    const flight: InFlightReissue = {
      lockController: new AbortController(),
      revision,
      result: Promise.resolve(false),
      started: false,
      waiters: 0,
    };
    flight.result = Promise.resolve().then(() => withAuthReissueLock(async () => {
        flight.started = true;
        if (flight.waiters === 0) throw new AuthOperationSupersededError();
        assertAuthOperationCurrent(revision);
        const requestBody = toJsonRequestBody({});
        const requestUrl = buildApiUrl('/auth/reissue');
        const requestHeaders = buildApiRequestHeaders(requestBody);
        let response: Response;
        let canStart: boolean;
        try {
          canStart = await beginSharedAuthReissue();
        } catch {
          throw new Error('Authentication refresh coordination is unavailable');
        }
        if (!canStart) throw new AuthOperationSupersededError();

        // The claim may have waited out a verify delay; do not send the request if the
        // session changed meanwhile, and give the claimed marker back.
        try {
          assertAuthOperationCurrent(revision);
          if (getAuthLogoutCompletion()) throw new AuthOperationSupersededError();
        } catch (error) {
          try {
            completeSharedAuthReissue();
          } catch {
            markUncertainTransport();
          }
          throw error;
        }

        // Created only after the claim so the verify delay does not eat the timeout.
        const timeout = createTimeoutController(DEFAULT_API_TIMEOUT_MS);
        try {
          try {
            response = await fetch(requestUrl, {
              credentials: 'include',
              method: 'POST',
              headers: requestHeaders,
              body: requestBody,
              signal: timeout.signal,
            });
          } catch {
            // Do not clear the shared marker: a separate tab cannot know whether
            // the server rotated the cookie before this transport failed.
            markUncertainTransport();
            throw new AuthOperationSupersededError();
          }

          if (!response.ok && response.status >= 500) {
            // A server error can arrive after refresh state or response cookies
            // were mutated. Keep other tabs from retrying the same old cookie.
            markUncertainTransport();
            throw new AuthOperationSupersededError();
          }

          try {
            completeSharedAuthReissue();
          } catch {
            markUncertainTransport();
            throw new AuthOperationSupersededError();
          }
        } finally {
          timeout.cleanup();
        }

        assertAuthOperationCurrent(revision);
        if (!response.ok) {
          throw new Error(`Reissue failed with status ${response.status}`);
        }

        markAuthSessionRefreshed();
        return true;
      }, flight.lockController.signal)).finally(() => {
      if (reissueInFlight === flight) reissueInFlight = null;
    });
    reissueInFlight = flight;
  }

  const flight = reissueInFlight;
  if (!flight) throw new AuthOperationSupersededError();
  const result = await waitForFlight(flight, signal);
  assertAuthOperationCurrent(revision);
  return result;
};
