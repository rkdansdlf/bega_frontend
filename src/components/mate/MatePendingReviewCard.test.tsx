import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { createServer, type Plugin } from 'vite';
import { createViteCacheDir } from '../common/viteTestCacheDir';
import { newScaledPage, scaledTimeout } from '../common/browserTestTimeouts';

const frontendRoot = fileURLToPath(new URL('../../../', import.meta.url));
const pagePath = '/__mate-pending-review-test.html';
const entryPath = '/__mate-pending-review-test.tsx';
const moduleId = '\0virtual:mate-pending-review-test';

const createCardPlugin = (): Plugin => ({
  name: 'mate-pending-review-card-test',
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      if (request.url?.split('?')[0] !== pagePath) {
        next();
        return;
      }
      try {
        const html = await server.transformIndexHtml(
          pagePath,
          `<!doctype html><html><body><div id="root"></div><script type="module" src="${entryPath}"></script></body></html>`,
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
    return `
      import React, { createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      import '/src/index.css';
      import Card from '/src/components/mate/MatePendingReviewCard.tsx';
      createRoot(document.getElementById('root')).render(createElement(Card, { authUserId: 10 }));
    `;
  },
});

const item = (partyId: number, revieweeName: string) => ({
  partyId,
  stadium: '잠실야구장',
  gameDate: '2026-08-15',
  revieweeHandle: `handle_${partyId}`,
  revieweeName,
  revieweeRole: 'HOST',
  myRole: 'PARTICIPANT',
});

test('별점을 골라야 제출되고, 남은 후기를 다시 조회하며, 마지막 완료 메시지를 보여준다', {
  timeout: scaledTimeout(90_000),
}, async () => {
  const server = await createServer({
    cacheDir: createViteCacheDir('mate-pending-review-card'),
    configFile: fileURLToPath(new URL('../../../vite.visual-qa.config.ts', import.meta.url)),
    logLevel: 'silent',
    plugins: [createCardPlugin()],
    root: frontendRoot,
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  let browser;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    assert.ok(address && typeof address !== 'string');
    browser = await chromium.launch({ headless: true });
    const page = await newScaledPage(browser, { viewport: { width: 375, height: 844 } });

    // 서버 페이지 크기보다 남은 건수가 많은 상황: 첫 응답은 1건, totalPendingCount 는 2.
    const pendingPages = [
      { totalPendingCount: 2, items: [item(101, '첫호스트')] },
      { totalPendingCount: 1, items: [item(102, '둘째호스트')] },
    ];
    let pendingCalls = 0;
    const submitted: Array<Record<string, unknown>> = [];
    await page.route(/\/api\/reviews(\/pending)?(\?.*)?$/, async (route) => {
      if (route.request().method() === 'POST') {
        submitted.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({ status: 201, json: { id: submitted.length } });
        return;
      }
      await route.fulfill({ json: { success: true, data: pendingPages[pendingCalls++] } });
    });

    await page.goto(`http://127.0.0.1:${address.port}${pagePath}`, { timeout: scaledTimeout(90_000) });
    const submit = page.getByRole('button', { name: '후기 바로 남기기' });
    await page.getByText('첫호스트').waitFor({ timeout: scaledTimeout(60_000) });
    assert.equal(await submit.isDisabled(), true);

    await page.getByRole('radio', { name: '4점' }).click();
    await page.getByRole('button', { name: '+ 응원이 즐거웠어요' }).click();
    await submit.click();

    await page.getByText('둘째호스트').first().waitFor();
    assert.equal(pendingCalls, 2);
    assert.equal(await submit.isDisabled(), true);
    assert.deepEqual(submitted[0], {
      partyId: 101,
      revieweeHandle: 'handle_101',
      rating: 4,
      comment: '응원이 즐거웠어요',
    });

    await page.getByRole('radio', { name: '2점' }).click();
    await submit.click();

    await page.getByRole('status').filter({ hasText: '둘째호스트님에게 2점' }).waitFor();
    assert.equal(await submit.count(), 0);
    assert.equal(pendingCalls, 2);
    await page.getByRole('button', { name: '닫기' }).click();
    assert.equal(await page.getByTestId('mate-pending-review-card').count(), 0);
  } finally {
    await browser?.close();
    await server.close();
  }
});
