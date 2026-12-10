import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SCROLL_RESTORE_MAX_AGE_MS,
  readScrollPosition,
  saveScrollPosition,
} from './scrollRestoration';

const createStorage = () => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
};

test('저장한 스크롤 위치를 history entry 키별로 읽어온다', () => {
  const storage = createStorage();
  saveScrollPosition('entry-a', 3555.4, { storage, now: 1000 });

  assert.equal(readScrollPosition('entry-a', { storage, now: 2000 }), 3555);
  assert.equal(readScrollPosition('entry-b', { storage, now: 2000 }), null);
});

test('맨 위 근처 위치는 저장하지 않고 기존 값을 지운다', () => {
  const storage = createStorage();
  saveScrollPosition('entry-a', 900, { storage, now: 1000 });
  saveScrollPosition('entry-a', 10, { storage, now: 1100 });

  assert.equal(readScrollPosition('entry-a', { storage, now: 1200 }), null);
});

test('오래된 위치와 손상된 값은 무시한다', () => {
  const storage = createStorage();
  saveScrollPosition('entry-a', 900, { storage, now: 0 });
  assert.equal(readScrollPosition('entry-a', { storage, now: SCROLL_RESTORE_MAX_AGE_MS + 1 }), null);

  storage.setItem('bega:scroll-restore:entry-b', '{not json');
  assert.equal(readScrollPosition('entry-b', { storage }), null);
});

test('저장소가 예외를 던져도 조용히 무시한다', () => {
  const throwingStorage = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };

  assert.doesNotThrow(() => saveScrollPosition('entry-a', 900, { storage: throwingStorage }));
  assert.equal(readScrollPosition('entry-a', { storage: throwingStorage }), null);
});
