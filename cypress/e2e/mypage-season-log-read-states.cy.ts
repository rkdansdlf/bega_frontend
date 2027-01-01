/// <reference types="cypress" />

import { seedCypressAuthState, toAuthApiUser } from '../support/auth';
import { withoutServiceWorker } from '../support/requestIsolation';

type Read = 'fail' | 'records' | 'none';

describe('My Page season log read states', () => {
  withoutServiceWorker();

  const viewer = {
    id: 990121, email: 'season-log@example.invalid', name: '합성 작성자', handle: 'synthetic_season_viewer',
    role: 'ROLE_USER', favoriteTeam: null, profileImageUrl: null, hasPassword: true,
  };
  // Fictional records only: 2 wins, 1 draw and 1 loss.
  const entries = (['WIN', 'WIN', 'DRAW', 'LOSE'] as const).map((winningName, index) => ({
    id: 990700 + index, date: `2026-05-0${index + 1}`, type: 'attended', emoji: 'SYNTHETIC', emojiName: '최고', winningName,
    gameId: 990800 + index, memo: '합성 UI 기록', photos: [], team: 'SYNTH_TEAM', stadium: 'SYNTH_STADIUM', gameScope: 'home',
  }));
  const statisticsFor = (records: typeof entries) => ({
    totalCount: records.length,
    totalWins: records.filter((entry) => entry.winningName === 'WIN').length,
    totalDraws: records.filter((entry) => entry.winningName === 'DRAW').length,
    totalLosses: records.filter((entry) => entry.winningName === 'LOSE').length,
    winRate: records.length ? 50 : 0,
    scheduledCount: 0, stadiumVisitCounts: {}, monthlyVisitCounts: {}, opponentWinRates: {}, dayOfWeekStats: {}, earnedBadges: [],
  });

  const failure = '[data-testid="mypage-season-log-error"]';
  const retry = `${failure} button`;
  const heatmap = '[data-testid="mypage-season-heatmap"]';
  const summary = '.mypage-season-head p';
  const emptyCopy = '조건에 맞는 직관 기록이 없습니다';
  const read: { entries: Read; statistics: Read } = { entries: 'records', statistics: 'records' };
  let counts = { entries: 0, statistics: 0 };
  let hold: Promise<void> | null = null;

  beforeEach(() => {
    counts = { entries: 0, statistics: 0 };
    hold = null;
    cy.intercept('**/api/**', { statusCode: 503, body: {} });
    cy.intercept('GET', '**/api/auth/mypage', { body: { success: true, data: toAuthApiUser(viewer) } });
    cy.intercept('GET', '**/api/users/me/follow-counts', { body: { followerCount: 0, followingCount: 0 } });
    cy.intercept('GET', '**/api/dm/**', { body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/dm/unread-summary', { body: { success: true, data: { unreadRoomCount: 0, totalRoomCount: 0 } } });
    cy.intercept('GET', '**/api/chat/my/unread-counts', { body: { success: true, data: 0 } });
    cy.intercept('GET', '**/api/notifications/my', { body: [] });
    cy.intercept('GET', '**/api/notifications/my/unread-count', { body: 0 });
    for (const endpoint of ['entries', 'statistics'] as const) {
      cy.intercept('GET', `**/api/diary/${endpoint}`, async (req) => {
        counts[endpoint] += 1;
        const state = read[endpoint];
        if (endpoint === 'entries' && hold) await hold;
        if (state === 'fail') return req.reply({ statusCode: 503, body: { message: '합성 조회 실패' } });
        const records = state === 'records' ? entries : [];
        return req.reply({ body: endpoint === 'entries' ? records : statisticsFor(records) });
      });
    }
  });

  const visit = (cell: { width: number; font: number; theme: 'light' | 'dark' }) => {
    cy.viewport(cell.width, cell.width === 1280 ? 900 : 844);
    cy.visit('/mypage', {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
        seedCypressAuthState(win, viewer, undefined, { theme: cell.theme });
        win.document.documentElement.style.fontSize = `${cell.font}px`;
      },
    });
  };
  const summaryReads = (text: string) => cy.get(summary).should(($p) => {
    expect($p.text().replace(/\s+/g, ' ').trim()).to.equal(text);
  });
  const assertReadError = () => {
    cy.contains(`${failure} [class*="empty-title"]`, '직관 기록을 불러오지 못했어요').should('exist');
    cy.get(failure).should('have.attr', 'role', 'alert');
    // Nothing on the screen may claim an empty season.
    cy.get(summary).should('not.exist');
    cy.get(heatmap).should('not.exist');
    cy.contains(emptyCopy).should('not.exist');
    cy.get('[data-screen-label="시즌 로그"]').invoke('text').should('not.match', /\d/);
  };

  for (const cell of [
    { width: 320, font: 32, theme: 'light' },
    { width: 1280, font: 16, theme: 'dark' },
  ] as const) {
    it(`says the records could not be read and recovers in place at ${cell.width}px / ${cell.font}px / ${cell.theme}`, () => {
      cy.then(() => { read.entries = 'fail'; read.statistics = 'fail'; });
      visit(cell);
      assertReadError();
      cy.get('[data-testid="mypage-season-write-cta"]').should('exist');
      cy.document().should((doc) => {
        expect(doc.documentElement.scrollWidth, 'page width').to.be.at.most(doc.documentElement.clientWidth);
      });
      cy.get(failure).then(($el) => $el[0].scrollIntoView({ block: 'center', behavior: 'instant' }));
      cy.get(retry).should(($button) => {
        const rect = $button[0].getBoundingClientRect();
        expect(Math.min(rect.width, rect.height), 'retry target').to.be.at.least(43.99);
        const hit = $button[0].ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        expect(hit === $button[0] || $button[0].contains(hit), 'retry reachable').to.equal(true);
      });
      cy.screenshot(`season-log-error-${cell.width}`, { capture: 'viewport' });

      // A retry that fails again keeps the message, the button and its focus.
      cy.then(() => { counts = { entries: 0, statistics: 0 }; });
      cy.get(retry).focus().click();
      cy.get(retry).should('have.text', '불러오는 중...').and('have.focus');
      cy.get(retry, { timeout: 15000 }).should('have.text', '다시 시도').and('have.focus');
      cy.then(() => {
        expect(counts.entries, 'entry reads on retry').to.be.greaterThan(0);
        expect(counts.statistics, 'statistics reads on retry').to.be.greaterThan(0);
      });
      assertReadError();

      cy.then(() => { read.entries = 'records'; read.statistics = 'records'; });
      cy.get(retry).click();
      summaryReads('전체 직관 기록 4회 · 2승 1무 1패 · 승률 50%');
      cy.get(failure).should('not.exist');
      cy.get(`${heatmap} [data-testid="mypage-season-heatmap-cell"]`).should('have.length', 4);
      cy.contains('h1', '2026 시즌 로그').should('have.focus').and(($heading) => {
        const rect = $heading[0].getBoundingClientRect();
        const hit = $heading[0].ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        expect(hit === $heading[0], 'focused heading is on screen and uncovered').to.equal(true);
      });
      cy.screenshot(`season-log-recovered-${cell.width}`, { capture: 'viewport' });
    });
  }

  const desktop = { width: 1280, font: 16, theme: 'light' } as const;

  it('counts from the records when only the statistics read fails', () => {
    cy.then(() => { read.entries = 'records'; read.statistics = 'fail'; });
    visit(desktop);
    summaryReads('전체 직관 기록 4회 · 2승 1무 1패 · 승률 50%');
    cy.get(failure).should('not.exist');
  });

  it('reports the failure when only the record read fails', () => {
    cy.then(() => { read.entries = 'fail'; read.statistics = 'records'; });
    visit(desktop);
    assertReadError();
  });

  it('keeps loading until the records arrive instead of showing an empty season', () => {
    let release!: () => void;
    cy.then(() => {
      read.entries = 'records'; read.statistics = 'records';
      hold = new Promise<void>((resolve) => { release = resolve; });
    });
    visit(desktop);
    cy.get('[aria-label="시즌 로그 로딩"]').should('exist');
    cy.wrap(counts).should((value) => expect(value.statistics).to.be.greaterThan(0));
    cy.wait(1000);
    cy.get('[aria-label="시즌 로그 로딩"]').should('exist');
    cy.contains(emptyCopy).should('not.exist');
    cy.then(() => release());
    summaryReads('전체 직관 기록 4회 · 2승 1무 1패 · 승률 50%');
  });

  it('still shows an honest zero when the viewer has no records', () => {
    cy.then(() => { read.entries = 'none'; read.statistics = 'none'; });
    visit(desktop);
    summaryReads('전체 직관 기록 0회 · 0승 0무 0패 · 승률 0%');
    cy.contains(emptyCopy).should('exist');
    cy.get(failure).should('not.exist');
  });
});
