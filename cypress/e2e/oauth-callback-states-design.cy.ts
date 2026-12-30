/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';

describe('OAuth callback local synthetic guidance states', () => {
    // 남긴 칸이 이전 전체 칸이 잡던 결함을 모두 잡는다(docs/design-integrity-escape-analysis.md §29).
    for (const [width, font, theme] of [[320, 32, 'light'], [1280, 16, 'dark']] as const) {
        it(`${width}px / ${font}px / ${theme}`, () => {
            const id = `${width}-${font}-${theme}`, origin = new URL(String(Cypress.config('baseUrl'))).origin;
            const consumePath = `/api/auth/oauth2/state/synthetic-callback-${id}`;
            expect(new URL(origin).hostname).to.equal('127.0.0.1');
            const page = '[data-testid="oauth-callback-page"]', error = '[data-testid="oauth-callback-error"]';
            const retry = '[data-testid="oauth-callback-retry"]', back = '[data-testid="oauth-callback-return-login"]';
            const invalidCopy = '소셜 로그인 요청이 올바르지 않습니다. 다시 시도해주세요.';
            let phase: 'unavailable' | 'throttled' | 'notfound' = 'unavailable', release!: () => void, foreignBlocked = 0;
            const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
            let releaseThrottled!: () => void;
            const throttledGate = new Cypress.Promise<void>((resolve) => { releaseThrottled = resolve; });
            const unexpectedReads: Array<{ method: string; path: string; search: string }> = [];
            const mutations: Array<{ method: string; path: string }> = [], responses: Array<Record<string, unknown>> = [], findings: string[] = [], observations: Array<Record<string, unknown>> = [];
            const persist = () => cy.writeFile(`${Cypress.config('screenshotsFolder')}/oauth-callback-${id}.json`, { width, font, theme, phase, foreignBlocked, mutations, unexpectedReads, responses, findings, observations });
            const recordUnexpectedRead = (req: { method: string; url: string }) => {
                const url = new URL(req.url);
                unexpectedReads.push({ method: req.method, path: url.pathname, search: url.search });
            };
            cy.intercept({ url: '**', middleware: true }, (req) => {
                const url = new URL(req.url), mutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
                if (mutation) mutations.push({ method: req.method, path: url.pathname });
                if (url.origin !== origin) {
                    foreignBlocked++;
                    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) recordUnexpectedRead(req);
                    return req.reply({ forceNetworkError: true, log: false });
                }
                if (mutation) return req.reply({ statusCode: 503, body: 'SYNTHETIC_BLOCKED_MUTATION' });
                if (!['/oauth/callback', '/login'].includes(url.pathname) && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/auth/')
                    && !/\.(?:js|css|svg|png|webp|jpe?g|ico|woff2?|ttf)$/.test(url.pathname)) return req.reply({ statusCode: 503, body: 'SYNTHETIC_BLOCKED_ROUTE' });
            });
            cy.intercept('**/api/**', (req) => {
                recordUnexpectedRead(req); req.reply({ statusCode: 503, body: { code: 'SYNTHETIC_UNMOCKED_API' } });
            });
            cy.intercept('**/auth/**', (req) => {
                recordUnexpectedRead(req); req.reply({ statusCode: 401, body: {} });
            });
            cy.intercept('GET', `${origin}/api/auth/mypage`, { statusCode: 401, body: {} });
            // A real state-consume GET can change server session state. This
            // strictly synthetic endpoint is always replied to locally.
            cy.intercept('GET', `${origin}${consumePath}`, (req) => {
                const url = new URL(req.url);
                expect(url.pathname).to.equal(consumePath); expect(url.search).to.equal('');
                const current = phase; req.alias = `consume-${current}`;
                const reply = () => {
                    const status = current === 'unavailable' ? 503 : current === 'throttled' ? 429 : 404;
                    responses.push({ phase: current, status, path: url.pathname, search: url.search });
                    req.reply({ statusCode: status, body: { code: current === 'notfound' ? 'OAUTH2_STATE_NOT_FOUND' : 'SYNTHETIC_UNAVAILABLE', message: '합성 callback 오류입니다.' } });
                }; return current === 'unavailable' ? gate.then(reply) : current === 'throttled' ? throttledGate.then(reply) : reply();
            });
            cy.viewport(width, width === 1280 ? 900 : 844);
            cy.clock(Date.UTC(2026, 9, 24, 12));
            const visit = (path: string) => cy.visit(path, { onBeforeLoad(win) {
                win.localStorage.clear(); win.sessionStorage.clear(); win.document.cookie = 'Authorization=; max-age=0; path=/';
                win.localStorage.setItem('kbo-theme', theme); win.localStorage.setItem('bega_has_visited', 'true'); win.localStorage.setItem('bega_dont_show_guide', 'true');
                win.document.documentElement.style.fontSize = `${font}px`; win.document.documentElement.style.scrollBehavior = 'auto';
            } });
            const align = (el: HTMLElement) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
            const capture = (state: string, selector: string) => {
                cy.document().then((doc) => doc.fonts.ready);
                cy.get(selector).should('be.visible').then(($el) => {
                    align($el[0]); const doc = $el[0].ownerDocument, win = doc.defaultView!;
                    expect(win.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
                    expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
                    expect(win.matchMedia('(min-width: 1024px)').matches).to.equal(width >= 1024);
                    expect(doc.cookie.includes('Authorization=')).to.equal(false);
                    if (win.location.pathname === '/oauth/callback') {
                        expect(new URLSearchParams(win.location.search).has('state')).to.equal(false);
                        const home = doc.querySelector<HTMLElement>('[data-testid="auth-home-button"]');
                        expect(home, 'callback home control').not.to.equal(null);
                        expect(Cypress.dom.isVisible(home!), 'home control is rendered, not CSS-hidden').to.equal(true);
                        const buttonRect = home!.getBoundingClientRect();
                        expect(buttonRect.width, 'nonzero home width').to.be.greaterThan(0);
                        expect(buttonRect.height, 'nonzero home height').to.be.greaterThan(0);
                        if (buttonRect.width < 43.99 || buttonRect.height < 43.99) findings.push(`${state}: home control below44px`);
                        const fields = doc.querySelectorAll<HTMLElement>(`${page} header h1, ${page} header p`);
                        expect(fields.length, 'callback heading and description').to.equal(2);
                        fields.forEach((field) => {
                            const walker = doc.createTreeWalker(field, NodeFilter.SHOW_TEXT);
                            const overlaps: Array<{ character: string; x: number; y: number; visible: boolean; homeHit: boolean | null }> = [];
                            let measuredCells = 0;
                            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                                const text = node.textContent ?? '';
                                for (let index = 0; index < text.length; index++) {
                                    if (!text[index].trim()) continue;
                                    const range = doc.createRange(); range.setStart(node, index); range.setEnd(node, index + 1);
                                    for (const rect of Array.from(range.getClientRects())) {
                                        if (rect.width <= 0 || rect.height <= 0) continue;
                                        measuredCells++;
                                        const left = Math.max(rect.left, buttonRect.left), right = Math.min(rect.right, buttonRect.right);
                                        const top = Math.max(rect.top, buttonRect.top), bottom = Math.min(rect.bottom, buttonRect.bottom);
                                        if (right - left <= 1 || bottom - top <= 1) continue;
                                        const x = (left + right) / 2, y = (top + bottom) / 2;
                                        const visible = x >= 0 && x < win.innerWidth && y >= 0 && y < win.innerHeight;
                                        const hit = visible ? doc.elementFromPoint(x, y) : null;
                                        overlaps.push({ character: text[index], x, y, visible,
                                            homeHit: visible ? hit === home || Boolean(hit && home!.contains(hit)) : null });
                                    }
                                }
                            }
                            expect(measuredCells, 'nonempty header text Range geometry').to.be.greaterThan(0);
                            observations.push({ state: 'header-home-geometry', at: state, field: field.tagName.toLowerCase(),
                                measuredCells, buttonWidth: buttonRect.width, buttonHeight: buttonRect.height, overlaps });
                            if (overlaps.length) findings.push(`${state}: home control intersects ${field.tagName.toLowerCase()} text cells`);
                        });
                    }
                    findings.push(...readabilityFindings($el[0]).map((finding) => `${state}: ${finding}`));
                    const box = $el[0].getBoundingClientRect();
                    if (box.left < -1 || box.right > width + 1) findings.push(`${state}: panel outside the viewport`);
                    observations.push({ state, path: win.location.pathname, search: win.location.search, text: $el[0].innerText,
                        documentWidth: doc.documentElement.scrollWidth, bodyWidth: doc.body.scrollWidth });
                    if (Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth) > doc.documentElement.clientWidth + 1) findings.push(`${state}: document overflow`);
                }); cy.screenshot(`oauth-callback-${id}-${state}`, { capture: 'viewport' }); cy.then(persist);
            };
            const controls = (state: string) => {
                const selectors = state === 'notfound' ? [back] : [retry, back];
                for (const selector of selectors) cy.get(selector).should('have.length', 1).and('be.visible').each(($el) => {
                    const r = $el[0].getBoundingClientRect(); observations.push({ state, control: $el[0].textContent?.trim(), width: r.width, height: r.height });
                    if (r.width < 43.99 || r.height < 43.99) findings.push(`${state}: control below44px`);
                });
            };
            const clickRetry = () => { cy.get(retry).then(($el) => align($el[0])); cy.get(retry).click({ scrollBehavior: false }); };
            visit('/oauth/callback'); cy.location('pathname').should('equal', '/login');
            cy.location('search').should('contain', 'error=invalid_oauth2_request'); cy.get('[data-testid="login-status-panel"]').should('contain.text', invalidCopy);
            cy.then(() => expect(responses).to.deep.equal([])); capture('missing-state-login-guidance', '[data-testid="login-status-panel"]');
            visit(`/oauth/callback?state=synthetic-callback-${id}&status=linked`);
            cy.get(page, { timeout: 20000 }).should('exist'); cy.get('[data-testid="oauth-callback-loading"]').should('contain.text', '로그인 처리 중입니다...');
            cy.location('search').should('equal', '?status=linked'); capture('held-confirmation', `${page} header`);
            cy.get(`${page} header p`).then(($el) => {
                const el = $el[0], word = '확인합니다.';
                const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                let node = walker.nextNode();
                while (node && !node.textContent?.includes(word)) node = walker.nextNode();
                expect(node, 'description text node').not.to.equal(null);
                const start = node!.textContent!.indexOf(word); expect(start).to.be.at.least(0);
                const range = el.ownerDocument.createRange(); range.setStart(node!, start); range.setEnd(node!, start + word.length);
                const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
                observations.push({ state: 'header-description', word, lines: rects.length, width: el.getBoundingClientRect().width });
                if (rects.length !== 1) findings.push(`header-description: ${word} split across ${rects.length} lines`);
            });
            cy.then(() => release()); cy.wait('@consume-unavailable').its('response.statusCode').should('equal', 503);
            cy.get(error).should('contain.text', '일시적인 오류입니다. 현재 화면에서 다시 시도할 수 있습니다.'); cy.get(retry).should('be.enabled');
            capture('retryable-unavailable', error); controls('unavailable');
            cy.get(retry).then(($el) => { align($el[0]); $el[0].focus(); expect($el[0].ownerDocument.activeElement).to.equal($el[0]); });
            cy.press(Cypress.Keyboard.Keys.TAB); cy.get(back).then(($el) => {
                const el = $el[0], doc = el.ownerDocument, win = doc.defaultView!, r = el.getBoundingClientRect();
                expect(doc.activeElement).to.equal(el);
                const top = Math.max(0, r.top), bottom = Math.min(win.innerHeight, r.bottom);
                const hit = top < bottom ? doc.elementFromPoint(r.left + r.width / 2, (top + bottom) / 2) : null;
                const unobscuredSample = hit === el || Boolean(hit && el.contains(hit));
                observations.push({ state: 'native-tab', programmaticStart: 'retry', target: 'return-login', unobscuredSample });
                if (!unobscuredSample) findings.push('native-tab: sampled return-login point obscured');
            });
            cy.then(() => { phase = 'throttled'; }); clickRetry();
            cy.get('[data-testid="oauth-callback-loading"]').should('be.visible').and('contain.text', '로그인 처리 중입니다...');
            cy.get(error).should('not.exist');
            cy.then(() => releaseThrottled()); cy.wait('@consume-throttled').its('response.statusCode').should('equal', 429);
            cy.get('[data-testid="oauth-callback-loading"]').should('not.exist');
            cy.location('pathname').should('equal', '/oauth/callback'); cy.location('search').should('equal', '?status=linked');
            cy.get(error).should('contain.text', '일시적인 오류입니다. 현재 화면에서 다시 시도할 수 있습니다.');
            cy.get(retry).should('be.enabled'); capture('retryable-throttled', error); controls('throttled');
            cy.then(() => { phase = 'notfound'; }); clickRetry(); cy.wait('@consume-notfound').its('response.statusCode').should('equal', 404);
            cy.get(error).should('contain.text', '로그인 페이지로 돌아가 다시 시도해주세요.'); cy.get(retry).should('not.exist');
            capture('terminal-notfound', error); controls('notfound');
            cy.tick(2000); cy.location('pathname').should('equal', '/login'); cy.location('search').should('contain', 'error=invalid_oauth2_request');
            cy.get('[data-testid="login-status-panel"]').should('contain.text', invalidCopy); capture('terminal-login-guidance', '[data-testid="login-status-panel"]');
            cy.then(() => {
                expect(mutations).to.deep.equal([]);
                expect(unexpectedReads).to.deep.equal([]);
                expect(responses).to.deep.equal([
                    { phase: 'unavailable', status: 503, path: consumePath, search: '' },
                    { phase: 'throttled', status: 429, path: consumePath, search: '' },
                    { phase: 'notfound', status: 404, path: consumePath, search: '' },
                ]);
                observations.push({ finished: true });
            }); cy.then(persist);
            cy.then(() => expect(findings, 'OAuth callback guidance design findings').to.deep.equal([]));
        });
    }
});
