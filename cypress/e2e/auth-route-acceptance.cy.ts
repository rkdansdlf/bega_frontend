/// <reference types="cypress" />

const user = {
    id: 8231,
    email: 'visual-route@example.invalid',
    name: 'Visual Route User',
    handle: 'visual-route-user',
    role: 'ROLE_USER',
};

const adminProfile = {
    ...user,
    id: 8232,
    email: 'admin-route@example.invalid',
    name: 'Admin Route User',
    role: 'ROLE_SUPER_ADMIN',
};

const adminRouteAuthToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4MjMyIiwicm9sZSI6IlJPTEVfU1VQRVJfQURNSU4ifQ.fixture';

// Kept cells: docs/design-integrity-escape-analysis.md §18-2.
const viewports = [
    { width: 390, height: 844, theme: 'dark' },
    { width: 1440, height: 900, theme: 'light' },
] as const;

const stubNotificationWebSocket = (win: Window) => {
    class CypressOfflineWebSocket {
        static readonly CONNECTING = 0;
        static readonly OPEN = 1;
        static readonly CLOSING = 2;
        static readonly CLOSED = 3;

        readonly url: string;
        readyState = CypressOfflineWebSocket.CONNECTING;
        binaryType = 'blob';
        bufferedAmount = 0;
        extensions = '';
        protocol = '';
        onopen: ((event: Event) => void) | null = null;
        onmessage: ((event: MessageEvent) => void) | null = null;
        onerror: ((event: Event) => void) | null = null;
        onclose: ((event: CloseEvent) => void) | null = null;

        constructor(url: string | URL) {
            this.url = String(url);
        }

        send() {}

        close() {
            this.readyState = CypressOfflineWebSocket.CLOSED;
            this.onclose?.({ code: 1000, reason: 'offline Cypress fixture', wasClean: true } as CloseEvent);
        }
    }

    const nativeWebSocketConstructor = (win as unknown as typeof globalThis).WebSocket;
    const offlineWebSocketConstructor = new Proxy(nativeWebSocketConstructor, {
        construct(target, args: ConstructorParameters<typeof WebSocket>) {
            const url = String(args[0]);
            if (new URL(url, win.location.href).pathname !== '/ws') {
                return Reflect.construct(target, args);
            }
            return new CypressOfflineWebSocket(url);
        },
    });

    Object.defineProperty(win, 'WebSocket', {
        configurable: true,
        value: offlineWebSocketConstructor,
    });
};

const blockExternalRequests = () => {
    const base = new URL(String(Cypress.config('baseUrl')));
    expect(base.hostname).to.eq('127.0.0.1');
    cy.intercept({ url: '**', middleware: true }, (request) => {
        if (request.url === '*') {
            request.reply({ statusCode: 204, log: false });
            return;
        }
        if (new URL(request.url, base.origin).origin !== base.origin) {
            request.reply({ statusCode: 204, log: false });
        }
    });
    cy.intercept({ pathname: /^\/api(?:\/|$)/ }, {
        statusCode: 503,
        body: { code: 'LOCAL_ROUTE_QA_UNMOCKED_REQUEST' },
        log: false,
    });
};

const captureViewportSlices = (name: string) => {
    cy.document().then((doc) => {
        const win = doc.defaultView!;
        doc.documentElement.style.scrollBehavior = 'auto';
        win.scrollTo(0, 0);
    });
    cy.screenshot(`${name}-top`, { capture: 'viewport' });
    cy.window().then((win) => {
        const documentHeight = win.document.documentElement.scrollHeight;
        win.scrollTo(0, documentHeight);
        const maxScroll = Math.max(0, documentHeight - win.innerHeight);
        expect(win.scrollY).to.be.closeTo(maxScroll, 2);
    });
    cy.screenshot(`${name}-bottom`, { capture: 'viewport' });
};

const assertProfileEmptyStateClearsMobileNav = () => {
    cy.get('[data-testid="public-mobile-bottom-nav"]').should('be.visible');
    cy.contains('p', '아직 작성한 게시글이 없습니다.').then(($emptyText) => {
        const doc = $emptyText[0].ownerDocument;
        const emptyCard = $emptyText[0].parentElement;
        const nav = doc.querySelector<HTMLElement>('[data-testid="public-mobile-bottom-nav"]');
        expect(emptyCard).not.to.be.null;
        expect(nav).not.to.be.null;
        doc.documentElement.style.scrollBehavior = 'auto';
        emptyCard!.scrollIntoView({ behavior: 'auto', block: 'center' });
        const cardBounds = emptyCard!.getBoundingClientRect();
        const navBounds = nav!.getBoundingClientRect();
        expect(cardBounds.top).to.be.at.least(0);
        expect(cardBounds.bottom).to.be.at.most(navBounds.top);
    });
};

