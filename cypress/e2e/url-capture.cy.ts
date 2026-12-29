/// <reference types="cypress" />

// 화면이 어떤 API 주소를 부르는지 본다. 배포한 앱은 API를 자기 주소의 /api 로만 불러야 한다.
describe('URL Capture Test', () => {
    const capturedUrls: string[] = [];

    beforeEach(() => {
        capturedUrls.length = 0;

        // middleware 라야 mockAPI 가 답하는 요청까지 모두 지나간다.
        cy.intercept({ url: '**/*', middleware: true }, (req) => {
            if (req.url.includes('/api/')) capturedUrls.push(`${req.method} ${req.url}`);
        });

        cy.login('user');
        cy.mockAPI();
    });

    afterEach(() => {
        cy.task('log', ['CAPTURED API REQUESTS:', ...capturedUrls].join('\n'));
    });

    const assertApiRequests = (path: string) => {
        cy.wrap(capturedUrls).should((urls) => {
            expect(urls.map((entry) => new URL(entry.split(' ')[1]).pathname), 'page API request').to.include(path);
        });
        cy.then(() => {
            const origin = new URL(String(Cypress.config('baseUrl'))).origin;
            const outside = capturedUrls.filter((entry) => !entry.split(' ')[1].startsWith(`${origin}/api/`));
            expect(outside, 'API requests outside the app origin').to.deep.equal([]);
        });
    };

    it('Prediction Page - Capture all API requests', () => {
        cy.visit('/prediction');
        cy.contains('전력분석실').should('be.visible');
        assertApiRequests('/api/matches/day');
    });

    it('Diary Page - Capture all API requests', () => {
        cy.visit('/mypage');
        cy.contains('직관 기록').should('be.visible');
        assertApiRequests('/api/diary/entries');
    });
});
