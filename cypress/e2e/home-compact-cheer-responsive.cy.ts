/// <reference types="cypress" />

import { visitHomePage } from '../support/homePage';

const selectedDate = '2026-04-19';

const featuredMate = {
  id: 501,
  hostId: 1501,
  hostName: '홈 메이트',
  hostBadge: 'VERIFIED',
  hostAverageRating: 4.8,
  hostReviewCount: 12,
  hostProfileImageUrl: null,
  hostFavoriteTeam: 'SS',
  teamId: 'SS',
  gameDate: selectedDate,
  gameTime: '18:30',
  stadium: '대구삼성라이온즈파크',
  homeTeam: 'SS',
  awayTeam: 'LG',
  section: '블루존',
  maxParticipants: 4,
  currentParticipants: 2,
  description: '홈 대시보드 반응형 검증용 메이트',
  ticketVerified: true,
  status: 'PENDING',
  ticketPrice: 26000,
  createdAt: '2026-04-19T09:00:00',
};

const rankings = [
  { rank: 1, teamId: 'SS', teamName: '삼성', wins: 12, draws: 1, losses: 6, games: 19, gamesBehind: 0, winRate: '0.667' },
  { rank: 2, teamId: 'LG', teamName: 'LG', wins: 11, draws: 1, losses: 7, games: 19, gamesBehind: 1, winRate: '0.611' },
  { rank: 3, teamId: 'KT', teamName: 'KT', wins: 10, draws: 2, losses: 7, games: 19, gamesBehind: 1.5, winRate: '0.588' },
  { rank: 4, teamId: 'HH', teamName: '한화', wins: 10, draws: 0, losses: 8, games: 18, gamesBehind: 2, winRate: '0.556' },
];

const installHomeDashboardIntercepts = () => {
  cy.intercept('GET', '**/api/home/bootstrap*', {
    statusCode: 200,
    body: {
      selectedDate,
      leagueStartDates: {
        regularSeasonStart: '2026-03-22',
        postseasonStart: '2026-10-06',
        koreanSeriesStart: '2026-10-26',
      },
      navigation: {
        hasPrev: true,
        hasNext: true,
        prevGameDate: '2026-04-18',
        nextGameDate: '2026-04-20',
      },
      games: [
        {
          gameId: 'home-secondary-responsive-game',
          time: '18:30',
          stadium: '대구삼성라이온즈파크',
          gameStatus: 'SCHEDULED',
          gameStatusKr: '경기 예정',
          gameInfo: '홈 대시보드 반응형 검증 경기',
          leagueType: 'REGULAR',
          homeTeam: 'SS',
          homeTeamFull: '삼성 라이온즈',
          awayTeam: 'LG',
          awayTeamFull: 'LG 트윈스',
          gameDate: selectedDate,
          sourceDate: selectedDate,
        },
      ],
      scheduledGamesWindow: [],
    },
  }).as('getResponsiveHomeBootstrap');

  cy.intercept('GET', '**/api/home/widgets*', {
    statusCode: 200,
    body: {
      hotCheerPosts: [
        {
          id: 701,
          teamId: 'SS',
          content: '오늘 블루존 응원 동선 공유합니다.',
          author: '응원장',
          authorHandle: '@cheer',
          createdAt: '2026-04-19T08:30:00',
          comments: 4,
          likes: 43,
          bookmarkCount: 2,
          views: 220,
          isHot: true,
          imageUrls: [],
        },
        { id: 702, teamId: 'LG', content: '합성 두 번째 응원글 제목', author: '합성 작성자', createdAt: '2026-04-19T08:30:00', comments: 4, likes: 43, bookmarkCount: 2, views: 220, isHot: true, imageUrls: [] },
        { id: 703, teamId: 'KIA', content: '합성 세 번째 응원글 제목', author: '합성 작성자', createdAt: '2026-04-19T08:30:00', comments: 4, likes: 43, bookmarkCount: 2, views: 220, isHot: true, imageUrls: [] },
        { id: 704, teamId: 'SSG', content: '합성 네 번째 응원글 제목', author: '합성 작성자', createdAt: '2026-04-19T08:30:00', comments: 4, likes: 43, bookmarkCount: 2, views: 220, isHot: true, imageUrls: [] },
      ],
      featuredMates: [featuredMate],
      rankingSnapshot: {
        rankingSeasonYear: 2026,
        rankingSourceMessage: '테스트 fixture 시즌 순위',
        isOffSeason: false,
        rankings,
      },
    },
  }).as('getResponsiveHomeWidgets');
};

const visitResponsiveHome = () => {
  cy.clearCookies();
  cy.clearLocalStorage();
  cy.mockAPI();
  installHomeDashboardIntercepts();
  visitHomePage({
    path: '/home',
    authenticated: false,
    resetStorage: true,
  });
  cy.wait('@getResponsiveHomeBootstrap');
  cy.wait('@getResponsiveHomeWidgets');
  // gameInfo renders only in GameCard's desktop sub-layout (hidden lg:grid),
  // so at mobile widths it is present in the DOM but display:none. Assert
  // existence (page bootstrapped) rather than visibility to stay viewport-agnostic.
  cy.contains('홈 대시보드 반응형 검증 경기', { timeout: 10000 }).should('exist');
  cy.contains('실시간 인기 응원글', { timeout: 10000 }).should('exist');
  cy.get('[data-testid="home-secondary-panels"]', { timeout: 10000 }).within(() => {
    cy.contains('오늘 블루존 응원 동선 공유합니다.').should('exist');
    cy.contains('2/4명').should('exist');
    cy.contains('0.667').should('exist');
  });
};

