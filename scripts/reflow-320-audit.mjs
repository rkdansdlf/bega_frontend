#!/usr/bin/env node
/**
 * 320px reflow audit (WCAG 2.2 §1.4.10 Reflow, §1.4.4 Resize Text).
 *
 * Fails when a route scrolls horizontally at a 320 CSS px viewport, either at
 * normal text size or with text scaled to 200%.
 *
 * Three traps this script is built to avoid — all of them produced wrong
 * verdicts during the manual audit that preceded it:
 *
 *  1. Deferred content. Heavy runtimes mount behind `scheduleAfterNextPaint`
 *     (two rAFs) and `ViewportDeferred`. A backgrounded/hidden page never fires
 *     rAF, so the route stays on skeletons, issues no API calls, and measures as
 *     a trivially passing shell. We wait for real frames before measuring.
 *  2. A collapsed viewport. If clientWidth is 0 every element reads as
 *     overflowing. We refuse to score such a measurement instead of reporting a
 *     phantom failure.
 *  3. Decorative overflow. Marquee tickers and backdrop orbs deliberately
 *     extend past the viewport inside an `overflow: hidden` wrapper, and 2D
 *     content may scroll inside its own `overflow-x: auto` region. Neither is a
 *     reflow failure, so the page-level scrollWidth is the verdict and element
 *     hits are diagnostics only.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { findFixture } from './reflow-320-fixtures.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(SCRIPT_DIR, '..');

export const VIEWPORT = { width: 320, height: 800 };
export const ZOOM_ROOT_FONT_PX = 32; // 200% of the 16px default
const MIN_TRUSTWORTHY_VIEWPORT = 100;

/**
 * Routes behind PublicOnlyAuthRoute: a logged-in visitor is redirected away, so
 * they must be visited in a context with no session. Measuring them with one
 * silently measures /home instead — which is exactly what happened before this
 * split existed.
 */
export const LOGGED_OUT_ROUTES = [
  '/login',
  '/signup',
  '/password/reset',
  '/password/reset/confirm',
  '/account/deletion/recovery',
  '/oauth/email/confirm',
  '/oauth/callback?state=visual-qa',
];

/** Routes reachable without a session. */
export const PUBLIC_ROUTES = [
  '/', '/home', ...LOGGED_OUT_ROUTES,
  '/prediction', '/mate', '/cheer', '/stadium', '/stadium/jamsil', '/leaderboard',
  '/offseason', '/offseason/list', '/notice', '/terms', '/privacy',
  '/this-route-does-not-exist',
];

/**
 * Routes behind ProtectedRoute, plus the public ones that need a URL param.
 * Ids are arbitrary: the API is stubbed, so these render their empty/error
 * state — still the layout we need to measure.
 */
export const AUTHED_ROUTES = [
  '/mypage', '/messages', '/messages/@testuser',
  '/mate/create', '/mate/1', '/mate/1/apply', '/mate/1/chat', '/mate/1/manage', '/mate/1/checkin',
  '/cheer/bookmarks', '/cheer/1', '/cheer/write', '/cheer/edit/1',
  '/profile/@testuser', '/mypage/@testuser', '/prediction/matches/20260726KTLT0',
  '/predictions/ranking/share/abc/2026', '/admin',
];

export const DEFAULT_ROUTES = [...PUBLIC_ROUTES, ...AUTHED_ROUTES];

// Match API pathnames only. A broad `**/api/**` matcher also catches Vite
// source modules such as `/src/api/homeCore.ts`, which turns a logged-out
// route into the generic error boundary before its form can be measured.
export const isApiRequestUrl = (requestUrl, allowedOrigin) => {
  const url = requestUrl instanceof URL ? requestUrl : new URL(requestUrl);
  if (allowedOrigin !== undefined && url.origin !== (allowedOrigin instanceof URL
    ? allowedOrigin.origin
    : new URL(allowedOrigin).origin)) return false;
  return /^\/api(?:\/|$)/.test(url.pathname);
};

/**
 * The synthetic profile the stubbed `/auth/mypage` returns. Mirrors the fixture
 * cypress/support/commands.ts uses, so both harnesses drive the same shape.
 */
export const AUDIT_USER = {
  id: 123,
  email: 'test@example.com',
  name: 'TestUser',
  handle: 'testuser',
  favoriteTeam: 'HH',
  role: 'ROLE_ADMIN',
  hasPassword: true,
  profileImageUrl: null,
};

