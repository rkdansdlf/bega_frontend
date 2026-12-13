/// <reference types="cypress" />

describe('Leaderboard failure message word wrapping', () => {
  for (const width of [320, 390]) {
    for (const theme of ['light', 'dark'] as const) {
      it(`${width}px enlarged text, ${theme}`, () => {
        const origin = new URL(String(Cypress.config('baseUrl')));
        expect(origin.hostname).to.equal('127.0.0.1');
        cy.intercept({ url: '**', middleware: true }, (req) => {
          if (new URL(req.url).origin !== origin.origin) req.reply({ statusCode: 204, log: false });
        });
        cy.intercept({ pathname: /^\/api\// }, { statusCode: 503, body: { code: 'SYNTHETIC_UNAVAILABLE' } });
        cy.intercept({ method: 'GET', pathname: '/api/auth/mypage' }, { statusCode: 401, body: { code: 'SYNTHETIC_GUEST' } });
        cy.intercept({ method: 'POST', pathname: '/api/auth/reissue' }, { statusCode: 401, body: { code: 'SYNTHETIC_GUEST' } });
        cy.viewport(width, 844);
        cy.visit('/leaderboard', { onBeforeLoad(win) {
          win.localStorage.clear();
          win.sessionStorage.clear();
          win.localStorage.setItem('kbo-theme', theme);
          win.document.documentElement.classList.toggle('dark', theme === 'dark');
          win.document.documentElement.style.fontSize = '32px';
        } });
        cy.get('[data-testid="leaderboard-error"]', { timeout: 20000 }).should('be.visible').then(($error) => {
          const paragraph = $error.find('p')[1];
          const node = paragraph.firstChild;
          expect(node).not.to.equal(null);
          const text = node!.textContent!;
          const start = text.indexOf('버튼으로');
          expect(start).to.be.greaterThan(-1);
          const range = paragraph.ownerDocument.createRange();
          range.setStart(node!, start);
          range.setEnd(node!, start + '버튼으로'.length);
          const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
          expect(rects, 'word is rendered on one line').to.have.length(1);
          expect(rects[0].left).to.be.at.least(0);
          expect(rects[0].right).to.be.at.most(width);
          expect(paragraph.scrollWidth).to.be.at.most(paragraph.clientWidth + 1);
          $error[0].scrollIntoView({ block: 'center', behavior: 'instant' });
        });
        cy.screenshot(`leaderboard-error-${width}-${theme}`, { capture: 'viewport' });
      });
    }
  }
});
