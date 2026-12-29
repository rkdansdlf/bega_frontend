/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';

describe('Leaderboard rival promotion card (#244)', () => {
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

  const baseLeaderboardResponse = {
    content: [
      {
        rank: 1,
        userName: '한화스타',
        handle: 'hanhwastar',
        profileImageUrl: null,
        level: 8,
        score: 12500,
        streak: 5,
        rankTitle: 'MAJOR_LEAGUER',
        rankChange: 1,
      },
      {
        rank: 2,
        userName: 'TestUser',
        handle: 'testuser',
        profileImageUrl: null,
        level: 7,
        score: 12350,
        streak: 3,
        rankTitle: 'MINOR_LEAGUER',
        rankChange: 2,
      },
    ],
    totalPages: 1,
    totalElements: 2,
  };

  const setupLeaderboard = (rivalResponse: { statusCode: number; body: unknown }) => {
    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: { success: true, data: testUser },
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard' }, {
      statusCode: 200,
      body: baseLeaderboardResponse,
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/me' }, {
      statusCode: 200,
      body: {
        rank: 2,
        userName: 'TestUser',
        handle: 'testuser',
        level: 7,
        score: 12350,
        streak: 3,
        rankTitle: 'MINOR_LEAGUER',
      },
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/hot-streaks' }, { statusCode: 200, body: [] });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/recent-scores' }, { statusCode: 200, body: [] });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/powerups' }, { statusCode: 200, body: {} });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/powerups/active' }, { statusCode: 200, body: [] });
    cy.intercept('GET', '**/api/leaderboard/me/rival-promotion*', rivalResponse).as('getRivalPromotion');

    cy.visit('/leaderboard', {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser, 'rival-card-e2e-token');
      },
    });
  };

  it('근접 라이벌 추월 점수, 다음 티어 승급 정보, 라이벌 래더를 표시한다', () => {
    setupLeaderboard({
      statusCode: 200,
      body: {
        success: true,
        data: {
          scope: 'SEASON',
          myRank: 2,
          totalRankedUsers: 120,
          myScore: 12350,
          myLevel: 7,
          currentStreak: 3,
          nextWinComboPoints: 120,
          currentTierName: 'MINOR_LEAGUER',
          currentTierLabel: '마이너리거',
          nextTierName: 'MAJOR_LEAGUER',
          nextTierLabel: '메이저리거',
          pointsToNextTier: 150,
          estimatedWinsToNextTier: 2,
          pointsToOvertakeNextRival: 150,
          estimatedWinsToOvertakeNextRival: 2,
          rivalsAhead: [
            {
              rank: 1,
              handle: 'hanhwastar',
              userName: '한화스타',
              score: 12500,
              scoreGap: 150,
              userLevel: 8,
              tierLabel: '메이저리거',
            },
          ],
          rivalsBehind: [
            {
              rank: 3,
              handle: 'busanbull',
              userName: '부산불',
              score: 12100,
              scoreGap: 250,
              userLevel: 6,
              tierLabel: '마이너리거',
            },
          ],
        },
      },
    });

    cy.wait('@getRivalPromotion');
    cy.get('[data-testid="leaderboard-rival-promotion-card"]').should('be.visible');
    cy.get('[data-testid="leaderboard-rival-my-tier"]').should('contain.text', '마이너리거');
    cy.get('[data-testid="leaderboard-rival-overtake-headline"]').should(
      'contain.text',
      '한화스타 (1위) 추월까지',
    );
    cy.get('[data-testid="leaderboard-rival-next-tier"]').should('contain.text', '메이저리거 승급까지');
    cy.get('[data-testid="leaderboard-rival-ladder"]')
      .should('contain.text', '한화스타')
      .and('contain.text', '부산불');
    cy.get('[data-testid="leaderboard-rival-predict-cta"]').should('be.visible');
  });

  it('시즌 1위 및 최고 티어 달성 상태를 표시한다', () => {
    setupLeaderboard({
      statusCode: 200,
      body: {
        success: true,
        data: {
          scope: 'SEASON',
          myRank: 1,
          totalRankedUsers: 120,
          myScore: 15000,
          myLevel: 10,
          currentStreak: 7,
          nextWinComboPoints: 180,
          currentTierName: 'HALL_OF_FAME',
          currentTierLabel: '명예의 전당',
          nextTierName: null,
          nextTierLabel: null,
          pointsToNextTier: 0,
          estimatedWinsToNextTier: 0,
          pointsToOvertakeNextRival: 0,
          estimatedWinsToOvertakeNextRival: 0,
          rivalsAhead: [],
          rivalsBehind: [],
        },
      },
    });

    cy.wait('@getRivalPromotion');
    cy.get('[data-testid="leaderboard-rival-top-rank"]').should(
      'contain.text',
      '현재 시즌 1위를 지키고 있어요!',
    );
    cy.get('[data-testid="leaderboard-rival-max-tier"]').should(
      'contain.text',
      '최고 티어(명예의 전당) 달성 완료!',
    );
  });

  it('라이벌 예측 API 실패 시 카드 없이 리더보드 본문이 유지된다', () => {
    setupLeaderboard({
      statusCode: 500,
      body: { success: false, message: 'Internal Server Error' },
    });

    cy.wait('@getRivalPromotion');
    cy.get('[data-testid="leaderboard-rival-promotion-card"]').should('not.exist');
    cy.contains('한화스타').should('be.visible');
  });
});
