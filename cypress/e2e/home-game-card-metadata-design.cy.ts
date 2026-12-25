/// <reference types="cypress" />

import { outsideBox, splitWords } from '../support/clippedControls';

// Only the cells that catch a defect the others miss (docs/design-integrity-escape-analysis.md §21-2).
const cells = [
  { width: 320, height: 844, rootFontSize: 32, theme: 'dark' },
  { width: 390, height: 844, rootFontSize: 16, theme: 'light' },
  { width: 1280, height: 900, rootFontSize: 32, theme: 'light' },
] as const;
const selectedDate = '2099-04-02';
const syntheticStadium = 'SYNTHETICSTADIUMNAMEWITHOUTSPACESABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const syntheticLeague = '합성 리그';
const mobileMetadata = `${syntheticStadium} · ${syntheticLeague}`;
const syntheticGame = {
  gameId: 'SYNTHETIC_HOME_METADATA_LAYOUT_ONLY',
  gameDate: selectedDate,
  sourceDate: selectedDate,
  time: '18:30',
  stadium: syntheticStadium,
  gameStatus: 'SCHEDULED',
  gameStatusKr: '합성 UI 일정',
  leagueType: 'REGULAR',
  leagueBadge: syntheticLeague,
  homeTeam: 'SYNTH_HOME',
  homeTeamFull: '합성 홈 팀',
  awayTeam: 'SYNTH_AWAY',
  awayTeamFull: '합성 원정 팀',
  homeScore: undefined,
  awayScore: undefined,
  winner: undefined,
  gameInfo: '합성 레이아웃 전용 fixture',
};
const syntheticCompletedGame = {
  ...syntheticGame,
  gameId: 'SYNTHETIC_HOME_COMPLETED_SCORE_LAYOUT_ONLY',
  time: '20:45',
  gameStatus: 'COMPLETED',
  gameStatusKr: '합성 경기 종료',
  homeScore: 2,
  awayScore: 3,
  winner: '합성 원정 팀',
};

