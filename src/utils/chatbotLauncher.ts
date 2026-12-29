export const CHATBOT_OPEN_REQUEST_EVENT = 'chatbot-open-requested';
export const CHATBOT_PROMPT_REQUEST_EVENT = 'chatbot-prompt-requested';
export const PENDING_CHATBOT_OPEN_REQUEST_TTL_MS = 10_000;

type PendingChatbotOpenRequest = {
  contextKey?: string;
  requestedAt: number;
  opener: HTMLElement | null;
};

const pendingChatbotOpenRequests = new WeakMap<EventTarget, PendingChatbotOpenRequest>();

const getCurrentContextKey = (target: EventTarget) => (
  typeof window !== 'undefined' && target === window ? window.location.pathname : undefined
);

export const requestChatbotOpen = (
  target: EventTarget = window,
  contextKey = getCurrentContextKey(target),
  requestedAt = Date.now(),
  opener = typeof document !== 'undefined' && typeof HTMLElement !== 'undefined'
    && document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null,
) => {
  pendingChatbotOpenRequests.set(target, { contextKey, requestedAt, opener });
  target.dispatchEvent(new Event(CHATBOT_OPEN_REQUEST_EVENT));
};

export const consumePendingChatbotOpenRequestDetails = (
  target: EventTarget = window,
  contextKey = getCurrentContextKey(target),
  consumedAt = Date.now(),
) => {
  const pendingRequest = pendingChatbotOpenRequests.get(target);
  pendingChatbotOpenRequests.delete(target);
  if (!pendingRequest) {
    return null;
  }

  const isSameContext = pendingRequest.contextKey === undefined
    || pendingRequest.contextKey === contextKey;
  const isFresh = consumedAt - pendingRequest.requestedAt <= PENDING_CHATBOT_OPEN_REQUEST_TTL_MS;
  return isSameContext && isFresh ? pendingRequest : null;
};

export const consumePendingChatbotOpenRequest = (
  target: EventTarget = window,
  contextKey = getCurrentContextKey(target),
  consumedAt = Date.now(),
) => Boolean(consumePendingChatbotOpenRequestDetails(target, contextKey, consumedAt));

type PendingChatbotDraftPrompt = {
  prompt: string;
  requestedAt: number;
};

const pendingChatbotDraftPrompts = new WeakMap<EventTarget, PendingChatbotDraftPrompt>();

export const requestChatbotOpenWithPrompt = (
  prompt: string,
  target: EventTarget = window,
  contextKey = getCurrentContextKey(target),
  requestedAt = Date.now(),
  opener = typeof document !== 'undefined' && typeof HTMLElement !== 'undefined'
    && document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null,
) => {
  const trimmed = prompt.trim();
  if (trimmed) {
    pendingChatbotDraftPrompts.set(target, { prompt: trimmed, requestedAt });
  }
  requestChatbotOpen(target, contextKey, requestedAt, opener);
  if (trimmed) {
    target.dispatchEvent(new Event(CHATBOT_PROMPT_REQUEST_EVENT));
  }
};

export const consumePendingChatbotDraftPrompt = (
  target: EventTarget = window,
  consumedAt = Date.now(),
): string | null => {
  const pending = pendingChatbotDraftPrompts.get(target);
  pendingChatbotDraftPrompts.delete(target);
  if (!pending) {
    return null;
  }
  const isFresh = consumedAt - pending.requestedAt <= PENDING_CHATBOT_OPEN_REQUEST_TTL_MS;
  return isFresh ? pending.prompt : null;
};
