/// <reference types="cypress" />

describe('Account recovery token privacy', () => {
  beforeEach(() => {
    const origin = new URL(String(Cypress.config('baseUrl'))).origin;
    cy.intercept({ url: '**', middleware: true }, (request) => {
      if (new URL(request.url).origin !== origin) request.reply({ forceNetworkError: true });
    });
  });

  // Back and forward show the same text here, so wait for the move itself. Without this the checks pass
  // before it happens, and a move still pending when the test ends can stop the next cy.visit from loading.
  const travel = (direction: 'back' | 'forward') => {
    let arrived = false;
    cy.window().then((window) => window.addEventListener('popstate', () => { arrived = true; }, { capture: true, once: true }));
    cy.go(direction);
    cy.wrap(null).should(() => { expect(arrived, `history ${direction} finished`).to.equal(true); });
  };

  it('does not send the legacy query as a referrer when bootstrap fails', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('GET', '**/account/deletion/recovery?token=referrer-secret', (request) => {
      request.continue((response) => { response.headers['referrer-policy'] = 'no-referrer'; });
    });
    cy.intercept('GET', '**/theme-init.js*', { forceNetworkError: true });
    cy.intercept('GET', '**/src/main.tsx*', (request) => {
      expect(String(request.headers.referer ?? '')).not.to.contain('referrer-secret');
      request.continue();
    }).as('mainModule');
    cy.visit('/account/deletion/recovery?token=referrer-secret');
    cy.wait('@mainModule');
  });

  it('removes a legacy token before loading the entry even if bootstrap fails', () => {
    let releaseModule!: () => void;
    let moduleRequested = false;
    const gate = new Cypress.Promise<void>((resolve) => { releaseModule = resolve; });
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('fallbackInfo');
    cy.intercept('GET', '**/theme-init.js*', { forceNetworkError: true });
    cy.intercept('GET', '**/src/components/auth/AccountDeletionRecovery.tsx*', (request) => {
      moduleRequested = true;
      return gate.then(() => request.continue());
    }).as('recoveryEntry');
    cy.visit('/login');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery?token=fallback-secret');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wrap(null).should(() => expect(moduleRequested).to.equal(true));
    cy.location('search').should('not.contain', 'token');
    cy.then(() => releaseModule());
    cy.wait('@recoveryEntry');
    cy.wait('@fallbackInfo').its('request.body').should('deep.equal', { token: 'fallback-secret' });
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    cy.window().then((window) => { window.dispatchEvent(new Event('pagehide')); });
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('cleans a legacy SPA link before the recovery component loads and discards it after leaving', () => {
    let releaseModule!: () => void;
    let moduleRequested = false;
    const gate = new Cypress.Promise<void>((resolve) => { releaseModule = resolve; });
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('GET', '**/src/components/auth/AccountDeletionRecovery.tsx*', (request) => {
      moduleRequested = true;
      return gate.then(() => request.continue());
    }).as('recoveryModule');
    cy.visit('/login');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery?token=waiting-secret');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wrap(null).should(() => expect(moduleRequested).to.equal(true));
    cy.location('search').should('not.contain', 'token');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/login');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.then(() => releaseModule());
    cy.wait('@recoveryModule');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('uses a fragment token without sending it in the document URL and removes it from history', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('GET', '**/account/deletion/recovery*', (request) => {
      expect(request.url).not.to.contain('fragment-secret');
      request.continue();
    }).as('document');
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', (request) => {
      expect(request.body).to.deep.equal({ token: 'fragment-secret' });
      expect(String(request.headers.referer ?? '')).not.to.contain('fragment-secret');
      request.reply({ statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } } });
    }).as('fragmentInfo');
    cy.visit('/account/deletion/recovery?redirect=%2Fhome#token=fragment-secret&view=1&token=other');
    cy.wait('@document');
    cy.wait('@fragmentInfo');
    cy.location('search').should('eq', '?redirect=%2Fhome');
    cy.location('hash').should('eq', '#view=1');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
  });

  it('cleans mixed-case recovery paths and supports the fragment token', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('mixedCaseInfo');
    cy.visit('/Account/deletion/recovery?token=old-value#token=mixed-secret');
    cy.wait('@mixedCaseInfo').its('request.body').should('deep.equal', { token: 'mixed-secret' });
    cy.location('search').should('eq', '');
    cy.location('hash').should('eq', '');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
  });

  for (const path of ['/account/deletion/%72ecovery', '/account/deletion/recovery//']) {
    it(`cleans token-bearing recovery path ${path}`, () => {
      cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
      cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
        statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
      }).as('encodedInfo');
      cy.visit(`${path}?token=encoded-secret`);
      cy.wait('@encodedInfo').its('request.body').should('deep.equal', { token: 'encoded-secret' });
      cy.location('search').should('eq', '');
      cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    });
  }

  it('cleans a token on hash navigation before notifying the router', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('hashInfo');
    cy.visit('/account/deletion/recovery');
    cy.window().then((window) => { window.location.hash = 'token=hash-secret'; });
    cy.wait('@hashInfo').its('request.body').should('deep.equal', { token: 'hash-secret' });
    cy.location('hash').should('eq', '');
  });

  it('cleans a token-bearing history entry on popstate before routing', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('historyInfo');
    let originalPush!: History['pushState'];
    cy.visit('/login', { onBeforeLoad(window) { originalPush = window.history.pushState; } });
    cy.window().then((window) => {
      originalPush.call(window.history, window.history.state, '', '/account/deletion/recovery?token=history-secret');
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(window.location.search).not.to.contain('history-secret');
    });
    cy.wait('@historyInfo').its('request.body').should('deep.equal', { token: 'history-secret' });
    cy.location('search').should('eq', '');
  });

  it('does not carry a recovery token between history entries', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('historyTokenInfo');
    cy.visit('/account/deletion/recovery');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery#token=history-second');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wait('@historyTokenInfo');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    travel('back');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
    travel('forward');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('discards a token on history navigation even when bootstrap fails', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('GET', '**/theme-init.js*', { forceNetworkError: true });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('fallbackHistoryInfo');
    cy.visit('/account/deletion/recovery');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery#token=fallback-history');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wait('@fallbackHistoryInfo').its('request.body').should('deep.equal', { token: 'fallback-history' });
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    travel('back');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
    travel('forward');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('accepts a fragment link during in-app navigation', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('fragmentInfo');
    cy.visit('/login');
    cy.window().then((window) => {
      window.history.pushState(window.history.state, '', '/account/deletion/recovery#token=spa-secret');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wait('@fragmentInfo').its('request.body').should('deep.equal', { token: 'spa-secret' });
    cy.location('hash').should('eq', '');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
  });

  for (const { name, suffix, expectedToken, expectedHash } of [
    {
      name: 'an empty fragment token falls back to a valid query token',
      suffix: '?token=query-token#token=&view=1',
      expectedToken: 'query-token',
      expectedHash: '#view=1',
    },
    {
      name: 'an empty first fragment value is skipped',
      suffix: '?token=query-token#token=&token=fragment-token&view=1',
      expectedToken: 'fragment-token',
      expectedHash: '#view=1',
    },
    {
      name: 'an empty first query value is skipped',
      suffix: '?token=&token=query-token#view=1',
      expectedToken: 'query-token',
      expectedHash: '#view=1',
    },
  ]) {
    it(`selects the first usable fallback token when ${name}`, () => {
      cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
      cy.intercept('GET', '**/recovery-token-bootstrap.js*', { statusCode: 200, body: '' });
      cy.on('window:before:load', (window) => {
        (window as Window & { __begaRecoveryToken?: string }).__begaRecoveryToken = '';
      });
      cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', (request) => {
        request.reply({
          statusCode: 200,
          body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
        });
      }).as('fallbackInfo');
      cy.visit(`/account/deletion/recovery${suffix}`);
      cy.wait('@fallbackInfo').its('request.body').should('deep.equal', { token: expectedToken });
      cy.location('search').should('not.contain', 'token');
      cy.location('hash').should('eq', expectedHash);
      cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    });
  }

  it('cleans the address and keeps an in-memory token for retry and recovery', () => {
    let attempts = 0;
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', (request) => {
      expect(new URL(request.url).search).to.equal('');
      expect(String(request.headers.referer ?? '')).not.to.contain('synthetic-token');
      expect(request.body).to.deep.equal({ token: 'synthetic-token' });
      attempts += 1;
      request.reply(attempts === 1
        ? { statusCode: 503, body: { success: false, message: 'temporary failure' } }
        : { statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } } });
    }).as('recoveryInfo');
    cy.intercept('POST', '**/api/auth/account/deletion/recovery', (request) => {
      expect(request.body).to.deep.equal({ token: 'synthetic-token' });
      request.reply({ statusCode: 200, body: { success: true } });
    }).as('recover');

    cy.visit('/account/deletion/recovery?token=synthetic-token&redirect=%2Fmypage%3Fview%3DaccountSettings&token=second');
    cy.wait('@recoveryInfo');
    cy.location('search').should('eq', '?redirect=%2Fmypage%3Fview%3DaccountSettings');
    cy.contains('다시 확인하기').click();
    cy.wait('@recoveryInfo');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
    cy.wait('@recover');
    cy.get('[data-testid="account-recovery-header"]').should('contain.text', '계정 복구 완료');
    cy.location('search').should('not.contain', 'token');
    cy.then(() => expect(attempts).to.equal(2));
  });

  it('does not offer recovery actions after a terminally expired link', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 400,
      body: { success: false, code: 'RECOVERY_LINK_EXPIRED', message: '복구 링크가 만료되었습니다.' },
    }).as('expiredInfo');

    cy.visit('/account/deletion/recovery#token=expired-token');
    cy.wait('@expiredInfo').its('request.body').should('deep.equal', { token: 'expired-token' });
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '유효하지 않거나 만료된 복구 링크입니다.');
    cy.get('[data-testid="account-recovery-submit"]').should('not.exist');
    cy.contains('다시 확인하기').should('not.exist');
  });

  it('keeps the captured token retryable after a transient recovery submission error', () => {
    let attempts = 0;
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('recoveryInfo');
    cy.intercept('POST', '**/api/auth/account/deletion/recovery', (request) => {
      expect(request.body).to.deep.equal({ token: 'transient-submit-token' });
      attempts += 1;
      request.reply(attempts === 1
        ? { statusCode: 503, body: { success: false, message: 'temporary failure' } }
        : { statusCode: 200, body: { success: true } });
    }).as('recover');

    cy.visit('/account/deletion/recovery?token=transient-submit-token');
    cy.wait('@recoveryInfo');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
    cy.wait('@recover');
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', 'temporary failure');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
    cy.wait('@recover');
    cy.get('[data-testid="account-recovery-complete-panel"]').should('be.visible');
    cy.then(() => expect(attempts).to.equal(2));
  });

  it('shows recovery complete from the short-lived receipt without submitting again', () => {
    let submissions = 0;
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: null, alreadyRecovered: true } },
    }).as('recoveredInfo');
    cy.intercept('POST', '**/api/auth/account/deletion/recovery', (request) => {
      submissions += 1;
      request.reply({ statusCode: 200, body: { success: true } });
    }).as('recover');

    cy.visit('/account/deletion/recovery#token=already-recovered-token');
    cy.wait('@recoveredInfo').its('request.body').should('deep.equal', { token: 'already-recovered-token' });
    cy.get('[data-testid="account-recovery-complete-panel"]').should('be.visible');
    cy.get('[data-testid="account-recovery-submit"]').should('not.exist');
    cy.then(() => expect(submissions).to.equal(0));
  });

  it('retries idempotently after recovery commits but the response is lost', () => {
    let attempts = 0;
    let committed = false;
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z', alreadyRecovered: false } },
    }).as('recoveryInfo');
    cy.intercept('POST', '**/api/auth/account/deletion/recovery', (request) => {
      expect(request.body).to.deep.equal({ token: 'lost-response-token' });
      attempts += 1;
      if (attempts === 1) {
        committed = true;
        request.reply({ statusCode: 503, body: { success: false, message: 'response lost after commit' } });
        return;
      }
      expect(committed).to.equal(true);
      request.reply({ statusCode: 200, body: { success: true } });
    }).as('recover');

    cy.visit('/account/deletion/recovery#token=lost-response-token');
    cy.wait('@recoveryInfo');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
    cy.wait('@recover');
    cy.get('[data-testid="account-recovery-status-panel"]').should('be.visible');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
    cy.wait('@recover');
    cy.get('[data-testid="account-recovery-complete-panel"]').should('be.visible');
    cy.then(() => expect(attempts).to.equal(2));
  });

  it('opens a recovery link while another user is signed in', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('recoveryInfo');
    cy.visit('/login');
    cy.window().then(async (window) => {
      const module = await window.eval("import('/src/store/authStore.ts')") as {
        useAuthStore: { setState: (state: unknown) => void };
      };
      module.useAuthStore.setState({ user: { id: 42, email: 'synthetic@example.test', name: 'User' }, isAuthLoading: false });
      window.history.pushState(window.history.state, '', '/account/deletion/recovery?token=signed-in-token');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    cy.wait('@recoveryInfo').its('request.body').should('deep.equal', { token: 'signed-in-token' });
    cy.location('pathname').should('eq', '/account/deletion/recovery');
    cy.location('search').should('not.contain', 'token');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
  });

  it('does not reuse an older cached theme script for recovery bootstrap', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('recoveryInfo');
    cy.visit('/login');
    cy.window().then(async (window) => {
      await window.navigator.serviceWorker.register('/sw.js');
      await window.navigator.serviceWorker.ready;
      const cache = await window.caches.open('bega-v3');
      await cache.put('/theme-init.js', new Response('window.__staleThemeInit = true;', {
        headers: { 'Content-Type': 'application/javascript' },
      }));
    });
    cy.visit('/account/deletion/recovery?token=cached-token');
    cy.wait('@recoveryInfo').its('request.body').should('deep.equal', { token: 'cached-token' });
    cy.location('search').should('not.contain', 'token');
    cy.window().then(async (window) => {
      expect((window as Window & { __staleThemeInit?: boolean }).__staleThemeInit).to.equal(undefined);
      const registrations = await window.navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
      await window.caches.delete('bega-v3');
    });
  });

  it('asks for the original email link after a reload clears the in-memory token', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200,
      body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('recoveryInfo');
    cy.visit('/account/deletion/recovery?token=reload-token');
    cy.wait('@recoveryInfo');
    cy.location('search').should('not.contain', 'token');
    cy.reload();
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('discards the active recovery token when the document is hidden for navigation', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', {
      statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } },
    }).as('recoveryInfo');
    cy.visit('/account/deletion/recovery#token=pagehide-secret');
    cy.wait('@recoveryInfo');
    cy.get('[data-testid="account-recovery-submit"]').should('be.enabled');
    cy.window().then((window) => { window.dispatchEvent(new Event('pagehide')); });
    cy.get('[data-testid="account-recovery-status-panel"]').should('contain.text', '이메일의 링크를 다시 열어 주세요');
  });

  it('redacts a token from an error report even before the recovery route renders', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/client-errors', (request) => {
      expect(JSON.stringify(request.body)).not.to.contain('synthetic-secret');
      expect(request.body.route).to.equal('/account/deletion/recovery?redirect=%2Fhome');
      request.reply({ statusCode: 200, body: { success: true } });
    }).as('clientError');
    cy.visit('/login', {
      onBeforeLoad(window) {
        Object.defineProperty(window.navigator, 'sendBeacon', { configurable: true, value: () => false });
      },
    });
    cy.window().then(async (window) => {
      window.history.replaceState(window.history.state, '', '/account/deletion/recovery?token=synthetic-secret&redirect=%2Fhome');
      const reporter = await window.eval("import('/src/utils/clientErrorReporter.ts')") as {
        reportRuntimeError: (input: { error: unknown }) => void;
      };
      reporter.reportRuntimeError({ error: new window.Error('failed /account/deletion/recovery?token=synthetic-secret') });
    });
    cy.wait('@clientError');
  });

  it('redacts a token in a structured error object', () => {
    cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
    cy.intercept('POST', '**/api/client-errors', (request) => {
      expect(JSON.stringify(request.body)).not.to.contain('structured-secret');
      request.reply({ statusCode: 200, body: { success: true } });
    }).as('structuredError');
    cy.visit('/login', {
      onBeforeLoad(window) {
        Object.defineProperty(window.navigator, 'sendBeacon', { configurable: true, value: () => false });
      },
    });
    cy.window().then(async (window) => {
      const reporter = await window.eval("import('/src/utils/clientErrorReporter.ts')") as {
        reportRuntimeError: (input: { error: unknown }) => void;
      };
      reporter.reportRuntimeError({ error: { nested: { token: 'structured-secret' } } });
    });
    cy.wait('@structuredError');
  });

  for (const status of [200, 400, 503]) {
    it(`does not apply a delayed ${status} recovery response to a newer link`, () => {
      let releaseFirst!: () => void;
      let firstStarted = false;
      const gate = new Cypress.Promise<void>((resolve) => { releaseFirst = resolve; });
      cy.intercept({ pathname: '/api/**' }, { statusCode: 503, body: { message: 'unmocked API' } });
      cy.intercept('POST', '**/api/auth/account/deletion/recovery/info', (request) => {
        request.reply({ statusCode: 200, body: { success: true, data: { scheduledFor: '2099-12-31T09:00:00Z' } } });
      }).as('recoveryInfo');
      cy.intercept('POST', '**/api/auth/account/deletion/recovery', (request) => {
        if (request.body.token === 'first-token') {
          firstStarted = true;
          request.alias = 'firstRecovery';
          const body = status === 400
            ? { success: false, code: 'RECOVERY_LINK_EXPIRED', message: 'expired old result' }
            : { success: status === 200, message: 'old result' };
          return gate.then(() => request.reply({ statusCode: status, body }));
        }
        expect(request.body.token).to.equal('second-token');
        request.alias = 'secondRecovery';
        request.reply({ statusCode: 200, body: { success: true } });
      });

      cy.visit('/account/deletion/recovery?token=first-token');
      cy.wait('@recoveryInfo');
      cy.get('[data-testid="account-recovery-submit"]').click();
      cy.wrap(null).should(() => expect(firstStarted).to.equal(true));
      cy.window().then((window) => {
        window.history.pushState(window.history.state, '', '/account/deletion/recovery?token=second-token');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      cy.wait('@recoveryInfo');
      cy.location('search').should('not.contain', 'token');
      cy.then(() => releaseFirst());
      cy.wait('@firstRecovery');
      cy.get('[data-testid="account-recovery-header"]').should('contain.text', '탈퇴 예약 취소');
      cy.get('[data-testid="account-recovery-submit"]').should('be.enabled').click();
      cy.wait('@secondRecovery');
      cy.get('[data-testid="account-recovery-header"]').should('contain.text', '계정 복구 완료');
    });
  }

});
