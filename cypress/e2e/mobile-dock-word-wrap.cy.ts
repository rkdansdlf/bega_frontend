/// <reference types="cypress" />

import { visitHomePage } from '../support/homePage';

const rootFontSizes = [16, 32] as const;
const viewportWidths = [320, 390] as const;
const themes = ['light', 'dark'] as const;
const compoundLabelParts: Record<string, readonly [string, string]> = {
  구장가이드: ['구장', '가이드'],
  전력분석실: ['전력', '분석실'],
  같이가요: ['같이', '가요'],
};
// One route per dock variant. Defect injection (docs/design-integrity-escape-analysis.md §8-4)
// found that /stadium and /mypage never caught a dock defect that /home and /mate/create missed:
// the dock is the same component on every route. The navigation test below still starts on
// /mypage and lands on /stadium.
const navbarVariants = [
  {
    id: 'public',
    authenticated: false,
    dockTestId: 'public-mobile-bottom-nav',
    routes: [
      { id: 'home', path: '/home?date=2026-10-07&tab=regular' },
    ],
  },
  {
    id: 'authenticated',
    authenticated: true,
    dockTestId: 'auth-mobile-bottom-nav',
    routes: [
      { id: 'mate-create', path: '/mate/create' },
    ],
  },
] as const;

type DockScenario = {
  authenticated: boolean;
  dockTestId: string;
  fontSize: number;
  routeId: string;
  theme: string;
  width: number;
};

function installSyntheticResponses() {
  const base = new URL(String(Cypress.config('baseUrl')));
  expect(['127.0.0.1', 'localhost', 'host.docker.internal']).to.include(base.hostname);

  cy.intercept({ url: '**', middleware: true }, (request) => {
    if (new URL(request.url).origin !== base.origin) {
      request.reply({ statusCode: 204, log: false });
    }
  });
  cy.intercept('GET', '/api/**', {
    statusCode: 503,
    body: { code: 'TEST_ONLY_UNMOCKED_REQUEST' },
    log: false,
  });
  cy.intercept('GET', '/api/home/bootstrap*', {
    statusCode: 200,
    body: {
      selectedDate: '2026-10-07',
      leagueStartDates: {
        regularSeasonStart: '2026-03-22',
        postseasonStart: '2026-10-06',
        koreanSeriesStart: '2026-10-26',
      },
      navigation: {
        hasPrev: true,
        hasNext: true,
        prevGameDate: '2026-10-06',
        nextGameDate: '2026-10-08',
      },
      games: [],
      scheduledGamesWindow: [],
      loadState: {
        isFallback: false,
        timedOut: false,
        timedOutSections: [],
        failedSections: [],
      },
    },
  }).as('homeBootstrap');
  cy.intercept('GET', '/api/home/navigation*', {
    statusCode: 200,
    body: {
      resolvedDate: '2026-10-07',
      prevGameDate: '2026-10-06',
      nextGameDate: '2026-10-08',
      hasPrev: true,
      hasNext: true,
    },
  });
  cy.intercept('GET', '/api/home/widgets*', {
    statusCode: 200,
    body: {
      hotCheerPosts: [],
      featuredMates: [],
      rankingSnapshot: {
        rankingSeasonYear: 2026,
        rankingSourceMessage: 'synthetic mobile dock fixture',
        isOffSeason: false,
        rankings: [],
      },
    },
  });
  cy.intercept('GET', '/api/stadiums', { statusCode: 200, body: [] }).as('stadiums');
  cy.intercept('GET', '/api/stadiums/*/places*', { statusCode: 200, body: [] });
}

function applyVisualCondition(fontSize: number, theme: string) {
  cy.document().then((document) => {
    document.documentElement.style.fontSize = `${fontSize}px`;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
  });
}

// Seed the stored theme as well as toggling the class: on /mypage the app's ThemeProvider
// re-applied the stored (system/light) theme after the class toggle, so "dark" cells were
// sometimes measured in light and vice versa.
function visitDockRoute(path: string, authenticated: boolean, theme: 'light' | 'dark') {
  visitHomePage({ path, authenticated, resetStorage: true, theme });
}

