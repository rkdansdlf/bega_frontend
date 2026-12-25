import { createElement, type FormEvent } from 'react';
import type { CoachAnalyzeResponse, CoachRiskItem } from '../../api/coach';
import type { Game as PredictionGame } from '../../types/prediction';
import type {
  ChatFavoriteItem,
  ChatQueueStatus,
  ChatSessionSummary,
  Message,
} from '../../types/chatbot';
import { MANUAL_BASEBALL_DATA_REQUIRED_CODE } from '../../utils/manualBaseballDataContract';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
} from './shared';

const COACH_BRIEFING_COMPONENT_ID = 'src/components/chatbot/CoachBriefing.tsx#CoachBriefing';

const COACH_ANALYSIS_DIALOG_INTERACTION_EVENT = 'visual-qa:coach-analysis-dialog-interaction';

const COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT = 'visual-qa:coach-analysis-result-runtime-interaction';

const CHATBOT_SESSION_INTERACTION_EVENT = 'visual-qa:chatbot-session-interaction';

const resolveCoachAnalysisDialogAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const isDirectRuntime = context.componentId === 'src/components/chatbot/CoachAnalysisDialogRuntime.tsx#CoachAnalysisDialogRuntime';
  if (!isDirectRuntime && context.componentId !== 'src/components/chatbot/CoachAnalysisDialog.tsx#CoachAnalysisDialog') {
    throw new Error('coach-analysis.dialog only supports CoachAnalysisDialog and CoachAnalysisDialogRuntime');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 CoachAnalysisDialog state: ${data}:${theme}:${target}`);
  }
  const expectedClickTarget = isDirectRuntime ? 'close' : 'trigger';
  if (interaction === 'click' && (!canonicalInteraction || target !== expectedClickTarget)) {
    throw new Error(`지원하지 않는 CoachAnalysisDialog state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const fixture = {
    ...(isDirectRuntime
      ? {
        isOpen: true,
        onRequestClose: () => emitVisualQaInteraction(COACH_ANALYSIS_DIALOG_INTERACTION_EVENT, { value: 'close' }),
      }
      : {
        defaultOpen: interaction === 'default',
      }),
    gameStatusBucket: 'CANCELLED',
    initialTeam: data === 'empty'
      ? undefined
      : data === 'long-korean'
        ? '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 구단 이름'
        : data === 'unbroken-token'
          ? `TEAM_${'UNBROKEN'.repeat(18)}`
          : 'LG',
    homeTeamId: data === 'maximum-supported' ? 'LG' : undefined,
    awayTeamId: data === 'maximum-supported' ? 'KT' : undefined,
    homeScore: data === 'maximum-supported' ? 999999999 : null,
    awayScore: data === 'maximum-supported' ? 888888888 : null,
    gameId: data === 'unbroken-token' ? `GAME_${'X'.repeat(180)}` : `visual-qa-coach-${data}`,
    initialHomeRank: data === 'maximum-supported' ? 999 : null,
    initialAwayRank: data === 'maximum-supported' ? 888 : null,
    initialWinProbabilityHome: data === 'maximum-supported' ? 99 : null,
    initialSupportedFactCount: data === 'maximum-supported' ? 999999999 : 0,
    initialUsedEvidence: data === 'long-korean'
      ? ['모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 근거 문장'.repeat(3)]
      : undefined,
    initialFreshnessLabel: data === 'unbroken-token'
      ? `FRESH_${'U'.repeat(80)}`
      : data === 'empty'
        ? null
        : '방금 갱신',
    ...(isDirectRuntime
      ? {}
      : {
        trigger: createElement('button', {
          type: 'button',
          'data-testid': 'visual-qa-coach-analysis-trigger',
          onClick: () => emitVisualQaInteraction(COACH_ANALYSIS_DIALOG_INTERACTION_EVENT, { value: 'trigger' }),
          className: 'rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold text-white',
        }, 'AI 코치 상세 분석'),
      }),
  };

  return {
    props: fixture,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: COACH_ANALYSIS_DIALOG_INTERACTION_EVENT,
      testId: 'visual-qa-coach-analysis-dialog-interaction',
    }),
    captureSelector: '[data-testid="coach-analysis-dialog"]',
    surfaceClassName: 'block min-h-[720px] w-full max-w-[1080px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveCoachAnalysisResultRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    loading: 'loading',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
    'error-503': 'error-503',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    retry: 'retry',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalRetry = data === 'error-503' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 CoachAnalysisDialogResultRuntime state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'retry' && (!canonicalRetry || target !== 'retry')) {
    throw new Error(`지원하지 않는 CoachAnalysisDialogResultRuntime state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const longCopy = data === 'long-korean'
    ? '모바일 화면에서도 근거와 승부처 설명이 자연스럽게 여러 줄로 표시되어야 하는 긴 코치 분석 결과입니다.'.repeat(4)
    : data === 'unbroken-token'
      ? `ANALYSIS_${'UNBROKEN'.repeat(28)}`
      : '확인된 경기 정보 안에서 홈팀 기준의 승부처를 정리했습니다.';
  const metricValue = data === 'maximum-supported' ? '999999999.999' : '0.842';
  const result: CoachAnalyzeResponse | null = data === 'loading'
    ? null
    : data === 'error-503'
      ? { error: '분석 결과를 불러오지 못했습니다.', game_status_bucket: 'COMPLETED' }
      : {
        data: {
          dashboard: {
            headline: data === 'long-korean' ? longCopy : '홈팀 승부처 리포트',
            context: longCopy,
            sentiment: data === 'unbroken-token' ? 'neutral' : 'positive',
            stats: [
              { label: '최근 흐름', value: metricValue, status: 'good', trend: 'up', is_critical: false },
              { label: '불펜 운영', value: data === 'maximum-supported' ? '888888888.888' : '0.618', status: 'warning', trend: 'neutral', is_critical: true },
            ],
          },
          metrics: [
            {
              category: '흐름',
              name: '최근 흐름',
              value: metricValue,
              description: longCopy,
              risk_level: data === 'maximum-supported' ? 0 : 2,
              trend: 'up',
            },
            {
              category: '불펜',
              name: '불펜 운영',
              value: data === 'maximum-supported' ? '888888888.888' : '0.618',
              description: '후반 운영 여력을 확인하는 지표입니다.',
              risk_level: 1,
              trend: 'neutral',
            },
          ],
          detailed_analysis: longCopy,
          coach_note: '초반 선발 매치업과 후반 불펜 운영을 함께 확인하세요.',
          analysis_summary: longCopy,
          verdict: '홈팀 기준으로 초반 흐름을 지키는 운영이 중요합니다.',
          strengths: ['최근 흐름이 안정적입니다.', longCopy],
          weaknesses: ['후반 운영 변동성을 확인해야 합니다.'],
          risks: [{
            area: '불펜',
            level: 1,
            description: '후반 이닝의 운영 여력이 승부에 영향을 줄 수 있습니다.',
            inning_label: '7회 이후',
            inning_start: 7,
            inning_end: 9,
            impact: '후반 리드 유지',
            impact_to: 'home',
          } satisfies CoachRiskItem],
          why_it_matters: ['확인된 수치를 경기 운영 의미로 연결합니다.'],
          swing_factors: ['선발 투수의 초반 제구'],
          watch_points: ['7회 이후 불펜 교체 타이밍'],
          uncertainty: data === 'long-korean' ? [longCopy] : ['라인업 확정 여부'],
          game_status_bucket: 'COMPLETED',
        },
        request_mode: 'manual_detail',
        analysis_type: 'game_review',
        generation_mode: 'deterministic_review',
        data_quality: data === 'long-korean' ? 'partial' : 'grounded',
        supported_fact_count: data === 'maximum-supported' ? 999999999 : 8,
        used_evidence: ['내부 경기 요약', '내부 팀 지표'],
        grounding_warnings: data === 'long-korean' ? ['일부 근거가 부족해 보수적으로 해석합니다.'] : [],
        grounding_reasons: data === 'long-korean' ? ['missing_summary'] : [],
        game_status_bucket: 'COMPLETED',
        win_probability_home: data === 'maximum-supported' ? 99.9 : 62.5,
      };

  return {
    props: {
      loading: data === 'loading',
      analysisStep: data === 'loading' ? '로컬 fixture 결과를 준비하는 중입니다.' : '',
      result,
      isPastGame: data !== 'loading',
      isFutureGame: false,
      gameStatusBucket: 'COMPLETED',
      errorAction: null,
      onLoginAction: () => {},
      onRetry: () => emitVisualQaInteraction(COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT, { value: 'retry' }),
      loadingFallbackMessage: '분석 결과를 준비하는 중입니다.',
      homeTeamId: 'LG',
      awayTeamId: 'KT',
      homeScore: data === 'maximum-supported' ? 999999999 : 4,
      awayScore: data === 'maximum-supported' ? 888888888 : 2,
      initialHomeRank: data === 'maximum-supported' ? 999 : 2,
      initialAwayRank: data === 'maximum-supported' ? 888 : 5,
      initialWinProbabilityHome: data === 'maximum-supported' ? 99.9 : 62.5,
      initialDataQuality: data === 'long-korean' ? 'partial' : 'grounded',
      initialSupportedFactCount: data === 'maximum-supported' ? 999999999 : 8,
      initialUsedEvidence: ['내부 경기 요약', '내부 팀 지표'],
      initialGroundingWarnings: data === 'long-korean' ? ['일부 근거가 부족해 보수적으로 해석합니다.'] : [],
      initialGroundingReasons: data === 'long-korean' ? ['missing_summary'] : [],
      initialFreshnessLabel: data === 'unbroken-token' ? `FRESH_${'U'.repeat(80)}` : '방금 갱신',
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-coach-analysis-result-runtime-interaction',
    }),
    captureSelector: '[data-testid^="coach-analysis-result-"]',
    surfaceClassName: 'block min-h-[420px] w-full max-w-[1080px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

export const chatbotStateAdapters: Record<string, ComponentStateAdapter> = {
  'chatbot.floating-button': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const className = resolveDeclaredVariant(context, 'placement', {
      'mate-raised': 'right-4 bottom-[calc(var(--mobile-content-safe-bottom)+2.25rem)]',
      regular: 'right-4 bottom-[var(--mobile-content-safe-bottom)]',
    });
    const compactOnMobile = resolveDeclaredVariant(context, 'size', {
      compact: true,
      large: false,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        ariaLabel: '챗봇 열기',
        className,
        compactOnMobile,
        onClick: () => {},
        testId: 'visual-qa-chatbot-floating-button',
      },
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.conversation-panel': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotConversationPanel.tsx#ChatBotConversationPanel') {
      throw new Error('chatbot.conversation-panel only supports ChatBotConversationPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.conversation-panel only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.conversation-panel only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      submitting: 'submitting',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTarget = {
      input: 'input',
      submitting: 'cancel',
      retry: 'rate-limit-retry',
    }[interaction];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.conversation-panel default state does not accept interaction targets');
    }
    if (interaction !== 'default' && context.interactionTargetId !== expectedTarget) {
      throw new Error(`chatbot.conversation-panel expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage = {
      id: 'visual-qa-chat-user',
      text: data === 'long-korean'
        ? '모바일 화면에서도 입력 문장이 컨트롤 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user' as const,
      timestamp,
    };
    const botMessage = {
      id: 'visual-qa-chat-bot',
      serverId: 1,
      text: data === 'long-korean'
        ? '모바일 화면에서도 긴 한국어 답변과 도구 상태가 말풍선과 패널 경계를 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 이 문장은 실제 전송 없이 레이아웃만 검증하기 위한 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot' as const,
      status: 'COMPLETED' as const,
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: data === 'populated',
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const isProcessing = interaction === 'submitting';
    const rateLimitActive = data === 'error-429' || interaction === 'retry';
    const queueStatus = data === 'request-pending'
      ? {
          state: 'queued' as const,
          queuePosition: 2,
          estimatedWaitTime: 8,
          rpmLimit: 10,
        }
      : null;

    return {
      props: {
        messages,
        isLoadingMessages: data === 'loading',
        isTyping: data === 'request-pending' || isProcessing,
        typingText: '답변을 준비하고 있습니다',
        typingLiveText: '답변을 준비하고 있습니다.',
        expandedToolCalls: new Set<number>(),
        copiedIndex: null,
        messagesEndRef: { current: null },
        messagesContainerRef: { current: null },
        inputRef: { current: null },
        inputMessage: interaction === 'input' || isProcessing ? '추가로 확인해줘' : '',
        isProcessing,
        isSendDisabled: isProcessing || rateLimitActive,
        rateLimitActive,
        rateLimitCountdown: 0,
        queueStatus,
        pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
        rateLimitCopy: rateLimitActive
          ? {
              main: '잠시 후 다시 시도해주세요.',
              guide: '입력한 메시지는 안전하게 보관됩니다.',
              buttonBase: '재시도',
            }
          : null,
        setInputMessage: () => {},
        onConversationSubmit: () => {},
        onInputKeyDown: () => {},
        onCopyMessage: () => {},
        onToggleToolCalls: () => {},
        onFavoriteToggle: () => {},
        onCancelStream: () => {},
        onRetrySend: () => {},
        onRestorePendingMessage: () => {},
        onNavigateToPrediction: () => {},
      },
      captureSelector: '[role="log"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.conversation-runtime': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotConversationRuntime.tsx#ChatBotConversationRuntime') {
      throw new Error('chatbot.conversation-runtime only supports ChatBotConversationRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.conversation-runtime only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.conversation-runtime only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      submitting: 'submitting',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTarget = {
      input: 'input',
      submitting: 'cancel',
      retry: 'rate-limit-retry',
    }[interaction];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.conversation-runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && context.interactionTargetId !== expectedTarget) {
      throw new Error(`chatbot.conversation-runtime expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage: Message = {
      id: 'visual-qa-runtime-user',
      text: data === 'long-korean'
        ? '모바일 화면에서도 입력 문장이 컨트롤 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user',
      timestamp,
    };
    const botMessage: Message = {
      id: 'visual-qa-runtime-bot',
      serverId: 2,
      text: data === 'long-korean'
        ? '모바일 화면에서도 긴 한국어 답변이 말풍선과 패널 경계를 벗어나지 않아야 합니다. 실제 전송 없이 런타임 연결만 검증하기 위한 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot',
      status: 'COMPLETED',
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: true,
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const isProcessing = interaction === 'submitting';
    const rateLimitActive = data === 'error-429' || interaction === 'retry';
    const queueStatus: ChatQueueStatus | null = data === 'request-pending'
      ? {
          state: 'queued',
          queuePosition: 2,
          estimatedWaitTime: 8,
          rpmLimit: 10,
        }
      : null;

    return {
      props: {
        isPanelOpen: true,
        messages,
        isLoadingMessages: data === 'loading',
        isTyping: data === 'request-pending' || isProcessing,
        isProcessing,
        rateLimitActive,
        rateLimitCountdown: 0,
        rateLimitStage: 1,
        queueStatus,
        pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
        inputMessage: interaction === 'input' || isProcessing ? '추가로 확인해줘' : rateLimitActive ? '다시 확인해줘' : '',
        setInputMessage: () => {},
        messagesEndRef: { current: null },
        messagesContainerRef: { current: null },
        handleSendMessage: async () => {},
        handleRetrySend: async () => {},
        handleRestorePendingMessage: () => {},
        handleCancelStream: () => {},
        handleToggleFavorite: async () => {},
        onRequestClose: () => {},
      },
      captureSelector: '[role="log"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.session': (context) => {
    if (![
      'src/components/chatbot/ChatBotSessionRuntime.tsx#ChatBotSessionRuntime',
      'src/components/chatbot/ChatBotSessionStateRuntime.tsx#ChatBotSessionStateRuntime',
      'src/components/chatbot/ChatBotAuthenticatedPanel.tsx#ChatBotAuthenticatedPanel',
    ].includes(context.componentId)) {
      throw new Error('chatbot.session only supports ChatBotAuthenticatedPanel, ChatBotSessionRuntime, and ChatBotSessionStateRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('chatbot.session only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['tab', 'theme'].includes(key))) {
      throw new Error('chatbot.session only supports tab and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    requireStateValue(context, 'permissions', 'user');
    requireStateValue(context, 'system', 'online');
    const tab = resolveDeclaredVariant<'conversation' | 'favorites' | 'history'>(context, 'tab', {
      conversation: 'conversation',
      favorites: 'favorites',
      history: 'history',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const hasSavedItems = data === 'populated' || data === 'long-korean';
    const targetIds = new Set<string>(['close', 'tab-conversation', 'tab-history', 'tab-favorites']);
    if (tab === 'conversation') {
      targetIds.add('conversation-input');
      if (data === 'request-pending') targetIds.add('cancel');
      if (data === 'error-429') targetIds.add('retry');
      if (['populated', 'long-korean'].includes(data)) targetIds.add('send');
    }
    if (tab === 'history') {
      targetIds.add('new-session');
      if (hasSavedItems) {
        targetIds.add('history-session-open');
        targetIds.add('history-session-delete');
      }
    }
    if (tab === 'favorites' && hasSavedItems) {
      targetIds.add('favorite-copy');
      targetIds.add('favorite-reask');
      targetIds.add('favorite-open-session');
    }

    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.session default state does not accept interaction targets');
    }
    if (interaction === 'input' && tab !== 'conversation') {
      throw new Error('chatbot.session input state requires the conversation tab');
    }
    if (interaction !== 'default' && !targetIds.has(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.session expected one of ${Array.from(targetIds).join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage: Message = {
      id: 'visual-qa-session-user',
      text: data === 'long-korean'
        ? '모바일 챗봇 세션에서 긴 한국어 입력이 화면 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user',
      timestamp,
    };
    const botMessage: Message = {
      id: 'visual-qa-session-bot',
      serverId: 41,
      text: data === 'long-korean'
        ? '모바일 챗봇 세션의 긴 한국어 응답과 탭 전환 상태가 패널 경계를 넘지 않고 자연스럽게 표시되는지 확인하는 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot',
      status: 'COMPLETED',
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: true,
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const session: ChatSessionSummary = {
      sessionId: 21,
      title: data === 'long-korean' ? '모바일 화면에서도 길게 표시되는 대화 세션 제목' : '오늘 경기 흐름 정리',
      messageCount: 4,
      latestMessagePreview: data === 'long-korean'
        ? '모바일 화면에서 긴 최근 메시지 미리보기가 카드 안에서 자연스럽게 줄바꿈되는지 확인합니다.'
        : '최근 경기 흐름을 정리했습니다.',
      createdAt: '2026-09-19T10:00:00+09:00',
      updatedAt: '2026-09-19T11:20:00+09:00',
      lastMessageAt: '2026-09-19T11:20:00+09:00',
    };
    const favorite: ChatFavoriteItem = {
      messageId: 301,
      sessionId: session.sessionId,
      sessionTitle: session.title,
      content: botMessage.text,
      prompt: '오늘 경기 흐름 알려줘',
      favoritedAt: '2026-09-19T11:30:00+09:00',
      messageCreatedAt: '2026-09-19T11:20:00+09:00',
    };
    const sessions = hasSavedItems ? [session] : [];
    const favorites = hasSavedItems ? [favorite] : [];
    const isProcessing = data === 'request-pending';
    const rateLimitActive = data === 'error-429';
    const queueStatus: ChatQueueStatus | null = isProcessing
      ? { state: 'queued', queuePosition: 2, estimatedWaitTime: 8, rpmLimit: 10 }
      : null;
    const inputValue = data === 'error-429'
      ? '다시 확인해줘'
      : data === 'request-pending'
        ? '응답을 기다리는 중'
        : data === 'empty'
          ? ''
          : '오늘 경기 흐름 알려줘';
    const eventValue = context.interactionTargetId ?? 'interaction';

    return {
      props: {
        isOpen: true,
        isClosing: false,
        isMobile: false,
        onRequestClose: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'close' }),
        visualQaStateOverride: {
          activeTab: tab,
          currentSessionId: hasSavedItems ? session.sessionId : null,
          currentSessionTitle: hasSavedItems ? session.title : '새 대화',
          messages,
          inputMessage: inputValue,
          isTyping: isProcessing,
          isProcessing,
          rateLimitActive,
          rateLimitCountdown: 0,
          rateLimitStage: 1,
          queueStatus,
          pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
          isLoadingMessages: data === 'loading',
          sessionListVersion: 1,
          favoritesVersion: 1,
          hasOpenedHistoryTab: tab === 'history',
          hasOpenedFavoritesTab: tab === 'favorites',
          handleSendMessage: (event: FormEvent) => {
            event.preventDefault();
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: eventValue });
          },
          handleRetrySend: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'retry' }),
          handleRestorePendingMessage: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'restore-pending' }),
          handleCancelStream: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'cancel' }),
          handleCreateNewSession: () => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'new-session' });
            return session;
          },
          handleSelectSession: (sessionId: number) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'open-session', sessionId });
          },
          handleDeleteSession: (sessionId: number) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'delete-session', sessionId });
            return true;
          },
          handleToggleFavorite: async () => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'favorite-toggle' });
          },
          handleUseFavoritePrompt: (selectedFavorite: ChatFavoriteItem) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'favorite-reask', messageId: selectedFavorite.messageId });
          },
          historyStateOverride: {
            sessions,
            isLoadingSessions: data === 'loading',
          },
          favoritesStateOverride: {
            favorites,
            isLoadingFavorites: data === 'loading',
          },
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHATBOT_SESSION_INTERACTION_EVENT,
        testId: 'visual-qa-chatbot-session-interaction',
      }),
      captureSelector: '[data-testid="chatbot-session-state"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-chatbot-session@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.wrapper': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBot.tsx#ChatBot') {
      throw new Error('chatbot.wrapper only supports ChatBot');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.wrapper only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'visibility'].includes(key))) {
      throw new Error('chatbot.wrapper only supports theme and visibility variants');
    }
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValue(context, 'permissions', 'anonymous');
    requireStateValue(context, 'interactions', 'default');
    const visibility = resolveDeclaredVariant<'closed' | 'open'>(context, 'visibility', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        autoOpen: visibility === 'open',
        onClosed: () => {},
      },
      captureSelector: visibility === 'open'
        ? '[data-testid="chatbot-panel"]'
        : '[data-testid="chatbot-launcher"]',
      initialPathname: '/home',
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'coach-analysis.dialog': (context) => resolveCoachAnalysisDialogAdapter(context),
  'coach-analysis.result-runtime': (context) => resolveCoachAnalysisResultRuntimeAdapter(context),
  'coach-briefing': (context) => {
    if (context.componentId !== COACH_BRIEFING_COMPONENT_ID) {
      throw new Error('coach-briefing only supports CoachBriefing');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('coach-briefing only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('coach-briefing only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    requireStateValue(context, 'interactions', 'default');
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const game = data === 'empty'
      ? null
      : {
        gameId: `visual-qa-coach-briefing-${data}`,
        gameDate: '2099-05-01',
        homeTeam: 'LG',
        awayTeam: 'KT',
        stadium: data === 'long-korean'
          ? '서울특별시 종합운동장 야구장 공식 경기 브리핑 문구 줄바꿈 확인용 긴 구장 이름'
          : data === 'unbroken-token'
            ? `STADIUM_${'UNBROKEN'.repeat(24)}`
            : '잠실야구장',
        startTime: '18:30',
        homeScore: data === 'maximum-supported' ? 999999999 : null,
        awayScore: data === 'maximum-supported' ? 888888888 : null,
        gameStatus: 'SCHEDULED',
        seasonId: 2099,
        leagueType: 'REGULAR',
        winProbability: data === 'maximum-supported' ? { home: 99, away: 1 } : undefined,
      } satisfies PredictionGame;

    return {
      props: {
        game,
        gameDetail: game
          ? {
            gameId: game.gameId,
            gameDate: game.gameDate,
            homeTeam: game.homeTeam,
            awayTeam: game.awayTeam,
            homeScore: game.homeScore,
            awayScore: game.awayScore,
            gameStatus: game.gameStatus,
          }
          : null,
        seasonContext: game
          ? {
            home: { rank: 1, gamesBehind: 0, remainingGames: 12 },
            away: { rank: 4, gamesBehind: 3.5, remainingGames: 12 },
            canCallAI: false,
          }
          : undefined,
        isPastGame: false,
        isFutureGame: true,
        isLoggedIn: permission === 'user',
        isAuthLoading: system === 'loading',
        autoEnabled: false,
        requestMode: 'manual_detail',
        analysisType: 'game_preview',
        forceManual: true,
      },
      captureSelector: '[data-testid="coach-briefing-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'chatbot.favorites-tab': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotFavoritesTab.tsx#ChatBotFavoritesTab') {
      throw new Error('chatbot.favorites-tab only supports ChatBotFavoritesTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.favorites-tab only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.favorites-tab only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.favorites-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && !['copy', 'reask', 'open-session'].includes(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.favorites-tab expected a favorite action target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const favorite: ChatFavoriteItem = {
      messageId: 301,
      sessionId: 21,
      sessionTitle: data === 'long-korean' ? '모바일 화면에서 길게 표시되는 저장 대화 제목' : '오늘 경기 흐름 정리',
      content: data === 'long-korean'
        ? '모바일 화면에서도 저장한 답변의 긴 한국어 문장이 카드와 버튼 영역을 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
        : '최근 경기 흐름을 정리한 로컬 즐겨찾기 답변입니다.',
      prompt: data === 'long-korean' ? '모바일 화면에서 저장 답변을 안전하게 확인하는 방법' : '오늘 경기 흐름 알려줘',
      favoritedAt: '2026-09-19T11:30:00+09:00',
      messageCreatedAt: '2026-09-19T11:20:00+09:00',
    };
    const favorites = data === 'populated' || data === 'long-korean' ? [favorite] : [];
    return {
      props: {
        refreshKey: 1,
        onCopyMessage: () => {},
        onReaskFavorite: () => {},
        onOpenFavoriteSession: () => {},
        visualQaStateOverride: {
          favorites,
          isLoadingFavorites: data === 'loading',
        },
      },
      captureSelector: '[data-testid="chatbot-favorites-tab"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'chatbot.history-tab': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotHistoryTab.tsx#ChatBotHistoryTab') {
      throw new Error('chatbot.history-tab only supports ChatBotHistoryTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.history-tab only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.history-tab only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.history-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'new-session') {
      throw new Error(`chatbot.history-tab expected new-session target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const session: ChatSessionSummary = {
      sessionId: 21,
      title: data === 'long-korean' ? '모바일 화면에서도 길게 표시되는 대화 세션 제목' : '오늘 경기 흐름 정리',
      messageCount: 4,
      latestMessagePreview: data === 'long-korean'
        ? '모바일 화면에서 긴 최근 메시지 미리보기가 카드 안에서 자연스럽게 줄바꿈되는지 확인합니다.'
        : '최근 경기 흐름을 정리했습니다.',
      createdAt: '2026-09-19T10:00:00+09:00',
      updatedAt: '2026-09-19T11:20:00+09:00',
      lastMessageAt: '2026-09-19T11:20:00+09:00',
    };
    const sessions = data === 'populated' || data === 'long-korean' ? [session] : [];
    return {
      props: {
        currentSessionId: data === 'populated' ? session.sessionId : null,
        refreshKey: 1,
        onCreateNewSession: async () => null,
        onOpenSession: () => {},
        onDeleteSession: () => false,
        visualQaStateOverride: {
          sessions,
          isLoadingSessions: data === 'loading',
        },
      },
      captureSelector: '[data-testid="chatbot-history-tab"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'chatbot.runtime': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotRuntime.tsx#ChatBotRuntime') {
      throw new Error('chatbot.runtime only supports ChatBotRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.runtime only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'visibility'].includes(key))) {
      throw new Error('chatbot.runtime only supports theme and visibility variants');
    }

    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      cta: 'cta',
    });
    const visibility = resolveDeclaredVariant<'closed' | 'open'>(context, 'visibility', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTargets = interaction === 'cta'
      ? [visibility === 'open' ? 'login-cta' : 'launcher']
      : [visibility === 'open' ? 'close' : 'launcher'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !expectedTargets.includes(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.runtime expected ${expectedTargets.join(' or ')} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    return {
      props: {
        autoOpen: visibility === 'open',
        onClosed: () => {},
      },
      captureSelector: visibility === 'open'
        ? '[data-testid="chatbot-panel"]'
        : '[data-testid="chatbot-launcher"]',
      initialPathname: '/home',
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'coach.briefing-content-card-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/chatbot/CoachBriefingContentCardRuntime.tsx#CoachBriefingContentCardRuntime',
    'coach.briefing-content-card-runtime',
    'coach-briefing-content-card-runtime-fallback',
    'coach-briefing-content-card-runtime-probe',
    '코치 브리핑을 준비하고 있습니다.',
    'CoachBriefingContentCardRuntime 위임 경계가 준비되었습니다.',
  ),
  'coach.briefing-content-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/chatbot/CoachBriefingContentRuntime.tsx#CoachBriefingContentRuntime',
    'coach.briefing-content-runtime',
    'coach-briefing-content-runtime-fallback',
    'coach-briefing-content-runtime-probe',
    '코치 브리핑 화면을 준비하고 있습니다.',
    'CoachBriefingContentRuntime 위임 경계가 준비되었습니다.',
  ),
  'coach-analysis.launcher': (context) => {
    if (context.componentId !== 'src/components/chatbot/CoachAnalysisDialogLauncher.tsx#CoachAnalysisDialogLauncher') {
      throw new Error('coach-analysis.launcher only supports CoachAnalysisDialogLauncher');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('coach-analysis.launcher only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('coach-analysis.launcher only supports its theme variant');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('coach-analysis.launcher default state does not accept interaction targets');
    }
    if (interaction === 'click' && targetId !== 'open') {
      throw new Error(`coach-analysis.launcher expected open target, received ${targetId ?? '<missing>'}`);
    }
    const longCopy = data === 'long-korean'
      ? '모바일 화면에서도 AI 코치 상세 분석 버튼과 경기 메타데이터가 자연스럽게 줄바꿈되어야 합니다.'
      : data === 'unbroken-token'
        ? `COACH-${'X'.repeat(180)}`
        : null;
    return {
      props: {
        buttonLabel: longCopy || (data === 'maximum-supported' ? '경기 상세 분석 결과 확인하기' : 'AI 코치 분석 보기'),
        initialTeam: 'LG',
        homeTeamId: data === 'unbroken-token' ? `HOME-${'Y'.repeat(40)}` : 'LG',
        awayTeamId: data === 'unbroken-token' ? `AWAY-${'Z'.repeat(40)}` : 'KT',
        homeScore: data === 'maximum-supported' ? 999 : 3,
        awayScore: data === 'maximum-supported' ? 888 : 2,
        gameId: 'visual-qa-coach-analysis-game',
        gameDate: '2026-09-19',
        seasonId: 2026,
        leagueType: 'REGULAR',
        round: longCopy,
        gameNo: 1,
        homePitcher: data === 'unbroken-token' ? `PITCHER-${'H'.repeat(64)}` : '홍길동',
        awayPitcher: data === 'unbroken-token' ? `PITCHER-${'A'.repeat(64)}` : '김철수',
        isPastGame: data === 'single',
        isFutureGame: data === 'maximum-supported',
        gameStatusBucket: data === 'single' ? 'completed' : 'scheduled',
        initialHomeRank: data === 'maximum-supported' ? 999 : 2,
        initialAwayRank: data === 'maximum-supported' ? 888 : 5,
        initialWinProbabilityHome: data === 'maximum-supported' ? 99.9 : 54.2,
        initialDataQuality: data === 'empty' ? 'MANUAL_BASEBALL_DATA_REQUIRED' : 'complete',
        initialSupportedFactCount: data === 'maximum-supported' ? 999 : 12,
        initialUsedEvidence: data === 'empty' ? [] : ['local-visual-qa-fixture'],
        initialGroundingWarnings: data === 'empty' ? [MANUAL_BASEBALL_DATA_REQUIRED_CODE] : [],
        initialGroundingReasons: data === 'empty' ? ['operator-provided-data-required'] : [],
        initialFreshnessLabel: data === 'empty' ? null : '로컬 Visual QA fixture',
        fullWidth: data === 'long-korean' || data === 'unbroken-token',
      },
      captureSelector: '[data-testid="coach-analysis-open"], [data-testid="coach-analysis-dialog-loading"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
};
