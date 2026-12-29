import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { chromium, type Browser } from 'playwright';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { newScaledPage, scaledTimeout } from '../common/browserTestTimeouts';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/test-auth-asset.webp";',
      };
    }

    if (url.endsWith('.css')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {};',
      };
    }

    return nextLoad(url, context);
  },
});

const [{ default: OAuthCallback }, { default: OAuthEmailChallengeConfirm }] = await Promise.all([
  import('./OAuthCallbackContent'),
  import('./OAuthEmailChallengeConfirm'),
]);

const renderAt = (
  location: string,
  component: ComponentType<Record<string, unknown>>,
  visualQaStateOverride: Record<string, unknown>,
) => renderToStaticMarkup(createElement(
  StaticRouter,
  { location },
  createElement(component, { visualQaStateOverride }),
));

test('OAuth callback description keeps Korean words together without changing shared Auth styles', () => {
  const html = renderAt('/oauth/callback?state=synthetic-wrap-state', OAuthCallback as ComponentType<Record<string, unknown>>, {
    phase: 'loading',
  });
  assert.match(html, /<p class="auth-description"><span style="word-break:keep-all;overflow-wrap:normal">소셜 계정 로그인 결과를 안전하게 확인합니다\.<\/span><\/p>/);
});

const callbackPagePath = '/__oauth-callback-retry-test.html';
const callbackEntryPath = '/__oauth-callback-retry-test.tsx';
const callbackEntryModuleId = '\0virtual:oauth-callback-retry-test';

const createOAuthCallbackRetryPlugin = (): Plugin => ({
  name: 'oauth-callback-retry-actual-interaction-test',
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      if (request.url?.split('?')[0] !== callbackPagePath) return next();
      try {
        const html = await server.transformIndexHtml(
          callbackPagePath,
          `<!doctype html><html><body><main id="root"></main><script type="module" src="${callbackEntryPath}"></script></body></html>`,
        );
        response.statusCode = 200;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(html);
      } catch (error) {
        next(error);
      }
    });
  },
  resolveId(id) {
    if (id === callbackEntryPath) return callbackEntryModuleId;
    return undefined;
  },
  load(id) {
    if (id === callbackEntryModuleId) {
      return `
        import React, { createElement } from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, Route, Routes } from 'react-router-dom';
        import OAuthCallback from '/src/components/auth/OAuthCallbackContent.tsx';

        createRoot(document.getElementById('root')).render(createElement(
          MemoryRouter,
          { initialEntries: ['/oauth/callback?state=synthetic-oauth-state&status=login'] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: '/oauth/callback',
              element: createElement(OAuthCallback),
            }),
          ),
        ));
      `;
    }
    return undefined;
  },
});

const startOAuthCallbackRetryServer = async () => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'oauth-callback-retry-vite-'));
  const server = await createServer({
    root: process.cwd(),
    configFile: join(process.cwd(), 'vite.visual-qa.config.ts'),
    appType: 'custom',
    cacheDir,
    logLevel: 'silent',
    plugins: [createOAuthCallbackRetryPlugin()],
    server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null },
  });
  try {
    await server.listen();
    await server.transformRequest(callbackEntryPath);
  } catch (error) {
    await server.close().catch(() => {});
    await rm(cacheDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  return { cacheDir, server };
};

const callbackServerAddress = (server: ViteDevServer) => {
  const address = server.httpServer?.address();
  if (!address || typeof address === 'string') {
    throw new Error('OAuth callback test server did not expose a TCP address');
  }
  return `http://127.0.0.1:${address.port}`;
};

test('OAuth callback retries transient state consumption with the in-memory state after URL cleanup', {
  timeout: scaledTimeout(90_000),
}, async () => {
  const resources: { browser?: Browser; server?: ViteDevServer; cacheDir?: string } = {};
  const externalRequests: string[] = [];
  const stateRequests: string[] = [];
  try {
    const started = await startOAuthCallbackRetryServer();
    resources.server = started.server;
    resources.cacheDir = started.cacheDir;
    resources.browser = await chromium.launch({ headless: true });
    const page = await newScaledPage(resources.browser);
    const address = callbackServerAddress(started.server);
    const origin = new URL(address).origin;
    await page.route('**/*', async (route) => {
      const requestUrl = new URL(route.request().url());
      if (/\/auth\/oauth2\/state\/[^/]+$/.test(requestUrl.pathname)) {
        stateRequests.push(requestUrl.pathname);
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            code: 'OAUTH2_STATE_STORE_UNAVAILABLE',
            message: 'Temporary test failure',
          }),
        });
        return;
      }
      if (requestUrl.origin !== origin) {
        externalRequests.push(requestUrl.href);
        await route.abort();
        return;
      }
      await route.continue();
    });

    await page.goto(`${address}${callbackPagePath}`, { waitUntil: 'domcontentloaded' });
    const retry = page.getByTestId('oauth-callback-retry');
    await retry.waitFor({ state: 'visible' });
    assert.equal(new URL(page.url()).searchParams.has('state'), false);
    assert.equal(stateRequests.length, 1);
    assert.match(stateRequests[0], /\/auth\/oauth2\/state\/synthetic-oauth-state$/);

    const errorPanel = page.getByTestId('oauth-callback-error');
    await page.evaluate(() => {
      const button = document.querySelector('[data-testid="oauth-callback-retry"]') as HTMLButtonElement | null;
      button?.click();
      button?.click();
    });
    await errorPanel.waitFor({ state: 'hidden' });
    await retry.waitFor({ state: 'visible' });
    assert.equal(stateRequests.length, 2);
    assert.equal(stateRequests[1], stateRequests[0]);
    assert.deepEqual(externalRequests, []);
  } finally {
    const errors: unknown[] = [];
    for (const close of [
      resources.browser ? () => resources.browser?.close() : undefined,
      resources.server ? () => resources.server?.close() : undefined,
      resources.cacheDir ? () => rm(resources.cacheDir as string, { recursive: true, force: true }) : undefined,
    ]) {
      try {
        await close?.();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length > 0) throw new Error(`OAuth callback test cleanup failed: ${errors.length}`);
  }
});

