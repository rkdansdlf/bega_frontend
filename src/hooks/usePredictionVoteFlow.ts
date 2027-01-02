import { useCallback } from 'react';
import { toast } from 'sonner';
import { getFullTeamName } from '../constants/teams';
import { getViewerQueryScope, isViewerQueryScopeCurrent } from '../utils/viewerQueryScope';
import type { Game, VoteTeam } from '../types/prediction';
import type {
  LoadVoteStatusOptions,
  PredictionFlowEmitter,
  PredictionOverlayController,
  UserVoteRecord,
} from './predictionHookShared';
import { usePredictionRunSession } from './usePredictionRunSession';
import { usePredictionVoteCancel } from './usePredictionVoteCancel';
import { usePredictionVoteSubmit } from './usePredictionVoteSubmit';

type UsePredictionVoteFlowParams = {
  isAuthLoading: boolean;
  isLoggedIn: boolean;
  currentGameId: string | null;
  userVote: UserVoteRecord;
  setUserVote: React.Dispatch<React.SetStateAction<UserVoteRecord>>;
  loadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  reloadVoteStatus: (gameId: string, options?: LoadVoteStatusOptions) => Promise<boolean>;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  confirm: (options: { title: string; description?: string }) => Promise<boolean>;
};

export const usePredictionVoteFlow = ({
  isAuthLoading,
  isLoggedIn,
  currentGameId,
  userVote,
  setUserVote,
  loadVoteStatus,
  reloadVoteStatus,
  emitFlowEvent,
  showPredictionErrorOverlay,
  confirm,
}: UsePredictionVoteFlowParams) => {
  const runSession = usePredictionRunSession({
    isAuthLoading,
    isLoggedIn,
    currentGameId,
    loadVoteStatus,
    emitFlowEvent,
    showPredictionErrorOverlay,
  });

  const { executeVote } = usePredictionVoteSubmit({
    isLoggedIn,
    userVote,
    setUserVote,
    reloadVoteStatus,
    emitFlowEvent,
    showPredictionErrorOverlay,
    runSession,
  });

  const { executeCancelVote } = usePredictionVoteCancel({
    isLoggedIn,
    setUserVote,
    reloadVoteStatus,
    emitFlowEvent,
    showPredictionErrorOverlay,
    runSession,
  });

  const handleVote = useCallback(async (team: VoteTeam, game: Game, isVoteOpen: boolean) => {
    const actionScope = getViewerQueryScope();
    if (actionScope.viewerId === null || !isLoggedIn || !isViewerQueryScopeCurrent(actionScope)) return;
    const gameId = game.gameId;
    emitFlowEvent('onPredictPress', 'DETAIL_EDIT', {
      gameId,
      stage: 'INPUT_VALIDATE',
      meta: {
        team,
      },
    });

    if (!isVoteOpen) {
      emitFlowEvent('onInputInvalid', 'DETAIL_EDIT', {
        gameId,
        errorCode: 'VALIDATION',
        stage: 'INPUT_VALIDATE',
        validation: [{
          fieldId: 'vote-open',
          severity: 'error',
          messageCode: 'validation_hint',
        }],
        copyKey: 'validation_hint',
        recoverable: false,
      });
      toast.error('현재는 투표할 수 없습니다.');
      return;
    }

    emitFlowEvent('onInputValid', 'DETAIL_EDIT', {
      gameId,
      stage: 'INPUT_VALIDATE',
      validation: [{
        fieldId: 'vote-open',
        severity: 'info',
        messageCode: 'detail_validate_success',
      }],
      toastKey: 'detail_validate_success',
    });

    if (userVote[gameId] && userVote[gameId] !== team) {
      const currentTeamName = userVote[gameId] === 'home'
        ? getFullTeamName(game.homeTeam)
        : getFullTeamName(game.awayTeam);
      const newTeamName = team === 'home'
        ? getFullTeamName(game.homeTeam)
        : getFullTeamName(game.awayTeam);

      const confirmed = await confirm({
        title: '투표 변경',
        description: `현재 ${currentTeamName} 승리로 투표하셨습니다.\n${newTeamName}(으)로 변경하시겠습니까?`,
      });
      if (confirmed && isViewerQueryScopeCurrent(actionScope)) {
        void executeVote(gameId, team, game);
      }
      return;
    }

    if (userVote[gameId] === team) {
      const confirmed = await confirm({
        title: '투표 취소',
        description: '투표를 취소하시겠습니까?\n\n(❗️ 주의: 사용된 포인트는 반환되지 않습니다)',
      });
      if (confirmed && isViewerQueryScopeCurrent(actionScope)) {
        void executeCancelVote(gameId);
      }
      return;
    }

    void executeVote(gameId, team, game);
  }, [confirm, emitFlowEvent, executeCancelVote, executeVote, isLoggedIn, userVote]);

  return {
    handleVote,
    isRunInProgress: runSession.isRunInProgress,
    isRunBannerDismissed: runSession.isRunBannerDismissed,
    runProgressMessage: runSession.runProgressMessage,
    runStartAt: runSession.runStartAt,
    dismissRunProgressBanner: runSession.dismissRunProgressBanner,
    resumeRunProgressBanner: runSession.resumeRunProgressBanner,
  };
};
