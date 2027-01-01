import { startTransition, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { toast } from 'sonner';
import {
  CHATBOT_STATUS_RATE_LIMIT,
  CHATBOT_STATUS_SERVICE_UNAVAILABLE,
  CHATBOT_STREAM_INCOMPLETE_ERROR,
  CHATBOT_STREAM_TEMPORARY_ERROR,
  CHATBOT_STREAM_TIMEOUT_ERROR,
  isChatStreamStatusError,
  isStreamAbortError,
} from '../api/stream';
import { isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import {
  ChatMeta,
  ChatMessageStatus,
  ChatQueueStatus,
  Message,
} from '../types/chatbot';
import { appendTextToBotMessage } from '../utils/chatbot';
import {
  createBotPlaceholder,
  createMessageId,
  getChatBotPendingMessageStorageKey,
  isChatStreamEventLikeError,
  isRateLimitLikeError,
  resolveChatBotFailureText,
} from './chatBotStorageAndHelpers';

const DEFAULT_RETRY_SECONDS = 10;
const MAX_BACKOFF_SECONDS = 40;
const JITTER_MIN_SECONDS = 1;
const JITTER_MAX_SECONDS = 2;
const STREAMING_BUFFER_FLUSH_INTERVAL_MS = 64;

export type QueuedChatMessage = {
  viewerScope: ViewerQueryScope;
  sessionId: number;
  historyPayload: Array<{ role: 'user' | 'assistant'; content: string }> | null;
  userMessage: Message;
};

let chatBotStreamModulePromise: Promise<typeof import('../api/chatbot')> | null = null;

const loadChatBotStreamModule = () => {
  if (!chatBotStreamModulePromise) {
    chatBotStreamModulePromise = import('../api/chatbot');
  }
  return chatBotStreamModulePromise;
};

export const computeChatBotRateLimitWaitSeconds = (
  currentFailureCount: number,
  retryAfterSeconds?: number,
  randomFn: () => number = Math.random,
): { nextFailureCount: number; waitSeconds: number } => {
  const nextFailureCount = Math.min(currentFailureCount + 1, 3);
  const backoffSeconds = Math.min(
    DEFAULT_RETRY_SECONDS * Math.pow(2, nextFailureCount - 1),
    MAX_BACKOFF_SECONDS,
  );
  const effectiveRetryAfter = retryAfterSeconds ?? DEFAULT_RETRY_SECONDS;
  const jitterSpan = JITTER_MAX_SECONDS - JITTER_MIN_SECONDS + 1;
  const jitterSeconds = Math.floor(randomFn() * jitterSpan) + JITTER_MIN_SECONDS;
  const waitSeconds = Math.min(
    MAX_BACKOFF_SECONDS,
    Math.max(effectiveRetryAfter, backoffSeconds) + jitterSeconds,
  );
  return { nextFailureCount, waitSeconds };
};

type PersistAssistantOutcomeFn = (
  sessionId: number,
  placeholderId: string,
  content: string,
  status: ChatMessageStatus,
  meta: ChatMeta | null,
  viewerScope: ViewerQueryScope,
  overrides?: Partial<{ cancelled: boolean; errorCode: string | null }>,
) => Promise<boolean>;

type UseChatBotStreamRunnerOptions = {
  pendingMessage: string;
  setMessages: Dispatch<SetStateAction<Message[]>>;
  setPendingMessage: Dispatch<SetStateAction<string>>;
  setInputMessage: Dispatch<SetStateAction<string>>;
  activeBotMessageIndexRef: MutableRefObject<number | null>;
  persistAssistantOutcome: PersistAssistantOutcomeFn;
};

export const useChatBotStreamRunner = ({
  pendingMessage,
  setMessages,
  setPendingMessage,
  setInputMessage,
  activeBotMessageIndexRef,
  persistAssistantOutcome,
}: UseChatBotStreamRunnerOptions) => {
  const [isTyping, setIsTyping] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [rateLimitActive, setRateLimitActive] = useState(false);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(null);
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0);
  const [failureCount, setFailureCount] = useState(0);
  const [queueStatus, setQueueStatus] = useState<ChatQueueStatus | null>(null);

  const activeStreamAbortControllerRef = useRef<AbortController | null>(null);
  const activeBotMessageIdRef = useRef<string | null>(null);
  const activeRequestSeqRef = useRef(0);
  const streamingBuffer = useRef('');
  const streamingFlushTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateBotMessageById = (
    botMessageId: string | null | undefined,
    updater: (message: Message) => Message,
    options?: { deferred?: boolean },
  ) => {
    const applyUpdate = () => setMessages((prev) => {
      if (prev.length === 0) {
        return prev;
      }

      const knownIndex = activeBotMessageIndexRef.current;
      const targetIndex = botMessageId && knownIndex !== null && prev[knownIndex]?.id === botMessageId
        ? knownIndex
        : (() => {
          for (let index = prev.length - 1; index >= 0; index -= 1) {
            if (prev[index].sender === 'bot' && (!botMessageId || prev[index].id === botMessageId)) {
              return index;
            }
          }
          return -1;
        })();

      if (targetIndex < 0) {
        return prev;
      }

      const current = prev[targetIndex];
      if (current.sender !== 'bot') {
        return prev;
      }

      const next = prev.slice();
      next[targetIndex] = updater(current);
      activeBotMessageIndexRef.current = targetIndex;
      return next;
    });

    if (options?.deferred) {
      startTransition(applyUpdate);
      return;
    }

    applyUpdate();
  };

  const clearScheduledStreamingFlush = () => {
    if (streamingFlushTimeoutRef.current) {
      clearTimeout(streamingFlushTimeoutRef.current);
      streamingFlushTimeoutRef.current = null;
    }
  };

  const flushStreamingBuffer = (botMessageId?: string | null) => {
    clearScheduledStreamingFlush();

    if (!streamingBuffer.current) {
      return;
    }

    const bufferedText = streamingBuffer.current;
    streamingBuffer.current = '';
    updateBotMessageById(
      botMessageId ?? activeBotMessageIdRef.current,
      (message) => appendTextToBotMessage(message, bufferedText),
      { deferred: true },
    );
  };

  const scheduleStreamingFlush = (botMessageId?: string | null) => {
    if (!streamingBuffer.current || streamingFlushTimeoutRef.current) {
      return;
    }

    streamingFlushTimeoutRef.current = setTimeout(() => {
      streamingFlushTimeoutRef.current = null;
      flushStreamingBuffer(botMessageId);
    }, STREAMING_BUFFER_FLUSH_INTERVAL_MS);
  };

  const enqueueStreamingText = (text: string, botMessageId: string | null = null) => {
    streamingBuffer.current += text;
    scheduleStreamingFlush(botMessageId);
  };

  const clearStreamingBuffer = () => {
    activeBotMessageIdRef.current = null;
    activeBotMessageIndexRef.current = null;
    clearScheduledStreamingFlush();
    streamingBuffer.current = '';
  };

  const resetOnViewerChange = () => {
    activeRequestSeqRef.current += 1;
    activeStreamAbortControllerRef.current?.abort(new DOMException('viewer changed', 'AbortError'));
    activeStreamAbortControllerRef.current = null;
    clearStreamingBuffer();
    setQueueStatus(null);
    setIsProcessing(false);
    setIsTyping(false);
    setRateLimitActive(false);
    setRateLimitUntil(null);
    setRateLimitCountdown(0);
    setFailureCount(0);
  };

  const clearRateLimitBeforeRetry = () => {
    setRateLimitActive(false);
    setRateLimitUntil(null);
    setQueueStatus(null);
  };

  useEffect(() => () => {
    clearScheduledStreamingFlush();
  }, []);

  useEffect(() => {
    if (!rateLimitUntil) {
      setRateLimitCountdown(0);
      setRateLimitActive(false);
      return;
    }

    const updateCountdown = () => {
      const remainingSeconds = Math.max(0, Math.ceil((rateLimitUntil - Date.now()) / 1000));
      setRateLimitCountdown(remainingSeconds);
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    return () => clearInterval(intervalId);
  }, [rateLimitUntil]);

  const abortActiveStream = () => {
    const controller = activeStreamAbortControllerRef.current;
    const activeBotMessageId = activeBotMessageIdRef.current;

    if (!controller || controller.signal.aborted) {
      return false;
    }

    activeRequestSeqRef.current += 1;
    flushStreamingBuffer(activeBotMessageId);
    updateBotMessageById(activeBotMessageId, (message) => ({
      ...message,
      text: message.text.trim().length > 0 ? message.text : '응답을 취소했습니다.',
      status: 'CANCELLED',
      cancelled: true,
      isError: false,
    }));
    setIsProcessing(false);
    setIsTyping(false);

    controller.abort(new DOMException('chat stream cancelled', 'AbortError'));
    activeStreamAbortControllerRef.current = null;
    activeBotMessageIdRef.current = null;
    activeBotMessageIndexRef.current = null;
    setQueueStatus(null);
    return true;
  };

  const processMessage = async ({ viewerScope, sessionId, historyPayload, userMessage }: QueuedChatMessage) => {
    const isCurrentViewer = () => isViewerQueryScopeCurrent(viewerScope);
    if (!isCurrentViewer()) return;
    setIsTyping(true);
    setQueueStatus(null);
    flushStreamingBuffer(activeBotMessageIdRef.current);

    const botMessageId = createMessageId();
    const streamAbortController = new AbortController();
    const requestSeq = activeRequestSeqRef.current + 1;
    const isCurrentRequest = () => isCurrentViewer() && activeRequestSeqRef.current === requestSeq;

    activeRequestSeqRef.current = requestSeq;
    activeBotMessageIdRef.current = botMessageId;
    activeStreamAbortControllerRef.current = streamAbortController;

    let assistantText = '';
    let assistantMeta: ChatMeta | null = null;

    try {
      setMessages((prev) => {
        if (prev.some((message) => message.id === botMessageId)) {
          return prev;
        }
        const next = [...prev, createBotPlaceholder(sessionId, botMessageId)];
        activeBotMessageIndexRef.current = next.length - 1;
        return next;
      });

      const { sendChatMessageStream } = await loadChatBotStreamModule();
      if (streamAbortController.signal.aborted) {
        throw streamAbortController.signal.reason ?? new DOMException('chat stream cancelled', 'AbortError');
      }
      if (!isCurrentRequest()) return;
      await sendChatMessageStream(
        { question: userMessage.text, history: historyPayload },
        (delta) => {
          if (!isCurrentRequest()) {
            return;
          }
          assistantText += delta;
          streamingBuffer.current += delta;
          scheduleStreamingFlush(botMessageId);
        },
        (meta) => {
          if (!isCurrentRequest()) {
            return;
          }
          assistantMeta = meta;
          updateBotMessageById(botMessageId, (message) => ({
            ...message,
            verified: meta.verified,
            cached: meta.cached,
            citations: meta.dataSources,
            toolCalls: meta.toolCalls,
            intent: meta.intent,
            strategy: meta.strategy,
            plannerMode: meta.plannerMode,
            plannerCacheHit: meta.plannerCacheHit,
            toolExecutionMode: meta.toolExecutionMode,
            fallbackReason: meta.fallbackReason,
            finishReason: meta.finish_reason,
            cancelled: meta.cancelled ?? false,
            isError: meta.error === 'temporary_generation_issue' || meta.finish_reason === 'error',
            metadata: meta.perf ?? null,
            answerKey: meta.answerKey,
            fingerprint: meta.fingerprint,
          }));
        },
        {
          signal: streamAbortController.signal,
          onQueueStatus: (status) => {
            if (!isCurrentRequest()) {
              return;
            }
            setQueueStatus(status.state === 'queued' ? status : null);
          },
        },
      );

      if (!isCurrentRequest()) return;

      flushStreamingBuffer(botMessageId);

      const finalContent = assistantText.trim().length > 0
        ? assistantText
        : '응답이 비어 있습니다. 다시 시도해주세요.';
      const resolvedAssistantMeta = assistantMeta as ChatMeta | null;
      const finalStatus: ChatMessageStatus = resolvedAssistantMeta?.cancelled || resolvedAssistantMeta?.finish_reason === 'cancelled'
        ? 'CANCELLED'
        : resolvedAssistantMeta?.error || resolvedAssistantMeta?.finish_reason === 'error'
          ? 'ERROR'
          : 'COMPLETED';

      const persisted = await persistAssistantOutcome(
        sessionId,
        botMessageId,
        finalContent,
        finalStatus,
        resolvedAssistantMeta,
        viewerScope,
      );
      if (!persisted || !isCurrentRequest()) return;

      setFailureCount(0);
      setRateLimitActive(false);
      setRateLimitUntil(null);
      setQueueStatus(null);
      setPendingMessage('');
      const pendingMessageStorageKey = getChatBotPendingMessageStorageKey(viewerScope.viewerId);
      if (pendingMessageStorageKey) {
        try {
          sessionStorage.removeItem(pendingMessageStorageKey);
        } catch {
          // The response is complete even if draft cleanup is unavailable.
        }
      }
    } catch (error) {
      if (!isCurrentViewer()) return;
      setQueueStatus(null);
      flushStreamingBuffer(botMessageId);

      if (isStreamAbortError(error)) {
        const cancelledText = assistantText.trim().length > 0 ? assistantText : '응답을 취소했습니다.';
        const resolvedAssistantMeta = assistantMeta as ChatMeta | null;
        try {
          await persistAssistantOutcome(
            sessionId,
            botMessageId,
            cancelledText,
            'CANCELLED',
            resolvedAssistantMeta,
            viewerScope,
            {
              cancelled: true,
              errorCode: resolvedAssistantMeta?.error ?? 'cancelled',
            },
          );
          if (!isCurrentViewer()) return;
        } catch {
          if (!isCurrentViewer()) return;
          updateBotMessageById(botMessageId, (message) => ({
            ...message,
            text: cancelledText,
            status: 'CANCELLED',
            cancelled: true,
            isError: false,
          }));
        }
      } else {
        const failureText = resolveChatBotFailureText(error);
        const errorCode = isRateLimitLikeError(error) || isChatStreamStatusError(error, CHATBOT_STATUS_RATE_LIMIT)
          ? 'rate_limit'
          : isChatStreamEventLikeError(error)
            ? error.eventCode || 'temporary_error'
            : error instanceof Error
              ? error.message
              : 'chat_stream_error';

        if (isRateLimitLikeError(error) || isChatStreamStatusError(error, CHATBOT_STATUS_RATE_LIMIT)) {
          const retryAfterSeconds = isRateLimitLikeError(error)
            ? error.retryAfterSeconds
            : undefined;
          const { nextFailureCount, waitSeconds } = computeChatBotRateLimitWaitSeconds(
            failureCount,
            retryAfterSeconds,
          );

          setFailureCount(nextFailureCount);
          setRateLimitActive(true);
          setRateLimitUntil(Date.now() + waitSeconds * 1000);
        } else if (isChatStreamStatusError(error, CHATBOT_STATUS_SERVICE_UNAVAILABLE)) {
          toast.error('서비스 점검 중이거나 일시적인 오류입니다.');
        } else if (isChatStreamStatusError(error, CHATBOT_STREAM_TIMEOUT_ERROR)) {
          toast.error('응답 시간이 초과되었습니다.');
        } else if (isChatStreamStatusError(error, CHATBOT_STREAM_INCOMPLETE_ERROR)) {
          toast.error('응답이 중단되었습니다. 다시 시도해주세요.');
        } else if (isChatStreamEventLikeError(error) || isChatStreamStatusError(error, CHATBOT_STREAM_TEMPORARY_ERROR)) {
          toast.error(failureText);
        } else {
          toast.error('응답 중 오류가 발생했습니다.');
        }

        try {
          await persistAssistantOutcome(
            sessionId,
            botMessageId,
            failureText,
            'ERROR',
            assistantMeta,
            viewerScope,
            { errorCode },
          );
          if (!isCurrentViewer()) return;
        } catch {
          if (!isCurrentViewer()) return;
          updateBotMessageById(botMessageId, (message) => ({
            ...message,
            text: failureText,
            status: 'ERROR',
            isError: true,
            cancelled: false,
            errorCode,
          }));
        }

        if (!(isRateLimitLikeError(error) || isChatStreamStatusError(error, CHATBOT_STATUS_RATE_LIMIT))) {
          setInputMessage(pendingMessage);
        }
      }
    } finally {
      if (activeStreamAbortControllerRef.current === streamAbortController) {
        activeStreamAbortControllerRef.current = null;
        activeBotMessageIdRef.current = null;
        activeBotMessageIndexRef.current = null;
        if (isCurrentViewer()) {
          setIsProcessing(false);
          setIsTyping(false);
        }
      }
    }
  };

  return {
    isTyping,
    isProcessing,
    setIsProcessing,
    rateLimitActive,
    rateLimitCountdown,
    failureCount,
    queueStatus,
    setQueueStatus,
    activeStreamAbortControllerRef,
    enqueueStreamingText,
    clearStreamingBuffer,
    resetOnViewerChange,
    clearRateLimitBeforeRetry,
    abortActiveStream,
    processMessage,
  };
};
