/// <reference types="cypress" />

describe('Account recovery read states and selected native focus', () => {
    // Four of the original 12 cells: 390px and the second theme caught nothing these miss (docs §13-3).
    for (const width of [320, 1280]) for (const font of [16, 32]) for (const theme of ([(width === 320) === (font === 16) ? 'light' : 'dark']) as Array<'light' | 'dark'>) {
        it(`${width} / ${font} / ${theme}`, () => {
            const origin = new URL(String(Cypress.config('baseUrl'))).origin;
            expect(new URL(origin).hostname).to.equal('127.0.0.1');
            const endpoint = `${origin}/api/auth/account/deletion/recovery/info`;
            const token = 'synthetic-read-only-recovery';
            const reads: number[] = [], blocked: string[] = [], unexpected: string[] = [], findings: string[] = [];
            const observations: Array<Record<string, unknown>> = [];
            const tabs: boolean[] = [];
            let foreign = 0, status = 200, release!: () => void;
            const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
            const messages: Record<number, string> = {
                503: '합성 복구 정보를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.',
                404: '합성 복구 링크가 만료되었습니다.',
                429: '합성 요청이 많습니다. 잠시 후 다시 확인해 주세요.',
            };
            cy.intercept({ url: '**', middleware: true }, (req) => {
                const url = new URL(req.url);
                if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)
                    && !(req.method === 'POST' && req.url === endpoint)) {
                    blocked.push(`${req.method} ${url.href}`);
                    return req.reply({ statusCode: 503, body: {} });
                }
                if (url.origin !== origin) { foreign++; return req.reply({ forceNetworkError: true }); }
            });
            cy.intercept('**/api/**', (req) => { unexpected.push(`${req.method} ${req.url}`); req.reply({ statusCode: 503, body: {} }); });
            cy.intercept('**/auth/**', (req) => { unexpected.push(`${req.method} ${req.url}`); req.reply({ statusCode: 503, body: {} }); });
            cy.intercept('POST', endpoint, (req) => {
                expect(new URL(req.url).search).to.equal('');
                expect(req.body).to.deep.equal({ token });
                const current = status; reads.push(current); req.alias = 'recovery-info';
                const reply = () => req.reply({ statusCode: current, body: current === 200
                    ? { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } }
                    : { success: false, code: `SYNTHETIC_${current}`, message: messages[current] } });
                return current === 200 ? gate.then(reply) : reply();
            });
            cy.viewport(width, width === 1280 ? 900 : 844);
            const visit = (withToken: boolean) => cy.visit(`/account/deletion/recovery${withToken ? `?token=${token}` : ''}`, { onBeforeLoad(win) {
                win.localStorage.clear(); win.sessionStorage.clear();
                win.document.cookie = 'Authorization=; max-age=0; path=/';
                win.localStorage.setItem('kbo-theme', theme);
                win.localStorage.setItem('bega_has_visited', 'true');
                win.document.documentElement.style.fontSize = `${font}px`;
                win.document.documentElement.style.scrollBehavior = 'auto';
            } });
            const sample = (state: string) => {
                cy.document().then((doc) => doc.fonts.ready);
                cy.get('[data-testid="auth-form-panel"]').then(($panel) => $panel[0].scrollIntoView({ block: 'start', behavior: 'instant' }));
                cy.document().then((doc) => {
                    const win = doc.defaultView!, panel = doc.querySelector('[data-testid="auth-form-panel"]')!;
                    expect(win.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
                    expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
                    const rect = panel.getBoundingClientRect();
                    const controls = Array.from(panel.querySelectorAll('button')).map((node) => {
                        const r = node.getBoundingClientRect();
                        return { id: node.getAttribute('data-testid'), width: r.width, height: r.height, disabled: node.disabled };
                    });
                    const overflow = Array.from(panel.querySelectorAll('p,button,h1')).filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent);
                    observations.push({ state, panel: { left: rect.left, right: rect.right }, controls, overflow });
                    const fragments: Array<{ kind: string; word: string; lines: number }> = [], unmeasurable: string[] = [];
                    const copyNodes: Array<{ kind: string; words: number }> = [];
                    let measuredWords = 0;
                    for (const copy of panel.querySelectorAll('[data-testid="account-recovery-status-panel"] p, .auth-description')) {
                        const kind = copy.classList.contains('auth-description') ? 'description' : 'status';
                        let words = 0;
                        const walker = doc.createTreeWalker(copy, win.NodeFilter.SHOW_TEXT);
                        let text: Node | null;
                        while ((text = walker.nextNode())) for (const match of (text.textContent ?? '').matchAll(/[^\s]+/g)) {
                            const range = doc.createRange(); range.setStart(text, match.index!); range.setEnd(text, match.index! + match[0].length);
                            const lines = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)));
                            if (!lines.size) unmeasurable.push(match[0]); else { measuredWords++; words++; }
                            if (lines.size > 1) fragments.push({ kind, word: match[0], lines: lines.size });
                        }
                        copyNodes.push({ kind, words });
                    }
                    observations.push({ state: `${state}-copy`, measuredWords, unmeasurable, fragments, copyNodes });
                    const expectedKinds = state === 'ready' ? ['description'] : ['description', 'status'];
                    if (JSON.stringify(copyNodes.map((node) => node.kind)) !== JSON.stringify(expectedKinds) || copyNodes.some((node) => node.words === 0)) findings.push(`${state}: missing copy node coverage`);
                    if (!measuredWords || unmeasurable.length) findings.push(`${state}: incomplete copy measurement`);
                    if (fragments.length) findings.push(`${state}: copy word fragments`);
                    if (rect.left < -1 || rect.right > width + 1 || Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth) > width + 1 || overflow.length) findings.push(`${state}: horizontal overflow`);
                    if (controls.some((control) => control.width < 44 || control.height < 44)) findings.push(`${state}: target below44`);
                });
                cy.screenshot(`recovery-${width}-${font}-${theme}-${state}`, { capture: 'viewport', disableTimersAndAnimations: false });
                const content = `[data-testid="account-recovery-${state === 'ready' ? 'schedule' : 'status'}-panel"]`;
                cy.get(content).then(($panel) => $panel[0].scrollIntoView({ block: 'center', behavior: 'instant' }));
                cy.screenshot(`recovery-${width}-${font}-${theme}-${state}-content`, { capture: 'viewport', disableTimersAndAnimations: false });
            };
            const focusSample = (state: string, expected: string) => {
                cy.window().then((win) => new Cypress.Promise<void>((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()))));
                cy.document().then((doc) => {
                    const el = doc.activeElement as HTMLElement, rect = el.getBoundingClientRect();
                    const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                    const clear = hit !== null && (hit === el || el.contains(hit));
                    observations.push({ state, focus: el.getAttribute('data-testid'), clear, focusVisible: el.matches(':focus-visible'), rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } });
                    expect(el.getAttribute('data-testid')).to.equal(expected);
                    if (!clear) findings.push(`${state}: focused center obscured`);
                    if (!el.matches(':focus-visible')) findings.push(`${state}: focus not visible`);
                });
            };
            visit(false);
            cy.get('[data-testid="account-recovery-status-panel"]').should('have.attr', 'role', 'alert').and('contain.text', '유효하지 않거나 만료된 복구 링크');
            cy.get('[data-testid="account-recovery-submit"]').should('not.exist'); sample('missing');
            cy.then(() => expect(reads).to.deep.equal([]));
            visit(true);
            cy.get('[data-testid="account-recovery-status-panel"]').should('have.attr', 'role', 'status').and('contain.text', '확인하고 있습니다');
            sample('held'); cy.then(() => release()); cy.wait('@recovery-info');
            cy.get('[data-testid="account-recovery-schedule-panel"]').should('contain.text', '2099');
            cy.get('[data-testid="account-recovery-submit"]').should('be.enabled'); sample('ready');
            cy.get('[data-testid="account-recovery-back-link"]').focus();
            cy.document().then((doc) => doc.addEventListener('keydown', (event) => {
                if (event.key === 'Tab') tabs.push(event.isTrusted);
            }));
            // Only the second arrival is a native Tab; no recovery or navigation button is activated.
            cy.press(Cypress.Keyboard.Keys.TAB); focusSample('ready-native-tab', 'account-recovery-submit');
            cy.then(() => expect(tabs).to.deep.equal([true]));
            for (const code of [503, 404, 429]) {
                cy.then(() => { status = code; }); visit(true); cy.wait('@recovery-info');
                cy.get('[data-testid="account-recovery-status-panel"]').should('have.attr', 'role', 'alert').and('contain.text', messages[code]);
                cy.get('[data-testid="account-recovery-submit"]').should('not.exist');
                sample(`error-${code}`);
            }
            cy.then(() => { expect(reads).to.deep.equal([200, 503, 404, 429]); expect(blocked).to.deep.equal([]); expect(unexpected).to.deep.equal([]); });
            cy.then(() => cy.writeFile(`${Cypress.config('screenshotsFolder')}/recovery-${width}-${font}-${theme}.json`, { width, font, theme, reads, blocked, unexpected, foreign, tabs, observations, findings, finished: true }));
            cy.then(() => expect(findings).to.deep.equal([]));
        });
    }
});
