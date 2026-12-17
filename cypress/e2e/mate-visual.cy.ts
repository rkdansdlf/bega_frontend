/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';

describe('Mate Visual QA', () => {
  const fakeToken = 'visual-qa-token';
  const revealDeferredMateDetailContent = () => {
    cy.contains('좌석 · 시야').should('be.visible');
    cy.scrollTo(0, 900);
  };
  const testUser = {
    id: 1,
    email: 'test@example.com',
    name: 'TestUser',
    handle: 'testuser',
    role: 'ROLE_USER',
    favoriteTeam: 'HH',
    hasPassword: true,
    profileImageUrl: null,
  };

  const listParty = {
    id: 777,
    hostHandle: 'visualhost',
    hostName: '비주얼 호스트',
    hostBadge: 'VERIFIED',
    hostAverageRating: 4.7,
    hostReviewCount: 21,
    hostProfileImageUrl: 'https://cdn.example.com/profile.png',
    hostFavoriteTeam: 'SS',
    status: 'PENDING',
    gameDate: '2026-03-22',
    gameTime: '18:30',
    stadium: '대구삼성라이온즈파크',
    teamId: 'SS',
    homeTeam: 'SS',
    awayTeam: 'LG',
    section: '블루존',
    maxParticipants: 4,
    currentParticipants: 2,
    ticketPrice: 26000,
    ticketVerified: true,
    description: '시각 검증용 파티 #응원 #직관',
    createdAt: '2026-03-01T09:00:00',
  };

  const sellingParty = {
    id: 778,
    hostHandle: 'sellerhost',
    hostName: '판매 호스트',
    hostBadge: 'NEW',
    hostAverageRating: 4.2,
    hostReviewCount: 8,
    hostProfileImageUrl: null,
    hostFavoriteTeam: 'LG',
    status: 'SELLING',
    gameDate: '2026-03-23',
    gameTime: '19:00',
    stadium: '서울잠실야구장',
    teamId: 'LG',
    homeTeam: 'LG',
    awayTeam: 'OB',
    section: '오렌지석',
    maxParticipants: 2,
    currentParticipants: 1,
    ticketPrice: 22000,
    price: 54000,
    ticketVerified: false,
    description: '판매 흐름 시각 검증용 파티',
    createdAt: '2026-03-02T10:00:00',
  };

  const manageParty = {
    ...listParty,
    id: 779,
    hostHandle: 'testuser',
    stadium: '잠실 관리 테스트',
    section: '1루 응원석',
  };

  const chatParty = {
    ...listParty,
    id: 780,
    status: 'MATCHED',
    currentParticipants: 2,
    stadium: '대화 흐름 테스트',
    section: '외야석',
  };

  const checkInParty = {
    ...listParty,
    id: 781,
    status: 'CHECKED_IN',
    currentParticipants: 2,
    stadium: '체크인 흐름 테스트',
    section: '3루 지정석',
  };

  const manageApplications = [
    {
      id: 901,
      partyId: manageParty.id,
      applicantId: 4101,
      applicantName: '대기 참여자',
      applicantBadge: 'TRUSTED',
      applicantRating: 4.7,
      message: '관리 화면 시각 검증용 신청입니다.',
      depositAmount: 26000,
      paymentType: 'DEPOSIT',
      paymentStatus: 'PAID',
      settlementStatus: 'PENDING',
      isApproved: false,
      isRejected: false,
      ticketVerified: true,
      createdAt: '2026-03-05T10:00:00Z',
      responseDeadline: '2099-03-22T09:00:00Z',
    },
    {
      id: 902,
      partyId: manageParty.id,
      applicantId: 4102,
      applicantName: '승인 참여자',
      applicantBadge: 'VERIFIED',
      applicantRating: 4.9,
      message: '승인 섹션 시각 검증용 신청입니다.',
      depositAmount: 26000,
      paymentType: 'DEPOSIT',
      paymentStatus: 'PAID',
      settlementStatus: 'COMPLETED',
      isApproved: true,
      isRejected: false,
      ticketVerified: true,
      createdAt: '2026-03-05T11:00:00Z',
    },
  ];
  const manageApplicationsByStatus = {
    pending: manageApplications.filter((application) => !application.isApproved && !application.isRejected),
    approved: manageApplications.filter((application) => application.isApproved),
    rejected: manageApplications.filter((application) => application.isRejected),
  };
  const applicationPage = (content: typeof manageApplications) => ({
    content, number: 0, size: 30, totalElements: content.length,
    totalPages: content.length === 0 ? 0 : 1, last: true,
  });

  const chatMessages = [
    {
      id: 1001,
      partyId: chatParty.id,
      senderId: 999,
      senderName: '비주얼 호스트',
      message: '경기 30분 전에 1루 게이트에서 만나요.',
      createdAt: '2026-03-20T09:00:00Z',
    },
    {
      id: 1002,
      partyId: chatParty.id,
      senderId: 1,
      senderName: 'TestUser',
      message: '좋아요. 체크인 전에 다시 연락드릴게요.',
      createdAt: '2026-03-20T09:02:00Z',
    },
  ];

  const checkInRecords = [
    {
      id: 3001,
      partyId: checkInParty.id,
      userId: 1,
      userName: 'TestUser',
      location: checkInParty.stadium,
      checkedInAt: '2026-03-22T08:55:00Z',
    },
  ];

  const applyTheme = (theme: 'light' | 'dark') => {
    cy.document().then((doc) => {
      doc.documentElement.classList.toggle('dark', theme === 'dark');
    });
  };

  const assertNoHorizontalOverflow = () => {
    cy.document().then((doc) => {
      const root = doc.documentElement;
      expect(root.scrollWidth, 'document horizontal overflow').to.be.at.most(root.clientWidth + 1);
    });
  };

  const assertViewport = (width: number, height: number) => {
    cy.window().its('innerWidth').should('eq', width);
    cy.window().its('innerHeight').should('eq', height);
  };

  const captureViewport = (name: string) => {
    cy.screenshot(name, { capture: 'viewport' });
  };

  const assertDesktopFavoriteDimensions = () => {
    cy.get<HTMLElement>('[data-testid="mate-party-card"]')
      .should('have.length', 2)
      .each(($card) => {
        const dateRow = $card[0].querySelector<HTMLElement>('.mate-party-card__date-row');
        const venueRow = $card[0].querySelector<HTMLElement>('.mate-party-card__venue-row');
        const hostDetails = $card[0].querySelector<HTMLElement>('.mate-party-card__host-details');

        expect(dateRow, 'desktop card date row exists').not.to.be.null;
        expect(venueRow, 'desktop card venue row exists').not.to.be.null;
        expect(hostDetails, 'desktop card host row exists').not.to.be.null;
        expect(getComputedStyle(dateRow!).display, 'desktop date row remains flex').to.eq('flex');
        expect(getComputedStyle(venueRow!).display, 'desktop venue row remains flex').to.eq('flex');
        expect(getComputedStyle(hostDetails!).display, 'desktop host row remains flex').to.eq('flex');
      });

    cy.get('[data-testid="mate-party-card-favorite"]')
      .should('have.length', 2)
      .each(($button) => {
        const rect = $button[0].getBoundingClientRect();
        expect(Math.round(rect.width), 'desktop favorite width remains unchanged').to.eq(32);
        expect(Math.round(rect.height), 'desktop favorite height remains unchanged').to.eq(32);
      });
  };

  const visitWithTheme = (path: string, theme: 'light' | 'dark') => {
    cy.visit(path, {
      onBeforeLoad(win) {
        seedCypressAuthState(win, testUser, fakeToken, { theme });
      },
    });

    cy.window().then((win) => {
      seedCypressAuthState(win, testUser, fakeToken, { theme });
    });

    applyTheme(theme);
  };

  const setupMateMocks = () => {
    cy.intercept('GET', 'https://cdn.example.com/**', {
      statusCode: 404,
      body: '',
    }).as('blockedExampleCdnImage');

    cy.intercept('GET', '**/auth/mypage*', {
      statusCode: 200,
      body: {
        success: true,
        data: testUser,
      },
    }).as('sessionGetMe');

    cy.intercept('GET', '**/api/parties*', (req) => {
      const requestUrl = new URL(req.url);
      const pathname = requestUrl.pathname;
      if (!pathname.endsWith('/parties') && !pathname.endsWith('/parties/')) {
        return;
      }

      req.reply({
        statusCode: 200,
        body: {
          content: [listParty, sellingParty],
          totalElements: 2,
          totalPages: 1,
          number: 0,
          size: 9,
        },
      });
    }).as('getMateParties');

    cy.intercept('GET', '**/api/parties/my*', {
      statusCode: 200,
      body: [manageParty],
    }).as('getMyMateParties');

    cy.intercept('GET', '**/api/parties/search-terms/popular*', {
      statusCode: 200,
      body: [
        { term: '잠실 블루존', count: 9, rank: 1 },
        { term: '삼성 테이블석', count: 5, rank: 2 },
        { term: '주말 직관', count: 4, rank: 3 },
        { term: 'KIA 응원석', count: 3, rank: 4 },
        { term: '티켓 판매', count: 2, rank: 5 },
      ],
    }).as('getMatePopularSearchTerms');

    cy.intercept('POST', '**/api/parties/search-terms', {
      statusCode: 204,
      body: null,
    }).as('recordMateSearchTerm');

    cy.intercept('GET', '**/api/diary/seat-views*', {
      statusCode: 200,
      body: [],
    }).as('getMateSeatViews');

    cy.intercept('GET', '**/api/parties/777*', {
      statusCode: 200,
      body: listParty,
    }).as('getMateDetailParty');

    cy.intercept({ method: 'GET', pathname: '/api/payments/capability' }, {
      statusCode: 200,
      body: {
        paymentMode: 'DIRECT_TRADE',
        businessMode: 'DIRECT_TRADE',
        provider: 'TOSS',
        environment: 'NONE',
        tossPaymentEnabled: false,
        sellingPaymentRequired: false,
        payoutEnabled: false,
        payoutProvider: 'SIM',
      },
    });

    cy.intercept('GET', '**/api/applications/party/777/mine', {
      statusCode: 200,
      body: null,
    }).as('getMyMateApplication');

    cy.intercept({ method: 'GET', pathname: '/api/applications/party/777' }, {
      statusCode: 200,
      body: { content: [], number: 0, size: 30, totalElements: 0, totalPages: 0, last: true },
    }).as('getMateApplications');

    cy.intercept('GET', '**/api/parties/779*', {
      statusCode: 200,
      body: manageParty,
    }).as('getMateManageParty');

    cy.intercept('GET', '**/api/applications/party/779/pending*', {
      statusCode: 200,
      body: applicationPage(manageApplicationsByStatus.pending),
    }).as('getMateManagePendingApplications');
    cy.intercept('GET', '**/api/applications/party/779/approved*', {
      statusCode: 200,
      body: applicationPage(manageApplicationsByStatus.approved),
    }).as('getMateManageApprovedApplications');
    cy.intercept('GET', '**/api/applications/party/779/rejected*', {
      statusCode: 200,
      body: applicationPage(manageApplicationsByStatus.rejected),
    }).as('getMateManageRejectedApplications');

    cy.intercept('GET', '**/api/parties/780*', {
      statusCode: 200,
      body: chatParty,
    }).as('getMateChatParty');

    cy.intercept('GET', '**/api/applications/party/780/mine', {
      statusCode: 200,
      body: {
        id: 903,
        partyId: chatParty.id,
        applicantId: 1,
        applicantName: 'TestUser',
        applicantBadge: 'NEW',
        applicantRating: 4.5,
        message: '채팅 접근 승인',
        depositAmount: 26000,
        paymentType: 'DEPOSIT',
        isApproved: true,
        isRejected: false,
        createdAt: '2026-03-06T09:00:00Z',
      },
    }).as('getMateChatApplication');

    cy.intercept({ method: 'GET', pathname: '/api/chat/party/780' }, {
      statusCode: 200,
      body: chatMessages,
    }).as('getMateChatMessages');

    cy.intercept('POST', '**/api/chat/party/780/read', {
      statusCode: 200,
      body: { success: true },
    }).as('markMateChatRead');

    cy.intercept('GET', '**/api/parties/781*', {
      statusCode: 200,
      body: checkInParty,
    }).as('getMateCheckInParty');

    cy.intercept('GET', '**/api/checkin/party/781*', {
      statusCode: 200,
      body: checkInRecords,
    }).as('getMateCheckIns');
  };

  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.mockAPI();
    cy.failOnUnexpectedApi401();
    setupMateMocks();
  });

  it('captures the list page in desktop light mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate', 'light');
    cy.wait('@getMateParties');
    assertViewport(1440, 900);
    cy.contains('직관 메이트 찾기').should('be.visible');
    cy.contains('비주얼 호스트').should('be.visible');
    cy.contains('4.7').should('be.visible');
    cy.contains(/2\s*\/\s*4명/).should('be.visible');
    assertDesktopFavoriteDimensions();
    captureViewport('mate-visual-list-desktop-light');
  });

  it('captures the list page in desktop dark mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate', 'dark');
    cy.wait('@getMateParties');
    assertViewport(1440, 900);
    cy.contains('직관 메이트 찾기').should('be.visible');
    cy.contains('판매 호스트').should('be.visible');
    cy.contains('판매 중').should('be.visible');
    cy.contains('54,000').should('be.visible');
    assertDesktopFavoriteDimensions();
    captureViewport('mate-visual-list-desktop-dark');
  });

  it('captures the list page in mobile light mode', () => {
    cy.viewport(390, 844);
    visitWithTheme('/mate', 'light');
    cy.wait('@getMateParties');
    assertViewport(390, 844);
    cy.contains('직관 메이트 찾기').should('be.visible');
    cy.contains('비주얼 호스트').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-list-mobile-light');
  });

  [
    { width: 320, theme: 'light' as const, rootTextSize: 16 },
    { width: 320, theme: 'light' as const, rootTextSize: 32 },
    { width: 320, theme: 'dark' as const, rootTextSize: 16 },
    { width: 320, theme: 'dark' as const, rootTextSize: 32 },
    { width: 390, theme: 'light' as const, rootTextSize: 16 },
    { width: 390, theme: 'light' as const, rootTextSize: 32 },
    { width: 390, theme: 'dark' as const, rootTextSize: 16 },
    { width: 390, theme: 'dark' as const, rootTextSize: 32 },
  ].forEach(({ width, theme, rootTextSize }) => {
    it(`keeps Mate card content readable and actions reachable at ${width}px ${theme} with ${rootTextSize}px root text`, () => {
      const navSelector = '[data-testid="public-mobile-bottom-nav"], [data-testid="auth-mobile-bottom-nav"]';
      const scrollAndAssertTargetIsUncovered = (selector: string, position: 'first' | 'last', label: string) => {
        const targets = cy.get<HTMLElement>(selector);
        const targetQuery = position === 'first' ? targets.first() : targets.last();
        targetQuery.then(($target) => {
          const target = $target[0];
          const doc = target.ownerDocument;
          doc.documentElement.style.scrollBehavior = 'auto';
          target.scrollIntoView({ block: 'center', inline: 'nearest' });

          const nav = Array.from(doc.querySelectorAll<HTMLElement>(navSelector))
            .find((candidate) => candidate.getBoundingClientRect().height > 0);
          expect(nav, 'visible mobile bottom navigation exists').to.not.be.undefined;
          const targetRect = target.getBoundingClientRect();
          const navRect = nav!.getBoundingClientRect();
          const x = targetRect.left + targetRect.width / 2;
          const y = targetRect.top + targetRect.height / 2;
          const hitTarget = doc.elementFromPoint(x, y);

          expect(y, `${label} center is above the fixed navigation`).to.be.lessThan(navRect.top - 4);
          expect(
            hitTarget === target || (hitTarget !== null && target.contains(hitTarget)),
            `${label} center receives the pointer instead of the fixed navigation`,
          ).to.eq(true);
        });
      };
      const assertVenueCopyClearsFavorite = (position: 'first' | 'last') => {
        const assertWordUsesSingleLine = (element: HTMLElement, word: string, label: string) => {
          const textNode = Array.from(element.childNodes).find(
            (node): node is Text => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').includes(word),
          );
          expect(textNode, `${position} ${label} includes its visible word`).not.to.be.undefined;
          const start = textNode!.textContent!.indexOf(word);
          const range = element.ownerDocument.createRange();
          range.setStart(textNode!, start);
          range.setEnd(textNode!, start + word.length);
          expect(range.getClientRects().length, `${position} ${label} word does not break across lines`)
            .to.eq(1);
        };
        const cards = cy.get<HTMLElement>('[data-testid="mate-party-card"]');
        const cardQuery = position === 'first' ? cards.first() : cards.last();
        cardQuery.then(($card) => {
          const card = $card[0];
          const favorite = card.querySelector<HTMLElement>('[data-testid="mate-party-card-favorite"]');
          const dayLabel = card.querySelector<HTMLElement>('.mate-party-card__day-label');
          const dateTime = card.querySelector<HTMLElement>('.mate-party-card__date-time');
          const venueRow = card.querySelector<HTMLElement>('.mate-party-card__venue-row');
          const venueDetails = card.querySelector<HTMLElement>('.mate-party-card__venue-details');
          const hostIdentity = card.querySelector<HTMLElement>('.mate-party-card__host-identity');
          const hostMetrics = card.querySelector<HTMLElement>('.mate-party-card__host-metrics');
          const venueText = venueRow?.querySelectorAll<HTMLElement>('p');

          expect(favorite, `${position} card favorite exists`).not.to.be.null;
          expect(dayLabel, `${position} card day label exists`).not.to.be.null;
          expect(dateTime, `${position} card date and time exists`).not.to.be.null;
          expect(venueRow, `${position} card venue row exists`).not.to.be.null;
          expect(venueDetails, `${position} card venue details exist`).not.to.be.null;
          expect(hostIdentity, `${position} card host identity exists`).not.to.be.null;
          expect(hostMetrics, `${position} card host metrics exist`).not.to.be.null;
          expect(venueText?.length, `${position} card venue labels exist`).to.be.greaterThan(0);

          const favoriteRect = favorite!.getBoundingClientRect();
          expect(Math.round(favoriteRect.width), `${position} card favorite touch width`).to.eq(44);
          expect(Math.round(favoriteRect.height), `${position} card favorite touch height`).to.eq(44);
          const venueRect = venueRow!.getBoundingClientRect();
          expect(
            venueRect.top,
            `${position} card venue row starts below the favorite target`,
          ).to.be.at.least(favoriteRect.bottom + 4);

          const stadiumLabel = venueText![0].querySelector<HTMLElement>('span');
          const zoneLabel = venueText![1];
          const statusLabel = card.querySelector<HTMLElement>('.status-badge .status-badge-label');
          const hostName = card.querySelector<HTMLElement>('.mate-party-card__host-name');
          expect(stadiumLabel, `${position} card stadium label exists`).not.to.be.null;
          expect(statusLabel, `${position} card status label exists`).not.to.be.null;
          expect(hostName, `${position} card host name exists`).not.to.be.null;
          const expectedBodyFontSize = `${rootTextSize}px`;
          const expectedCaptionFontSize = `${rootTextSize * 0.875}px`;
          expect(
            dayLabel!.ownerDocument.defaultView?.getComputedStyle(dayLabel!).fontSize,
            `${position} day label follows enlarged text settings`,
          ).to.eq(expectedBodyFontSize);
          expect(
            dateTime!.ownerDocument.defaultView?.getComputedStyle(dateTime!).fontSize,
            `${position} date and time follow enlarged text settings`,
          ).to.eq(expectedCaptionFontSize);
          expect(
            stadiumLabel!.ownerDocument.defaultView?.getComputedStyle(stadiumLabel!).fontSize,
            `${position} stadium label follows enlarged text settings`,
          ).to.eq(expectedBodyFontSize);
          expect(
            zoneLabel.ownerDocument.defaultView?.getComputedStyle(zoneLabel).fontSize,
            `${position} seat and price labels follow enlarged text settings`,
          ).to.eq(expectedCaptionFontSize);
          expect(
            statusLabel!.ownerDocument.defaultView?.getComputedStyle(statusLabel!).fontSize,
            `${position} status label follows enlarged text settings`,
          ).to.eq(expectedCaptionFontSize);
          expect(
            hostName!.ownerDocument.defaultView?.getComputedStyle(hostName!).fontSize,
            `${position} host name follows enlarged text settings`,
          ).to.eq(expectedBodyFontSize);
          const hostAvatar = card.querySelector<HTMLElement>('.mate-party-card__host-avatar');
          const hostBadge = card.querySelector<HTMLElement>('.mate-party-card__host-badge');
          const participantCount = card.querySelector<HTMLElement>('.mate-party-card__participant-count');
          expect(hostAvatar, `${position} host avatar exists`).not.to.be.null;
          expect(participantCount, `${position} participant count exists`).not.to.be.null;
          const expectedAvatarSize = Math.min(rootTextSize * 1.5, 32);
          expect(Math.round(hostAvatar!.getBoundingClientRect().width), `${position} host avatar stays proportional`)
            .to.eq(expectedAvatarSize);
          expect(Math.round(hostAvatar!.getBoundingClientRect().height), `${position} host avatar stays square`)
            .to.eq(expectedAvatarSize);
          expect(
            participantCount!.ownerDocument.defaultView?.getComputedStyle(participantCount!).fontSize,
            `${position} participant count follows enlarged text settings`,
          ).to.eq(expectedCaptionFontSize);
          if (hostBadge) {
            const badgeRect = hostBadge.getBoundingClientRect();
            const countRect = participantCount!.getBoundingClientRect();
            const centerDifference = Math.abs(
              (badgeRect.top + badgeRect.height / 2) - (countRect.top + countRect.height / 2),
            );
            expect(centerDifference, `${position} host badge and count share one metadata row`)
              .to.be.at.most(2);
          }
          const cardBackground = card.ownerDocument.defaultView?.getComputedStyle(card).backgroundColor;
          const stadiumColor = stadiumLabel!.ownerDocument.defaultView?.getComputedStyle(stadiumLabel!).color;
          const hostColor = hostName!.ownerDocument.defaultView?.getComputedStyle(hostName!).color;
          if (theme === 'dark') {
            expect(cardBackground, `${position} card has a dark-theme background`).not.to.eq('rgb(255, 255, 255)');
            expect(stadiumColor, `${position} stadium text uses the dark-theme foreground`).to.eq('rgb(255, 255, 255)');
            expect(hostColor, `${position} host text uses the dark-theme foreground`).to.eq('rgb(255, 255, 255)');
          } else {
            expect(cardBackground, `${position} card keeps its light-theme background`).to.eq('rgb(255, 255, 255)');
            expect(stadiumColor, `${position} stadium text uses the light-theme foreground`).not.to.eq('rgb(255, 255, 255)');
            expect(hostColor, `${position} host text uses the light-theme foreground`).not.to.eq('rgb(255, 255, 255)');
          }
          expect(
            stadiumLabel!.scrollWidth,
            `${position} card stadium label is not clipped`,
          ).to.be.at.most(stadiumLabel!.clientWidth);
          expect(
            stadiumLabel!.clientWidth,
            `${position} card stadium label has readable mobile width`,
          ).to.be.at.least(card.clientWidth * 0.8);
          expect(
            zoneLabel.scrollWidth,
            `${position} card zone and price are not clipped`,
          ).to.be.at.most(zoneLabel.clientWidth);
          expect(
            zoneLabel.clientWidth,
            `${position} card zone and price have readable mobile width`,
          ).to.be.at.least(card.clientWidth * 0.8);
          expect(
            dateTime!.clientWidth,
            `${position} card date and time use the available mobile row`,
          ).to.be.at.least(card.clientWidth * 0.8);
          expect(dateTime!.scrollWidth, `${position} card date and time are not clipped`)
            .to.be.at.most(dateTime!.clientWidth);
          expect(
            venueDetails!.clientWidth,
            `${position} card venue details use the available mobile row`,
          ).to.be.at.least(card.clientWidth * 0.8);
          expect(statusLabel!.clientWidth, `${position} card status label is not collapsed`).to.be.greaterThan(0);
          expect(statusLabel!.scrollWidth, `${position} card status label is not ellipsized`)
            .to.be.at.most(statusLabel!.clientWidth);
          expect(
            hostIdentity!.clientWidth,
            `${position} host identity uses the available mobile row`,
          ).to.be.at.least(
            card.clientWidth
              - Number.parseFloat(getComputedStyle(card).paddingLeft)
              - Number.parseFloat(getComputedStyle(card).paddingRight)
              - 4,
          );
          expect(hostName!.clientWidth, `${position} host name has room for enlarged text`)
            .to.be.greaterThan(rootTextSize * 4);
          expect(hostName!.scrollWidth, `${position} card host name is not ellipsized`)
            .to.be.at.most(hostName!.clientWidth);
          expect(
            hostMetrics!.getBoundingClientRect().top,
            `${position} participation and trust metrics follow the host identity on mobile`,
          ).to.be.at.least(hostIdentity!.getBoundingClientRect().bottom - 1);
          const stadiumWord = stadiumLabel!.textContent?.includes('라이온즈파크')
            ? '라이온즈파크'
            : '잠실야구장';
          assertWordUsesSingleLine(stadiumLabel!, stadiumWord, 'stadium label');
          assertWordUsesSingleLine(hostName!, '호스트', 'host name');
        });
      };

      cy.viewport(width, 844);
      visitWithTheme('/mate', theme);
      cy.wait('@getMateParties');
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${rootTextSize}px`;
      });
      cy.get('[data-testid="mate-party-card"]').should('have.length', 2);
      assertNoHorizontalOverflow();

      scrollAndAssertTargetIsUncovered('[data-testid="mate-party-card-detail"]', 'first', 'first Mate card');
      scrollAndAssertTargetIsUncovered('[data-testid="mate-party-card-detail"]', 'last', 'last Mate card');
      scrollAndAssertTargetIsUncovered('[data-testid="mate-party-card-favorite"]', 'last', 'last Mate card favorite');
      assertVenueCopyClearsFavorite('first');
      assertVenueCopyClearsFavorite('last');

      cy.get<HTMLElement>('[data-testid="mate-party-card"]').first().then(($card) => {
        $card[0].scrollIntoView({ block: 'center', inline: 'nearest' });
      });
      captureViewport(`mate-visual-list-mobile-actions-reachable-${width}-${theme}-${rootTextSize}`);
      cy.get<HTMLElement>('.mate-party-card__host-details').first().then(($hostDetails) => {
        const target = $hostDetails[0];
        target.ownerDocument.documentElement.style.scrollBehavior = 'auto';
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      });
      captureViewport(`mate-visual-list-mobile-host-details-${width}-${theme}-${rootTextSize}`);
    });
  });

  // One size per landscape band. Mate.css has a single landscape rule (max-width 1023px, max-height
  // 430px); 844x390 is the narrowest and shortest phone in it, so it is the hardest case for these
  // clearance checks. Defect injection found nothing 932x430 caught that 844x390 missed, except a
  // defect that adds a new 900px breakpoint (docs/design-integrity-escape-analysis.md §8-6).
  [
    { name: '844x390-light', width: 844, height: 390, theme: 'light' as const },
    { name: '844x390-dark', width: 844, height: 390, theme: 'dark' as const },
  ].forEach(({ name, width, height, theme }) => {
    it(`keeps Mate list controls clear of the fixed nav at ${name}`, () => {
      cy.viewport(width, height);
      visitWithTheme('/mate', theme);
      cy.wait('@getMateParties');

      // Measure with a retrying assertion: right after the list response the header is still
      // settling (the tabs were read 36px lower than where they came to rest), so a one-shot
      // read failed at random. The settled layout must still clear the nav.
      ['#mate-search', '[data-testid="mate-status-tabs"]'].forEach((selector) => {
        cy.get(selector).should(($control) => {
          const doc = $control[0].ownerDocument;
          const nav = doc.querySelector<HTMLElement>('[data-testid="mate-list-mobile-bottom-nav"]');
          expect(nav, 'mobile bottom navigation').to.exist;
          const controlBottom = $control[0].getBoundingClientRect().bottom;
          expect(controlBottom, `${selector} clears the mobile nav`).to.be.lessThan(nav!.getBoundingClientRect().top - 4);
        });
      });

      cy.get('[data-testid="mate-mobile-date-filter"]')
        .invoke('outerHeight')
        .should('be.lte', 64);
      cy.get('[data-testid="mate-team-filter-button"]').should('not.be.visible');
      captureViewport(`mate-landscape-list-${name}`);
      cy.get('[data-testid="mate-list-mobile-bottom-nav"]').contains('button', '필터').click();
      cy.get('[data-testid="mate-filter-team-toggle"]')
        .should('be.visible')
        .click()
        .should('have.attr', 'aria-pressed', 'true');
      cy.get('[data-testid="mate-filter-apply"]').click();
      cy.get('[data-testid="mate-filter-sheet"]').should('not.exist');
    });
  });

  it('captures the detail page in desktop dark mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate/777', 'dark');
    cy.wait('@getMateDetailParty');
    assertViewport(1440, 900);
    revealDeferredMateDetailContent();
    cy.contains('좌석 · 시야').should('be.visible');
    cy.contains('호스트에게 문의').should('be.visible');
    cy.contains('참여 현황').should('be.visible');
    captureViewport('mate-visual-detail-desktop-dark');
  });

  it('captures the detail page in mobile dark mode', () => {
    cy.viewport(1280, 800);
    visitWithTheme('/mate/777', 'dark');
    cy.wait('@getMateDetailParty');
    cy.viewport(390, 844);
    assertViewport(390, 844);
    revealDeferredMateDetailContent();
    cy.contains('좌석 · 시야').should('be.visible');
    cy.contains('파티 소개').should('be.visible');
    cy.get('[data-testid="mate-mobile-action-bar"]').should('be.visible');
    captureViewport('mate-visual-detail-mobile-dark');
  });

  it('keeps the detail page responsive across target breakpoints', () => {
    const viewports = [
      { width: 375, height: 812, theme: 'light' as const, rail: false },
      { width: 390, height: 844, theme: 'dark' as const, rail: false },
      { width: 768, height: 1024, theme: 'light' as const, rail: false },
      { width: 1024, height: 768, theme: 'dark' as const, rail: true },
      { width: 1280, height: 900, theme: 'light' as const, rail: true },
    ];

    viewports.forEach(({ width, height, theme, rail }) => {
      cy.viewport(width, height);
      visitWithTheme('/mate/777', theme);
      cy.wait('@getMateDetailParty');
      assertViewport(width, height);
      cy.contains('좌석 · 시야').should('be.visible');
      cy.contains('호스트에게 문의').should('be.visible');
      cy.contains('파티 소개').scrollIntoView().should('be.visible');
      assertNoHorizontalOverflow();

      if (rail) {
        cy.get('[data-testid="mate-desktop-action-rail"]').should('be.visible');
        cy.get('[data-testid="mate-mobile-action-bar"]').should('not.be.visible');
      } else {
        cy.get('[data-testid="mate-desktop-action-rail"]').should('not.be.visible');
        cy.get('[data-testid="mate-mobile-action-bar"]').should('be.visible');
        cy.get('[data-testid="mate-detail-mobile-summary"]').should('be.visible').then(($before) => {
          const beforeEl = $before[0];
          cy.get('@getMateDetailParty.all').then((calls) => {
            const reqCount = (calls as unknown as unknown[]).length;
            cy.wrap($before).click();
            cy.get('[data-testid="mate-detail-mobile-summary"]').should(($after) => {
              const phase = Cypress.$('[data-testid="mate-detail-runtime"]').attr('data-phase');
              expect(
                $after.attr('aria-expanded'),
                `DIAG ${width}x${height} sameNode=${$after[0] === beforeEl} connected=${beforeEl.isConnected} phase=${phase} partyReqsAtClick=${reqCount}`,
              ).to.eq('true');
            });
          });
        });
        cy.get('[data-testid="mate-detail-action-sheet"]').should('be.visible');
        cy.get('[data-testid="mate-detail-action-sheet-backdrop"]').click('topLeft');
        cy.get('[data-testid="mate-detail-action-sheet-backdrop"]').should('not.exist');
      }
    });
  });

  it('captures the apply page in mobile light mode', () => {
    cy.viewport(390, 844);
    visitWithTheme('/mate/777/apply', 'light');
    cy.wait('@getMateDetailParty');
    assertViewport(390, 844);
    cy.contains('파티 참여 신청').should('be.visible');
    cy.get('[data-mobile-global-nav], [data-mobile-page-actions]').should('not.exist');
    cy.contains('정책 안내').should('be.visible');
    captureViewport('mate-visual-apply-mobile-light-form-top');
    cy.get('textarea#message').type('시각 QA를 위한 신청 메시지입니다.');
    cy.get('button:visible')
      .filter((_, button) => /결제하기|신청하기/.test(button.textContent ?? ''))
      .first()
      .then(($button) => {
        const submit = $button[0];
        const doc = submit.ownerDocument;
        doc.documentElement.style.scrollBehavior = 'auto';
        submit.scrollIntoView({ block: 'center', inline: 'nearest' });

        const nav = Array.from(doc.querySelectorAll<HTMLElement>(
          '[data-testid="public-mobile-bottom-nav"], [data-testid="auth-mobile-bottom-nav"]',
        )).find((candidate) => candidate.getBoundingClientRect().height > 0);
        expect(nav, 'visible mobile bottom navigation exists').to.not.be.undefined;
        const buttonRect = submit.getBoundingClientRect();
        const navRect = nav!.getBoundingClientRect();
        const x = buttonRect.left + buttonRect.width / 2;
        const y = buttonRect.top + buttonRect.height / 2;
        const hitTarget = doc.elementFromPoint(x, y);

        expect(y, 'application submit center is above fixed navigation').to.be.lessThan(navRect.top - 4);
        expect(
          hitTarget === submit || submit.contains(hitTarget),
          'application submit center receives pointer input instead of fixed navigation',
        ).to.eq(true);
      });
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-apply-mobile-light-form-actions');
  });

  it('captures the apply page in desktop dark mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate/777/apply', 'dark');
    cy.wait('@getMateDetailParty');
    assertViewport(1440, 900);
    cy.contains('파티 참여 신청').should('be.visible');
    cy.contains('정책 안내').should('be.visible');
    cy.get('button:visible')
      .filter((_, button) => /결제하기|신청하기/.test(button.textContent ?? ''))
      .first()
      .scrollIntoView()
      .should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-apply-desktop-dark');
  });

  it('captures the manage page in desktop dark mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate/779/manage', 'dark');
    cy.wait('@getMateManageParty');
    cy.wait(['@getMateManagePendingApplications', '@getMateManageApprovedApplications', '@getMateManageRejectedApplications']);
    assertViewport(1440, 900);
    cy.contains('Host Control').should('be.visible');
    cy.contains('응답 필요').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-manage-desktop-dark');
  });

  it('captures the manage page in mobile light mode', () => {
    cy.viewport(390, 844);
    visitWithTheme('/mate/779/manage', 'light');
    cy.wait('@getMateManageParty');
    cy.wait(['@getMateManagePendingApplications', '@getMateManageApprovedApplications', '@getMateManageRejectedApplications']);
    assertViewport(390, 844);
    cy.contains('Host Control').should('be.visible');
    cy.contains('응답 필요').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-manage-mobile-light');
  });

  it('captures the chat page in desktop light mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate/780/chat', 'light');
    cy.wait('@getMateChatParty');
    cy.wait('@getMateChatApplication');
    cy.wait('@getMateChatMessages');
    assertViewport(1440, 900);
    cy.contains('대화 기록').should('be.visible');
    cy.get('[data-testid="chat-summary-strip"]').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-chat-desktop-light');
  });

  it('captures the chat page in mobile dark mode', () => {
    cy.viewport(390, 844);
    visitWithTheme('/mate/780/chat', 'dark');
    cy.wait('@getMateChatParty');
    cy.wait('@getMateChatApplication');
    cy.wait('@getMateChatMessages');
    assertViewport(390, 844);
    cy.contains('대화 기록').should('be.visible');
    cy.get('[data-testid="chat-summary-strip"]').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-chat-mobile-dark');
  });

  it('captures the check-in page in mobile dark mode', () => {
    cy.viewport(1280, 800);
    visitWithTheme('/mate/781/checkin?sessionId=session-781', 'dark');
    cy.wait('@getMateCheckInParty');
    cy.wait('@getMateCheckIns');
    cy.viewport(390, 844);
    assertViewport(390, 844);
    cy.contains('체크인').should('be.visible');
    cy.contains('QR 세션').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-checkin-mobile-dark');
  });

  it('captures the check-in page in desktop light mode', () => {
    cy.viewport(1440, 900);
    visitWithTheme('/mate/781/checkin?sessionId=session-781', 'light');
    cy.wait('@getMateCheckInParty');
    cy.wait('@getMateCheckIns');
    assertViewport(1440, 900);
    cy.contains('체크인').should('be.visible');
    cy.contains('QR 세션').should('be.visible');
    assertNoHorizontalOverflow();
    captureViewport('mate-visual-checkin-desktop-light');
  });

  [
    { name: 'mobile-light', width: 390, height: 844, theme: 'light' as const, rootTextSize: 16 },
    { name: 'mobile-dark', width: 390, height: 844, theme: 'dark' as const, rootTextSize: 16 },
    { name: 'mobile-320-light-32px', width: 320, height: 844, theme: 'light' as const, rootTextSize: 32 },
    { name: 'mobile-320-dark-32px', width: 320, height: 844, theme: 'dark' as const, rootTextSize: 32 },
    { name: 'desktop-light', width: 1440, height: 900, theme: 'light' as const, rootTextSize: 16 },
    { name: 'desktop-dark', width: 1440, height: 900, theme: 'dark' as const, rootTextSize: 16 },
  ].forEach(({ name, width, height, theme, rootTextSize }) => {
    it(`captures the initial create page in ${name}`, () => {
      cy.viewport(width, height);
      visitWithTheme('/mate/create', theme);
      if (rootTextSize) {
        cy.document().then((doc) => {
          doc.documentElement.style.fontSize = `${rootTextSize}px`;
        });
      }
      assertViewport(width, height);
      cy.contains('직관메이트 파티 만들기').should('be.visible');
      cy.get('[data-testid="mate-create-ticket-picker"]').should('be.visible');
      cy.get('[data-testid="mate-create-next"]').should('be.disabled');
      assertNoHorizontalOverflow();
      captureViewport(`mate-visual-create-${name}`);
      if (width < 768) {
        cy.get('[data-testid="auth-mobile-bottom-nav"]').should('be.visible').within(() => {
          cy.get('[data-mobile-chrome-label]').should('have.length', 5).each(($label) => {
            const label = $label[0] as HTMLElement;
            const style = label.ownerDocument.defaultView?.getComputedStyle(label);
            expect(style?.whiteSpace, 'bottom-navigation label wraps').not.to.eq('nowrap');
            expect(style?.textOverflow, 'bottom-navigation label is not ellipsized').not.to.eq('ellipsis');
            if (rootTextSize === 32) {
              expect(
                label.ownerDocument.defaultView?.getComputedStyle(label.ownerDocument.documentElement).fontSize,
                'root text stress setting is active',
              ).to.eq('32px');
              expect(Number.parseFloat(style?.fontSize ?? '0'), 'bottom-navigation label follows enlarged root text')
                .to.be.at.least(20);
            } else {
              expect(Number.parseFloat(style?.fontSize ?? '0'), 'baseline bottom-navigation label size remains unchanged')
                .to.eq(10.5);
            }
            expect(label.scrollWidth, 'bottom-navigation label has no horizontal clipping')
              .to.be.at.most(label.clientWidth + 1);
            expect(label.scrollHeight, 'bottom-navigation label has no vertical clipping')
              .to.be.at.most(label.clientHeight + 1);
          });
          cy.get('[data-testid="auth-mobile-chatbot-tab"]')
            .should('have.attr', 'aria-label', 'BEGA 챗봇 열기')
            .find('[data-mobile-chrome-label]')
            .should('have.text', 'BEGA');
        });

        cy.get<HTMLElement>('[data-testid="mate-create-ticket-picker"]').then(($picker) => {
          const picker = $picker[0];
          const doc = picker.ownerDocument;
          doc.documentElement.style.scrollBehavior = 'auto';
          picker.scrollIntoView({ block: 'center', inline: 'nearest' });

          const nav = Array.from(doc.querySelectorAll<HTMLElement>(
            '[data-testid="public-mobile-bottom-nav"], [data-testid="auth-mobile-bottom-nav"]',
          )).find((candidate) => candidate.getBoundingClientRect().height > 0);
          expect(nav, 'visible mobile bottom navigation exists').to.not.be.undefined;
          const pickerRect = picker.getBoundingClientRect();
          const navRect = nav!.getBoundingClientRect();
          const x = pickerRect.left + pickerRect.width / 2;
          const y = pickerRect.top + pickerRect.height / 2;
          const hitTarget = doc.elementFromPoint(x, y);

          expect(y, 'ticket picker center is above fixed navigation').to.be.lessThan(navRect.top - 4);
          expect(
            hitTarget === picker || (hitTarget !== null && picker.contains(hitTarget)),
            'ticket picker center receives pointer input instead of fixed navigation',
          ).to.eq(true);
        });
      }
    });
  });
});
