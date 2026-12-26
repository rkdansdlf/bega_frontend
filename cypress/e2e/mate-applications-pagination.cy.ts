/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';
import { outsideBox, splitWords } from '../support/clippedControls';

describe('Mate host application pagination', () => {
  it('shows exact status totals and requests the selected page from the paginated APIs', () => {
    const host = {
      id: 9241,
      email: 'manage-pages@example.invalid',
      name: '페이지 호스트',
      handle: 'manage-pages-host',
      favoriteTeam: 'HH',
      role: 'ROLE_USER',
      hasPassword: true,
    };
    const party = {
      id: 99241,
      hostId: host.id,
      hostHandle: host.handle,
      hostName: host.name,
      hostBadge: 'VERIFIED',
      hostAverageRating: 4.5,
      hostReviewCount: 1,
      teamId: 'HH',
      homeTeam: '합성 홈',
      awayTeam: '합성 원정',
      status: 'PENDING',
      gameDate: '2099-05-15',
      gameTime: '18:30',
      stadium: '합성 검증 구장',
      section: '합성 좌석 구역',
      maxParticipants: 4,
      currentParticipants: 2,
      description: '합성 호스트 관리 페이지 검증',
      ticketVerified: false,
      ticketPrice: 0,
      createdAt: '2099-05-01T09:00:00Z',
    };
    const makeApplications = (status: 'pending' | 'approved' | 'rejected', count: number, firstId: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: firstId + index,
        partyId: party.id,
        applicantId: firstId + 1000 + index,
        applicantName: `${status} 신청자 ${index}`,
        applicantHandle: `synthetic-${status}-${index}`,
        applicantBadge: 'TRUSTED',
        applicantRating: 4.5,
        message: '합성 페이지 회귀 테스트 신청입니다.',
        depositAmount: 0,
        paymentType: 'DEPOSIT',
        isApproved: status === 'approved',
        isRejected: status === 'rejected',
        createdAt: '2099-05-01T09:00:00Z',
      }));
    const applicationsByStatus = {
      pending: makeApplications('pending', 61, 99300),
      approved: makeApplications('approved', 8, 99400),
      rejected: makeApplications('rejected', 3, 99500),
    };
    const origin = new URL(String(Cypress.config('baseUrl')));

    cy.intercept({ url: '**', middleware: true }, (request) => {
      const url = new URL(request.url);
      if (url.origin !== origin.origin) {
        request.reply({ statusCode: 204, log: false });
        return;
      }
      if (!url.pathname.startsWith('/api/')) {
        request.continue();
      }
    });
    cy.intercept('**/api/**', { statusCode: 503, body: { code: 'SYNTHETIC_UNMOCKED_API' } });
    cy.intercept('GET', '**/api/auth/mypage*', { statusCode: 200, body: { success: true, data: host } });
    cy.intercept('GET', '**/api/chat/my/unread-counts', { statusCode: 200, body: { success: true, data: 0 } });
    cy.intercept('GET', '**/api/notifications/my*', { statusCode: 200, body: [] });
    cy.intercept('GET', `**/api/parties/${party.id}*`, { statusCode: 200, body: party });
    cy.intercept('GET', `**/api/applications/party/${party.id}/**`, (request) => {
      const url = new URL(request.url);
      const status = url.pathname.split('/').at(-1) as keyof typeof applicationsByStatus;
      const list = applicationsByStatus[status];
      const page = Number(url.searchParams.get('page'));
      const size = Number(url.searchParams.get('size'));
      expect(size, 'bounded page size').to.equal(30);
      request.alias = `${status}ApplicationsPage${page}`;
      const totalPages = Math.ceil(list.length / size);
      request.reply({
        statusCode: 200,
        body: {
          content: list.slice(page * size, (page + 1) * size),
          number: page,
          size,
          totalElements: list.length,
          totalPages,
          last: page + 1 >= totalPages,
        },
      });
    });

    cy.viewport(1280, 900);
    cy.visit(`/mate/${party.id}/manage`, { onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      seedCypressAuthState(win, host);
    } });

    cy.wait('@pendingApplicationsPage0').its('response.statusCode').should('equal', 200);
    cy.wait('@approvedApplicationsPage0').its('response.statusCode').should('equal', 200);
    cy.wait('@rejectedApplicationsPage0').its('response.statusCode').should('equal', 200);
    cy.get('[data-testid="mate-manage-applications-tab-pending"]').should('contain.text', '대기 (61)');
    cy.get('[data-testid="mate-manage-applications-tab-approved"]').should('contain.text', '승인 (8)');
    cy.get('[data-testid="mate-manage-applications-tab-rejected"]').should('contain.text', '거절 (3)');
    cy.contains('pending 신청자 0').should('be.visible');
    cy.get('[data-testid="mate-manage-application-page-count"]').should('have.text', '1 / 3');

    cy.get('[aria-label="다음 신청 페이지"]').click();
    cy.wait('@pendingApplicationsPage1');
    cy.get('[data-testid="mate-manage-application-page-count"]').should('have.text', '2 / 3');
    cy.contains('pending 신청자 30').should('be.visible');
    cy.contains('pending 신청자 0').should('not.exist');

    cy.get('[data-testid="mate-manage-applications-tab-approved"]').click();
    cy.contains('approved 신청자 0').should('be.visible');
    cy.get('[data-testid="mate-manage-application-pagination"]').should('not.exist');
    cy.get('[data-testid="mate-manage-applications-tab-rejected"]').click();
    cy.contains('rejected 신청자 0').should('be.visible');
    cy.get('[data-testid="mate-manage-application-pagination"]').should('not.exist');
    cy.get('[data-testid="mate-manage-applications-tab-pending"]').click();
    cy.get('[data-testid="mate-manage-application-page-count"]').should('have.text', '2 / 3');
    cy.contains('pending 신청자 30').should('be.visible');
    cy.contains('pending 신청자 0').should('not.exist');

    for (const font of [16, 32]) {
      cy.viewport(320, 844);
      cy.document().then((doc) => { doc.documentElement.style.fontSize = `${font}px`; });
      cy.get('[data-testid="mate-manage-applications-runtime"]').should(($runtime) => {
        const runtime = $runtime[0];
        expect(outsideBox(runtime, 'button, p, h2, nav'), `outside the list at ${font}px`).to.deep.equal([]);
        const card = runtime.querySelector('[data-testid="manage-application-pending"]')!;
        expect(outsideBox(card, 'p, button, div'), `outside the application at ${font}px`).to.deep.equal([]);
        const controls = Array.from(runtime.querySelectorAll('[data-testid^="mate-manage-applications-tab-"], nav button, nav span'));
        expect(controls.flatMap(splitWords), `words split across lines at ${font}px`).to.deep.equal([]);
        expect(splitWords(card.querySelector('p')!), `applicant name at ${font}px`).to.deep.equal([]);
      });
      cy.get('[data-testid="mate-manage-overview-runtime"]').should(($page) => {
        expect(outsideBox($page[0], 'h1, h2, p, button, span'), `outside the page at ${font}px`).to.deep.equal([]);
        expect(splitWords($page[0]), `page words split across lines at ${font}px`).to.deep.equal([]);
      });
      cy.get('[data-testid="mate-manage-applications-tab-pending"]').scrollIntoView();
      cy.screenshot(`mate-applications-320-${font}`, { capture: 'viewport' });
    }
    cy.get('[aria-label="다음 신청 페이지"]').click();
    cy.wait('@pendingApplicationsPage2');
    cy.get('[data-testid="mate-manage-application-page-count"]').should('have.text', '3 / 3');
    cy.get('[aria-label="다음 신청 페이지"]').should('be.disabled');
  });
});
