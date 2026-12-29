/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';
import {
    DEFAULT_CYPRESS_AUTH_TOKEN,
    seedCypressAuthState,
    toAuthApiUser,
    type CypressAuthUser,
} from '../support/auth';

const baseUser: CypressAuthUser & { provider: 'GOOGLE' } = {
    id: 123,
    email: 'social-user@example.com',
    name: 'Social User',
    handle: '@social-user',
    favoriteTeam: 'HH',
    role: 'ROLE_USER',
    profileImageUrl: null,
    provider: 'GOOGLE',
};

const visitProfileSettings = (hasPassword: boolean) => {
    const user = { ...baseUser, hasPassword };
    let sessionRevoked = false;
    cy.mockAPI();
    cy.intercept('GET', '**/api/auth/mypage*', (request) => {
        // 비밀번호를 바꾸면 서버가 세션을 끊으므로, 그 뒤의 확인 요청은 401을 받는다.
        request.reply(sessionRevoked
            ? { statusCode: 401, body: { success: false } }
            : { statusCode: 200, body: { success: true, data: { ...toAuthApiUser(user), provider: user.provider } } });
    });
    cy.intercept('POST', '**/api/auth/reissue*', { statusCode: 401, body: { success: false } });
    let page: (Window & { __BEGA_TEST_AUTH_PROFILE__?: unknown }) | undefined;
    cy.intercept('PUT', '**/api/auth/password', (request) => {
        sessionRevoked = true;
        delete page?.__BEGA_TEST_AUTH_PROFILE__;
        request.reply({ statusCode: 200, body: { success: true } });
    }).as('savePassword');

    cy.visit('/mypage?view=editProfile', {
        onBeforeLoad: (win) => {
            page = win;
            seedCypressAuthState(win, user, DEFAULT_CYPRESS_AUTH_TOKEN, {
                skipPublicBootstrap: true,
                theme: 'dark',
            });
        },
    });
    cy.contains('Social User', { timeout: 20000 }).should('be.visible');
}

/** 가장 좁은 화면에서 글자를 200%로 키워도 읽을 수 있어야 한다. */
const assertReadableAtLargeText = (state: string) => {
    cy.viewport(320, 844);
    cy.document().then((doc) => { doc.documentElement.style.fontSize = '32px'; });
    cy.get('[data-testid="mypage-password-change-section"]').should(($card) => {
        expect(readabilityFindings($card[0]), `${state} form is readable`).to.deep.equal([]);
    });
    cy.screenshot(`mypage-password-${state}-320-32`, { capture: 'viewport' });
};

const assertAskedToLogInAgain = () => {
    cy.location('pathname').should('eq', '/login');
    cy.get('input[type="password"]').should('be.visible');
    cy.location('search').should('eq', '?redirect=%2Fmypage');
    // 이미 로그인 화면이므로 "로그인 필요" 안내창이 그 위를 덮지 않는다.
    cy.get('[data-testid="prediction-login-required-dialog"]').should('not.exist');
    cy.screenshot('mypage-password-saved-login', { capture: 'viewport' });
};

const passSecurityConfirmation = () => {
    cy.contains('button', '안전하게 진행').should('be.visible').click();
    cy.url().should('include', 'view=changePassword');
};

describe('MyPage social account password entry', () => {
    it('lets a social account without a password set one through the security flow', () => {
        visitProfileSettings(false);
        cy.contains('button', '비밀번호 설정').should('be.visible').click();
        passSecurityConfirmation();

        cy.contains('h2', '비밀번호 설정').should('be.visible');
        cy.get('input#currentPassword').should('not.exist');
        cy.get('input#newPassword').type('new-password-123');
        cy.get('input#confirmPassword').type('new-password-123');
        assertReadableAtLargeText('set');
        cy.contains('button', '비밀번호 설정').click();

        cy.wait('@savePassword').then(({ request, response }) => {
            expect(request.body.newPassword).to.equal('new-password-123');
            expect(request.body.currentPassword, 'no current password is sent').to.be.oneOf([undefined, null, '']);
            expect(response?.statusCode).to.equal(200);
        });
        assertAskedToLogInAgain();
    });

    it('lets a social account that already has a password change it', () => {
        visitProfileSettings(true);
        cy.contains('button', '비밀번호 변경').should('be.visible').click();
        passSecurityConfirmation();

        cy.contains('h2', '비밀번호 변경').should('be.visible');
        cy.get('input#currentPassword').should('be.visible');
        cy.get('input#newPassword').type('new-password-123');
        cy.get('input#confirmPassword').type('new-password-123');
        cy.get('[data-testid="mypage-password-change-submit"]').should('be.disabled');
        cy.get('input#currentPassword').type('old-password-123');
        assertReadableAtLargeText('change');
        cy.get('[data-testid="mypage-password-change-submit"]').should('be.enabled').click();
        cy.wait('@savePassword').its('request.body').should('include', {
            currentPassword: 'old-password-123',
            newPassword: 'new-password-123',
        });
        assertAskedToLogInAgain();
    });
});
