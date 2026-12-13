import assert from 'node:assert/strict';
import test from 'node:test';

import { ClientErrorFingerprintCache } from './clientErrorReporterFingerprintCache';

test('suppresses duplicate fingerprints until their TTL expires', () => {
  const cache = new ClientErrorFingerprintCache(30_000, 2);

  assert.equal(cache.shouldReport('same-error', 0), true);
  assert.equal(cache.shouldReport('same-error', 30_000), false);
  assert.equal(cache.shouldReport('same-error', 30_001), true);
});

test('evicts the oldest fingerprint when the cache reaches its capacity', () => {
  const cache = new ClientErrorFingerprintCache(30_000, 2);

  assert.equal(cache.shouldReport('first', 100), true);
  assert.equal(cache.shouldReport('second', 101), true);
  assert.equal(cache.shouldReport('third', 102), true);

  assert.equal(cache.shouldReport('first', 103), true);
  assert.equal(cache.shouldReport('third', 104), false);
});

test('does not treat a timestamp of zero as a missing cache entry', () => {
  const cache = new ClientErrorFingerprintCache(30_000, 2);

  assert.equal(cache.shouldReport('zero-time', 0), true);
  assert.equal(cache.shouldReport('zero-time', 1), false);
});
