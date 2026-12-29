// 통계 화면은 직관 기록이 있으면 시즌 리포트를 함께 요청한다. 가로채지 않으면
// 가짜 로그인 토큰이 401을 받아 로그아웃되므로 기본 응답을 둔다.
export const interceptDiarySeasonReport = () => {
  cy.intercept({ method: 'GET', pathname: '/api/diary/season-report' }, {
    statusCode: 200,
    body: {
      seasonYear: 2026,
      personaTitle: '승리 요정',
      personaTagline: '승률 66.7%의 탄탄한 직관 기운을 유지하고 있습니다.',
      totalCount: 3,
      totalWins: 2,
      totalLosses: 1,
      totalDraws: 0,
      winRate: 66.7,
      yearlyCount: 3,
      yearlyWins: 2,
      yearlyWinRate: 66.7,
      longestWinStreak: 2,
      currentWinStreak: 1,
      mostVisitedStadium: '잠실야구장',
      mostVisitedCount: 2,
      bestOpponent: null,
      luckyDay: null,
      happiestMonth: null,
      highlights: ['최애 구장: 잠실야구장 (2회 방문)'],
      earnedBadges: [],
      shareSummaryText: '[BEGA 2026 직관 리포트] 승리 요정',
    },
  }).as('getDiarySeasonReport');
};
