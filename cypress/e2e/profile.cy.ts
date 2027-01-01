/// <reference types="cypress" />

import { EXCEPT_LOCAL_STATIC_FILES, withoutServiceWorker } from '../support/requestIsolation';

describe('Public User Profile Page', () => {
    withoutServiceWorker();
    const profileHandle = '@otheruser';
    const profileRoute = `/profile/${profileHandle}`;
    const profileRouteWithoutAt = '/profile/otheruser';
    const directMessageRoute = '/messages/otheruser';

    const mockProfile = {
        id: 456,
        email: 'other@example.com',
        name: 'OtherUser',
        handle: '@otheruser',
        favoriteTeam: 'LG',
        role: 'ROLE_USER',
        profileImageUrl: null,
        bio: '안녕하세요! 야구를 사랑합니다.',
        cheerPoints: 1200,
    };

    const mockFollowCounts = {
        followerCount: 42,
        followingCount: 15,
        isFollowedByMe: false,
        notifyNewPosts: false,
        blockedByMe: false,
        blockingMe: false,
    };

    const visitProfile = (path = profileRoute) => {
        cy.visit(path);
    };

    const installDmSocketFactory = () => {
        cy.window().then((win) => {
            let listener: ((message: unknown) => void) | null = null;
            (win as Window & {
                __begaDmSocketFactory?: unknown;
                __emitBegaDmSocketMessage?: (message: unknown) => void;
            }).__begaDmSocketFactory = ({
                onConnect,
                onMessage,
            }: {
                onConnect: () => void;
                onMessage: (message: unknown) => void;
            }) => {
                listener = onMessage;
                onConnect();
                return () => {
                    listener = null;
                };
            };
            (win as Window & {
                __emitBegaDmSocketMessage?: (message: unknown) => void;
            }).__emitBegaDmSocketMessage = (message: unknown) => {
                listener?.(message);
            };
        });
    };

    beforeEach(() => {
        const origin = new URL(String(Cypress.config('baseUrl'))).origin;
        cy.intercept({ url: EXCEPT_LOCAL_STATIC_FILES, middleware: true }, (request) => {
            if (new URL(request.url).origin !== origin) request.reply({ forceNetworkError: true });
        });

        const normalizedHandle = profileHandle.trim();
        const normalizedHandleWithAt = normalizedHandle.startsWith('@')
            ? normalizedHandle
            : `@${normalizedHandle}`;
        const normalizedHandleWithoutAt = normalizedHandleWithAt.replace(/^@/, '');
        const encodedWithAt = encodeURIComponent(normalizedHandleWithAt);
        const encodedWithoutAt = encodeURIComponent(normalizedHandleWithoutAt);
        const profilePatterns = [
            `**/api/users/profile/${normalizedHandleWithAt}*`,
            `**/api/users/profile/${encodedWithAt}*`,
            `**/api/users/profile/${normalizedHandleWithoutAt}*`,
            `**/api/users/profile/${encodedWithoutAt}*`,
        ];
        const cheerPostPatterns = [
            `**/api/cheer/user/${normalizedHandleWithAt}/posts*`,
            `**/api/cheer/user/${normalizedHandleWithoutAt}/posts*`,
            `**/api/cheer/user/${encodedWithAt}/posts*`,
            `**/api/cheer/user/${encodedWithoutAt}/posts*`,
        ];

        cy.login('user');
        cy.mockAPI();

        profilePatterns.forEach((pattern) => {
            cy.intercept('GET', pattern, {
                statusCode: 200,
                body: { success: true, data: mockProfile },
            }).as('getProfile');
        });

        cy.mockPublicFollowCounts(profileHandle, mockFollowCounts);

        cheerPostPatterns.forEach((pattern) => {
            cy.intercept('GET', pattern, {
                statusCode: 200,
                body: {
                    content: [],
                    last: true,
                    totalElements: 0,
                    number: 0,
                },
            }).as('getUserPosts');
        });

    });

    it('refreshes the public profile after updating and clearing the bio in the same SPA session', () => {
        const originalBio = 'Original public profile bio';
        let savedBio = originalBio;
        const updatedBio = 'Updated public profile bio';

        cy.intercept('GET', /\/api\/users\/profile\/(?:%40|@)?testuser$/, (request) => {
            request.reply({
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        id: 123,
                        email: 'test@example.com',
                        name: 'TestUser',
                        handle: '@testuser',
                        favoriteTeam: 'HH',
                        role: 'ROLE_USER',
                        profileImageUrl: null,
                        bio: savedBio,
                        cheerPoints: 0,
                    },
                },
            });
        }).as('getOwnPublicProfile');
        cy.intercept('GET', '**/api/users/profile/**/follow-counts*', {
            statusCode: 200,
            body: {
                followerCount: 0,
                followingCount: 0,
                isFollowedByMe: false,
                notifyNewPosts: false,
                blockedByMe: false,
                blockingMe: false,
            },
        });
        cy.intercept('GET', '**/api/cheer/user/**/posts*', {
            statusCode: 200,
            body: { content: [], last: true, totalPages: 0, totalElements: 0 },
        });
        cy.intercept('GET', '**/api/auth/mypage*', (request) => {
            request.reply({
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        id: 123,
                        email: 'test@example.com',
                        name: 'TestUser',
                        handle: 'testuser',
                        favoriteTeam: 'HH',
                        role: 'ROLE_USER',
                        hasPassword: true,
                        profileImageUrl: null,
                        bio: savedBio,
                    },
                },
            });
        });
        cy.intercept('PUT', '**/api/auth/mypage', (request) => {
            if (typeof request.body.bio === 'string') {
                savedBio = request.body.bio.trim();
            }
            request.reply({
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        name: 'TestUser',
                        email: 'test@example.com',
                        favoriteTeam: 'HH',
                        bio: savedBio,
                        profileImageUrl: null,
                    },
                },
            });
        }).as('saveOwnProfile');

        visitProfile('/profile/@testuser');
        cy.wait('@getOwnPublicProfile');
        cy.contains(originalBio).should('be.visible');

        const openProfileEditor = () => {
            // The navbar's test id exists in dev builds only; its accessible name is in every build.
            cy.get('button[aria-label$="마이페이지로 이동"]').filter(':visible').click();
            cy.get('[data-testid="mypage-season-sidebar"]', { timeout: 20000 })
                .contains('button', '설정')
                .click();
            cy.contains('button[role="tab"]', '내 정보 수정').click();
        };
        const returnToPublicProfile = () => {
            cy.window().then((win) => {
                win.history.pushState({}, '', '/profile/@testuser');
                win.dispatchEvent(new PopStateEvent('popstate'));
            });
            cy.wait('@getOwnPublicProfile');
        };

        openProfileEditor();
        cy.get('textarea#bio').clear().type(updatedBio);
        cy.contains('button', '저장하기').click();
        cy.wait('@saveOwnProfile').its('request.body.bio').should('eq', updatedBio);
        cy.contains('변경사항이 적용되었습니다').should('be.visible');
        returnToPublicProfile();
        cy.contains(updatedBio).should('be.visible');

        openProfileEditor();
        cy.get('textarea#bio').should('have.value', updatedBio).clear();
        cy.contains('button', '저장하기').click();
        cy.wait('@saveOwnProfile').its('request.body').should('have.property', 'bio', '');
        cy.contains('변경사항이 적용되었습니다').should('be.visible');
        returnToPublicProfile();
        cy.contains('아직 자기소개가 없습니다.').should('be.visible');
        cy.contains(updatedBio).should('not.exist');
    });

    it('leaves the viewer where they went when a bio save finishes after they left My Page', () => {
        let release!: () => void;
        const gate = new Cypress.Promise<void>((resolve) => { release = resolve; });
        cy.intercept('PUT', '**/api/auth/mypage', (request) => gate.then(() => request.reply({
            statusCode: 200,
            body: { success: true, data: { name: 'TestUser', email: 'test@example.com', favoriteTeam: 'HH', bio: 'Late bio', profileImageUrl: null } },
        }))).as('heldSave');

        cy.visit('/mypage?view=editProfile');
        cy.get('textarea#bio', { timeout: 20000 }).clear().type('Late bio');
        cy.contains('button', '저장하기').click();
        cy.contains('저장 중').should('exist');
        cy.window().then((win) => {
            win.history.pushState({}, '', profileRoute);
            win.dispatchEvent(new PopStateEvent('popstate'));
        });
        cy.contains('main h1', mockProfile.name).should('be.visible');
        cy.contains('변경사항이 적용되었습니다').should('not.exist');
        cy.then(() => release());
        cy.wait('@heldSave');
        cy.contains('변경사항이 적용되었습니다').should('be.visible');
        cy.wait(300); // The redirect, if any, comes right after the message.
        cy.location('pathname').should('eq', profileRoute);
        cy.contains('main h1', mockProfile.name).should('be.visible');
    });

    it('displays user name and handle', () => {
        visitProfile();

        cy.wait('@getFollowCounts');
        cy.contains('OtherUser').should('be.visible');
        cy.contains('@otheruser').should('be.visible');
    });

    it('displays follower and following counts', () => {
        visitProfile();

        cy.wait('@getFollowCounts');
        cy.contains('42').should('be.visible');
        cy.contains('팔로워').should('be.visible');
        cy.contains('15').should('be.visible');
        cy.contains('팔로잉').should('be.visible');
    });

    it('shows follow button for other users profile', () => {
        visitProfile();

        cy.wait('@getFollowCounts');
        cy.contains(/팔로우|Following|Follow/i).should('be.visible');
    });

    it('shows an active message CTA for followed users and navigates to the dm room', () => {
        cy.mockPublicFollowCounts(profileHandle, {
            ...mockFollowCounts,
            isFollowedByMe: true,
        });
        cy.intercept('POST', '**/api/dm/rooms', {
            statusCode: 200,
            body: {
                success: true,
                data: {
                    roomId: 901,
                    membershipState: 'ACTIVE',
                    targetUser: {
                        id: 456,
                        name: 'OtherUser',
                        handle: '@otheruser',
                        favoriteTeam: 'LG',
                        profileImageUrl: null,
                    },
                },
            },
        }).as('bootstrapDmRoom');
        cy.intercept('GET', '**/api/dm/rooms/901/messages', {
            statusCode: 200,
            body: {
                success: true,
                data: [
                    {
                        id: 1,
                        roomId: 901,
                        senderId: 456,
                        content: '첫 DM',
                        clientMessageId: null,
                        createdAt: '2026-04-15T12:00:00.000Z',
                    },
                ],
            },
        }).as('getDmMessages');

        visitProfile();

        cy.wait('@getFollowCounts');
        installDmSocketFactory();
        cy.contains('button', '메시지 보내기')
            .should('be.visible')
            .and('not.be.disabled')
            .click();
        cy.wait('@bootstrapDmRoom');
        cy.wait('@getDmMessages');
        cy.url().should('include', directMessageRoute);
        cy.contains('OtherUser').should('be.visible');
        cy.contains('첫 DM').should('be.visible');
    });

    it('keeps the message CTA disabled for non-followers with a reason', () => {
        visitProfile();

        cy.wait('@getFollowCounts');
        cy.contains('button', '작성글 보기')
            .should('be.visible')
            .and('not.be.disabled')
            .and('contain.text', '작성글 보기');
        cy.contains('button', '메시지 보내기')
            .should('be.visible')
            .and('be.disabled');
        cy.contains('팔로우한 사용자에게만 메시지를 보낼 수 있습니다.').should('be.visible');
    });

    it('displays bio text', () => {
        visitProfile();

        cy.contains('OtherUser').should('be.visible');
        cy.contains('안녕하세요! 야구를 사랑합니다.').should('be.visible');
    });

    it('shows empty posts state when user has no posts', () => {
        visitProfile();

        cy.wait('@getUserPosts');
        cy.contains(/게시글이 없|작성한 게시글/i).should('be.visible');
    });

    it('opens follower list modal when clicking follower count', () => {
        visitProfile();
        cy.contains('42').should('be.visible');

        cy.intercept('GET', /\/api\/users\/(?:profile\/[^/?#]+|[^/?#]+)\/followers(?:\?.*)?$/, {
            statusCode: 200,
            body: { content: [], last: true, totalElements: 0, number: 0, size: 20 },
        }).as('getFollowers');

        cy.contains('팔로워').click();
        cy.wait('@getFollowers');
        cy.contains(/팔로워/i).should('be.visible');
    });

    it('loads user posts with a slug path when entering a profile route without @', () => {
        visitProfile(profileRouteWithoutAt);

        cy.wait('@getUserPosts')
            .its('request.url')
            .should('include', '/api/cheer/user/otheruser/posts')
            .and('not.include', '%40otheruser');
        cy.contains('@otheruser').should('be.visible');
    });
});
