/// <reference types="cypress" />

// 글 카드의 효과가 fixed의 기준을 바꿔, 사진 보기 창이 카드 안에 갇히고 닫기 버튼이 상단바에 가려진 적이 있다.
const viewer = '[data-testid="image-lightbox"]';
const closeButton = '[data-testid="image-lightbox-close"]';

const photo = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="${color}"/></svg>`;

const expectFullScreenViewer = () => {
  cy.get(viewer).should('be.visible').then(($viewer) => {
    const doc = $viewer[0].ownerDocument;
    const rect = $viewer[0].getBoundingClientRect();
    expect(rect.left, '창의 왼쪽').to.be.closeTo(0, 1);
    expect(rect.top, '창의 위쪽').to.be.closeTo(0, 1);
    expect(rect.width, '창의 폭').to.be.closeTo(doc.documentElement.clientWidth, 1);
    expect(rect.height, '창의 높이').to.be.closeTo(doc.documentElement.clientHeight, 1);
  });
  for (const name of ['close', 'prev', 'next']) {
    cy.get(`[data-testid="image-lightbox-${name}"]`).then(($button) => {
      const button = $button[0];
      const rect = button.getBoundingClientRect();
      const hit = button.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      expect(hit !== null && button.contains(hit), `${name} 버튼을 누를 수 있음`).to.equal(true);
    });
  }
};

describe('Cheer photo viewer', () => {
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    for (const [name, path] of [['post', '/cheer/7201'], ['board', '/cheer']]) {
      it(`covers the whole screen from the ${name} at ${width}px`, () => {
        const origin = new URL(String(Cypress.config('baseUrl'))).origin;
        const now = '2026-10-09T09:00:00.000Z';
        const post = {
          id: 7201, content: '사진이 있는 합성 응원글입니다.', author: '작성자', authorId: 901, authorHandle: 'cheer-sample',
          authorTeamId: 'HH', teamId: 'HH', team: 'HH', teamColor: 'HH', createdAt: now, updatedAt: now,
          comments: 0, commentCount: 0, likes: 0, likeCount: 0, bookmarkCount: 0, repostCount: 0, views: 0,
          liked: false, likedByUser: false, bookmarked: false, isBookmarked: false, repostedByMe: false,
          isOwner: false, isHot: false, postType: 'NORMAL',
          imageUrls: [`${origin}/synthetic-photo-1.svg`, `${origin}/synthetic-photo-2.svg`],
        };
        cy.viewport(width, height);
        cy.login('user');
        cy.mockAPI();
        cy.intercept('GET', '**/synthetic-photo-1.svg', { headers: { 'content-type': 'image/svg+xml' }, body: photo('#166534') });
        cy.intercept('GET', '**/synthetic-photo-2.svg', { headers: { 'content-type': 'image/svg+xml' }, body: photo('#1d4ed8') });
        cy.intercept({ method: 'GET', pathname: '/api/cheer/posts' }, {
          statusCode: 200,
          body: { content: [post], last: true, totalPages: 1, totalElements: 1, size: 20, number: 0 },
        });
        cy.intercept({ method: 'GET', pathname: '/api/cheer/posts/7201' }, { statusCode: 200, body: post });
        cy.intercept({ method: 'GET', pathname: '/api/cheer/posts/7201/comments' }, {
          statusCode: 200,
          body: { content: [], last: true, totalPages: 0, totalElements: 0, size: 20, number: 0 },
        });

        cy.visit(path);
        // 로그인 확인이 끝나면 글을 다시 불러와 화면이 새로 그려진다. 그 전에 창을 열면 창이 함께 사라진다.
        cy.get('[data-testid="navbar-dm-icon"]').should('be.visible');
        cy.get('img[alt="게시 이미지 1"]').click();
        expectFullScreenViewer();
        cy.get(viewer).should('contain.text', '1 / 2');
        cy.get('[data-testid="image-lightbox-next"]').click();
        cy.get(viewer).should('contain.text', '2 / 2');
        cy.screenshot(`photo-viewer-${name}-${width}`, { capture: 'viewport' });
        cy.get(closeButton).click();
        cy.get(viewer).should('not.exist');
        cy.location('pathname').should('equal', path);

        // 바깥 배경을 눌러도 닫히고, 뒤의 글로 이동하지 않는다.
        cy.get('img[alt="게시 이미지 1"]').click();
        cy.get(viewer).click('bottomLeft');
        cy.get(viewer).should('not.exist');
        cy.location('pathname').should('equal', path);
      });
    }
  }
});
