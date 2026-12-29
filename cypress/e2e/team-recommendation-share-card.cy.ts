/// <reference types="cypress" />

import { outsideBox } from '../support/clippedControls';
import {
    DEFAULT_CYPRESS_AUTH_TOKEN,
    seedCypressAuthState,
    toAuthApiUser,
    type CypressAuthUser,
} from '../support/auth';

// Q1~Q7 deterministic answer indices: LG=10, DB=4, SS=4 (tie-break: DB > SS), KH=1, KT=1.
const LG_ANSWER_INDICES = [0, 0, 1, 1, 1, 0, 0] as const;

const LG_APPLY_RESPONSE = {
    success: true,
    message: '응원팀이 저장되었습니다.',
    data: {
        teamId: 'LG',
        teamName: 'LG 트윈스',
        teamShortName: 'LG',
        color: '#C30452',
        stadiumName: '잠실야구장',
        previousTeamId: null as string | null,
        changed: true,
        shareHeadline: '나의 추천 구단은 LG 트윈스!',
        shareSummary: '잠실의 강호 LG 트윈스와 함께해요.',
    },
};

const baseUser: CypressAuthUser = {
    id: 123,
    email: 'fan-test@example.com',
    name: 'Fan Tester',
    handle: '@fantester',
    favoriteTeam: null,
    role: 'ROLE_USER',
    hasPassword: true,
    profileImageUrl: null,
};

const completeTeamRecommendationQuiz = () => {
    const totalQuestions = LG_ANSWER_INDICES.length;
    LG_ANSWER_INDICES.forEach((answerIndex, step) => {
        cy.contains(`${step + 1}번째 질문 / 총 ${totalQuestions}문항`, { timeout: 10000 }).should('be.visible');
        cy.get(`[data-testid="team-test-answer-${answerIndex}"]`).should('be.visible').click();
        if (step < totalQuestions - 1) {
            cy.contains(`${step + 2}번째 질문 / 총 ${totalQuestions}문항`, { timeout: 10000 }).should('be.visible');
        }
    });
    cy.get('[data-testid="team-test-share-card"]', { timeout: 10000 }).should('be.visible');
};

const visitProfileEdit = (userOverrides: Partial<CypressAuthUser> = {}) => {
    const user: CypressAuthUser = { ...baseUser, ...userOverrides };
    let currentFavoriteTeam = user.favoriteTeam ?? null;
    const buildProfileResponse = () => ({
        statusCode: 200,
        body: {
            success: true,
            data: {
                ...toAuthApiUser({ ...user, favoriteTeam: currentFavoriteTeam }),
                provider: 'LOCAL',
            },
        },
    });

    cy.mockAPI();
    cy.intercept('GET', '**/api/auth/mypage*', (request) => {
        request.reply(buildProfileResponse());
    });
    cy.intercept('GET', '**/api/users/me*', (request) => {
        request.reply(buildProfileResponse());
    });
    cy.intercept('POST', '**/api/auth/reissue*', { statusCode: 401, body: { success: false } });
    cy.intercept('GET', '**/api/notifications/my/unread-count*', { statusCode: 200, body: 0 });
    cy.intercept('GET', '**/api/notifications/my', { statusCode: 200, body: [] });
    cy.intercept('GET', '**/api/chat/my/unread-counts*', { statusCode: 200, body: { success: true, data: 0 } });
    cy.intercept('GET', '**/api/dm/rooms/my*', { statusCode: 200, body: { success: true, data: [] } });

    cy.visit('/mypage?view=editProfile', {
        onBeforeLoad: (win) => {
            seedCypressAuthState(win, user, DEFAULT_CYPRESS_AUTH_TOKEN, {
                skipPublicBootstrap: true,
            });
        },
    });
    cy.get('[data-testid="profile-edit-profile-runtime"]', { timeout: 20000 }).should('be.visible');

    return {
        setServerFavoriteTeam: (teamId: string | null) => {
            currentFavoriteTeam = teamId;
        },
    };
};

