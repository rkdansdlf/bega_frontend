/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';

describe('MateDetail host trust summary card (#242)', () => {
  const testUser = {
    id: 1,
    email: 'test@example.com',
    name: 'TestUser',
    handle: 'testuser',
    role: 'ROLE_USER',
    favoriteTeam: 'HH',
    hasPassword: true,
    profileImageUrl: null,
  };

  const baseParty = {
    id: 901,
    hostHandle: 'trusthost',
    hostName: '신뢰 호스트',
    hostBadge: 'VERIFIED',
    hostAverageRating: 4.9,
    hostReviewCount: 12,
    hostProfileImageUrl: null,
    hostFavoriteTeam: 'SS',
    status: 'PENDING',
    gameDate: '2026-04-12',
    gameTime: '18:30',
    stadium: '대구삼성라이온즈파크',
    teamId: 'SS',
    homeTeam: 'SS',
    awayTeam: 'LG',
    section: '블루존',
    maxParticipants: 4,
    currentParticipants: 2,
    ticketPrice: 26000,
    ticketVerified: true,
    description: '같이 직관하실 분 구합니다.',
  };

  const setupMateDetail = (trustSummaryResponse: { statusCode: number; body: unknown }) => {
    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: { success: true, data: testUser },
    });
    cy.intercept('GET', `**/api/parties/${baseParty.id}*`, {
      statusCode: 200,
      body: baseParty,
    });
    cy.intercept('GET', `**/api/applications/party/${baseParty.id}*`, {
      statusCode: 200,
      body: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 9 },
    });
    cy.intercept('GET', `**/api/applications/party/${baseParty.id}/mine`, {
      statusCode: 404,
      body: {},
    });
    cy.intercept('GET', '**/api/diary/seat-views*', {
      statusCode: 200,
      body: [],
    });
    cy.intercept(
      'GET',
      `**/api/reviews/host/${baseParty.hostHandle}/trust-summary*`,
      trustSummaryResponse,
    ).as('getHostTrustSummary');

    cy.visit(`/mate/${baseParty.id}`, {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser, 'mate-trust-e2e-token');
      },
    });
  };

  it('호스트 신뢰 요약 배지, 평점, 긍정 후기율, 완료 직관, 최근 하이라이트를 표시한다', () => {
    setupMateDetail({
      statusCode: 200,
      body: {
        success: true,
        data: {
          hostHandle: baseParty.hostHandle,
          hostName: baseParty.hostName,
          completedHostPartyCount: 9,
          totalReviewCount: 12,
          averageRating: 4.9,
          positiveReviewRate: 96,
          trustBadge: 'TRUSTED_HOST',
          recentHighlights: [
            {
              rating: 5,
              comment: '시간 약속을 잘 지키고 자리 안내가 친절했어요.',
              createdAt: '2026-04-01T12:00:00',
            },
          ],
        },
      },
    });

    cy.wait('@getHostTrustSummary');
    cy.get('[data-testid="mate-host-trust-summary-card"]').should('be.visible');
    cy.get('[data-testid="mate-host-trust-badge"]').should('be.visible');
    cy.get('[data-testid="mate-host-trust-rating"]').should('contain.text', '4.9');
    cy.get('[data-testid="mate-host-trust-positive"]').should('contain.text', '96');
    cy.get('[data-testid="mate-host-trust-completed"]').should('contain.text', '9');
    cy.get('[data-testid="mate-host-trust-highlights"]').should(
      'contain.text',
      '시간 약속을 잘 지키고 자리 안내가 친절했어요.',
    );
    cy.get('[data-testid="mate-host-trust-open-reviews"]')
      .should('contain.text', '전체 후기 12개')
      .click();
  });

  it('후기가 없으면 첫 직관 메이트 안내 문구를 표시한다', () => {
    setupMateDetail({
      statusCode: 200,
      body: {
        success: true,
        data: {
          hostHandle: baseParty.hostHandle,
          hostName: baseParty.hostName,
          completedHostPartyCount: 0,
          totalReviewCount: 0,
          averageRating: 0,
          positiveReviewRate: 0,
          trustBadge: 'NEW_HOST',
          recentHighlights: [],
        },
      },
    });

    cy.wait('@getHostTrustSummary');
    cy.get('[data-testid="mate-host-trust-summary-card"]')
      .should('be.visible')
      .and('contain.text', '아직 등록된 동행 후기가 없습니다. 첫 직관 메이트가 되어보세요.');
  });

  it('신뢰 요약 API 실패 시 카드가 상세 화면을 깨뜨리지 않는다', () => {
    setupMateDetail({
      statusCode: 500,
      body: { success: false, message: 'Internal Server Error' },
    });

    cy.wait('@getHostTrustSummary');
    cy.get('[data-testid="mate-host-trust-summary-card"]').should('not.exist');
    cy.contains('대구 · 삼성 라이온즈파크').should('be.visible');
  });
});
