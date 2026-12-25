/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';
import { outsideBox, splitWords, truncatedLabels } from '../support/clippedControls';

type Theme = 'light' | 'dark';

const testUser = {
  id: 123,
  email: 'mate-card-layout@example.com',
  name: 'Mate Card QA',
  handle: 'matecardqa',
  role: 'ROLE_USER',
  favoriteTeam: 'HH',
  profileImageUrl: null,
  hasPassword: true,
};

const party = {
  id: 987,
  hostId: 234,
  hostHandle: '@matecardhost',
  hostName: '합성검증용아주긴호스트이름',
  hostBadge: 'VERIFIED',
  hostAverageRating: 4.8,
  hostReviewCount: 12,
  teamId: 'SS',
  cheeringSide: 'HOME',
  gameDate: '2026-12-12',
  gameTime: '18:30',
  stadium: '대구삼성라이온즈파크',
  homeTeam: 'SS',
  awayTeam: 'KIA',
  section: '1루 내야 블루존 지정 좌석',
  maxParticipants: 4,
  currentParticipants: 2,
  description: '반응형 카드 합성 검증 데이터입니다.',
  ticketVerified: true,
  ticketPrice: 26000,
  status: 'PENDING',
  reservationDepositAmount: null,
  hostTrustMetrics: null,
  createdAt: '2026-12-01T00:00:00Z',
};

const viewports = [
  { width: 320, height: 844 },
  { width: 390, height: 844 },
] as const;
const themes: Theme[] = ['light', 'dark'];
const rootTextSizes = [16, 32] as const;

