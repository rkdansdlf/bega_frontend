import assert from 'node:assert/strict';
import test from 'node:test';

import {
  beginHomeBootstrapCacheRequest,
  clearHomeBootstrapCacheForTests,
  getHomeBootstrapCacheSizeForTests,
  readCachedHomeBootstrap,
  writeCachedHomeBootstrap,
} from './homeBootstrapCache';

test('home bootstrap cache evicts entries while idle after its stale-time boundary', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  let monotonicNow = 0;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);

  const date = new Date(2026, 3, 2, 12);
  const response = {
    selectedDate: '2026-04-02',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
  };

  const requestId = beginHomeBootstrapCacheRequest(date);
  writeCachedHomeBootstrap(date, response, requestId);
  assert.equal(getHomeBootstrapCacheSizeForTests(), 1);

  monotonicNow = 60_000;
  t.mock.timers.tick(60_000);
  assert.equal(getHomeBootstrapCacheSizeForTests(), 1);

  monotonicNow += 1;
  t.mock.timers.tick(1);
  assert.equal(getHomeBootstrapCacheSizeForTests(), 0);
  assert.equal(readCachedHomeBootstrap(date), null);
});

test('home bootstrap cache discards future-dated entries after the clock moves backward', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  let monotonicNow = 60_000;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);

  const date = new Date(2026, 3, 2, 12);
  const response = {
    selectedDate: '2026-04-02',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
  };

  const requestId = beginHomeBootstrapCacheRequest(date);
  writeCachedHomeBootstrap(date, response, requestId);
  assert.equal(getHomeBootstrapCacheSizeForTests(), 1);

  monotonicNow -= 1_000;
  assert.equal(readCachedHomeBootstrap(date), null);
  assert.equal(getHomeBootstrapCacheSizeForTests(), 0);
});

test('a late older bootstrap response cannot replace the latest cached response', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  const date = new Date(2026, 3, 2, 12);
  const olderResponse = {
    selectedDate: '2026-04-02',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
    loadState: { isFallback: true },
  };
  const latestResponse = {
    ...olderResponse,
    loadState: { isFallback: false },
  };

  const olderRequestId = beginHomeBootstrapCacheRequest(date);
  const latestRequestId = beginHomeBootstrapCacheRequest(date);

  assert.equal(writeCachedHomeBootstrap(date, latestResponse, latestRequestId), true);
  assert.equal(writeCachedHomeBootstrap(date, olderResponse, olderRequestId), false);
  assert.deepEqual(readCachedHomeBootstrap(date), latestResponse);
});

test('bootstrap requests for different dates can both populate their caches', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  const firstDate = new Date(2026, 3, 2, 12);
  const secondDate = new Date(2026, 3, 3, 12);
  const firstResponse = {
    selectedDate: '2026-04-02',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
  };
  const secondResponse = {
    ...firstResponse,
    selectedDate: '2026-04-03',
  };
  const firstRequestId = beginHomeBootstrapCacheRequest(firstDate);
  const secondRequestId = beginHomeBootstrapCacheRequest(secondDate);

  assert.equal(writeCachedHomeBootstrap(secondDate, secondResponse, secondRequestId), true);
  assert.equal(writeCachedHomeBootstrap(firstDate, firstResponse, firstRequestId), true);
  assert.deepEqual(readCachedHomeBootstrap(firstDate), firstResponse);
  assert.deepEqual(readCachedHomeBootstrap(secondDate), secondResponse);
});

test('home bootstrap request tracking stays bounded and rejects an evicted request', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  const oldDate = new Date(2026, 0, 1, 12);
  const oldRequestId = beginHomeBootstrapCacheRequest(oldDate);
  let latestDate = oldDate;
  let latestRequestId = oldRequestId;
  for (let day = 2; day <= 129; day += 1) {
    latestDate = new Date(2026, 0, day, 12);
    latestRequestId = beginHomeBootstrapCacheRequest(latestDate);
  }

  const response = {
    selectedDate: '2026-01-01',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
  };

  assert.equal(writeCachedHomeBootstrap(oldDate, response, oldRequestId), false);
  assert.equal(writeCachedHomeBootstrap(latestDate, response, latestRequestId), true);
});

test('clearing the home cache invalidates outstanding bootstrap cache writes', (t) => {
  clearHomeBootstrapCacheForTests();
  t.after(clearHomeBootstrapCacheForTests);

  const date = new Date(2026, 3, 2, 12);
  const requestId = beginHomeBootstrapCacheRequest(date);
  const response = {
    selectedDate: '2026-04-02',
    leagueStartDates: { regularSeasonStart: '2026-03-28' },
    navigation: { hasPrev: false, hasNext: false },
    games: [],
    scheduledGamesWindow: [],
  };

  clearHomeBootstrapCacheForTests();

  assert.equal(writeCachedHomeBootstrap(date, response, requestId), false);
  assert.equal(readCachedHomeBootstrap(date), null);
});
