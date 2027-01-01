import { normalizeAiDataSources, normalizeAiToolCalls } from '../api/aiMeta';
import {
  CHATBOT_STATUS_RATE_LIMIT,
  CHATBOT_STATUS_SERVICE_UNAVAILABLE,
  CHATBOT_STREAM_INCOMPLETE_ERROR,
  CHATBOT_STREAM_TEMPORARY_ERROR,
  CHATBOT_STREAM_TIMEOUT_ERROR,
  isChatStreamStatusError,
} from '../api/stream';
import {
  getViewerScopedStorageKey,
  type ViewerId,
} from '../utils/viewerScopedDraftStorage';
import {
  ChatMeta,
  ChatMessageStatus,
  ChatSessionSummary,
  Message,
  StoredChatMessage,
} from '../types/chatbot';

const CURRENT_SESSION_STORAGE_KEY = 'chatbot_current_session_id';
const CURRENT_SESSION_TITLE_STORAGE_KEY = 'chatbot_current_session_title';
const PENDING_MESSAGE_STORAGE_KEY = 'last_pending_msg';
const SESSION_TITLE_LIMIT = 60;
const SESSION_PREVIEW_LIMIT = 220;

export const AiChatSessionTitleFallback = '새 대화';

export const getChatBotCurrentSessionStorageKey = (viewerId: ViewerId): string | null =>
  getViewerScopedStorageKey(CURRENT_SESSION_STORAGE_KEY, viewerId);
export const getChatBotCurrentSessionTitleStorageKey = (viewerId: ViewerId): string | null =>
  getViewerScopedStorageKey(CURRENT_SESSION_TITLE_STORAGE_KEY, viewerId);
export const getChatBotPendingMessageStorageKey = (viewerId: ViewerId): string | null =>
  getViewerScopedStorageKey(PENDING_MESSAGE_STORAGE_KEY, viewerId);

export type RateLimitLikeError = Error & {
  retryAfterSeconds?: number;
};

export type ChatStreamEventLikeError = Error & {
  detail?: string | null;
  eventCode?: string;
  upstreamMessage?: string;
  upstreamMessageIsPublic?: boolean;
};

export const isRateLimitLikeError = (error: unknown): error is RateLimitLikeError =>
  error instanceof Error
  && error.name === 'RateLimitError'
  && typeof (error as RateLimitLikeError).retryAfterSeconds === 'number';

export const isChatStreamEventLikeError = (error: unknown): error is ChatStreamEventLikeError => {
  if (!(error instanceof Error) || error.name !== 'ChatStreamEventError') {
    return false;
  }
  const candidate = error as ChatStreamEventLikeError;
  return (candidate.detail == null || typeof candidate.detail === 'string')
    && (candidate.upstreamMessage === undefined || typeof candidate.upstreamMessage === 'string')
    && (candidate.upstreamMessageIsPublic === undefined
      || typeof candidate.upstreamMessageIsPublic === 'boolean');
};

export const createMessageId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

