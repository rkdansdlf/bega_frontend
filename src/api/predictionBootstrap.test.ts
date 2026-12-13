import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearPredictionBootstrapCacheForTests,
  fetchPredictionBootstrap,
  getPredictionBootstrapCacheSizeForTests,
} from './predictionBootstrap';

test('prediction bootstrap cache evicts an idle response at its TTL', async (t) => {
  clearPredictionBootstrapCacheForTests();
  t.after(clearPredictionBootstrapCacheForTests);

  let monotonicNow = 0;
  let requestCount = 0;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);
  t.mock.method(globalThis, 'fetch', async () => {
    requestCount += 1;
    return new Response(JSON.stringify({
      schedule: { date: '2026-04-02', games: [], hasPrev: false, hasNext: false },
      selectedGameId: null,
      selectedGameFound: false,
      detail: null,
      voteStatus: null,
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const first = await fetchPredictionBootstrap('2026-04-02');
  assert.equal(first.ok, true);
  assert.equal(getPredictionBootstrapCacheSizeForTests(), 1);

  monotonicNow = 30_000;
  t.mock.timers.tick(30_000);
  assert.equal(getPredictionBootstrapCacheSizeForTests(), 0);

  const second = await fetchPredictionBootstrap('2026-04-02');
  assert.equal(second.ok, true);
  assert.equal(requestCount, 2);
  assert.equal(getPredictionBootstrapCacheSizeForTests(), 1);
});
