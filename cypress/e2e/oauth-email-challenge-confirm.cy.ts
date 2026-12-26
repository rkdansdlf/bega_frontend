/// <reference types="cypress" />

import { readabilityFindings } from '../support/clippedControls';

const endpoint = '**/api/auth/oauth2/email-challenge/confirm';

const enlargeText = (win: Window) => { win.document.documentElement.style.fontSize = '32px'; };

/** 가장 좁은 화면에서 글자를 200%로 키워도 읽을 수 있어야 한다. */
const assertReadable = (selector: string) => {
  cy.get(selector).should(($state) => {
    expect(readabilityFindings($state[0]), `${selector} is readable`).to.deep.equal([]);
    expect($state[0].ownerDocument.documentElement.scrollWidth, 'no horizontal overflow').to.be.at.most(320);
  });
  cy.screenshot(`oauth-email-${selector.replace(/[^a-z-]/g, '')}`, { capture: 'viewport' });
};

describe('OAuth email challenge confirmation', () => {
  beforeEach(() => {
    cy.viewport(320, 844);
    const baseOrigin = new URL(String(Cypress.config('baseUrl'))).origin;
    cy.intercept({ url: '**', middleware: true }, (request) => {
      if (new URL(request.url).origin !== baseOrigin) {
        request.reply({ statusCode: 204, log: false });
      }
    });
    cy.intercept({ pathname: /^\/api(?:\/|$)/ }, {
      statusCode: 503,
      body: { code: 'TEST_ONLY_UNMOCKED_REQUEST' },
      log: false,
    });
  });

  it('strips the URL token and retries a transient failure with the same token only once', () => {
    const token = 'synthetic-one-use-token';
    const requestTokens: string[] = [];
    let releaseRetry!: () => void;
    let notifyRetryStarted!: () => void;
    const retryStarted = new Cypress.Promise<void>((resolve) => {
      notifyRetryStarted = resolve;
    });
    const holdRetryResponse = new Cypress.Promise<void>((resolve) => {
      releaseRetry = resolve;
    });

    cy.intercept('POST', endpoint, (request) => {
      requestTokens.push(request.body.token);
      if (requestTokens.length === 1) {
        request.reply({
          statusCode: 503,
          body: { code: 'TEMPORARY_FAILURE', message: '일시적인 오류' },
        });
        return;
      }

      notifyRetryStarted();
      return holdRetryResponse.then(() => request.reply({
        statusCode: 200,
        body: { success: true, data: { confirmed: true, userId: 123 } },
      }));
    }).as('confirmation');

    cy.visit(`/oauth/email/confirm?token=${token}&continue=%2Flogin`, { onBeforeLoad: enlargeText });
    cy.wait('@confirmation');
    cy.get('[data-testid="oauth-email-confirm-error-state"]').should('be.visible');
    assertReadable('[data-testid="oauth-email-confirm-error-state"]');
    cy.get('[data-testid="oauth-email-confirm-retry"]').should('be.visible').then(($retry) => {
      const retryButton = $retry[0] as HTMLButtonElement;
      retryButton.click();
      retryButton.click();
    });
    cy.get('[data-testid="oauth-email-confirm-loading"]').should('be.visible');
    assertReadable('[data-testid="oauth-email-confirm-loading"]');
    cy.get('[data-testid="oauth-email-confirm-retry"]').should('not.exist');
    cy.wrap(retryStarted);
    cy.location('search').should('eq', '?continue=%2Flogin');
    cy.then(() => {
      expect(requestTokens).to.deep.equal([token, token]);
      releaseRetry();
    });
    cy.wait('@confirmation');
    cy.get('[data-testid="oauth-email-confirmed-state"]').should('be.visible');
    assertReadable('[data-testid="oauth-email-confirmed-state"]');
    cy.get('[data-testid="oauth-email-confirm-retry"]').should('not.exist');
    cy.location('search').should('eq', '?continue=%2Flogin');
  });

  for (const scenario of [
    {
      name: 'expired token',
      statusCode: 410,
      code: 'OAUTH_EMAIL_CHALLENGE_EXPIRED',
      state: '[data-testid="oauth-email-confirm-expired-state"]',
    },
    {
      name: 'invalid token',
      statusCode: 400,
      code: 'OAUTH_EMAIL_CHALLENGE_INVALID',
      state: '[data-testid="oauth-email-confirm-error-state"]',
    },
  ]) {
    it(`does not offer retry for an ${scenario.name}`, () => {
      const token = 'synthetic-terminal-token';
      let requests = 0;
      cy.intercept('POST', endpoint, (request) => {
        requests += 1;
        expect(request.body.token).to.eq(token);
        request.reply({
          statusCode: scenario.statusCode,
          body: { code: scenario.code, message: scenario.name },
        });
      }).as('confirmation');

      cy.visit(`/oauth/email/confirm?token=${token}&continue=%2Flogin`, { onBeforeLoad: enlargeText });
      cy.wait('@confirmation');
      cy.get(scenario.state).should('be.visible');
      assertReadable(scenario.state);
      cy.get('[data-testid="oauth-email-confirm-retry"]').should('not.exist');
      cy.location('search').should('eq', '?continue=%2Flogin');
      cy.get('[data-testid="oauth-email-confirm-return-login"]').click();
      cy.location('pathname').should('eq', '/login');
      // 떠난 뒤에 늦게 나가는 요청도 세려면 로그인 화면이 다 그려질 때까지 기다린다.
      cy.get('input[type=\"password\"]').should('be.visible');
      cy.then(() => expect(requests).to.eq(1));
    });
  }

  it('clears the pending retry path when leaving after a transient failure', () => {
    let requests = 0;
    cy.intercept('POST', endpoint, (request) => {
      requests += 1;
      request.reply({
        statusCode: 503,
        body: { code: 'TEMPORARY_FAILURE', message: '일시적인 오류' },
      });
    }).as('confirmation');

    cy.visit('/oauth/email/confirm?token=synthetic-exit-token');
    cy.wait('@confirmation');
    cy.get('[data-testid="oauth-email-confirm-retry"]').should('be.visible');
    cy.get('[data-testid="oauth-email-confirm-return-login"]').click();
    cy.location('pathname').should('eq', '/login');
    // 떠난 뒤에 늦게 나가는 요청도 세려면 로그인 화면이 다 그려질 때까지 기다린다.
    cy.get('input[type=\"password\"]').should('be.visible');
    cy.then(() => expect(requests).to.eq(1));
  });
});
