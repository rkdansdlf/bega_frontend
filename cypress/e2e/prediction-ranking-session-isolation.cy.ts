/// <reference types="cypress" />

import {
  installPredictionAuthenticatedSessionIntercept,
  visitPredictionPage,
} from '../support/predictionPage';

describe('Prediction ranking viewer-session isolation', () => {
  let clock: { tick: (ms: number) => void } | undefined;

  it('ignores a delayed viewer A ranking response after switching to viewer B', () => {
    // 개발 모드는 처음 부를 때 요청을 두 번 보낸다. 순서가 아니라 로그인한 사람으로 나눠 센다.
    let isViewerB = false;
    let releaseViewerA: () => void = () => {};
    const viewerAReleased = new Promise<void>((resolve) => { releaseViewerA = resolve; });
    let viewerARequestCount = 0;
    let viewerBRequestCount = 0;
    const unexpectedExternalRequests: string[] = [];

    cy.visit('about:blank');
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.mockAPI({ skipRankings: true });
    cy.clock(new Date('2026-02-03T12:00:00').getTime(), ['Date', 'setTimeout', 'clearTimeout'])
      .then((created) => { clock = created; });
    installPredictionAuthenticatedSessionIntercept('getRankingIsolationSession');

    cy.intercept(/^https?:\/\/(?!(?:localhost|127\.0\.0\.1)(?::|\/|$))/, (request) => {
      unexpectedExternalRequests.push(request.url);
      request.reply({ statusCode: 599, body: 'Unexpected non-local request blocked by the test' });
    });
    cy.intercept('GET', 'https://cdn.jsdelivr.net/**', {
      statusCode: 200,
      headers: { 'content-type': 'text/css' },
      body: '',
    });
    cy.intercept('GET', '**/prediction*', (request) => {
      request.continue((response) => {
        if (typeof response.body === 'string') {
          response.body = response.body.replace(
            '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>',
            '',
          );
        }
      });
    });

    cy.intercept('GET', '**/api/predictions/ranking/init*', (request) => {
      if (!isViewerB) {
        viewerARequestCount += 1;
        request.reply({
          statusCode: 200,
          body: {
            seasonYear: 2026,
            saved: {
              id: 20260001,
              shareId: 'stale-viewer-a-fixture',
              seasonYear: 2026,
              teamIdsInOrder: [],
              createdAt: '2026-02-03T12:00:00',
            },
          },
        });
        return;
      }

      viewerBRequestCount += 1;
      request.reply({
        statusCode: 200,
        body: { seasonYear: 2026, saved: null },
      });
    }).as('rankingInitRequests');

    visitPredictionPage({
      path: '/prediction',
      token: 'ranking-session-isolation-fixture',
      resetStorage: true,
      onBeforeLoad: (win) => {
        // 브라우저는 같은 주소의 요청을 줄 세운다. 서버에서 늦추면 B의 응답까지 밀려 A가 늦게 오는 일이 없으므로 받은 뒤에 붙잡아 둔다.
        const originalFetch = win.fetch.bind(win);
        win.fetch = async (...args: Parameters<typeof fetch>) => {
          const url = typeof args[0] === 'object' && 'url' in args[0] ? args[0].url : String(args[0]);
          const holdForViewerA = !isViewerB && url.includes('/predictions/ranking/init');
          const response = await originalFetch(...args);
          if (holdForViewerA) await viewerAReleased;
          return response;
        };
        win.Kakao = {
          isInitialized: () => true,
          init: () => {},
          Share: { sendDefault: () => {} },
        };
      },
    });
    cy.contains('전력분석실', { timeout: 20000 }).should('be.visible');
    cy.contains('button', '순위예측').click({ force: true });
    // 화면 조각이 늦게 도착해도 멈춘 시계 때문에 요청이 빠지지 않도록 기다리는 동안 계속 돌린다.
    cy.wrap(null).should(() => {
      clock?.tick(100);
      expect(viewerARequestCount, 'viewer A ranking init request started').to.be.at.least(1);
    });

    cy.window().then(async (win) => {
      const authModule = await win.eval("import('/src/store/authStore.ts')") as {
        useAuthStore: {
          getState: () => {
            login: (
              email: string,
              name: string,
              profileImageUrl?: string | null,
              role?: string,
              favoriteTeam?: string,
              id?: number,
              cheerPoints?: number,
              handle?: string,
              provider?: string,
              hasPassword?: boolean,
            ) => void;
          };
        };
      };
      isViewerB = true;
      authModule.useAuthStore.getState().login(
        'viewer-b@example.invalid',
        'Viewer B',
        null,
        'ROLE_USER',
        undefined,
        202,
        0,
        'viewer-b',
        undefined,
        true,
      );
    });

    cy.wrap(null).should(() => {
      expect(viewerBRequestCount, 'viewer B ranking init request started').to.be.at.least(1);
    });
    cy.get('[data-testid="ranking-reset-btn"]', { timeout: 20000 }).should('be.visible');
    cy.window().then(async (win) => {
      const predictionModule = await win.eval("import('/src/store/predictionStore.ts')") as {
        usePredictionStore: {
          getState: () => {
            viewerId: number | null;
            rankings: Array<unknown | null>;
            isPredictionSaved: boolean;
          };
        };
      };
      const viewerBState = predictionModule.usePredictionStore.getState();
      expect(viewerBState.viewerId).to.eq(202);
      expect(viewerBState.rankings.every((team) => team === null)).to.eq(true);
      expect(viewerBState.isPredictionSaved).to.eq(false);
    });

    cy.then(() => releaseViewerA());
    // 늦게 온 A의 응답을 화면이 처리할 틈을 준 뒤에 본다. 바로 보면 섞여 들어와도 통과한다.
    cy.wait(500);
    cy.window().then(async (win) => {
      const predictionModule = await win.eval("import('/src/store/predictionStore.ts')") as {
        usePredictionStore: {
          getState: () => {
            viewerId: number | null;
            rankings: Array<unknown | null>;
            isPredictionSaved: boolean;
          };
        };
      };
      const viewerBState = predictionModule.usePredictionStore.getState();
      expect(viewerBState.viewerId).to.eq(202);
      expect(viewerBState.rankings.every((team) => team === null)).to.eq(true);
      expect(viewerBState.isPredictionSaved).to.eq(false);
    });
    cy.get('[data-testid="ranking-saved-badge"]').should('not.exist');
    cy.screenshot('bug258-viewer-b-after-stale-response', { capture: 'viewport' });
    cy.wrap(null).should(() => {
      expect(unexpectedExternalRequests, 'unexpected non-local requests').to.deep.eq([]);
    });
  });
});
