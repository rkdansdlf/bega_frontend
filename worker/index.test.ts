import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import worker, {
  buildCanonicalRedirect,
  isApiPath,
  isHtmlNavigation,
  shouldBlockPreviewHost,
  shouldRedirectToCanonicalOrigin,
} from './index';
import { isKnownSpaRoute, isStaticAssetPath } from './spaRoutes';

const readWranglerConfig = () => JSON.parse(
  readFileSync('wrangler.jsonc', 'utf-8').replace(/^\s*\/\/.*$/gm, ''),
);

test('redirects bare domain to canonical www host with path and query intact', async () => {
  const response = buildCanonicalRedirect(new URL('http://begabaseball.xyz/auth/callback?code=123'));

  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), 'https://www.begabaseball.xyz/auth/callback?code=123');
});

test('bridges legacy recovery query tokens without losing a browser fragment', async () => {
  let assetFetchCount = 0;
  const response = await worker.fetch(
    new Request('https://begabaseball.xyz/account/deletion/recovery?token=token%2Bwith%26reserved%3Dchars&redirect=%2Fhome#view=1'),
    { ASSETS: { fetch: async () => {
      assetFetchCount += 1;
      return new Response('unexpected');
    } } },
  );
  const html = await response.text();
  const inlineScript = html.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.match(response.headers.get('content-security-policy') ?? '', /script-src 'nonce-[a-f0-9]+'/);
  assert.equal(html.includes('token+with&reserved=chars'), false);
  assert.equal(html.includes('token%2Bwith%26reserved%3Dchars'), false);
  assert.equal(html.includes('fragment-secret'), false);
  assert.ok(inlineScript);
  assert.equal(assetFetchCount, 0);

  const destinations: string[] = [];
  const browserLocation = {
    href: 'https://begabaseball.xyz/account/deletion/recovery?token=query-secret&redirect=%2Fhome#token=fragment-secret&view=1',
    replace: (destination: string) => destinations.push(destination),
  };
  runInNewContext(inlineScript, { location: browserLocation, URL, URLSearchParams });
  const destination = new URL(destinations[0]);
  assert.equal(destination.origin, 'https://www.begabaseball.xyz');
  assert.equal(destination.search, '?redirect=%2Fhome');
  assert.equal(destination.hash, '#token=fragment-secret&view=1');
  assert.doesNotMatch(destinations[0], /query-secret/);

  destinations.length = 0;
  browserLocation.href = 'https://begabaseball.xyz/account/deletion/recovery?token=query-secret#/step?view=1';
  runInNewContext(inlineScript, { location: browserLocation, URL, URLSearchParams });
  const routeFragmentDestination = new URL(destinations[0]);
  assert.equal(routeFragmentDestination.hash, '#/step?view=1&token=query-secret');

  destinations.length = 0;
  browserLocation.href = 'https://begabaseball.xyz/account/deletion/recovery?token=query-valid#token=&view=1';
  runInNewContext(inlineScript, { location: browserLocation, URL, URLSearchParams });
  const emptyFragmentTokenDestination = new URL(destinations[0]);
  assert.equal(emptyFragmentTokenDestination.hash, '#token=query-valid&view=1');

  destinations.length = 0;
  browserLocation.href = 'https://begabaseball.xyz/account/deletion/recovery?token=&token=query-only&redirect=%2Fhome';
  runInNewContext(inlineScript, { location: browserLocation, URL, URLSearchParams });
  const queryOnlyDestination = new URL(destinations[0]);
  assert.equal(queryOnlyDestination.search, '?redirect=%2Fhome');
  assert.equal(queryOnlyDestination.hash, '#token=query-only');
});

test('redirects every non-canonical production origin to www HTTPS', () => {
  assert.equal(shouldRedirectToCanonicalOrigin(new URL('http://begabaseball.xyz')), true);
  assert.equal(shouldRedirectToCanonicalOrigin(new URL('https://begabaseball.xyz')), true);
  assert.equal(shouldRedirectToCanonicalOrigin(new URL('http://www.begabaseball.xyz')), true);
  assert.equal(shouldRedirectToCanonicalOrigin(new URL('https://www.begabaseball.xyz')), false);
});

test('identifies api paths that should not fall through to the SPA', () => {
  assert.equal(isApiPath('/api'), true);
  assert.equal(isApiPath('/api/auth/login'), true);
  assert.equal(isApiPath('/apis'), false);
  assert.equal(isApiPath('/auth/login'), false);
});

test('treats html accept headers as SPA navigations only for get or head requests', () => {
  assert.equal(isHtmlNavigation(new Request('https://www.begabaseball.xyz/home', {
    headers: { accept: 'text/html,application/xhtml+xml' },
  })), true);

  assert.equal(isHtmlNavigation(new Request('https://www.begabaseball.xyz/home', {
    method: 'POST',
    headers: { accept: 'text/html,application/xhtml+xml' },
  })), false);

  assert.equal(isHtmlNavigation(new Request('https://www.begabaseball.xyz/assets/app.js', {
    headers: { accept: '*/*' },
  })), false);
});