/**
 * Overlays are the one criterion a page-load sweep cannot reach: a drawer that
 * escapes the viewport only does so once opened. Each case opens one, then
 * checks the board's own navigation rules — contained at 320px, background
 * scroll locked while open, dismissible by keyboard.
 */
export const OVERLAY_CASES = [
  { route: '/home', name: 'mobile nav drawer', open: '[aria-label="메뉴 열기"]' },
  { route: '/mypage', name: 'authenticated nav drawer', open: '[aria-label="메뉴 열기"]' },
];

/**
 * Routes with a form whose submit must survive the on-screen keyboard.
 *
 * Playwright cannot raise a real keyboard, so this approximates it: focus the
 * input, scroll the submit into view, and check the submit ends up above where
 * the keyboard would sit. An in-flow submit scrolls up and passes; one pinned to
 * the bottom with position:fixed stays under the keyboard and fails.
 *
 * The approximation's limit, stated plainly: a real keyboard shrinks the visual
 * viewport while the layout viewport may not change, and iOS Safari differs from
 * Android Chrome. This catches the structural failure — a fixed submit — not
 * platform-specific viewport behaviour, which still needs a device.
 */
export const KEYBOARD_CASES = [
  { route: '/login', name: 'login submit vs keyboard' },
  { route: '/signup', name: 'signup submit vs keyboard' },
  { route: '/password/reset', name: 'password reset submit vs keyboard' },
];

/** Fraction of the viewport an on-screen keyboard typically covers. */
export const KEYBOARD_COVERAGE = 0.55;

/** Verdict for one keyboard case. Pure, so it is unit testable. */
export const evaluateKeyboard = ({ route, name, found, submitBottom, keyboardTop, submitFixed }) => {
  const label = `${route} (${name})`;
  if (!found) {
    return { route: label, status: 'untrusted', reason: 'no form input/submit pair found' };
  }
  const problems = [];
  if (submitFixed) problems.push('submit is position:fixed, so the keyboard would cover it');
  if (submitBottom > keyboardTop) {
    problems.push(`submit sits at ${Math.round(submitBottom)}px, below the ~${Math.round(keyboardTop)}px keyboard line even after scrolling`);
  }
  return {
    route: label,
    status: problems.length ? 'fail' : 'pass',
    reason: problems.length ? problems.join('; ') : undefined,
    offenders: [],
  };
};

/** Verdict for one opened overlay. Pure, so it is unit testable. */
export const evaluateOverlay = ({ route, name, opened, overflow, scrollLocked, closedByEscape }) => {
  const label = `${route} (${name})`;
  if (!opened) {
    return { route: label, status: 'untrusted', reason: 'trigger not found or overlay never opened' };
  }
  const problems = [];
  if (overflow > 0) problems.push(`${overflow}px horizontal scroll while open`);
  if (!scrollLocked) problems.push('background scroll not locked');
  if (!closedByEscape) problems.push('Escape does not dismiss it');
  return {
    route: label,
    status: problems.length ? 'fail' : 'pass',
    reason: problems.length ? problems.join('; ') : undefined,
    offenders: [],
  };
};

/**
 * Turn one route's raw measurement into a verdict. Pure so it can be unit
 * tested without a browser.
 */
export const evaluateMainDocumentResponse = (statusCode) => {
  if (!Number.isInteger(statusCode)) {
    return { status: 'untrusted', reason: 'main document returned no main document HTTP response' };
  }
  if (statusCode < 200 || statusCode >= 300) {
    return { status: 'untrusted', reason: `main document returned HTTP ${statusCode}` };
  }
  return { status: 'pass' };
};

