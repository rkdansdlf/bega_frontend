/// <reference types="cypress" />

import {
  ALL_STADIUMS,
  interceptBaseApis,
  interceptGuestSession,
  visitStadiumGuide,
  withinVisibleStadiumSeatMap,
} from '../support/stadiumSeatmap';
import { lowContrastText, readabilityFindings } from '../support/clippedControls';

const STADIUM_PLACE_ALIASES: Record<string, string> = {
  JAMSIL: '@getJamsilPlaces',
  INCHEON: '@getIncheonPlaces',
  DAEGU: '@getDaeguPlaces',
  DAEJEON: '@getDaejeonPlaces',
  GOCHEOK: '@getGocheokPlaces',
  GWANGJU: '@getGwangjuPlaces',
  CHANGWON: '@getChangwonPlaces',
  SAJIK: '@getSajikPlaces',
  SUWON: '@getSuwonPlaces',
};
type CypressWaitAlias = `@${string}`;

describe('Stadium SeatMap — Split Spec Smoke', () => {
  beforeEach(() => {
    cy.intercept('GET', 'https://dapi.kakao.com/**', { forceNetworkError: true }).as('kakaoSdkFail');
  });

  it('9개 공식 구장은 좌석도 fallback 없이 렌더되어야 한다', () => {
    visitStadiumGuide();

    let isFirstIteration = true;

    ALL_STADIUMS.forEach((stadium) => {
      cy.get('#stadium-guide-select').select(stadium.stadiumId);

      const placeAlias = STADIUM_PLACE_ALIASES[stadium.stadiumId] as CypressWaitAlias | undefined;
      if (!isFirstIteration && placeAlias) {
        cy.wait(placeAlias);
      }
      isFirstIteration = false;

      const venueKey = stadium.stadiumId.toLowerCase();
      withinVisibleStadiumSeatMap(() => {
        cy.get(`[data-testid="${venueKey}-seatmap-transform-layer"]`, { timeout: 12000 })
          .filter(':visible')
          .should('have.length.greaterThan', 0);

        cy.get('[data-testid="stadium-seatmap-loading"]', { timeout: 2000 }).should('not.exist');
        cy.get('[data-testid="stadium-seatmap-manual-required"]').should('not.exist');
        cy.get('[data-testid="stadium-seatmap-error"]').should('not.exist');
      });
    });
  });

  // 구역 상세와 안내 카드는 구장마다 다른 글을 담는다. 글자를 200%로 키워 한 구장씩 넘겨 보며 끊기거나 가려진 곳을 모은다
  // (docs/design-integrity-escape-analysis.md §28).
  const isCode = (finding: string) => /[A-Za-z]+[_=]|\dx\d|correctedLabel/.test(finding);
  const pageFindings = (page: HTMLElement) => [
    ...readabilityFindings(page, undefined, '[class*="overflow-x-auto"], .seatmap-block-detail'),
    ...lowContrastText(page),
  ];
  // 드롭다운과 검색 칸은 글자가 칸을 넘쳐도 DOM 에 드러나지 않으므로 고른 구장 이름과 안내 문구의 너비를 직접 잰다.
  const fieldFindings = (page: HTMLElement) => Array.from(page.querySelectorAll<HTMLInputElement | HTMLSelectElement>('select, input[placeholder]'))
    .filter((field) => field.getBoundingClientRect().width > 0)
    .flatMap((field) => {
      const win = field.ownerDocument.defaultView!;
      const box = win.getComputedStyle(field);
      const isSelect = field.tagName === 'SELECT';
      const text = isSelect ? (field as HTMLSelectElement).selectedOptions[0].text : (field as HTMLInputElement).placeholder;
      const font = isSelect ? box : win.getComputedStyle(field, '::placeholder');
      const context = field.ownerDocument.createElement('canvas').getContext('2d')!;
      context.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      const room = field.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
      return context.measureText(text).width > room ? [`text does not fit its field: ${text}`] : [];
    });
  const visibleElement = (doc: Document, selector: string) =>
    Array.from(doc.querySelectorAll<HTMLElement>(selector)).find((element) => element.getBoundingClientRect().width > 0);

  ([[320, 'light'], [390, 'dark'], [1280, 'light']] as const).forEach(([width, theme]) => {
    it(`${width}px·200%(${theme})에서 9개 구장의 구역 상세와 안내를 읽고 누를 수 있다`, () => {
      const findings: string[] = [];
      cy.viewport(width, 900);
      interceptGuestSession();
      interceptBaseApis();
      cy.visit('/stadium', {
        onBeforeLoad(win) {
          win.localStorage.setItem('kbo-theme', theme);
          win.document.documentElement.style.fontSize = '32px';
        },
      });
      cy.wait('@getStadiums');

      ALL_STADIUMS.forEach(({ stadiumId }) => {
        const key = stadiumId.toLowerCase();
        const map = `[data-testid="${key}-seatmap-transform-layer"]:visible, [data-testid="${key}-seatmap-viewport"]:visible`;
        cy.get('#stadium-guide-select').select(stadiumId, { force: true });
        // 구역 검색 목록은 구역을 고르면 접히므로 먼저 읽는다. 휴대폰에서는 데스크톱 배치가 잠깐 그려졌다 바뀌므로 자리 잡을 때까지 기다린다.
        cy.get(map, { timeout: 12000 }).should('exist');
        cy.get<HTMLElement>('.stadium-guide-page').should(($page) => {
          expect([...pageFindings($page[0]), ...fieldFindings($page[0])].filter((finding) => !isCode(finding)), `${stadiumId} 구역을 고르기 전`).to.deep.equal([]);
        });
        cy.get(map).find('[role="button"][tabindex="0"]').eq(3).then(($block) => {
          $block[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        cy.document().should((doc) => {
          const detail = visibleElement(doc, '.seatmap-block-detail');
          expect(detail?.querySelector('[aria-label="닫기"]'), `${stadiumId} 구역 상세`).to.not.equal(null);
          if (detail!.dataset.snap) expect(detail!.dataset.snap, `${stadiumId} 시트가 열림`).to.equal('half');
          expect(detail!.getAnimations().length, `${stadiumId} 시트가 다 올라옴`).to.equal(0);
        }).then((doc) => {
          const detail = visibleElement(doc, '.seatmap-block-detail')!;
          const page = doc.querySelector<HTMLElement>('.stadium-guide-page')!;
          const found = [
            ...readabilityFindings(detail), ...lowContrastText(detail),
            ...pageFindings(page),
          ];
          if (detail.scrollWidth > detail.clientWidth + 1) found.push('detail is wider than its box');
          if (detail.classList.contains('seatmap-bottom-sheet') && detail.scrollHeight > detail.clientHeight + 1) found.push(`sheet content is taller than the sheet: ${detail.scrollHeight}/${detail.clientHeight}`);
          if (doc.documentElement.scrollWidth > doc.documentElement.clientWidth) found.push('page is wider than the screen');
          findings.push(...[...new Set(found)].filter((finding) => !isCode(finding)).map((finding) => `${stadiumId}: ${finding}`));

          const close = Array.from(detail.querySelectorAll<HTMLElement>('[aria-label="닫기"]')).find((button) => button.getBoundingClientRect().width > 0)!;
          if (detail.classList.contains('seatmap-bottom-sheet')) {
            const box = close.getBoundingClientRect();
            const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            if (box.width < 44 || box.height < 44 || !close.contains(hit)) findings.push(`${stadiumId}: close button cannot be pressed`);
          }
        });
        if (stadiumId === 'JAMSIL' || stadiumId === 'INCHEON') {
          cy.screenshot(`stadium-block-detail-${width}-${theme}-${key}`, { capture: 'viewport' });
        }
        cy.document().then((doc) => {
          const detail = visibleElement(doc, '.seatmap-block-detail')!;
          detail.querySelector<HTMLElement>('[aria-label="닫기"]')!.click();
        });
        cy.get(`[data-testid="${key}-seatmap-zoom-in"]:visible`).first().scrollIntoView().click();
        cy.get(map).first().closest('[data-zoom]').invoke('attr', 'data-zoom').then((zoom) => {
          expect(Number(zoom), `${stadiumId} 확대`).to.be.greaterThan(1);
        });
      });

      cy.then(() => expect(findings).to.deep.equal([]));
    });
  });
});
