/// <reference types="cypress" />

import { readabilityFindings, textContrastOn } from '../support/clippedControls';

describe('Prediction index clean-guest day-query states', () => {
    // Only the cells that catch a defect the others miss (docs/design-integrity-escape-analysis.md §25-2).
    const cells = [
        { width: 320, font: 16, theme: 'light' }, { width: 320, font: 32, theme: 'dark' },
        { width: 390, font: 16, theme: 'dark' }, { width: 1280, font: 32, theme: 'light' },
    ] as const;
    for (const { width, font, theme } of cells) {
        it(`${width}px / ${font}px / ${theme}`, () => {
            const id = `${width}-${font}-${theme}`, origin = new URL(String(Cypress.config('baseUrl'))).origin;
            expect(new URL(origin).hostname).to.equal('127.0.0.1');
            const date = '2099-06-01', error = '[data-testid="prediction-empty-state"]';
            let phase: 'manual' | 'failure' | 'empty' = 'manual', release!: () => void, foreignBlocked = 0, bootstrapRequests = 0;
            const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
            const mutations: Array<{ method: string; path: string }> = [], responses: Array<Record<string, unknown>> = [], observations: Array<Record<string, unknown>> = [], findings: string[] = [];
            const persist = () => cy.writeFile(`${Cypress.config('screenshotsFolder')}/prediction-index-${id}.json`, { width, font, theme, phase, foreignBlocked, bootstrapRequests, mutations, responses, observations, findings });
            cy.intercept({ url: '**', middleware: true }, (req) => {
                const url = new URL(req.url), mutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
                if (mutation) mutations.push({ method: req.method, path: url.pathname });
                if (url.origin !== origin) { foreignBlocked++; return req.reply({ forceNetworkError: true, log: false }); }
                if (mutation) return req.reply({ statusCode: 503, body: 'SYNTHETIC_BLOCKED_MUTATION' });
                const isViteModule = url.pathname === '/@vite/client'
                    || url.pathname === '/@react-refresh'
                    || /^\/@(?:id|fs)\//.test(url.pathname)
                    || url.pathname.startsWith('/src/')
                    || url.pathname.startsWith('/node_modules/.vite/')
                    || url.pathname.startsWith('/node_modules/vite/dist/client/')
                    || url.pathname === '/seo-routes.json';
                if (isViteModule) return req.continue();
                if (url.pathname !== '/prediction' && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/auth/')
                    && !/\.(?:js|css|svg|png|webp|jpe?g|ico|woff2?|ttf)$/.test(url.pathname)) return req.reply({ statusCode: 503, body: 'SYNTHETIC_BLOCKED_ROUTE' });
            });
            cy.intercept('**/api/**', { statusCode: 503, body: { code: 'SYNTHETIC_UNMOCKED_API' } });
            cy.intercept('**/auth/**', { statusCode: 401, body: {} });
            cy.intercept('GET', '**/api/auth/mypage*', { statusCode: 401, body: {} });
            cy.intercept('GET', '**/api/predictions/bootstrap*', (req) => { bootstrapRequests++; req.reply({ statusCode: 503, body: {} }); });
            cy.intercept('GET', '**/api/matches/day*', (req) => {
                const current = phase, requestedDate = new URL(req.url).searchParams.get('date'); req.alias = `day-${current}`;
                const reply = () => {
                    const status = current === 'manual' ? 409 : current === 'failure' ? 503 : 200;
                    responses.push({ phase: current, status, date: requestedDate });
                    req.reply({ statusCode: status, body: current === 'manual'
                        ? { code: 'MANUAL_BASEBALL_DATA_REQUIRED', message: '운영자 제공 데이터가 필요합니다.' }
                        : current === 'failure' ? { code: 'SYNTHETIC_UNAVAILABLE', message: '합성 조회 실패입니다.' }
                            : { date, games: [], prevDate: null, nextDate: null, hasPrev: false, hasNext: false } });
                }; return current === 'manual' ? gate.then(reply) : reply();
            });
            cy.intercept('GET', '**/api/matches/bounds*', { statusCode: 200, body: { hasData: false, earliestGameDate: null, latestGameDate: null } });
            cy.viewport(width, width === 1280 ? 900 : 844);
            cy.visit(`/prediction?date=${date}`, { onBeforeLoad(win) {
                win.localStorage.clear(); win.sessionStorage.clear(); win.document.cookie = 'Authorization=; max-age=0; path=/';
                win.localStorage.setItem('kbo-theme', theme); win.localStorage.setItem('bega_has_visited', 'true'); win.localStorage.setItem('bega_dont_show_guide', 'true');
                win.document.documentElement.style.fontSize = `${font}px`; win.document.documentElement.style.scrollBehavior = 'auto';
            } });
            const align = (el: HTMLElement) => {
                el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                const bottom = el.ownerDocument.querySelector('[data-testid="navbar-capsule"]')?.getBoundingClientRect().bottom ?? 80;
                el.ownerDocument.defaultView!.scrollBy({ top: el.getBoundingClientRect().top - bottom - 16, behavior: 'instant' });
            };
            const capture = (state: string, getTarget: () => Cypress.Chainable<JQuery<HTMLElement>>) => {
                cy.document().then((doc) => doc.fonts.ready);
                getTarget().should('be.visible').then(($el) => {
                    align($el[0]); const doc = $el[0].ownerDocument, win = doc.defaultView!;
                    expect(win.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
                    expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
                    expect(win.matchMedia('(min-width: 1024px)').matches).to.equal(width >= 1024);
                    expect(doc.cookie.includes('Authorization=')).to.equal(false);
                    observations.push({ state, path: win.location.pathname, search: win.location.search, text: $el[0].innerText,
                        documentWidth: doc.documentElement.scrollWidth, bodyWidth: doc.body.scrollWidth });
                    readabilityFindings(doc.querySelector<HTMLElement>('main')!, undefined, '[data-testid="prediction-schedule-date-rail"]').forEach((item) => findings.push(`${state}: ${item}`));
                    if (Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth) > doc.documentElement.clientWidth + 1) findings.push(`${state}: document overflow`);
                }); cy.screenshot(`prediction-index-${id}-${state}`, { capture: 'viewport' }); cy.then(persist);
            };
            const measureError = (state: string) => { cy.get(error).then(($card) => $card.find('h3, p').each((_, el) => {
                const ratio = textContrastOn(el, $card[0]); observations.push({ state, text: el.textContent, contrast: ratio });
                if (ratio < 4.5) findings.push(`${state}: "${el.textContent}" contrast ${ratio.toFixed(1)}`);
            })); cy.get(`${error} button`).each(($el) => {
                const el = $el[0], r = el.getBoundingClientRect(); observations.push({ state, control: el.textContent?.trim(), width: r.width, height: r.height });
                if (r.width < 43.99 || r.height < 43.99) findings.push(`${state}: control below44px`);
            }); };
            const word = (state: string, getHeading: () => Cypress.Chainable<JQuery<HTMLElement>>, text: string) => getHeading().then(($el) => {
                const el = $el[0], node = el.firstChild!, start = node.textContent!.indexOf(text); expect(start).to.be.at.least(0);
                const range = el.ownerDocument.createRange(); range.setStart(node, start); range.setEnd(node, start + text.length);
                const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
                observations.push({ state, word: text, lines: rects.length }); if (rects.length !== 1) findings.push(`${state}: ${text} split across ${rects.length} lines`);
            });
            const retry = () => { cy.get('[data-testid="prediction-empty-retry"]').then(($el) => align($el[0])); cy.get('[data-testid="prediction-empty-retry"]').click({ scrollBehavior: false }); };
            cy.contains('main h3', '경기를 불러오는 중...', { timeout: 20000 }).should('exist'); capture('held-loading', () => cy.contains('main h3', '경기를 불러오는 중...'));
            cy.then(() => release()); cy.wait('@day-manual').its('response.statusCode').should('equal', 409);
            cy.get(error).should('contain.text', '야구 데이터 준비가 필요합니다').and('contain.text', '운영자가 데이터를 제공하면 다시 확인할 수 있습니다.');
            capture('manual-data-required', () => cy.get(error)); measureError('manual'); word('manual-title', () => cy.get(`${error} h3`), '필요합니다');
            cy.then(() => { phase = 'failure'; }); retry(); cy.wait('@day-failure').its('response.statusCode').should('equal', 503);
            cy.get(error).should('contain.text', '예측 경기 데이터를 불러오지 못했습니다.').and('not.contain.text', '야구 데이터 준비가 필요합니다');
            capture('query-error', () => cy.get(error)); measureError('failure'); word('generic-title', () => cy.get(`${error} h3`), '못했습니다.');
            cy.then(() => { phase = 'empty'; }); retry(); cy.wait('@day-empty'); cy.get(error).should('not.exist');
            cy.contains('main h3', '선택한 날짜에 경기가 없습니다', { timeout: 20000 }).should('be.visible');
            capture('healthy-empty-retry', () => cy.contains('main h3', '선택한 날짜에 경기가 없습니다'));
            word('empty-title', () => cy.contains('main h3', '선택한 날짜에 경기가 없습니다'), '없습니다');
            cy.location('pathname').should('equal', '/prediction'); cy.location('search').should('contain', `date=${date}`);
            cy.then(() => {
                expect(bootstrapRequests).to.equal(0); expect(responses.every((response) => response.date === date)).to.equal(true);
                expect(mutations.filter(({ path }) => !path.endsWith('/auth/reissue'))).to.deep.equal([]); observations.push({ finished: true });
            }); cy.then(persist); cy.then(() => expect(findings, 'Prediction index guest design findings').to.deep.equal([]));
        });
    }
});
