/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';

export {};

const viewports = [320, 390, 1280] as const;
const themes = ['light', 'dark'] as const;
const states = ['populated', 'empty', 'loading', 'error'] as const;
const title = '합성 알림 제목';
const message = '디자인 검증용 합성 알림입니다. 좁은 화면에서도 본문을 읽을 수 있어야 합니다.';
const notifications = [
    { id: 930001, type: 'POST_LIKE', title, message, relatedId: null, isRead: false, createdAt: '2026-10-21T00:00:00Z' },
    { id: 930002, type: 'APPLICATION_APPROVED', title: '합성 메이트 알림', message, relatedId: null, isRead: true, createdAt: '2026-10-21T00:00:00Z' },
];

const expectReachable = (selector: string) => {
    cy.get(selector).then(($target) => {
        $target[0].scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }).should(($target) => {
        const target = $target[0];
        const doc = target.ownerDocument;
        const rect = target.getBoundingClientRect();
        const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        expect(rect.width, 'control touch width').to.be.at.least(44);
        expect(rect.height, 'control touch height').to.be.at.least(44);
        expect(rect.left, 'control left').to.be.at.least(0);
        expect(rect.right, 'control right').to.be.at.most(doc.documentElement.clientWidth);
        expect(hit === target || Boolean(hit && target.contains(hit)), 'control pointer hit').to.equal(true);
    });
};

const expectPopoverAboveDock = (doc: Document) => {
    const popover = doc.querySelector('[role="dialog"][aria-label="알림 목록"]');
    const dock = doc.querySelector('[data-testid="auth-mobile-bottom-nav"]');
    if (!popover || !dock) return;

    const dockRect = dock.getBoundingClientRect();
    if (dockRect.height === 0) return;

    expect(popover.getBoundingClientRect().bottom, 'popover clears the fixed mobile dock').to.be.at.most(dockRect.top);
};

