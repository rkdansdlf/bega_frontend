/// <reference types="cypress" />
import type { CyHttpMessages } from 'cypress/types/net-stubbing';

describe('MateFavoriteClosingSoonCard E2E', () => {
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

  const listParty = {
    id: 101,
    hostHandle: 'e2ehost',
    hostName: '테스트 호스트',
    hostBadge: 'VERIFIED',
    hostProfileImageUrl: null,
    status: 'PENDING',
    gameDate: '2026-04-11',
    gameTime: '18:30',
    stadium: '잠실야구장',
    teamId: 'LG',
    homeTeam: 'LG',
    awayTeam: 'OB',
    section: '레드석',
    maxParticipants: 4,
    currentParticipants: 3,
    description: '함께 응원해요',
    ticketVerified: false,
    ticketPrice: 20000,
    favorited: false,
  };

  // cy.login 의 기본 intercept 뒤에 등록해야 이 스펙의 응답이 우선한다.
  const setupMatePage = (
    handler: (req: CyHttpMessages.IncomingHttpRequest) => void,
    parties: Array<typeof listParty> = [],
  ) => {
    cy.login();
    cy.intercept('GET', /\/api\/parties(\?.*)?$/, {
      statusCode: 200,
      body: { content: parties, totalPages: 1, totalElements: parties.length },
    });
    cy.intercept('GET', '**/api/parties/favorites/summary*', handler).as('getFavoriteSummary');
    cy.visit('/mate');
  };

  it('찜 파티와 마감 임박 건수를 표시하고 마감 임박 필터 토글 시 재조회한다', () => {
    setupMatePage((req) => {
      const closingSoonOnly = String(req.query.closingSoonOnly) === 'true';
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

    cy.wait('@getFavoriteSummary').its('request.query.closingSoonOnly').should('eq', 'false');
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
    cy.wait('@getFavoriteSummary').its('request.query.closingSoonOnly').should('eq', 'true');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]')
      .should('contain.text', 'OB @ LG')
      .and('not.contain.text', 'HH @ SS');

    cy.get('[data-testid="mate-favorites-filter-all"]').click();
    cy.wait('@getFavoriteSummary').its('request.query.closingSoonOnly').should('eq', 'false');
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

  it('목록에서 파티를 찜하면 카드가 바로 다시 조회되어 나타난다', () => {
    let favorited = false;
    cy.intercept('POST', '**/api/parties/101/favorite', (req) => {
      favorited = true;
      req.reply({ statusCode: 200, body: { favorited: true } });
    }).as('addFavorite');

    setupMatePage((req) => {
      req.reply({
        statusCode: 200,
        body: {
          success: true,
          data: {
            totalFavoriteCount: favorited ? 1 : 0,
            closingSoonCount: favorited ? 1 : 0,
            remainingSeatTotal: favorited ? 1 : 0,
            closingSoonDays: 3,
            closingSoonOnly: false,
            items: favorited ? [urgentParty] : [],
          },
        },
      });
    }, [listParty]);

    cy.wait('@getFavoriteSummary');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]').should('not.exist');
    cy.get('[data-testid="mate-party-card-favorite"]').first().click();
    cy.wait('@addFavorite');
    cy.wait('@getFavoriteSummary');
    cy.get('[data-testid="mate-favorites-closing-soon-card"]')
      .should('be.visible')
      .and('contain.text', 'OB @ LG');
  });
});
