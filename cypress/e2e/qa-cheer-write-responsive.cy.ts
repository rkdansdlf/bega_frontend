/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';
import { DEFAULT_CYPRESS_AUTH_TOKEN, seedCypressAuthState } from '../support/auth';

type Theme = 'light' | 'dark';

// 남긴 칸이 이전 전체 칸이 잡던 결함을 모두 잡는다(docs/design-integrity-escape-analysis.md §29).
const viewports = [
    { id: 'mobile', width: 390, height: 844, theme: 'light' },
    { id: 'desktop', width: 1400, height: 900, theme: 'dark' },
] as const;


const syntheticProfile = {
    id: 920001,
    email: 'cheer-design-qa@example.test',
    name: 'Design QA',
    handle: 'cheer-design-qa',
    favoriteTeam: null,
    role: 'ROLE_USER',
    hasPassword: true,
    profileImageUrl: null,
};

const emptyPage = {
    content: [],
    last: true,
    totalPages: 0,
    totalElements: 0,
    size: 20,
    number: 0,
};

const stubApiBoundary = (authenticated: boolean) => {
    cy.intercept('**/api/**', {
        statusCode: 503,
        body: { success: false, code: 'SYNTHETIC_UNSTUBBED_API' },
    });
    cy.intercept('**/auth/**', {
        statusCode: 401,
        body: { success: false, code: 'UNAUTHORIZED' },
    });
    cy.intercept('https://**', { forceNetworkError: true });

    cy.intercept('GET', '**/auth/mypage*', authenticated
        ? { statusCode: 200, body: { success: true, data: syntheticProfile } }
        : { statusCode: 401, body: { success: false, code: 'UNAUTHORIZED' } }).as('authProfile');
    cy.intercept('GET', '**/api/cheer/posts*', {
        statusCode: 200,
        body: emptyPage,
    }).as('cheerPosts');
    cy.intercept('GET', '**/api/cheer/posts/hot*', {
        statusCode: 200,
        body: emptyPage,
    }).as('cheerHotPosts');
    cy.intercept('GET', '**/api/chat/my/unread-counts', {
        statusCode: 200,
        body: { success: true, data: 0 },
    });
    cy.intercept('GET', '**/api/dm/rooms/my', {
        statusCode: 200,
        body: { success: true, data: [] },
    });
    cy.intercept('GET', '**/api/notifications/my/unread-count', {
        statusCode: 200,
        body: 0,
    });
    cy.intercept('GET', '**/api/notifications/my', {
        statusCode: 200,
        body: [],
    });
};

const seedTheme = (win: Window, theme: Theme) => {
    win.localStorage.setItem('kbo-theme', theme);
    win.localStorage.removeItem('bega-theme');
    win.localStorage.removeItem('theme');
    win.document.documentElement.classList.toggle('dark', theme === 'dark');
};

const assertNoHorizontalOverflow = (width: number) => {
    cy.document().should((document) => {
        expect(Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))
            .to.be.at.most(width);
    });
};