describe('Mate party card mobile layout', () => {
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.mockAPI();
    cy.failOnUnexpectedApi401();
  });

  viewports.forEach(({ width, height }) => {
    themes.forEach((theme) => {
      rootTextSizes.forEach((rootTextSize) => {
        it(`keeps party status, venue, seat, and host readable at ${width}px, ${theme}, ${rootTextSize}px`, () => {
          let writeRequests = 0;

          cy.intercept({ method: 'GET', pathname: '/api/parties' }, {
            statusCode: 200,
            body: { content: [party], totalElements: 1, totalPages: 1, number: 0, size: 9 },
          }).as('mateCardParties');
          cy.intercept('GET', '**/auth/mypage*', {
            statusCode: 200,
            body: { success: true, data: testUser },
          });
          cy.intercept('GET', '**/api/parties/search-terms/popular*', {
            statusCode: 200,
            body: [],
          });
          cy.intercept({ url: '**', middleware: true }, (request) => {
            const requestUrl = new URL(request.url);
            const appOrigin = new URL(String(Cypress.config('baseUrl'))).origin;

            if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
              writeRequests += 1;
              request.reply({ statusCode: 503, body: 'synthetic writes are blocked' });
              return;
            }

            if (requestUrl.origin !== appOrigin) {
              request.reply({ forceNetworkError: true, log: false });
            }
          });

          cy.viewport(width, height);
          cy.visit('/mate', {
            onBeforeLoad(win) {
              seedCypressAuthState(win, testUser, 'mate-card-layout-token', { theme });
              win.document.documentElement.style.fontSize = `${rootTextSize}px`;
            },
          });

          cy.window().then((win) => {
            win.document.documentElement.classList.toggle('dark', theme === 'dark');
            expect(win.getComputedStyle(win.document.documentElement).fontSize).to.eq(`${rootTextSize}px`);
            expect(win.document.documentElement.classList.contains('dark')).to.eq(theme === 'dark');
          });
          cy.wait('@mateCardParties');
          cy.get('[data-testid="mate-party-card"]', { timeout: 15000 }).should('have.length', 1);
          cy.get('[data-testid="mate-party-card"]').first().then(($el) => {
            $el[0].scrollIntoView({ block: 'center', behavior: 'instant' });
          });

          cy.get('[data-testid="mate-party-card"]').then(($cards) => {
            const card = $cards[0] as HTMLElement;
            const cardRect = card.getBoundingClientRect();
            const status = card.querySelector<HTMLElement>('.mate-party-card__status')!;
            const dateTime = card.querySelector<HTMLElement>('.mate-party-card__date-time')!;
            const matchup = card.querySelector<HTMLElement>('.mate-party-card__matchup')!;
            const venueDetails = card.querySelector<HTMLElement>('.mate-party-card__venue-details')!;
            const hostIdentity = card.querySelector<HTMLElement>('.mate-party-card__host-identity')!;
            const hostName = card.querySelector<HTMLElement>('.mate-party-card__host-name')!;
            const hostMetrics = card.querySelector<HTMLElement>('.mate-party-card__host-metrics')!;
            const favorite = card.querySelector<HTMLElement>('[data-testid="mate-party-card-favorite"]')!;
            const statusRect = status.getBoundingClientRect();
            const dateTimeRect = dateTime.getBoundingClientRect();
            const matchupRect = matchup.getBoundingClientRect();
            const venueRect = venueDetails.getBoundingClientRect();
            const hostIdentityRect = hostIdentity.getBoundingClientRect();
            const hostMetricsRect = hostMetrics.getBoundingClientRect();
            const favoriteRect = favorite.getBoundingClientRect();

            expect(statusRect.width, 'status label keeps usable width').to.be.greaterThan(48);
            expect(statusRect.left, 'status stays inside card').to.be.at.least(cardRect.left);
            expect(statusRect.right, 'status stays inside card').to.be.at.most(cardRect.right + 1);
            expect(statusRect.top, 'status follows the date and time').to.be.at.least(dateTimeRect.bottom - 1);
            expect(statusRect.top, 'status clears the favorite button').to.be.at.least(favoriteRect.bottom - 1);
            expect(venueRect.top, 'venue and seat details follow the matchup on mobile').to.be.at.least(matchupRect.bottom - 1);
            expect(venueRect.width, 'venue details use the available card width').to.be.greaterThan(150);
            expect(venueDetails.scrollWidth, 'venue and seat text can wrap').to.be.at.most(venueDetails.clientWidth + 1);
            expect(hostIdentityRect.width, 'host name receives a full mobile row').to.be.greaterThan(150);
            expect(hostMetricsRect.top, 'host metrics move below the host identity on mobile')
              .to.be.at.least(hostIdentityRect.bottom - 1);
            expect(getComputedStyle(hostName).whiteSpace, 'host name can wrap').to.eq('normal');
            expect(getComputedStyle(hostName).textOverflow, 'host name is not ellipsized').not.to.eq('ellipsis');
            expect(hostName.textContent).to.include('아주긴호스트이름');
            // 띄어쓰기 없는 긴 호스트 이름은 어디서든 나뉘어야 상자를 벗어나지 않는다.
            expect(splitWords(card).filter((word) => word !== party.hostName), 'words split across lines').to.deep.equal([]);
            expect(truncatedLabels(card), 'labels cut with an ellipsis').to.deep.equal([]);
            expect(outsideBox(card, 'p, span, img, button'), 'outside the card').to.deep.equal([]);
            expect(cardRect.left, 'card stays within viewport').to.be.at.least(-1);
            expect(cardRect.right, 'card stays within viewport').to.be.at.most(width + 1);
          });

          cy.document().then((document) => {
            expect(
              Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
              'page has no horizontal overflow',
            ).to.be.at.most(document.documentElement.clientWidth + 1);
          });
          cy.get('.mate-party-card__venue-details').then(($el) => {
            $el[0].scrollIntoView({ block: 'center', behavior: 'instant' });
          });
          cy.screenshot(`mate-party-card-${width}-${theme}-${rootTextSize}px-venue`, { capture: 'viewport' });
          cy.get('.mate-party-card__host-details').then(($el) => {
            $el[0].scrollIntoView({ block: 'center', behavior: 'instant' });
          });
          cy.screenshot(`mate-party-card-${width}-${theme}-${rootTextSize}px-host`, { capture: 'viewport' });
          cy.then(() => expect(writeRequests, 'no API writes were sent').to.eq(0));
        });
      });
    });
  });
});
