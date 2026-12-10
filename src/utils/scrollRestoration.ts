export const SCROLL_RESTORE_STORAGE_PREFIX = 'bega:scroll-restore:';
export const SCROLL_RESTORE_MAX_AGE_MS = 30 * 60 * 1000;
export const SCROLL_RESTORE_MIN_OFFSET_PX = 80;

type ScrollRestoreStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

type StoredScrollPosition = {
  y: number;
  savedAt: number;
};

const resolveStorage = (storage?: ScrollRestoreStorage): ScrollRestoreStorage | null => {
  if (storage) {
    return storage;
  }
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

const buildStorageKey = (key: string) => `${SCROLL_RESTORE_STORAGE_PREFIX}${key}`;

export const saveScrollPosition = (
  key: string,
  y: number,
  options: { now?: number; storage?: ScrollRestoreStorage } = {},
): void => {
  const storage = resolveStorage(options.storage);
  if (!storage || !key) {
    return;
  }

  try {
    if (!Number.isFinite(y) || y < SCROLL_RESTORE_MIN_OFFSET_PX) {
      storage.removeItem(buildStorageKey(key));
      return;
    }
    const payload: StoredScrollPosition = { y: Math.round(y), savedAt: options.now ?? Date.now() };
    storage.setItem(buildStorageKey(key), JSON.stringify(payload));
  } catch {
    // 스크롤 위치 복원은 편의 기능이므로 저장소 오류는 무시한다.
  }
};

export const readScrollPosition = (
  key: string,
  options: { now?: number; storage?: ScrollRestoreStorage } = {},
): number | null => {
  const storage = resolveStorage(options.storage);
  if (!storage || !key) {
    return null;
  }

  try {
    const raw = storage.getItem(buildStorageKey(key));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredScrollPosition> | null;
    const y = parsed?.y;
    const savedAt = parsed?.savedAt;
    if (typeof y !== 'number' || typeof savedAt !== 'number' || !Number.isFinite(y) || y < SCROLL_RESTORE_MIN_OFFSET_PX) {
      return null;
    }
    if ((options.now ?? Date.now()) - savedAt > SCROLL_RESTORE_MAX_AGE_MS) {
      storage.removeItem(buildStorageKey(key));
      return null;
    }
    return y;
  } catch {
    return null;
  }
};

export const readHistoryEntryIndex = (): number | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  const state = window.history.state as { idx?: unknown } | null;
  return typeof state?.idx === 'number' ? state.idx : null;
};

let lastPopstateEntryIndex: number | null = null;

if (typeof window !== 'undefined') {
  // 뒤로/앞으로 이동(popstate)만 감지한다. pushState/replaceState는 이 이벤트를 발생시키지 않는다.
  window.addEventListener('popstate', () => {
    lastPopstateEntryIndex = readHistoryEntryIndex();
  });
}

/**
 * 현재 history entry가 뒤로/앞으로 이동으로 도착한 entry인지 확인한다.
 * 메뉴 클릭 같은 새 진입(push)은 popstate가 없으므로 false가 되어 맨 위에서 시작한다.
 */
export const isReturningToHistoryEntry = (): boolean => {
  const currentIndex = readHistoryEntryIndex();
  return currentIndex !== null && lastPopstateEntryIndex === currentIndex;
};

export const resetPopstateTrackingForTest = (): void => {
  lastPopstateEntryIndex = null;
};