export const readStoredSessionId = (viewerId: ViewerId): number | null => {
  const storageKey = getChatBotCurrentSessionStorageKey(viewerId);
  if (!storageKey) return null;

  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const readStoredSessionTitle = (viewerId: ViewerId): string => {
  const storageKey = getChatBotCurrentSessionTitleStorageKey(viewerId);
  if (!storageKey) return AiChatSessionTitleFallback;

  try {
    const raw = sessionStorage.getItem(storageKey);
    return raw && raw.trim().length > 0 ? raw : AiChatSessionTitleFallback;
  } catch {
    return AiChatSessionTitleFallback;
  }
};

export const persistSessionState = (sessionId: number | null, title: string, viewerId: ViewerId): void => {
  const sessionStorageKey = getChatBotCurrentSessionStorageKey(viewerId);
  const titleStorageKey = getChatBotCurrentSessionTitleStorageKey(viewerId);
  if (!sessionStorageKey || !titleStorageKey) return;

  try {
    if (sessionId === null) {
      sessionStorage.removeItem(sessionStorageKey);
      sessionStorage.removeItem(titleStorageKey);
      return;
    }
    sessionStorage.setItem(sessionStorageKey, String(sessionId));
    sessionStorage.setItem(titleStorageKey, title);
  } catch {
    // sessionStorage 사용 실패 시 무시
  }
};

export const readStoredPendingMessage = (viewerId: ViewerId): string => {
  const storageKey = getChatBotPendingMessageStorageKey(viewerId);
  if (!storageKey) return '';

  try {
    return sessionStorage.getItem(storageKey) ?? '';
  } catch {
    return '';
  }
};

export const clearStoredChatUiState = (viewerId: ViewerId): void => {
  const sessionStorageKey = getChatBotCurrentSessionStorageKey(viewerId);
  const titleStorageKey = getChatBotCurrentSessionTitleStorageKey(viewerId);
  const pendingMessageStorageKey = getChatBotPendingMessageStorageKey(viewerId);
  if (!sessionStorageKey || !titleStorageKey || !pendingMessageStorageKey) return;

  try {
    sessionStorage.removeItem(sessionStorageKey);
    sessionStorage.removeItem(titleStorageKey);
    sessionStorage.removeItem(pendingMessageStorageKey);
  } catch {
    // storage 사용 실패 시 무시
  }
};

export const trimPreview = (text: string, limit: number): string => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit - 3).trim()}...`;
};

export const buildSessionTitle = (text: string): string => trimPreview(text, SESSION_TITLE_LIMIT);
export const buildSessionPreview = (text: string): string => trimPreview(text, SESSION_PREVIEW_LIMIT);

export const sortSessions = (items: ChatSessionSummary[]): ChatSessionSummary[] => [...items].sort(
  (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
);

export const normalizeStoredMessage = (message: StoredChatMessage): Message => ({
  id: `stored-${message.messageId}`,
  serverId: message.messageId,
  sessionId: message.sessionId,
  text: message.content,
  sender: message.role === 'USER' ? 'user' : 'bot',
  timestamp: new Date(message.createdAt),
  status: message.status,
  isError: message.status === 'ERROR',
  cancelled: message.cancelled || message.status === 'CANCELLED',
  favorite: message.favorite,
  verified: message.verified ?? undefined,
  cached: message.cached ?? undefined,
  citations: normalizeAiDataSources(message.citations ?? undefined),
  toolCalls: normalizeAiToolCalls(message.toolCalls ?? undefined),
  intent: message.intent ?? undefined,
  strategy: message.strategy ?? undefined,
  plannerMode: message.plannerMode ?? undefined,
  plannerCacheHit: message.plannerCacheHit ?? undefined,
  toolExecutionMode: message.toolExecutionMode ?? undefined,
  fallbackReason: message.fallbackReason ?? undefined,
  finishReason: message.finishReason ?? undefined,
  errorCode: message.errorCode ?? undefined,
  metadata: message.metadata ?? null,
});

export const createOptimisticUserMessage = (stored: StoredChatMessage): Message =>
  normalizeStoredMessage(stored);

export const createBotPlaceholder = (sessionId: number, botMessageId: string): Message => ({
  id: botMessageId,
  sessionId,
  text: '',
  sender: 'bot',
  timestamp: new Date(),
  status: 'COMPLETED',
  cancelled: false,
  isError: false,
});

export const createSystemGreeting = (): Message => ({
  id: createMessageId(),
  text: '',
  sender: 'bot',
  timestamp: new Date(),
  isSystem: true,
  status: 'COMPLETED',
});

export const buildAssistantPersistencePayload = (
  content: string,
  status: ChatMessageStatus,
  meta: ChatMeta | null,
  overrides?: Partial<{
    cancelled: boolean;
    errorCode: string | null;
  }>,
): Record<string, unknown> => ({
  content,
  status,
  verified: meta?.verified ?? false,
  cached: meta?.cached ?? false,
  intent: meta?.intent,
  strategy: meta?.strategy,
  finishReason: meta?.finish_reason,
  cancelled: overrides?.cancelled ?? meta?.cancelled ?? status === 'CANCELLED',
  errorCode: overrides?.errorCode ?? meta?.error ?? null,
  plannerMode: meta?.plannerMode,
  plannerCacheHit: meta?.plannerCacheHit,
  toolExecutionMode: meta?.toolExecutionMode,
  fallbackReason: meta?.fallbackReason,
  metadata: {
    verified: meta?.verified ?? false,
    cached: meta?.cached ?? false,
    intent: meta?.intent,
    strategy: meta?.strategy,
    finish_reason: meta?.finish_reason,
    cancelled: overrides?.cancelled ?? meta?.cancelled ?? status === 'CANCELLED',
    error: overrides?.errorCode ?? meta?.error ?? null,
    planner_mode: meta?.plannerMode,
    planner_cache_hit: meta?.plannerCacheHit,
    tool_execution_mode: meta?.toolExecutionMode,
    fallback_reason: meta?.fallbackReason,
    perf: meta?.perf,
    data_sources: meta?.dataSources ?? [],
    tool_calls: meta?.toolCalls ?? [],
  },
  citations: meta?.dataSources ?? [],
  toolCalls: meta?.toolCalls ?? [],
});

export const resolveChatBotFailureText = (error: unknown): string => {
  if (isRateLimitLikeError(error) || isChatStreamStatusError(error, CHATBOT_STATUS_RATE_LIMIT)) {
    return '요청이 많아 잠시 후 다시 시도해주세요.';
  }
  if (isChatStreamStatusError(error, CHATBOT_STATUS_SERVICE_UNAVAILABLE)) {
    return '서비스 점검 중이거나 일시적인 오류입니다.';
  }
  if (isChatStreamStatusError(error, CHATBOT_STREAM_TIMEOUT_ERROR)) {
    return '응답 시간이 초과되었습니다.';
  }
  if (isChatStreamStatusError(error, CHATBOT_STREAM_INCOMPLETE_ERROR)) {
    return '응답이 중단되었습니다. 다시 시도해주세요.';
  }
  if (isChatStreamEventLikeError(error) || isChatStreamStatusError(error, CHATBOT_STREAM_TEMPORARY_ERROR)) {
    return isChatStreamEventLikeError(error)
      ? error.detail
        || (error.upstreamMessageIsPublic ? error.upstreamMessage : null)
        || '일시적인 오류가 발생했습니다. 다시 시도해주세요.'
      : '일시적인 오류가 발생했습니다. 다시 시도해주세요.';
  }
  return '응답 중 오류가 발생했습니다. 다시 시도해주세요.';
};
