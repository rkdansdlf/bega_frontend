/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';
import { seedCypressAuthState } from '../support/auth';

const user = {
  id: 124,
  email: 'season-log-error@example.invalid',
  name: 'Season Log Test',
  handle: 'season-log-test',
  favoriteTeam: null,
};

const section = 'section[data-screen-label="시즌 로그"]';
const seasonLogError = '[data-testid="mypage-season-log-error"]';
const seasonStatsError = '[data-testid="mypage-season-log-statistics-error"]';
const heatmap = '[data-testid="mypage-season-heatmap"]';
const entryCard = '.mypage-season-entry';
const statsSection = 'section[data-screen-label="나의 기록"]';
const statsError = `${statsSection} [role="alert"]`;

// Synthetic records, not real games. The statistics differ from the entry count on purpose, so numbers
// worked out from the list cannot pass for the numbers the server sent.
const entries = ['2026-05-02', '2026-05-09'].map((date, index) => ({
  id: 7100 + index,
  date,
  type: 'attended',
  emoji: '',
  emojiName: '최고',
  winningName: index === 0 ? 'WIN' : 'LOSE',
  gameId: 7200 + index,
  memo: `합성 기록 ${index + 1}`,
  photos: [],
  team: 'SYNTH_TEAM',
  stadium: 'SYNTH_STADIUM',
  gameScope: 'home',
}));
const scoped = (totalCount: number) => ({
  totalCount,
  totalWins: totalCount,
  totalLosses: 0,
  totalDraws: 0,
  winRate: totalCount ? 100 : 0,
  mostVisitedStadium: null,
  mostVisitedCount: 0,
  monthlyVisitCounts: {},
  stadiumVisitCounts: {},
  homeVisitCount: totalCount,
  awayVisitCount: 0,
  scheduledCount: 0,
  emojiCounts: {},
  opponentWinRates: {},
});
const statistics = {
  ...scoped(7),
  monthlyCount: 0,
  yearlyCount: 7,
  yearlyWins: 7,
  yearlyWinRate: 100,
  happiestMonth: null,
  happiestCount: 0,
  firstDiaryDate: '2026-05-02',
  cheerPostCount: 0,
  mateParticipationCount: 0,
  currentWinStreak: 0,
  longestWinStreak: 0,
  currentLossStreak: 0,
  bestOpponent: '',
  worstOpponent: '',
  dayOfWeekStats: {},
  luckyDay: '',
  earnedBadges: [],
  scopedStatistics: { all: scoped(7), home: scoped(7), away: scoped(0) },
};
// An older server sends no mood counts; the app then counts them from the entries.
const withoutMoods = (key: string, value: unknown) => (key === 'emojiCounts' ? undefined : value);
const summary = '전체 직관 기록 7회 · 7승 0무 0패 · 승률 100%';
const summaryFromEntries = '전체 직관 기록 2회 · 1승 0무 1패 · 승률 50%';

const cells = [
  { width: 320, height: 844, font: 32, theme: 'dark' },
  { width: 1280, height: 900, font: 16, theme: 'light' },
] as const;

type Cell = (typeof cells)[number];

