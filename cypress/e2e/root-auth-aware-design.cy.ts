/// <reference types="cypress" />

import { outsideBox } from '../support/clippedControls';
import { seedCypressAuthState, toAuthApiUser } from '../support/auth';

type ThemeMode = 'light' | 'dark';

// 남긴 칸이 이전 전체 칸이 잡던 결함을 모두 잡는다(docs/design-integrity-escape-analysis.md §29).
const cases = ([[320, 32, 'light'], [1280, 16, 'dark']] as [number, number, ThemeMode][]).map(([width, fontSize, theme]) => ({
  id: `${width}-${fontSize}-${theme}`,
  width,
  height: width === 1280 ? 900 : 844,
  fontSize,
  theme,
}));

describe('Authenticated root entry responsive route', () => {
  for (const scenario of cases) {
    it(`routes an authenticated visitor to Home at ${scenario.id}`, () => {
      const origin = new URL(String(Cypress.config('baseUrl'))).origin;
      expect(new URL(origin).hostname).to.equal('127.0.0.1');

      const viewer = {
        id: 990781,
        email: 'root-auth-design@example.invalid',
        name: '합성 방문자',
        handle: 'synthetic_root_entry',
        favoriteTeam: null,
        role: 'ROLE_USER',
        hasPassword: true,
        profileImageUrl: null,
      };
      const token = `synthetic-root-entry-${scenario.id}`;
      const writes: string[] = [];
      const unknownReads: string[] = [];
      const blockedOffOriginRequests: string[] = [];
      let resolvedPathname = '';

      cy.intercept({ url: '**', middleware: true }, (req) => {
        const url = new URL(req.url);
        if (url.origin !== origin) {
          blockedOffOriginRequests.push(`${req.method} ${url.origin}${url.pathname}`);
          req.reply({ forceNetworkError: true });
          return;
        }

        if (url.pathname.startsWith('/api/')) {
          if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            writes.push(`${req.method} ${url.pathname}`);
            req.reply({ statusCode: 409, body: { message: 'SYNTHETIC_READ_ONLY' } });
          }
          return;
        }

        req.continue();
      });

      cy.intercept({ method: 'GET', url: '**/api/**' }, (req) => {
        unknownReads.push(req.url);
        req.reply({ statusCode: 503, body: { message: 'UNMOCKED_SYNTHETIC_READ' } });
      });
      cy.mockAPI();
      cy.intercept('GET', `${origin}/api/auth/mypage`, {
        statusCode: 200,
        body: { success: true, data: toAuthApiUser(viewer) },
      });

      cy.intercept('GET', `${origin}/api/dm/unread-summary`, {
        statusCode: 200,
        body: { success: true, data: { unreadRoomCount: 0 } },
      }).as('dmUnreadSummary');

      cy.viewport(scenario.width, scenario.height);
      cy.visit('/', {
        onBeforeLoad(win) {
          win.localStorage.clear();
          win.sessionStorage.clear();
          seedCypressAuthState(win, viewer, token, { theme: scenario.theme });
          win.document.documentElement.style.fontSize = `${scenario.fontSize}px`;
          win.document.documentElement.style.scrollBehavior = 'auto';
        },
      });

      cy.location('pathname', { timeout: 30000 })
        .should('eq', '/home')
        .then((pathname) => {
          resolvedPathname = pathname;
        });
      cy.get('[data-testid="navbar-capsule"]', { timeout: 30000 }).should('be.visible');
      cy.get('[data-testid="landing-page"]').should('not.exist');
      cy.get('[data-testid="home-global-recovery"]').should('not.exist');
      cy.document().should((document) => {
        expect(document.documentElement.style.fontSize).to.equal(`${scenario.fontSize}px`);
        expect(document.documentElement.classList.contains('dark')).to.equal(scenario.theme === 'dark');
        expect(document.documentElement.scrollWidth, 'document horizontal overflow')
          .to.be.at.most(scenario.width + 1);
        expect(document.body.scrollWidth, 'body horizontal overflow')
          .to.be.at.most(scenario.width + 1);
      });

      cy.contains('h1', 'KBO LEAGUE', { timeout: 20000 }).should(($title) => {
        const { left, right } = $title[0].getBoundingClientRect();
        expect(left, 'home title left edge').to.be.at.least(0);
        expect(right, 'home title right edge').to.be.at.most(scenario.width);
      });
      cy.get('[data-testid="navbar-capsule"]').should(($navbar) => {
        expect(outsideBox($navbar[0], 'a, button, span, img'), 'navbar contents').to.deep.equal([]);
      });

      // 채팅 알림 배지는 화면이 뜬 뒤에 늦게 부른다. 기다리지 않으면 느린 기기에서만 확인된다.
      cy.wait('@dmUnreadSummary');
      cy.screenshot(`root-auth-aware-${scenario.id}`, { capture: 'viewport' });
      cy.then(() => {
        expect(writes, 'API mutations').to.deep.equal([]);
        expect(unknownReads, 'unmocked API reads').to.deep.equal([]);
        return cy.writeFile(
          `${Cypress.config('screenshotsFolder')}/conditions/${scenario.id}.json`,
          {
            ...scenario,
            pathname: resolvedPathname,
            authenticatedNavigation: true,
            landingVisible: false,
            writes,
            unknownReads,
            blockedOffOriginRequests,
          },
        );
      });
    });
  }
});
