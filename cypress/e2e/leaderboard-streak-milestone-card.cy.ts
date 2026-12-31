/// <reference types="cypress" />

// 정상 표시는 leaderboard.cy.ts에서도 확인한다. 여기서는 카드의 상태별 표시를 검증한다.
describe('LeaderboardStreakMilestoneCard', () => {
  const card = '[data-testid="leaderboard-streak-milestone-card"]';

  // 백엔드 규칙: achieved는 최고 연승 기준, nextTarget은 현재 연승의 다음 목표
  const buildMilestones = (maxStreak: number, nextMilestoneTarget: number) =>
    [3, 5, 7, 10, 15, 20].map((targetStreak) => ({
      targetStreak,
      achieved: maxStreak >= targetStreak,
      nextTarget: targetStreak === nextMilestoneTarget,
    }));

  const visitLeaderboard = (response: { statusCode: number; body: unknown }) => {
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/me/streak-milestones' }, response)
      .as('getStreakMilestones');
    cy.visit('/leaderboard');
    cy.wait('@getStreakMilestones');
  };

  const assertBadge = (target: number, status: string) => {
    cy.contains(`${card} li`, new RegExp(`^${target}연승`)).should('have.text', `${target}연승${status}`);
  };

  beforeEach(() => {
    (cy as any).mockAPI();

    cy.intercept({ method: 'GET', pathname: '/api/leaderboard' }, {
      statusCode: 200,
      body: { content: [], totalPages: 1, totalElements: 0 },
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/me' }, {
      statusCode: 200,
      body: {
        handle: 'testuser',
        userName: 'TestUser',
        rank: 2,
        totalScore: 12350,
        seasonScore: 12350,
        monthlyScore: 0,
        weeklyScore: 0,
        level: 7,
        rankTitle: 'MINOR_LEAGUER',
        currentStreak: 4,
        maxStreak: 7,
        experiencePoints: 0,
        nextLevelExp: 100,
        accuracy: 0,
        totalPredictions: 0,
        correctPredictions: 0,
      },
    });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/hot-streaks' }, { statusCode: 200, body: [] });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/recent-scores' }, { statusCode: 200, body: [] });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/powerups' }, { statusCode: 200, body: {} });
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/powerups/active' }, { statusCode: 200, body: [] });
    // 이 스펙의 대상이 아닌 라이벌 카드는 숨긴다.
    cy.intercept({ method: 'GET', pathname: '/api/leaderboard/me/rival-promotion' }, {
      statusCode: 404,
      body: { success: false },
    });

    (cy as any).login('user');
  });

  it('현재·최고 연승, 진행률, 마일스톤 상태를 표시한다', () => {
    visitLeaderboard({
      statusCode: 200,
      body: {
        success: true,
        data: {
          currentStreak: 4,
          maxStreak: 7,
          nextMilestoneTarget: 5,
          remainingToNextMilestone: 1,
          progressPercent: 80,
          headline: '5연승까지 1번 더 맞히면 돼요.',
          milestones: buildMilestones(7, 5),
        },
      },
    });

    cy.get(card).scrollIntoView().should('be.visible');
    cy.get('[data-testid="leaderboard-streak-current"]').should('have.text', '현재 4연승 · 최고 7연승');
    cy.get('[data-testid="leaderboard-streak-milestone-headline"]')
      .should('have.text', '5연승까지 1번 더 맞히면 돼요.');
    cy.get(`${card} [role="progressbar"]`)
      .should('have.attr', 'aria-valuenow', '80')
      .and('have.attr', 'aria-label', '5연승 목표 진행률');
    assertBadge(3, '달성');
    assertBadge(5, '다시 도전 중');
    assertBadge(7, '달성');
    assertBadge(10, '미달성');
  });

  it('0연승이면 첫 도전 안내와 0% 진행률을 표시한다', () => {
    visitLeaderboard({
      statusCode: 200,
      body: {
        success: true,
        data: {
          currentStreak: 0,
          maxStreak: 0,
          nextMilestoneTarget: 3,
          remainingToNextMilestone: 3,
          progressPercent: 0,
          headline: '첫 적중으로 3연승 도전을 시작해 보세요.',
          milestones: buildMilestones(0, 3),
        },
      },
    });

    cy.get('[data-testid="leaderboard-streak-current"]').should('have.text', '현재 0연승 · 최고 0연승');
    cy.get('[data-testid="leaderboard-streak-milestone-headline"]')
      .should('have.text', '첫 적중으로 3연승 도전을 시작해 보세요.');
    cy.get(`${card} [role="progressbar"]`).should('have.attr', 'aria-valuenow', '0');
    assertBadge(3, '도전 중');
    assertBadge(5, '미달성');
  });

  it('API 500 오류면 카드를 숨기고 리더보드는 유지한다', () => {
    visitLeaderboard({
      statusCode: 500,
      body: { success: false, message: 'Internal Server Error' },
    });

    cy.contains('야구경기 예측 결과').should('be.visible');
    cy.get(card).should('not.exist');
  });
});