test('oauth callback renders deterministic loading and pressure error states in the mobile auth shell', () => {
  const loadingHtml = renderAt(
    '/oauth/callback?state=visual-qa-state',
    OAuthCallback as ComponentType<Record<string, unknown>>,
    { phase: 'loading' },
  );
  assert.match(loadingHtml, /data-testid="auth-shell"/);
  assert.match(loadingHtml, /data-testid="oauth-callback-loading"/);

  const errorHtml = renderAt(
    '/oauth/callback?state=visual-qa-state',
    OAuthCallback as ComponentType<Record<string, unknown>>,
    {
      phase: 'error',
      errorCode: 'oauth2_auth_failed',
      title: `로그인 처리 실패 ${'아주 긴 한국어 안내 '.repeat(8)}`,
      description: `OAUTH_CALLBACK_${'UNBROKEN'.repeat(20)}`,
    },
  );
  assert.match(errorHtml, /data-testid="oauth-callback-error"/);
  assert.match(errorHtml, /아주 긴 한국어 안내/);
  assert.match(errorHtml, /OAUTH_CALLBACK_UNBROKEN/);
  assert.match(errorHtml, /data-testid="oauth-callback-return-login"/);
  assert.match(errorHtml, /\[overflow-wrap:anywhere\]/);
});

test('oauth email confirmation renders every terminal phase with a mobile-sized return action', () => {
  const verifiedHtml = renderAt(
    '/oauth/email/confirm?token=visual-qa-token',
    OAuthEmailChallengeConfirm as ComponentType<Record<string, unknown>>,
    { phase: 'verified', error: null },
  );
  assert.match(verifiedHtml, /data-testid="oauth-email-confirmed-state"/);
  assert.match(
    verifiedHtml,
    /data-testid="oauth-email-confirmed-state"[^>]*><div class="min-w-0 space-y-2">/,
  );
  assert.match(verifiedHtml, /data-testid="oauth-email-confirm-return-login"/);

  const expiredHtml = renderAt(
    '/oauth/email/confirm?token=visual-qa-token',
    OAuthEmailChallengeConfirm as ComponentType<Record<string, unknown>>,
    { phase: 'expired', error: null },
  );
  assert.match(expiredHtml, /data-testid="oauth-email-confirm-expired-state"/);
  assert.match(
    expiredHtml,
    /data-testid="oauth-email-confirm-expired-state"[^>]*><div class="min-w-0 space-y-2">/,
  );

  const errorHtml = renderAt(
    '/oauth/email/confirm?token=visual-qa-token',
    OAuthEmailChallengeConfirm as ComponentType<Record<string, unknown>>,
    {
      phase: 'error',
      error: `이메일 확인 오류 ${'UNBROKEN'.repeat(24)}`,
    },
  );
  assert.match(errorHtml, /data-testid="oauth-email-confirm-error-state"/);
  assert.match(errorHtml, /이메일 확인 오류 UNBROKEN/);
  assert.match(errorHtml, /\[overflow-wrap:anywhere\]/);
  assert.match(errorHtml, /data-testid="oauth-email-confirm-return-login"/);
});
