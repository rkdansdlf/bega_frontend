let currentSessionGeneration = 0;
let expiredSessionGeneration: number | null = null;
let sessionEpoch = 0;
let operationRevision = 0;
let logoutIntent: number | null = null;
let logoutCompletion: Promise<boolean> | null = null;
const authOperationRevisionListeners = new Set<(revision: number) => void>();

const notifyAuthOperationRevisionListeners = (revision: number): void => {
  for (const listener of authOperationRevisionListeners) {
    try {
      listener(revision);
    } catch (error) {
      console.error('[authSessionGeneration] revision listener failed.', error);
    }
  }
};

const advanceAuthOperationRevision = (): number => {
  operationRevision += 1;
  notifyAuthOperationRevisionListeners(operationRevision);
  return operationRevision;
};

export const AUTH_REISSUE_PENDING_STORAGE_KEY = 'kbo-platform-auth-reissue-pending';

let clearAuthReissueNewLoginHandler: (() => void) | null = null;

export const registerAuthReissueNewLoginHandler = (handler: () => void): void => {
  clearAuthReissueNewLoginHandler = handler;
};

export const clearAuthReissueStateForNewLogin = (): void => {
  if (clearAuthReissueNewLoginHandler) {
    clearAuthReissueNewLoginHandler();
    return;
  }
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
    }
  } catch {
    // A fresh login must complete even when browser storage is unavailable.
  }
};

export const getAuthLogoutCompletion = () => logoutCompletion;
export const trackAuthLogout = (completion: Promise<boolean>): void => {
  logoutCompletion = completion;
  void completion.then(() => {
    if (logoutCompletion === completion) logoutCompletion = null;
  });
};

export class AuthOperationSupersededError extends Error {
  constructor() { super('Authentication operation superseded or pending'); }
}
// Thrown only when a cross-tab reissue claim stays lost after the bounded wait/claim loop
// (not for 5xx, network errors, logout or revision changes), so the store can tell them apart.
export class AuthReissueClaimLostError extends AuthOperationSupersededError {}
export class AuthRequestNotDispatchedError extends Error {}

export const getAuthSessionEpoch = (): number => sessionEpoch;
export const getAuthOperationRevision = (): number => operationRevision;
export const subscribeAuthOperationRevision = (listener: (revision: number) => void): (() => void) => {
  authOperationRevisionListeners.add(listener);
  return () => authOperationRevisionListeners.delete(listener);
};
export const isAuthLogoutPending = (): boolean => logoutIntent !== null;
export const assertAuthOperationCurrent = (revision: number): void => {
  if (revision !== operationRevision || isAuthLogoutPending()) throw new AuthOperationSupersededError();
};
export const beginAuthLogout = (): number => {
  logoutIntent = advanceAuthOperationRevision();
  return logoutIntent;
};
export const finishAuthLogout = (intent: number): void => {
  if (logoutIntent === intent) logoutIntent = null;
};

export const markAuthSessionRefreshed = (): void => {
  currentSessionGeneration += 1;
  expiredSessionGeneration = null;
};

/**
 * Starts a fresh authenticated session generation. Late failures from a prior
 * generation remain deduplicated while the new session can report its own
 * expiry exactly once.
 */
export const markAuthSessionEstablished = (): void => {
  sessionEpoch += 1;
  advanceAuthOperationRevision();
  logoutIntent = null;
  markAuthSessionRefreshed();
};

export const getAuthSessionGeneration = (): number => currentSessionGeneration;

/** Claims the expiry notification slot for the current session generation. */
export const claimAuthSessionExpiry = (generation = currentSessionGeneration): boolean => {
  if (generation !== currentSessionGeneration) {
    return false;
  }

  if (expiredSessionGeneration === currentSessionGeneration) {
    return false;
  }

  expiredSessionGeneration = currentSessionGeneration;
  return true;
};
