/// <reference types="cypress" />

import {
    DEFAULT_CYPRESS_AUTH_TOKEN,
    seedCypressAuthState,
    type CypressAuthUser,
} from '../support/auth';

const authUser: CypressAuthUser = {
    id: 123,
    email: 'test@example.com',
    name: 'TestUser',
    handle: '@testuser',
    favoriteTeam: 'HH',
    role: 'ROLE_USER',
    hasPassword: true,
    profileImageUrl: null,
};

const seedAuth = (win: Window) => {
    seedCypressAuthState(win, authUser, DEFAULT_CYPRESS_AUTH_TOKEN);
};

const cheerPost = {
    id: 9901,
    content: '마지막 페이지 단건 응원글',
    author: '테스트',
    authorId: 123,
    authorHandle: 'testuser',
    teamId: 'HH',
    team: 'HH',
    teamColor: 'HH',
    createdAt: '2026-07-06T12:00:00.000Z',
    updatedAt: '2026-07-06T12:00:00.000Z',
    comments: 0,
    likes: 0,
    likeCount: 0,
    commentCount: 0,
    bookmarkCount: 0,
    repostCount: 0,
    views: 1,
    liked: false,
    bookmarked: false,
    isBookmarked: false,
    isOwner: true,
    repostedByMe: false,
    isHot: false,
    postType: 'NORMAL',
    imageUrls: [],
};

const springLastPage = (content: unknown[], page = 0) => ({
    content,
    page: {
        size: 20,
        number: page,
        totalElements: content.length,
        totalPages: content.length > 0 ? 1 : 0,
    },
});

