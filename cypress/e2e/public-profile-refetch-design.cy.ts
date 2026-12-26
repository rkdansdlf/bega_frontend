/// <reference types="cypress" />
import { seedCypressAuthState } from '../support/auth';
import { lowContrastText, readabilityFindings } from '../support/clippedControls';

// 화면 크기, 글자 크기, 테마의 모든 조합 대신 결함을 잡는 데 필요한 칸만 남겼다 (docs/design-integrity-escape-analysis.md §26-2).
describe('Public profile cached refetch failure', () => {
  for (const [width, font, theme] of [[320, 16, 'light'], [320, 32, 'dark'], [390, 16, 'dark'], [1280, 32, 'light']] as const) {
  it(`${width}px ${font}px ${theme}: retains the profile on 503, retries, and treats a later 404 as missing`, () => {
    const origin = new URL(String(Cypress.config('baseUrl'))).origin;
    expect(new URL(origin).hostname).to.equal('127.0.0.1');
    let status = 200, requests = 0, writes = 0;
    cy.intercept({ url: '**', middleware: true }, (req) => {
      const url = new URL(req.url);
      if (url.origin !== origin) return req.reply({ forceNetworkError: true });
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) { writes++; return req.reply({ statusCode: 503 }); }
    });
    cy.intercept('**/api/**', { statusCode: 503 });
    const viewer = { id: 95002, email: 'viewer@example.invalid', name: '합성 방문자', handle: 'synthetic_viewer', role: 'ROLE_USER', favoriteTeam: null, hasPassword: true, profileImageUrl: null };
    cy.intercept('GET', '**/auth/mypage*', { body: { success: true, data: viewer } });
    cy.intercept('GET', /\/api\/users\/profile\/(?:%40|@)?synthetic_refetch(?:\?|$)/, (req) => {
      requests++; req.alias = 'profileRead';
      req.reply(status === 200 ? { body: { success: true, data: { name: '합성 프로필', handle: '@synthetic_refetch', favoriteTeam: null, bio: '합성 소개', cheerPoints: 0 } } }
        : { statusCode: status, body: { code: 'SYNTHETIC_ERROR' } });
    });
    cy.intercept('GET', '**/api/cheer/user/synthetic_refetch/posts*', { body: { content: [], last: true, totalElements: 0, totalPages: 0, number: 0, size: 20 } });
    cy.clock(Date.UTC(2099, 0, 1), ['Date']);
    cy.viewport(width, width === 1280 ? 900 : 844);
    cy.visit('/profile/@synthetic_refetch', { onBeforeLoad(win) { seedCypressAuthState(win, viewer, undefined, { theme }); win.document.documentElement.style.fontSize = `${font}px`; } });
    cy.wait('@profileRead'); cy.contains('h1', '합성 프로필').should('be.visible');
    cy.document().then((doc) => {
      expect(doc.defaultView!.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
      expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
    });
    const navigate = (path: string) => cy.window().then((win) => { win.history.pushState({}, '', path); win.dispatchEvent(new PopStateEvent('popstate')); });
    cy.then(() => { status = 503; }); cy.tick(61000); navigate('/notice');
    cy.contains('h1', '합성 프로필').should('not.exist'); navigate('/profile/@synthetic_refetch');
    cy.wait('@profileRead').its('response.statusCode').should('eq', 503);
    cy.contains('h1', '합성 프로필').should('be.visible');
    cy.contains('[role="alert"]', '프로필을 다시 불러오지 못했습니다').should('be.visible');
    cy.get('[role="alert"]').then(($alert) => {
      const el = $alert[0], rect = el.getBoundingClientRect(), button = el.querySelector('button')!.getBoundingClientRect();
      expect(rect.left).to.be.at.least(-1); expect(rect.right).to.be.at.most(width + 1);
      expect(el.scrollWidth).to.be.at.most(el.clientWidth + 1);
      expect(button.width).to.be.at.least(44); expect(button.height).to.be.at.least(44);
      expect([...readabilityFindings(el), ...lowContrastText(el)], 'refetch alert').to.deep.equal([]);
    });
    cy.screenshot(`profile-refetch-${width}-${font}-${theme}`, { capture: 'viewport' });
    cy.then(() => { status = 200; }); cy.contains('[role="alert"] button', '다시 시도').click();
    cy.wait('@profileRead').its('response.statusCode').should('eq', 200);
    cy.contains('[role="alert"]', '프로필을 다시 불러오지 못했습니다').should('not.exist');
    cy.then(() => { status = 403; }); cy.tick(61000); navigate('/notice');
    cy.contains('h1', '합성 프로필').should('not.exist'); navigate('/profile/@synthetic_refetch');
    cy.wait('@profileRead').its('response.statusCode').should('eq', 403);
    cy.contains('h1', '합성 프로필').should('not.exist');
    cy.contains('프로필을 불러오지 못했습니다.').should('be.visible');
    cy.then(() => { status = 200; }); cy.contains('[role="alert"] button', '다시 시도').click();
    cy.wait('@profileRead').its('response.statusCode').should('eq', 200);
    cy.contains('h1', '합성 프로필').should('be.visible');
    cy.then(() => { status = 404; }); cy.tick(61000); navigate('/notice');
    cy.contains('h1', '합성 프로필').should('not.exist'); navigate('/profile/@synthetic_refetch');
    cy.wait('@profileRead').its('response.statusCode').should('eq', 404);
    cy.contains('사용자를 찾을 수 없습니다.').should('be.visible');
    cy.then(() => { expect(requests).to.be.at.least(4); expect(writes).to.equal(0); });
  });
  }
});
