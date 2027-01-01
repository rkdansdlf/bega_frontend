/// <reference types="cypress" />

export {};

const greetingText = '안녕하세요! 야구 가이드 BEGA입니다. 무엇을 도와드릴까요?';

const defaultMeta = {
    verified: true,
    cached: false,
    intent: 'freeform',
    data_sources: [],
    tool_calls: [],
    style: 'markdown',
};

const authToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiVGVzdFVzZXIiLCJpYXQiOjE1MTYyMzkwMjJ9.chatbot-test-token';

const authenticatedUser = {
    id: 123,
    email: 'test@example.com',
    name: 'TestUser',
    handle: 'testuser',
    favoriteTeam: 'HH',
    role: 'ROLE_USER',
    hasPassword: true,
    profileImageUrl: null,
};

type SessionRecord = {
    sessionId: number;
    title: string;
    messageCount: number;
    latestMessagePreview: string | null;
    createdAt: string;
    updatedAt: string;
    lastMessageAt: string;
};

type StoredChatMessageRecord = {
    messageId: number;
    sessionId: number;
    role: 'USER' | 'ASSISTANT';
    status: 'COMPLETED' | 'CANCELLED' | 'ERROR';
    content: string;
    cancelled: boolean;
    favorite: boolean;
    createdAt: string;
    updatedAt: string;
    verified?: boolean | null;
    cached?: boolean | null;
    intent?: string | null;
    strategy?: string | null;
    finishReason?: string | null;
    errorCode?: string | null;
    plannerMode?: string | null;
    plannerCacheHit?: boolean | null;
    toolExecutionMode?: string | null;
    fallbackReason?: string | null;
    metadata?: Record<string, unknown> | null;
    citations?: Array<{ title?: string; url?: string; content?: string }> | null;
    toolCalls?: Array<{ tool_name?: string; toolName?: string; parameters?: Record<string, unknown> }> | null;
};

type FavoriteRecord = {
    messageId: number;
    sessionId: number;
    sessionTitle: string;
    content: string;
    prompt?: string | null;
    favoritedAt: string;
    messageCreatedAt: string;
};

let sessions: SessionRecord[];
let favorites: FavoriteRecord[];
let messagesBySession: Record<number, StoredChatMessageRecord[]>;
let nextSessionId: number;
let nextMessageId: number;
let timestampCursor: number;
let nextCancelledAssistantSaveDelayMs: number;

const chatSessionsPattern = /\/ai\/chat\/sessions(?:\?.*)?$/;
const chatSessionDeletePattern = /\/ai\/chat\/sessions\/\d+(?:\?.*)?$/;
const chatSessionMessagesPattern = /\/ai\/chat\/sessions\/\d+\/messages(?:\?.*)?$/;
const chatSessionUserMessagePattern = /\/ai\/chat\/sessions\/\d+\/messages\/user(?:\?.*)?$/;
const chatSessionAssistantMessagePattern = /\/ai\/chat\/sessions\/\d+\/messages\/assistant(?:\?.*)?$/;
const chatFavoritesPattern = /\/ai\/chat\/favorites(?:\?.*)?$/;
const chatFavoriteMutationPattern = /\/ai\/chat\/favorites\/\d+(?:\?.*)?$/;

const findStoredMessage = (messageId: number): StoredChatMessageRecord | null => {
    for (const sessionMessages of Object.values(messagesBySession)) {
        const match = sessionMessages.find((message) => (
            message.messageId === messageId && message.role === 'ASSISTANT'
        ));
        if (match) {
            return match;
        }
    }

    return null;
};

const findPreviousUserPrompt = (sessionId: number, messageId: number): string | null => {
    const sessionMessages = messagesBySession[sessionId] || [];
    const messageIndex = sessionMessages.findIndex((message) => message.messageId === messageId);

    if (messageIndex <= 0) {
        return null;
    }

    for (let index = messageIndex - 1; index >= 0; index -= 1) {
        const candidate = sessionMessages[index];
        if (candidate.role === 'USER') {
            return candidate.content;
        }
    }

    return null;
};

const setStoredMessageFavorite = (messageId: number, favorite: boolean) => {
    messagesBySession = Object.fromEntries(
        Object.entries(messagesBySession).map(([sessionId, sessionMessages]) => [
            sessionId,
            sessionMessages.map((message) => (
                message.messageId === messageId
                    ? { ...message, favorite }
                    : message
            )),
        ]),
    );
};

// AI stream v2 contract (src/api/aiStreamContract.ts): every SSE event must
// carry a {version:2, type, data} envelope whose `type` matches the SSE
// `event:` line, and the client requires the X-AI-Event-Version: 2 response
// header (default when VITE_AI_EVENT_VERSION is unset) or it rejects the
// response before ever reading the body.
const AI_EVENT_VERSION_HEADERS = { 'X-AI-Event-Version': '2' };
const sseEnvelope = (type: string, data: Record<string, unknown>) => [
    `event: ${type}`, `data: ${JSON.stringify({ version: 2, type, data })}`, '',
].join('\n');

const buildSseBody = ({
    delta,
    queueEvents = [],
    meta = defaultMeta,
    error,
    done = true,
}: {
    delta?: string;
    queueEvents?: Array<Record<string, unknown>>;
    meta?: Record<string, unknown> | null;
    error?: Record<string, unknown> | null;
    done?: boolean;
}) => {
    const chunks: string[] = [];

    queueEvents.forEach((queueEvent) => {
        chunks.push(sseEnvelope('chat.queue', queueEvent));
    });

    if (delta) {
        chunks.push(sseEnvelope('chat.message.delta', { delta }));
    }

    if (error) {
        chunks.push(sseEnvelope('stream.error', error));
    }

    if (meta) {
        chunks.push(sseEnvelope('chat.meta', meta));
    }

    if (done) {
        chunks.push(sseEnvelope('stream.done', { reason: 'completed' }));
    }

    return chunks.join('');
};

const openChatbot = () => {
    cy.get('button[aria-label="챗봇 열기"]').should('exist').click();
    cy.contains('야구 가이드 BEGA').should('exist');
};

