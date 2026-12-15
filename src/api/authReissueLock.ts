import { DEFAULT_API_TIMEOUT_MS } from './httpClientCore';
import { AUTH_REISSUE_PENDING_STORAGE_KEY } from './authSessionGeneration';

export const AUTH_REISSUE_LOCK_NAME = 'kbo-platform-auth-reissue';
export { AUTH_REISSUE_PENDING_STORAGE_KEY };

// The marker value is JSON `{ owner, expiresAt }`:
// - `owner` is a per-claim random id so a claimant can tell, after writing, whether
//   its write is the one that survived (localStorage is last-writer-wins).
// - `expiresAt` (epoch ms) bounds how long a dead tab (closed mid-reissue) can block
//   everybody else. Without it the marker would stay forever and every later reissue
//   would be rejected. The TTL is a bit longer than the reissue request timeout, so a
//   live request never loses its marker, and the deliberately kept "uncertain
//   transport" marker self-heals once it expires.
export const AUTH_REISSUE_MARKER_TTL_MS = DEFAULT_API_TIMEOUT_MS + 5_000;
// Time between writing our claim and re-reading it. Concurrent claimants from other
// tabs write within the same task window, so after this delay the last write is the
// stable value that every claimant observes.
export const AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS = 60;

interface ReissueMarker {
  owner: string;
  expiresAt: number;
}

const LEGACY_MARKER_VALUE = 'pending';
const LEGACY_MARKER_OWNER = 'legacy';

let ownedClaimId: string | null = null;
let lastClaimExpiredSelf = false;

const createClaimId = (): string =>
  globalThis.crypto?.randomUUID?.()
  ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const serializeMarker = (marker: ReissueMarker): string => JSON.stringify(marker);

const parseMarker = (raw: string): ReissueMarker | null => {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { owner, expiresAt } = value as Partial<ReissueMarker>;
    if (typeof owner !== 'string' || typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) return null;
    return { owner, expiresAt };
  } catch {
    return null;
  }
};

// Returns the live marker, or null when there is none. Reads are side-effect free on
// storage: expired or unreadable markers are NOT removed here; `beginSharedAuthReissue`
// simply overwrites them with its own claim.
//
// Legacy value 'pending' (written before markers carried an expiry): its age is
// unknown, and an old-version tab may genuinely be mid-reissue during a deploy, so
// treating it as stale could let a second request reuse the same refresh cookie.
// Treating it as permanent is the bug being fixed. So this page remembers, in memory
// only, when it first observed that exact legacy value and treats it as expired one
// TTL after that first observation.
let legacyFirstObservedAt: number | null = null;

const readLiveMarker = (storage: Storage): ReissueMarker | null => {
  const raw = storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  const now = Date.now();

  if (raw === LEGACY_MARKER_VALUE) {
    if (legacyFirstObservedAt === null) legacyFirstObservedAt = now;
    const expiresAt = legacyFirstObservedAt + AUTH_REISSUE_MARKER_TTL_MS;
    return expiresAt > now ? { owner: LEGACY_MARKER_OWNER, expiresAt } : null;
  }
  legacyFirstObservedAt = null;

  if (raw === null) return null;
  const marker = parseMarker(raw);
  return marker && marker.expiresAt > now ? marker : null;
};

const delay = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });

const hasWebLocks = (): boolean => typeof navigator !== 'undefined' && Boolean(navigator.locks);

// Claims the cross-tab marker. With Web Locks the lock already provides cross-tab
// exclusion, so the claim is immediate (the marker only records the uncertain-result
// barrier). Without Web Locks, localStorage has no compare-and-set, so the claim is
// write-then-verify: write our unique id, wait briefly, and proceed only if our id is
// still the stored, unexpired value. When two tabs race (both saw no marker), both
// write, one write is last, and only that tab sees its own id on re-read; the loser
// returns false and must not send a reissue with the old refresh cookie.
export const beginSharedAuthReissue = async (): Promise<boolean> => {
  lastClaimExpiredSelf = false;
  if (typeof window === 'undefined') return true;

  const storage = window.localStorage;
  if (readLiveMarker(storage) !== null) return false;

  const claimId = createClaimId();
  storage.setItem(
    AUTH_REISSUE_PENDING_STORAGE_KEY,
    serializeMarker({ owner: claimId, expiresAt: Date.now() + AUTH_REISSUE_MARKER_TTL_MS }),
  );
  legacyFirstObservedAt = null;

  if (!hasWebLocks()) {
    await delay(AUTH_REISSUE_CLAIM_VERIFY_DELAY_MS);

    const stored = storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
    const marker = stored === null ? null : parseMarker(stored);
    if (marker?.owner !== claimId) return false;
    if (marker.expiresAt <= Date.now()) {
      lastClaimExpiredSelf = true;
      return false;
    }
  }

  ownedClaimId = claimId;
  return true;
};

export const wasOwnSharedAuthReissueClaimExpired = (): boolean => lastClaimExpiredSelf;

export const getSharedAuthReissueRemainingMs = (): number | null => {
  if (typeof window === 'undefined') return null;
  try {
    const marker = readLiveMarker(window.localStorage);
    return marker ? Math.max(0, marker.expiresAt - Date.now()) : 0;
  } catch {
    return null;
  }
};

export const isSharedAuthReissuePending = (): boolean | null => {
  if (typeof window === 'undefined') return null;
  return readLiveMarker(window.localStorage) !== null;
};

// Only removes a marker this tab still owns: after the TTL elapsed another tab may
// have reclaimed it and started its own reissue, which must not be released here.
export const completeSharedAuthReissue = (): void => {
  if (typeof window === 'undefined') return;

  const claimId = ownedClaimId;
  ownedClaimId = null;
  if (claimId === null) return;

  const storage = window.localStorage;
  const stored = storage.getItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  if (stored === null) return;
  if (parseMarker(stored)?.owner === claimId) {
    storage.removeItem(AUTH_REISSUE_PENDING_STORAGE_KEY);
  }
};

export const clearSharedAuthReissueForNewLogin = (): void => {
  ownedClaimId = null;
  lastClaimExpiredSelf = false;
  legacyFirstObservedAt = null;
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
// around the network request. That marker is a claim-and-verify guard (see
// `beginSharedAuthReissue`), not a true lock, but it is the strongest cross-tab
// primitive such a browser offers.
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
