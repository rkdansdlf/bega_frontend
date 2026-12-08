import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildStadiumDetailRoute,
  describeFetchFailure,
  fetchJson,
  githubAnnotation,
  resolveApiBaseUrl,
} from './seo-dynamic-pages.mjs';

test('stadium detail route builds www-canonical path and unique title', () => {
  const route = buildStadiumDetailRoute({
    stadiumId: 'JAMSIL',
    stadiumName: '잠실야구장',
    team: 'LG,OB',
  });

  assert.equal(route.path, '/stadium/JAMSIL');
  assert.match(route.title, /잠실야구장/);
  assert.match(route.description, /잠실야구장/);
  assert.equal(route.priority, '0.7');
});

test('resolveApiBaseUrl normalizes /api and absolute API origins', () => {
  const previous = process.env.VITE_API_BASE_URL;
  const previousSitemap = process.env.SITEMAP_API_BASE_URL;
  const previousBackend = process.env.BACKEND_BASE_URL;
  try {
    delete process.env.SITEMAP_API_BASE_URL;
    delete process.env.BACKEND_BASE_URL;
    process.env.VITE_API_BASE_URL = '/api';
    assert.equal(resolveApiBaseUrl(), 'https://api.begabaseball.xyz');

    process.env.VITE_API_BASE_URL = 'https://api.begabaseball.xyz/api';
    assert.equal(resolveApiBaseUrl(), 'https://api.begabaseball.xyz');

    process.env.SITEMAP_API_BASE_URL = 'https://api.example.test';
    assert.equal(resolveApiBaseUrl(), 'https://api.example.test');
  } finally {
    if (previous === undefined) delete process.env.VITE_API_BASE_URL;
    else process.env.VITE_API_BASE_URL = previous;
    if (previousSitemap === undefined) delete process.env.SITEMAP_API_BASE_URL;
    else process.env.SITEMAP_API_BASE_URL = previousSitemap;
    if (previousBackend === undefined) delete process.env.BACKEND_BASE_URL;
    else process.env.BACKEND_BASE_URL = previousBackend;
  }
});

test('stadium ids are validated before being used in prerender/sitemap paths', async () => {
  const { filterSafeStadiums, isSafeStadiumId } = await import('./seo-dynamic-pages.mjs');
  assert.equal(isSafeStadiumId('JAMSIL'), true);
  assert.equal(isSafeStadiumId('sajik_2-b'), true);
  for (const bad of ['../../etc', '..', 'a/b', 'a\\b', 'a b', '', '%2e%2e', null, 7]) {
    assert.equal(isSafeStadiumId(bad), false, String(bad));
  }
  const warnings = [];
  const kept = filterSafeStadiums(
    [{ stadiumId: 'JAMSIL' }, { stadiumId: '../../../tmp/pwn' }, { stadiumId: 'GOCHEOK' }],
    { warn: (m) => warnings.push(m) },
  );
  assert.deepEqual(kept.map((s) => s.stadiumId), ['JAMSIL', 'GOCHEOK']);
  assert.equal(warnings.length, 1);
});

test('SEO_MIN_STADIUM_COUNT gate is env-configurable and disabled by default', async () => {
  const { assertMinStadiumCount, resolveMinStadiumCount } = await import('./seo-dynamic-pages.mjs');
  assert.equal(resolveMinStadiumCount({}), 0);
  assert.equal(resolveMinStadiumCount({ SEO_MIN_STADIUM_COUNT: 'abc' }), 0);
  assert.equal(resolveMinStadiumCount({ SEO_MIN_STADIUM_COUNT: '9' }), 9);
  assert.doesNotThrow(() => assertMinStadiumCount(0, 0));
  assert.doesNotThrow(() => assertMinStadiumCount(9, 9));
  assert.throws(() => assertMinStadiumCount(0, 9, 'api down'), /SEO_MIN_STADIUM_COUNT=9/);
});

test('script STADIUM_ID_PATTERN mirrors src/utils/stadiumId.ts', async () => {
  const { STADIUM_ID_PATTERN } = await import('./seo-dynamic-pages.mjs');
  const shared = await import('../src/utils/stadiumId.ts');
  assert.equal(STADIUM_ID_PATTERN.source, shared.STADIUM_ID_PATTERN.source);
  assert.equal(STADIUM_ID_PATTERN.flags, shared.STADIUM_ID_PATTERN.flags);
});

const URL_UNDER_TEST = 'https://api.example.test/api/stadiums';

const withFetch = async (stub, run) => {
  const original = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};

test('fetchJson reports a hung API as a timeout with the limit, elapsed time and URL', async () => {
  // 실제 장애처럼 응답이 영원히 오지 않다가 AbortController 로 중단되는 상황
  const hang = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('This operation was aborted', 'AbortError')));
  });

  await withFetch(hang, async () => {
    await assert.rejects(
      fetchJson(URL_UNDER_TEST, { timeoutMs: 30 }),
      (error) => {
        assert.match(error.message, /^timeout: no response within 30ms \(aborted after \d+ms\) for /);
        assert.ok(error.message.includes(URL_UNDER_TEST));
        assert.doesNotMatch(error.message, /This operation was aborted/);
        return true;
      },
    );
  });
});

test('fetchJson keeps the HTTP status and adds how fast the server answered', async () => {
  await withFetch(async () => ({ ok: false, status: 401, json: async () => ({}) }), async () => {
    await assert.rejects(
      fetchJson(URL_UNDER_TEST),
      (error) => {
        assert.match(error.message, new RegExp(`^HTTP 401 for ${URL_UNDER_TEST.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(answered in \\d+ms\\)$`));
        return true;
      },
    );
  });
});

test('fetchJson exposes the low-level network error code (DNS, refused, reset)', async () => {
  const dnsFailure = async () => {
    throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  };

  await withFetch(dnsFailure, async () => {
    await assert.rejects(
      fetchJson(URL_UNDER_TEST),
      /^Error: network error \[ENOTFOUND\]: fetch failed \(after \d+ms\) for https:\/\/api\.example\.test\/api\/stadiums$/,
    );
  });
});

test('fetchJson distinguishes an invalid JSON body from a network failure', async () => {
  const badBody = async () => ({ ok: true, status: 200, json: async () => JSON.parse('<html>') });

  await withFetch(badBody, async () => {
    await assert.rejects(fetchJson(URL_UNDER_TEST), /^Error: invalid JSON in response \(after \d+ms\)/);
  });
});

test('fetchJson still resolves the parsed body on success', async () => {
  await withFetch(async () => ({ ok: true, status: 200, json: async () => [{ stadiumId: 'JAMSIL' }] }), async () => {
    assert.deepEqual(await fetchJson(URL_UNDER_TEST), [{ stadiumId: 'JAMSIL' }]);
  });
});

test('describeFetchFailure handles non-Error throwables without crashing', () => {
  const error = describeFetchFailure('boom', { url: URL_UNDER_TEST, timeoutMs: 15000, elapsedMs: 12 });
  assert.match(error.message, /^network error: boom \(after 12ms\) for /);
});

test('githubAnnotation escapes newlines, percent signs and property separators', () => {
  assert.equal(
    githubAnnotation('error', 'Stadium API, unavailable: x', 'line1\nline2 100%'),
    '::error title=Stadium API%2C unavailable%3A x::line1%0Aline2 100%25',
  );
});
