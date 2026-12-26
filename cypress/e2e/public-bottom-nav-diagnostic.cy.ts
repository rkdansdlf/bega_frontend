/// <reference types="cypress" />

import { lowContrastText, splitWords } from '../support/clippedControls';

describe('Public bottom navigation synthetic geometry', () => {
  for (const width of [320, 390]) {
    for (const font of [16, 32]) {
      for (const theme of ['light', 'dark'] as const) {
        it(`${width}px / ${font}px / ${theme}`, () => {
          const origin = new URL(String(Cypress.config('baseUrl')));
          expect(origin.hostname).to.equal('127.0.0.1');
          cy.intercept({ url: '**', middleware: true }, (req) => {
            if (new URL(req.url).origin !== origin.origin) req.reply({ statusCode: 204, log: false });
          });
          cy.intercept('**/api/**', { statusCode: 503, body: { code: 'SYNTHETIC_UNAVAILABLE' } });
          cy.intercept('GET', '**/auth/mypage*', { statusCode: 401, body: { code: 'SYNTHETIC_GUEST' } });
          cy.intercept('POST', '**/auth/reissue*', { statusCode: 401, body: { code: 'SYNTHETIC_GUEST' } });
          cy.viewport(width, 844);
          cy.visit('/leaderboard', { onBeforeLoad(win) {
            win.localStorage.clear();
            win.sessionStorage.clear();
            win.localStorage.setItem('kbo-theme', theme);
            win.document.documentElement.classList.toggle('dark', theme === 'dark');
            win.document.documentElement.style.fontSize = `${font}px`;
          } });
          cy.get('[data-testid="public-mobile-bottom-nav"]').should('be.visible').then(($nav) => {
            const nav = $nav[0];
            const doc = nav.ownerDocument;
            const win = doc.defaultView!;
            expect(win.getComputedStyle(doc.documentElement).fontSize).to.equal(`${font}px`);
            expect(doc.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
            const controls = Array.from(nav.querySelectorAll<HTMLElement>('a,button'));
            expect(controls.length).to.be.at.least(4);
            const measurements = controls.map((control) => {
              const label = control.querySelector<HTMLElement>('[data-mobile-chrome-label]');
              expect(label, 'visible label').not.to.equal(null);
              const box = control.getBoundingClientRect();
              const range = doc.createRange();
              range.selectNodeContents(label!);
              const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
              const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
              return { label: label!.innerText, box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }, rects: rects.map(({ left, right, top, bottom }) => ({ left, right, top, bottom })), fontSize: win.getComputedStyle(label!).fontSize, scrollWidth: label!.scrollWidth, clientWidth: label!.clientWidth, scrollHeight: label!.scrollHeight, clientHeight: label!.clientHeight, hit: hit === control || Boolean(hit && control.contains(hit)) };
            });
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/nav-${width}-${font}-${theme}.json`, { width, font, theme, measurements });
            expect([...splitWords(nav), ...lowContrastText(nav)], 'split words and low contrast').to.deep.equal([]);
            for (const item of measurements) {
              expect(item.box.width, `${item.label} width`).to.be.at.least(44);
              expect(item.box.height, `${item.label} height`).to.be.at.least(44);
              expect(item.hit, `${item.label} pointer reachability`).to.equal(true);
              expect(item.rects.length, `${item.label} rendered`).to.be.greaterThan(0);
              expect(item.scrollWidth, `${item.label} horizontal clipping`).to.be.at.most(item.clientWidth + 1);
              expect(item.scrollHeight, `${item.label} vertical clipping`).to.be.at.most(item.clientHeight + 1);
              for (const rect of item.rects) {
                expect(rect.left, `${item.label} left`).to.be.at.least(item.box.left - 1);
                expect(rect.right, `${item.label} right`).to.be.at.most(item.box.right + 1);
                expect(rect.top, `${item.label} top`).to.be.at.least(item.box.top - 1);
                expect(rect.bottom, `${item.label} bottom`).to.be.at.most(item.box.bottom + 1);
              }
            }
          });
          const navControls = '[data-testid="public-mobile-bottom-nav"] a, [data-testid="public-mobile-bottom-nav"] button';
          cy.get(navControls).first().focus();
          for (let index = 1; index < 4; index++) {
            cy.press(Cypress.Keyboard.Keys.TAB);
            cy.get(navControls).eq(index).should('be.focused').then(($control) => {
              const el = $control[0];
              const rect = el.getBoundingClientRect();
              const hit = el.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
              expect(el.matches(':focus-visible'), 'keyboard focus is visible to CSS').to.equal(true);
              expect(hit === el || Boolean(hit && el.contains(hit)), 'focused control center is unobscured').to.equal(true);
            });
          }
          cy.screenshot(`public-bottom-nav-${width}-${font}-${theme}`, { capture: 'viewport' });
        });
      }
    }
  }
});
