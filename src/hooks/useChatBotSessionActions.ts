import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { toast } from 'sonner';
import { isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import {
  ChatFeedbackRating,
  ChatQueueStatus,
  ChatSessionSummary,
  Message,
} from '../types/chatbot';
import {
  AiChatSessionTitleFallback,
  normalizeStoredMessage,
} from './chatBotStorageAndHelpers';
import type { QueuedChatMessage } from './useChatBotStreamRunner';

// Matches the question length the AI feedback endpoint accepts.
export const CHAT_FEEDBACK_QUESTION_LIMIT = 2000;

export const findFeedbackQuestionForBotMessage = (
  messages: Message[],
  botMessageId: Message['id'],
  maxLength: number = CHAT_FEEDBACK_QUESTION_LIMIT,
): string | null => {
  const index = messages.findIndex((item) => item.id === botMessageId);
  const target = messages[index];
  if (!target || target.sender !== 'bot' || target.status !== 'COMPLETED' || target.feedbackRating) {
    return null;
  }

  const question = messages
    .slice(0, index)
    .reverse()
    .find((item) => item.sender === 'user')
    ?.text.trim();
  if (!question) {
    return null;
  }

  return question.slice(0, maxLength);
};

type LoadChatSessionsModuleFn = () => Promise<typeof import('../api/chatSessions')>;

type UseChatBotSessionActionsOptions = {
  viewerScope: ViewerQueryScope;
  isViewerStateReady: boolean;
  isLoggedIn: boolean;
  isProcessing: boolean;
  currentSessionId: number | null;
  currentSessionIdRef: MutableRefObject<number | null>;
  currentSessionTitleRef: MutableRefObject<string>;
  locallyCreatedSessionIdRef: MutableRefObject<number | null>;
  messagesRef: MutableRefObject<Message[]>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
  setCurrentSessionId: Dispatch<SetStateAction<number | null>>;
  setCurrentSessionTitle: Dispatch<SetStateAction<string>>;
  setIsLoadingMessages: Dispatch<SetStateAction<boolean>>;
  setMessageQueue: Dispatch<SetStateAction<QueuedChatMessage[]>>;
  setQueueStatus: Dispatch<SetStateAction<ChatQueueStatus | null>>;
  setSessionListVersion: Dispatch<SetStateAction<number>>;
  setFavoritesVersion: Dispatch<SetStateAction<number>>;
  abortActiveStream: () => boolean;
  clearStreamingBuffer: () => void;
  loadChatSessionsModule: LoadChatSessionsModuleFn;
};

export const useChatBotSessionActions = ({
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
}: UseChatBotSessionActionsOptions) => {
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

    const question = findFeedbackQuestionForBotMessage(messagesRef.current, message.id);
    if (!question) return;

    const target = messagesRef.current.find((item) => item.id === message.id);
    if (!target) return;

    const setRating = (next: ChatFeedbackRating | undefined) => setMessages((prev) => prev.map((item) => (
      item.id === target.id ? { ...item, feedbackRating: next } : item
    )));

    setRating(rating);
    try {
      const { submitChatFeedback } = await loadChatSessionsModule();
      if (!isViewerQueryScopeCurrent(scope)) return;
      await submitChatFeedback({
        question,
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

  return {
    ensureActiveSession,
    handleCreateNewSession,
    handleSelectSession,
    handleDeleteSession,
    handleToggleFavorite,
    handleRateMessage,
  };
};