describe('Home game-card location metadata layout', () => {
  for (const { rootFontSize, theme, ...viewport } of cells) {
    it(`${viewport.width}px / ${rootFontSize}px / ${theme}`, () => {
      const id = `${viewport.width}-${rootFontSize}-${theme}`;
      const origin = new URL(String(Cypress.config('baseUrl'))).origin;
      const findings: string[] = [];
      const unexpectedReads: string[] = [];
      const writes: string[] = [];
      const foreignBlocked: string[] = [];
      const expectedForeignBlocked: string[] = [];
      let finished = false;
      const observations: Array<Record<string, unknown>> = [];
      const persist = () => cy.then(() => cy.writeFile(
        `${Cypress.config('screenshotsFolder')}/home-game-card-metadata-${id}.json`,
        {
          viewport,
          rootFontSize,
          theme,
          foreignBlocked,
          expectedForeignBlocked,
          unexpectedReads,
          writes,
          findings,
          observations,
          finished,
        },
      ));

      cy.intercept('**', (req) => {
        const url = new URL(req.url);
        if (url.origin !== origin) {
          const blockedUrl = `${url.origin}${url.pathname}`;
          foreignBlocked.push(blockedUrl);
          if (url.origin === 'https://cdn.jsdelivr.net'
            && url.pathname === '/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css') {
            expectedForeignBlocked.push(blockedUrl);
          }
          return req.reply({ forceNetworkError: true, log: false });
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
          writes.push(`${req.method} ${url.pathname}`);
          return req.reply({ statusCode: 401, body: { code: 'SYNTHETIC_BLOCKED_WRITE' } });
        }
        const apiPath = url.pathname.replace(/\/+$/, '');
        if (apiPath === '/api/auth/mypage') {
          return req.reply({ statusCode: 401, body: { success: false, code: 'UNAUTHORIZED' } });
        }
        if (apiPath === '/api/home/bootstrap') {
          req.alias = 'homeBootstrap';
          return req.reply({
            statusCode: 200,
            body: {
              selectedDate,
              leagueStartDates: { regularSeasonStart: '2099-01-01' },
              navigation: { hasPrev: false, hasNext: false, prevGameDate: null, nextGameDate: null },
              games: [syntheticGame, syntheticCompletedGame],
              scheduledGamesWindow: [syntheticGame],
            },
          });
        }
        if (apiPath === '/api/home/widgets') {
          req.alias = 'homeWidgets';
          return req.reply({
            statusCode: 200,
            body: {
              hotCheerPosts: [],
              featuredMates: [],
              rankingSnapshot: { rankingSeasonYear: 2099, rankingSourceMessage: '합성 UI fixture', isOffSeason: false, rankings: [] },
            },
          });
        }
        if (apiPath === '/api/home/navigation') {
          return req.reply({
            statusCode: 200,
            body: {
              resolvedDate: selectedDate,
              prevGameDate: null,
              nextGameDate: null,
              hasPrev: false,
              hasNext: false,
            },
          });
        }
        if (apiPath.startsWith('/api/')) {
          unexpectedReads.push(`${req.method} ${url.pathname}`);
          return req.reply({ statusCode: 503, body: { code: 'SYNTHETIC_UNMOCKED_API' } });
        }
        return req.continue();
      });

      cy.viewport(viewport.width, viewport.height);
      cy.visit('/home', {
        onBeforeLoad(win) {
          win.localStorage.clear();
          win.sessionStorage.clear();
          win.localStorage.setItem('kbo-theme', theme);
          win.document.documentElement.style.fontSize = `${rootFontSize}px`;
          win.document.documentElement.style.scrollBehavior = 'auto';
        },
      });
      cy.wait('@homeBootstrap');
      cy.wait('@homeWidgets');
      cy.get('[data-testid="home-game-card"]').should('have.length', 2);
      cy.get(`[data-testid="home-game-card"][data-game-id="${syntheticGame.gameId}"]`).should('be.visible');
      cy.get(`[data-testid="home-game-card"][data-game-id="${syntheticCompletedGame.gameId}"]`).should('be.visible');
      cy.document().then((doc) => doc.fonts.ready);

      cy.get(`[data-testid="home-game-card"][data-game-id="${syntheticGame.gameId}"]`).then(($cards) => {
        const card = $cards[0];
        const doc = card.ownerDocument;
        const appliedDarkTheme = doc.documentElement.classList.contains('dark');
        observations.push({ state: 'theme', requested: theme, appliedDarkTheme });
        if (appliedDarkTheme !== (theme === 'dark')) {
          findings.push('requested color theme was not applied');
        }
        const visibleLocation = Array.from(card.querySelectorAll<HTMLElement>('span'))
          .find((element) => element.textContent?.trim() === (viewport.width < 1024 ? mobileMetadata : syntheticStadium)
            && doc.defaultView!.getComputedStyle(element).display !== 'none');

        expect(visibleLocation, 'visible location metadata span').not.to.equal(undefined);
        if (!visibleLocation) return;

        cy.wrap(visibleLocation).then(() => {
          const win = doc.defaultView!;
          const currentBox = visibleLocation.getBoundingClientRect();
          const targetTop = win.scrollY + currentBox.top - (win.innerHeight - currentBox.height) / 2;
          win.scrollTo(win.scrollX, targetTop);
        }).then(() => {
          const box = visibleLocation.getBoundingClientRect();
          const style = doc.defaultView!.getComputedStyle(visibleLocation);
          const range = doc.createRange();
          range.selectNodeContents(visibleLocation);
          const textRects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
          const outside = textRects.some((rect) => rect.left < box.left - 1 || rect.right > box.right + 1);
          const measurement = {
            text: visibleLocation.textContent?.trim(),
            width: visibleLocation.clientWidth,
            scrollWidth: visibleLocation.scrollWidth,
            height: visibleLocation.clientHeight,
            scrollHeight: visibleLocation.scrollHeight,
            whiteSpace: style.whiteSpace,
            textOverflow: style.textOverflow,
            top: box.top,
            bottom: box.bottom,
            outside,
          };
          observations.push({ state: 'visible-location', ...measurement });
          if (visibleLocation.scrollWidth > visibleLocation.clientWidth + 1
            || visibleLocation.scrollHeight > visibleLocation.clientHeight + 1
            || style.textOverflow === 'ellipsis'
            || outside
            || box.top < 100
            || box.bottom > doc.defaultView!.innerHeight - 80) {
            findings.push('location metadata is clipped or covered by a fixed navigation bar');
          }

          const action = card.querySelector<HTMLElement>('[role="button"]');
          const accessibleName = action?.getAttribute('aria-label') ?? '';
          observations.push({ state: 'accessible-name', accessibleName });
          if (!action) {
            findings.push('selectable game card action is missing');
          } else {
            const expectedAccessibleParts = [
              '18:30',
              '합성 원정 팀',
              '합성 홈 팀',
              syntheticStadium,
              syntheticLeague,
            ];
            if (expectedAccessibleParts.some((part) => !accessibleName.includes(part))) {
              findings.push('accessible name omits visible game metadata');
            }
          }

          if (Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth) > doc.documentElement.clientWidth + 1) {
            findings.push('document horizontal overflow');
          }
        });
      });

      cy.get(`[data-testid="home-game-card"][data-game-id="${syntheticCompletedGame.gameId}"]`).then(($cards) => {
        const card = $cards[0];
        const action = card.querySelector<HTMLElement>('[role="button"]');
        const accessibleName = action?.getAttribute('aria-label') ?? '';
        observations.push({ state: 'completed-accessible-name', accessibleName, hasAction: Boolean(action) });
        if (!action) findings.push('completed game card action is missing');
        for (const part of [
          '20:45',
          '합성 원정 팀 3 승',
          '합성 홈 팀 2 패',
          syntheticStadium,
          syntheticLeague,
          '합성 경기 종료',
          '결과 보기',
        ]) {
          if (!accessibleName.includes(part)) findings.push(`completed card accessible name omits ${part}`);
        }
      });

      cy.get('[data-testid="home-game-card"]').should(($cards) => {
        $cards.each((_, card) => {
          const win = card.ownerDocument.defaultView!;
          const bounds = card.getBoundingClientRect();
          expect(bounds.left >= -1 && bounds.right <= card.ownerDocument.documentElement.clientWidth + 1, 'card inside the screen').to.equal(true);
          for (const name of ['합성 원정 팀', '합성 홈 팀']) {
            const shown = Array.from(card.querySelectorAll<HTMLElement>('p'))
              .filter((text) => text.textContent?.trim() === name && text.getClientRects().length > 0);
            expect(shown, `${name} is shown once`).to.have.length(1);
            expect(shown[0].scrollWidth, `${name} is not shortened`).to.be.at.most(shown[0].clientWidth + 1);
            expect(splitWords(shown[0]), `${name} words split across lines`).to.deep.equal([]);
          }
          expect(outsideBox(card, 'p, span, img'), 'outside the card').to.deep.equal([]);
          card.querySelectorAll<HTMLElement>('[class*="h-9"][class*="w-9"], [class*="h-10"][class*="w-10"]').forEach((logo) => {
            const box = logo.getBoundingClientRect();
            if (!box.width || win.getComputedStyle(logo).visibility === 'hidden') return;
            expect(Math.abs(box.width - box.height), 'team logo stays round').to.be.at.most(1);
          });
        });
      });

      cy.screenshot(`home-game-card-metadata-${id}`, { capture: 'viewport' });
      cy.then(() => { finished = true; });
      persist();
      cy.then(() => {
        const unexpectedOffOrigin = foreignBlocked.filter((url) => !expectedForeignBlocked.includes(url));
        expect(writes).to.deep.equal([]);
        expect(unexpectedReads).to.deep.equal([]);
        expect(unexpectedOffOrigin, 'unexpected blocked off-origin requests').to.deep.equal([]);
      });
      cy.then(() => expect(findings, 'Home location metadata findings').to.deep.equal([]));
    });
  }
});
