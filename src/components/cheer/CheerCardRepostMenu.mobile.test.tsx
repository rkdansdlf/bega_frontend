import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { createServer, type Plugin } from 'vite';
import { createViteCacheDir } from '../common/viteTestCacheDir';
import { newScaledPage, scaledTimeout } from '../common/browserTestTimeouts';

const pagePath = '/__cheer-card-repost-menu-test.html';
const entryPath = '/__cheer-card-repost-menu-test.tsx';
const moduleId = '\0virtual:cheer-card-repost-menu-test';

const createRepostMenuPlugin = (): Plugin => ({
  name: 'cheer-card-repost-menu-test',
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      if (request.url?.split('?')[0] !== pagePath) {
        next();
        return;
      }
      try {
        const html = await server.transformIndexHtml(
          pagePath,
          `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="${entryPath}"></script></body></html>`,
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
    return id === entryPath ? moduleId : undefined;
  },
  load(id) {
    if (id !== moduleId) return undefined;
    // The real bottom bars are mounted: /cheer shows its page-action bar, other routes the global tab bar.
    // The card wrapper isolates its stacking context, as on the page, so the bars paint over an overlapping menu.
    return `
      import { createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      import { MemoryRouter } from 'react-router-dom';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import '/src/index.css';
      import PublicNavbar from '/src/components/layout/PublicNavbar.tsx';
      import CheerMobileBottomNav from '/src/components/cheer/CheerMobileBottomNav.tsx';
      import Interactions from '/src/components/cheer/CheerCardInteractionsRuntime.tsx';

      const post = {
        id: 1, content: '합성 게시글', author: '합성 작성자', authorHandle: 'synthetic_author',
        teamId: 'LG', team: 'LG', isOwner: false, repostedByMe: false,
        commentCount: 0, likeCount: 0, bookmarkCount: 0, repostCount: 0,
      };
      const calls = [];
      window.__REPOST_MENU_CALLS__ = calls;
      const root = createRoot(document.getElementById('root'));
      const client = new QueryClient();
      window.__MOUNT_REPOST_MENU__ = (path, top) => root.render(
        createElement(QueryClientProvider, { client },
          createElement(MemoryRouter, { key: path, initialEntries: [path] },
            createElement(PublicNavbar),
            path === '/cheer' && createElement(CheerMobileBottomNav, { activeItem: 'team', onWriteClick() {} }),
            createElement('div', { style: { position: 'absolute', isolation: 'isolate', top, left: 72, right: 16 } },
              createElement(Interactions, {
                key: top,
                post,
                onInitialInteractionHandled() {},
                visualQaStateOverride: {
                  isLoggedIn: true, currentUserId: 2, currentUserHandle: 'synthetic_viewer',
                  onInteraction: (intent) => calls.push(intent),
                },
              })))));
    `;
  },
});

test('repost menu items stay reachable above the mobile bottom nav', {
  timeout: scaledTimeout(90_000),
}, async () => {
  const server = await createServer({
    cacheDir: createViteCacheDir('cheer-card-repost-menu'),
    configFile: fileURLToPath(new URL('../../../vite.visual-qa.config.ts', import.meta.url)),
    logLevel: 'silent',
    plugins: [createRepostMenuPlugin()],
    root: fileURLToPath(new URL('../../../', import.meta.url)),
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  let browser;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    assert.ok(address && typeof address !== 'string');
    browser = await chromium.launch({ headless: true });
    const page = await newScaledPage(browser, { viewport: { width: 390, height: 844 } });
    await page.route((url) => url.pathname.startsWith('/api/'), (route) => route.fulfill({ status: 503, body: '{}' }));
    await page.goto(`http://127.0.0.1:${address.port}${pagePath}`);
    await page.waitForFunction(() => '__MOUNT_REPOST_MENU__' in window);

    for (const { path, navName } of [
      { path: '/cheer', navName: '응원석 모바일 네비게이션' },
      { path: '/mypage', navName: '하단 탭바' },
    ]) for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      // 690: no room between the row and the bar. 730: the row sits right on the bar. 300: plenty of room below.
      for (const { top, side } of [
        { top: 690, side: 'above' },
        { top: 730, side: 'above' },
        { top: 300, side: 'below' },
      ]) {
        const label = `${path} ${width}px, row at ${top}px`;
        await page.evaluate(([nextPath, nextTop]) => {
          (window as unknown as { __MOUNT_REPOST_MENU__: (path: string, top: number) => void })
            .__MOUNT_REPOST_MENU__(nextPath, nextTop);
        }, [path, top] as const);
        await page.waitForFunction((expectedTop) => {
          const row = document.querySelector('[data-testid="cheer-card-interactions"]');
          return row?.parentElement?.style.top === `${expectedTop}px`;
        }, top);
        await page.getByRole('navigation', { name: navName, exact: true }).waitFor();
        // Dispatched so Playwright does not scroll the row away from the position under test.
        await page.getByTestId('cheer-card-repost').dispatchEvent('click');
        await page.getByRole('menu').waitFor();

        const layout = await page.evaluate((navLabel) => {
          const [menu, trigger, nav] = [
            '[role="menu"]',
            '[data-testid="cheer-card-repost"]',
            `nav[aria-label="${navLabel}"]`,
          ].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
          const items = [...document.querySelectorAll('[role="menuitem"]')].map((item) => {
            const rect = item.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            return { id: item.getAttribute('data-testid'), hit: hit !== null && item.contains(hit) };
          });
          return {
            items,
            menuTop: menu.top,
            menuBottom: menu.bottom,
            menuLeft: menu.left,
            menuRight: menu.right,
            triggerTop: trigger.top,
            triggerBottom: trigger.bottom,
            navTop: nav.top,
          };
        }, navName);
        assert.deepEqual(layout.items, [
          { id: 'cheer-card-repost-simple', hit: true },
          { id: 'cheer-card-repost-quote', hit: true },
        ], label);
        if (side === 'above') assert.ok(layout.menuBottom <= layout.triggerTop, `${label}: ${JSON.stringify(layout)}`);
        else assert.ok(layout.menuTop >= layout.triggerBottom, `${label}: ${JSON.stringify(layout)}`);
        assert.ok(layout.menuTop >= 0 && layout.menuBottom <= layout.navTop, `${label}: ${JSON.stringify(layout)}`);
        assert.ok(layout.menuLeft >= 0 && layout.menuRight <= width, `${label}: ${JSON.stringify(layout)}`);

        // A real pointer click at each centre must reach the item's own handler.
        await page.evaluate(() => {
          (window as unknown as { __REPOST_MENU_CALLS__: string[] }).__REPOST_MENU_CALLS__.length = 0;
        });
        for (const id of ['cheer-card-repost-simple', 'cheer-card-repost-quote']) {
          const box = await page.getByTestId(id).boundingBox();
          assert.ok(box, label);
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        }
        assert.deepEqual(await page.evaluate(() => (
          (window as unknown as { __REPOST_MENU_CALLS__: string[] }).__REPOST_MENU_CALLS__
        )), ['repost-simple', 'repost-quote'], label);
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
