/// <reference types="cypress" />

import { getHomeAuthRequestTraces, visitHomePage } from '../support/homePage';

const getHomeChunkResourceCounts = (win: Window) => {
  const resourceEntries = win.performance.getEntriesByType('resource');
  const countChunkLoads = (chunkName: string) => (
    resourceEntries.filter((entry) => entry.name.includes(chunkName)).length
  );

  return {
    secondaryPanels: countChunkLoads('/HomeSecondaryPanels.tsx') + countChunkLoads('HomeSecondaryPanels-'),
    welcomeGuide: countChunkLoads('/WelcomeGuide.tsx') + countChunkLoads('WelcomeGuide-'),
    calendar: countChunkLoads('/ui/calendar.tsx') + countChunkLoads('calendar-'),
  };
};

describe('Home secondary panels deferred loading', () => {
  const selectedDate = '2026-03-16';

  let bootstrapGate: Promise<void>;
  let widgetsGate: Promise<void>;
  let releaseBootstrap = () => {};
  let releaseWidgets = () => {};

  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.mockAPI();

    bootstrapGate = new Promise<void>((resolve) => { releaseBootstrap = resolve; });
    widgetsGate = new Promise<void>((resolve) => { releaseWidgets = resolve; });

    cy.intercept('GET', '**/api/home/bootstrap*', (req) => bootstrapGate.then(() => req.reply({
      statusCode: 200,
      body: {
        selectedDate,
        leagueStartDates: {
          regularSeasonStart: '2026-03-22',
          postseasonStart: '2026-10-06',
          koreanSeriesStart: '2026-10-26',
        },
        navigation: {
          hasPrev: true,
          hasNext: true,
          prevGameDate: '2026-03-15',
          nextGameDate: '2026-03-17',
        },
        games: [],
        scheduledGamesWindow: [],
      },
    }))).as('getHomeBootstrapDeferred');

    cy.intercept('GET', '**/api/home/widgets*', (req) => widgetsGate.then(() => req.reply({
      statusCode: 200,
      body: {
        hotCheerPosts: [],
        featuredMates: [],
        rankingSnapshot: {
          rankingSeasonYear: 2025,
          rankingSourceMessage: '2025 시즌 순위 데이터',
          isOffSeason: false,
          rankings: [],
        },
      },
    }))).as('getHomeWidgetsDeferred');
  });

  it('keeps secondary panels out of the initial shell and mounts them after idle work', { defaultCommandTimeout: 30000 }, () => {
    visitHomePage({
      path: '/home',
      authenticated: false,
      resetStorage: true,
    });

    // Until the matches arrive, the panels below them are neither downloaded nor mounted.
    cy.contains('KBO LEAGUE', { timeout: 10000 }).should('be.visible');
    // Longer than the 1.8s the app waits after the matches.
    cy.wait(3000);
    cy.window().then((win) => {
      expect(getHomeChunkResourceCounts(win).secondaryPanels, 'panels chunk before the matches').to.eq(0);
    });
    cy.get('[data-testid="home-secondary-panels"]', { timeout: 0 }).should('not.exist');
    cy.then(() => releaseBootstrap());
    cy.wait('@getHomeBootstrapDeferred');
    cy.get('@getMe.all').should('have.length', 0);
    getHomeAuthRequestTraces().should('deep.equal', []);

    cy.window().then((win) => {
      const chunkCounts = getHomeChunkResourceCounts(win);
      expect(chunkCounts.secondaryPanels).to.be.at.most(1);
      expect(chunkCounts.welcomeGuide).to.eq(0);
      expect(chunkCounts.calendar).to.eq(0);
    });

    // The widgets are still held back: the panels hold their place without claiming to be empty.
    // The "more" button is not in the placeholder, so the real panels are up.
    cy.get('[data-testid="home-secondary-mate-more"]').should('be.visible');
    cy.contains('직관 메이트 찾기').should('be.visible');
    cy.contains(/모집 중인 팟이\s*없습니다/, { timeout: 5000 }).should('not.exist');
    cy.then(() => releaseWidgets());
    cy.wait('@getHomeWidgetsDeferred');
    cy.contains('직관 메이트 찾기', { timeout: 5000 }).should('be.visible');
    cy.contains('팀 순위').should('be.visible');
    cy.contains(/모집 중인 팟이\s*없습니다/).should('be.visible');

    cy.window().then((win) => {
      const chunkCounts = getHomeChunkResourceCounts(win);
      expect(chunkCounts.secondaryPanels).to.be.greaterThan(0);
    });
  });
});