test('Cloudflare assets disable SPA not_found_handling so the worker owns soft-404 policy', () => {
  const wranglerConfig = readWranglerConfig();

  assert.equal(wranglerConfig.assets.html_handling, 'drop-trailing-slash');
  assert.equal(wranglerConfig.assets.not_found_handling, 'none');
  assert.equal(wranglerConfig.assets.run_worker_first, true);
});

test('blocks pages.dev preview hosts in production routing', () => {
  assert.equal(shouldBlockPreviewHost(new URL('https://preview.begabaseball.pages.dev')), true);
  assert.equal(shouldBlockPreviewHost(new URL('https://www.begabaseball.xyz')), false);
});

test('known SPA routes include static pages and stadium detail paths', () => {
  assert.equal(isKnownSpaRoute('/home'), true);
  assert.equal(isKnownSpaRoute('/stadium'), true);
  assert.equal(isKnownSpaRoute('/stadium/JAMSIL'), true);
  assert.equal(isKnownSpaRoute('/signup/verify-email'), true);
  assert.equal(isKnownSpaRoute('/mate/abc/chat'), true);
  assert.equal(isKnownSpaRoute('/this-does-not-exist-xyz'), false);
  assert.equal(isKnownSpaRoute('/totally/missing/route'), false);
});

test('static asset paths are detected by file extension', () => {
  assert.equal(isStaticAssetPath('/assets/index-abc.js'), true);
  assert.equal(isStaticAssetPath('/sitemap.xml'), true);
  assert.equal(isStaticAssetPath('/home'), false);
  assert.equal(isStaticAssetPath('/stadium/JAMSIL'), false);
});

test('worker redirects bare-domain requests before touching assets', async () => {
  let assetFetchCount = 0;

  const response = await worker.fetch(
    new Request('https://begabaseball.xyz/mypage?view=accountSettings'),
    {
      ASSETS: {
        fetch: async () => {
          assetFetchCount += 1;
          return new Response('unexpected');
        },
      },
    },
  );

  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), 'https://www.begabaseball.xyz/mypage?view=accountSettings');
  assert.equal(assetFetchCount, 0);
});

test('worker upgrades canonical host HTTP requests before touching assets', async () => {
  let assetFetchCount = 0;

  const response = await worker.fetch(
    new Request('http://www.begabaseball.xyz/home?source=legacy'),
    {
      ASSETS: {
        fetch: async () => {
          assetFetchCount += 1;
          return new Response('unexpected');
        },
      },
    },
  );

  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), 'https://www.begabaseball.xyz/home?source=legacy');
  assert.equal(assetFetchCount, 0);
});

test('worker returns 404 for pages.dev preview hosts before touching assets', async () => {
  let assetFetchCount = 0;

  const response = await worker.fetch(
    new Request('https://preview.begabaseball.pages.dev/mypage'),
    {
      ASSETS: {
        fetch: async () => {
          assetFetchCount += 1;
          return new Response('unexpected');
        },
      },
    },
  );

  assert.equal(response.status, 404);
  assert.equal(assetFetchCount, 0);
});

test('worker returns 404 for api paths on the frontend host', async () => {
  const response = await worker.fetch(
    new Request('https://www.begabaseball.xyz/api/auth/login'),
    {
      ASSETS: {
        fetch: async () => new Response('unexpected'),
      },
    },
  );

  assert.equal(response.status, 404);
});

test('worker delegates indexable no-slash SEO routes to the asset binding unchanged', async () => {
  const seenUrls: string[] = [];

  const response = await worker.fetch(
    new Request('https://www.begabaseball.xyz/home', {
      headers: { accept: 'text/html,application/xhtml+xml' },
    }),
    {
      ASSETS: {
        fetch: async (input) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          seenUrls.push(url);

          if (url === 'https://www.begabaseball.xyz/home') {
            return new Response('<html><title>home</title></html>', {
              status: 200,
              headers: { 'content-type': 'text/html' },
            });
          }

          return new Response('unexpected', { status: 500 });
        },
      },
    },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('location'), null);
  assert.deepEqual(seenUrls, [
    'https://www.begabaseball.xyz/home',
  ]);
});

test('worker falls back to index.html for known SPA routes missing a static asset', async () => {
  const seenUrls: string[] = [];

  const response = await worker.fetch(
    new Request('https://www.begabaseball.xyz/mypage', {
      headers: { accept: 'text/html,application/xhtml+xml' },
    }),
    {
      ASSETS: {
        fetch: async (input) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          seenUrls.push(url);

          if (new URL(url).pathname === '/') {
            return new Response('<html>ok</html>', {
              status: 200,
              headers: { 'content-type': 'text/html' },
            });
          }

          return new Response('missing', { status: 404 });
        },
      },
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(seenUrls, [
    'https://www.begabaseball.xyz/mypage',
    'https://www.begabaseball.xyz/',
  ]);
});

test('worker returns HTTP 404 for unknown HTML routes (soft-404 fix)', async () => {
  let assetFetchCount = 0;

  const response = await worker.fetch(
    new Request('https://www.begabaseball.xyz/this-does-not-exist-xyz', {
      headers: { accept: 'text/html,application/xhtml+xml' },
    }),
    {
      ASSETS: {
        fetch: async () => {
          assetFetchCount += 1;
          return new Response('unexpected', { status: 200 });
        },
      },
    },
  );

  assert.equal(response.status, 404);
  assert.equal(assetFetchCount, 0);
  const body = await response.text();
  assert.match(body, /페이지를 찾을 수 없습니다/);
  assert.match(body, /noindex,nofollow/);
});

test('worker does not SPA-fallback missing static assets', async () => {
  const seenUrls: string[] = [];

  const response = await worker.fetch(
    new Request('https://www.begabaseball.xyz/assets/missing-chunk.js', {
      headers: { accept: '*/*' },
    }),
    {
      ASSETS: {
        fetch: async (input) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          seenUrls.push(url);
          return new Response('missing', { status: 404 });
        },
      },
    },
  );

  assert.equal(response.status, 404);
  assert.deepEqual(seenUrls, [
    'https://www.begabaseball.xyz/assets/missing-chunk.js',
  ]);
});

