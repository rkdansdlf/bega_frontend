import {
  buildApiRequestHeaders,
  buildApiUrl,
  createTimeoutController,
  DEFAULT_API_TIMEOUT_MS,
  toJsonRequestBody,
} from './httpClientCore';
import {
  AUTH_REISSUE_MARKER_TTL_MS,
  AUTH_REISSUE_PENDING_STORAGE_KEY,
  beginSharedAuthReissue,
  completeSharedAuthReissue,
  clearSharedAuthReissueForNewLogin,
  getSharedAuthReissueRemainingMs,
  isSharedAuthReissuePending,
  wasOwnSharedAuthReissueClaimExpired,
  withAuthReissueLock,
} from './authReissueLock';
import {
  assertAuthOperationCurrent, AuthOperationSupersededError, AuthReissueClaimLostError,
  getAuthLogoutCompletion, getAuthOperationRevision, isAuthLogoutPending, markAuthSessionRefreshed,
  registerAuthReissueNewLoginHandler, subscribeAuthOperationRevision,
} from './authSessionGeneration';

const SHARED_MARKER_POLL_INTERVAL_MS = 250;
const SHARED_MARKER_BOUND_MARGIN_MS = 50;
const SHARED_CLAIM_MAX_ATTEMPTS = 4;

interface InFlightReissue {
  lockController: AbortController;
  waitAbortController: AbortController;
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

  const remainingMs = getSharedAuthReissueRemainingMs();
  if (remainingMs === 0) {
    clearUncertainTransport();
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cleanup = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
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
    if (!uncertainTransport) {
      waiter.resume();
      return;
    }

    if (remainingMs !== null) {
      let elapsedMs = 0;
      const scheduleExpiry = (delayMs: number) => {
        timer = setTimeout(() => {
          timer = undefined;
          elapsedMs += delayMs;
          if (!uncertainTransport) {
            waiter.resume();
            return;
          }
          const left = getSharedAuthReissueRemainingMs();
          if (left === null || left <= 0 || elapsedMs >= remainingMs + SHARED_MARKER_BOUND_MARGIN_MS) {
            clearUncertainTransport();
          } else {
            scheduleExpiry(left);
          }
        }, delayMs);
      };
      scheduleExpiry(remainingMs);
    }
  });
};

export const clearAuthReissueUncertaintyForNewLogin = (): void => {
  observeSharedAuthReissueChanges();
  clearUncertainTransport();
  clearSharedAuthReissueForNewLogin();
};

registerAuthReissueNewLoginHandler(clearAuthReissueUncertaintyForNewLogin);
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
    if (flight.waiters === 0) {
      if (!flight.started) flight.lockController.abort();
      flight.waitAbortController.abort();
    }
  });
};