describe('MyPage statistics read states', () => {
  let failing: { entries: boolean; statistics: boolean };
  let reads: { entries: number; statistics: number };

  beforeEach(() => {
    const base = new URL(String(Cypress.config('baseUrl')));
    expect(base.hostname).to.eq('127.0.0.1');
    failing = { entries: false, statistics: false };
    reads = { entries: 0, statistics: 0 };
    cy.intercept({ url: '**', middleware: true }, (request) => {
      if (new URL(request.url).origin !== base.origin) request.reply({ statusCode: 204, log: false });
    });
    cy.intercept({ pathname: /^\/api(?:\/|$)/ }, {
      statusCode: 503,
      body: { code: 'TEST_ONLY_UNMOCKED_REQUEST' },
      log: false,
    });
    cy.mockAPI();
    cy.intercept('GET', '**/api/auth/mypage*', {
      body: { success: true, data: { ...user, role: 'ROLE_USER', hasPassword: true } },
    });
    for (const endpoint of ['entries', 'statistics'] as const) {
      cy.intercept({ method: 'GET', pathname: `/api/diary/${endpoint}` }, (request) => {
        reads[endpoint] += 1;
        request.reply(failing[endpoint]
          ? { statusCode: 503, body: { code: 'LOCAL_QA_FAILURE' }, delay: 300 }
          : { body: endpoint === 'entries' ? entries : statistics, delay: 300 });
      });
    }
  });

  const open = ({ width, height, font, theme }: Cell, path = '/mypage') => {
    cy.viewport(width, height);
    cy.visit(path, {
      onBeforeLoad(win) {
        seedCypressAuthState(win, user, undefined, { theme });
        win.document.documentElement.style.fontSize = `${font}px`;
      },
    });
  };

  const checkLayout = (screenshot: string, { font, theme }: Cell, panel = statsError) => {
    cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
    cy.get(panel).then(($panel) => $panel[0].scrollIntoView({ block: 'center', behavior: 'instant' }));
    cy.get(panel).should(($panel) => {
      const doc = $panel[0].ownerDocument;
      expect(doc.defaultView!.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
      expect(doc.documentElement.scrollWidth, 'no sideways scroll').to.be.at.most(doc.defaultView!.innerWidth);
      expect(readabilityFindings($panel[0]), 'error guidance is readable').to.deep.equal([]);
      const button = $panel.find('button')[0];
      const rect = button.getBoundingClientRect();
      const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      expect(button.contains(hit), 'retry is not covered').to.equal(true);
    });
    cy.screenshot(screenshot, { capture: 'viewport' });
  };

  const expectSeasonLog = () => {
    cy.get(seasonLogError).should('not.exist');
    cy.get(seasonStatsError).should('not.exist');
    cy.get(`${section} .mypage-season-head p`).should('have.text', summary);
    cy.get(`${section} h1`).should('have.text', '2026 시즌 로그');
    cy.get(heatmap).should('be.visible');
    cy.get(entryCard).should('have.length', 2);
  };

  for (const cell of cells) {
    const id = `${cell.width}-${cell.font}`;

    it(`the statistics view offers a retry that loads it (${id})`, () => {
      failing.statistics = true;
      open(cell, '/mypage?view=stats');
      cy.get(statsError, { timeout: 20000 }).should('contain.text', '통계를 불러오지 못했어요');
      checkLayout(`statistics-view-failure-${id}`, cell);

      cy.then(() => { failing.statistics = false; });
      cy.get(statsError).contains('button', '다시 시도').click();
      cy.get(statsError).contains('button', '불러오는 중...').should('exist');
      cy.get(statsError).should('not.exist');
      cy.get(`${statsSection} .mypage-season-stat-card`).should('have.length.at.least', 1);
    });

    it(`the statistics view does not guess the year or moods when only the list fails (${id})`, () => {
      failing.entries = true;
      cy.intercept({ method: 'GET', pathname: '/api/diary/statistics' }, {
        body: JSON.parse(JSON.stringify(statistics, withoutMoods)),
      });
      open(cell, '/mypage?view=stats');
      cy.contains(statsError, '기분 기록을 불러오지 못했어요', { timeout: 20000 }).should('exist');
      cy.get(`${statsSection} .mypage-season-head p`).should('have.text', '시즌 직관 데이터 분석');
      cy.get(`${statsSection} [data-testid="mypage-monthly-visit-bars"]`)
        .should('have.attr', 'aria-label').and('match', /^시즌 월별 직관 횟수/);
      cy.contains('기분 분석 데이터가 아직 없습니다').should('not.exist');
      checkLayout(`statistics-view-list-failure-${id}`, cell);

      cy.then(() => { failing.entries = false; });
      cy.get(statsError).contains('button', '다시 시도').click();
      cy.get(statsError).contains('button', '불러오는 중...').should('exist');
      cy.get(statsError).should('not.exist');
      cy.get(`${statsSection} .mypage-season-head p`).should('have.text', '2026 시즌 직관 데이터 분석');
      cy.contains(`${statsSection} .mypage-season-list-row`, '최고').should('contain.text', '2회');
    });

    it(`the season log keeps counting from the records and offers a statistics retry (${id})`, () => {
      failing.statistics = true;
      open(cell);
      cy.get(seasonStatsError, { timeout: 20000 })
        .should('have.attr', 'role', 'alert')
        .and('contain.text', '시즌 통계를 불러오지 못했어요');
      cy.get(`${section} .mypage-season-head p`).should('have.text', summaryFromEntries);
      cy.get(entryCard).should('have.length', 2);
      checkLayout(`season-log-statistics-failure-${id}`, cell, seasonStatsError);

      // A retry that fails again keeps the screen, the button and its focus.
      cy.get(`${seasonStatsError} button`).focus().click();
      cy.get(`${seasonStatsError} button`).should('have.text', '불러오는 중...').and('have.focus');
      cy.get(heatmap).should('exist');
      cy.get(`${seasonStatsError} button`, { timeout: 20000 }).should('have.text', '다시 시도').and('have.focus');

      cy.then(() => { failing.statistics = false; reads.entries = 0; });
      cy.get(`${seasonStatsError} button`).click();
      cy.contains(`${section} h1`, '2026 시즌 로그').should('have.focus');
      expectSeasonLog();
      cy.then(() => expect(reads.entries, 'records are not read again').to.equal(0));
    });
  }

  it('a failed refetch keeps the data already loaded', () => {
    cy.clock(Date.UTC(2026, 5, 1), ['Date']);
    open(cells[1]);
    cy.get(entryCard, { timeout: 20000 }).should('have.length', 2);
    expectSeasonLog();
    cy.then(() => { failing = { entries: true, statistics: true }; });
    // Past both stale times, so coming back to the view reads again.
    cy.tick(6 * 60 * 1000);
    cy.contains('.mypage-season-nav button', '나의 기록').click();
    cy.contains('통계를 불러오는데 실패했습니다.', { timeout: 20000 }).should('exist');
    cy.get(statsError).should('not.exist');
    cy.get(`${statsSection} .mypage-season-stat-card`).should('have.length.at.least', 1);
    cy.contains('.mypage-season-nav button', '시즌 로그').click();
    cy.wrap(null, { timeout: 20000 }).should(() => {
      expect(reads.entries, 'list was read again and retried').to.be.at.least(3);
      expect(reads.statistics, 'statistics were read again and retried').to.be.at.least(3);
    });
    cy.contains('통계를 불러오는데 실패했습니다.', { timeout: 20000 }).should('exist');
    expectSeasonLog();
  });
});