const htmlNav = (path: string) => new Request(`https://www.begabaseball.xyz${path}`, {
  headers: { accept: 'text/html,application/xhtml+xml' },
});

test('worker serves prerendered stadium detail pages with 200', async () => {
  const seen: string[] = [];
  const response = await worker.fetch(htmlNav('/stadium/JAMSIL'), {
    ASSETS: {
      fetch: async (input) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        seen.push(url);
        return new Response('<html>jamsil</html>', { status: 200 });
      },
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(seen, ['https://www.begabaseball.xyz/stadium/JAMSIL']);
});

test('worker returns 404 (no SPA fallback) for non-prerendered stadium ids', async () => {
  const seen: string[] = [];
  const response = await worker.fetch(htmlNav('/stadium/fake-id'), {
    ASSETS: {
      fetch: async (input) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        seen.push(url);
        return url.endsWith('/index.html')
          ? new Response('<html>shell</html>', { status: 200 })
          : new Response('missing', { status: 404 });
      },
    },
  });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /noindex,nofollow/);
  assert.deepEqual(seen, ['https://www.begabaseball.xyz/stadium/fake-id']);
});

test('worker returns 404 for malformed stadium ids without touching assets', async () => {
  let calls = 0;
  const response = await worker.fetch(htmlNav('/stadium/a%20b'), {
    ASSETS: { fetch: async () => { calls += 1; return new Response('x', { status: 200 }); } },
  });
  assert.equal(response.status, 404);
  assert.equal(calls, 0);
});

