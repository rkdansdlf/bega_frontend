/// <reference types="cypress" />

import { seedCypressAuthState } from '../support/auth';
import { readabilityFindings } from '../support/clippedControls';
import { EXCEPT_LOCAL_STATIC_FILES, withoutServiceWorker } from '../support/requestIsolation';

// Only the cells that catch a defect the others miss (docs/design-integrity-escape-analysis.md §31-2).
const cells = [
  { width: 1280, font: 16, theme: 'dark' },
  { width: 1536, font: 16, theme: 'dark' },
  { width: 1536, font: 32, theme: 'light' },
] as const;

describe('Mate Visual QA', () => {
  withoutServiceWorker();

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
    homeTeam: 'KIA',
    awayTeam: 'SSG',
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
    cy.get('[data-testid="mate-party-card-favorite"]').each(($button) => {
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

    cy.intercept('GET', '**/api/applications/party/777/mine', {
      statusCode: 200,
      body: null,
    }).as('getMyMateApplication');

    cy.intercept('GET', '**/api/applications/party/777*', {
      statusCode: 200,
      body: [],
    }).as('getMateApplications');

    cy.intercept('GET', '**/api/parties/779*', {
      statusCode: 200,
      body: manageParty,
    }).as('getMateManageParty');

    cy.intercept('GET', '**/api/applications/party/779*', {
      statusCode: 200,
      body: manageApplications,
    }).as('getMateManageApplications');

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

  for (const { width, font, theme } of cells) {
    it(`compact fallback ${width}-${font}-${theme}`, () => {
      let writes = 0;
      cy.intercept({ url: EXCEPT_LOCAL_STATIC_FILES, middleware: true }, (req) => {
        const u = new URL(req.url); const origin = new URL(String(Cypress.config('baseUrl')));
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) { writes++; return req.reply({statusCode: 503, body: 'blocked'}); }
        if (u.origin !== origin.origin) return req.reply({forceNetworkError: true, log: false});
        if (/\/(5162bdc3599041e7b7b1da494d7d0dcc490e5893|b414fb1229152a89657a33002953975be2a9217b|202a55c2e2083b7f096b21380d22d1769e56d762|560639a3d1481dca02309d52b06d0efe43f355f7)[^/]*\.png$/i.test(u.pathname)) return req.reply({statusCode: 404, body: ''});
      });
      cy.viewport(width, 900); visitWithTheme('/mate', theme);
      cy.document().then((doc) => { doc.documentElement.style.fontSize = `${font}px`; });
      cy.wait('@getMateParties');
      cy.get('[data-testid="mate-view-toggle-compact"]', {timeout:15000}).should('be.visible').click();
      cy.get('button[data-testid="mate-party-compact"]').should('have.length', 2);
      cy.get('button[data-testid="mate-party-compact"]').then(($rows) => {
        const first = $rows[0].getBoundingClientRect();
        const second = $rows[1].getBoundingClientRect();
        const twoColumns = Math.abs(first.top - second.top) < 2;
        expect(twoColumns, 'two columns only when each column has sufficient space').to.equal(width === 1536 && font === 16);
      });
      cy.get('button[data-testid="mate-party-compact"]').each(($row) => {
        cy.wrap($row).find('[role="img"]').should('have.length', 2);
      });
      cy.get('button[data-testid="mate-party-compact"]').each(($row) => {
        const row = $row[0] as HTMLElement;
        const logos = Array.from(row.children).filter((el) => el.getAttribute('role') === 'img') as HTMLElement[];
        expect(logos, 'failed image logos').to.have.length(2);
        for (const logo of logos) {
          const rect = logo.getBoundingClientRect();
          expect(rect.width, 'logo width').to.be.closeTo(24, 0.5);
          expect(rect.height, 'logo height').to.be.closeTo(24, 0.5);
          expect(logo.getAttribute('aria-label')).to.include('팀 로고');
          const text = logo.querySelector('span')!;
          const range = document.createRange(); range.selectNodeContents(text);
          const textRect = range.getBoundingClientRect();
          expect(textRect.left).to.be.at.least(rect.left - 1);
          expect(textRect.right).to.be.at.most(rect.right + 1);
          expect(textRect.height).to.be.at.most(parseFloat(getComputedStyle(text).lineHeight) + 1);
        }
        const venue = row.children[4] as HTMLElement;
        expect(venue.scrollWidth, 'stadium name fits').to.be.at.most(venue.clientWidth + 1);
      });
      cy.get('button[data-testid="mate-party-compact"]').first().then(($row) => $row[0].scrollIntoView({ block: 'center', behavior: 'instant' }));
      cy.get('[data-testid="mate-results-runtime"]').should(($results) => {
        expect(readabilityFindings($results[0]), 'compact list readability').to.deep.equal([]);
      });
      cy.screenshot(`mate-compact-logo-${width}-${font}-${theme}`, {capture:'viewport'});
      cy.then(() => expect(writes).eq(0));
    });
  }
});
