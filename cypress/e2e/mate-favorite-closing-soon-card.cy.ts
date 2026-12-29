/// <reference types="cypress" />

import type { CyHttpMessages } from 'cypress/types/net-stubbing';
import { seedCypressAuthState } from '../support/auth';

describe('MateFavoriteClosingSoonCard E2E', () => {
  const testUser = {
    id: 1,
    email: 'test@example.com',
    name: 'TestUser',
    handle: 'testuser',
    role: 'ROLE_USER',
    favoriteTeam: 'LG',
    hasPassword: true,
    profileImageUrl: null,
  };

  const urgentParty = {
    partyId: 101,
    homeTeam: 'LG',
    awayTeam: 'OB',
    stadium: '잠실야구장',
    section: '레드석',
    gameDate: '2026-04-11',
    gameTime: '18:30',
    status: 'PENDING',
    currentParticipants: 3,
    maxParticipants: 4,
    remainingSeats: 1,
    daysUntilGame: 1,
    closingSoon: true,
    ticketPrice: 20000,
    favoritedAt: '2026-04-10T10:00:00',
  };

  const regularParty = {
    partyId: 102,
    homeTeam: 'SS',
    awayTeam: 'HH',
    stadium: '대구삼성라이온즈파크',
    section: '블루존',
    gameDate: '2026-04-20',
    gameTime: '18:30',
    status: 'PENDING',
    currentParticipants: 1,
    maxParticipants: 4,
    remainingSeats: 3,
    daysUntilGame: 10,
    closingSoon: false,
    ticketPrice: 26000,
    favoritedAt: '2026-04-09T09:00:00',
  };

  const setupMatePage = (handler: (req: CyHttpMessages.IncomingHttpRequest) => void) => {
    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: { success: true, data: testUser },
    });
    cy.intercept({ method: 'GET', pathname: '/api/parties' }, {
      statusCode: 200,
      body: { content: [], totalPages: 1, totalElements: 0 },
    });
    cy.intercept('GET', '**/api/parties/favorites/summary*', handler).as('getFavoriteSummary');

    cy.visit('/mate', {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser, 'mate-fav-e2e-token');
      },
    });
  };

  it('찜 파티와 마감 임박 건수를 표시하고 마감 임박 필터 토글 시 재조회한다', () => {
    setupMatePage((req) => {
      const closingSoonOnly = String(req.query.closingSoonOnly) === 'true';
      // The first request can repeat, so wait by filter instead of by request order.
      req.alias = closingSoonOnly ? 'closingSoonSummary' : 'allSummary';
      req.reply({
        statusCode: 200,
        body: {
          success: true,
          data: {
            totalFavoriteCount: 2,
            closingSoonCount: 1,
            remainingSeatTotal: 4,
            closingSoonDays: 3,
            closingSoonOnly,
            items: closingSoonOnly ? [urgentParty] : [urgentParty, regularParty],
          },
        },
      });
    });

    cy.wait('@allSummary');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]')
      .should('be.visible')
      .and('contain.text', 'OB @ LG')
      .and('contain.text', 'HH @ SS')
      .and('contain.text', 'D-1')
      .and('contain.text', '잔여 1석');
    cy.get('[data-testid="mate-favorites-filter-closing-soon"]').should('contain.text', '마감 임박 (1)');
    cy.get('[data-testid="mate-favorites-closing-soon-card"] a[href="/mate/101"]').should(
      'be.visible',
    );

    cy.get('[data-testid="mate-favorites-filter-closing-soon"]').click();
    cy.wait('@closingSoonSummary');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]')
      .should('contain.text', 'OB @ LG')
      .and('not.contain.text', 'HH @ SS');

    cy.get('[data-testid="mate-favorites-filter-all"]').click();
    cy.wait('@allSummary');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]').should('contain.text', 'HH @ SS');
  });

  it('찜한 파티가 0건이면 카드를 숨긴다', () => {
    setupMatePage((req) => {
      req.reply({
        statusCode: 200,
        body: {
          success: true,
          data: {
            totalFavoriteCount: 0,
            closingSoonCount: 0,
            remainingSeatTotal: 0,
            closingSoonDays: 3,
            closingSoonOnly: false,
            items: [],
          },
        },
      });
    });

    cy.wait('@getFavoriteSummary');
    cy.get('[data-testid="mate-page"]').should('be.visible');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]').should('not.exist');
  });

  it('요약 API 500 오류 시 카드를 숨기고 목록 페이지를 유지한다', () => {
    setupMatePage((req) => {
      req.reply({
        statusCode: 500,
        body: { success: false, message: 'Internal Server Error' },
      });
    });

    cy.wait('@getFavoriteSummary');
    cy.get('[data-testid="mate-page"]').should('be.visible');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]').should('not.exist');
  });
});