const openChatbotAndWaitForGreeting = () => {
    openChatbot();
    cy.get('[data-testid="chatbot-tab-conversation"]', { timeout: 10000 }).should('be.visible');
    cy.get('[data-testid="chatbot-message-input"]', { timeout: 10000 }).should('be.visible');
    cy.contains(greetingText, { timeout: 15000 }).should('be.visible');
};

const getChatTranscript = () => cy.get('[aria-label="대화 내용"]');

const nextTimestamp = () => {
    timestampCursor += 1;
    return new Date(Date.UTC(2026, 2, 22, 12, 0, timestampCursor)).toISOString();
};

const upsertSessionSummary = (sessionId: number) => {
    const existingMessages = messagesBySession[sessionId] || [];
    const latestMessage = existingMessages[existingMessages.length - 1];
    const fallbackTimestamp = nextTimestamp();
    const existingSummary = sessions.find((session) => session.sessionId === sessionId);
    const firstUserMessage = existingMessages.find((message) => message.role === 'USER')?.content;
    const resolvedTitle = existingSummary?.title === '새 대화' && (existingSummary?.messageCount ?? 0) === 0 && firstUserMessage
        ? firstUserMessage
        : existingSummary?.title || firstUserMessage || '새 대화';

    const summary: SessionRecord = {
        sessionId,
        title: resolvedTitle,
        messageCount: existingMessages.length,
        latestMessagePreview: latestMessage?.content || null,
        createdAt: existingSummary?.createdAt || fallbackTimestamp,
        updatedAt: latestMessage?.updatedAt || existingSummary?.updatedAt || fallbackTimestamp,
        lastMessageAt: latestMessage?.createdAt || existingSummary?.lastMessageAt || fallbackTimestamp,
    };

    sessions = [
        summary,
        ...sessions.filter((session) => session.sessionId !== sessionId),
    ];
};

const registerChatPersistenceMocks = () => {
    cy.intercept('GET', chatSessionsPattern, (req) => {
        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: sessions,
            },
        });
    }).as('getChatSessions');

    cy.intercept('POST', chatSessionsPattern, (req) => {
        const createdAt = nextTimestamp();
        const session: SessionRecord = {
            sessionId: nextSessionId,
            title: '새 대화',
            messageCount: 0,
            latestMessagePreview: null,
            createdAt,
            updatedAt: createdAt,
            lastMessageAt: createdAt,
        };

        messagesBySession[nextSessionId] = [];
        sessions = [session, ...sessions];
        nextSessionId += 1;

        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: session,
            },
        });
    }).as('createChatSession');

    cy.intercept('DELETE', chatSessionDeletePattern, (req) => {
        const sessionId = Number(req.url.split('/').pop());

        sessions = sessions.filter((session) => session.sessionId !== sessionId);
        favorites = favorites.filter((favorite) => favorite.sessionId !== sessionId);
        delete messagesBySession[sessionId];

        req.reply({
            statusCode: 200,
            body: {
                success: true,
            },
        });
    }).as('deleteChatSession');

    cy.intercept('GET', chatSessionMessagesPattern, (req) => {
        const sessionId = Number(req.url.split('/').slice(-2)[0]);
        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: messagesBySession[sessionId] || [],
            },
        });
    }).as('getChatMessages');

    cy.intercept('POST', chatSessionUserMessagePattern, (req) => {
        const sessionId = Number(req.url.split('/').slice(-3)[0]);
        const timestamp = nextTimestamp();
        const content = String(req.body?.content || '');
        const storedMessage: StoredChatMessageRecord = {
            messageId: nextMessageId,
            sessionId,
            role: 'USER',
            status: 'COMPLETED',
            content,
            cancelled: false,
            favorite: false,
            createdAt: timestamp,
            updatedAt: timestamp,
        };

        messagesBySession[sessionId] = [...(messagesBySession[sessionId] || []), storedMessage];
        upsertSessionSummary(sessionId);
        nextMessageId += 1;

        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: storedMessage,
            },
        });
    }).as('saveUserChatMessage');

    cy.intercept('POST', chatSessionAssistantMessagePattern, (req) => {
        const sessionId = Number(req.url.split('/').slice(-3)[0]);
        const timestamp = nextTimestamp();
        const content = String(req.body?.content || '');
        const storedMessage: StoredChatMessageRecord = {
            messageId: nextMessageId,
            sessionId,
            role: 'ASSISTANT',
            status: (req.body?.status as StoredChatMessageRecord['status']) || 'COMPLETED',
            content,
            cancelled: Boolean(req.body?.cancelled),
            favorite: false,
            createdAt: timestamp,
            updatedAt: timestamp,
            verified: req.body?.verified ?? null,
            cached: req.body?.cached ?? null,
            intent: req.body?.intent ?? null,
            strategy: req.body?.strategy ?? null,
            finishReason: req.body?.finishReason ?? null,
            errorCode: req.body?.errorCode ?? null,
            plannerMode: req.body?.plannerMode ?? null,
            plannerCacheHit: req.body?.plannerCacheHit ?? null,
            toolExecutionMode: req.body?.toolExecutionMode ?? null,
            fallbackReason: req.body?.fallbackReason ?? null,
            metadata: req.body?.metadata ?? null,
            citations: req.body?.citations ?? [],
            toolCalls: req.body?.toolCalls ?? [],
        };

        messagesBySession[sessionId] = [...(messagesBySession[sessionId] || []), storedMessage];
        upsertSessionSummary(sessionId);
        nextMessageId += 1;

        const delay = storedMessage.status === 'CANCELLED'
            ? nextCancelledAssistantSaveDelayMs
            : 0;
        if (delay > 0) {
            nextCancelledAssistantSaveDelayMs = 0;
        }
        req.reply({
            ...(delay > 0 ? { delay } : {}),
            statusCode: 200,
            body: {
                success: true,
                data: storedMessage,
            },
        });
    }).as('saveAssistantChatMessage');

    cy.intercept('GET', chatFavoritesPattern, (req) => {
        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: favorites,
            },
        });
    }).as('getChatFavorites');

    cy.intercept('POST', chatFavoriteMutationPattern, (req) => {
        const messageId = Number(req.url.split('/').pop());
        const storedMessage = findStoredMessage(messageId);

        if (!storedMessage) {
            req.reply({
                statusCode: 404,
                body: {
                    success: false,
                },
            });
            return;
        }

        const session = sessions.find((item) => item.sessionId === storedMessage.sessionId);
        const favorite: FavoriteRecord = {
            messageId,
            sessionId: storedMessage.sessionId,
            sessionTitle: session?.title || '새 대화',
            content: storedMessage.content,
            prompt: findPreviousUserPrompt(storedMessage.sessionId, messageId),
            favoritedAt: nextTimestamp(),
            messageCreatedAt: storedMessage.createdAt,
        };

        setStoredMessageFavorite(messageId, true);
        favorites = [favorite, ...favorites.filter((item) => item.messageId !== messageId)];

        req.reply({
            statusCode: 200,
            body: {
                success: true,
                data: favorite,
            },
        });
    }).as('addChatFavorite');

    cy.intercept('DELETE', chatFavoriteMutationPattern, (req) => {
        const messageId = Number(req.url.split('/').pop());

        setStoredMessageFavorite(messageId, false);
        favorites = favorites.filter((favorite) => favorite.messageId !== messageId);

        req.reply({
            statusCode: 200,
            body: {
                success: true,
            },
        });
    }).as('deleteChatFavorite');
};