describe('OAuth callback and legacy profile route acceptance', () => {
    for (const viewport of viewports) {
        for (const theme of [viewport.theme]) {
            it(`OAuth callback success reaches MyPage at ${viewport.width}px in ${theme}`, () => {
                cy.viewport(viewport.width, viewport.height);
                blockExternalRequests();
                cy.intercept('GET', '**/api/auth/oauth2/state/visual-state', {
                    statusCode: 200,
                    body: user,
                }).as('consumeOAuthState');
                cy.intercept('GET', '**/api/auth/mypage*', {
                    statusCode: 200,
                    body: { success: true, data: user },
                }).as('getMyPage');

                cy.visit('/oauth/callback?state=visual-state', {
                    onBeforeLoad(win) {
                        stubNotificationWebSocket(win);
                        win.localStorage.setItem('kbo-theme', theme);
                    },
                });

                cy.wait('@consumeOAuthState');
                cy.location('pathname', { timeout: 20000 }).should('eq', '/mypage');
                cy.wait('@getMyPage');
                cy.get('[data-testid="mypage-prototype-shell"]', { timeout: 20000 }).should('be.visible');
                cy.contains('Visual Route User').should('be.visible');
                cy.get('[data-testid="oauth-callback-page"]').should('not.exist');
                cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
                cy.document().then((doc) => {
                    const win = doc.defaultView!;
                    expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
                });
                captureViewportSlices(`oauth-callback-mypage-${viewport.width}-${theme}`);
            });

            it(`legacy handle route reaches public profile at ${viewport.width}px in ${theme}`, () => {
                cy.viewport(viewport.width, viewport.height);
                blockExternalRequests();
                cy.intercept('GET', /\/api\/users\/profile\/(%40|@)?visual-route-user(?:\?.*)?$/, {
                    statusCode: 200,
                    body: {
                        success: true,
                        data: {
                            name: 'Visual Route User',
                            handle: '@visual-route-user',
                            profileImageUrl: null,
                            bio: '공개 프로필 QA fixture',
                            cheerPoints: 0,
                        },
                    },
                }).as('getPublicProfile');
                cy.intercept('GET', '**/api/cheer/user/visual-route-user/posts*', {
                    statusCode: 200,
                    body: { content: [], number: 0, size: 20, totalPages: 0, totalElements: 0, last: true },
                }).as('getPublicPosts');

                cy.visit('/mypage/visual-route-user', {
                    onBeforeLoad(win) {
                        win.localStorage.setItem('kbo-theme', theme);
                    },
                });

                cy.location('pathname', { timeout: 20000 }).should('eq', '/profile/@visual-route-user');
                cy.wait('@getPublicProfile');
                cy.wait('@getPublicPosts');
                cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
                cy.contains('Visual Route User').should('be.visible');
                cy.get('[data-testid="mypage-season-sidebar"]').should('not.exist');
                cy.document().then((doc) => {
                    const win = doc.defaultView!;
                    expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
                });
                if (viewport.width < 768) {
                    assertProfileEmptyStateClearsMobileNav();
                    cy.screenshot(`legacy-profile-${viewport.width}-${theme}-empty-state-clear-of-nav`, {
                        capture: 'viewport',
                    });
                }
                captureViewportSlices(`legacy-profile-${viewport.width}-${theme}`);
            });
        }
    }

    it('missing OAuth state returns a friendly login error on mobile', () => {
        cy.viewport(390, 844);
        blockExternalRequests();
        cy.visit('/oauth/callback');

        cy.location('pathname').should('eq', '/login');
        cy.location('search').should('include', 'error=invalid_oauth2_request');
        cy.contains('소셜 로그인 요청이 올바르지 않습니다. 다시 시도해주세요.').should('be.visible');
        cy.document().then((doc) => {
            const win = doc.defaultView!;
            expect(doc.documentElement.scrollWidth).to.be.at.most(win.innerWidth);
        });
        captureViewportSlices('oauth-callback-missing-state-mobile');
    });
});

describe('AdminRoute bootstrap acceptance', () => {
    it('keeps a direct /admin visit pending until persisted auth restores an admin profile', () => {
        blockExternalRequests();
        cy.intercept('GET', '**/api/auth/mypage*', {
            delay: 800,
            statusCode: 200,
            body: { success: true, data: adminProfile },
        }).as('bootstrapAdminProfile');

        cy.visit('/admin', {
            onBeforeLoad(win) {
                stubNotificationWebSocket(win);
                win.localStorage.clear();
                win.sessionStorage.clear();
                win.localStorage.setItem('accessToken', adminRouteAuthToken);
                win.localStorage.setItem('auth-bootstrap-hint', '1');
                win.localStorage.setItem('bega_has_visited', 'true');
                win.document.cookie = `Authorization=${encodeURIComponent(adminRouteAuthToken)}; path=/`;
            },
        });

        cy.contains('관리자 권한을 확인하고 있습니다.', { timeout: 10000 }).should('be.visible');
        cy.location('pathname').should('eq', '/admin');
        cy.wait('@bootstrapAdminProfile');
        cy.location('pathname').should('eq', '/admin');
        cy.contains('BEGA 관리자 콘솔', { timeout: 20000 }).should('be.visible');
    });
});

export {};
