/// <reference types="cypress" />

export {};

type Theme = 'light' | 'dark';

describe('shared footer responsive layout', () => {
  for (const width of [320, 390]) {
    for (const rootFontSize of [16, 32]) {
      for (const theme of ['light', 'dark'] as const satisfies readonly Theme[]) {
        it(`${width}px / ${rootFontSize}px / ${theme}`, () => {
          const origin = new URL(String(Cypress.config('baseUrl')));
          expect(origin.hostname).to.equal('127.0.0.1');
          cy.viewport(width, 844);
          cy.intercept({ url: '**', middleware: true }, (request) => {
            if (new URL(request.url).origin !== origin.origin) {
              request.reply({ forceNetworkError: true, log: false });
            }
          });
          cy.intercept({ pathname: /^\/api(?:\/|$)/ }, { statusCode: 503, body: { code: 'SYNTHETIC_UNAVAILABLE' } });
          cy.intercept('GET', '**/api/auth/mypage*', { statusCode: 401, body: {} });
          cy.intercept('POST', '**/api/auth/reissue*', { statusCode: 401, body: {} });

          cy.visit('/terms', { onBeforeLoad: (win) => {
            win.localStorage.clear();
            win.sessionStorage.clear();
            win.localStorage.setItem('kbo-theme', theme);
            win.document.documentElement.classList.toggle('dark', theme === 'dark');
            win.document.documentElement.style.fontSize = `${rootFontSize}px`;
            win.document.documentElement.style.scrollBehavior = 'auto';
          } });

          cy.get('[data-testid="site-footer"]').scrollIntoView().should(($footer) => {
            const footer = $footer[0] as HTMLElement;
            const grid = footer.querySelector(':scope > div > .grid') as HTMLElement | null;
            expect(grid, 'footer sections are grouped in a grid').not.to.equal(null);
            const columns = winColumns(grid!);
            expect(columns, 'mobile footer uses one readable column').to.equal(1);
            const sections = Array.from(grid!.children).slice(0, 2) as HTMLElement[];
            expect(sections).to.have.length(2);
            const gridRect = grid!.getBoundingClientRect();
            for (const section of sections) {
              const sectionRect = section.getBoundingClientRect();
              expect(sectionRect.width, 'footer section has full mobile width').to.be.at.least(gridRect.width - 1);
            }

            const links = Array.from(grid!.querySelectorAll<HTMLAnchorElement>('a[href^="/"]'));
            expect(links.length).to.be.greaterThan(0);
            for (const link of links) {
              const linkRect = link.getBoundingClientRect();
              expect(linkRect.left, `${link.textContent?.trim()} left bound`).to.be.at.least(gridRect.left - 1);
              expect(linkRect.right, `${link.textContent?.trim()} right bound`).to.be.at.most(gridRect.right + 1);
              expect(link.scrollWidth, `${link.textContent?.trim()} is not clipped`).to.be.at.most(link.clientWidth + 1);
              const range = link.ownerDocument.createRange();
              range.selectNodeContents(link);
              const lines = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
              expect(lines.length, `${link.textContent?.trim()} remains a single readable line`).to.equal(1);
            }
          });

          cy.document().should((document) => {
            expect(document.documentElement.classList.contains('dark')).to.equal(theme === 'dark');
            expect(document.defaultView!.getComputedStyle(document.documentElement).fontSize).to.equal(`${rootFontSize}px`);
            expect(Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)).to.be.at.most(width);
          });
          cy.screenshot(`footer-responsive-${width}-${rootFontSize}-${theme}`, { capture: 'viewport' });
          cy.window().then((win) => win.scrollTo(0, win.document.documentElement.scrollHeight));
          cy.get('[data-testid="site-footer"] .border-t').should(($copyright) => {
            const copyrightBottom = $copyright[0].getBoundingClientRect().bottom;
            const dock = $copyright[0].ownerDocument.querySelector('[data-testid="public-mobile-bottom-nav"]');
            expect(dock, 'mobile dock exists while the footer is reached').not.to.equal(null);
            expect(copyrightBottom, 'footer copyright clears the mobile dock at page bottom')
              .to.be.at.most(dock!.getBoundingClientRect().top);
          });
        });
      }
    }
  }
});

const winColumns = (grid: HTMLElement): number => {
  const view = grid.ownerDocument.defaultView;
  if (!view) return 0;
  return view.getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
};
