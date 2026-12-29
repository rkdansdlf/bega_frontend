import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';

import { ChatBotConversationSpinnerIcon as ChatBotSpinnerIcon } from './ChatBotConversationIcons';
import type { ChatQueueStatus, Message, ChatFeedbackRating } from '../../types/chatbot';

const ChatBotConversationPanel = lazy(() => import('./ChatBotConversationPanel'));

type TypingPhase = 1 | 2 | 3;

type TypingHintGroup = {
  category: string;
  weight: number;
  texts: string[];
};

type SelectedTypingHint = {
  category: string;
  text: string;
};

interface ChatBotConversationRuntimeProps {
  isPanelOpen: boolean;
  messages: Message[];
  isLoadingMessages: boolean;
  isTyping: boolean;
  isProcessing: boolean;
  rateLimitActive: boolean;
  rateLimitCountdown: number;
  rateLimitStage: number;
  queueStatus: ChatQueueStatus | null;
  pendingMessage: string;
  inputMessage: string;
  setInputMessage: (next: string) => void;
  messagesEndRef: RefObject<HTMLDivElement>;
  messagesContainerRef: RefObject<HTMLDivElement>;
  handleSendMessage: (event: FormEvent) => Promise<void> | void;
  handleRetrySend: () => Promise<void> | void;
  handleRestorePendingMessage: () => void;
  handleCancelStream: () => void;
  handleToggleFavorite: (message: Message) => Promise<void> | void;
  handleRateMessage?: (message: Message, rating: ChatFeedbackRating) => Promise<void> | void;
  onRequestClose: () => void;
}

type RateLimitCopy = {
  main: string;
  guide: string;
  buttonBase: string;
} | null;

const TYPING_PHASE_HINTS: Record<TypingPhase, TypingHintGroup[]> = {
  1: [
    { category: '상황형', weight: 5, texts: ['질문을 살펴보고 있어요.', '답변에 필요한 내용을 찾고 있어요.', '답변을 준비하고 있어요.'] },
    { category: '신뢰형', weight: 3, texts: ['관련 기록을 찾아보고 있어요.', '찾은 내용을 정리하고 있어요.'] },
    { category: '유머형', weight: 2, texts: ['타석에 들어서는 중이에요.', '타이밍을 맞추고 있어요.'] },
  ],
  2: [
    { category: '상황형', weight: 4, texts: ['답변이 조금 늦어지고 있어요.', '아직 답변을 만들고 있어요.', '조금만 더 기다려 주세요.'] },
    { category: '신뢰형', weight: 4, texts: ['답변할 내용을 확인하고 있어요.', '답변을 정리하고 있어요.'] },
    { category: '유머형', weight: 2, texts: ['풀카운트까지 왔네요. 조금만 기다려 주세요.', '생각보다 긴 승부네요.'] },
  ],
  3: [
    { category: '상황형', weight: 5, texts: ['답변이 평소보다 오래 걸리고 있어요.', '아직 처리 중이에요. 조금만 더 기다려 주세요.', '답변이 오면 바로 보여드릴게요.'] },
    { category: '신뢰형', weight: 4, texts: ['답변을 기다리고 있어요.', '오래 걸려서 죄송해요. 계속 처리하고 있어요.'] },
    { category: '유머형', weight: 1, texts: ['연장전에 들어갔어요. 조금만 더 기다려 주세요.'] },
  ],
};

const TYPING_HINT_REPEAT_HISTORY_COUNT = 2;
const TYPING_CHAR_INTERVAL_MS = 50;
const TYPING_RESTART_DELAY_MS = 700;
const TYPING_HINT_PHASE_2_DELAY_MS = 6000;
const TYPING_HINT_PHASE_3_DELAY_MS = 11000;
const TYPING_A11Y_TEXT_BY_PHASE: Record<TypingPhase, string> = {
  1: '챗봇이 답변을 준비하고 있습니다.',
  2: '요청량이 많아 응답 정확도 검토 중입니다.',
  3: '최종 정리를 마무리하고 있어요.',
};

