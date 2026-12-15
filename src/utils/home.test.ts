import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheLeagueStartDates, getCachedLeagueStartDates } from './home';

const STORAGE_KEY = 'kbo:leagueStartDates';

const installLocalStorage = (t: test.TestContext, initial: Record<string, string> = {}) => {
  const store = new Map<string, string>(Object.entries(initial));
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  const previousWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { localStorage };
  t.after(() => {
    (globalThis as { window?: unknown }).window = previousWindow;
  });
  return store;
};

test('getCachedLeagueStartDates는 저장된 값이 없으면 추정 날짜 대신 null을 반환한다', (t) => {
  installLocalStorage(t);

  assert.equal(getCachedLeagueStartDates(), null);
});

test('getCachedLeagueStartDates는 window가 없으면 null을 반환한다', () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined');
  assert.equal(getCachedLeagueStartDates(), null);
});

test('getCachedLeagueStartDates는 깨진 저장값을 무시한다', (t) => {
  installLocalStorage(t, {
    [STORAGE_KEY]: JSON.stringify({ regularSeasonStart: 'not-a-date' }),
  });
  assert.equal(getCachedLeagueStartDates(), null);
});

test('포스트시즌 일정이 아직 없는(null) 서버 응답도 저장하고 다시 읽는다', (t) => {
  const store = installLocalStorage(t);
  const dates = {
    regularSeasonStart: '2026-03-28',
    postseasonStart: null,
    koreanSeriesStart: null,
  };

  cacheLeagueStartDates(dates);

  assert.equal(store.get(STORAGE_KEY), JSON.stringify(dates));
  assert.deepEqual(getCachedLeagueStartDates(), dates);
});

test('정규시즌 시작일이 없는 값은 저장하지 않는다', (t) => {
  const store = installLocalStorage(t);

  cacheLeagueStartDates({ regularSeasonStart: '' });

  assert.equal(store.has(STORAGE_KEY), false);
});
