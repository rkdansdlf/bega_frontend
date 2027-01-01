import assert from 'node:assert/strict';
import test from 'node:test';

import { ChatStreamEventError, sendChatMessageStream } from '../api/chatbot';
import {
  getChatBotCurrentSessionStorageKey,
  getChatBotCurrentSessionTitleStorageKey,
  getChatBotPendingMessageStorageKey,
  resolveChatBotFailureText,
} from './useChatBot';

const createChatStreamError = (
  message: string,
  detail: string | null,
  upstreamMessageIsPublic = false,
) => (
  new ChatStreamEventError({
    code: 'AI_STREAM_FAILED',
    message,
    detail,
    retryable: false,
    retryAfterSeconds: null,
    supportedVersions: [],
  }, { upstreamMessageIsPublic })
);

const buildStreamResponse = (body: string, headers: Record<string, string> = {}) => new Response(body, {
  status: 200,
  headers: { 'Content-Type': 'text/event-stream', ...headers },
});

test('chatbot session and pending-message storage keys are isolated by viewer', () => {
  assert.equal(getChatBotCurrentSessionStorageKey(101), 'chatbot_current_session_id:viewer:101');
  assert.equal(getChatBotCurrentSessionTitleStorageKey(101), 'chatbot_current_session_title:viewer:101');
  assert.equal(getChatBotPendingMessageStorageKey(101), 'last_pending_msg:viewer:101');
  assert.notEqual(getChatBotPendingMessageStorageKey(101), getChatBotPendingMessageStorageKey(202));
  assert.equal(getChatBotCurrentSessionStorageKey(null), null);
  assert.equal(getChatBotCurrentSessionTitleStorageKey(null), null);
  assert.equal(getChatBotPendingMessageStorageKey(null), null);
});

test('chat UI boundary uses an explicitly public upstreamMessage when detail is null', () => {
  assert.equal(
    resolveChatBotFailureText(createChatStreamError('공개 upstream 메시지', null, true)),
    '공개 upstream 메시지',
  );
});

test('chat UI boundary prefers detail over upstreamMessage', () => {
  assert.equal(
    resolveChatBotFailureText(createChatStreamError('공개 upstream 메시지', '공개 상세 메시지')),
    '공개 상세 메시지',
  );
});

test('chat UI boundary uses the generic fallback when detail and upstreamMessage are empty', () => {
  assert.equal(
    resolveChatBotFailureText(createChatStreamError('', null)),
    '일시적인 오류가 발생했습니다. 다시 시도해주세요.',
  );
});

test('chat UI boundary does not display a v1 SSE producer message without public provenance', async (t) => {
  const previousVersion = process.env.VITE_AI_EVENT_VERSION;
  process.env.VITE_AI_EVENT_VERSION = '1';
  t.after(() => {
    if (previousVersion === undefined) delete process.env.VITE_AI_EVENT_VERSION;
    else process.env.VITE_AI_EVENT_VERSION = previousVersion;
  });
  t.mock.method(globalThis, 'fetch', async () => buildStreamResponse(
    'event: error\ndata: {"code":"AI_STREAM_FAILED","message":"secret-bearing v1 diagnostic","detail":null}\n\n',
  ));

  await assert.rejects(
    () => sendChatMessageStream({ question: '오류', history: null }, () => undefined),
    (error) => {
      assert.equal(
        resolveChatBotFailureText(error),
        '일시적인 오류가 발생했습니다. 다시 시도해주세요.',
      );
      return true;
    },
  );
});

test('chat UI boundary does not display a v2 SSE producer message without public provenance', async (t) => {
  const previousVersion = process.env.VITE_AI_EVENT_VERSION;
  process.env.VITE_AI_EVENT_VERSION = '2';
  t.after(() => {
    if (previousVersion === undefined) delete process.env.VITE_AI_EVENT_VERSION;
    else process.env.VITE_AI_EVENT_VERSION = previousVersion;
  });
  t.mock.method(globalThis, 'fetch', async () => buildStreamResponse(
    'event: stream.error\ndata: {"version":2,"type":"stream.error","data":{"code":"AI_STREAM_FAILED","message":"secret-bearing v2 diagnostic","detail":null,"retryable":false}}\n\n',
    { 'X-AI-Event-Version': '2' },
  ));

  await assert.rejects(
    () => sendChatMessageStream({ question: '오류', history: null }, () => undefined),
    (error) => {
      assert.equal(
        resolveChatBotFailureText(error),
        '일시적인 오류가 발생했습니다. 다시 시도해주세요.',
      );
      return true;
    },
  );
});