export const evaluateRoute = (measurement) => {
  const { route, viewportWidth, scrollWidthNormal, scrollWidthZoomed } = measurement;

  if (!Number.isFinite(viewportWidth) || viewportWidth < MIN_TRUSTWORTHY_VIEWPORT) {
    return {
      route,
      status: 'untrusted',
      reason: `viewport collapsed (clientWidth=${viewportWidth}); measurement discarded`,
    };
  }

  if (measurement.skeletonCount > 0) {
    return { route, status: 'untrusted', measuredState: 'loading',
      reason: 'content remained on loading placeholders after the settle deadline' };
  }

  const overflowNormal = scrollWidthNormal - viewportWidth;
  const overflowZoomed = scrollWidthZoomed - viewportWidth;
  const failures = [];
  if (overflowNormal > 0) failures.push(`${overflowNormal}px at 100% text`);
  if (overflowZoomed > 0) failures.push(`${overflowZoomed}px at 200% text`);
  for (const content of measurement.contentOverflows ?? []) {
    if (content.normal > 0 || content.zoomed > 0) {
      failures.push(`${content.selector} text scroll ${content.normal}px at 100% / ${content.zoomed}px at 200%`);
    }
  }

  // Report the offenders from the state that actually failed — a zoom-only
  // failure has no offenders at normal size, which would leave it undiagnosable.
  const offenders = overflowNormal > 0
    ? (measurement.offenders ?? [])
    : (measurement.offendersZoomed ?? []);

  const measuredState = measurement.skeletonCount > 0 ? 'loading' : 'loaded';

  return {
    route,
    status: failures.length ? 'fail' : 'pass',
    measuredState,
    overflowNormal,
    overflowZoomed,
    contentOverflows: measurement.contentOverflows ?? [],
    reason: failures.length
      ? `horizontal scroll: ${failures.join(', ')}${measuredState === 'loading' ? ' (measured while still loading)' : ''}`
      : undefined,
    offenders,
  };
};

const normalizeRoutePath = (route) => decodeURIComponent(
  new URL(route, 'http://visual-qa.invalid').pathname,
);

export const isExpectedRoutePath = (requested, landed) => {
  const requestedPath = normalizeRoutePath(requested);
  const landedPath = normalizeRoutePath(landed);
  if (requestedPath === '/') return landedPath === '/' || landedPath === '/home';

  const legacyProfileAlias = requestedPath.match(/^\/mypage\/([^/]+)\/?$/);
  if (legacyProfileAlias) {
    const handle = legacyProfileAlias[1].startsWith('@')
      ? legacyProfileAlias[1]
      : `@${legacyProfileAlias[1]}`;
    return landedPath === `/profile/${handle}`;
  }

  return landedPath === requestedPath;
};

export const summarize = (results) => {
  const counts = { pass: 0, fail: 0, untrusted: 0 };
  for (const r of results) counts[r.status] += 1;
  // An untrusted measurement is not a pass — it means we failed to measure.
  return { counts, ok: counts.fail === 0 && counts.untrusted === 0, total: results.length };
};

/** Runs inside the page. Returns raw numbers; all judgement happens in Node. */
const PAGE_PROBE = async (zoomRootFontPx) => {
  const de = document.documentElement;
  const vw = de.clientWidth;
  const result = {
    viewportWidth: vw,
    scrollWidthNormal: de.scrollWidth,
    offenders: [],
    // Skeletons still on screen mean we measured a loading state, whose fixed
    // placeholder widths differ from the real content. Recorded so a result is
    // never silently attributed to the loaded UI.
    skeletonCount: [...document.querySelectorAll('.animate-pulse')].filter((el) => !el.closest('svg') && !el.textContent.trim()).length,
  };
  if (vw < 100) return result;

  const label = (el) => {
    const cls = typeof el.className === 'string' && el.className
      ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
      : '';
    return (el.tagName.toLowerCase() + cls).slice(0, 80);
  };

  // An element is only a diagnostic hit when nothing between it and the root
  // both fits the viewport and clips/scrolls it.
  const isContained = (el) => {
    let p = el.parentElement;
    while (p && p !== de) {
      const { overflowX } = getComputedStyle(p);
      const fits = p.getBoundingClientRect().right <= vw + 1;
      if (fits && (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'hidden' || overflowX === 'clip')) {
        return true;
      }
      p = p.parentElement;
    }
    return false;
  };

  const collect = () => {
    const hits = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const over = Math.round(r.right - vw);
      if (over <= 1 && r.left >= -1) continue;
      if (isContained(el)) continue;
      hits.push({ selector: label(el), overflowPx: over, text: (el.textContent || '').trim().slice(0, 24) });
    }
    return hits.sort((a, b) => b.overflowPx - a.overflowPx).slice(0, 5);
  };

  result.offenders = collect();

  // A conversation is flowing text, not an intentional two-dimensional table
  // or seat map. Internal horizontal scrolling must not hide clipping here.
  const messageViewport = document.querySelector('[data-testid="dm-message-viewport"]');
  const contentNormal = messageViewport ? messageViewport.scrollWidth - messageViewport.clientWidth : 0;
  const baseFont = getComputedStyle(de).fontSize;
  de.style.fontSize = `${zoomRootFontPx}px`;
  // Let the reflow settle before measuring — reading scrollWidth flushes layout,
  // but text-driven reflow can still shift over the next frame or two.
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(undefined))));
  result.scrollWidthZoomed = de.scrollWidth;
  result.offendersZoomed = collect();
  result.contentOverflows = messageViewport ? [{ selector: '[data-testid="dm-message-viewport"]',
    normal: contentNormal, zoomed: messageViewport.scrollWidth - messageViewport.clientWidth }] : [];
  de.style.fontSize = baseFont;

  return result;
};