describe('Team recommendation share card and one-click favorite team', () => {
    it('supports guest copy share and accepting recommendation on signup', () => {
        cy.viewport(1280, 900);
        cy.mockAPI();

        cy.visit('/signup', {
            onBeforeLoad: (win) => {
                win.localStorage.setItem('bega_has_visited', 'true');
                win.localStorage.setItem('bega_dont_show_guide', 'true');
            },
        });

        cy.window().then((win) => {
            const writeText = cy.stub().as('writeText').resolves();
            Object.defineProperty(win.navigator, 'clipboard', {
                configurable: true,
                value: { writeText },
            });
        });

        cy.get('[data-testid="signup-team-test"]').should('be.visible').click();
        completeTeamRecommendationQuiz();

        cy.get('[data-testid="team-test-share-card"]').within(() => {
            cy.contains('LG 트윈스 · 10점').should('be.visible');
            cy.contains('2순위 추천: 두산 베어스').should('be.visible');
            cy.get('[data-testid="team-test-quick-apply"]').should('not.exist');
            cy.get('[data-testid="team-test-favorite-badge"]').should('not.exist');
        });

        cy.get('[data-testid="team-test-copy-share"]').click();
        cy.get('@writeText').should('have.been.calledOnce');
        cy.get('@writeText').then((stub) => {
            const shareText = (stub as unknown as sinon.SinonStub).firstCall.args[0] as string;
            expect(shareText).to.include('[BEGA 구단 추천 테스트 결과]');
            expect(shareText).to.include('LG 트윈스');
            expect(shareText).to.include('추천 매칭 점수: 10점');
            expect(shareText).to.include('2순위 추천 구단: 두산 베어스');
        });
        cy.get('[data-testid="team-test-share-feedback"]')
            .should('be.visible')
            .and('contain.text', '결과 공유 카드를 클립보드에 복사했어요.');

        cy.get('[data-testid="team-test-result-accept"]').click();
        cy.get('[data-testid="team-test-share-card"]').should('not.exist');
        cy.get('[data-testid="signup-favorite-team"]').should('have.value', 'LG 트윈스');
    });

    it('applies favorite team in one click, supports native share and clipboard fallback, and syncs profile edit', () => {
        cy.viewport(1280, 900);
        const profile = visitProfileEdit({ favoriteTeam: null });

        cy.intercept('POST', '**/api/quiz/apply-favorite-team', (request) => {
            profile.setServerFavoriteTeam('LG');
            request.reply({
                statusCode: 200,
                body: LG_APPLY_RESPONSE,
            });
        }).as('applyFavoriteTeam');

        cy.window().then((win) => {
            Object.defineProperty(win.navigator, 'share', {
                configurable: true,
                value: cy.stub().as('nativeShare').resolves(),
            });
            Object.defineProperty(win.navigator, 'clipboard', {
                configurable: true,
                value: { writeText: cy.stub().as('clipboardFallback').resolves() },
            });
        });

        cy.contains('button', '구단 테스트 해보기').should('be.visible').click();
        completeTeamRecommendationQuiz();

        cy.get('[data-testid="team-test-quick-apply"]').should('be.visible').click();
        cy.wait('@applyFavoriteTeam').its('request.body').should('deep.include', {
            teamCode: 'LG',
            matchScore: 10,
        });

        cy.get('[data-testid="team-test-share-card"]').should('be.visible');
        cy.get('[data-testid="team-test-quick-apply"]').should('not.exist');
        cy.get('[data-testid="team-test-favorite-badge"]')
            .should('be.visible')
            .and('contain.text', '응원팀 저장 완료');

        cy.get('[data-testid="team-test-native-share"]').click();
        cy.get('@nativeShare').should('have.been.calledOnceWithExactly', {
            title: 'BEGA 구단 추천 결과: LG 트윈스',
            text: Cypress.sinon.match('잠실의 강호 LG 트윈스와 함께해요.'),
        });
        cy.get('[data-testid="team-test-share-feedback"]')
            .should('be.visible')
            .and('contain.text', '추천 결과를 공유했어요.');

        cy.window().then((win) => {
            Object.defineProperty(win.navigator, 'share', {
                configurable: true,
                value: cy.stub().as('failingNativeShare').rejects(new Error('share unavailable')),
            });
        });

        cy.get('[data-testid="team-test-native-share"]').click();
        cy.get('@failingNativeShare').should('have.been.calledOnce');
        cy.get('@clipboardFallback').should('have.been.calledOnce');
        cy.get('[data-testid="team-test-share-feedback"]')
            .should('be.visible')
            .and('contain.text', '결과 공유 카드를 클립보드에 복사했어요.');

        cy.get('[data-testid="team-test-close"]').click();
        cy.get('[data-testid="team-test-share-card"]').should('not.exist');
        cy.contains('.mypage-profile-team-chip', 'LG').should('have.attr', 'aria-pressed', 'true');
        cy.contains('변경사항 없음').should('be.visible');
    });

    it('shows current favorite badge and hides quick apply when recommendation matches existing team', () => {
        cy.viewport(1280, 900);
        visitProfileEdit({ favoriteTeam: 'LG' });

        cy.contains('button', '구단 테스트 해보기').should('be.visible').click();
        completeTeamRecommendationQuiz();

        cy.get('[data-testid="team-test-favorite-badge"]')
            .should('be.visible')
            .and('contain.text', '현재 응원팀');
        cy.get('[data-testid="team-test-quick-apply"]').should('not.exist');
    });

    it('shows error alert on apply failure and succeeds on retry', () => {
        cy.viewport(1280, 900);
        const profile = visitProfileEdit({ favoriteTeam: 'HH' });
        let attempts = 0;

        cy.intercept('POST', '**/api/quiz/apply-favorite-team', (request) => {
            attempts += 1;
            if (attempts === 1) {
                request.reply({
                    statusCode: 500,
                    body: { success: false, message: 'Server error' },
                });
                return;
            }
            profile.setServerFavoriteTeam('LG');
            request.reply({
                statusCode: 200,
                body: {
                    ...LG_APPLY_RESPONSE,
                    data: {
                        ...LG_APPLY_RESPONSE.data,
                        previousTeamId: 'HH',
                    },
                },
            });
        }).as('applyFavoriteTeam');

        cy.contains('button', '구단 테스트 해보기').should('be.visible').click();
        completeTeamRecommendationQuiz();

        cy.get('[data-testid="team-test-quick-apply"]').should('be.visible').click();
        cy.wait('@applyFavoriteTeam').its('response.statusCode').should('eq', 500);
        cy.get('[data-testid="team-test-apply-error"]')
            .should('be.visible')
            .and('have.attr', 'role', 'alert')
            .and('contain.text', '응원팀 저장에 실패했어요.');
        cy.get('[data-testid="team-test-quick-apply"]').should('be.enabled').click();

        cy.wait('@applyFavoriteTeam').its('response.statusCode').should('eq', 200);
        cy.get('[data-testid="team-test-apply-error"]').should('not.exist');
        cy.get('[data-testid="team-test-favorite-badge"]')
            .should('be.visible')
            .and('contain.text', '응원팀 저장 완료');
    });

    it('keeps share card layout within bounds on a mobile viewport', () => {
        cy.viewport(390, 844);
        visitProfileEdit({ favoriteTeam: null });

        cy.contains('button', '구단 테스트 해보기').should('be.visible').click();
        completeTeamRecommendationQuiz();

        cy.get('[data-testid="team-test-share-card"]').should(($card) => {
            const el = $card[0];
            expect(el.scrollWidth, 'share card horizontal overflow').to.be.at.most(el.clientWidth + 1);
            expect(outsideBox(el, 'button, p, span'), 'share card elements inside bounds').to.deep.equal([]);
        });
        cy.get('[data-testid="team-test-quick-apply"]').should('be.visible');
        cy.get('[data-testid="team-test-copy-share"]').should('be.visible');
        cy.get('[data-testid="team-test-native-share"]').should('be.visible');
    });
});