const seedAuthenticatedWindow = (win: Window, allowSessionExpiry = false) => {
    const originalAddEventListener = win.addEventListener.bind(win);
    win.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'global-api-error' || (!allowSessionExpiry && type === 'auth-session-expired')) {
            return;
        }
        return originalAddEventListener(type, listener, options);
    }) as typeof win.addEventListener;

    win.sessionStorage.clear();
    win.localStorage.removeItem('auth-storage');
    win.localStorage.setItem('auth-storage', JSON.stringify({
        state: {
            user: authenticatedUser,
            isLoggedIn: true,
            isAdmin: false,
        },
        version: 0,
    }));
    win.localStorage.setItem('accessToken', authToken);
    win.localStorage.setItem('auth-bootstrap-hint', '1');
    win.localStorage.setItem('bega_has_visited', 'true');
    win.localStorage.setItem('bega_dont_show_guide', 'true');
};

const visitLoggedInShell = (allowSessionExpiry = false) => {
    cy.mockAPI();
    registerChatPersistenceMocks();

    cy.intercept('GET', '**/auth/mypage*', {
        statusCode: 200,
        body: {
            success: true,
            data: authenticatedUser,
        },
    }).as('getMeAuthenticated');

    cy.intercept('GET', '**/api/chat/my/unread-counts', {
        statusCode: 200,
        body: { success: true, data: 0 },
    }).as('getUnreadChatCounts');

    cy.intercept('GET', '**/api/notifications/my/unread-count', {
        statusCode: 200,
        body: 0,
    }).as('getUnreadNotificationCount');

    cy.intercept('GET', '**/api/notifications/my*', {
        statusCode: 200,
        body: [],
    }).as('getNotifications');

    cy.intercept('POST', '**/ai/chat/stream*', (req) => {
        const question = String(req.body?.question || '');
        const isCachedScenario = question.toLowerCase().includes('cached');

        req.reply({
            statusCode: 200,
            headers: {
                'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
            },
            body: isCachedScenario
                ? buildSseBody({
                    delta: '이 응답은 캐시에서 제공됩니다.',
                    meta: {
                        ...defaultMeta,
                        cached: true,
                        intent: 'stats_lookup',
                    },
                })
                : buildSseBody({
                    delta: 'Hello! I am the KBO AI Assistant.',
                }),
        });
    }).as('sendMessage');

    cy.visit('/mypage', {
        onBeforeLoad(win) {
            seedAuthenticatedWindow(win, allowSessionExpiry);
        },
    });
    cy.window().then((win) => {
        seedAuthenticatedWindow(win, allowSessionExpiry);
    });
    cy.setCookie('Authorization', authToken);
    cy.wait('@getMeAuthenticated');
    cy.get('button[aria-label="챗봇 열기"]', { timeout: 20000 }).should('be.visible');
    cy.get('[role="alertdialog"], [role="dialog"]').should('not.exist');
};

const typeAndSend = (message: string, expectsNewSession = false) => {
    cy.getBySel('chatbot-message-input').should('be.enabled').clear().type(message);
    cy.getBySel('chatbot-message-input').closest('form').submit();
    if (expectsNewSession) {
        cy.wait('@createChatSession', { timeout: 10000 });
    }
    cy.wait('@saveUserChatMessage', { timeout: 10000 });
    cy.contains(message, { timeout: 10000 }).should('exist');
};

const selectVisibleText = (selector: string, value: string) => {
    cy.get(selector).filter(':visible').contains(value).click({ force: true });
};

const visibleSessionDialog = () => cy.get('[role="alertdialog"], [role="dialog"]').filter(':visible').last();

const openConversationTab = () => {
    cy.getBySel('chatbot-tab-conversation').click();
};

const openHistoryTab = () => {
    cy.getBySel('chatbot-tab-history').click();
};

const openFavoritesTab = () => {
    cy.getBySel('chatbot-tab-favorites').click();
};

