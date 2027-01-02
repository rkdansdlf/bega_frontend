import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { buildPredictionRecoveryPath } from '../utils/predictionDeepLink';
import { getViewerQueryScope, isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import {
  createPredictionRetryAttemptState,
  emitPredictionRunSessionUpdated,
  increasePredictionRetryAttempt,
  isPredictionRunSessionStale,
  isPredictionRunSessionTooFreshToRestore,
  parsePredictionRunSession,
  readPredictionRunSession,
  removePredictionRunSession,
  resetPredictionRetryAttempt,
  writePredictionRunSession,
  type PredictionRetryActionKey,
  type PredictionRunAction,
  type PredictionRunSessionV1,
  type PredictionRunTimeoutStage,
} from '../utils/predictionRecovery';
import {
  PREDICTION_OFFLINE_TOAST_MESSAGE,
  type LoadVoteStatusOptions,
  type PredictionFlowEmitter,
  type PredictionOverlayController,
  type RunSessionRestoreTrigger,
} from './predictionHookShared';

export type UsePredictionRunSessionParams = {
  isAuthLoading: boolean;
  isLoggedIn: boolean;
  currentGameId: string | null;
  loadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
};

export const isOfflineNow = (): boolean => {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return navigator.onLine === false;
};

export const waitForRetryDelay = (ms: number) => {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
};

const sameViewerScope = (left: ViewerQueryScope | null, right: ViewerQueryScope): boolean => (
  left?.viewerId === right.viewerId && left?.sessionEpoch === right.sessionEpoch
);

export const usePredictionRunSession = ({
  isAuthLoading,
  isLoggedIn,
  currentGameId,
  loadVoteStatus,
  emitFlowEvent,
  showPredictionErrorOverlay,
}: UsePredictionRunSessionParams) => {
  const [isRunInProgress, setIsRunInProgress] = useState(false);
  const [isRunBannerDismissed, setIsRunBannerDismissed] = useState(false);
  const [runProgressMessage, setRunProgressMessage] = useState('예측을 준비 중입니다.');
  const [runStartAt, setRunStartAt] = useState<number | null>(null);

  const flowRunCounterRef = useRef(0);
  const activeViewerScope = getViewerQueryScope();
  const activeViewerScopeRef = useRef(activeViewerScope);
  const runInProgressRef = useRef(false);
  const runTimeoutStageRef = useRef<PredictionRunTimeoutStage>('none');
  const runSessionRef = useRef<PredictionRunSessionV1 | null>(null);
  const runSessionScopeRef = useRef<ViewerQueryScope | null>(null);
  const runSessionRestoreInFlightRef = useRef(false);
  const retryAttemptRef = useRef(createPredictionRetryAttemptState());
  const offlineToastShownRef = useRef<Record<PredictionRetryActionKey, boolean>>({
    submitVote: false,
    cancelVote: false,
    voteStatus: false,
  });

  const resetNetworkRetryAttempt = useCallback((actionKey: PredictionRetryActionKey) => {
    resetPredictionRetryAttempt(retryAttemptRef.current, actionKey);
    offlineToastShownRef.current[actionKey] = false;
  }, []);

  const showOfflineToastOnce = useCallback((actionKey: PredictionRetryActionKey) => {
    if (offlineToastShownRef.current[actionKey]) {
      return;
    }
    offlineToastShownRef.current[actionKey] = true;
    toast.error(PREDICTION_OFFLINE_TOAST_MESSAGE);
  }, []);

  const nextNetworkRetryAttempt = useCallback((actionKey: PredictionRetryActionKey) => {
    return increasePredictionRetryAttempt(retryAttemptRef.current, actionKey);
  }, []);

  const goToPredictionRecovery = useCallback((options?: {
    currentDate?: string | null;
    currentGameId?: string | null;
  }) => {
    if (typeof window === 'undefined') {
      return;
    }

    window.location.href = buildPredictionRecoveryPath({
      currentDate: options?.currentDate ?? null,
      currentGameId: options?.currentGameId ?? currentGameId,
    });
  }, [currentGameId]);

  const upsertRunSession = useCallback((session: PredictionRunSessionV1 | null) => {
    const scope = runSessionScopeRef.current;
    if (!scope || !isViewerQueryScopeCurrent(scope)) return false;

    runSessionRef.current = session;
    const isScopeCurrent = () => isViewerQueryScopeCurrent(scope);
    if (session) {
      writePredictionRunSession(scope, session, isScopeCurrent);
    } else {
      removePredictionRunSession(scope, isScopeCurrent);
    }
    emitPredictionRunSessionUpdated();
    return true;
  }, []);

  const patchRunSession = useCallback((patch: Partial<PredictionRunSessionV1>) => {
    const current = runSessionRef.current;
    if (!current) {
      return;
    }

    upsertRunSession({
      ...current,
      ...patch,
    });
  }, [upsertRunSession]);

  const clearRunSession = useCallback(() => {
    upsertRunSession(null);
  }, [upsertRunSession]);

  const setRunTimeoutStage = useCallback((stage: PredictionRunTimeoutStage) => {
    runTimeoutStageRef.current = stage;
    patchRunSession({ timeoutStage: stage });
  }, [patchRunSession]);

  const getRunProgressMessageByStage = useCallback((stage: PredictionRunTimeoutStage) => {
    if (stage === 'warning') {
      return '예측 저장이 늦어지고 있습니다. 계속 처리하는 중입니다.';
    }
    if (stage === 'fatal') {
      return '예측 저장이 너무 오래 걸리고 있습니다. 잠시 후 결과를 확인해 주세요.';
    }
    return '예측 결과를 확인하는 중입니다.';
  }, []);

  const getRunElapsedMs = useCallback(() => {
    if (!runStartAt) {
      return undefined;
    }
    return Date.now() - runStartAt;
  }, [runStartAt]);

  const resetRunProgressState = useCallback((scope: ViewerQueryScope) => {
    if (!isViewerQueryScopeCurrent(scope) || !sameViewerScope(runSessionScopeRef.current, scope)) return;

    runInProgressRef.current = false;
    runTimeoutStageRef.current = 'none';
    setIsRunInProgress(false);
    setRunStartAt(null);
    setIsRunBannerDismissed(false);
    clearRunSession();
    runSessionScopeRef.current = null;
  }, [clearRunSession]);

  const getNextFlowId = useCallback((gameId: string, action: 'vote' | 'cancel') => {
    const next = ++flowRunCounterRef.current;
    return `${gameId}-${action}-${next}`;
  }, []);

  const beginRunSession = useCallback((params: {
    scope: ViewerQueryScope;
    flowId: string;
    gameId: string;
    action: PredictionRunAction;
    startedAt: number;
    team?: 'home' | 'away';
  }) => {
    runSessionScopeRef.current = params.scope;
    runTimeoutStageRef.current = 'none';
    upsertRunSession({
      flowId: params.flowId,
      gameId: params.gameId,
      action: params.action,
      startedAt: params.startedAt,
      team: params.team,
      bannerDismissed: isRunBannerDismissed,
      timeoutStage: 'none',
    });
  }, [isRunBannerDismissed, upsertRunSession]);

  const emitRunProgressBannerAction = useCallback((action: 'bg' | 'foreground') => {
    if (!isRunInProgress || !currentGameId) {
      return;
    }

    emitFlowEvent('onRunProgress', 'RUNNING', {
      gameId: currentGameId,
      stage: 'RUN_POLL',
      keepDraft: true,
      copyKey: 'run_timeout',
      toastKey: action === 'bg' ? 'run_timeout' : 'run_started',
      runProgressBannerAction: action,
      meta: {
        action,
      },
    });
  }, [currentGameId, emitFlowEvent, isRunInProgress]);

  const dismissRunProgressBanner = useCallback(() => {
    setIsRunBannerDismissed(true);
    patchRunSession({ bannerDismissed: true });
    emitRunProgressBannerAction('bg');
  }, [emitRunProgressBannerAction, patchRunSession]);

  const resumeRunProgressBanner = useCallback(() => {
    setIsRunBannerDismissed(false);
    patchRunSession({ bannerDismissed: false });
    emitRunProgressBannerAction('foreground');
  }, [emitRunProgressBannerAction, patchRunSession]);

  const restoreRunSession = useCallback(async (trigger: RunSessionRestoreTrigger) => {
    if (typeof window === 'undefined') {
      return;
    }
    const scope = getViewerQueryScope();
    if (scope.viewerId === null || !isViewerQueryScopeCurrent(scope)) return;
    if (runInProgressRef.current || runSessionRestoreInFlightRef.current) {
      return;
    }

    runSessionScopeRef.current = scope;
    const parsedSession = parsePredictionRunSession(readPredictionRunSession(scope.viewerId));

    if (!parsedSession) {
      clearRunSession();
      runSessionScopeRef.current = null;
      return;
    }

    if (isPredictionRunSessionStale(parsedSession.startedAt)) {
      clearRunSession();
      runSessionScopeRef.current = null;
      if (!isViewerQueryScopeCurrent(scope)) return;
      setRunProgressMessage('이전 예측 실행 세션이 만료되었습니다. 다시 시도해 주세요.');
      emitFlowEvent('onRunTimeout', 'RUNNING', {
        gameId: parsedSession.gameId,
        flowId: parsedSession.flowId,
        errorCode: 'TIMEOUT',
        recoverable: true,
        toastKey: 'run_timeout',
        copyKey: 'timeout_hint',
        stage: 'RUN_TIMEOUT',
        recoveryAction: 'RETRY',
        retryConfig: {
          errorCode: 'TIMEOUT',
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['RETRY', 'GO_LIST'],
        },
        meta: {
          restoredFromSession: true,
          staleSession: true,
          trigger,
        },
      });
      showPredictionErrorOverlay('TIMEOUT', {
        message: '실행 세션이 만료되었습니다. 다시 시도하거나 예측으로 돌아가 주세요.',
        copyKey: 'timeout_hint',
        recovery: {
          recoverable: true,
          retryEnabled: true,
          keepDraft: true,
          actionPriorityOrder: ['RETRY', 'GO_LIST'],
        },
        onRetry: () => {
          void loadVoteStatus(parsedSession.gameId, {
            source: 'session-restore',
            flowId: parsedSession.flowId,
            restoredFromSession: true,
          });
        },
        onGoList: () => {
          goToPredictionRecovery({ currentGameId: parsedSession.gameId });
        },
      });
      return;
    }

    // 방금(같은 렌더 사이클의 executeVote/executeCancelVote 호출)이 쓴 세션이라면
    // 복원 대상이 아니라 지금 막 시작된 자기 자신의 실행이다. runInProgressRef를
    // 갱신하는 별도 effect가 React 18 배치 렌더링에서 이 mount effect와 함께
    // 재실행될 때, stale 클로저가 그 ref를 일시적으로 false로 되돌리는 순간과 겹치면
    // 위 가드(runInProgressRef.current)를 우회해 여기까지 들어올 수 있다 — 그 레이스가
    // 실제로 executeVote 시작 직후 재현됨을 확인했다. startedAt 신선도로 한 번 더 막는다.
    if (isPredictionRunSessionTooFreshToRestore(parsedSession.startedAt)) {
      return;
    }

    runSessionRestoreInFlightRef.current = true;
    try {
      if (!isViewerQueryScopeCurrent(scope)) return;
      upsertRunSession(parsedSession);
      setRunStartAt(parsedSession.startedAt);
      runInProgressRef.current = true;
      setIsRunInProgress(true);
      setIsRunBannerDismissed(parsedSession.bannerDismissed);
      setRunTimeoutStage(parsedSession.timeoutStage);
      setRunProgressMessage(
        parsedSession.action === 'cancel'
          ? '투표 취소 결과를 동기화하는 중입니다.'
          : getRunProgressMessageByStage(parsedSession.timeoutStage)
      );
      emitFlowEvent('onRunProgress', 'RUNNING', {
        gameId: parsedSession.gameId,
        flowId: parsedSession.flowId,
        stage: 'RUN_POLL',
        elapsedMs: Date.now() - parsedSession.startedAt,
        meta: {
          requestType: 'sessionRestore',
          restoredFromSession: true,
          trigger,
          timeoutStage: parsedSession.timeoutStage,
        },
      });
      await loadVoteStatus(parsedSession.gameId, {
        source: 'session-restore',
        flowId: parsedSession.flowId,
        restoredFromSession: true,
      });
    } finally {
      if (isViewerQueryScopeCurrent(scope)) {
        runSessionRestoreInFlightRef.current = false;
        resetRunProgressState(scope);
      }
    }
  }, [
    clearRunSession,
    emitFlowEvent,
    getRunProgressMessageByStage,
    goToPredictionRecovery,
    loadVoteStatus,
    resetRunProgressState,
    setRunTimeoutStage,
    showPredictionErrorOverlay,
    upsertRunSession,
  ]);

  useEffect(() => {
    runInProgressRef.current = isRunInProgress;
  }, [isRunInProgress]);

  useEffect(() => {
    patchRunSession({ bannerDismissed: isRunBannerDismissed });
  }, [isRunBannerDismissed, patchRunSession]);

  useEffect(() => {
    if (sameViewerScope(activeViewerScopeRef.current, activeViewerScope)) return;

    activeViewerScopeRef.current = activeViewerScope;
    runInProgressRef.current = false;
    runTimeoutStageRef.current = 'none';
    runSessionRef.current = null;
    runSessionScopeRef.current = null;
    runSessionRestoreInFlightRef.current = false;
    retryAttemptRef.current = createPredictionRetryAttemptState();
    offlineToastShownRef.current = {
      submitVote: false,
      cancelVote: false,
      voteStatus: false,
    };
    setIsRunInProgress(false);
    setIsRunBannerDismissed(false);
    setRunProgressMessage('예측을 준비 중입니다.');
    setRunStartAt(null);
  }, [activeViewerScope.sessionEpoch, activeViewerScope.viewerId]);

  useEffect(() => {
    if (isAuthLoading || !isLoggedIn) {
      return;
    }

    void restoreRunSession('mount');

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      void restoreRunSession('visibilitychange');
    };
    const handlePageShow = () => {
      void restoreRunSession('pageshow');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [
    activeViewerScope.sessionEpoch,
    activeViewerScope.viewerId,
    isAuthLoading,
    isLoggedIn,
    restoreRunSession,
  ]);

  return {
    isRunInProgress,
    setIsRunInProgress,
    isRunBannerDismissed,
    setIsRunBannerDismissed,
    runProgressMessage,
    setRunProgressMessage,
    runStartAt,
    setRunStartAt,
    runInProgressRef,
    resetNetworkRetryAttempt,
    showOfflineToastOnce,
    nextNetworkRetryAttempt,
    goToPredictionRecovery,
    setRunTimeoutStage,
    getRunProgressMessageByStage,
    getRunElapsedMs,
    resetRunProgressState,
    getNextFlowId,
    beginRunSession,
    dismissRunProgressBanner,
    resumeRunProgressBanner,
  };
};

export type PredictionRunSessionController = ReturnType<typeof usePredictionRunSession>;
