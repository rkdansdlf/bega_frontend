/// <reference types="cypress" />

import { backgroundLuminance, findClippedControls } from '../support/clippedControls';

type ThemeMode = 'light' | 'dark';

interface Scenario {
  id: string;
  viewport: [number, number];
  theme: ThemeMode;
}

const postId = 7101;
// Cells kept by injected-defect measurement (docs/design-integrity-escape-analysis.md §19-2).
const scenarios: Scenario[] = [
  { id: 'mobile-390-dark', viewport: [390, 844], theme: 'dark' },
  { id: 'desktop-1440-light', viewport: [1440, 900], theme: 'light' },
];

const post = {
  id: postId,
  content: '오늘도 한화와 함께 응원합니다 — 상세 화면 확인용 합성 샘플입니다.',
  author: '응원 기록자',
  authorId: 901,
  authorHandle: 'cheer-sample',
  authorTeamId: 'HH',
  teamId: 'HH',
  team: 'HH',
  teamColor: 'HH',
  createdAt: '2026-10-09T09:00:00.000Z',
  updatedAt: '2026-10-09T09:00:00.000Z',
  comments: 0,
  commentCount: 0,
  likes: 12,
  likeCount: 12,
  bookmarkCount: 2,
  repostCount: 1,
  views: 48,
  liked: false,
  likedByUser: false,
  bookmarked: false,
  isBookmarked: false,
  repostedByMe: false,
  repostType: undefined,
  postType: 'NORMAL',
  isOwner: false,
  isHot: false,
  images: [],
  imageUrls: [],
};

describe('Cheer post detail visual acceptance', () => {
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.mockAPI();

    cy.intercept('GET', `**/api/cheer/posts/${postId}`, {
      statusCode: 200,
      body: post,
    }).as('getCheerDetail');

    cy.intercept('GET', `**/api/cheer/posts/${postId}/comments*`, {
      statusCode: 200,
      body: {
        content: [],
        totalElements: 0,
        totalPages: 1,
        last: true,
        size: 20,
        number: 0,
      },
    }).as('getCheerComments');
  });

  scenarios.forEach((scenario) => {
    it(`renders the populated guest detail at ${scenario.id}`, () => {
      cy.viewport(...scenario.viewport);
      cy.visit(`/cheer/${postId}`, {
        onBeforeLoad(win) {
          win.localStorage.setItem('kbo-theme', scenario.theme);
        },
      });

      cy.wait('@getCheerDetail');
      cy.contains(post.content).should('be.visible');
      cy.get('html').should(($html) => {
        expect($html[0].scrollWidth).to.be.at.most(scenario.viewport[0]);
      });
      cy.window().then((win) => {
        win.scrollTo({ top: win.document.documentElement.scrollHeight, left: 0, behavior: 'instant' });
      });
      cy.window().should((win) => {
        expect(win.scrollY + win.innerHeight).to.be.at.least(win.document.documentElement.scrollHeight - 2);
      });
      cy.wait('@getCheerComments');
      cy.contains('아직 댓글이 없습니다').should('be.visible');
      cy.window().then((win) => {
        win.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      });
      cy.window().its('scrollY').should('eq', 0);
      cy.contains('응원 기록자').should('be.visible');
      cy.get('body').should(($body) => {
        expect($body[0].innerText.split(post.content).length - 1).to.eq(1);
      });
      cy.get('html').should(scenario.theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
      cy.get('[data-testid="cheer-detail-article"]').should(($article) => {
        const luminance = backgroundLuminance($article[0]);
        if (scenario.theme === 'dark') expect(luminance, 'dark article surface').to.be.below(0.1);
        else expect(luminance, 'light article surface').to.be.above(0.8);
      });
      // The article hides its overflow, so a control that is too wide never widens the document.
      cy.document().should((doc) => {
        expect(findClippedControls(doc), 'controls cut off').to.deep.equal([]);
      });
      ['좋아요', '댓글', '리포스트', '북마크'].forEach((label) => {
        cy.get(`[data-testid="cheer-detail-article"] button[aria-label*="${label}"]`).first().should(($button) => {
          const rect = $button[0].getBoundingClientRect();
          expect(rect.width, `${label} width`).to.be.at.least(44);
          expect(rect.height, `${label} height`).to.be.at.least(44);
        });
      });
      // The date may wrap between words, never inside one ("9" on one line, "일" on the next).
      cy.contains('span', '원문 작성').next().should(($date) => {
        const text = $date[0].firstChild as Text;
        const words = [...text.data.matchAll(/\S+/g)];
        expect(words.length, 'date words').to.be.greaterThan(1);
        const split = words.filter(({ 0: word, index }) => {
          const range = text.ownerDocument.createRange();
          range.setStart(text, index); range.setEnd(text, index + word.length);
          return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1;
        }).map(([word]) => word);
        expect(split, 'date words split across lines').to.deep.equal([]);
      });
      cy.screenshot(`cheer-detail-${scenario.id}-top`, { capture: 'viewport' });

      cy.window().then((win) => {
        win.scrollTo({ top: win.document.documentElement.scrollHeight, left: 0, behavior: 'instant' });
      });
      cy.window().should((win) => {
        expect(win.scrollY + win.innerHeight).to.be.at.least(win.document.documentElement.scrollHeight - 2);
      });
      cy.get('body').should('be.visible');
      cy.get('html').should(($html) => {
        expect($html[0].scrollWidth).to.be.at.most(scenario.viewport[0]);
      });
      cy.screenshot(`cheer-detail-${scenario.id}-bottom`, { capture: 'viewport' });
    });
  });
});