test('useChatBot re-exports storage key and failure text helpers from chatBotStorageAndHelpers', async () => {
  const extracted = await import('./chatBotStorageAndHelpers');

  assert.equal(getChatBotCurrentSessionStorageKey, extracted.getChatBotCurrentSessionStorageKey);
  assert.equal(getChatBotCurrentSessionTitleStorageKey, extracted.getChatBotCurrentSessionTitleStorageKey);
  assert.equal(getChatBotPendingMessageStorageKey, extracted.getChatBotPendingMessageStorageKey);
  assert.equal(resolveChatBotFailureText, extracted.resolveChatBotFailureText);
});

test('chatBotStorageAndHelpers trims titles, sorts sessions, and builds persistence payload', async () => {
  const {
    buildAssistantPersistencePayload,
    buildSessionTitle,
    sortSessions,
  } = await import('./chatBotStorageAndHelpers');

  const longTitle = buildSessionTitle('  KIA   타이거즈  '.repeat(10));
  assert.ok(longTitle.endsWith('...'));
  assert.ok(longTitle.length <= 60);

  const sorted = sortSessions([
    { sessionId: 1, title: 'older', lastMessageAt: '2026-12-30T01:00:00Z' } as never,
    { sessionId: 2, title: 'newer', lastMessageAt: '2026-12-30T02:00:00Z' } as never,
  ]);
  assert.deepEqual(sorted.map((item) => item.sessionId), [2, 1]);

  const payload = buildAssistantPersistencePayload('중단됨', 'CANCELLED', null);
  assert.equal(payload.content, '중단됨');
  assert.equal(payload.status, 'CANCELLED');
  assert.equal(payload.cancelled, true);
  assert.equal(payload.errorCode, null);
});

test('computeChatBotRateLimitWaitSeconds applies exponential backoff, retryAfter floor, and 40s cap', async () => {
  const { computeChatBotRateLimitWaitSeconds } = await import('./useChatBotStreamRunner');

  // Stage 1: base 10s + min jitter 1s = 11s
  assert.deepEqual(
    computeChatBotRateLimitWaitSeconds(0, undefined, () => 0),
    { nextFailureCount: 1, waitSeconds: 11 },
  );
  // Stage 2: base 20s + max jitter 2s = 22s
  assert.deepEqual(
    computeChatBotRateLimitWaitSeconds(1, undefined, () => 0.99),
    { nextFailureCount: 2, waitSeconds: 22 },
  );
  // Stage 3+: capped at failureCount=3 and waitSeconds=40s
  assert.deepEqual(
    computeChatBotRateLimitWaitSeconds(3, 55, () => 0.5),
    { nextFailureCount: 3, waitSeconds: 40 },
  );
  // Server Retry-After larger than exponential backoff is respected
  assert.deepEqual(
    computeChatBotRateLimitWaitSeconds(0, 25, () => 0),
    { nextFailureCount: 1, waitSeconds: 26 },
  );
});

test('findFeedbackQuestionForBotMessage resolves nearest user prompt and respects guards', async () => {
  const { findFeedbackQuestionForBotMessage } = await import('./useChatBotSessionActions');

  const messages = [
    { id: 'u1', sender: 'user', text: '  김도영 2025 시즌 성적 알려줘  ', status: 'COMPLETED' },
    { id: 'b1', sender: 'bot', text: '요약입니다.', status: 'COMPLETED' },
    { id: 'b2', sender: 'bot', text: '이미 평가됨', status: 'COMPLETED', feedbackRating: 'UP' },
    { id: 'b3', sender: 'bot', text: '오류', status: 'ERROR' },
  ] as never;

  assert.equal(findFeedbackQuestionForBotMessage(messages, 'b1'), '김도영 2025 시즌 성적 알려줘');
  assert.equal(findFeedbackQuestionForBotMessage(messages, 'b1', 6), '김도영 20');
  assert.equal(findFeedbackQuestionForBotMessage(messages, 'b2'), null);
  assert.equal(findFeedbackQuestionForBotMessage(messages, 'b3'), null);
});
