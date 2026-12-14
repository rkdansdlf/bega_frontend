import {
  isKnownSpaRoute,
  isPrerenderOnlyRoute,
  isValidStadiumDetailPath,
  isStaticAssetPath,
  normalizeSpaPathname,
} from './spaRoutes';

interface AssetsBinding {
  fetch(input: Request | string | URL, init?: RequestInit): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
}

const CANONICAL_HOST = 'www.begabaseball.xyz';
const BARE_HOST = 'begabaseball.xyz';
const BLOCKED_PREVIEW_HOST_SUFFIX = '.pages.dev';

function shouldBlockPreviewHost(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  return hostname === 'pages.dev' || hostname.endsWith(BLOCKED_PREVIEW_HOST_SUFFIX);
}

function shouldRedirectToCanonicalOrigin(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  return hostname === BARE_HOST
    || (hostname === CANONICAL_HOST && url.protocol !== 'https:');
}

function decodePathname(pathname: string): string {
  try { return decodeURIComponent(pathname); } catch { return pathname; }
}

function isPasswordResetConfirmPath(pathname: string): boolean {
  return /^\/password\/reset\/confirm\/*$/i.test(decodePathname(pathname));
}

// Token-bearing links (account deletion recovery, password reset confirmation) share the same
// protections: query tokens are bridged into the fragment, never redirected, and no-referrer.
function isRecoveryPath(pathname: string): boolean {
  return /^\/account\/deletion\/recovery\/*$/i.test(decodePathname(pathname))
    || isPasswordResetConfirmPath(pathname);
}

function buildRecoveryCanonicalizationPage(method: string): Response {
  const nonceBytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(nonceBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const script = `(() => {
    const target = new URL(location.href);
    const query = new URLSearchParams(target.search);
    const queryToken = query.getAll('token').find((token) => token.trim().length > 0) ?? null;
    query.delete('token');
    const fragmentText = target.hash.slice(1);
    const fragment = new URLSearchParams(fragmentText);
    const fragmentParts = fragmentText ? fragmentText.split('&') : [];
    const fragmentHasToken = fragmentParts.some((part) => new URLSearchParams(part).has('token'));
    const fragmentToken = fragment.getAll('token').find((token) => token.trim().length > 0) ?? null;
    const recoveryToken = fragmentToken ?? queryToken;
    if (fragmentHasToken) {
      const tokenFragment = recoveryToken === null
        ? null
        : new URLSearchParams([['token', recoveryToken]]).toString();
      const preservedParts = [];
      let tokenWritten = false;
      for (const part of fragmentParts) {
        if (new URLSearchParams(part).has('token')) {
          if (!tokenWritten && tokenFragment !== null) {
            preservedParts.push(tokenFragment);
            tokenWritten = true;
          }
        } else {
          preservedParts.push(part);
        }
      }
      if (!tokenWritten && tokenFragment !== null) preservedParts.push(tokenFragment);
      target.hash = preservedParts.join('&');
    } else if (recoveryToken !== null) {
      const tokenFragment = new URLSearchParams([['token', recoveryToken]]).toString();
      target.hash = fragmentText ? fragmentText + '&' + tokenFragment : tokenFragment;
    }
    target.search = query.toString();
    target.protocol = 'https:';
    target.hostname = '${CANONICAL_HOST}';
    location.replace(target.toString());
  })();`;
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
    'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  const body = method === 'HEAD'
    ? null
    : `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>계정 복구</title><script nonce="${nonce}">${script}</script><body>계정 복구 링크로 이동하고 있습니다.</body></html>`;
  return new Response(body, { status: 200, headers });
}

function buildCanonicalRedirect(url: URL): Response {
  const targetUrl = new URL(url.toString());
  targetUrl.protocol = 'https:';
  targetUrl.hostname = CANONICAL_HOST;
  return Response.redirect(targetUrl.toString(), 301);
}

function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

function protectRecoveryReferrer(request: Request, pathname: string, response: Response): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') return response;
  if (!isRecoveryPath(pathname)) return response;
  const headers = new Headers(response.headers);
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function rejectTokenBearingRecoveryMethod(): Response {
  return new Response(null, {
    status: 405,
    headers: {
      Allow: 'GET, HEAD',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

function isHtmlNavigation(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return false;
  }

  const accept = request.headers.get('accept') ?? '';
  return accept.includes('text/html');
}

function buildNotFoundResponse(request: Request): Response {
  const body = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex,nofollow" />
  <title>페이지를 찾을 수 없습니다 | BEGA</title>
  <link rel="canonical" href="https://${CANONICAL_HOST}/404" />
</head>
<body>
  <main>
    <h1>404</h1>
    <p>요청하신 페이지를 찾을 수 없습니다.</p>
    <p><a href="https://${CANONICAL_HOST}/home">홈으로 이동</a></p>
  </main>
</body>
</html>`;

  return new Response(request.method === 'HEAD' ? null : body, {
    status: 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

async function serveSpaAsset(request: Request, env: Env): Promise<Response> {
  const assetResponse = await env.ASSETS.fetch(request);
  if (assetResponse.status !== 404 || !isHtmlNavigation(request)) {
    return assetResponse;
  }

  // Fall back to "/" (not "/index.html": html_handling drop-trailing-slash 307s that to "/").
  // Keep the query string so e.g. /oauth/callback?code=x still reaches the SPA intact.
  const fallbackUrl = new URL(request.url);
  fallbackUrl.pathname = '/';
  return env.ASSETS.fetch(new Request(fallbackUrl.toString(), request));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = normalizeSpaPathname(url.pathname);

    if (shouldBlockPreviewHost(url)) {
      return new Response(null, { status: 404 });
    }

    const isReadMethod = request.method === 'GET' || request.method === 'HEAD';
    // The password reset confirmation page is only ever read; reject other methods before the
    // canonical redirect so a token can never ride a POST -> GET redirect, token or not.
    if (!isReadMethod && isPasswordResetConfirmPath(url.pathname)) {
      return rejectTokenBearingRecoveryMethod();
    }

    const queryHasRecoveryToken = isRecoveryPath(url.pathname)
      && new URLSearchParams(url.search).has('token');
    if (queryHasRecoveryToken) {
      if (!isReadMethod) {
        return rejectTokenBearingRecoveryMethod();
      }
      return protectRecoveryReferrer(
        request,
        url.pathname,
        buildRecoveryCanonicalizationPage(request.method),
      );
    }

    if (shouldRedirectToCanonicalOrigin(url)) {
      return protectRecoveryReferrer(request, url.pathname, buildCanonicalRedirect(url));
    }

    if (isApiPath(pathname)) {
      return new Response(null, { status: 404 });
    }

    // Static assets: never SPA-fallback; missing files stay real 404s.
    if (isStaticAssetPath(pathname)) {
      return env.ASSETS.fetch(request);
    }

    // Soft-404 fix: unknown HTML navigations must not fall through to index.html (200).
    if (isHtmlNavigation(request) && !isKnownSpaRoute(pathname)) {
      return protectRecoveryReferrer(request, url.pathname, buildNotFoundResponse(request));
    }

    // Stadium details: only prerendered (known) ids get 200; everything else is a hard 404.
    if (isHtmlNavigation(request) && isPrerenderOnlyRoute(pathname)) {
      if (!isValidStadiumDetailPath(pathname)) {
        return buildNotFoundResponse(request);
      }
      const prerendered = await env.ASSETS.fetch(request);
      return prerendered.status === 404 ? buildNotFoundResponse(request) : prerendered;
    }

    return protectRecoveryReferrer(request, url.pathname, await serveSpaAsset(request, env));
  },
};

export {
  buildCanonicalRedirect,
  buildNotFoundResponse,
  isApiPath,
  isHtmlNavigation,
  serveSpaAsset,
  shouldBlockPreviewHost,
  shouldRedirectToCanonicalOrigin,
};
