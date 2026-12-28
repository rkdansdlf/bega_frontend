/// <reference types="cypress" />

import { lowContrastText, readabilityFindings } from '../support/clippedControls';
import { installPredictionAuthenticatedSessionIntercept, visitPredictionPage } from '../support/predictionPage';

type PreviewPitcher = {
    name: string;
    era?: string | null;
    win?: number | null;
    loss?: number | null;
};

type PreviewGame = {
    gameId: string;
    gameDate: string;
    awayTeam: string;
    homeTeam: string;
    stadium: string;
    startTime: string;
    gameStatus: string;
    awayScore: number | null;
    homeScore: number | null;
    winner: string | null;
    awayPitcher?: PreviewPitcher | null;
    homePitcher?: PreviewPitcher | null;
    aiSummary?: string | null;
};

describe('Prediction schedule additional fallback and loaded logos', () => {
    const targetDate = '2099-05-01';
    const secondGameId = '20990501LGKT0';
    const baseGames: PreviewGame[] = [
        {
            gameId: '20990501KIANC0',
            gameDate: targetDate,
            awayTeam: 'SSG',
            homeTeam: 'NC',
            stadium: '창원',
            startTime: '18:30:00',
            gameStatus: 'SCHEDULED',
            awayScore: null,
            homeScore: null,
            winner: null,
            awayPitcher: {
                name: '합성 투수',
            },
            homePitcher: {
                name: '합성 투수',
            },
        },
        {
            gameId: secondGameId,
            gameDate: targetDate,
            awayTeam: 'LG',
            homeTeam: 'KT',
            stadium: '수원',
            startTime: '18:30:00',
            gameStatus: 'SCHEDULED',
            awayScore: null,
            homeScore: null,
            winner: null,
            awayPitcher: {
                name: '합성 투수',
            },
            homePitcher: {
                name: '합성 투수',
            },
        },
    ];

    const buildDayResponse = (
        games: PreviewGame[],
        options: { prevDate?: string | null; nextDate?: string | null } = {},
        date = targetDate,
    ) => ({
        date,
        games,
        prevDate: options.prevDate ?? null,
        nextDate: options.nextDate ?? null,
        hasPrev: Boolean(options.prevDate),
        hasNext: Boolean(options.nextDate),
    });

    const interceptPreviewApis = (
        games: PreviewGame[] = baseGames,
        options: { prevDate?: string | null; nextDate?: string | null } = {},
        gamesByDate?: Record<string, PreviewGame[]>,
    ) => {
        const dayGamesByDate = gamesByDate ?? { [targetDate]: games };
        const allGames = Object.values(dayGamesByDate).flat();

        cy.mockAPI({ skipRankings: true });
        installPredictionAuthenticatedSessionIntercept('getPredictionPreviewSession');

        cy.intercept('GET', '**/api/kbo/rankings/snapshot*', {
            statusCode: 200,
            body: [],
        }).as('getRankingsPreview');

        cy.intercept('GET', '**/api/matches/bounds*', {
            statusCode: 200,
            body: {
                hasData: true,
                earliestGameDate: '2099-04-30',
                latestGameDate: targetDate,
            },
        }).as('getMatchBoundsPreview');

        cy.intercept('GET', '**/api/predictions/status/*', {
            statusCode: 200,
            body: { homeVotes: 0, awayVotes: 0, totalVotes: 0 },
        }).as('getPredictionStatusPreview');

        cy.intercept('GET', /\/api\/matches\/(?!day|range|bounds)[^/?#]+(?:\?.*)?$/, (req) => {
            const gameId = req.url.split('/').pop()?.split('?')[0] || '';
            const game = allGames.find((candidate) => candidate.gameId === gameId) || allGames[0];
            if (!game) {
                req.reply({
                    statusCode: 404,
                    body: { message: 'Not found' },
                });
                return;
            }
            req.reply({
                statusCode: 200,
                body: {
                    ...game,
                    homePitcher: game?.homePitcher?.name ?? null,
                    awayPitcher: game?.awayPitcher?.name ?? null,
                    inningScores: [],
                    summary: [],
                },
            });
        }).as('getGameDetailPreview');

        cy.intercept('GET', '**/api/matches/day*', (req) => {
            const requestedUrl = new URL(req.url);
            const requestedDate = requestedUrl.searchParams.get('date') || targetDate;
            req.reply({
                statusCode: 200,
                body: buildDayResponse(dayGamesByDate[requestedDate] ?? [], options, requestedDate),
            });
        }).as('getMatchDayPreview');
    };

    const openPreview = () => {
        visitPredictionPage({
            path: `/prediction?date=${targetDate}`,
            token: 'prediction-preview-card-token',
            resetStorage: true,
        });
        cy.contains('전력분석실', { timeout: 20000 }).should('be.visible');
        cy.wait('@getMatchDayPreview');
    };

    // 모든 조합 대신 결함을 잡는 데 필요한 칸만 남겼다 (docs/design-integrity-escape-analysis.md §27-2).
    for (const [width,font,theme] of [[320,16,'light'],[320,32,'dark'],[390,16,'dark'],[1280,32,'light']] as const){
      it(`schedule responsive full fallback ${width}-${font}-${theme}`,()=>{
        const id=`${width}-${font}-${theme}`, observations:Record<string,unknown>[]=[];let writes=0;const blockedWrites:string[]=[];
        cy.intercept({url:'**',middleware:true},req=>{const u=new URL(req.url), origin=new URL(String(Cypress.config('baseUrl')));
          if(req.method==='POST' && u.origin===origin.origin && u.pathname==='/api/predictions/my-votes') return req.reply({statusCode:200,body:{votes:{}}});
          if(!['GET','HEAD','OPTIONS'].includes(req.method)){writes++;blockedWrites.push(`${req.method} ${u.pathname}`);return req.reply({statusCode:503,body:'blocked'});}
          if(u.origin!==origin.origin)return req.reply({forceNetworkError:true,log:false});
          if(/\/(b414fb1229152a89657a33002953975be2a9217b|51e88fde588eb7cf7d5390b0fce1bb07ff440d2e)[^/]*\.png$/i.test(u.pathname))return req.reply({statusCode:404,body:''});
        });
        cy.viewport(width,width===1280?900:844);interceptPreviewApis();openPreview();
        cy.document().then(doc=>{doc.documentElement.style.fontSize=`${font}px`;doc.documentElement.classList.toggle('dark',theme==='dark');doc.documentElement.style.scrollBehavior='auto';});
        cy.get('[data-testid="prediction-schedule-match-row"]',{timeout:15000}).first().then(($el)=>$el[0].scrollIntoView({block:'center',behavior:'instant'}));
        cy.get('[data-testid="prediction-schedule-match-row"]').first().find('[role="img"]',{timeout:15000}).should('have.length',2).each(($logo,index)=>{
          const el=$logo[0],r=el.getBoundingClientRect(),text=el.querySelector('span')!,range=el.ownerDocument.createRange();range.selectNodeContents(text);const t=range.getBoundingClientRect();
          expect(text.textContent).eq(index===0?'SSG':'NC');expect(el.getAttribute('aria-label')).eq(index===0?'SSG 랜더스 팀 로고':'NC 다이노스 팀 로고');expect(t.height,'single line').at.most(parseFloat(el.ownerDocument.defaultView!.getComputedStyle(text).lineHeight)+1);expect(t.left).at.least(r.left-1);expect(t.right).at.most(r.right+1);expect(el.getAttribute('aria-label')).to.match(/팀 로고$/);observations.push({label:el.getAttribute('aria-label'),visual:text.textContent,box:{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height},text:{left:t.left,right:t.right,top:t.top,bottom:t.bottom,height:t.height,lineHeight:el.ownerDocument.defaultView!.getComputedStyle(text).lineHeight}});
        });
        cy.get('[data-testid="prediction-schedule-match-row"]').eq(1).find('[data-testid="prediction-schedule-matchup"] img').should('have.length',2).should(($images)=>{for(const image of Array.from($images)){expect((image as HTMLImageElement).naturalWidth,'normal logo loaded').to.be.greaterThan(0);expect(image.getAttribute('alt')).to.include('로고');}});
        cy.get('[data-testid="prediction-match-preview-root"]').should(($root) => {
          expect([...readabilityFindings($root[0], undefined, width===1280?'[data-testid="prediction-schedule-match-list"]':undefined), ...lowContrastText($root[0])]).to.deep.equal([]);
        });
        cy.get('[data-testid="prediction-schedule-match-row"]').should(($rows) => {
          for (const row of Array.from($rows)) {
            const action = row.querySelector('[data-testid="prediction-match-enter-detail-btn"]')!.getBoundingClientRect();
            const covered = Array.from(row.querySelectorAll('[data-testid="prediction-schedule-matchup"] :is(p, span, img, [role="img"])')).filter((element) => {
              const box = element.getBoundingClientRect();
              return box.width > 0 && box.left < action.right - 1 && box.right > action.left + 1 && box.top < action.bottom - 1 && box.bottom > action.top + 1;
            }).map((element) => element.textContent || element.getAttribute('alt'));
            expect(covered, 'hidden behind the detail button').to.deep.equal([]);
          }
        });
        cy.screenshot(`prediction-full-logo-${id}`,{capture:'viewport'});cy.then(()=>expect(blockedWrites).deep.eq([]));
        cy.writeFile(`${Cypress.config('screenshotsFolder')}/prediction-full-logo-${id}.json`,{width,font,theme,observations,writes,blockedWrites});
      });
    }
});