// Kept cells: together they catch every injected defect the full matrix caught
// (docs/design-integrity-escape-analysis.md §20-2).
const cells=[{width:1280,font:32,theme:'dark'},{width:1536,font:16,theme:'light'}] as const;

describe('Home compact cheer row readability',()=>{
 for(const {width,font,theme} of cells){
  it(`${width}-${font}-${theme}`,()=>{
   let writes=0; const id=`${width}-${font}-${theme}`;
   cy.intercept({url:'**',middleware:true},req=>{const u=new URL(req.url),origin=new URL(String(Cypress.config('baseUrl')));if(!['GET','HEAD','OPTIONS'].includes(req.method)){writes++;return req.reply({statusCode:503,body:'blocked'});}if(u.origin!==origin.origin)return req.reply({forceNetworkError:true,log:false});if(!u.searchParams.has('import')&&/\/(202a55c2e2083b7f096b21380d22d1769e56d762|5162bdc3599041e7b7b1da494d7d0dcc490e5893|b414fb1229152a89657a33002953975be2a9217b)[^/]*\.png$/i.test(u.pathname))return req.reply({statusCode:404,body:''});});
   cy.viewport(width,900);visitResponsiveHome();cy.document().then(doc=>{doc.documentElement.style.fontSize=`${font}px`;doc.documentElement.classList.toggle('dark',theme==='dark');doc.documentElement.style.scrollBehavior='auto';});
   for (const [index, phrase, expected] of [[0,'합성 두 번째 응원글 제목','LG'],[1,'합성 세 번째 응원글 제목','KIA'],[2,'합성 네 번째 응원글 제목','SSG']] as const) {
    cy.get('[data-testid="home-secondary-hot-post"]').then(($rows)=>{const el=Array.from($rows).find(candidate=>{if(!candidate.textContent?.includes(phrase))return false;for(let p:HTMLElement|null=candidate as HTMLElement;p;p=p.parentElement){const st=p.ownerDocument.defaultView!.getComputedStyle(p);if(st.display==='none'||st.visibility==='hidden')return false;}return true;});expect(el).to.exist;el!.setAttribute('data-qa-post',String(index));if(index===0)el!.scrollIntoView({block:'center',behavior:'instant'});});
    const row=`[data-qa-post="${index}"]`;cy.get(row).find('[role="img"]').should('exist');cy.get(row).should(($el)=>{
      const el=$el[0],logo=el.querySelector<HTMLElement>('[role="img"]')!,title=el.querySelector('p')!, r=logo.getBoundingClientRect(),t=title.getBoundingClientRect(),tr=el.ownerDocument.createRange();tr.selectNodeContents(logo.querySelector('span')!);const text=tr.getBoundingClientRect();
      const style=el.ownerDocument.defaultView!.getComputedStyle(el), inner=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
      const counts=el.lastElementChild!.querySelectorAll('span');const countRect=el.lastElementChild!.getBoundingClientRect();
      expect(r.width,'logo width').closeTo(24,0.5);expect(logo.textContent).eq(expected);expect(text.height,'fallback single line').at.most(12);expect(text.left).at.least(r.left-1);expect(text.right).at.most(r.right+1);
      expect(t.width,'title space').at.least(Math.min(8*font,inner)-1);expect(el.scrollWidth,'row horizontal fit').at.most(el.clientWidth+1);
      const card=el.closest('.overflow-y-auto')!;expect(card.scrollWidth,'panel does not scroll sideways').at.most(card.clientWidth+1);
      expect(counts).have.length(2);expect(counts[0].textContent?.trim()).eq('43');expect(counts[1].textContent?.trim()).eq('4');
      expect(t.right<=countRect.left+1 || countRect.right<=t.left+1 || t.bottom<=countRect.top+1 || countRect.bottom<=t.top+1,'title and counts do not overlap').eq(true);
    });
   }
   // Large text used to cut the ranking rows at a fixed height, hiding the team names, and shorten the panel titles.
   cy.get('html').should(($html) => expect($html[0].scrollWidth, 'document width').to.be.at.most(width));
   cy.get('[data-testid="home-secondary-panels"]').should(($panels) => {
    const area=$panels[0].getBoundingClientRect();
    expect(area.left>=0&&area.right<=width,`panels ${area.left}-${area.right} inside the ${width}px screen`).to.equal(true);
    const shown=(el:Element)=>el.getBoundingClientRect().width>0;
    const titles=Array.from($panels[0].querySelectorAll('h3')).filter(shown);
    expect(titles.map((title)=>title.textContent?.trim())).to.include.members(['실시간 인기 응원글','직관 메이트 찾기','팀 순위']);
    titles.forEach((title)=>title.querySelectorAll('span').forEach((text)=>expect(text.scrollWidth,`${text.textContent} fits`).to.be.at.most(text.clientWidth+1)));
    const bars=Array.from($panels[0].querySelectorAll('[role="img"][aria-label*="시즌 전적 막대"]')).filter(shown);
    expect(bars,'ranking rows').to.have.length(4);
    bars.forEach((bar)=>{
     const row=bar.closest('.group')!, box=row.getBoundingClientRect(), name=row.querySelector('p')!;
     expect(name.getBoundingClientRect().width,`${name.textContent} width`).to.be.at.least(48);
     expect(name.scrollWidth,`${name.textContent} is not shortened`).to.be.at.most(name.clientWidth+1);
     row.querySelectorAll('p').forEach((text)=>{const r=text.getBoundingClientRect();expect(r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.right<=box.right+1,`${text.textContent} inside its row`).to.equal(true);});
    });
   });
   cy.screenshot(`home-compact-row-${id}`,{capture:'viewport'});cy.then(()=>expect(writes).eq(0));
  });
 }
});