const waitForSharedMarkerRelease = (
  revision: number,
  flight: InFlightReissue,
  abortSignal: AbortSignal,
): Promise<void> => {
  if (abortSignal.aborted || flight.waiters === 0) {
    return Promise.reject(new AuthOperationSupersededError());
  }
  try {
    assertAuthOperationCurrent(revision);
    if (getAuthLogoutCompletion()) return Promise.reject(new AuthOperationSupersededError());
  } catch (error) {
    return Promise.reject(error);
  }

  const initialRemainingMs = getSharedAuthReissueRemainingMs();
  if (initialRemainingMs === null) {
    return Promise.reject(new AuthOperationSupersededError());
  }
  if (initialRemainingMs === 0) {
    return Promise.resolve();
  }

  const maxWaitMs = AUTH_REISSUE_MARKER_TTL_MS + SHARED_MARKER_BOUND_MARGIN_MS;
  const boundMs = Math.min(initialRemainingMs + SHARED_MARKER_BOUND_MARGIN_MS, maxWaitMs);
  const deadlineAt = Date.now() + boundMs;

  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeRevision: (() => void) | undefined;
    let elapsedScheduledMs = 0;

    const cleanup = () => {
      if (pollTimer !== undefined) {
        clearTimeout(pollTimer);
        pollTimer = undefined;
      }
      if (expiryTimer !== undefined) {
        clearTimeout(expiryTimer);
        expiryTimer = undefined;
      }
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('storage', onStorage);
      }
      abortSignal.removeEventListener('abort', onSuperseded);
      unsubscribeRevision?.();
      unsubscribeRevision = undefined;
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const fail = (error: unknown = new AuthOperationSupersededError()) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const onSuperseded = () => {
      fail(new AuthOperationSupersededError());
    };

    const checkPending = () => {
      if (settled) return;
      if (abortSignal.aborted || flight.waiters === 0) {
        onSuperseded();
        return;
      }
      try {
        assertAuthOperationCurrent(revision);
        if (getAuthLogoutCompletion()) {
          onSuperseded();
          return;
        }
        if (isSharedAuthReissuePending() === false) {
          finish();
        }
      } catch (error) {
        fail(error);
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== AUTH_REISSUE_PENDING_STORAGE_KEY && event.key !== null) return;
      checkPending();
    };

    const schedulePoll = () => {
      if (settled) return;
      pollTimer = setTimeout(() => {
        pollTimer = undefined;
        checkPending();
        schedulePoll();
      }, SHARED_MARKER_POLL_INTERVAL_MS);
    };

    const scheduleExpiry = (delayMs: number) => {
      if (expiryTimer !== undefined) clearTimeout(expiryTimer);
      expiryTimer = setTimeout(() => {
        expiryTimer = undefined;
        elapsedScheduledMs += delayMs;
        if (settled) return;
        const left = getSharedAuthReissueRemainingMs();
        if (left === null || left <= 0 || Date.now() >= deadlineAt || elapsedScheduledMs >= boundMs) {
          finish();
          return;
        }
        scheduleExpiry(Math.min(left, Math.max(1, boundMs - elapsedScheduledMs)));
      }, Math.max(0, delayMs));
    };

    abortSignal.addEventListener('abort', onSuperseded, { once: true });
    unsubscribeRevision = subscribeAuthOperationRevision((nextRevision) => {
      if (nextRevision !== revision || isAuthLogoutPending()) {
        onSuperseded();
      }
    });
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', onStorage);
    }

    scheduleExpiry(Math.min(initialRemainingMs, AUTH_REISSUE_MARKER_TTL_MS));
    schedulePoll();
    checkPending();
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
      waitAbortController: new AbortController(),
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
        const hasWebLocks = typeof navigator !== 'undefined' && Boolean(navigator.locks);
        const claimSharedReissue = async (): Promise<boolean> => {
          try {
            return await beginSharedAuthReissue();
          } catch {
            throw new Error('Authentication refresh coordination is unavailable');
          }
        };

        let canStart = await claimSharedReissue();
        if (!canStart) {
          if (hasWebLocks || typeof window === 'undefined' || wasOwnSharedAuthReissueClaimExpired()) {
            throw new AuthOperationSupersededError();
          }
          // With 3+ tabs several losers queue behind each winner, so wait -> claim is
          // repeated, bounded by an attempt cap and one marker TTL. Losing every claim
          // means the shared state never settled: report that distinctly.
          const deadlineAt = Date.now() + AUTH_REISSUE_MARKER_TTL_MS + SHARED_MARKER_BOUND_MARGIN_MS;
          for (let attempt = 0; !canStart; attempt += 1) {
            if (attempt >= SHARED_CLAIM_MAX_ATTEMPTS || Date.now() >= deadlineAt) {
              throw new AuthReissueClaimLostError();
            }
            await waitForSharedMarkerRelease(revision, flight, flight.waitAbortController.signal);
            assertAuthOperationCurrent(revision);
            if (flight.waiters === 0 || getAuthLogoutCompletion()) {
              throw new AuthOperationSupersededError();
            }
            canStart = await claimSharedReissue();
          }
        }

        // The claim may have waited out a verify delay; do not send the request if the
        // session changed meanwhile, and give the claimed marker back.
        try {
          assertAuthOperationCurrent(revision);
          if (getAuthLogoutCompletion()) throw new AuthOperationSupersededError();
        } catch (error) {
          try {
            completeSharedAuthReissue();
          } catch {
            // Request was not sent; transport is not uncertain.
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
