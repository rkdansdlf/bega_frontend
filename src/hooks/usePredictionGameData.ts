import { useCallback, useEffect, useRef } from 'react';
import type { DateGames, Game } from '../types/prediction';
import { shouldStartPredictionLivePolling } from '../utils/liveGame';
import type {
  PredictionFlowEmitter,
  PredictionOverlayController,
} from './predictionHookShared';
import { usePredictionGameDetail } from './usePredictionGameDetail';
import { usePredictionLivePolling } from './usePredictionLivePolling';
import { usePredictionVoteStatus } from './usePredictionVoteStatus';

type UsePredictionGameDataParams = {
  allDatesData: DateGames[];
  currentDateIndex: number;
  selectedGame: number;
  emitFlowEvent: PredictionFlowEmitter;
  showPredictionErrorOverlay: PredictionOverlayController['showPredictionErrorOverlay'];
  shouldLoadCurrentGameData?: boolean;
};

export const usePredictionGameData = ({
  allDatesData,
  currentDateIndex,
  selectedGame,
  emitFlowEvent,
  showPredictionErrorOverlay,
  shouldLoadCurrentGameData = true,
}: UsePredictionGameDataParams) => {
  const currentGame = allDatesData[currentDateIndex]?.games[selectedGame] || null;
  const currentGameRef = useRef<Game | null>(currentGame);
  const currentGameId = currentGame?.gameId || null;

  useEffect(() => {
    currentGameRef.current = currentGame;
  }, [currentGame]);

  const getCurrentGameId = useCallback(() => {
    const nextDateGames = allDatesData[currentDateIndex]?.games || [];
    return nextDateGames[selectedGame]?.gameId || null;
  }, [allDatesData, currentDateIndex, selectedGame]);

  const {
    gameDetails,
    gameDetailsRef,
    setGameDetails,
    currentGameDetail,
    currentGameDetailReady,
    currentGameDetailLoading,
    currentGameDetailRefreshing,
    currentGameDetailHasRenderableData,
    currentGameDetailError,
    currentGameDetailErrorCode,
    reloadCurrentGameDetail,
    primeGameDetail,
    primeGameDetailError,
  } = usePredictionGameDetail({
    currentGameId,
    currentGameRef,
    getCurrentGameId,
    emitFlowEvent,
    shouldLoadCurrentGameData,
  });

  const shouldStartCurrentLivePolling = shouldStartPredictionLivePolling(
    currentGame,
    currentGameDetail,
    currentGameDetailReady,
  );

  const {
    votes,
    voteStatusState,
    voteStatusError,
    voteStatusLoading,
    isCurrentVotePartial,
    currentVotePartialReason,
    loadVoteStatus,
    reloadVoteStatus,
    reloadCurrentVoteStatus,
    setVoteStatusState,
    primeVoteStatus,
    primeVoteStatusError,
  } = usePredictionVoteStatus({
    allDatesData,
    currentDateIndex,
    currentGameId,
    getCurrentGameId,
    emitFlowEvent,
    showPredictionErrorOverlay,
    shouldLoadCurrentGameData,
  });

  usePredictionLivePolling({
    currentGameId,
    currentGame,
    currentGameRef,
    gameDetailsRef,
    setGameDetails,
    shouldLoadCurrentGameData,
    shouldStartCurrentLivePolling,
  });

  return {
    votes,
    voteStatusState,
    voteStatusError,
    voteStatusLoading,
    isCurrentVotePartial,
    currentVotePartialReason,
    gameDetails,
    currentGameDetail,
    currentGameDetailLoading,
    currentGameDetailRefreshing,
    currentGameDetailHasRenderableData,
    currentGameDetailError,
    currentGameDetailErrorCode,
    loadVoteStatus,
    reloadVoteStatus,
    reloadCurrentVoteStatus,
    reloadCurrentGameDetail,
    setVoteStatusState,
    primeGameDetail,
    primeGameDetailError,
    primeVoteStatus,
    primeVoteStatusError,
  };
};
