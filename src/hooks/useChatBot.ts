import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuthSession } from '../store/authStore';
import { isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import {
  ChatFavoriteItem,
  ChatMeta,
  ChatMessageStatus,
  ChatSessionSummary,
  Message,
  StoredChatMessage,
  ChatFeedbackRating,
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

// Matches the question length the AI feedback endpoint accepts.
const CHAT_FEEDBACK_QUESTION_LIMIT = 2000;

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

  const loadSessionMessages = async (sessionId: number, title?: string) => {
    const scope = viewerScope;
    const isCurrentViewer = () => isViewerQueryScopeCurrent(scope);
    setIsLoadingMessages(true);
    try {
      const { getChatSessionMessages } = await loadChatSessionsModule();
      if (!isCurrentViewer()) return;
      const storedMessages = await getChatSessionMessages(sessionId);
      if (!isCurrentViewer()) return;
      setMessages(storedMessages.map(normalizeStoredMessage));
      currentSessionIdRef.current = sessionId;
      currentSessionTitleRef.current = title && title.trim().length > 0 ? title : AiChatSessionTitleFallback;
      setCurrentSessionId(sessionId);
      setCurrentSessionTitle(title && title.trim().length > 0 ? title : AiChatSessionTitleFallback);
      clearStreamingBuffer();
    } catch {
      if (isCurrentViewer()) toast.error('대화 내용을 불러오지 못했습니다.');
    } finally {
      if (isCurrentViewer()) setIsLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (!isProcessing && messageQueue.length > 0) {
      const [nextMessage, ...rest] = messageQueue;
      setMessageQueue(rest);
      setIsProcessing(true);
      void processMessage(nextMessage);
    }
  }, [messageQueue, isProcessing]);

  const ensureActiveSession = async (scope: ViewerQueryScope): Promise<ChatSessionSummary | null> => {
    if (!isViewerQueryScopeCurrent(scope)) return null;
    if (currentSessionIdRef.current !== null) {
      return {
        sessionId: currentSessionIdRef.current,
        title: currentSessionTitleRef.current,
        messageCount: 0,
        latestMessagePreview: null,
        createdAt: '',
        updatedAt: '',
        lastMessageAt: '',
      };
    }

    const { createChatSession } = await loadChatSessionsModule();
    if (!isViewerQueryScopeCurrent(scope)) return null;
    const created = await createChatSession();
    if (!isViewerQueryScopeCurrent(scope)) return null;
    currentSessionIdRef.current = created.sessionId;
    currentSessionTitleRef.current = created.title || AiChatSessionTitleFallback;
    locallyCreatedSessionIdRef.current = created.sessionId;
    setCurrentSessionId(created.sessionId);
    setCurrentSessionTitle(created.title || AiChatSessionTitleFallback);
    setMessages([]);
    clearStreamingBuffer();
    setSessionListVersion((prev) => prev + 1);
    return created;
  };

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
      setInputMessage('');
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

  const handleCreateNewSession = async () => {
    const scope = viewerScope;
    if (!isViewerStateReady || !isLoggedIn || scope.viewerId === null) return null;
    if (isProcessing) {
      abortActiveStream();
    }
    setMessageQueue([]);
    setQueueStatus(null);
    try {
      const { createChatSession } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return null;
      const session = await createChatSession();
      if (!isViewerQueryScopeCurrent(scope)) return null;
      currentSessionIdRef.current = session.sessionId;
      currentSessionTitleRef.current = session.title || AiChatSessionTitleFallback;
      setCurrentSessionId(session.sessionId);
      setCurrentSessionTitle(session.title || AiChatSessionTitleFallback);
      setMessages([]);
      clearStreamingBuffer();
      setSessionListVersion((prev) => prev + 1);
      return session;
    } catch {
      if (!isViewerQueryScopeCurrent(scope)) return null;
      toast.error('새 대화를 시작하지 못했습니다.');
      return null;
    }
  };

  const handleSelectSession = async (sessionId: number, title?: string) => {
    if (!isViewerStateReady || !isLoggedIn) return;
    if (sessionId === currentSessionIdRef.current) return;
    if (isProcessing) {
      abortActiveStream();
    }
    setMessageQueue([]);
    setQueueStatus(null);
    await loadSessionMessages(sessionId, title);
  };

  const handleDeleteSession = async (sessionId: number) => {
    const scope = viewerScope;
    if (!isViewerStateReady || !isLoggedIn || scope.viewerId === null) return false;
    if (isProcessing && sessionId === currentSessionId) {
      abortActiveStream();
    }

    try {
      const { deleteChatSession } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return false;
      await deleteChatSession(sessionId);
      if (!isViewerQueryScopeCurrent(scope)) return false;
      if (sessionId === currentSessionIdRef.current) {
        currentSessionIdRef.current = null;
        currentSessionTitleRef.current = AiChatSessionTitleFallback;
        setCurrentSessionId(null);
        setCurrentSessionTitle(AiChatSessionTitleFallback);
        setMessages([]);
        clearStreamingBuffer();
      }
      setSessionListVersion((prev) => prev + 1);
      setFavoritesVersion((prev) => prev + 1);
      return true;
    } catch {
      if (!isViewerQueryScopeCurrent(scope)) return false;
      toast.error('대화를 삭제하지 못했습니다.');
      return false;
    }
  };

  const handleToggleFavorite = async (message: Message) => {
    const scope = viewerScope;
    if (!isViewerStateReady || scope.viewerId === null) return;
    if (!message.serverId || message.sender !== 'bot' || message.status !== 'COMPLETED') {
      return;
    }

    try {
      if (message.favorite) {
        const { removeChatFavorite } = await loadChatSessionsModule();
        if (!isViewerQueryScopeCurrent(scope)) return;
        await removeChatFavorite(message.serverId);
        if (!isViewerQueryScopeCurrent(scope)) return;
        setMessages((prev) => prev.map((item) => (
          item.serverId === message.serverId ? { ...item, favorite: false } : item
        )));
        setFavoritesVersion((prev) => prev + 1);
        return;
      }

      const { addChatFavorite } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return;
      await addChatFavorite(message.serverId);
      if (!isViewerQueryScopeCurrent(scope)) return;
      setMessages((prev) => prev.map((item) => (
        item.serverId === message.serverId ? { ...item, favorite: true } : item
      )));
      setFavoritesVersion((prev) => prev + 1);
    } catch {
      if (!isViewerQueryScopeCurrent(scope)) return;
      toast.error('즐겨찾기를 변경하지 못했습니다.');
    }
  };

  const handleRateMessage = async (message: Message, rating: ChatFeedbackRating) => {
    const scope = viewerScope;
    if (!isViewerStateReady || scope.viewerId === null) return;

    const current = messagesRef.current;
    const index = current.findIndex((item) => item.id === message.id);
    const target = current[index];
    if (!target || target.sender !== 'bot' || target.status !== 'COMPLETED' || target.feedbackRating) return;

    const question = current.slice(0, index).reverse().find((item) => item.sender === 'user')?.text.trim();
    if (!question) return;

    const setRating = (next: ChatFeedbackRating | undefined) => setMessages((prev) => prev.map((item) => (
      item.id === target.id ? { ...item, feedbackRating: next } : item
    )));

    setRating(rating);
    try {
      const { submitChatFeedback } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return;
      await submitChatFeedback({
        question: question.slice(0, CHAT_FEEDBACK_QUESTION_LIMIT),
        rating,
        answer_key: target.answerKey,
        fingerprint: target.fingerprint,
      });
    } catch {
      if (!isViewerQueryScopeCurrent(scope)) return;
      setRating(undefined);
      toast.error('평가를 보내지 못했습니다.');
    }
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