function assertDockLabels(scenario: DockScenario, capture: boolean) {
  const selector = `[data-testid="${scenario.dockTestId}"]`;
  const expectedLabels = ['응원석', '구장가이드', '전력분석실', '같이가요'];
  if (scenario.authenticated || scenario.routeId === 'home') {
    expectedLabels.push('BEGA');
  }

  cy.get(selector).should('be.visible').then(($dock) => {
    const dock = $dock[0] as HTMLElement;
    const document = dock.ownerDocument;
    const window = document.defaultView;
    const dockRect = dock.getBoundingClientRect();
    const capsule = dock.firstElementChild as HTMLElement | null;
    const labels = Array.from(dock.querySelectorAll<HTMLElement>('[data-mobile-chrome-label]'));
    expect(window, 'browser window').not.to.equal(null);
    expect(capsule, 'mobile dock capsule').not.to.equal(null);
    if (!window || !capsule) throw new Error('mobile dock capsule and browser window are required');
    expect(document.documentElement.classList.contains('dark') ? 'dark' : 'light', 'theme under test is applied')
      .to.equal(scenario.theme);

    // Fixed elements anchor to the layout viewport. Desktop Electron draws a classic
    // scrollbar that window.innerWidth includes but the layout viewport does not, so
    // measure the inset against documentElement.clientWidth (equal to innerWidth on
    // phones with overlay scrollbars).
    const layoutViewportWidth = document.documentElement.clientWidth;
    expect(dockRect.left, 'dock keeps the 8px viewport inset').to.be.closeTo(8, 0.5);
    expect(dockRect.right, 'dock keeps the 8px viewport inset').to.be.closeTo(layoutViewportWidth - 8, 0.5);
    expect(dock.scrollWidth, 'dock has no horizontal overflow').to.be.at.most(dock.clientWidth + 1);
    expect(capsule.scrollWidth, 'capsule has no horizontal overflow').to.be.at.most(capsule.clientWidth + 1);
    expect(capsule.getBoundingClientRect().height, 'dock preserves its rem-scaled height')
      .to.be.closeTo(scenario.fontSize * 4, 1);
    expect(labels.map((label) => label.textContent?.trim()), 'visible tab labels remain unchanged')
      .to.deep.equal(expectedLabels);

    const measurements = labels.map((label, index) => {
      const labelText = expectedLabels[index];
      const item = label.closest<HTMLElement>('a, button');
      expect(item, `${labelText} tab`).not.to.equal(null);
      if (!item) throw new Error(`${labelText} tab is missing`);
      expect(item.tabIndex, `${labelText} remains keyboard focusable`).to.equal(0);
      expect(item.getAttribute('aria-label'), `${labelText} accessible name`)
        .to.equal(labelText === 'BEGA' ? 'BEGA 챗봇 열기' : labelText);

      const range = document.createRange();
      range.selectNodeContents(label);
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
      const lineTops = rects.reduce<number[]>((tops, rect) => {
        if (!tops.some((top) => Math.abs(top - rect.top) < 1)) tops.push(rect.top);
        return tops;
      }, []);
      const labelRect = label.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      expect(lineTops.length, `${labelText} renders visible text`).to.be.at.least(1);
      if (scenario.fontSize === 16) {
        expect(lineTops.length, `${labelText} stays on one line at default text size`).to.equal(1);
      } else {
        // A label may wrap only at its intended word boundary; one without a boundary
        // ("응원석", "BEGA") must not split mid-word at 200% text.
        const allowedLines = compoundLabelParts[labelText] ? 2 : 1;
        expect(lineTops.length, `${labelText} wraps only at its intended word boundary`).to.be.at.most(allowedLines);
      }
      expect(label.scrollWidth, `${labelText} has no clipped horizontal text`)
        .to.be.at.most(label.clientWidth + 1);
      expect(label.scrollHeight, `${labelText} has no clipped vertical text`)
        .to.be.at.most(label.clientHeight + 1);
      expect(labelRect.bottom, `${labelText} stays within its tab`)
        .to.be.at.most(itemRect.bottom + 0.5);
      expect(itemRect.width, `${labelText} tab touch width`).to.be.at.least(44);
      expect(itemRect.height, `${labelText} tab touch height`).to.be.at.least(44);
      const expectedTabWidth = (
        capsule.clientWidth - 8 - (2 * (expectedLabels.length - 1))
      ) / expectedLabels.length;
      expect(itemRect.width, `${labelText} uses the fixed 2px inter-tab gap and 4px side padding`)
        .to.be.closeTo(expectedTabWidth, 0.5);

      const partElements = Array.from(label.querySelectorAll<HTMLElement>('[data-mobile-chrome-label-part]'));
      const expectedParts = compoundLabelParts[labelText];
      const wordPartRects: Array<{ left: number; right: number; width: number }> = [];
      expect(partElements.map((part) => part.textContent), `${labelText} has only the intended word boundary`)
        .to.deep.equal(expectedParts ? [...expectedParts] : []);
      partElements.forEach((part, partIndex) => {
        const partRange = document.createRange();
        partRange.selectNodeContents(part);
        const partRects = Array.from(partRange.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
        const partLineTops = new Set(partRects.map((rect) => Math.round(rect.top)));
        expect(partLineTops.size, `${labelText} word ${partIndex + 1} stays on one line`)
          .to.equal(1);
        const partRect = part.getBoundingClientRect();
        expect(partRect.left, `${labelText} word ${partIndex + 1} stays inside the tab`)
          .to.be.at.least(itemRect.left - 0.5);
        expect(partRect.right, `${labelText} word ${partIndex + 1} stays inside the tab`)
          .to.be.at.most(itemRect.right + 0.5);
        expect(partRect.width, `${labelText} word ${partIndex + 1} fits its tab`)
          .to.be.at.most(itemRect.width + 0.5);
        wordPartRects.push({ left: partRect.left, right: partRect.right, width: partRect.width });
      });

      const centerX = itemRect.left + itemRect.width / 2;
      const centerY = itemRect.top + itemRect.height / 2;
      const hitTarget = document.elementFromPoint(centerX, centerY);
      expect(hitTarget === item || (hitTarget !== null && item.contains(hitTarget)), `${labelText} tab center receives input`)
        .to.equal(true);

      item.focus({ preventScroll: true });
      expect(document.activeElement, `${labelText} receives keyboard focus`).to.equal(item);
      item.blur();

      return {
        label: labelText,
        accessibleName: item.getAttribute('aria-label'),
        tabRect: {
          left: itemRect.left,
          top: itemRect.top,
          width: itemRect.width,
          height: itemRect.height,
        },
        labelRect: {
          left: labelRect.left,
          top: labelRect.top,
          width: labelRect.width,
          height: labelRect.height,
        },
        lines: lineTops.length,
        wordParts: partElements.map((part) => part.textContent),
        wordPartRects,
      };
    });

    const measurement = {
      route: scenario.routeId,
      variant: scenario.authenticated ? 'authenticated' : 'public',
      viewport: { width: window.innerWidth, height: window.innerHeight, layoutWidth: layoutViewportWidth },
      rootFontSize: window.getComputedStyle(document.documentElement).fontSize,
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      dock: { left: dockRect.left, right: dockRect.right, width: dockRect.width },
      capsuleHeight: capsule.getBoundingClientRect().height,
      labels: measurements,
      documentScrollWidth: document.documentElement.scrollWidth,
    };

    expect(measurement.documentScrollWidth, 'page has no horizontal overflow')
      .to.be.at.most(layoutViewportWidth);

    if (capture) {
      const fileStem = `${measurement.variant}-${scenario.routeId}-${scenario.width}-${scenario.theme}-32px`;
      cy.writeFile(`${Cypress.config('screenshotsFolder')}/measurements/${fileStem}.json`, measurement);
      cy.screenshot(`mobile-dock-word-wrap/${fileStem}`, { capture: 'viewport', overwrite: true });
    }
  });
}

describe('Mobile dock word wrapping and reachability', () => {
  beforeEach(installSyntheticResponses);

  for (const variant of navbarVariants) {
    for (const route of variant.routes) {
      for (const width of viewportWidths) {
        for (const theme of themes) {
          it(`keeps ${variant.id} ${route.id} dock readable at ${width}px / 32px / ${theme}`, () => {
            cy.viewport(width, 844);
            visitDockRoute(route.path, variant.authenticated, theme);
            if (route.id === 'home') cy.wait('@homeBootstrap');
            applyVisualCondition(32, theme);
            assertDockLabels({
              authenticated: variant.authenticated,
              dockTestId: variant.dockTestId,
              fontSize: 32,
              routeId: route.id,
              theme,
              width,
            }, true);
          });
        }
      }
    }
  }

  for (const variant of navbarVariants) {
    for (const route of variant.routes) {
      it(`preserves one-line labels in ${variant.id} ${route.id} at default text size`, () => {
        cy.viewport(320, 844);
        visitDockRoute(route.path, variant.authenticated, 'light');
        if (route.id === 'home') cy.wait('@homeBootstrap');
        applyVisualCondition(16, 'light');
        assertDockLabels({
          authenticated: variant.authenticated,
          dockTestId: variant.dockTestId,
          fontSize: 16,
          routeId: route.id,
          theme: 'light',
          width: 320,
        }, false);
      });
    }
  }

  for (const variant of navbarVariants) {
    it(`preserves ${variant.id} dock navigation after the label reflow`, () => {
      cy.viewport(320, 844);
      const startingPath = variant.authenticated ? '/mypage' : '/home?date=2026-10-07&tab=regular';
      visitDockRoute(startingPath, variant.authenticated, 'dark');
      if (!variant.authenticated) cy.wait('@homeBootstrap');
      applyVisualCondition(32, 'dark');

      const linkTestId = variant.authenticated
        ? 'auth-navbar-bottom-stadium'
        : 'public-navbar-bottom-stadium';
      cy.get(`[data-testid="${linkTestId}"]`)
        .should('have.attr', 'aria-label', '구장가이드')
        .click();
      cy.location('pathname').should('equal', '/stadium');
      cy.get(`[data-testid="public-mobile-bottom-nav"] [data-testid="public-navbar-bottom-stadium"]`)
        .should('have.attr', 'aria-current', 'page');
    });
  }
});
