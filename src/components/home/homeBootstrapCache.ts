import type { HomeBootstrapResponse } from '../../types/home';
import { formatDateForAPI } from '../../utils/home';
import { createTimedMap } from '../../utils/expiredMapEntries';

const HOME_BOOTSTRAP_CACHE_STALE_MS = 60 * 1000;
const HOME_BOOTSTRAP_CACHE_REQUEST_KEY_LIMIT = 128;
// Keep the cached fallback fresh through the final millisecond of stale time.
const homeBootstrapCache = createTimedMap<string, HomeBootstrapResponse>(HOME_BOOTSTRAP_CACHE_STALE_MS + 1);
const homeBootstrapCacheRequests = new Map<string, number>();
let nextHomeBootstrapCacheRequestId = 0;

export const beginHomeBootstrapCacheRequest = (date: Date): number => {
  const requestId = ++nextHomeBootstrapCacheRequestId;
  const key = formatDateForAPI(date);
  homeBootstrapCacheRequests.delete(key);
  homeBootstrapCacheRequests.set(key, requestId);
  if (homeBootstrapCacheRequests.size > HOME_BOOTSTRAP_CACHE_REQUEST_KEY_LIMIT) {
    const oldestKey = homeBootstrapCacheRequests.keys().next().value;
    if (oldestKey !== undefined) {
      homeBootstrapCacheRequests.delete(oldestKey);
    }
  }
  return requestId;
};

export const readCachedHomeBootstrap = (date: Date): HomeBootstrapResponse | null => (
  homeBootstrapCache.get(formatDateForAPI(date)) ?? null
);

export const writeCachedHomeBootstrap = (
  date: Date,
  data: HomeBootstrapResponse,
  requestId: number,
): boolean => {
  const key = formatDateForAPI(date);
  if (homeBootstrapCacheRequests.get(key) !== requestId) {
    return false;
  }

  homeBootstrapCache.set(key, data);
  return true;
};

export const clearHomeBootstrapCacheForTests = () => {
  homeBootstrapCache.clear();
  homeBootstrapCacheRequests.clear();
};

export const getHomeBootstrapCacheSizeForTests = () => homeBootstrapCache.size;