const pickTypingHint = (
  phase: TypingPhase,
  recentHints: string[],
  previousCategory: string | null,
): SelectedTypingHint => {
  const phaseGroups = TYPING_PHASE_HINTS[phase] ?? TYPING_PHASE_HINTS[1];
  const weightedGroups = phaseGroups.map((group) => ({
    ...group,
    effectiveWeight: Math.max(group.weight - (group.category === previousCategory ? 1 : 0), 1),
  }));
  const totalWeight = weightedGroups.reduce((acc, group) => acc + group.effectiveWeight, 0);
  let seed = Math.random() * totalWeight;
  let selectedIndex = 0;

  for (const [index, group] of weightedGroups.entries()) {
    seed -= group.effectiveWeight;
    if (seed <= 0) {
      selectedIndex = index;
      break;
    }
  }

  const selectedGroup = phaseGroups[selectedIndex];
  const available = selectedGroup.texts.filter((text) => !recentHints.includes(text));
  if (available.length > 0) {
    return {
      category: selectedGroup.category,
      text: available[Math.floor(Math.random() * available.length)],
    };
  }

  const fallback = selectedGroup.texts[Math.floor(Math.random() * selectedGroup.texts.length)];
  return { category: selectedGroup.category, text: fallback };
};

export default function ChatBotConversationRuntime({
  isPanelOpen,
  messages,
  isLoadingMessages,
  isTyping,
  isProcessing,
  rateLimitActive,
  rateLimitCountdown,
  rateLimitStage,
  queueStatus,
  pendingMessage,
  inputMessage,
  setInputMessage,
  messagesEndRef,
  messagesContainerRef,
  handleSendMessage,
  handleRetrySend,
  handleRestorePendingMessage,
  handleCancelStream,
  handleToggleFavorite,
  handleRateMessage,
  onRequestClose,
}: ChatBotConversationRuntimeProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const recentTypingHintsRef = useRef<string[]>([]);
  const previousTypingCategoryRef = useRef<string | null>(null);

  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [expandedToolCalls, setExpandedToolCalls] = useState<Set<number>>(new Set());
  const [typingPhase, setTypingPhase] = useState<TypingPhase>(1);
  const [typingText, setTypingText] = useState('');

  const isRateLimited = rateLimitActive && rateLimitCountdown > 0;
  const isSendDisabled = isRateLimited || (!isProcessing && !inputMessage.trim());

  useEffect(() => {
    if (!isPanelOpen || isProcessing || !inputRef.current) {
      return;
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    return () => window.clearTimeout(focusTimer);
  }, [isPanelOpen, isProcessing]);

  useEffect(() => {
    if (!isTyping) {
      setTypingPhase(1);
      recentTypingHintsRef.current = [];
      previousTypingCategoryRef.current = null;
      setTypingText('');
      return;
    }

    setTypingPhase(1);
    const mediumDelayTimer = window.setTimeout(() => {
      setTypingPhase(2);
    }, TYPING_HINT_PHASE_2_DELAY_MS);
    const longDelayTimer = window.setTimeout(() => {
      setTypingPhase(3);
    }, TYPING_HINT_PHASE_3_DELAY_MS);

    return () => {
      window.clearTimeout(mediumDelayTimer);
      window.clearTimeout(longDelayTimer);
      setTypingPhase(1);
    };
  }, [isTyping]);

  useEffect(() => {
    if (!isTyping) {
      setTypingText('');
      return;
    }

    let typingInterval: number | null = null;
    let restartTimer: number | null = null;

    const clearTimers = () => {
      if (typingInterval) {
        window.clearInterval(typingInterval);
        typingInterval = null;
      }
      if (restartTimer) {
        window.clearTimeout(restartTimer);
        restartTimer = null;
      }
    };

    const startTyping = () => {
      clearTimers();
      const usedHints = recentTypingHintsRef.current.slice(-TYPING_HINT_REPEAT_HISTORY_COUNT);
      const selectedHint = pickTypingHint(typingPhase, usedHints, previousTypingCategoryRef.current);
      const message = selectedHint.text;
      recentTypingHintsRef.current = [...usedHints, message].slice(-TYPING_HINT_REPEAT_HISTORY_COUNT);
      previousTypingCategoryRef.current = selectedHint.category;
      let index = 0;
      setTypingText('');

      typingInterval = window.setInterval(() => {
        index += 1;
        const nextText = message.slice(0, index);
        setTypingText(nextText);

        if (index >= message.length) {
          clearTimers();
          restartTimer = window.setTimeout(() => {
            if (!isTyping) {
              return;
            }
            startTyping();
          }, TYPING_RESTART_DELAY_MS);
        }
      }, TYPING_CHAR_INTERVAL_MS);
    };

    startTyping();

    return () => {
      clearTimers();
    };
  }, [isTyping, typingPhase]);

  const toggleToolCalls = (index: number) => {
    setExpandedToolCalls((prev) => {
      const next = new Set(prev);
      next.has(index) ? next.delete(index) : next.add(index);
      return next;
    });
  };

  const handleCopyMessage = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // clipboard API not available
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  const handleConversationSubmit = (event: FormEvent) => {
    void handleSendMessage(event);
  };

  const handleFavoriteToggleClick = async (
    message: Message,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    event.stopPropagation();
    await handleToggleFavorite(message);
  };

  const rateLimitCopy: RateLimitCopy = (() => {
    if (!rateLimitActive) {
      return null;
    }

    if (rateLimitStage === 1) {
      return {
        main: '요청이 많아 지금은 답변할 수 없습니다.',
        guide: `약 ${rateLimitCountdown}초 후에 다시 질문할 수 있습니다. 작성한 내용은 그대로 남아 있습니다.`,
        buttonBase: '다시 시도',
      };
    }

    if (rateLimitStage === 2) {
      return {
        main: '아직 요청이 많아 답변할 수 없습니다.',
        guide: `${rateLimitCountdown}초 후에 다시 시도할 수 있습니다.`,
        buttonBase: '다시 시도',
      };
    }

    return {
      main: '요청이 계속 많아 답변할 수 없습니다.',
      guide: `${rateLimitCountdown}초 후에 다시 시도하거나 나중에 다시 질문해 주세요.`,
      buttonBase: '다시 시도',
    };
  })();

  const typingLiveText = TYPING_A11Y_TEXT_BY_PHASE[typingPhase];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense
        fallback={(
          <div className="flex h-full items-center justify-center text-body text-muted-foreground">
            <ChatBotSpinnerIcon className="mr-2 h-4 w-4 animate-spin" />
            탭을 불러오는 중입니다.
          </div>
        )}
      >
        <ChatBotConversationPanel
          messages={messages}
          isLoadingMessages={isLoadingMessages}
          isTyping={isTyping}
          typingText={typingText}
          typingLiveText={typingLiveText}
          expandedToolCalls={expandedToolCalls}
          copiedIndex={copiedIndex}
          messagesEndRef={messagesEndRef}
          messagesContainerRef={messagesContainerRef}
          inputRef={inputRef}
          inputMessage={inputMessage}
          isProcessing={isProcessing}
          isSendDisabled={isSendDisabled}
          rateLimitActive={rateLimitActive}
          rateLimitCountdown={rateLimitCountdown}
          queueStatus={queueStatus}
          pendingMessage={pendingMessage}
          rateLimitCopy={rateLimitCopy}
          setInputMessage={setInputMessage}
          onConversationSubmit={handleConversationSubmit}
          onInputKeyDown={handleInputKeyDown}
          onCopyMessage={handleCopyMessage}
          onToggleToolCalls={toggleToolCalls}
          onFavoriteToggle={handleFavoriteToggleClick}
          onRateMessage={handleRateMessage}
          onCancelStream={handleCancelStream}
          onRetrySend={() => {
            void handleRetrySend();
          }}
          onRestorePendingMessage={handleRestorePendingMessage}
          onNavigateToPrediction={() => {
            onRequestClose();
            window.setTimeout(() => {
              navigate('/prediction');
            }, 300);
          }}
        />
      </Suspense>
    </div>
  );
}