describe('Cheer pagination end state', () => {
    it('응원석 피드가 Spring page 메타 마지막 페이지에서 하단 로더를 숨긴다', () => {
        cy.mockAPI();

        let nextPageRequests = 0;
        cy.intercept('GET', /\/api\/cheer\/posts(?:\?|$)/, (req) => {
            const url = new URL(req.url);
            const page = Number(url.searchParams.get('page') || '0');
            if (page > 0) {
                nextPageRequests += 1;
            }
            req.alias = `getCheerPostsLastPage${page}`;
            req.reply({
                statusCode: 200,
                body: springLastPage([cheerPost], page),
            });
        });

        cy.intercept('GET', '**/api/cheer/posts/changes*', {
            statusCode: 200,
            body: { newCount: 0, latestId: null },
        });

        cy.visit('/cheer', { onBeforeLoad: seedAuth });

        cy.wait('@getCheerPostsLastPage0');
        cy.contains('마지막 페이지 단건 응원글').should('be.visible');
        cy.get('[data-testid="cheer-feed-next-loader"]')
            .should('have.attr', 'aria-hidden', 'true')
            .and('not.be.visible')
            .contains('불러오는 중...')
            .should('not.be.visible');
        cy.scrollTo('bottom');
        cy.wait(500).then(() => {
            expect(nextPageRequests).to.eq(0);
        });
    });

    it('다음 페이지를 못 불러와도 이미 불러온 글을 남기고, 다시 시도로 이어서 불러온다', () => {
        cy.mockAPI();
        cy.viewport(390, 844);
        const firstPage = Array.from({ length: 20 }, (_, index) => ({ ...cheerPost, id: 9800 - index, content: `첫 페이지 응원글 ${index + 1}` }));
        let nextPageFails = true;
        let nextPageRequests = 0;
        cy.intercept('GET', /\/api\/cheer\/posts(?:\?|$)/, (req) => {
            const page = Number(new URL(req.url).searchParams.get('page') || '0');
            if (page > 0) nextPageRequests += 1;
            if (page > 0 && nextPageFails) {
                req.reply({ statusCode: 503, body: { message: '점검 중' } });
                return;
            }
            const content = page === 0 ? firstPage : [{ ...cheerPost, id: 9700, content: '다음 페이지 응원글' }];
            req.reply({ statusCode: 200, body: { content, page: { size: 20, number: page, totalElements: 21, totalPages: 2 } } });
        });
        cy.intercept('GET', '**/api/cheer/posts/changes*', { statusCode: 200, body: { newCount: 0, latestId: null } });

        cy.visit('/cheer', { onBeforeLoad: seedAuth });
        cy.contains('첫 페이지 응원글 1').should('be.visible');
        // The virtual list grows while its rows are measured, so keep going until the end asks for the next page.
        // Aim at the end of the list: the footer below it is taller than a phone screen.
        cy.get('[data-testid="cheer-feed-next-loader"]').should(($end) => {
            $end[0].scrollIntoView({ block: 'center', behavior: 'instant' });
            expect(nextPageRequests, 'next page requested').to.be.greaterThan(0);
        });
        cy.get('[data-testid="cheer-feed-next-retry"]', { timeout: 20000 }).scrollIntoView().should('be.visible');
        cy.get('[data-testid="cheer-post-card"]').should('exist');
        cy.get('[data-testid="cheer-feed-error-state"]').should('not.exist');

        // The sentinel stays in view, so a failed page must wait for the reader instead of being requested again and again.
        let requestsAfterFailure = 0;
        cy.then(() => { requestsAfterFailure = nextPageRequests; });
        cy.wait(1500).then(() => {
            expect(nextPageRequests, 'no automatic request after the failure').to.equal(requestsAfterFailure);
            nextPageFails = false;
        });
        cy.get('[data-testid="cheer-feed-next-retry"]').click();
        cy.contains('다음 페이지 응원글').scrollIntoView().should('be.visible');
        cy.get('[data-testid="cheer-feed-next-retry"]').should('not.exist');
    });

    it('공개 프로필 작성글이 Spring page 메타 마지막 페이지에서 하단 스피너를 숨긴다', () => {
        cy.mockAPI();
        cy.mockPublicFollowCounts('@slug', {
            followerCount: 0,
            followingCount: 0,
            isFollowedByMe: false,
            notifyNewPosts: false,
        });

        let nextPageRequests = 0;
        const profilePost = {
            ...cheerPost,
            id: 9902,
            content: '프로필 마지막 페이지 단건 응원글',
            author: 'Slug User',
            authorId: 456,
            authorHandle: 'slug',
            isOwner: false,
        };

        cy.intercept('GET', /\/api\/users\/profile\/(?:%40)?slug$/, {
            statusCode: 200,
            body: {
                success: true,
                data: {
                    id: 456,
                    name: 'Slug User',
                    handle: '@slug',
                    favoriteTeam: 'HH',
                    cheerPoints: 0,
                    profileImageUrl: null,
                    bio: '프로필 테스트',
                },
            },
        }).as('getPublicProfileSlug');

        cy.intercept('GET', '**/api/cheer/user/slug/posts*', (req) => {
            const url = new URL(req.url);
            const page = Number(url.searchParams.get('page') || '0');
            if (page > 0) {
                nextPageRequests += 1;
            }
            req.alias = `getProfilePostsLastPage${page}`;
            req.reply({
                statusCode: 200,
                body: springLastPage([profilePost], page),
            });
        });

        cy.visit('/profile/@slug', { onBeforeLoad: seedAuth });

        cy.wait('@getPublicProfileSlug');
        cy.wait('@getProfilePostsLastPage0');
        cy.contains('프로필 마지막 페이지 단건 응원글').should('be.visible');
        cy.get('[data-testid="user-profile-posts-next-loader"]').should('not.exist');
        cy.contains('모든 응원을 확인했습니다').should('be.visible');
        cy.scrollTo('bottom');
        cy.wait(500).then(() => {
            expect(nextPageRequests).to.eq(0);
        });
    });

    it('공개 프로필도 다음 페이지를 못 불러오면 불러온 글을 남기고 다시 시도하게 한다', () => {
        cy.mockAPI();
        cy.viewport(390, 844);
        cy.mockPublicFollowCounts('@slug', { followerCount: 0, followingCount: 0, isFollowedByMe: false, notifyNewPosts: false });
        cy.intercept('GET', /\/api\/users\/profile\/(?:%40)?slug$/, {
            statusCode: 200,
            body: { success: true, data: { id: 456, name: 'Slug User', handle: '@slug', favoriteTeam: 'HH', cheerPoints: 0, profileImageUrl: null, bio: '프로필 테스트' } },
        });
        const author = { author: 'Slug User', authorId: 456, authorHandle: 'slug', isOwner: false };
        const firstPage = Array.from({ length: 20 }, (_, index) => ({ ...cheerPost, ...author, id: 9600 - index, content: `프로필 첫 페이지 글 ${index + 1}` }));
        let nextPageFails = true;
        let nextPageRequests = 0;
        cy.intercept('GET', '**/api/cheer/user/slug/posts*', (req) => {
            const page = Number(new URL(req.url).searchParams.get('page') || '0');
            if (page > 0) nextPageRequests += 1;
            if (page > 0 && nextPageFails) {
                req.reply({ statusCode: 503, body: { message: '점검 중' } });
                return;
            }
            const content = page === 0 ? firstPage : [{ ...cheerPost, ...author, id: 9500, content: '프로필 다음 페이지 글' }];
            req.reply({ statusCode: 200, body: { content, page: { size: 20, number: page, totalElements: 21, totalPages: 2 } } });
        });

        cy.visit('/profile/@slug', { onBeforeLoad: seedAuth });
        cy.contains('프로필 첫 페이지 글 1').should('be.visible');
        cy.window().should((win) => {
            win.scrollTo({ top: win.document.documentElement.scrollHeight, behavior: 'instant' });
            expect(nextPageRequests, 'next page requested').to.be.greaterThan(0);
        });
        cy.get('[data-testid="user-profile-posts-next-error"]', { timeout: 20000 }).scrollIntoView().should('be.visible');
        cy.contains('프로필 첫 페이지 글 1').should('exist');

        cy.then(() => { nextPageFails = false; });
        cy.get('[data-testid="user-profile-posts-next-error"]').contains('button', '다시 시도').click();
        cy.contains('프로필 다음 페이지 글').scrollIntoView().should('be.visible');
        cy.get('[data-testid="user-profile-posts-next-error"]').should('not.exist');
    });
});