describe('AI Chatbot', () => {
    beforeEach(() => {
        sessions = [];
        favorites = [];
        messagesBySession = {};
        nextSessionId = 1000;
        nextMessageId = 5000;
        timestampCursor = 0;
        nextCancelledAssistantSaveDelayMs = 0;
    });

    describe('Guest gating', () => {
        beforeEach(() => {
            visitLoggedInShell(true);
        });

        it('shows login recovery UI and routes to login after session expiry', () => {
            openChatbot();

            cy.window().then((win) => {
                win.dispatchEvent(new Event('auth-session-expired'));
            });

            visibleSessionDialog().should('exist');
            cy.contains('로그인 필요', { timeout: 10000 }).should('exist');
            cy.contains('로그인이 필요한 서비스입니다.', { timeout: 10000 }).should('exist');
            cy.contains('button', '로그인하러 가기', { timeout: 10000 }).click({ force: true });

            cy.location('pathname', { timeout: 10000 }).should('eq', '/login');
            cy.location('search').should('include', 'redirect=%2Fmypage');
        });
    });

    describe('Authenticated flows', () => {
        beforeEach(() => {
            visitLoggedInShell();
        });

        // 실패한 테스트는 화면 텍스트를 파일로 남긴다. 스크린샷 폴더 안이라 CI 아티팩트에 함께 올라간다.
        afterEach(function () {
            if (this.currentTest?.state !== 'failed') return;
            const fileName = this.currentTest.title.replace(/[^a-zA-Z0-9가-힣]+/g, '-');
            cy.get('body').then(($body) => {
                cy.writeFile(`cypress/screenshots/diagnostics/${fileName}.txt`, $body.text());
            });
        });

        it('opens the panel and sends a message', () => {
            const message = 'Who is the best player?';

            openChatbotAndWaitForGreeting();
            typeAndSend(message, true);

            cy.wait('@sendMessage', { timeout: 15000 });
            cy.contains('Hello! I am the KBO AI Assistant.', { timeout: 10000 }).should('be.visible');
        });

        it('keeps untrusted assistant markup inert in the rendered transcript', () => {
            const prompt = 'check markdown rendering';
            const untrustedMarkdown = [
                `<svg onload="document.documentElement.dataset.markdownXss='1'"><circle></circle></svg>`,
                '[unsafe link](javascript:alert(1))',
            ].join('\n');

            cy.intercept('POST', '**/ai/chat/stream*', {
                statusCode: 200,
                headers: {
                    'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                },
                body: buildSseBody({ delta: untrustedMarkdown }),
            }).as('untrustedMarkdownReply');

            openChatbotAndWaitForGreeting();
            typeAndSend(prompt);

            cy.wait('@untrustedMarkdownReply', { timeout: 15000 });
            cy.wait('@saveAssistantChatMessage');

            const renderedReply = cy.get('[aria-label="대화 내용"] .prose').last();
            renderedReply.should('contain.text', '<svg');
            renderedReply.should('contain.text', 'javascript:alert(1)');
            renderedReply.find('svg, a[href^="javascript:"]').should('not.exist');
            cy.document().its('documentElement.dataset.markdownXss').should('be.undefined');
        });

        it('preserves literal marker text and inline code nested in a safe link', () => {
            const prompt = 'check literal markdown token rendering';
            const reply = '___MD_TOKEN_0___ `code` [label `nested`](https://example.com)';

            cy.intercept('POST', '**/ai/chat/stream*', {
                statusCode: 200,
                headers: {
                    'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                },
                body: buildSseBody({ delta: reply }),
            }).as('literalMarkdownTokenReply');

            openChatbotAndWaitForGreeting();
            typeAndSend(prompt);

            cy.wait('@literalMarkdownTokenReply', { timeout: 15000 });
            cy.wait('@saveAssistantChatMessage');

            cy.get('[aria-label="대화 내용"] .prose').last().then(($renderedReply) => {
                const $codes = $renderedReply.find('code');
                const $link = $renderedReply.find('a[href^="https://example.com"]');

                expect($renderedReply.text()).to.contain('___MD_TOKEN_0___ code');
                expect($codes).to.have.length(2);
                expect($codes.eq(0).text()).to.equal('code');
                expect($link.text()).to.contain('label nested');
                expect($link.find('code')).to.have.length(1);
                expect($link.find('code').text()).to.equal('nested');
            });
        });

        it('saves and answers a message once when it is submitted twice before the save completes', () => {
            const message = 'double submit should save once';

            openChatbotAndWaitForGreeting();
            cy.getBySel('chatbot-message-input').should('be.enabled').clear().type(message);
            cy.getBySel('chatbot-message-input').closest('form').submit();
            cy.getBySel('chatbot-message-input').closest('form').submit();

            cy.wait('@saveUserChatMessage', { timeout: 10000 });
            cy.wait('@sendMessage', { timeout: 15000 });
            cy.contains(message, { timeout: 10000 }).should('exist');
            cy.get('@saveUserChatMessage.all').should('have.length', 1);
            cy.get('@sendMessage.all').should('have.length', 1);
        });

        it('does not save the message again when it is resubmitted until the input clears', () => {
            const message = 'resubmit until cleared should save once';

            openChatbotAndWaitForGreeting();
            cy.getBySel('chatbot-message-input').should('be.enabled').clear().type(message);
            // 저장이 끝난 뒤 입력창이 비워지기까지의 틈을 놓치지 않도록, 입력창이 빌 때까지 매 태스크마다 전송한다.
            cy.getBySel('chatbot-message-input').closest('form').then(($form) => {
                const form = $form[0] as HTMLFormElement;
                const input = form.querySelector<HTMLInputElement>('[name="message"]')!;
                const channel = new MessageChannel();
                const deadline = Date.now() + 10000;

                return new Cypress.Promise<void>((resolve, reject) => {
                    const submitUntilCleared = () => {
                        if (!input.value) {
                            resolve();
                            return;
                        }
                        if (Date.now() > deadline) {
                            reject(new Error('입력창이 비워지지 않았습니다.'));
                            return;
                        }
                        form.requestSubmit();
                        channel.port2.postMessage(null);
                    };
                    channel.port1.onmessage = submitUntilCleared;
                    submitUntilCleared();
                });
            });

            cy.wait('@sendMessage', { timeout: 15000 });
            cy.wait('@saveAssistantChatMessage');
            cy.get('@saveUserChatMessage.all').should('have.length', 1);
            cy.get('@sendMessage.all').should('have.length', 1);
        });

        it('shows fast response badges for cached replies', () => {
            const message = 'please send cached response';

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.wait('@sendMessage', { timeout: 15000 });
            cy.contains('이 응답은 캐시에서 제공됩니다.', { timeout: 10000 }).should('be.visible');
            cy.contains('빠른 응답').should('be.visible');
        });

        it('persists messages after closing and reopening the panel', () => {
            const message = '이 대화는 다시 열어도 남아 있어야 합니다.';
            const reply = '대화 내역은 세션 스토리지에 유지됩니다.';

            cy.intercept('POST', '**/ai/chat/stream*', {
                statusCode: 200,
                headers: {
                    'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                },
                body: buildSseBody({ delta: reply }),
            }).as('persistedMessage');

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.wait('@persistedMessage');
            cy.contains(reply, { timeout: 10000 }).should('be.visible');

            cy.get('button[aria-label="챗봇 닫기"]').click();
            cy.contains('야구 가이드 BEGA').should('not.exist');

            openChatbot();
            cy.contains(message).should('be.visible');
            cy.contains(reply).should('be.visible');
        });

        it('reopens the saved session from history after a page reload', () => {
            const firstQuestion = '첫 번째 세션 질문입니다.';
            const secondQuestion = '두 번째 세션 질문입니다.';
            const firstReply = '첫 번째 세션 답변입니다.';
            const secondReply = '두 번째 세션 답변입니다.';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                const question = String(req.body?.question || '');

                if (question === firstQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: firstReply }),
                    });
                    return;
                }

                if (question === secondQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: secondReply }),
                    });
                    return;
                }

                req.continue();
            }).as('sessionReloadStream');

            openChatbotAndWaitForGreeting();
            typeAndSend(firstQuestion);
            cy.wait('@sessionReloadStream');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(firstReply, { timeout: 10000 }).should('be.visible');

            openHistoryTab();
            cy.getBySel('chatbot-history-new-session').click();
            cy.getBySel('chatbot-session-title').should('contain', '새 대화');

            typeAndSend(secondQuestion);
            cy.wait('@sessionReloadStream');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(secondReply, { timeout: 10000 }).should('be.visible');
            cy.getBySel('chatbot-session-title').should('contain', secondQuestion);
            cy.get('[aria-label="대화 내용"]').invoke('text').should('include', secondReply);
            const activeSessionId = nextSessionId - 1;
            const activeSessionTitle = secondQuestion;

            cy.visit('/mypage', {
                onBeforeLoad(win) {
                    seedAuthenticatedWindow(win);
                    win.sessionStorage.setItem('chatbot_current_session_id', String(activeSessionId));
                    win.sessionStorage.setItem('chatbot_current_session_title', activeSessionTitle);
                },
            });
            cy.window().then((win) => {
                seedAuthenticatedWindow(win);
                win.sessionStorage.setItem('chatbot_current_session_id', String(activeSessionId));
                win.sessionStorage.setItem('chatbot_current_session_title', activeSessionTitle);
            });
            cy.setCookie('Authorization', authToken);
            cy.wait('@getMeAuthenticated');

            openChatbotAndWaitForGreeting();
            openHistoryTab();
            cy.wait('@getChatSessions');
            cy.contains('[data-testid="chatbot-history-session"]', secondQuestion).within(() => {
                cy.getBySel('chatbot-history-session-open').click();
            });
            cy.wait('@getChatMessages');
            cy.get('[aria-label="대화 내용"]')
                .should('be.visible')
                .invoke('text')
                .should('include', secondQuestion)
                .and('include', secondReply)
                .and('not.include', firstQuestion);
        });

        it('switches between saved sessions from history and deletes the active session', () => {
            const firstQuestion = '한화 선발투수 알려줘';
            const secondQuestion = 'LG 최근 경기 흐름 알려줘';
            const firstReply = '첫 번째 세션 응답입니다.';
            const secondReply = '두 번째 세션 응답입니다.';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                const question = String(req.body?.question || '');

                if (question === firstQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: firstReply }),
                    });
                    return;
                }

                if (question === secondQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: secondReply }),
                    });
                    return;
                }

                req.continue();
            }).as('historySessionStream');

            openChatbotAndWaitForGreeting();
            typeAndSend(firstQuestion);
            cy.wait('@historySessionStream');
            cy.contains(firstReply, { timeout: 10000 }).should('be.visible');

            openHistoryTab();
            cy.getBySel('chatbot-history-new-session').click();
            typeAndSend(secondQuestion);
            cy.wait('@historySessionStream');
            cy.contains(secondReply, { timeout: 10000 }).should('be.visible');

            openHistoryTab();
            cy.getBySel('chatbot-history-session').should('have.length', 2);
            cy.get('[data-testid="chatbot-history-session-open"][data-session-id="1000"]').click();
            cy.wait('@getChatMessages');

            cy.getBySel('chatbot-session-title').should('contain', firstQuestion);
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', firstReply)
                .and('not.include', secondReply);

            openHistoryTab();
            cy.get('[data-testid="chatbot-history-session-delete"][data-session-id="1000"]').click();
            cy.wait('@deleteChatSession');
            cy.wait('@getChatMessages');

            cy.getBySel('chatbot-history-session').should('have.length', 1);
            cy.getBySel('chatbot-session-title').should('contain', secondQuestion);

            openConversationTab();
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', secondReply)
                .and('not.include', firstReply);
        });

        it('does not show a cancelled response from the previous session after switching sessions', () => {
            const firstQuestion = '첫 번째 대화 질문';
            const secondQuestion = '두 번째 대화 질문';
            const standardReply = 'Hello! I am the KBO AI Assistant.';
            const slowQuestion = '세션 전환 중 취소할 질문';
            const staleReply = '세션 전환 뒤 늦게 저장된 취소 응답';
            let slowStreamRequestObserved = false;

            openChatbotAndWaitForGreeting();
            typeAndSend(firstQuestion, true);
            cy.wait('@sendMessage');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(standardReply).should('be.visible');

            openHistoryTab();
            cy.getBySel('chatbot-history-new-session').click();
            cy.wait('@createChatSession');
            typeAndSend(secondQuestion);
            cy.wait('@sendMessage');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(standardReply).should('be.visible');

            cy.intercept({
                method: 'POST',
                url: '**/ai/chat/stream*',
                times: 1,
            }, (req) => {
                if (String(req.body?.question || '') !== slowQuestion) {
                    req.continue();
                    return;
                }

                slowStreamRequestObserved = true;
                req.reply({
                    delay: 15000,
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({ delta: staleReply }),
                });
            }).as('sessionSwitchStream');

            cy.then(() => {
                nextCancelledAssistantSaveDelayMs = 5000;
            });
            typeAndSend(slowQuestion);
            cy.get('[data-testid="chatbot-cancel-button"]', { timeout: 10000 }).should('exist');
            cy.wrap(null).should(() => {
                expect(slowStreamRequestObserved).to.equal(true);
            });
            openHistoryTab();
            cy.intercept('GET', '**/ai/chat/sessions/1000/messages*').as('getFirstSessionMessages');
            cy.get('[data-testid="chatbot-history-session-open"][data-session-id="1000"]').click();
            cy.wait('@getFirstSessionMessages');

            cy.getBySel('chatbot-session-title').should('contain', firstQuestion);
            getChatTranscript().should('contain.text', firstQuestion);
            getChatTranscript().should('not.contain.text', staleReply);

            cy.wait('@saveAssistantChatMessage').then(({ request }) => {
                expect(request.body.status).to.equal('CANCELLED');
                expect(request.url).to.include('/1001/messages/assistant');
            });

            getChatTranscript().should('contain.text', standardReply);
            getChatTranscript().should('not.contain.text', '응답을 취소했습니다.');
            getChatTranscript().should('not.contain.text', '응답 취소됨');
        });

        it('favorites an answer, reuses the saved prompt, reopens the original session, and removes the favorite', () => {
            const firstQuestion = '오늘 KIA 불펜 어때?';
            const secondQuestion = '삼성 다음 경기 일정 알려줘';
            const firstReply = '첫 번째 즐겨찾기 응답입니다.';
            const secondReply = '두 번째 세션 응답입니다.';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                const question = String(req.body?.question || '');

                if (question === firstQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: firstReply }),
                    });
                    return;
                }

                if (question === secondQuestion) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: secondReply }),
                    });
                    return;
                }

                req.continue();
            }).as('favoritesFlowStream');

            openChatbotAndWaitForGreeting();
            typeAndSend(firstQuestion);
            cy.wait('@favoritesFlowStream');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(firstReply, { timeout: 10000 }).should('be.visible');

            cy.get('[data-testid="chatbot-message-favorite-toggle"][data-message-server-id]:not([data-message-server-id=""])')
                .should('have.length.at.least', 1)
                .first()
                .click({ force: true });
            cy.wait('@addChatFavorite');

            openFavoritesTab();
            cy.getBySel('chatbot-favorite-card').should('have.length', 1);
            cy.contains(firstReply).should('be.visible');
            cy.contains(`원 질문: ${firstQuestion}`).should('be.visible');

            cy.getBySel('chatbot-favorite-reask').first().click();
            cy.getBySel('chatbot-message-input').should('have.value', firstQuestion);

            openHistoryTab();
            cy.getBySel('chatbot-history-new-session').click();
            typeAndSend(secondQuestion);
            cy.wait('@favoritesFlowStream');
            cy.wait('@saveAssistantChatMessage');
            cy.contains(secondReply, { timeout: 10000 }).should('be.visible');

            openFavoritesTab();
            cy.getBySel('chatbot-favorite-open-session').first().click();
            cy.wait('@getChatMessages');

            cy.getBySel('chatbot-session-title').should('contain', firstQuestion);
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', firstReply)
                .and('not.include', secondReply);

            cy.get('[data-testid="chatbot-message-favorite-toggle"][data-message-server-id]:not([data-message-server-id=""])')
                .should('have.length.at.least', 1)
                .first()
                .click({ force: true });
            cy.wait('@deleteChatFavorite');

            openFavoritesTab();
            cy.contains('즐겨찾기한 답변이 없습니다.').should('be.visible');
        });

        it('allows cancelling an in-flight chatbot request', () => {
            const message = 'please cancel this request';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                req.reply({
                    delay: 3000,
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({ delta: '이 응답은 도착하면 안 됩니다.' }),
                });
            }).as('cancelledMessage');

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.get('[data-testid="chatbot-cancel-button"]', { timeout: 10000 }).should('be.visible').click();
            cy.contains('응답을 취소했습니다.', { timeout: 10000 }).should('be.visible');
            cy.contains('응답 취소됨').should('be.visible');
            cy.contains('이 응답은 도착하면 안 됩니다.').should('not.exist');
        });

        it('cancels the in-flight response when closing the panel', () => {
            const message = 'please close this request';
            const staleResponse = '이 응답은 닫은 뒤 도착하면 안 됩니다.';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                req.reply({
                    delay: 3000,
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({ delta: staleResponse }),
                });
            }).as('closeCancelledMessage');

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.get('[data-testid="chatbot-cancel-button"]', { timeout: 10000 }).should('be.visible');
            cy.get('button[aria-label="챗봇 닫기"]').click();
            cy.contains('야구 가이드 BEGA').should('not.exist');

            cy.wait(3500);

            openChatbot();
            cy.contains('응답을 취소했습니다.', { timeout: 10000 }).should('be.visible');
            cy.contains('응답 취소됨').should('be.visible');
            cy.contains(staleResponse).should('not.exist');
            cy.contains('응답 중 오류가 발생했습니다.').should('not.exist');
        });

        it('cancels the previous response when a new message supersedes it', () => {
            const firstMessage = 'please replace first request';
            const secondMessage = 'second request should win';
            const staleFirstResponse = '첫 번째 응답은 취소되어야 합니다.';
            const secondResponse = '두 번째 응답이 최종으로 보여야 합니다.';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                const question = String(req.body?.question || '');

                if (question === firstMessage) {
                    req.reply({
                        delay: 3000,
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: staleFirstResponse }),
                    });
                    return;
                }

                if (question === secondMessage) {
                    req.reply({
                        statusCode: 200,
                        headers: {
                            'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                        },
                        body: buildSseBody({ delta: secondResponse }),
                    });
                    return;
                }

                req.continue();
            }).as('supersededMessages');

            openChatbotAndWaitForGreeting();
            typeAndSend(firstMessage);

            cy.get('[data-testid="chatbot-cancel-button"]', { timeout: 10000 }).should('be.visible');
            cy.getBySel('chatbot-message-input').should('be.enabled').type(secondMessage);
            cy.getBySel('chatbot-send-button').should('be.enabled').click();

            getChatTranscript().should('contain.text', firstMessage);
            getChatTranscript().should('contain.text', secondMessage);
            getChatTranscript().should('contain.text', secondResponse);
            getChatTranscript().invoke('text').should('include', '응답 취소됨');

            cy.wait(3500);

            cy.contains(staleFirstResponse).should('not.exist');
            cy.contains('응답 중 오류가 발생했습니다.').should('not.exist');
        });

        it('locks retries after 429 responses and shows a countdown before retrying', () => {
            const message = 'rate limit this request';
            let attempts = 0;

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                attempts += 1;

                if (attempts === 1) {
                    req.reply({
                        statusCode: 429,
                        headers: {
                            'Retry-After': '1',
                        },
                        body: {},
                    });
                    return;
                }

                req.reply({
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({ delta: '재시도 후 정상 응답이 도착했습니다.' }),
                });
            }).as('rateLimitedMessage');

            openChatbotAndWaitForGreeting();

            cy.clock(Date.now(), ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval']);
            cy.window().then((win) => {
                cy.stub(win.Math, 'random').returns(0);
            });

            typeAndSend(message);
            cy.wait('@rateLimitedMessage');

            cy.get('[data-testid="chatbot-panel"]').contains('요청이 많아 지금은 답변할 수 없습니다.').should('exist');
            cy.get('[data-testid="chatbot-panel"]').contains('11초 후 다시 시도').should('exist');
            cy.get('[data-testid="chatbot-panel"]').contains('button', '메시지 복구').should('exist').and('not.be.disabled');

            cy.tick(1000);
            cy.get('[data-testid="chatbot-panel"]').contains('10초 후 다시 시도').should('exist');

            cy.tick(11000);
            cy.get('[data-testid="chatbot-panel"]')
                .contains('button', /^지금 /)
                .should('not.be.disabled')
                .click({ force: true });

            cy.wait('@rateLimitedMessage');
            cy.contains('재시도 후 정상 응답이 도착했습니다.', { timeout: 10000 }).should('be.visible');
            cy.get('@rateLimitedMessage.all').should('have.length', 2);
        });

        it('shows queue position while the stream waits and then continues automatically', () => {
            const message = 'queue this chatbot request';
            const encoder = new TextEncoder();
            let stream: ReadableStreamDefaultController<Uint8Array>;

            openChatbotAndWaitForGreeting();

            // cy.intercept 는 throttleKbps 를 써도 본문을 한꺼번에 전달해 대기 안내가 몇 ms 만에 사라진다.
            // 대기 이벤트와 답변을 테스트가 직접 나눠 보내 안내가 떠 있는 동안 확인한다.
            cy.window().then((win) => {
                const originalFetch = win.fetch.bind(win);
                cy.stub(win, 'fetch').callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                    const url = typeof input === 'string' ? input : 'url' in input ? input.url : input.href;
                    if (!url.includes('/ai/chat/stream')) {
                        return originalFetch(input, init);
                    }

                    expect(JSON.parse(String(init?.body)).question).to.equal(message);
                    const body = new win.ReadableStream<Uint8Array>({
                        start(controller) {
                            stream = controller;
                            controller.enqueue(encoder.encode(`${sseEnvelope('chat.queue', {
                                state: 'queued',
                                queue_position: 2,
                                estimated_wait_time: 7,
                                rpm_limit: 18,
                            })}\n`));
                        },
                    });
                    return Promise.resolve(new win.Response(body, {
                        status: 200,
                        headers: { 'content-type': 'text/event-stream', 'X-AI-Event-Version': '2' },
                    }));
                });
            });

            typeAndSend(message);

            cy.get('[data-testid="chatbot-queue-status"]', { timeout: 10000 })
                .should('be.visible')
                .and('contain.text', '요청이 많아 잠시 대기 중입니다.')
                .and('contain.text', '현재 많은 요청이 들어와 순서대로 처리하고 있습니다.')
                .and('contain.text', '현재 대기 순서: 2번째')
                .and('contain.text', '예상 대기 시간: 약 7초')
                .then(() => {
                    stream.enqueue(encoder.encode(buildSseBody({ delta: '대기 후 정상 응답이 도착했습니다.' })));
                    stream.close();
                });

            cy.contains('대기 후 정상 응답이 도착했습니다.', { timeout: 20000 }).should('be.visible');
            cy.get('[data-testid="chatbot-queue-status"]').should('not.exist');
        });

        it('shows a safe fallback message after repeated 503 responses', () => {
            const message = 'service unavailable please';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                req.reply({
                    statusCode: 503,
                    body: {},
                });
            }).as('serviceUnavailableRequest');

            openChatbotAndWaitForGreeting();

            typeAndSend(message);
            // 재시도 간격(1초, 2초)은 실제 시간으로 기다린다. cy.clock/cy.tick 을 쓰면 앱이 503 응답을 받고
            // 재시도 타이머를 등록하기 전에 tick 이 먼저 실행돼 두 번째 요청이 영원히 오지 않을 수 있다.
            cy.wait('@serviceUnavailableRequest', { timeout: 10000 });
            cy.wait('@serviceUnavailableRequest', { timeout: 10000 });
            cy.wait('@serviceUnavailableRequest', { timeout: 10000 });
            cy.wait('@saveAssistantChatMessage').its('request.body').should((body) => {
                expect(body.status).to.eq('ERROR');
                expect(body.content).to.eq('AI 서비스가 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.');
                expect(body.errorCode).to.eq('AI_STREAM_REQUEST_FAILED');
            });
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', '응답 중 오류가 발생했습니다. 다시 시도해주세요.');
            cy.contains('AI_STREAM_REQUEST_FAILED').should('not.exist');
        });

        it('handles SSE error events without exposing internal stream details', () => {
            const message = 'trigger sse event error';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                req.reply({
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({
                        error: {
                            code: 'temporary_generation_issue',
                            message: 'temporary_generation_issue',
                            detail: '일시적인 생성 오류가 발생했습니다.',
                            retryable: true,
                        },
                        meta: null,
                        done: false,
                    }),
                });
            }).as('streamEventError');

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.wait('@streamEventError');
            cy.wait('@saveAssistantChatMessage').its('request.body').should((body) => {
                expect(body.status).to.eq('ERROR');
                expect(body.content).to.eq('일시적인 생성 오류가 발생했습니다.');
                expect(body.errorCode).to.eq('temporary_generation_issue');
            });
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', '응답 중 오류가 발생했습니다. 다시 시도해주세요.');
            cy.contains('temporary_generation_issue').should('not.exist');
        });

        it('marks incomplete streams as errors and keeps the UI stable', () => {
            const message = 'trigger incomplete stream';

            cy.intercept('POST', '**/ai/chat/stream*', (req) => {
                if (String(req.body?.question || '') !== message) {
                    req.continue();
                    return;
                }

                req.reply({
                    statusCode: 200,
                    headers: {
                        'content-type': 'text/event-stream', 'X-AI-Event-Version': '2',
                    },
                    body: buildSseBody({
                        delta: '중간 응답까지만 전송합니다.',
                        done: false,
                    }),
                });
            }).as('incompleteStream');

            openChatbotAndWaitForGreeting();
            typeAndSend(message);

            cy.wait('@incompleteStream');
            cy.wait('@saveAssistantChatMessage').its('request.body').should((body) => {
                expect(body.status).to.eq('ERROR');
                expect(body.content).to.eq('응답이 중단되었습니다. 다시 시도해주세요.');
                expect(body.errorCode).to.eq('INCOMPLETE_STREAM');
            });
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', '응답 중 오류가 발생했습니다. 다시 시도해주세요.');
        });

        it('surfaces timeout errors for streams that never establish a response', () => {
            const message = 'trigger timeout stream';
            let timeoutStreamFetchCount = 0;

            openChatbotAndWaitForGreeting();
            cy.clock(Date.now(), ['Date', 'setTimeout', 'clearTimeout']);

            cy.window().then((win) => {
                const originalFetch = win.fetch.bind(win);

                cy.stub(win, 'fetch').callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                    const url = typeof input === 'string'
                        ? input
                        : input instanceof URL
                            ? input.toString()
                            : input.url;

                    if (url.includes('/ai/chat/stream')) {
                        timeoutStreamFetchCount += 1;
                        const error = new win.Error('timed out');
                        error.name = 'TimeoutError';
                        return Promise.reject(error);
                    }

                    return originalFetch(input, init);
                }).as('timeoutFetch');
            });

            typeAndSend(message);
            cy.wrap(null).should(() => {
                expect(timeoutStreamFetchCount).to.eq(1);
            });
            cy.tick(1000);
            cy.wrap(null).should(() => {
                expect(timeoutStreamFetchCount).to.eq(2);
            });
            cy.tick(2000);
            cy.wrap(null).should(() => {
                expect(timeoutStreamFetchCount).to.eq(3);
            });
            cy.tick(100);

            cy.wait('@saveAssistantChatMessage').its('request.body').should((body) => {
                expect(body.status).to.eq('ERROR');
                expect(body.content).to.eq('응답 시간이 초과되었습니다.');
                expect(body.errorCode).to.eq('STREAM_TIMEOUT');
            });
            cy.get('[aria-label="대화 내용"]').invoke('text')
                .should('include', '응답 중 오류가 발생했습니다. 다시 시도해주세요.');
        });

        it('closes the chat panel', () => {
            openChatbot();
            cy.get('button[aria-label="챗봇 닫기"]').should('be.visible').click();
            cy.contains('야구 가이드 BEGA').should('not.exist');
        });
    });

    describe('Responsive tab layout', () => {
        it('keeps history and favorites labels on one line at mobile widths', () => {
            visitLoggedInShell();
            cy.viewport(320, 844);
            cy.getBySel('auth-mobile-chatbot-tab').should('be.visible').click();
            cy.getBySel('chatbot-panel').should('be.visible');

            [320, 360, 390].forEach((width) => {
                cy.viewport(width, 844);
                ['chatbot-tab-history', 'chatbot-tab-favorites'].forEach((testId) => {
                    cy.getBySel(testId).should('be.visible').find('span').should(($label) => {
                        const range = document.createRange();
                        range.selectNodeContents($label[0]);
                        expect(range.getClientRects(), `${testId} label line boxes at ${width}px`)
                            .to.have.length(1);
                    });
                });
            });
        });

        it('keeps every tab visible and keyboard-navigable with enlarged text', () => {
            visitLoggedInShell();
            cy.viewport(320, 844);
            cy.getBySel('auth-mobile-chatbot-tab').should('be.visible').click();
            cy.getBySel('chatbot-panel').should('be.visible');

            (['light', 'dark'] as const).forEach((theme) => {
                cy.document().then((document) => {
                    document.defaultView?.localStorage.setItem('kbo-theme', theme);
                    document.documentElement.classList.toggle('dark', theme === 'dark');
                    document.body.style.backgroundColor = theme === 'dark' ? '#000000' : '#ffffff';
                    document.documentElement.style.fontSize = '32px';
                });

                [320, 390, 1280].forEach((width) => {
                    cy.viewport(width, 844);
                    cy.get('[role="tablist"][aria-label="챗봇 보기"]').should('be.visible').then(($tablist) => {
                        const tablist = $tablist[0] as HTMLElement;
                        const tablistRect = tablist.getBoundingClientRect();
                        const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
                        expect(tabs, `${theme} ${width}px tab count`).to.have.length(3);

                        tabs.forEach((tab) => {
                            const tabRect = tab.getBoundingClientRect();
                            expect(tabRect.left, `${theme} ${width}px ${tab.dataset.testid} left edge`)
                                .to.be.at.least(tablistRect.left - 1);
                            expect(tabRect.right, `${theme} ${width}px ${tab.dataset.testid} right edge`)
                                .to.be.at.most(tablistRect.right + 1);
                            expect(tab.scrollWidth, `${theme} ${width}px ${tab.dataset.testid} has no clipped content`)
                                .to.be.at.most(tab.clientWidth + 1);
                            const label = tab.querySelector('span');
                            expect(label, `${theme} ${width}px ${tab.dataset.testid} label`).not.to.be.null;
                            const range = document.createRange();
                            range.selectNodeContents(label as HTMLSpanElement);
                            expect(range.getClientRects().length, `${theme} ${width}px ${tab.dataset.testid} label lines`)
                                .to.be.within(1, 4);
                        });
                    });
                });

                cy.viewport(320, 844);
                cy.getBySel('chatbot-tab-conversation').focus().type('{rightarrow}');
                cy.getBySel('chatbot-tab-history')
                    .should('have.attr', 'aria-selected', 'true')
                    .should('have.focus');
                cy.getBySel('chatbot-tab-history').type('{rightarrow}');
                cy.getBySel('chatbot-tab-favorites')
                    .should('have.attr', 'aria-selected', 'true')
                    .should('have.focus');
            });
        });
    });
});