describe('Cheer write route responsive visual QA', () => {
    for (const viewport of viewports) {
        const { theme } = viewport;
        it(`shows the authenticated composer at ${viewport.id} in ${theme} theme`, () => {
            cy.viewport(viewport.width, viewport.height);
            stubApiBoundary(true);

            cy.visit('/cheer/write', {
                onBeforeLoad(win) {
                    win.localStorage.clear();
                    win.sessionStorage.clear();
                    seedCypressAuthState(
                        win,
                        syntheticProfile,
                        DEFAULT_CYPRESS_AUTH_TOKEN,
                        { theme },
                    );
                    seedTheme(win, theme);
                },
            });

            cy.get('[data-testid="cheer-write-modal"]', { timeout: 20000 })
                .should('be.visible');
            cy.window().should((win) => {
                expect(win.innerWidth).to.equal(viewport.width);
                expect(win.innerHeight).to.equal(viewport.height);
            });
            cy.get('html').should(($html) => {
                expect($html.hasClass('dark')).to.equal(theme === 'dark');
            });
            cy.get('[data-testid="cheer-write-modal"]')
                .should('contain.text', '새 응원글 작성')
                .then(($dialog) => {
                    const rect = $dialog[0].getBoundingClientRect();
                    expect(rect.left).to.be.at.least(0);
                    expect(rect.right).to.be.at.most(viewport.width + 1);
                    expect(rect.top).to.be.at.least(0);
                    expect(rect.bottom).to.be.at.most(viewport.height + 1);
                });
            cy.get('[data-testid="cheer-write-share-mode"]').should('be.visible');
            cy.get('[data-testid="cheer-write-content"]').should('be.visible');
            cy.get('[data-testid="cheer-write-attach"]').should('be.visible');
            cy.get('[data-testid="cheer-write-emoji"]').should('be.visible');
            cy.get('[data-testid="cheer-write-submit"]')
                .scrollIntoView()
                .should('be.visible')
                .and('be.disabled');
            cy.get('[data-testid="cheer-write-modal"] button[aria-label="닫기"]')
                .should('be.visible')
                .then(($button) => {
                    const rect = $button[0].getBoundingClientRect();
                    expect(rect.width).to.be.at.least(44);
                    expect(rect.height).to.be.at.least(44);
                });
            cy.get('[data-testid="cheer-write-modal"]').then(($dialog) => {
                // 창은 넘친 내용을 자르므로 문서 넘침으로는 드러나지 않는다.
                const box = $dialog[0].getBoundingClientRect();
                const outside = Array.from($dialog[0].querySelectorAll<HTMLElement>('select, textarea, button'))
                    .filter((el) => el.getClientRects().length > 0)
                    .filter((el) => {
                        const rect = el.getBoundingClientRect();
                        return rect.left < box.left - 1 || rect.right > box.right + 1;
                    })
                    .map((el) => el.dataset.testid ?? el.textContent);
                expect(outside, '창 밖으로 나간 입력 요소').to.deep.equal([]);
                expect(readabilityFindings($dialog[0], 'h2, label, p, span, button, input, select, textarea'), 'composer text').to.deep.equal([]);
            });
            assertNoHorizontalOverflow(viewport.width);
            cy.screenshot(`cheer-write-${viewport.id}-${theme}`, { capture: 'viewport' });
        });
    }

    for (const viewport of viewports) {
        it(`keeps the draft after a failed post at ${viewport.id}`, () => {
            cy.viewport(viewport.width, viewport.height);
            stubApiBoundary(true);
            // 응원팀이 있어야 게시할 수 있다.
            const fan = { ...syntheticProfile, favoriteTeam: 'LG' };
            cy.intercept('GET', '**/auth/mypage*', { statusCode: 200, body: { success: true, data: fan } });
            cy.intercept('POST', '**/api/cheer/posts', {
                statusCode: 503,
                body: { success: false, message: 'SYNTHETIC_BLOCKED' },
            }).as('createPost');
            cy.visit('/cheer/write', {
                onBeforeLoad(win) {
                    win.localStorage.clear();
                    win.sessionStorage.clear();
                    seedCypressAuthState(win, fan, DEFAULT_CYPRESS_AUTH_TOKEN, { theme: 'light' });
                },
            });

            cy.get('[data-testid="cheer-write-emoji"]', { timeout: 20000 }).click();
            cy.get('[data-testid="lazy-emoji-picker-emoji-0"]').click();
            cy.get('[data-testid="cheer-write-content"]').should('have.value', '⚾');
            cy.get('[data-testid="cheer-write-submit"]').click();
            cy.wait('@createPost');
            cy.contains('[role="status"]', '서비스 연결이 불안정합니다.').should('be.visible');
            cy.get('[data-testid="cheer-write-content"]').should('have.value', '⚾');
        });

        it(`keeps the draft and explains a missing favorite team at ${viewport.id}`, () => {
            cy.viewport(viewport.width, viewport.height);
            stubApiBoundary(true);
            cy.visit('/cheer/write', {
                onBeforeLoad(win) {
                    win.localStorage.clear();
                    win.sessionStorage.clear();
                    seedCypressAuthState(win, syntheticProfile, DEFAULT_CYPRESS_AUTH_TOKEN, { theme: 'light' });
                },
            });

            cy.get('[data-testid="cheer-write-content"]', { timeout: 20000 }).type('응원합니다');
            cy.get('[data-testid="cheer-write-submit"]').click();
            cy.contains('마이페이지에서 응원팀을 설정해주세요!').should('be.visible');
            cy.get('[data-testid="cheer-write-content"]').should('have.value', '응원합니다');
        });
    }

    const [viewport] = viewports;
    it(`redirects a guest from the write route to login at ${viewport.id}`, () => {
        cy.viewport(viewport.width, viewport.height);
        stubApiBoundary(false);

        cy.visit('/cheer/write', {
            onBeforeLoad(win) {
                win.localStorage.clear();
                win.sessionStorage.clear();
                seedTheme(win, 'light');
            },
        });

        cy.location('pathname').should('eq', '/login');
        cy.location('search').should('eq', '?redirect=%2Fcheer%2Fwrite');
        assertNoHorizontalOverflow(viewport.width);
    });
});
