/// <reference types="cypress" />

describe('Prediction retry stability', () => {
  it('keeps the manual-data panel visible during a retry and accepts a later success', () => {
    const panel = '[data-testid="prediction-empty-state"]';
    const retry = '[data-testid="prediction-empty-retry"]';
    let requests = 0;
    let releaseRetry = () => {};
    const retryGate = new Cypress.Promise<void>((resolve) => { releaseRetry = resolve; });

    cy.intercept('**/api/**', { statusCode: 503, body: { code: 'SYNTHETIC_UNAVAILABLE' } });
    cy.intercept('GET', '**/api/auth/mypage*', { statusCode: 401, body: {} });
    cy.intercept('GET', '**/api/matches/bounds*', {
      statusCode: 200, body: { hasData: false, earliestGameDate: null, latestGameDate: null },
    });
    cy.intercept('GET', '**/api/matches/day*', (req) => {
      requests += 1;
      if (requests === 1) {
        req.reply({ statusCode: 409, body: { code: 'MANUAL_BASEBALL_DATA_REQUIRED' } });
      } else if (requests === 2) {
        return retryGate.then(() => req.reply({
          statusCode: 409, body: { code: 'MANUAL_BASEBALL_DATA_REQUIRED' },
        }));
      } else {
        req.reply({
          statusCode: 200,
          body: { date: '2099-06-01', games: [], prevDate: null, nextDate: null, hasPrev: false, hasNext: false },
        });
      }
    }).as('day');

    cy.visit('/prediction?date=2099-06-01', {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
        win.document.cookie = 'Authorization=; max-age=0; path=/';
      },
    });
    cy.wait('@day').its('response.statusCode').should('equal', 409);
    cy.get(panel).should('contain.text', '야구 데이터 준비가 필요합니다');
    cy.get(retry).click();
    cy.wrap(null).should(() => { expect(requests).to.equal(2); });
    cy.get(retry).should('be.disabled').and('have.attr', 'aria-busy', 'true');
    cy.get(retry).then(($button) => { $button[0].click(); });
    cy.window().then((win) => new Cypress.Promise<boolean[]>((resolve) => {
      const frames: boolean[] = [];
      const sample = () => {
        const el = win.document.querySelector(panel);
        const rect = el?.getBoundingClientRect();
        const style = el && win.getComputedStyle(el);
        frames.push(Boolean(rect && rect.width > 0 && rect.height > 0
          && style && style.display !== 'none' && style.visibility !== 'hidden'));
        if (frames.length >= 20) resolve(frames);
        else win.requestAnimationFrame(sample);
      };
      win.requestAnimationFrame(sample);
    })).then((frames) => {
      releaseRetry();
      expect(requests, 'no duplicate retry').to.equal(2);
      expect(frames.every(Boolean), 'panel stays visible').to.equal(true);
    });
    cy.wait('@day').its('response.statusCode').should('equal', 409);
    cy.get(retry).should('be.enabled').click();
    cy.wait('@day').its('response.statusCode').should('equal', 200);
    cy.get(panel).should('not.exist');
  });
});