test('worker spaRoutes stay in sync with AppRoutes', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const appRoutesSource = readFileSync(
    fileURLToPath(new URL('../src/components/AppRoutes.tsx', import.meta.url)),
    'utf-8',
  );
  const appPaths = [...appRoutesSource.matchAll(/<Route\s+path="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((p) => p !== '*');
  // Dev/editor-only routes are intentionally not served by the production worker.
  const DEV_ONLY = new Set(['/test/error', '/internal/sajik-seatmap-editor', '/internal/gwangju-seatmap-editor']);
  assert.ok(appPaths.length > 10, 'expected to parse AppRoutes paths');

  const toSample = (p: string) => p.replace(/:[A-Za-z]+/g, 'sample1').replace(/\/\*$/, '/sample1');
  for (const appPath of appPaths.filter((p) => !DEV_ONLY.has(p))) {
    assert.equal(isKnownSpaRoute(toSample(appPath)), true, `AppRoutes path not allowed by worker: ${appPath}`);
  }

  const { EXACT_SPA_ROUTES, SPA_ROUTE_PATTERNS } = await import('./spaRoutes');
  const samples = new Set(appPaths.map(toSample));
  for (const exact of EXACT_SPA_ROUTES) {
    assert.ok(samples.has(exact), `worker exact route missing from AppRoutes: ${exact}`);
  }
  for (const pattern of SPA_ROUTE_PATTERNS) {
    assert.ok([...samples].some((s) => pattern.test(s)), `worker pattern has no AppRoutes match: ${pattern}`);
  }
  assert.equal(isKnownSpaRoute('/payment'), false);
});

test('worker SPA fallback uses "/" (not /index.html, which assets 307 to "/") and keeps the query', async () => {
  const seen: string[] = [];
  const response = await worker.fetch(htmlNav('/oauth/callback?code=x'), {
    ASSETS: {
      fetch: async (input) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        seen.push(url);
        const { pathname } = new URL(url);
        if (pathname === '/index.html') {
          return new Response(null, { status: 307, headers: { location: '/' } });
        }
        if (pathname === '/') {
          return new Response('<html>shell</html>', { status: 200 });
        }
        return new Response('missing', { status: 404 });
      },
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(seen, [
    'https://www.begabaseball.xyz/oauth/callback?code=x',
    'https://www.begabaseball.xyz/?code=x',
  ]);
});

test('recovery document and its canonicalization bridge use no-referrer', async () => {
  let assetFetchCount = 0;
  const assets = { ASSETS: { fetch: async () => {
    assetFetchCount += 1;
    return new Response('<html>ok</html>', {
      headers: { 'content-type': 'text/html', 'referrer-policy': 'strict-origin-when-cross-origin' },
    });
  } } };
  for (const path of ['/account/deletion/recovery', '/Account/Deletion/Recovery/', '/account/deletion/%72ecovery', '/account/deletion/recovery//']) {
    const response = await worker.fetch(new Request(`https://www.begabaseball.xyz${path}?token=synthetic`, {
      headers: { accept: 'text/html' },
    }), assets);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  }
  const other = await worker.fetch(new Request('https://www.begabaseball.xyz/login'), assets);
  assert.equal(other.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  const post = await worker.fetch(new Request('https://www.begabaseball.xyz/account/deletion/recovery', { method: 'POST' }), assets);
  assert.equal(post.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(assetFetchCount, 2);
});

test('recovery HEAD and fallback preserve status and response metadata', async () => {
  let calls = 0;
  const response = await worker.fetch(new Request('https://www.begabaseball.xyz/account/deletion/recovery', {
    method: 'HEAD', headers: { accept: 'text/html' },
  }), { ASSETS: { fetch: async () => {
    calls += 1;
    return calls === 1 ? new Response(null, { status: 404 }) : new Response(null, {
      status: 200, headers: { 'content-type': 'text/html', 'x-test': 'preserved' },
    });
  } } });
  assert.equal(calls, 2);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(response.headers.get('x-test'), 'preserved');
  assert.equal(await response.text(), '');
});

test('legacy recovery HEAD requests do not redirect the token in a Location header', async () => {
  const response = await worker.fetch(new Request(
    'https://begabaseball.xyz/account/deletion/recovery?token=synthetic',
    { method: 'HEAD' },
  ), { ASSETS: { fetch: async () => new Response('unexpected') } });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('location'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(await response.text(), '');
});

test('token-bearing recovery POST requests are rejected without a token redirect', async () => {
  let assetFetchCount = 0;
  const response = await worker.fetch(new Request(
    'https://begabaseball.xyz/account/deletion/recovery?token=synthetic',
    { method: 'POST' },
  ), { ASSETS: { fetch: async () => {
    assetFetchCount += 1;
    return new Response('unexpected');
  } } });

  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
  assert.equal(response.headers.get('location'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(assetFetchCount, 0);
});

test('canonical-host recovery query tokens use the no-store bridge before assets', async () => {
  let assetFetchCount = 0;
  const assetBinding = { ASSETS: { fetch: async () => {
    assetFetchCount += 1;
    return new Response('unexpected');
  } } };
  const getResponse = await worker.fetch(new Request(
    'https://www.begabaseball.xyz/account/deletion/recovery?token=synthetic',
    { headers: { accept: 'text/html' } },
  ), assetBinding);
  const headResponse = await worker.fetch(new Request(
    'https://www.begabaseball.xyz/account/deletion/recovery?token=synthetic',
    { method: 'HEAD' },
  ), assetBinding);

  assert.equal(getResponse.status, 200);
  assert.equal(getResponse.headers.get('cache-control'), 'no-store');
  assert.equal(getResponse.headers.get('referrer-policy'), 'no-referrer');
  assert.equal((await getResponse.text()).includes('synthetic'), false);
  assert.equal(headResponse.status, 200);
  assert.equal(headResponse.headers.get('cache-control'), 'no-store');
  assert.equal(headResponse.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(await headResponse.text(), '');
  assert.equal(assetFetchCount, 0);
});

test('recovery asset redirect preserves location and no-referrer', async () => {
  const response = await worker.fetch(new Request('https://www.begabaseball.xyz/account/deletion/recovery/'), {
    ASSETS: { fetch: async () => new Response(null, { status: 302, headers: { location: '/account/deletion/recovery' } }) },
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/account/deletion/recovery');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
});

// --- Password reset confirmation: treated like a recovery path (BUG-1 / BUG-2 regression) ---

const RESET_TOKEN = 'reset-secret-T';
const resetAssets = (counter?: { count: number }) => ({ ASSETS: { fetch: async (input: Request | string | URL) => {
  if (counter) counter.count += 1;
  const pathname = new URL(input instanceof Request ? input.url : String(input)).pathname;
  // Mirrors run_worker_first + not_found_handling none: only "/" exists as a static document.
  return pathname === '/'
    ? new Response('<html>spa</html>', {
      headers: { 'content-type': 'text/html', 'referrer-policy': 'strict-origin-when-cross-origin' },
    })
    : new Response(null, { status: 404 });
} } });

const assertNoResetToken = async (response: Response) => {
  assert.equal(response.headers.get('location'), null, 'reset token must not be redirected');
  for (const [, value] of response.headers) {
    assert.equal(value.includes(RESET_TOKEN), false, 'reset token must not appear in any header');
  }
  assert.equal((await response.text()).includes(RESET_TOKEN), false, 'reset token must not appear in the body');
};

test('non-canonical hosts never redirect a password reset query token', async () => {
  for (const origin of ['https://begabaseball.xyz', 'http://begabaseball.xyz', 'http://www.begabaseball.xyz']) {
    for (const path of [
      '/password/reset/confirm',
      '/password/reset/confirm/',
      '/password/reset/%63onfirm',
      '/Password/Reset/Confirm',
    ]) {
      for (const method of ['GET', 'HEAD']) {
        const counter = { count: 0 };
        const response = await worker.fetch(
          new Request(`${origin}${path}?token=${RESET_TOKEN}&redirect=%2Fhome`, { method, headers: { accept: 'text/html' } }),
          resetAssets(counter),
        );
        const label = `${method} ${origin}${path}`;
        assert.equal(response.status, 200, label);
        assert.notEqual(response.status, 301, label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        assert.equal(counter.count, 0, label);
        await assertNoResetToken(response);
      }
    }
  }
});

test('password reset bridge moves the query token into the https www fragment', async () => {
  const response = await worker.fetch(
    new Request(`http://begabaseball.xyz/password/reset/confirm?token=${RESET_TOKEN}&redirect=%2Fhome`),
    resetAssets(),
  );
  const script = (await response.text()).match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script);

  const destinations: string[] = [];
  runInNewContext(script, {
    location: {
      href: `http://begabaseball.xyz/password/reset/confirm?token=${RESET_TOKEN}&redirect=%2Fhome`,
      replace: (destination: string) => destinations.push(destination),
    },
    URL,
    URLSearchParams,
  });
  const destination = new URL(destinations[0]);
  assert.equal(destination.origin, 'https://www.begabaseball.xyz');
  assert.equal(destination.pathname, '/password/reset/confirm');
  assert.equal(destination.search, '?redirect=%2Fhome');
  assert.equal(destination.hash, `#token=${RESET_TOKEN}`);
});

test('non-canonical hosts redirect token-less password reset links with a safe Location and no-referrer', async () => {
  for (const url of [
    'https://begabaseball.xyz/password/reset/confirm',
    'http://www.begabaseball.xyz/password/reset/confirm/',
  ]) {
    const response = await worker.fetch(new Request(url, { headers: { accept: 'text/html' } }), resetAssets());
    assert.equal(response.status, 301, url);
    assert.match(response.headers.get('location') ?? '', /^https:\/\/www\.begabaseball\.xyz\/password\/reset\/confirm\/?$/);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer', url);
  }
});

test('canonical password reset documents (SPA fallback, with or without token) use no-referrer', async () => {
  for (const path of [
    '/password/reset/confirm',
    '/password/reset/confirm/',
    `/password/reset/confirm?token=${RESET_TOKEN}`,
    '/password/reset/confirm?redirect=%2Fhome',
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const response = await worker.fetch(
        new Request(`https://www.begabaseball.xyz${path}`, { method, headers: { accept: 'text/html' } }),
        resetAssets(),
      );
      assert.equal(response.status, 200, `${method} ${path}`);
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer', `${method} ${path}`);
      await assertNoResetToken(response);
    }
  }
  const html = await (await worker.fetch(
    new Request('https://www.begabaseball.xyz/password/reset/confirm', { headers: { accept: 'text/html' } }),
    resetAssets(),
  )).text();
  assert.equal(html, '<html>spa</html>');

  // Variant spellings (mixed case) use the no-store canonicalization bridge with no-referrer instead of 404.
  const mixedCase = await worker.fetch(
    new Request('https://www.begabaseball.xyz/Password/Reset/Confirm', { headers: { accept: 'text/html' } }),
    resetAssets(),
  );
  assert.equal(mixedCase.status, 200);
  assert.equal(mixedCase.headers.get('location'), null);
  assert.equal(mixedCase.headers.get('cache-control'), 'no-store');
  assert.equal(mixedCase.headers.get('referrer-policy'), 'no-referrer');

  const other = await worker.fetch(
    new Request('https://www.begabaseball.xyz/login', { headers: { accept: 'text/html' } }),
    resetAssets(),
  );
  assert.equal(other.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
});

test('password reset confirmation rejects non-GET/HEAD methods with 405 and never redirects a token', async () => {
  for (const origin of ['https://www.begabaseball.xyz', 'https://begabaseball.xyz', 'http://www.begabaseball.xyz']) {
    for (const path of ['/password/reset/confirm', '/password/reset/confirm/', '/password/reset/%63onfirm']) {
      for (const query of ['', `?token=${RESET_TOKEN}`]) {
        for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
          const counter = { count: 0 };
          const response = await worker.fetch(
            new Request(`${origin}${path}${query}`, { method, body: method === 'DELETE' ? undefined : `token=${RESET_TOKEN}` }),
            resetAssets(counter),
          );
          const label = `${method} ${origin}${path}${query}`;
          assert.equal(response.status, 405, label);
          assert.equal(response.headers.get('allow'), 'GET, HEAD', label);
          assert.equal(response.headers.get('cache-control'), 'no-store', label);
          assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
          assert.equal(counter.count, 0, label);
          await assertNoResetToken(response);
        }
      }
    }
  }
});

test('deletion recovery behavior is unchanged next to password reset handling', async () => {
  const counter = { count: 0 };
  const tokenlessPost = await worker.fetch(
    new Request('https://www.begabaseball.xyz/account/deletion/recovery', { method: 'POST' }),
    resetAssets(counter),
  );
  assert.notEqual(tokenlessPost.status, 405);
  assert.equal(tokenlessPost.headers.get('referrer-policy'), null);
  const tokenBearingPost = await worker.fetch(
    new Request('https://begabaseball.xyz/account/deletion/recovery?token=x', { method: 'POST' }),
    resetAssets(counter),
  );
  assert.equal(tokenBearingPost.status, 405);
  assert.equal(counter.count, 1);
});

// --- R-1 regression: consecutive slashes & path variants on recovery / password reset ---

test('consecutive-slash recovery and password reset paths never leak query tokens on non-canonical or canonical hosts', async () => {
  const cases = [
    { path: '//password/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password//reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset//confirm', canonicalPath: '/password/reset/confirm' },
    { path: '///password///reset///confirm///', canonicalPath: '/password/reset/confirm' },
    { path: '//account/deletion/recovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/account//deletion/recovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion//recovery', canonicalPath: '/account/deletion/recovery' },
    { path: '///account///deletion///recovery///', canonicalPath: '/account/deletion/recovery' },
  ];

  for (const origin of [
    'https://begabaseball.xyz',
    'http://begabaseball.xyz',
    'http://www.begabaseball.xyz',
    'https://www.begabaseball.xyz',
  ]) {
    for (const { path, canonicalPath } of cases) {
      for (const method of ['GET', 'HEAD']) {
        const counter = { count: 0 };
        const requestUrl = `${origin}${path}?token=${RESET_TOKEN}&redirect=%2Fhome`;
        const response = await worker.fetch(
          new Request(requestUrl, { method, headers: { accept: 'text/html' } }),
          resetAssets(counter),
        );
        const label = `${method} ${origin}${path}`;
        assert.equal(response.status, 200, label);
        assert.notEqual(response.status, 301, label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        assert.equal(counter.count, 0, label);
        const body = await response.text();
        assert.equal(response.headers.get('location'), null, label);
        for (const [, value] of response.headers) {
          assert.equal(value.includes(RESET_TOKEN), false, label);
        }
        assert.equal(body.includes(RESET_TOKEN), false, label);

        if (method === 'GET') {
          const script = body.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];
          assert.ok(script, label);
          const destinations: string[] = [];
          runInNewContext(script, {
            location: {
              href: requestUrl,
              replace: (destination: string) => destinations.push(destination),
            },
            URL,
            URLSearchParams,
          });
          const destination = new URL(destinations[0]);
          assert.equal(destination.origin, 'https://www.begabaseball.xyz', label);
          assert.equal(destination.pathname, canonicalPath, label);
          assert.equal(destination.search, '?redirect=%2Fhome', label);
          assert.equal(destination.hash, `#token=${RESET_TOKEN}`, label);

          // Follow-up navigation to the canonicalized path must hit the SPA (200), not soft-404.
          const followUp = await worker.fetch(
            new Request(`${destination.origin}${destination.pathname}${destination.search}`, {
              headers: { accept: 'text/html' },
            }),
            resetAssets(),
          );
          assert.equal(followUp.status, 200, `follow-up ${label}`);
          assert.equal(followUp.headers.get('referrer-policy'), 'no-referrer', `follow-up ${label}`);
        }
      }
    }
  }
});

test('encoded slash, backslash, and dot-segment variants never leak recovery tokens in Location', async () => {
  const variants = [
    { path: '/password%2Freset%2Fconfirm', canonicalPath: '/password/reset/confirm' },
    { path: '/%2Fpassword/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/%2F/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password\\reset\\confirm', canonicalPath: '/password/reset/confirm' },
    { path: '\\\\password\\reset\\confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password%5Creset%5Cconfirm', canonicalPath: '/password/reset/confirm' },
    { path: '/./password/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/./reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/foo/../password/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/foo/../reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/%2e/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/foo/%2e%2e/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password%2F.%2Freset%2Fconfirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password%2Ffoo%2F..%2Freset%2Fconfirm', canonicalPath: '/password/reset/confirm' },
    { path: '/account%2Fdeletion%2Frecovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/account%5Cdeletion%5Crecovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/./deletion/recovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/foo/../account/deletion/recovery', canonicalPath: '/account/deletion/recovery' },
    { path: '/%GG/%2e%2e/password/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/%GG%2F%2e%2e%2Fpassword%2Freset%2Fconfirm', canonicalPath: '/password/reset/confirm' },
    { path: '/%E0%A4%A/%2e%2e/password/reset/confirm', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm/%GG/..', canonicalPath: '/password/reset/confirm' },
    { path: '/%GG/%2e%2e/account/deletion/recovery', canonicalPath: '/account/deletion/recovery' },
  ];

  for (const origin of ['https://begabaseball.xyz', 'http://www.begabaseball.xyz']) {
    for (const { path, canonicalPath } of variants) {
      const counter = { count: 0 };
      const requestUrl = `${origin}${path}?token=${RESET_TOKEN}`;
      const response = await worker.fetch(
        new Request(requestUrl, { headers: { accept: 'text/html' } }),
        resetAssets(counter),
      );
      const label = `${origin}${path}`;
      assert.equal(response.status, 200, label);
      assert.equal(response.headers.get('location'), null, label);
      assert.equal(response.headers.get('cache-control'), 'no-store', label);
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
      assert.equal(counter.count, 0, label);
      const html = await response.text();
      assert.equal(html.includes(RESET_TOKEN), false, label);

      const script = html.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];
      assert.ok(script, label);
      const destinations: string[] = [];
      runInNewContext(script, {
        location: { href: requestUrl, replace: (destination: string) => destinations.push(destination) },
        URL,
        URLSearchParams,
      });
      const destination = new URL(destinations[0]);
      assert.equal(destination.origin, 'https://www.begabaseball.xyz', label);
      assert.equal(destination.pathname, canonicalPath, label);
      assert.equal(destination.search, '', label);
      assert.equal(destination.hash, `#token=${RESET_TOKEN}`, label);
    }
  }
});

test('consecutive-slash recovery paths enforce 405 on POST and no-referrer on token-less requests', async () => {
  for (const origin of ['https://begabaseball.xyz', 'http://www.begabaseball.xyz', 'https://www.begabaseball.xyz']) {
    for (const path of ['//password/reset/confirm', '/password//reset/confirm', '/password/reset//confirm', '/%GG/%2e%2e/password/reset/confirm']) {
      for (const query of ['', `?token=${RESET_TOKEN}`]) {
        const response = await worker.fetch(
          new Request(`${origin}${path}${query}`, { method: 'POST', body: `token=${RESET_TOKEN}` }),
          resetAssets(),
        );
        const label = `POST ${origin}${path}${query}`;
        assert.equal(response.status, 405, label);
        assert.equal(response.headers.get('allow'), 'GET, HEAD', label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        await assertNoResetToken(response);
      }
    }

    const recoveryPost = await worker.fetch(
      new Request(`${origin}//account/deletion/recovery?token=${RESET_TOKEN}`, { method: 'POST' }),
      resetAssets(),
    );
    assert.equal(recoveryPost.status, 405, `POST ${origin}//account/deletion/recovery?token`);
    assert.equal(recoveryPost.headers.get('referrer-policy'), 'no-referrer');
    await assertNoResetToken(recoveryPost);
  }

  // Token-less GET on consecutive-slash paths still carries Referrer-Policy: no-referrer.
  for (const url of [
    'https://www.begabaseball.xyz//password/reset/confirm',
    'https://www.begabaseball.xyz/password//reset/confirm',
    'https://www.begabaseball.xyz//account/deletion/recovery',
    'https://begabaseball.xyz//password/reset/confirm',
    'https://begabaseball.xyz//account/deletion/recovery',
  ]) {
    const response = await worker.fetch(
      new Request(url, { headers: { accept: 'text/html' } }),
      resetAssets(),
    );
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer', url);
  }
});

// --- R-1b regression: matrix params (;...), .html suffix, case-insensitive ?TOKEN= ---

test('R-1b: matrix params, .html suffix, and uppercase ?TOKEN= never leak tokens in non-canonical 301 Location', async () => {
  const cases = [
    { path: '/password/reset/confirm;x=1', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password;a=1/reset;b=2/confirm;jsessionid=1', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm%3Bx=1', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/foo/..;x=1/reset/confirm', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.html', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.HTML', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm/index.html', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.html;x=1', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm;x=1.html', queryKey: 'token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm', queryKey: 'TOKEN', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm', queryKey: 'Token', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm;x=1', queryKey: 'TOKEN', canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.html', queryKey: 'TOKEN', canonicalPath: '/password/reset/confirm' },
    { path: '/account/deletion/recovery;x=1', queryKey: 'token', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery.html', queryKey: 'token', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery/index.html', queryKey: 'token', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery', queryKey: 'TOKEN', canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery;x=1', queryKey: 'TOKEN', canonicalPath: '/account/deletion/recovery' },
  ];

  for (const origin of ['https://begabaseball.xyz', 'http://begabaseball.xyz', 'http://www.begabaseball.xyz']) {
    for (const { path, queryKey, canonicalPath } of cases) {
      for (const method of ['GET', 'HEAD']) {
        const counter = { count: 0 };
        const requestUrl = `${origin}${path}?${queryKey}=${RESET_TOKEN}&redirect=%2Fhome`;
        const response = await worker.fetch(
          new Request(requestUrl, { method, headers: { accept: 'text/html' } }),
          resetAssets(counter),
        );
        const label = `${method} ${requestUrl}`;
        assert.equal(response.status, 200, label);
        assert.equal(response.headers.get('location'), null, label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        assert.equal(counter.count, 0, label);
        const body = await response.text();
        for (const [, value] of response.headers) {
          assert.equal(value.includes(RESET_TOKEN), false, label);
        }
        assert.equal(body.includes(RESET_TOKEN), false, label);

        if (method === 'GET') {
          const script = body.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];
          assert.ok(script, label);
          const destinations: string[] = [];
          runInNewContext(script, {
            location: { href: requestUrl, replace: (destination: string) => destinations.push(destination) },
            URL,
            URLSearchParams,
          });
          const destination = new URL(destinations[0]);
          assert.equal(destination.origin, 'https://www.begabaseball.xyz', label);
          assert.equal(destination.pathname, canonicalPath, label);
          assert.equal(destination.search, '?redirect=%2Fhome', label);
          assert.equal(destination.hash, `#token=${RESET_TOKEN}`, label);
        }
      }
    }
  }
});

test('R-1b: matrix param, .html, and uppercase ?TOKEN= variants enforce 405 on POST', async () => {
  const resetPaths = [
    '/password/reset/confirm;x=1',
    '/password/reset/confirm.html',
    '/password/reset/confirm/index.html',
    '/password/reset/confirm.html;x=1',
    '/password/reset/confirm',
  ];
  for (const origin of ['https://begabaseball.xyz', 'http://www.begabaseball.xyz', 'https://www.begabaseball.xyz']) {
    for (const path of resetPaths) {
      for (const query of ['', `?token=${RESET_TOKEN}`, `?TOKEN=${RESET_TOKEN}`]) {
        const counter = { count: 0 };
        const response = await worker.fetch(
          new Request(`${origin}${path}${query}`, { method: 'POST', body: `token=${RESET_TOKEN}` }),
          resetAssets(counter),
        );
        const label = `POST ${origin}${path}${query}`;
        assert.equal(response.status, 405, label);
        assert.equal(response.headers.get('allow'), 'GET, HEAD', label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        assert.equal(counter.count, 0, label);
        await assertNoResetToken(response);
      }
    }

    for (const path of [
      '/account/deletion/recovery;x=1',
      '/account/deletion/recovery.html',
      '/account/deletion/recovery/index.html',
      '/account/deletion/recovery',
    ]) {
      for (const query of [`?token=${RESET_TOKEN}`, `?TOKEN=${RESET_TOKEN}`]) {
        const counter = { count: 0 };
        const response = await worker.fetch(
          new Request(`${origin}${path}${query}`, { method: 'POST' }),
          resetAssets(counter),
        );
        const label = `POST ${origin}${path}${query}`;
        assert.equal(response.status, 405, label);
        assert.equal(response.headers.get('allow'), 'GET, HEAD', label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
        assert.equal(counter.count, 0, label);
        await assertNoResetToken(response);
      }
    }
  }
});

// --- R-2b regression: www fragment-only variant paths never 404 and preserve fragment to canonical SPA ---

test('R-2b: www fragment-only variant paths bridge cleanly to canonical SPA while preserving fragment and no-referrer', async () => {
  const cases = [
    { path: '//password/reset/confirm', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/Password/Reset/Confirm', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password%2Freset%2Fconfirm', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password%5Creset%5Cconfirm', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm;x=1', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.html', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm/index.html', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/password/reset/confirm' },
    { path: '/password/reset/confirm.html', hash: '', canonicalPath: '/password/reset/confirm' },
    { path: '//password/reset/confirm', hash: `#TOKEN=${RESET_TOKEN}&step=confirm`, canonicalPath: '/password/reset/confirm' },
    { path: '//account/deletion/recovery', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/account/deletion/recovery' },
    { path: '/Account/Deletion/Recovery', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/account/deletion/recovery' },
    { path: '/account%2Fdeletion%2Frecovery', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/account/deletion/recovery' },
    { path: '/account%5Cdeletion%5Crecovery', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery;x=1', hash: `#token=${RESET_TOKEN}`, canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery.html', hash: `#TOKEN=${RESET_TOKEN}&view=1`, canonicalPath: '/account/deletion/recovery' },
    { path: '/account/deletion/recovery.html', hash: '', canonicalPath: '/account/deletion/recovery' },
  ];

  for (const { path, hash, canonicalPath } of cases) {
    const counter = { count: 0 };
    const requestUrl = `https://www.begabaseball.xyz${path}`;
    const response = await worker.fetch(
      new Request(requestUrl, { headers: { accept: 'text/html,application/xhtml+xml' } }),
      resetAssets(counter),
    );
    const label = `${requestUrl}${hash}`;
    assert.equal(response.status, 200, label);
    assert.equal(response.headers.get('location'), null, label);
    assert.equal(response.headers.get('cache-control'), 'no-store', label);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer', label);
    assert.equal(counter.count, 0, label);

    const html = await response.text();
    const script = html.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script, label);

    const destinations: string[] = [];
    runInNewContext(script, {
      location: { href: `${requestUrl}${hash}`, replace: (destination: string) => destinations.push(destination) },
      URL,
      URLSearchParams,
    });
    const destination = new URL(destinations[0]);
    assert.equal(destination.origin, 'https://www.begabaseball.xyz', label);
    assert.equal(destination.pathname, canonicalPath, label);
    assert.equal(destination.search, '', label);
    if (hash) {
      const fragmentParams = new URLSearchParams(destination.hash.slice(1));
      assert.equal(fragmentParams.get('token'), RESET_TOKEN, label);
      assert.equal(fragmentParams.has('TOKEN'), false, label);
    } else {
      assert.equal(destination.hash, '', label);
    }

    // Follow-up GET on the canonical destination serves the SPA document with no-referrer.
    const spaResponse = await worker.fetch(
      new Request(`${destination.origin}${destination.pathname}`, {
        headers: { accept: 'text/html,application/xhtml+xml' },
      }),
      resetAssets(),
    );
    assert.equal(spaResponse.status, 200, `spa follow-up ${label}`);
    assert.equal(spaResponse.headers.get('referrer-policy'), 'no-referrer', `spa follow-up ${label}`);
    assert.equal(await spaResponse.text(), '<html>spa</html>', `spa follow-up ${label}`);
  }
});
