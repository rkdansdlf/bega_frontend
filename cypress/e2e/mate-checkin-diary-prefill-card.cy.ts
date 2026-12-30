/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';

describe('MateCheckInDiaryPrefillCard E2E', () => {
  const testUser = {
    id: 101,
    email: 'checkin-diary@example.com',
    name: '체크인유저',
    handle: 'checkinuser',
    role: 'ROLE_USER',
    favoriteTeam: 'LG',
    hasPassword: true,
    profileImageUrl: null,
  };

  const party = {
    id: 910,
    hostHandle: 'hostuser',
    hostName: '호스트',
    hostBadge: 'VERIFIED',
    hostAverageRating: 4.9,
    hostReviewCount: 10,
    hostProfileImageUrl: null,
    hostFavoriteTeam: 'LG',
    status: 'CHECKED_IN',
    gameDate: '2026-04-12',
    gameTime: '18:30',
    stadium: '잠실야구장',
    teamId: 'LG',
    homeTeam: 'LG',
    awayTeam: 'OB',
    section: '레드석',
    seatDetail: '105블록',
    maxParticipants: 4,
    currentParticipants: 2,
    ticketPrice: 20000,
    ticketVerified: true,
    description: '잠실 직관 메이트',
  };

  const setupCheckInPage = (
    prefillResponse: { statusCode: number; body: unknown },
    diaryEntries: unknown[] = [],
  ) => {
    cy.intercept('GET', '**/api/diary/games*', { statusCode: 200, body: [] });
    // 편집기가 먼저 뜬 뒤 일기 목록이 도착하는 실제 순서를 재현한다.
    cy.intercept('GET', '**/api/diary/entries*', { statusCode: 200, body: diaryEntries, delay: 500 })
      .as('getDiaryEntries');
    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: { success: true, data: testUser },
    });
    cy.intercept('GET', `**/api/parties/${party.id}*`, {
      statusCode: 200,
      body: party,
    });
    cy.intercept({ method: 'GET', pathname: `/api/checkin/party/${party.id}` }, {
      statusCode: 200,
      body: [
        {
          id: 1,
          partyId: party.id,
          userHandle: testUser.handle,
          userName: testUser.name,
          location: party.stadium,
          checkedInAt: '2026-04-12T18:00:00',
        },
      ],
    });
    cy.intercept(
      'GET',
      `**/api/checkin/party/${party.id}/diary-prefill*`,
      prefillResponse,
    ).as('getDiaryPrefill');

    cy.visit(`/mate/${party.id}/checkin`, {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser);
      },
    });
  };

  it('미작성 체크인 경기에서 원클릭 버튼 클릭 시 초안을 저장하고 직관 일기 에디터로 이동한다', () => {
    setupCheckInPage({
      statusCode: 200,
      body: {
        success: true,
        data: {
          eligible: true,
          partyId: party.id,
          gameDate: party.gameDate,
          gameTime: party.gameTime,
          stadium: party.stadium,
          homeTeam: party.homeTeam,
          awayTeam: party.awayTeam,
          teamId: party.teamId,
          section: party.section,
          seatDetail: party.seatDetail,
          checkedInAt: '2026-04-12T18:00:00',
          alreadyWritten: false,
          existingDiaryId: null,
          suggestedMemo: '잠실야구장 레드석 105블록에서 OB vs LG 메이트 직관!',
          diaryEditorPath: `/mypage?view=diaryEditor&date=${party.gameDate}&partyId=${party.id}`,
        },
      },
    });

    cy.wait('@getDiaryPrefill');
    cy.get('[data-testid="mate-checkin-diary-prefill-card"]')
      .should('be.visible')
      .and('contain.text', '잠실야구장')
      .and('contain.text', '레드석 105블록');

    cy.get('[data-testid="mate-checkin-diary-prefill-cta"]')
      .should('contain.text', '직관 일기 자동 채우기')
      .click();

    cy.location('pathname').should('eq', '/mypage');
    cy.location('search').should('include', 'view=diaryEditor').and('include', `date=${party.gameDate}`);
    cy.wait('@getDiaryEntries');
    cy.get('[data-testid="diary-editor-seat-panel"]').within(() => {
      cy.get('input').eq(0).should('have.value', '레드석');
      cy.get('input').eq(1).should('have.value', '105블록');
    });
    cy.get('textarea').should('have.value', '잠실야구장 레드석 105블록에서 OB vs LG 메이트 직관!');
  });

  it('이미 해당 날짜의 직관 일기가 있으면 작성 완료 배지와 일기 보기 버튼을 표시한다', () => {
    setupCheckInPage({
      statusCode: 200,
      body: {
        success: true,
        data: {
          eligible: true,
          partyId: party.id,
          gameDate: party.gameDate,
          stadium: party.stadium,
          section: party.section,
          alreadyWritten: true,
          existingDiaryId: 555,
          diaryEditorPath: `/mypage?view=diaryEditor&date=${party.gameDate}&partyId=${party.id}`,
        },
      },
    });

    cy.wait('@getDiaryPrefill');
    cy.get('[data-testid="mate-checkin-diary-written-badge"]')
      .should('be.visible')
      .and('contain.text', '작성 완료');
    cy.get('[data-testid="mate-checkin-diary-prefill-cta"]').should(
      'contain.text',
      '작성한 일기 보기',
    );
  });

  it('eligible=false면 카드를 숨긴다', () => {
    setupCheckInPage({
      statusCode: 200,
      body: {
        success: true,
        data: { eligible: false, partyId: party.id, alreadyWritten: false },
      },
    });

    cy.wait('@getDiaryPrefill');
    cy.get('[data-testid="mate-check-in"]').should('contain.text', '내 체크인 완료');
    cy.get('[data-testid="mate-checkin-diary-prefill-card"]').should('not.exist');
  });

  it('API 500 오류면 카드를 숨기고 체크인 화면은 유지한다', () => {
    setupCheckInPage({
      statusCode: 500,
      body: { success: false, message: 'Internal Server Error' },
    });

    cy.wait('@getDiaryPrefill');
    cy.get('[data-testid="mate-check-in"]').should('contain.text', '내 체크인 완료');
    cy.get('[data-testid="mate-checkin-diary-prefill-card"]').should('not.exist');
  });
});
