/// <reference types="cypress" />
import { seedCypressAuthState } from '../support/auth';

describe('Cheer edit image loading safety', () => {
    // Cells kept by injected-defect measurement (docs/design-integrity-escape-analysis.md §19-2).
    for (const [width, font, theme] of [[320, 32, 'dark'], [390, 16, 'light'], [1280, 32, 'light']] as const) {
        it(`${width}px ${font}px ${theme}: pending, failure, retry and image fallback`, () => {
            const origin = new URL(String(Cypress.config('baseUrl')));
            expect(origin.hostname).to.equal('127.0.0.1');
            const profile = { id: 95001, email: 'edit@example.invalid', name: '합성 작성자', handle: 'synthetic-editor',
                role: 'ROLE_USER', favoriteTeam: 'DB', hasPassword: true, profileImageUrl: null };
            let release!: () => void, imageCalls = 0, writes = 0, disabledDuringLoading = false;
            const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
            cy.intercept({ url: '**', middleware: true }, (req) => {
                const url = new URL(req.url);
                if (url.origin !== origin.origin) return req.reply({ forceNetworkError: true });
                if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
                    writes++;
                    if (req.method === 'PUT' && url.pathname === '/api/cheer/posts/95001') req.alias = 'blockedSave';
                    return req.reply({ statusCode: 503, body: { message: 'SYNTHETIC_BLOCKED_SAVE' } });
                }
                if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')
                    || url.pathname === '/missing-synthetic.svg') return;
                return req.continue();
            });
            cy.intercept('**/api/**', { statusCode: 503 });
            cy.intercept('**/api/auth/**', { statusCode: 503 });
            cy.intercept('GET', '**/auth/mypage*', { statusCode: 200, body: { success: true, data: profile } });
            cy.intercept('GET', '**/api/cheer/posts/95001', { statusCode: 200, body: { id: 95001, teamId: 'DB', team: 'DB',
                content: '합성 응원글', author: profile.name, authorId: profile.id, authorHandle: profile.handle,
                createdAt: '2099-01-01T00:00:00.000Z', postType: 'NORMAL', isOwner: true, imageUrls: [] } });
            cy.intercept('GET', '**/api/cheer/posts/95001/images', (req) => {
                imageCalls++;
                if (imageCalls === 1) return gate.then(() => req.reply({ statusCode: 503 }));
                req.reply({ statusCode: 200, body: [{ id: 95101, storagePath: 'synthetic/image', mimeType: 'image/svg+xml',
                    bytes: 100, isThumbnail: true, url: `${origin.origin}/missing-synthetic.svg` }] });
            }).as('images');
            cy.intercept('GET', '**/missing-synthetic.svg', { statusCode: 404 });
            cy.viewport(width, width === 1280 ? 900 : 844);
            cy.visit('/cheer/edit/95001', { onBeforeLoad(win) {
                win.localStorage.clear(); win.sessionStorage.clear(); seedCypressAuthState(win, profile, undefined, { theme });
                win.document.documentElement.style.fontSize = `${font}px`;
            } });
            const root = '[data-testid="cheer-edit-route"]';
            const alignBelowHeader = (selector: string) => cy.get(selector).then(($el) => {
                const el = $el[0], doc = el.ownerDocument, win = doc.defaultView!;
                el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                const headerBottom = doc.querySelector('[data-testid="navbar-capsule"]')?.getBoundingClientRect().bottom ?? 80;
                win.scrollBy({ top: el.getBoundingClientRect().top - headerBottom - 16, behavior: 'instant' });
            });
            cy.get(`${root} textarea`).should('have.value', '합성 응원글').type(' 수정');
            cy.contains(`${root} button`, '수정 완료').then(($button) => { disabledDuringLoading = $button.is(':disabled'); });
            cy.then(() => release()); cy.wait('@images');
            cy.then(() => expect(disabledDuringLoading, 'save disabled while images are pending').to.equal(true));
            cy.contains(root, '이미지 목록을 불러오지 못했습니다').should('be.visible');
            cy.contains(`${root} button`, '수정 완료').should('be.disabled');
            cy.contains(`${root} button`, '다시 시도').click(); cy.wait('@images');
            cy.get(`${root} textarea`).should('have.value', '합성 응원글 수정');
            cy.contains(`${root} button`, '수정 완료').should('be.enabled');
            const fallback = '[role="img"][aria-label="이미지 1번을 불러올 수 없습니다"]';
            alignBelowHeader(fallback);
            cy.get(fallback).should('be.visible');
            cy.get('[aria-label="이미지 1 삭제"]').then(($el) => {
                const rect = $el[0].getBoundingClientRect(); expect(rect.width).to.be.at.least(44); expect(rect.height).to.be.at.least(44);
            });
            cy.screenshot(`cheer-image-safety-${width}-${font}-${theme}`, { capture: 'viewport' });
            cy.contains(`${root} button`, '수정 완료').click();
            cy.wait('@blockedSave').then(({ request }) => {
                expect(request.body.content).to.equal('합성 응원글 수정');
                expect(request.body.images).to.deep.equal(['synthetic/image']);
            });
            cy.then(() => expect(writes).to.equal(1));
        });
    }
});
