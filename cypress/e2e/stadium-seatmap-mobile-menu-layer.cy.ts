/// <reference types="cypress" />

import { withoutServiceWorker } from '../support/requestIsolation';
import { interceptBaseApis, interceptGuestSession } from '../support/stadiumSeatmap';

// The mobile seat map bottom sheet is position: fixed in the root stacking context, while the mobile
// hamburger menu (.mobile-menu-layer) lives inside the sticky z-[60] header. A sheet layered at or
// above the header would paint over the open menu and swallow its taps, so hit-test the menu where
// it overlaps the sheet.
const SHEET_TEST_ID = 'jamsil-seatmap-bottom-sheet';

type Rect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

function getVisible(selector: string) {
  return cy.get(selector, { timeout: 10000 }).filter(':visible').first();
}

function selectJamsilBlock(query: string, itemTestId: string) {
  getVisible('[data-testid="jamsil-block-search"]').clear();
  getVisible('[data-testid="jamsil-block-search"]').type(query);
  getVisible(`[data-testid="${itemTestId}"]`).scrollIntoView().click();
}

function verticalOverlap(a: Rect, b: Rect) {
  return { top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) };
}

function createsStackingContext(element: Element, win: Window) {
  const style = win.getComputedStyle(element);
  const parentStyle = element.parentElement ? win.getComputedStyle(element.parentElement) : null;
  const isFlexOrGridItem = Boolean(parentStyle && /flex|grid/.test(parentStyle.display));
  return (
    (style.zIndex !== 'auto' && (style.position !== 'static' || isFlexOrGridItem))
    || style.position === 'fixed'
    || style.position === 'sticky'
    || style.transform !== 'none'
    || style.filter !== 'none'
    || style.backdropFilter !== 'none'
    || style.perspective !== 'none'
    || Number(style.opacity) < 1
    || style.isolation === 'isolate'
    || style.mixBlendMode !== 'normal'
    || /layout|paint|strict|content/.test(style.contain)
  );
}

// The outermost stacking-context ancestor (or the element itself) directly below the root context.
function rootStackingParticipant(element: Element, win: Window) {
  let participant: Element = element;
  for (let node: Element | null = element; node && node !== win.document.documentElement; node = node.parentElement) {
    if (createsStackingContext(node, win)) participant = node;
  }
  return participant;
}

describe('Stadium SeatMap — mobile menu layer above bottom sheet', () => {
  withoutServiceWorker();

  beforeEach(() => {
    cy.intercept('GET', 'https://dapi.kakao.com/**', { forceNetworkError: true }).as('kakaoSdkFail');
  });

  afterEach(() => {
    cy.viewport(1280, 720);
  });

  it('좌석 구역 선택 후 햄버거 메뉴를 열면 하단 시트가 메뉴를 가리거나 막지 않는다', () => {
    cy.viewport(390, 844);
    interceptGuestSession();
    interceptBaseApis();
    cy.visit('/stadium');
    cy.wait('@getStadiums');
    cy.wait('@getJamsilPlaces');

    cy.get('[data-testid="stadium-guide-mobile-panels"]', { timeout: 10000 }).should('be.visible');
    selectJamsilBlock('101B', 'jamsil-section-finder-item-accessible-first');
    getVisible(`[data-testid="${SHEET_TEST_ID}"]`).should('contain', '1루 휠체어석');

    cy.scrollTo('top');
    getVisible('button[aria-label="메뉴 열기"]').click();
    cy.get('.mobile-menu-layer.is-open', { timeout: 10000 }).should('exist');
    // The panel is loaded on first open, and the empty popup already has its settled style.
    cy.get('#mobile-menu-popup a[href]').should('have.length.at.least', 4);
    // Wait for the open transition so hit-testing sees the settled popup.
    cy.get('#mobile-menu-popup').should(($popup) => {
      const settled = (element: Element) => {
        const style = getComputedStyle(element);
        return style.opacity === '1' && /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(style.transform);
      };
      expect(settled($popup[0]), 'popup open transition settled').to.eq(true);
      $popup.find('[data-mobile-menu-section]').each((_, section) => {
        expect(settled(section), 'menu section open transition settled').to.eq(true);
      });
    });
    // Not `:visible` — Cypress counts a covered position: fixed element as hidden, which is the point here.
    cy.get(`[data-testid="${SHEET_TEST_ID}"]`).should('exist');

    cy.window().then((win) => {
      const doc = win.document;
      const sheet = Array.from(doc.querySelectorAll(`[data-testid="${SHEET_TEST_ID}"]`))
        .find((element) => element.getBoundingClientRect().height > 0) as HTMLElement | undefined;
      const popup = doc.getElementById('mobile-menu-popup');
      const layer = doc.querySelector('.mobile-menu-layer.is-open');
      expect(sheet, 'visible bottom sheet').to.exist;
      expect(popup, 'mobile menu popup').to.exist;
      expect(layer, 'open mobile menu layer').to.exist;

      const sheetRect = sheet!.getBoundingClientRect();
      const popupRect = popup!.getBoundingClientRect();
      const overlap = verticalOverlap(sheetRect, popupRect);
      expect(overlap.bottom - overlap.top, 'menu popup and sheet overlap vertically').to.be.greaterThan(40);

      const assertMenuOnTop = (x: number, y: number, label: string) => {
        const hit = doc.elementFromPoint(x, y);
        expect(hit, `${label} hit (${Math.round(x)}, ${Math.round(y)})`).to.exist;
        expect(sheet!.contains(hit), `${label} not inside bottom sheet`).to.eq(false);
        expect(layer!.contains(hit), `${label} inside .mobile-menu-layer`).to.eq(true);
      };

      const xs = [popupRect.left + 24, (popupRect.left + popupRect.right) / 2, popupRect.right - 24];
      const ys = [overlap.top + 8, (overlap.top + overlap.bottom) / 2, overlap.bottom - 8];
      xs.forEach((x) => ys.forEach((y) => assertMenuOnTop(x, y, 'popup point')));

      const overlappingLinks = Array.from(popup!.querySelectorAll('a[href]'))
        .map((link) => ({ link, rect: link.getBoundingClientRect() }))
        .filter(({ rect }) => rect.height > 0 && rect.bottom > sheetRect.top && rect.top < sheetRect.bottom);
      expect(overlappingLinks.length, 'menu links overlapping the sheet').to.be.greaterThan(0);
      overlappingLinks.forEach(({ link, rect }) => {
        const top = Math.max(rect.top, sheetRect.top);
        const bottom = Math.min(rect.bottom, sheetRect.bottom);
        const x = (rect.left + rect.right) / 2;
        const y = (top + bottom) / 2;
        const hit = doc.elementFromPoint(x, y);
        expect(link.contains(hit), `menu link "${link.textContent?.trim()}" receives the hit`).to.eq(true);
        assertMenuOnTop(x, y, `menu link "${link.textContent?.trim()}"`);
      });

      // Stacking order: the sheet's root-level participant must sit below the header that hosts the menu.
      const sheetRoot = rootStackingParticipant(sheet!, win);
      const menuRoot = rootStackingParticipant(layer!, win);
      expect(menuRoot.tagName, 'menu layer is stacked via the sticky header').to.eq('HEADER');
      const sheetZ = Number.parseInt(win.getComputedStyle(sheetRoot).zIndex, 10) || 0;
      const menuZ = Number.parseInt(win.getComputedStyle(menuRoot).zIndex, 10) || 0;
      expect(sheetZ, 'bottom sheet root z-index below header z-index').to.be.lessThan(menuZ);
    });
  });
});
