import { parseKstDateTime } from './kstDate';
import type { GameStatusCode } from './predictionStatus';

export const PREDICTION_CLOSING_SOON_MINUTES = 60;

export type PredictionDeadlineBannerState =
  | { kind: 'closing-soon'; minutesLeft: number }
  | { kind: 'live-relay' }
  | { kind: 'none' };

export const getPredictionDeadlineBannerState = ({
  statusCode,
  gameDate,
  startTime,
  currentTime,
}: {
  statusCode: GameStatusCode;
  gameDate?: string | null;
  startTime?: string | null;
  currentTime: Date;
}): PredictionDeadlineBannerState => {
  if (statusCode === 'LIVE') {
    return { kind: 'live-relay' };
  }

  if (statusCode !== 'SCHEDULED' || !gameDate || !startTime) {
    return { kind: 'none' };
  }

  const startsAt = parseKstDateTime(gameDate.slice(0, 10), startTime.slice(0, 5));
  const millisecondsLeft = startsAt.getTime() - currentTime.getTime();
  if (!(millisecondsLeft > 0 && millisecondsLeft <= PREDICTION_CLOSING_SOON_MINUTES * 60_000)) {
    return { kind: 'none' };
  }

  return { kind: 'closing-soon', minutesLeft: Math.ceil(millisecondsLeft / 60_000) };
};
