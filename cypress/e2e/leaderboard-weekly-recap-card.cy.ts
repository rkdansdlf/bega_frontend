/// <reference types="cypress" />

import type { CyHttpMessages } from 'cypress/types/net-stubbing';
import { seedCypressAuthState } from '../support/auth';

describe('Leaderboard weekly prediction recap card', () => {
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

  const baseRecap = (days: number, overrides: Record<string, unknown> = {}) => ({
    periodDays: days,
    periodStart: days === 14 ? '2026-04-01' : '2026-04-08',
    periodEnd: '2026-04-14',
    periodScore: days === 14 ? 620 : 350,
    currentTotalScore: 12350,
    estimatedWeeklyRank: 2,
    estimatedTotalRank: 4,
    estimatedRankGain: days === 14 ? 5 : 3,
    correctPredictionCount: days === 14 ? 11 : 6,
    upsetBonusCount: days === 14 ? 2 : 1,
    perfectDayCount: 1,
    streakBonusCount: days === 14 ? 3 : 2,
    currentStreak: 3,
    maxStreak: 6,
    overallAccuracyPercent: 68.5,
    topEventLabel: '퍼펙트 데이',
    headline:
      days === 14
        ? '최근 14일간 퍼펙트 데이 달성! +620점으로 상승세입니다.'
        : '최근 7일간 퍼펙트 데이 달성! +350점으로 상승세입니다.',
    ...overrides,
  });

  const setupLeaderboard = (handler: (req: CyHttpMessages.IncomingHttpRequest) => void) => {
    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: { success: true, data: testUser },
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard' }, {
      statusCode: 200,
      body: { content: [], totalPages: 1, totalElements: 0 },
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
    cy.intercept('GET', '**/api/leaderboard/me/weekly-recap*', handler).as('getWeeklyRecap');

    cy.visit('/leaderboard', {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser, 'weekly-recap-e2e-token');
      },
    });
  };

  it('기본 7일 리캡을 표시하고 최근 14일 전환 시 재조회해 지표를 갱신한다', () => {
    setupLeaderboard((req) => {
      const days = Number(req.query.days ?? 7);
      // The first request can repeat, so wait by period instead of by request order.
      req.alias = `recap${days}`;
      req.reply({
        statusCode: 200,
        body: { success: true, data: baseRecap(days) },
      });
    });

    cy.wait('@recap7');
    cy.get('[data-testid="leaderboard-weekly-recap-card"]')
      .should('be.visible')
      .and('contain.text', '최근 7일간 퍼펙트 데이 달성! +350점으로 상승세입니다.')
      .and('contain.text', '3연승');

    cy.contains('button', '최근 14일').click();
    cy.wait('@recap14');
    cy.get('[data-testid="leaderboard-weekly-recap-card"]')
      .should('contain.text', '최근 14일간 퍼펙트 데이 달성! +620점으로 상승세입니다.');
  });

  it('순위 변동이 없으면 순위 유지 배지를 표시한다', () => {
    setupLeaderboard((req) => {
      req.reply({
        statusCode: 200,
        body: { success: true, data: baseRecap(7, { estimatedRankGain: 0 }) },
      });
    });

    cy.wait('@getWeeklyRecap');
    cy.get('[data-testid="leaderboard-weekly-recap-card"]')
      .should('be.visible')
      .and('contain.text', '순위 유지');
  });

  it('주간 리캡 API 실패 시 카드가 표시되지 않는다', () => {
    setupLeaderboard((req) => {
      req.reply({
        statusCode: 500,
        body: { success: false, message: 'Internal Server Error' },
      });
    });

    cy.wait('@getWeeklyRecap');
    cy.get('[data-testid="leaderboard-weekly-recap-card"]').should('not.exist');
  });
});
