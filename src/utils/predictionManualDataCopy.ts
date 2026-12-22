import { isManualBaseballDataRequiredCode, MANUAL_BASEBALL_DATA_REQUIRED_CODE } from './errorUtils';

export const PREDICTION_MANUAL_GAME_SUMMARY_TITLE = '경기 주요 기록 입력이 필요합니다.';
export const PREDICTION_MANUAL_GAME_SUMMARY_MESSAGE = '이 경기의 주요 기록이 아직 없어 임의로 채우지 않습니다. 운영자가 기록을 입력하면 경기 요약과 상세 분석을 볼 수 있습니다.';
export const PREDICTION_MANUAL_SCOREBOARD_MESSAGE = '이닝별 점수가 아직 없어 임의로 채우지 않습니다. 점수가 입력되면 자동으로 표시됩니다.';
export const PREDICTION_MANUAL_LIVE_SCORE_MESSAGE = '새 점수가 아직 들어오지 않아 마지막 스코어보드를 보여주고 있습니다. 점수가 입력되면 자동으로 바뀝니다.';
export const PREDICTION_MANUAL_LIVE_RELAY_MESSAGE = '문자중계는 아직 준비되지 않았습니다. 점수와 이닝은 계속 업데이트됩니다.';
export const PREDICTION_MANUAL_COACH_MESSAGE = '준비된 AI 코치 분석이 있으면 로그인 후 볼 수 있습니다. 없으면 운영자가 경기 데이터를 입력한 뒤 제공됩니다.';
export const PREDICTION_MANUAL_TIMELINE_MESSAGE = '경기 주요 기록이 아직 없어 임의로 채우지 않습니다. 운영자가 기록을 입력하면 타임라인을 볼 수 있습니다.';

export interface PredictionManualDataUiState {
  code: string;
  summaryTitle: string;
  summaryMessage: string;
  scoreboardMessage: string;
  liveScoreMessage: string;
  liveRelayMessage: string;
  coachMessage: string;
  timelineMessage: string;
}

export const getPredictionManualDataUiState = (
  errorCode?: string | null,
): PredictionManualDataUiState | null => {
  if (!isManualBaseballDataRequiredCode(errorCode)) {
    return null;
  }

  return {
    code: MANUAL_BASEBALL_DATA_REQUIRED_CODE,
    summaryTitle: PREDICTION_MANUAL_GAME_SUMMARY_TITLE,
    summaryMessage: PREDICTION_MANUAL_GAME_SUMMARY_MESSAGE,
    scoreboardMessage: PREDICTION_MANUAL_SCOREBOARD_MESSAGE,
    liveScoreMessage: PREDICTION_MANUAL_LIVE_SCORE_MESSAGE,
    liveRelayMessage: PREDICTION_MANUAL_LIVE_RELAY_MESSAGE,
    coachMessage: PREDICTION_MANUAL_COACH_MESSAGE,
    timelineMessage: PREDICTION_MANUAL_TIMELINE_MESSAGE,
  };
};
