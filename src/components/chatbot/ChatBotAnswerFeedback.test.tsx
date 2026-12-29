import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import React, { createElement, createRef } from 'react';

import { normalizeAiStreamMeta } from '../../api/aiMeta';
import { decodeAiStreamV2Event } from '../../api/aiStreamContract';
import { getApiBaseUrl } from '../../api/apiBase';
import { submitChatFeedback } from '../../api/chatSessions';
import type { Message } from '../../types/chatbot';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: {
    load: (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;
  }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return nextLoad(url, context);
  },
});

const { renderToStaticMarkup } = await import('react-dom/server');
const { default: ChatBotConversationPanel } = await import('./ChatBotConversationPanel');

const noop = () => undefined;

const botMessage = (overrides: Partial<Message> = {}): Message => ({
  id: 'bot-1',
  text: '답변',
  sender: 'bot',
  timestamp: new Date('2026-01-01T00:00:00Z'),
  status: 'COMPLETED',
  ...overrides,
});

const renderPanel = (message: Message, withRating = true) => renderToStaticMarkup(
  createElement(ChatBotConversationPanel, {
    messages: [message],
    isLoadingMessages: false,
    isTyping: false,
    typingText: '',
    typingLiveText: '',
    expandedToolCalls: new Set<number>(),
    copiedIndex: null,
    messagesEndRef: createRef<HTMLDivElement>(),
    messagesContainerRef: createRef<HTMLDivElement>(),
    inputRef: createRef<HTMLInputElement>(),
    inputMessage: '',
    isProcessing: false,
    isSendDisabled: true,
    rateLimitActive: false,
    rateLimitCountdown: 0,
    queueStatus: null,
    pendingMessage: '',
    rateLimitCopy: null,
    setInputMessage: noop,
    onConversationSubmit: noop,
    onInputKeyDown: noop,
    onCopyMessage: noop,
    onToggleToolCalls: noop,
    onFavoriteToggle: noop,
    onRateMessage: withRating ? noop : undefined,
    onCancelStream: noop,
    onRetrySend: noop,
    onRestorePendingMessage: noop,
    onNavigateToPrediction: noop,
  }),
);

const RATING_BUTTON = /data-testid="chatbot-message-feedback-(up|down)"/g;

test('완료된 챗봇 답변에만 평가 버튼을 보여 준다', () => {
  assert.equal(renderPanel(botMessage()).match(RATING_BUTTON)?.length, 2);

  for (const message of [
    botMessage({ sender: 'user' }),
    botMessage({ status: undefined }),
    botMessage({ status: 'CANCELLED' }),
    botMessage({ status: 'ERROR', isError: true }),
    botMessage({ isSystem: true }),
  ]) {
    assert.equal(renderPanel(message).match(RATING_BUTTON), null);
  }
  assert.equal(renderPanel(botMessage(), false).match(RATING_BUTTON), null);
});

test('평가한 답변은 선택 상태를 표시하고 다시 누를 수 없다', () => {
  const html = renderPanel(botMessage({ feedbackRating: 'DOWN' }));
  const buttons = html.match(/<button[^>]*chatbot-message-feedback-[^>]*>/g) ?? [];

  assert.equal(buttons.length, 2);
  assert.equal(buttons.every((button) => button.includes('disabled=""')), true);
  assert.match(buttons[0], /aria-pressed="false"/);
  assert.match(buttons[1], /aria-pressed="true"/);
});

test('스트림 meta의 캐시 키와 fingerprint를 보존한다', () => {
  const meta = normalizeAiStreamMeta({
    cache_key_prefix: 'abcd1234',
    fingerprint: { prompt_hash: 'p1' },
  });

  assert.equal(meta.answerKey, 'abcd1234');
  assert.deepEqual(meta.fingerprint, { prompt_hash: 'p1' });
  assert.equal(normalizeAiStreamMeta({ fingerprint: null }).fingerprint, undefined);
});

test('v2 chat.meta는 fingerprint 객체와 null을 허용한다', () => {
  const decode = (fingerprint: unknown) => decodeAiStreamV2Event({
    event: 'chat.meta',
    data: JSON.stringify({ version: 2, type: 'chat.meta', data: { fingerprint } }),
  });

  assert.doesNotThrow(() => decode({ prompt_hash: 'p1' }));
  assert.doesNotThrow(() => decode(null));
  assert.throws(() => decode('p1'));
});

test('submitChatFeedback은 평가를 피드백 API로 보낸다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = input instanceof Request ? input.url : input.toString();
    requestInit = init;
    return new Response(JSON.stringify({ feedback_id: 1 }), {
      status: 201,
      headers: { 'content-type': 'application/json' },
    });
  });

  await submitChatFeedback({ question: '질문', rating: 'UP', answer_key: 'abcd1234' });

  assert.equal(requestUrl, `${getApiBaseUrl()}/ai/chat/feedback`);
  assert.equal(requestInit?.method, 'POST');
  assert.deepEqual(JSON.parse(String(requestInit?.body)), {
    question: '질문',
    rating: 'UP',
    answer_key: 'abcd1234',
  });
});