describe('Notification popover synthetic responsive states', () => {
    beforeEach(() => {
        const origin = new URL(String(Cypress.config('baseUrl'))).origin;
        cy.intercept({ url: '**', middleware: true }, (request) => {
            if (new URL(request.url).origin !== origin) request.reply({ statusCode: 204, log: false });
        });
        cy.intercept('**/api/**', { statusCode: 503, body: { code: 'SYNTHETIC_UNMOCKED_API' } });
        cy.login('user');
        cy.mockAPI();
    });

    for (const width of viewports) {
        for (const fontSize of [16, 32] as const) {
            for (const theme of themes) {
                for (const state of states) {
                    it(`${state} at ${width}px / ${fontSize}px in ${theme}`, () => {
                        let releaseResponse!: () => void;
                        const gate = new Cypress.Promise<void>((resolve) => { releaseResponse = resolve; });
                        let recover = false;
                        cy.intercept('GET', '**/api/notifications/my', (request) => {
                            if (state === 'loading') {
                                return gate.then(() => request.reply({ statusCode: 200, body: [] }));
                            }
                            request.reply(state === 'error' && !recover
                                ? { statusCode: 503, body: { code: 'SYNTHETIC_UNAVAILABLE' } }
                                : { statusCode: 200, body: state === 'populated' ? notifications : [] });
                        }).as('notifications');
                        cy.viewport(width, width === 1280 ? 900 : 844);
                        cy.visit('/mypage', {
                            onBeforeLoad(win) {
                                win.localStorage.setItem('kbo-theme', theme);
                                win.document.documentElement.classList.toggle('dark', theme === 'dark');
                                win.document.documentElement.style.fontSize = `${fontSize}px`;
                                win.document.documentElement.style.scrollBehavior = 'auto';
                            },
                        });
                        cy.get('[data-testid="navbar-notification-trigger"]').click();
                        cy.get('[data-testid="notification-panel"]').should('exist');
                        cy.get('[role="dialog"][aria-label="알림 목록"]').should('exist');
                        if (state === 'loading') {
                            cy.get('[data-testid="notification-loading"]').should('exist');
                            cy.get('[data-testid="notification-empty"]').should('not.exist');
                        } else {
                            cy.wait('@notifications');
                            const stateTestId = state === 'populated' ? 'notification-item-930001' : `notification-${state}`;
                            // Collect geometry even when the rendered state is outside the visible scrollport.
                            cy.get(`[data-testid="${stateTestId}"]`).should('exist');
                        }
                        cy.document().then((doc) => doc.fonts.ready);

                        const id = `${state}-${width}-${fontSize}-${theme}`;
                        cy.get('[data-testid="navbar-notification-popover"]').then(($panel) => {
                            const panel = $panel[0];
                            const doc = panel.ownerDocument;
                            const win = doc.defaultView!;
                            const bounds = (element: Element) => {
                                const rect = element.getBoundingClientRect();
                                return { left: rect.left, right: rect.right, width: rect.width,
                                    top: rect.top, bottom: rect.bottom,
                                    clientWidth: element.clientWidth, scrollWidth: element.scrollWidth };
                            };
                            cy.writeFile(`${Cypress.config('screenshotsFolder')}/notification-${id}.json`, {
                                viewport: { width: win.innerWidth, height: win.innerHeight },
                                rootFontSize: win.getComputedStyle(doc.documentElement).fontSize,
                                documentWidth: doc.documentElement.scrollWidth,
                                panel: bounds(panel),
                                tabs: Array.from(panel.querySelectorAll('[role="tab"]')).map(bounds),
                                title: Array.from(panel.querySelectorAll('span')).filter((el) => el.textContent === title).map(bounds),
                                message: Array.from(panel.querySelectorAll('span')).filter((el) => el.textContent === message).map(bounds),
                            });
                        });
                        cy.screenshot(`notification-${id}`, { capture: 'viewport' });
                        cy.document().then((doc) => {
                            expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
                            expect(doc.defaultView!.getComputedStyle(doc.documentElement).fontSize).to.equal(`${fontSize}px`);
                            expect(doc.defaultView!.matchMedia('(min-width: 1024px)').matches).to.equal(width >= 1024);
                            expect(doc.documentElement.scrollWidth, 'document width').to.be.at.most(width);
                            expect(doc.body.scrollWidth, 'body width').to.be.at.most(width);
                        });
                        cy.get('[data-testid="navbar-notification-popover"]').then(($panel) => {
                            const panel = $panel[0];
                            const doc = panel.ownerDocument;
                            const dialog = doc.querySelector('[role="dialog"][aria-label="알림 목록"]')!;
                            const rect = dialog.getBoundingClientRect();
                            const viewportWidth = doc.documentElement.clientWidth;
                            expect(rect.left, 'popover left gutter').to.be.at.least(16);
                            expect(rect.right, 'popover right gutter').to.be.at.most(viewportWidth - 16);
                            expect(rect.top, 'popover top').to.be.at.least(0);
                            expect(rect.bottom, 'popover bottom').to.be.at.most(panel.ownerDocument.defaultView!.innerHeight);
                            expect(readabilityFindings(panel), 'popover copy is readable').to.deep.equal([]);
                            expect(panel.scrollWidth, 'popover internal width').to.be.at.most(panel.clientWidth + 1);
                            expectPopoverAboveDock(panel.ownerDocument);
                            const scrollArea = panel.lastElementChild!;
                            expect(scrollArea.clientHeight, 'usable scroll region').to.be.greaterThan(0);
                            if (scrollArea.scrollHeight > scrollArea.clientHeight) {
                                expect(panel.ownerDocument.defaultView!.getComputedStyle(scrollArea).overflowY).to.equal('auto');
                                scrollArea.scrollTop = scrollArea.scrollHeight;
                                expect(scrollArea.scrollTop, 'internal content can scroll').to.be.greaterThan(0);
                                scrollArea.scrollTop = 0;
                            }
                        });
                        cy.get('[data-testid="notification-tabs"] [role="tab"]').each(($tab) => {
                            expect($tab[0].scrollWidth, 'tab copy fits').to.be.at.most($tab[0].clientWidth + 1);
                        });
                        if (state === 'populated') {
                            cy.get('[data-testid="notification-item-930001"]').scrollIntoView().should('be.visible');
                            cy.screenshot(`notification-content-${id}`, { capture: 'viewport' });
                            cy.contains('[data-testid="notification-item-930001"] span', title).should(($title) => {
                                expect($title[0].getBoundingClientRect().width, 'title layout width').to.be.greaterThan(0);
                                expect($title[0].scrollWidth, 'title fits').to.be.at.most($title[0].clientWidth + 1);
                            });
                            cy.get('[data-testid="notification-item-930001"] .line-clamp-3').should(($message) => {
                                const element = $message[0];
                                const rect = element.getBoundingClientRect();
                                const win = element.ownerDocument.defaultView!;
                                const style = win.getComputedStyle(element);
                                expect(element.textContent).to.equal(message);
                                expect(rect.width, 'message layout width').to.be.greaterThan(0);
                                expect(rect.height, 'message has at least one line').to.be.at.least(parseFloat(style.lineHeight));
                                expect(element.scrollWidth, 'message fits horizontally').to.be.at.most(element.clientWidth + 1);
                                // The product intentionally previews at most three lines; require a readable preview, not the full message.
                                expect(rect.height, 'message preview stays within three lines').to.be.at.most(parseFloat(style.lineHeight) * 3 + 1);
                            });
                            expectReachable('[data-testid="notification-tab-mate"]');
                            cy.get('[data-testid="notification-tab-mate"]').click().should('have.attr', 'aria-selected', 'true');
                            cy.get('[data-testid="notification-item-930002"]').should('exist');
                            cy.get('[data-testid="notification-item-930001"]').should('not.exist');
                            cy.get('[data-testid="notification-tab-cheer"]').click().should('have.attr', 'aria-selected', 'true');
                            cy.get('[data-testid="notification-item-930001"]').should('exist');
                            cy.get('[data-testid="notification-item-930002"]').should('not.exist');
                        }
                        if (state === 'error') {
                            expectReachable('[data-testid="notification-retry"]');
                            cy.then(() => { recover = true; });
                            cy.get('[data-testid="notification-retry"]').click();
                            cy.wait('@notifications');
                            cy.get('[data-testid="notification-empty"]').should('be.visible');
                        }
                        if (state === 'loading') {
                            cy.then(() => releaseResponse());
                            cy.wait('@notifications');
                            cy.get('[data-testid="notification-empty"]').scrollIntoView().should('be.visible');
                        }
                    });
                }
            }
        }
    }

    for (const width of [320, 390] as const) {
        for (const fontSize of [16, 32] as const) {
            for (const theme of themes) {
                it(`populated on a 480px viewport at ${width}px / ${fontSize}px in ${theme}`, () => {
                    cy.intercept('GET', '**/api/notifications/my', { statusCode: 200, body: notifications }).as('notifications');
                    cy.viewport(width, 480);
                    cy.visit('/mypage', {
                        onBeforeLoad(win) {
                            win.localStorage.setItem('kbo-theme', theme);
                            win.document.documentElement.classList.toggle('dark', theme === 'dark');
                            win.document.documentElement.style.fontSize = `${fontSize}px`;
                            win.document.documentElement.style.scrollBehavior = 'auto';
                        },
                    });
                    cy.get('[data-testid="navbar-notification-trigger"]').click();
                    cy.wait('@notifications');
                    cy.get('[role="dialog"][aria-label="알림 목록"]').should('exist');
                    cy.get('[data-testid="navbar-notification-trigger"]').focus();
                    cy.press(Cypress.Keyboard.Keys.TAB);
                    cy.focused().then(($focused) => {
                        const dialog = $focused[0].ownerDocument.querySelector('[role="dialog"][aria-label="알림 목록"]');
                        expect(dialog?.contains($focused[0]), 'Tab from trigger enters notification dialog').to.equal(true);
                    });
                    cy.get('[data-testid="notification-item-930001"]').then(($item) => {
                        $item[0].scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                    });
                    cy.get('[data-testid="notification-item-930001"]').should(($item) => {
                        const target = $item[0];
                        const doc = target.ownerDocument;
                        const rect = target.getBoundingClientRect();
                        const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
                        expect(rect.bottom, 'notification row intersects the viewport').to.be.greaterThan(0);
                        expect(rect.top, 'notification row intersects the viewport').to.be.lessThan(doc.defaultView!.innerHeight);
                        expect(hit === target || Boolean(hit && target.contains(hit)), 'notification row center is reachable').to.equal(true);
                    });
                    cy.get('[data-testid="navbar-notification-popover"]').should(($panel) => {
                        const doc = $panel[0].ownerDocument;
                        const dialog = doc.querySelector('[role="dialog"][aria-label="알림 목록"]')!;
                        const rect = dialog.getBoundingClientRect();
                        expect(rect.left, 'short viewport left gutter').to.be.at.least(16);
                        expect(rect.right, 'short viewport right gutter').to.be.at.most(doc.documentElement.clientWidth - 16);
                        expect(rect.top, 'short viewport panel top').to.be.at.least(0);
                        expect(rect.bottom, 'short viewport panel bottom').to.be.at.most(doc.defaultView!.innerHeight);
                        expectPopoverAboveDock(doc);
                    });
                    expectReachable('[data-testid="notification-delete-930001"]');
                    const id = `short-${width}-${fontSize}-${theme}`;
                    cy.get('[data-testid="navbar-notification-popover"]').then(($panel) => {
                        const panel = $panel[0];
                        const doc = panel.ownerDocument;
                        const bounds = (element: Element) => {
                            const rect = element.getBoundingClientRect();
                            return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
                                width: rect.width, height: rect.height };
                        };
                        cy.writeFile(`${Cypress.config('screenshotsFolder')}/notification-${id}.json`, {
                            viewport: { width: doc.defaultView!.innerWidth, height: doc.defaultView!.innerHeight },
                            rootFontSize: doc.defaultView!.getComputedStyle(doc.documentElement).fontSize,
                            panel: bounds(panel),
                            item: bounds(doc.querySelector('[data-testid="notification-item-930001"]')!),
                            deleteButton: bounds(doc.querySelector('[data-testid="notification-delete-930001"]')!),
                            documentWidth: doc.documentElement.scrollWidth,
                        });
                    });
                    cy.screenshot(`notification-${id}`, { capture: 'viewport' });
                    cy.intercept('DELETE', '**/api/notifications/930001', { statusCode: 200, body: {} }).as('deleteNotification');
                    cy.get('[data-testid="notification-delete-930001"]').click();
                    cy.wait('@deleteNotification');
                    cy.get('[data-testid="notification-item-930001"]').should('not.exist');
                    cy.get('[data-testid="notification-item-930002"]').should('exist');
                });
            }
        }
    }

    it('repositions the open popover after a viewport resize', () => {
        cy.intercept('GET', '**/api/notifications/my', { statusCode: 200, body: notifications }).as('resizeNotifications');
        cy.viewport(1280, 900);
        cy.visit('/mypage', {
            onBeforeLoad(win) {
                win.localStorage.setItem('kbo-theme', 'light');
                win.document.documentElement.style.fontSize = '16px';
                win.document.documentElement.style.scrollBehavior = 'auto';
            },
        });
        cy.get('[data-testid="navbar-notification-trigger"]').click();
        cy.wait('@resizeNotifications');

        cy.viewport(1200, 900);
        cy.get('[data-testid="navbar-capsule"]').then(($capsule) => {
            const transitions = $capsule[0].getAnimations();
            return Promise.all(transitions.map((transition) => transition.finished.catch(() => undefined)));
        });
        cy.get('[role="dialog"][aria-label="알림 목록"]:visible').should(($panel) => {
            const panel = $panel[0];
            const rect = panel.getBoundingClientRect();
            const doc = panel.ownerDocument;
            const trigger = panel.parentElement?.querySelector<HTMLButtonElement>('[data-testid="navbar-notification-trigger"]');
            expect(trigger, 'popover retains its corresponding trigger').not.to.equal(null);
            const triggerRect = trigger!.getBoundingClientRect();
            expect(rect.left, 'resized popover left gutter').to.be.at.least(16);
            expect(rect.right, 'resized popover right gutter').to.be.at.most(doc.documentElement.clientWidth - 16);
            expect(Math.abs(rect.right - triggerRect.right), 'desktop popover remains aligned to trigger').to.be.at.most(1);
        });
        cy.get('[role="dialog"][aria-label="알림 목록"]:visible').then(($panel) => {
            const panel = $panel[0];
            const trigger = panel.parentElement!.querySelector<HTMLButtonElement>('[data-testid="navbar-notification-trigger"]')!;
            const panelRect = panel.getBoundingClientRect();
            const triggerRect = trigger.getBoundingClientRect();
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/notification-resize-desktop.json`, {
                viewport: { width: panel.ownerDocument.defaultView!.innerWidth, height: panel.ownerDocument.defaultView!.innerHeight },
                panel: { left: panelRect.left, right: panelRect.right, width: panelRect.width, top: panelRect.top, bottom: panelRect.bottom },
                trigger: { left: triggerRect.left, right: triggerRect.right, width: triggerRect.width },
            });
        });
        cy.screenshot('notification-resize-desktop', { capture: 'viewport' });
    });
});
