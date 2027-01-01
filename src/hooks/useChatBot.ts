import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { useAuthSession } from '../store/authStore';
import { isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import {
  ChatFavoriteItem,
  ChatMeta,
  ChatMessageStatus,
  Message,
  StoredChatMessage,
} from '../types/chatbot';
import { buildHistoryPayload } from '../utils/chatbot';
import {
  AiChatSessionTitleFallback,
  buildAssistantPersistencePayload,
  buildSessionTitle,
  clearStoredChatUiState,
  createOptimisticUserMessage,
  createSystemGreeting,
  getChatBotCurrentSessionStorageKey,
  getChatBotCurrentSessionTitleStorageKey,
  getChatBotPendingMessageStorageKey,
  normalizeStoredMessage,
  persistSessionState,
  readStoredPendingMessage,
  readStoredSessionId,
  readStoredSessionTitle,
  resolveChatBotFailureText,
} from './chatBotStorageAndHelpers';
import {
  useChatBotStreamRunner,
  type QueuedChatMessage,
} from './useChatBotStreamRunner';
import { useChatBotSessionActions } from './useChatBotSessionActions';

export {
  getChatBotCurrentSessionStorageKey,
  getChatBotCurrentSessionTitleStorageKey,
  getChatBotPendingMessageStorageKey,
  resolveChatBotFailureText,
};

const GREETING_TEXT = '안녕하세요! 야구 가이드 BEGA입니다. 무엇을 도와드릴까요?';

let chatSessionsModulePromise: Promise<typeof import('../api/chatSessions')> | null = null;

const loadChatSessionsModule = () => {
  if (!chatSessionsModulePromise) {
    chatSessionsModulePromise = import('../api/chatSessions');
  }
  return chatSessionsModulePromise;
};

export const useChatBot = (initialOpen = false) => {
  const { isLoggedIn, userId, sessionEpoch } = useAuthSession();
  const viewerScope: ViewerQueryScope = { viewerId: userId, sessionEpoch };
  const previousViewerScopeRef = useRef<ViewerQueryScope>(viewerScope);

  const [isOpen, setIsOpen] = useState(initialOpen);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(() => readStoredSessionId(userId));
  const [currentSessionTitle, setCurrentSessionTitle] = useState<string>(() => readStoredSessionTitle(userId));
  const [sessionViewerId, setSessionViewerId] = useState(userId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [messageQueue, setMessageQueue] = useState<QueuedChatMessage[]>([]);
  const [pendingMessage, setPendingMessage] = useState<string>(() => readStoredPendingMessage(userId));
  const [isLoadingMessages, setIsLoadingMessages] = useState(() => readStoredSessionId(userId) !== null);
  const [sessionListVersion, setSessionListVersion] = useState(0);
  const [favoritesVersion, setFavoritesVersion] = useState(0);
  const isViewerStateReady = sessionViewerId === userId;

  // Message rows are memoized, so their handlers must read the latest list here.
  const messagesRef = useRef<Message[]>(messages);
  messagesRef.current = messages;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const currentSessionIdRef = useRef<number | null>(currentSessionId);
  const currentSessionTitleRef = useRef<string>(currentSessionTitle);
  const locallyCreatedSessionIdRef = useRef<number | null>(null);
  const activeBotMessageIndexRef = useRef<number | null>(null);

  const replacePlaceholderWithStoredMessage = (placeholderId: string, storedMessage: StoredChatMessage) => {
    const normalized = normalizeStoredMessage(storedMessage);
    setMessages((prev) => {
      const replacedIndex = prev.findIndex((message) => message.id === placeholderId);
      if (replacedIndex >= 0) {
        const next = prev.slice();
        next[replacedIndex] = {
          ...normalized,
          answerKey: prev[replacedIndex].answerKey,
          fingerprint: prev[replacedIndex].fingerprint,
        };
        activeBotMessageIndexRef.current = replacedIndex;
        return next;
      }

      if (prev.some((message) => message.id === normalized.id)) {
        return prev;
      }

      return [...prev, normalized];
    });
  };

  const syncCurrentSessionTitleFromContent = (sessionId: number, content: string) => {
    if (sessionId !== currentSessionIdRef.current) {
      return;
    }

    setCurrentSessionTitle((prev) => {
      if (prev !== AiChatSessionTitleFallback) {
        return prev;
      }

      const nextTitle = buildSessionTitle(content);
      currentSessionTitleRef.current = nextTitle;
      return nextTitle;
    });
  };

  const persistAssistantOutcome = async (
    sessionId: number,
    placeholderId: string,
    content: string,
    status: ChatMessageStatus,
    meta: ChatMeta | null,
    viewerScope: ViewerQueryScope,
    overrides?: Partial<{ cancelled: boolean; errorCode: string | null }>,
  ): Promise<boolean> => {
    if (!isViewerQueryScopeCurrent(viewerScope)) return false;
    const { saveAssistantChatMessage } = await loadChatSessionsModule();
    if (!isViewerQueryScopeCurrent(viewerScope)) return false;
    const stored = await saveAssistantChatMessage(
      sessionId,
      buildAssistantPersistencePayload(content, status, meta, overrides),
    );
    if (!isViewerQueryScopeCurrent(viewerScope)) return false;
    if (currentSessionIdRef.current === sessionId) {
      replacePlaceholderWithStoredMessage(placeholderId, stored);
      syncCurrentSessionTitleFromContent(sessionId, stored.content);
    }
    setSessionListVersion((prev) => prev + 1);
    return true;
  };

  const {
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
  } = useChatBotStreamRunner({
    pendingMessage,
    setMessages,
    setPendingMessage,
    setInputMessage,
    activeBotMessageIndexRef,
    persistAssistantOutcome,
  });

  useEffect(() => {
    currentSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  useEffect(() => {
    currentSessionTitleRef.current = currentSessionTitle;
  }, [currentSessionTitle]);

  useEffect(() => {
    const previousScope = previousViewerScopeRef.current;
    if (previousScope.viewerId === viewerScope.viewerId
      && previousScope.sessionEpoch === viewerScope.sessionEpoch) {
      return;
    }

    resetOnViewerChange();
    setIsLoadingMessages(false);
    setMessages([]);
    setCurrentSessionId(null);
    setCurrentSessionTitle(AiChatSessionTitleFallback);
    currentSessionIdRef.current = null;
    currentSessionTitleRef.current = AiChatSessionTitleFallback;
    setMessageQueue([]);
    setPendingMessage('');
    setInputMessage('');

    if (previousScope.viewerId !== null && viewerScope.viewerId === null) {
      clearStoredChatUiState(previousScope.viewerId);
    }

    setSessionViewerId(viewerScope.viewerId);
    if (viewerScope.viewerId !== null) {
      const storedSessionId = readStoredSessionId(viewerScope.viewerId);
      const storedSessionTitle = readStoredSessionTitle(viewerScope.viewerId);
      const storedMessage = readStoredPendingMessage(viewerScope.viewerId);
      currentSessionIdRef.current = storedSessionId;
      currentSessionTitleRef.current = storedSessionTitle;
      setCurrentSessionId(storedSessionId);
      setCurrentSessionTitle(storedSessionTitle);
      setPendingMessage(storedMessage);
      setInputMessage(storedMessage);
      setIsLoadingMessages(storedSessionId !== null);
    }

    previousViewerScopeRef.current = viewerScope;
  }, [userId, sessionEpoch]);

  useEffect(() => {
    if (isViewerStateReady && isOpen && !isLoadingMessages && messages.length === 0) {
      setMessages([createSystemGreeting()]);
      enqueueStreamingText(GREETING_TEXT, null);
    }
  }, [isViewerStateReady, isOpen, isLoadingMessages, messages.length]);

  useEffect(() => {
    if (sessionViewerId !== userId) return;
    persistSessionState(currentSessionId, currentSessionTitle, userId);
  }, [currentSessionId, currentSessionTitle, sessionViewerId, userId]);

  useEffect(() => {
    const bootstrapChatMessages = async () => {
      const scope = viewerScope;
      const isCurrentViewer = () => isViewerQueryScopeCurrent(scope);
      if (!isViewerStateReady) return;
      if (!isLoggedIn || userId === null) {
        setIsLoadingMessages(false);
        return;
      }

      if (currentSessionId === null) {
        setIsLoadingMessages(false);
        return;
      }

      if (locallyCreatedSessionIdRef.current === currentSessionId) {
        locallyCreatedSessionIdRef.current = null;
        setIsLoadingMessages(false);
        return;
      }

      setIsLoadingMessages(true);

      try {
        const chatSessionsApi = await loadChatSessionsModule();
        if (!isCurrentViewer()) return;
        const storedMessages = await chatSessionsApi.getChatSessionMessages(currentSessionId);
        if (!isCurrentViewer()) return;
        setMessages(storedMessages.map(normalizeStoredMessage));
      } catch {
        if (!isCurrentViewer()) return;
        setMessages([]);
        setCurrentSessionId(null);
        setCurrentSessionTitle(AiChatSessionTitleFallback);
        currentSessionIdRef.current = null;
        currentSessionTitleRef.current = AiChatSessionTitleFallback;
        toast.error('대화 내용을 불러오지 못했습니다.');
      } finally {
        if (isCurrentViewer()) setIsLoadingMessages(false);
      }
    };

    void bootstrapChatMessages();
  }, [currentSessionId, isLoggedIn, isViewerStateReady, sessionEpoch, sessionViewerId, userId]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isProcessing && messageQueue.length > 0) {
      const [nextMessage, ...rest] = messageQueue;
      setMessageQueue(rest);
      setIsProcessing(true);
      void processMessage(nextMessage);
    }
  }, [messageQueue, isProcessing]);

  const {
    ensureActiveSession,
    handleCreateNewSession,
    handleSelectSession,
    handleDeleteSession,
    handleToggleFavorite,
    handleRateMessage,
  } = useChatBotSessionActions({
    viewerScope,
    isViewerStateReady,
    isLoggedIn,
    isProcessing,
    currentSessionId,
    currentSessionIdRef,
    currentSessionTitleRef,
    locallyCreatedSessionIdRef,
    messagesRef,
    setMessages,
    setCurrentSessionId,
    setCurrentSessionTitle,
    setIsLoadingMessages,
    setMessageQueue,
    setQueueStatus,
    setSessionListVersion,
    setFavoritesVersion,
    abortActiveStream,
    clearStreamingBuffer,
    loadChatSessionsModule,
  });

  // 저장이 끝나기 전에 들어온 두 번째 전송(더블 클릭·연속 Enter)이 같은 문장을 다시 저장하지 않도록
  // 렌더링과 무관하게 동기적으로 막는다. isProcessing 상태는 저장 중에는 아직 true가 아니다.
  const submitInFlightRef = useRef(false);
  const submitMessage = async (trimmedInput: string) => {
    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    try {
      await submitMessageOnce(trimmedInput);
    } finally {
      submitInFlightRef.current = false;
    }
  };

  const submitMessageOnce = async (trimmedInput: string) => {
    const scope = viewerScope;
    const pendingMessageStorageKey = getChatBotPendingMessageStorageKey(scope.viewerId);
    if (!isViewerStateReady || !trimmedInput || !isLoggedIn || scope.viewerId === null || !pendingMessageStorageKey) return;
    if (rateLimitActive && rateLimitCountdown > 0) return;

    if (isProcessing) {
      abortActiveStream();
    }

    setPendingMessage(trimmedInput);
    try {
      sessionStorage.setItem(pendingMessageStorageKey, trimmedInput);
    } catch {
      // Sending remains available when session storage is disabled.
    }

    try {
      const activeSession = await ensureActiveSession(scope);
      if (!activeSession || !isViewerQueryScopeCurrent(scope)) return;
      const historyPayload = buildHistoryPayload(messages);
      const { saveUserChatMessage } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return;
      const storedUserMessage = await saveUserChatMessage(activeSession.sessionId, trimmedInput);
      if (!isViewerQueryScopeCurrent(scope)) return;
      const normalizedUserMessage = createOptimisticUserMessage(storedUserMessage);

      setMessages((prev) => [...prev.filter((message) => !message.isSystem), normalizedUserMessage]);
      syncCurrentSessionTitleFromContent(activeSession.sessionId, trimmedInput);
      setMessageQueue((prev) => [...prev, {
        viewerScope: scope,
        sessionId: activeSession.sessionId,
        historyPayload,
        userMessage: normalizedUserMessage,
      }]);
      // 전송 내용은 입력창 DOM 에서 읽는다. 재진입 잠금이 풀리기 전에 DOM 까지 비워야
      // 그 사이에 들어온 전송이 남아 있던 문장을 다시 저장하지 않는다.
      flushSync(() => setInputMessage(''));
    } catch {
      if (!isViewerQueryScopeCurrent(scope)) return;
      toast.error('메시지를 저장하지 못했습니다.');
      setInputMessage(trimmedInput);
    }
  };

  const handleSendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const submittedInput = event.currentTarget instanceof HTMLFormElement
      ? new FormData(event.currentTarget).get('message')
      : null;
    const trimmedInput = typeof submittedInput === 'string'
      ? submittedInput.trim()
      : inputMessage.trim();

    await submitMessage(trimmedInput);
  };

  const handleRetrySend = async () => {
    if (!isViewerStateReady || rateLimitCountdown > 0) return;
    const retryText = inputMessage.trim() || pendingMessage.trim();
    if (!retryText) return;
    clearRateLimitBeforeRetry();
    await submitMessage(retryText);
  };

  const handleRestorePendingMessage = () => {
    if (!isViewerStateReady || !pendingMessage.trim()) return;
    setInputMessage(pendingMessage);
  };

  const handleCancelStream = () => {
    if (!isProcessing && !activeStreamAbortControllerRef.current) {
      return;
    }
    abortActiveStream();
  };

  const handleUseFavoritePrompt = (favorite: ChatFavoriteItem) => {
    if (!isViewerStateReady || !favorite.prompt) return;
    setInputMessage(favorite.prompt);
  };

  const setViewerInputMessage: typeof setInputMessage = (value) => {
    if (isViewerStateReady) setInputMessage(value);
  };

  useEffect(() => {
    return () => {
      abortActiveStream();
    };
  }, []);

  return {
    isOpen,
    setIsOpen,
    currentSessionId: isViewerStateReady ? currentSessionId : null,
    currentSessionTitle: isViewerStateReady ? currentSessionTitle : AiChatSessionTitleFallback,
    messages: isViewerStateReady ? messages : [],
    inputMessage: isViewerStateReady ? inputMessage : '',
    setInputMessage: setViewerInputMessage,
    isTyping: isViewerStateReady && isTyping,
    isProcessing: isViewerStateReady && isProcessing,
    rateLimitActive: isViewerStateReady && rateLimitActive,
    rateLimitCountdown: isViewerStateReady ? rateLimitCountdown : 0,
    rateLimitStage: isViewerStateReady ? Math.min(Math.max(failureCount, 1), 3) : 1,
    queueStatus: isViewerStateReady ? queueStatus : null,
    pendingMessage: isViewerStateReady ? pendingMessage : '',
    isLoadingMessages: !isViewerStateReady || isLoadingMessages,
    sessionListVersion,
    favoritesVersion,
    messagesEndRef,
    messagesContainerRef,
    handleSendMessage,
    handleRetrySend,
    handleRestorePendingMessage,
    handleCancelStream,
    handleCreateNewSession,
    handleSelectSession,
    handleDeleteSession,
    handleToggleFavorite,
    handleRateMessage,
    handleUseFavoritePrompt,
  };
};

