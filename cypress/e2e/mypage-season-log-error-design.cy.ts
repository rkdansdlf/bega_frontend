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
const errorPanel = '[data-testid="mypage-season-log-error"]';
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
const summary = '전체 직관 기록 7회 · 7승 0무 0패 · 승률 100%';

const cells = [
  { width: 320, height: 844, font: 32, theme: 'dark' },
  { width: 1280, height: 900, font: 16, theme: 'light' },
] as const;

type Cell = (typeof cells)[number];

describe('MyPage season log and statistics read failures', () => {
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

  const checkLayout = (screenshot: string, { font, theme }: Cell, panel = errorPanel) => {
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

  const expectLoaded = () => {
    cy.get(errorPanel).should('not.exist');
    cy.get(`${section} .mypage-season-head p`).should('have.text', summary);
    cy.get(`${section} h1`).should('have.text', '2026 시즌 로그');
    cy.get(heatmap).should('be.visible');
    cy.get(entryCard).should('have.length', 2);
  };

  for (const cell of cells) {
    const id = `${cell.width}-${cell.font}`;

    it(`list failure shows an error, then retry loads it (${id})`, () => {
      failing.entries = true;
      open(cell);
      cy.get(errorPanel, { timeout: 20000 }).should('contain.text', '직관 기록을 불러오지 못했어요');
      cy.get(`${section} h1`).should('have.text', '시즌 로그');
      // The statistics did arrive, so they stay.
      cy.get(`${section} .mypage-season-head p`).should('have.text', summary);
      cy.get(heatmap).should('not.exist');
      cy.contains('직관 기록이 없습니다').should('not.exist');
      cy.contains('기록 0개').should('not.exist');
      checkLayout(`season-log-list-failure-${id}`, cell);

      cy.then(() => { failing.entries = false; });
      cy.get(errorPanel).contains('button', '다시 시도').click();
      cy.get(errorPanel).contains('button', '불러오는 중...').should('exist');
      expectLoaded();
      cy.then(() => expect(reads.statistics, 'retry reads only what failed').to.equal(1));
    });

    it(`statistics failure hides the summary, then retry loads it (${id})`, () => {
      failing.statistics = true;
      open(cell);
      cy.get(errorPanel, { timeout: 20000 }).should('contain.text', '시즌 요약을 불러오지 못했어요');
      cy.get(`${section} .mypage-season-head p`).should('not.exist');
      cy.get(section).should('not.contain.text', '승률').and('not.contain.text', '예정 0회');
      // The entries did arrive, so they stay.
      cy.get(heatmap).should('be.visible');
      cy.get(entryCard).should('have.length', 2);
      checkLayout(`season-log-statistics-failure-${id}`, cell);

      cy.then(() => { failing.statistics = false; });
      cy.get(errorPanel).contains('button', '다시 시도').click();
      cy.get(errorPanel).contains('button', '불러오는 중...').should('exist');
      cy.get(entryCard).should('have.length', 2);
      expectLoaded();
      cy.then(() => expect(reads.entries, 'retry reads only what failed').to.equal(1));
    });

    it(`the statistics view offers a retry that loads it (${id})`, () => {
      failing.statistics = true;
      open(cell, '/mypage?view=stats');
      cy.get(statsError, { timeout: 20000 }).should('contain.text', '통계를 불러오지 못했어요');
      checkLayout(`statistics-view-failure-${id}`, cell, statsError);

      cy.then(() => { failing.statistics = false; });
      cy.get(statsError).contains('button', '다시 시도').click();
      cy.get(statsError).contains('button', '불러오는 중...').should('exist');
      cy.get(statsError).should('not.exist');
      cy.get(`${statsSection} .mypage-season-stat-card`).should('have.length.at.least', 1);
    });
  }

  it('one panel covers both failures and stays when the retry fails too', () => {
    failing = { entries: true, statistics: true };
    open(cells[1]);
    cy.get(errorPanel, { timeout: 20000 }).should('have.length', 1).and('contain.text', '직관 기록을 불러오지 못했어요');
    cy.get(section).should('not.contain.text', '승률');
    cy.get(errorPanel).contains('button', '다시 시도').click();
    cy.get(errorPanel).contains('button', '불러오는 중...').should('exist');
    cy.get(errorPanel).contains('button', '다시 시도', { timeout: 20000 }).should('exist');
    // Each read makes one automatic retry.
    cy.then(() => expect(reads).to.deep.equal({ entries: 4, statistics: 4 }));
    cy.then(() => { failing = { entries: false, statistics: false }; });
    cy.get(errorPanel).contains('button', '다시 시도').click();
    expectLoaded();
  });

  it('a failed refetch keeps the data already loaded', () => {
    cy.clock(Date.UTC(2026, 5, 1), ['Date']);
    open(cells[1]);
    cy.get(entryCard, { timeout: 20000 }).should('have.length', 2);
    expectLoaded();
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
    expectLoaded();
  });
});
