import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright';
import { createServer, type Plugin } from 'vite';
import { createViteCacheDir } from '../common/viteTestCacheDir';
import { newScaledPage, scaledTimeout } from '../common/browserTestTimeouts';

const frontendRoot = fileURLToPath(new URL('../../../', import.meta.url));
const pagePath = '/__mate-checkin-diary-prefill-test.html';
const entryPath = '/__mate-checkin-diary-prefill-test.tsx';
const moduleId = '\0virtual:mate-checkin-diary-prefill-test';

const createCardPlugin = (): Plugin => ({
  name: 'mate-checkin-diary-prefill-card-test',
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
      import { MemoryRouter, useLocation } from 'react-router-dom';
      import '/src/index.css';
      import Card from '/src/components/mate/MateCheckInDiaryPrefillCard.tsx';
      import { useAuthStore } from '/src/store/authStore.ts';
      import { useDiaryStore } from '/src/store/diaryStore.ts';
      useAuthStore.setState({ user: { id: 10 } });
      window.readDraft = () => {
        const { viewerId, pendingDraft } = useDiaryStore.getState();
        return { viewerId, pendingDraft };
      };
      const Where = () => {
        const { pathname, search } = useLocation();
        return createElement('output', { 'data-testid': 'where' }, pathname + search);
      };
      createRoot(document.getElementById('root')).render(
        createElement(MemoryRouter, null, createElement(Card, { partyId: 10 }), createElement(Where)),
      );
    `;
  },
});

const editorPath = '/mypage?view=diaryEditor&date=2026-04-12&partyId=10';
const prefill = {
  eligible: true,
  partyId: 10,
  gameDate: '2026-04-12',
  stadium: '잠실야구장',
  section: '레드석',
  seatDetail: '105블록',
  alreadyWritten: false,
  suggestedMemo: '잠실야구장 레드석 105블록에서 OB vs LG 메이트 직관!',
  diaryEditorPath: editorPath,
};

test('미작성이면 초안을 넘기고, 작성했으면 초안 없이 열며, 대상이 아니거나 실패하면 숨긴다', {
  timeout: scaledTimeout(90_000),
}, async () => {
  const server = await createServer({
    cacheDir: createViteCacheDir('mate-checkin-diary-prefill-card'),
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

    let reply: { status: number; json: unknown } = { status: 200, json: { success: true, data: prefill } };
    await page.route('**/api/checkin/party/10/diary-prefill', (route) => route.fulfill(reply));
    const open = async () => {
      const answered = page.waitForResponse('**/api/checkin/party/10/diary-prefill', {
        timeout: scaledTimeout(60_000),
      });
      await page.goto(`http://127.0.0.1:${address.port}${pagePath}`, { timeout: scaledTimeout(90_000) });
      await (await answered).finished();
      await page.evaluate(() => new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));
    };
    const card = page.getByTestId('mate-checkin-diary-prefill-card');
    const where = page.getByTestId('where');
    const readDraft = () => page.evaluate(() => (
      window as unknown as { readDraft: () => { viewerId: number | null; pendingDraft: unknown } }
    ).readDraft());

    await open();
    const fill = page.getByRole('button', { name: '직관 일기 자동 채우기' });
    await fill.waitFor();
    const box = await fill.boundingBox();
    assert.ok(box && box.height >= 44, `버튼 높이 ${box?.height}`);
    await fill.click();
    await where.filter({ hasText: editorPath }).waitFor();
    assert.deepEqual(await readDraft(), {
      viewerId: 10,
      pendingDraft: {
        date: '2026-04-12',
        section: '레드석',
        block: '105블록',
        memo: prefill.suggestedMemo,
      },
    });

    await page.evaluate(() => window.sessionStorage.clear());
    reply = { status: 200, json: { success: true, data: { ...prefill, alreadyWritten: true, existingDiaryId: 555 } } };
    await open();
    await page.getByTestId('mate-checkin-diary-written-badge').waitFor();
    await page.getByRole('button', { name: '작성한 일기 보기' }).click();
    await where.filter({ hasText: editorPath }).waitFor();
    assert.equal((await readDraft()).pendingDraft, null);

    reply = { status: 200, json: { success: true, data: { ...prefill, eligible: false } } };
    await open();
    assert.equal(await card.count(), 0);

    reply = { status: 500, json: { success: false } };
    await open();
    assert.equal(await card.count(), 0);
  } finally {
    await browser?.close();
    await server.close();
  }
});