export const loadPlaywright = async () => {
  const candidates = [process.env.PLAYWRIGHT_MODULE_URL, 'playwright'].filter(Boolean);
  const failures = [];
  for (const candidate of candidates) {
    try {
      return await import(candidate);
    } catch (error) {
      failures.push(`${candidate}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`Playwright is not installed. Run: npm run qa:playwright:install (mirrors CI). Or set PLAYWRIGHT_MODULE_URL to an existing install. Attempts: ${failures.join(' | ')}`);
};

/**
 * Give rAF-gated runtimes real frames to mount in, then wait for the page to
 * stop changing before measuring.
 *
 * A fixed timeout is not enough: which state you catch depends on how fast the
 * stubs resolve, and the same route would pass or fail run to run. Skeletons use
 * fixed placeholder widths the real content does not, so measuring a half-loaded
 * page is both flaky and misleading. Polls until the skeletons clear, capped —
 * a page that legitimately never leaves its skeleton is still measured, and
 * reported as such.
 */
export const settle = async (page) => {
  await page.waitForLoadState('domcontentloaded');
  await page.evaluate(() => new Promise((done) => {
    let frames = 0;
    const tick = () => {
      frames += 1;
      if (frames >= 4) done(undefined);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  await page.waitForTimeout(Number(process.env.REFLOW_SETTLE_MS ?? 600));

  const capMs = Number(process.env.REFLOW_SETTLE_CAP_MS ?? 6000);

  // Wait for the app to render at all first. Skipping this makes the skeleton
  // poll below exit immediately on an empty document — zero skeletons because
  // nothing has mounted yet — and we would measure a blank page.
  const mountedBy = Date.now() + capMs;
  while (Date.now() < mountedBy) {
    const mounted = await page.evaluate(() => document.querySelector('header, main, nav') !== null);
    if (mounted) break;
    await page.waitForTimeout(250);
  }

  const settledBy = Date.now() + capMs;
  while (Date.now() < settledBy) {
    const pending = await page.evaluate(() => [...document.querySelectorAll('.animate-pulse')].filter((el) => !el.closest('svg') && !el.textContent.trim()).length > 0
      || /인증 상태를 확인하고 있습니다|페이지를 준비하고 있습니다/.test(document.body.innerText));
    if (!pending) break;
    await page.waitForTimeout(250);
  }
};

// Full-page screenshots do not scroll the viewport. Visit offscreen loading
// surfaces so ViewportDeferred can mount its real content before measurement.
export const activateDeferredSurfaces = async (page) => {
  const initialScroll = await page.evaluate(() => window.scrollY);
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const deferredTop = await page.evaluate(() => {
      const skeleton = [...document.querySelectorAll('.animate-pulse')].find((el) => {
        const rect = el.getBoundingClientRect();
        return !el.closest('svg') && !el.textContent.trim() && rect.height > 0
          && rect.top >= window.innerHeight;
      });
      return skeleton ? skeleton.getBoundingClientRect().top + window.scrollY : null;
    });
    if (deferredTop === null) break;
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), deferredTop);
    await page.waitForTimeout(250);
  }
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), initialScroll);
};

/**
 * Stub every API call so a run is reproducible and self-contained.
 *
 * Two reasons this is the default. A production build bakes in the live API
 * origin, so an un-stubbed CI run would fire real requests at production. And
 * letting responses race the measurement is what made results flip between the
 * loading and loaded state depending on backend latency.
 *
 * Unmatched requests render their empty/error state, while selected high-risk
 * routes use deterministic populated fixtures for long-content coverage.
 *
 * Set REFLOW_ALLOW_API=1 to run against a real backend instead.
 */
export const stubApi = async (context, { allowedOrigin, pageOrigin } = {}) => {
  const headers = pageOrigin ? {
    'access-control-allow-origin': new URL(pageOrigin).origin,
    'access-control-allow-credentials': 'true',
  } : {};
  // Order matters: Playwright gives precedence to the most recently registered
  // matching handler, so the catch-all has to be registered *before* the
  // specific one or it swallows it.
  await context.route((requestUrl) => isApiRequestUrl(requestUrl, allowedOrigin), (route) => route.fulfill({
    status: 503,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({ success: false, code: 'REFLOW_AUDIT_STUB' }),
  }));
  // Populated responses for the surfaces most likely to overflow. Registered
  // after the catch-all so it wins, and before the profile stub so that one
  // still wins over this. Anything without a fixture keeps its 503, so empty
  // states stay covered too.
  await context.route((requestUrl) => isApiRequestUrl(requestUrl, allowedOrigin), (route) => {
    const fixture = findFixture(route.request().url());
    if (!fixture) return route.fallback();
    let pagePathname = '';
    try {
      pagePathname = new URL(route.request().frame().page().url()).pathname;
    } catch {
      // Navigation requests can briefly have no attached page URL.
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers,
      body: JSON.stringify(fixture.body(route.request().url(), { pagePathname })),
    });
  });
  // authStore bootstraps the session from this call; a 503 here bounces every
  // protected route to /login. This is a synthetic client-side session — no
  // account and no credentials — the same thing cy.login() does for Cypress.
  await context.route((requestUrl) => {
    const url = requestUrl instanceof URL ? requestUrl : new URL(requestUrl);
    return isApiRequestUrl(requestUrl, allowedOrigin)
      && /^\/api\/auth\/mypage(?:\/|\?|$)/.test(url.pathname + url.search);
  }, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({ success: true, data: AUDIT_USER }),
  }));
};

// Production bundles may use an absolute API origin. Offline auditing must
// intercept those requests too, while preventing any external request escape.
export const installOfflineBoundary = async (context, baseUrl) => {
  const localOrigin = new URL(baseUrl).origin;
  await context.route((url) => /^https?:$/.test(url.protocol) && url.origin !== localOrigin,
    (route) => route.abort('blockedbyclient'));
  // WebSocket routes are separate from HTTP interception in Playwright.
  await context.routeWebSocket(/.*/, (socket) => socket.close());
};

export const resolveReflowBrowser = (name = 'chromium') => {
  if (name !== 'chromium' && name !== 'webkit') throw new Error(`Unsupported reflow browser: ${name}`);
  return name;
};

export const runReflowAudit = async ({
  baseUrl = process.env.REFLOW_BASE_URL ?? 'http://127.0.0.1:5180',
  routes = DEFAULT_ROUTES,
  reportPath = process.env.REFLOW_REPORT_PATH ?? resolve(PROJECT_ROOT, 'reports/reflow-320-report.json'),
  screenshotDir = process.env.REFLOW_SCREENSHOT_DIR,
  allowApi = process.env.REFLOW_ALLOW_API === '1',
  browserName = process.env.REFLOW_BROWSER ?? 'chromium',
} = {}) => {
  const engine = resolveReflowBrowser(browserName);
  const browserType = (await loadPlaywright())[engine];
  let browser;
  try {
    browser = await browserType.launch({ ...(engine === 'chromium' ? { channel: 'chrome' } : {}), headless: true });
  } catch {
    browser = await browserType.launch({ headless: true });
  }

  const results = [];
  try {
    // Reuse the same observable runtime-boundary detector as the full audit.
    // The import is deferred because the full audit also imports this module.
    const { installRuntimeBoundaryObserver, prepareRuntimeBoundaryObservation, assertNoRuntimeBoundary } = await import('./visual-qa-audit.mjs');
    const hasRuntimeBoundary = async (target) => {
      try {
        await assertNoRuntimeBoundary(target);
        return false;
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('Global runtime error boundary')) return true;
        throw error;
      }
    };
    const runtimeBoundaryResult = (route) => ({ route, status: 'untrusted', reason: 'global runtime error boundary displayed during scan' });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    if (!allowApi) {
      await installOfflineBoundary(context, baseUrl);
      await stubApi(context, { pageOrigin: baseUrl });
    }
    // ProtectedRoute only attempts the profile bootstrap when this hint is set;
    // without it the guard redirects to /login before rendering anything.
    await context.addInitScript((user) => {
      // Reuse the existing Cypress profile injection contract. A lone hint is
      // insufficient to seed a session reliably in production route audits.
      if (user) window.__BEGA_TEST_AUTH_PROFILE__ = { data: user };
      try {
        window.localStorage.setItem('auth-bootstrap-hint', '1');
      } catch { /* storage unavailable — injected profile still bootstraps */ }
    }, allowApi ? null : AUDIT_USER);
    let mainPage = await context.newPage();
    let page = mainPage;
    await installRuntimeBoundaryObserver(page);

    // Visited without the stubbed session, or PublicOnlyAuthRoute bounces them.
    const loggedOutContext = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    if (!allowApi) {
      await installOfflineBoundary(loggedOutContext, baseUrl);
      await loggedOutContext.route((requestUrl) => isApiRequestUrl(requestUrl), (route) => route.fulfill({
        status: 503,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': new URL(baseUrl).origin, 'access-control-allow-credentials': 'true' },
        body: JSON.stringify({ success: false, code: 'REFLOW_AUDIT_STUB' }),
      }));
    }
    let loggedOutPage = await loggedOutContext.newPage();
    await installRuntimeBoundaryObserver(loggedOutPage);
    const documentStatuses = new WeakMap();
    const documentUrl = (value) => {
      try { const parsed = new URL(value); parsed.hash = ''; return parsed.href; } catch { return null; }
    };
    const observeDocumentResponses = (target) => target.on('response', (response) => {
      const request = response.request();
      if (request.isNavigationRequest() && request.frame() === target.mainFrame()) {
        documentStatuses.set(target, { url: documentUrl(response.url()), status: response.status() });
      }
    });
    observeDocumentResponses(page);
    observeDocumentResponses(loggedOutPage);
    const currentDocumentStatus = async (target) => {
      const saved = documentStatuses.get(target);
      const navigationUrl = await target.evaluate(() => performance.getEntriesByType('navigation')[0]?.name ?? null);
      return saved && saved.url === documentUrl(navigationUrl) ? saved.status : null;
    };
    const navigate = async (target, url) => {
      const before = target.url();
      const response = await target.goto(url, { waitUntil: 'commit' });
      if (response) {
        documentStatuses.set(target, { url: documentUrl(response.url()), status: response.status() });
        return response.status();
      }
      const previous = documentUrl(before);
      return previous && previous === documentUrl(target.url()) && previous === documentUrl(url)
        ? currentDocumentStatus(target) : null;
    };
    const recover = async (target, route, error) => {
      const boundary = await hasRuntimeBoundary(target).catch(() => false);
      results.push(boundary ? runtimeBoundaryResult(route) : {
        route, status: 'untrusted', reason: `scan operation failed: ${error instanceof Error ? error.message : String(error)}`,
      });
      const isMain = target === mainPage;
      await target.close().catch(() => {});
      const replacement = await (isMain ? context : loggedOutContext).newPage();
      await installRuntimeBoundaryObserver(replacement);
      observeDocumentResponses(replacement);
      if (isMain) { mainPage = replacement; page = replacement; } else { loggedOutPage = replacement; }
    };

    for (const route of routes) {
      const needsLoggedOut = !allowApi && LOGGED_OUT_ROUTES.some((item) => normalizeRoutePath(item) === normalizeRoutePath(route));
      const target = needsLoggedOut ? loggedOutPage : page;

      try {
      await target.bringToFront();
      await prepareRuntimeBoundaryObservation(target);
      await navigate(target, new URL(route, baseUrl).toString());
      await settle(target);
      await activateDeferredSurfaces(target);
      await settle(target);
      const documentNavigation = evaluateMainDocumentResponse(await currentDocumentStatus(target));

      // Whatever the reason — a guard redirect, or an auth spinner that never
      // resolves — if we are not on the route we asked for, we are not
      // measuring it. Score that as untrusted rather than as a pass.
      const landed = await target.evaluate(() => ({
        path: window.location.pathname,
        spinner: /인증 상태를 확인하고 있습니다/.test(document.body.innerText || ''),
        pendingShell: /페이지를 준비하고 있습니다/.test(document.body.innerText || ''),
      }));
      const redirected = !isExpectedRoutePath(route, landed.path);
      if (screenshotDir) {
        await mkdir(screenshotDir, { recursive: true });
        const filename = route === '/' ? 'root' : route.slice(1).replace(/[^a-zA-Z0-9-]/g, '-');
        await target.screenshot({ path: resolve(screenshotDir, `${filename}.png`), fullPage: true });
      }
      if (documentNavigation.status !== 'pass') {
        results.push({ route, ...documentNavigation });
        continue;
      }
      if (await hasRuntimeBoundary(target)) {
        results.push(runtimeBoundaryResult(route));
        continue;
      }
      if (redirected || landed.spinner || landed.pendingShell) {
        results.push({
          route,
          status: 'untrusted',
          reason: landed.pendingShell
            ? 'stuck on the application suspense fallback; route content did not render'
            : landed.spinner
            ? 'stuck on the auth spinner; the session did not resolve'
            : `redirected to ${landed.path}, so this measured a different page`,
        });
        continue;
      }

      const measurement = await target.evaluate(PAGE_PROBE, ZOOM_ROOT_FONT_PX);
      if (await hasRuntimeBoundary(target)) {
        results.push(runtimeBoundaryResult(route));
        continue;
      }
      const routeResult = evaluateRoute({ route, ...measurement });
      const requestedPath = normalizeRoutePath(route);
      const resolvedPath = normalizeRoutePath(landed.path);
      results.push({
        ...routeResult,
        ...(resolvedPath !== requestedPath ? { resolvedPath } : {}),
      });
      } catch (error) {
        await recover(target, route, error);
      }
    }

    for (const { route, name, open } of OVERLAY_CASES) {
      if (!routes.includes(route)) continue;
      try {
      await page.bringToFront();
      await prepareRuntimeBoundaryObservation(page);
      await navigate(page, new URL(route, baseUrl).toString());
      await settle(page);
      const overlayNavigation = evaluateMainDocumentResponse(await currentDocumentStatus(page));
      if (overlayNavigation.status !== 'pass' || !isExpectedRoutePath(route, page.url())) {
        results.push({ route: `${route} (${name})`, status: 'untrusted', reason: overlayNavigation.reason ?? `redirected to ${page.url()}` });
        continue;
      }

      // Wait for the trigger rather than sampling once: the mobile menu button
      // is gated on a media query that resolves a beat after <header> mounts,
      // so an immediate check races it and reports a phantom "not present".
      const trigger = page.locator(open).first();
      try {
        await trigger.waitFor({ state: 'visible', timeout: 5000 });
      } catch {
        if (await hasRuntimeBoundary(page)) {
          results.push(runtimeBoundaryResult(`${route} (${name})`));
          continue;
        }
        results.push({
          route: `${route} (${name})`,
          status: 'untrusted',
          reason: `trigger ${open} never became visible`,
        });
        continue;
      }
      const bodyOverflowBefore = await page.evaluate(() => getComputedStyle(document.body).overflow);
      await trigger.click();
      await page.waitForTimeout(500);

      const state = await page.evaluate((before) => {
        const de = document.documentElement;
        const body = getComputedStyle(document.body);
        return {
          opened: document.querySelector('[role="dialog"], [aria-modal="true"]') !== null
            || document.querySelector('[aria-label="메뉴 닫기"]') !== null,
          overflow: de.scrollWidth - de.clientWidth,
          // Locked either by hidden overflow or by the position:fixed technique.
          scrollLocked: body.overflow === 'hidden' || body.position === 'fixed' || before === 'hidden',
        };
      }, bodyOverflowBefore);

      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      const closedByEscape = await page.evaluate(() => document.querySelector('[aria-label="메뉴 닫기"]') === null
        && document.querySelector('[role="dialog"], [aria-modal="true"]') === null);

      if (await hasRuntimeBoundary(page)) {
        results.push(runtimeBoundaryResult(`${route} (${name})`));
        continue;
      }
      results.push(evaluateOverlay({ route, name, ...state, closedByEscape }));
      } catch (error) {
        await recover(page, `${route} (${name})`, error);
      }
    }

    for (const { route, name } of KEYBOARD_CASES) {
      if (!routes.includes(route)) continue;
      // All the form routes are logged-out-only, so they need that context too.
      const page = LOGGED_OUT_ROUTES.some((item) => normalizeRoutePath(item) === normalizeRoutePath(route)) && !allowApi ? loggedOutPage : mainPage;
      try {
      await page.bringToFront();
      await prepareRuntimeBoundaryObservation(page);
      await navigate(page, new URL(route, baseUrl).toString());
      await settle(page);
      const keyboardNavigation = evaluateMainDocumentResponse(await currentDocumentStatus(page));
      if (keyboardNavigation.status !== 'pass' || !isExpectedRoutePath(route, page.url())) {
        results.push({ route: `${route} (${name})`, status: 'untrusted', reason: keyboardNavigation.reason ?? `redirected to ${page.url()}` });
        continue;
      }
      // These routes are lazy: the shell's <header> exists before the form
      // mounts, so settle() alone returns too early and the form looks absent.
      try {
        await page.locator('form button[type=submit]').first().waitFor({ state: 'visible', timeout: 5000 });
      } catch { /* evaluate below reports it as not found */ }

      const inputLocator = page.locator('form input:not([type=hidden]), form textarea').first();
      const submitLocator = page.locator('form button[type=submit], form [type=submit]').first();
      let measured = { found: false };

      if (await submitLocator.count() > 0 && await inputLocator.count() > 0) {
        // Shrink the viewport to what a keyboard would leave visible, then ask
        // the real question: can the user still bring the submit into view?
        // Measuring at full height only tells us where it happens to sit.
        const visibleHeight = Math.round(VIEWPORT.height * (1 - KEYBOARD_COVERAGE));
        await page.setViewportSize({ width: VIEWPORT.width, height: visibleHeight });
        await page.waitForTimeout(300);

        await inputLocator.focus();
        // Let WebKit finish repositioning the focused input before testing
        // whether the submit button can be scrolled into the short viewport.
        await page.waitForTimeout(300);
        await submitLocator.evaluate((submit) => {
          submit.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        });
        await page.waitForTimeout(300);

        const box = await submitLocator.boundingBox();
        measured = await page.evaluate(({ bottom, limit }) => {
          const submit = document.querySelector('form button[type=submit], form [type=submit]');
          return {
            found: true,
            submitBottom: bottom,
            keyboardTop: limit,
            submitFixed: getComputedStyle(submit).position === 'fixed',
          };
        }, { bottom: box ? box.y + box.height : Number.POSITIVE_INFINITY, limit: visibleHeight });

        await page.setViewportSize(VIEWPORT);
        await page.waitForTimeout(200);
      }

      if (await hasRuntimeBoundary(page)) {
        results.push(runtimeBoundaryResult(`${route} (${name})`));
        continue;
      }
      results.push(evaluateKeyboard({ route, name, ...measured }));
      } catch (error) {
        await recover(page, `${route} (${name})`, error);
      }
    }
    await loggedOutContext.close();
    await context.close();
  } finally {
    await browser.close();
  }

  const summary = summarize(results);
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify({ baseUrl, browser: engine, viewport: VIEWPORT, apiStubbed: !allowApi,
    authFixture: !allowApi ? 'existing Cypress injected profile contract; layout audit, not server authentication' : null,
    externalNetworkBlocked: !allowApi, summary, results }, null, 2)}\n`, 'utf8');

  for (const r of results) {
    const line = r.status === 'pass'
      ? `  ok   ${r.route}${r.measuredState === 'loading' ? ' (loading state)' : ''}`
      : `  ${r.status === 'fail' ? 'FAIL' : 'SKIP'} ${r.route} — ${r.reason}`;
    console.log(line);
    if (r.status === 'fail') {
      for (const o of r.offenders ?? []) {
        console.log(`         ↳ ${o.selector} +${o.overflowPx}px ${o.text ? `"${o.text}"` : ''}`);
      }
    }
  }
  console.log(`[reflow-320] ${summary.counts.pass}/${summary.total} pass · ${summary.counts.fail} fail · ${summary.counts.untrusted} untrusted`);
  console.log(`[reflow-320] report=${reportPath}`);

  return summary.ok ? 0 : 1;
};

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runReflowAudit()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(`[reflow-320] FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    });
}
