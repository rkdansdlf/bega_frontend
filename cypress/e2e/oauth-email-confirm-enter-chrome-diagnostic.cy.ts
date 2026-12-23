/// <reference types="cypress" />

// Synthetic confirmation responses only; no request is forwarded to an auth backend.
describe('OAuth email Enter Chrome blocked-request diagnostic', () => {
  for (const width of [320, 1280]) for (const font of [width === 1280 ? 16 : 32]) for (const theme of [width === 320 ? 'dark' : 'light'] as Array<'light' | 'dark'>) {
    if (Cypress.expose('keyboardSmoke') === true && width !== 320) continue;
    it(`${width} / ${font} / ${theme}`, () => {
      const origin = new URL(String(Cypress.config('baseUrl'))).origin;
      expect(new URL(origin).hostname).to.equal('127.0.0.1');
      const id = `${width}-${font}-${theme}`;
      const endpoint = '/api/auth/oauth2/email-challenge/confirm';
      const token = 'synthetic-display-only-token';
      const writes: string[] = [], unknown: string[] = [], findings: string[] = [];
      const observations: Array<Record<string, unknown>> = [];
      const nativeKeys: Array<{ key: string; trusted: boolean }> = [];
      const retryClicks: boolean[] = [];
      let calls = 0, blockedReissue = 0;
      const foreign: string[] = [];
      let release!: () => void;
      const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
      cy.intercept({ url: '**', middleware: true }, (req) => {
        const url = new URL(req.url);
        if (url.origin !== origin) { foreign.push(url.href); return req.reply({ forceNetworkError: true }); }
        if (req.method === 'POST' && url.pathname === '/api/auth/reissue') {
          blockedReissue++; return req.reply({ statusCode: 401, body: {} });
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
          if (req.method !== 'POST' || url.pathname !== endpoint || req.body?.token !== token) {
            writes.push(`${req.method} ${url.pathname}`); return req.reply({ statusCode: 503, body: {} });
          }
        }
      });
      cy.intercept('**/api/**', (req) => { unknown.push(new URL(req.url).pathname); req.reply({ statusCode: 503, body: {} }); });
      cy.intercept('**/auth/**', (req) => { unknown.push(new URL(req.url).pathname); req.reply({ statusCode: 401, body: {} }); });
      cy.intercept('GET', `${origin}/api/auth/mypage`, { statusCode: 401, body: {} });
      cy.intercept('POST', `${origin}${endpoint}`, (req) => {
        calls++; expect(req.body).to.deep.equal({ token }); req.alias = `confirm-${calls}`;
        if (calls === 1) return req.reply({ statusCode: 503, body: { code: 'TEMPORARY_FAILURE', message: '합성 확인 실패' } });
        if (calls === 2) return gate.then(() => req.reply({ body: { success: true, data: { confirmed: true, userId: 1 } } }));
        unknown.push('extra confirmation'); return req.reply({ statusCode: 503, body: {} });
      });
      cy.viewport(width, width === 1280 ? 900 : 844);
      cy.visit(`/oauth/email/confirm?token=${token}&continue=%2Flogin`, { onBeforeLoad(win) {
        win.localStorage.clear(); win.sessionStorage.clear(); win.localStorage.setItem('kbo-theme', theme);
        win.document.documentElement.classList.toggle('dark', theme === 'dark');
        win.document.documentElement.style.fontSize = `${font}px`;
        win.document.addEventListener('keydown', (event) => { if (event.key === 'Tab' || event.key === 'Enter') nativeKeys.push({ key: event.key, trusted: event.isTrusted }); });
        win.document.addEventListener('click', (event) => {
          if ((event.target as Element | null)?.closest('[data-testid="oauth-email-confirm-retry"]')) retryClicks.push(event.isTrusted);
        });
      } });
      const sample = (state: string, selector: string) => {
        cy.get(selector).then(($el) => $el[0].scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
        cy.get(selector).should('be.visible').then(($el) => {
          const el = $el[0] as HTMLElement, doc = el.ownerDocument, win = doc.defaultView!, rect = el.getBoundingClientRect();
          const widthDoc = Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth);
          expect(win.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
          expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
          const text = el.textContent?.trim() ?? '';
          observations.push({ state, text, left: rect.left, right: rect.right, width: rect.width, height: rect.height, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, widthDoc });
          if (widthDoc > width + 1 || rect.left < -1 || rect.right > width + 1 || el.scrollWidth > el.clientWidth + 1) findings.push(`${state}: horizontal overflow`);
        });
        cy.screenshot(`oauth-email-retry-${id}-${state}`, { capture: 'viewport' });
      };
      cy.wait('@confirm-1'); cy.location('search').should('eq', '?continue=%2Flogin');
      cy.document().then(async (doc) => { await doc.fonts.ready; });
      cy.get('.oauth-email-confirm-header .auth-description').then(($el) => {
        const el = $el[0], doc = el.ownerDocument, node = el.firstChild;
        expect(node?.nodeType).to.equal(Node.TEXT_NODE);
        const words = Array.from(el.textContent!.matchAll(/\S+/g)).map((match) => {
          const range = doc.createRange(); range.setStart(node!, match.index!); range.setEnd(node!, match.index! + match[0].length);
          const lines = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
          return { word: match[0], lines: new Set(lines.map((rect) => Math.round(rect.top * 10))).size };
        });
        observations.push({ state: 'header-words', words });
        if (words.some((word) => word.lines !== 1)) findings.push('header: word split across lines');
        if (el.scrollWidth > el.clientWidth + 1) findings.push('header: description clipped');
        const home = doc.querySelector<HTMLElement>('[data-testid="auth-home-button"]')!.getBoundingClientRect();
        const header = el.closest('header')!;
        const overlaps = Array.from(header.querySelectorAll('h1,p')).some((text) => {
          const range = doc.createRange(); range.selectNodeContents(text);
          return Array.from(range.getClientRects()).some((rect) => rect.left < home.right - 1 && rect.right > home.left + 1 && rect.top < home.bottom - 1 && rect.bottom > home.top + 1);
        });
        observations.push({ state: 'header-home-overlap', overlaps });
        if (overlaps) findings.push('header: home button overlaps title or description');
      });
      cy.get('[data-testid="auth-home-button"]').then(($el) => $el[0].scrollIntoView({ block: 'center', behavior: 'instant' }));
      cy.get('[data-testid="auth-home-button"]').then(($el) => {
        const el = $el[0], doc = el.ownerDocument, r = el.getBoundingClientRect();
        const points = [{ x: r.left + r.width / 2, y: r.top + r.height / 2 }, { x: r.left + 6, y: r.top + r.height / 2 }, { x: r.right - 6, y: r.top + r.height / 2 }, { x: r.left + r.width / 2, y: r.top + 6 }, { x: r.left + r.width / 2, y: r.bottom - 6 }];
        const hits = points.map(({ x, y }) => { const hit = doc.elementFromPoint(x, y); return Boolean(hit && (hit === el || el.contains(hit))); });
        observations.push({ state: 'home-target', width: r.width, height: r.height, hits });
        if (r.width < 44 || r.height < 44 || hits.some((hit) => !hit)) findings.push('home: target too small or obscured');
      });
      sample('error', '[data-testid="oauth-email-confirm-error-state"]');
      cy.get('[data-testid="oauth-email-confirm-retry"]').should('be.visible').then(($el) => {
        const el = $el[0], r = el.getBoundingClientRect();
        observations.push({ state: 'retry-control', width: r.width, height: r.height });
        if (r.width < 44 || r.height < 44) findings.push('retry: below 44px');
      });
      cy.document().then((doc) => expect(doc.activeElement, 'native traversal starts on body').to.equal(doc.body));
      let reachedRetry = false;
      const seekRetry = (step: number): void => {
        if (step >= 24) { findings.push('retry: not reached within 24 native Tabs'); return; }
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.document().then((doc) => {
          const active = doc.activeElement as HTMLElement;
          observations.push({ state: 'native-tab', step: step + 1, target: active.getAttribute('data-testid'), tag: active.tagName });
          if (active.getAttribute('data-testid') === 'oauth-email-confirm-retry') reachedRetry = true;
          else seekRetry(step + 1);
        });
      };
      seekRetry(0);
      cy.then(() => {
        if (!reachedRetry) { cy.get('[data-testid="oauth-email-confirm-retry"]').click(); return; }
        cy.focused().then(($el) => {
          const el = $el[0], doc = el.ownerDocument, r = el.getBoundingClientRect();
          const points = [{ x: r.left + r.width / 2, y: r.top + r.height / 2 }, { x: r.left + 6, y: r.top + r.height / 2 }, { x: r.right - 6, y: r.top + r.height / 2 }, { x: r.left + r.width / 2, y: r.top + 6 }, { x: r.left + r.width / 2, y: r.bottom - 6 }];
          const hits = points.map(({ x, y }) => { const hit = doc.elementFromPoint(x, y); return Boolean(hit && (hit === el || el.contains(hit))); });
          const focusVisible = el.matches(':focus-visible');
          observations.push({ state: 'native-retry-focus', width: r.width, height: r.height, focusVisible, hits });
          if (!focusVisible || hits.some((hit) => !hit)) findings.push('retry: native focus obscured or not visible');
        });
        cy.then(async () => {
          await Cypress.automation('remote:debugger:protocol', { command: 'Input.dispatchKeyEvent', params: { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' } });
          await Cypress.automation('remote:debugger:protocol', { command: 'Input.dispatchKeyEvent', params: { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 } });
        });
      });
      sample('held', '[data-testid="oauth-email-confirm-loading"]');
      cy.get('[data-testid="oauth-email-confirm-retry"]').should('not.exist');
      cy.then(() => release()); cy.wait('@confirm-2');
      sample('verified', '[data-testid="oauth-email-confirmed-state"]');
      cy.get('[data-testid="oauth-email-confirm-retry"]').should('not.exist');
      cy.location('search').should('eq', '?continue=%2Flogin');
      cy.then(() => cy.writeFile(`${Cypress.config('screenshotsFolder')}/chrome-enter-diagnostic-${id}.json`, {
        width, font, theme, calls, blockedReissue, writes, unknown, reachedRetry, retryClicks, nativeKeys,
        foreign: foreign.map((value) => { const parsed = new URL(value); return { origin: parsed.origin, pathname: parsed.pathname }; }),
        observations, findings,
      }));
      cy.then(() => {
        expect(calls).to.equal(2); expect(writes).to.deep.equal([]); expect(unknown).to.deep.equal([]);
        expect(blockedReissue, 'confirm page never bootstraps a session').to.equal(0);
        expect(nativeKeys.every((event) => event.trusted)).to.equal(true);
        if (reachedRetry) { expect(nativeKeys.filter((event) => event.key === 'Enter')).to.have.length(1); expect(retryClicks).to.deep.equal([true]); }
        expect(foreign.every((url) => url === 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css')).to.equal(true);
      });
      cy.then(() => cy.writeFile(`${Cypress.config('screenshotsFolder')}/chrome-enter-accepted-${id}.json`, { width, font, theme, calls, writes, unknown, foreign, blockedReissue, nativeKeys, retryClicks, reachedRetry, observations, findings, finished: true }));
      cy.then(() => expect(findings).to.deep.equal([]));
    });
  }
});
