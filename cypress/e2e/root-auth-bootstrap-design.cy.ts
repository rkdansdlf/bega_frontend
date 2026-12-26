/// <reference types="cypress" />

import { toAuthApiUser } from '../support/auth';
import { lowContrastText, readabilityFindings, splitWords } from '../support/clippedControls';

type ThemeMode = 'light' | 'dark';
type BootstrapOutcome = 'authenticated' | 'failed';

// 화면 크기, 글자 크기, 테마의 모든 조합 대신 결함을 잡는 데 필요한 칸만 남겼다 (docs/design-integrity-escape-analysis.md §26-2).
const cases = ([[320, 16, 'light'], [320, 32, 'dark'], [390, 16, 'dark'], [1280, 32, 'light']] as const).map(([width, fontSize, theme]) => ({
  id: `${width}-${fontSize}-${theme}`,
  width,
  height: width === 1280 ? 900 : 844,
  fontSize,
  theme: theme as ThemeMode,
}));

const viewer = {
  id: 990782,
  email: 'root-bootstrap-design@example.invalid',
  name: '합성 복구 방문자',
  handle: 'synthetic_root_bootstrap',
  favoriteTeam: null,
  role: 'ROLE_USER',
  hasPassword: true,
  profileImageUrl: null,
};

const runBootstrapCase = (scenario: (typeof cases)[number], outcome: BootstrapOutcome) => {
  const id = `${scenario.id}-${outcome}`;
  const origin = new URL(String(Cypress.config('baseUrl'))).origin;
  const token = `synthetic-root-bootstrap-${id}`;
  const writes: string[] = [];
  const unknownReads: string[] = [];
  const blockedOffOriginRequests: string[] = [];
  const profileReads: string[] = [];
  const statusCode = outcome === 'authenticated' ? 200 : 503;
  let resolvedPathname = '';
  let releaseProfileResponse!: () => void;
  const profileResponseGate = new Cypress.Promise<void>((resolve) => {
    releaseProfileResponse = resolve;
  });

  expect(new URL(origin).hostname).to.equal('127.0.0.1');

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
  cy.intercept('GET', `${origin}/api/dm/unread-summary`, {
    success: true,
    data: {
      unreadRoomCount: 0,
      totalRoomCount: 0,
      latestUnreadRoomId: null,
      latestUnreadHandle: null,
      latestUnreadSenderName: null,
      latestUnreadPreview: null,
    },
  });
  cy.intercept('GET', `${origin}/api/auth/mypage`, (req) => {
    profileReads.push(req.url);
    req.alias = 'rootProfileBootstrap';
    return profileResponseGate.then(() => req.reply({
      statusCode,
      body: outcome === 'authenticated'
        ? { success: true, data: toAuthApiUser(viewer) }
        : { message: 'SYNTHETIC_PROFILE_BOOTSTRAP_UNAVAILABLE' },
    }));
  });

  cy.viewport(scenario.width, scenario.height);
  cy.visit('/', {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      win.localStorage.setItem('auth-bootstrap-hint', '1');
      win.localStorage.setItem('auth-bootstrap-meta', JSON.stringify({
        version: 1,
        lastSuccessAt: Date.now() - 60_000,
        lastFailureAt: null,
      }));
      win.localStorage.setItem('accessToken', token);
      win.document.cookie = `Authorization=${token}; path=/`;
      win.localStorage.setItem('kbo-theme', scenario.theme);
      win.document.documentElement.style.fontSize = `${scenario.fontSize}px`;
      win.document.documentElement.style.scrollBehavior = 'auto';
    },
  });

  cy.get('[data-testid="root-entry-auth-loading"]', { timeout: 30000 })
    .should('be.visible')
    .and('contain.text', '로그인 상태를 복구하는 중입니다.')
    .should(($loading) => {
      expect([...readabilityFindings($loading[0]), ...lowContrastText($loading[0])], 'bootstrap screen').to.deep.equal([]);
    });
  cy.get('[data-testid="root-entry-route-loading-fallback"]').should('not.exist');
  cy.document().should((document) => {
    expect(document.documentElement.style.fontSize).to.equal(`${scenario.fontSize}px`);
    expect(document.documentElement.classList.contains('dark')).to.equal(scenario.theme === 'dark');
    expect(document.documentElement.scrollWidth, 'bootstrap document horizontal overflow')
      .to.be.at.most(scenario.width + 1);
    expect(document.body.scrollWidth, 'bootstrap body horizontal overflow')
      .to.be.at.most(scenario.width + 1);
  });
  cy.screenshot(`root-auth-bootstrap-${id}-pending`, { capture: 'viewport' });

  cy.then(() => releaseProfileResponse());
  cy.wait('@rootProfileBootstrap').its('response.statusCode').should('equal', statusCode);

  if (outcome === 'authenticated') {
    cy.location('pathname', { timeout: 30000 }).should('eq', '/home');
    cy.get('[data-testid="navbar-capsule"]', { timeout: 30000 }).should('be.visible');
    cy.get('[data-testid="landing-page"]').should('not.exist');
    cy.get('[data-testid="home-global-recovery"]').should('not.exist');
  } else {
    cy.location('pathname', { timeout: 30000 }).should('eq', '/');
    cy.get('[data-testid="landing-page"]', { timeout: 30000 }).should('be.visible');
    cy.get('[data-testid="home-global-recovery"]').should('not.exist');
  }
  cy.location('pathname').then((pathname) => {
    resolvedPathname = pathname;
  });

  cy.document().should((document) => {
    expect(document.documentElement.scrollWidth, 'resolved document horizontal overflow')
      .to.be.at.most(scenario.width + 1);
    expect(document.body.scrollWidth, 'resolved body horizontal overflow')
      .to.be.at.most(scenario.width + 1);
    expect(splitWords(document.querySelector('main')!), 'words split on the resolved screen').to.deep.equal([]);
  });
  cy.screenshot(`root-auth-bootstrap-${id}-resolved`, { capture: 'viewport' });
  cy.then(() => {
    expect(profileReads, 'profile bootstrap requests').to.have.length(1);
    expect(writes, 'API mutations').to.deep.equal([]);
    expect(unknownReads, 'unmocked API reads').to.deep.equal([]);
    return cy.writeFile(
      `${Cypress.config('screenshotsFolder')}/conditions/${id}.json`,
      {
        ...scenario,
        outcome,
        statusCode,
        resolvedPathname,
        profileReads,
        writes,
        unknownReads,
        blockedOffOriginRequests,
      },
    );
  });
};

describe('Root entry with persisted-session bootstrap', () => {
  for (const scenario of cases) {
    it(`recovers a synthetic session at ${scenario.id}`, () => {
      runBootstrapCase(scenario, 'authenticated');
    });

    it(`falls back to Landing after bootstrap failure at ${scenario.id}`, () => {
      runBootstrapCase(scenario, 'failed');
    });
  }
});
