export type PredictionDeadlineBannerMode = 'none' | 'closing-soon' | 'live-relay';

export interface PredictionDeadlineBannerState {
  mode: PredictionDeadlineBannerMode;
  minutesUntilStart: number | null;
  headline: string;
  description: string;
}

export interface PredictionDeadlineInput {
  gameDate?: string | null;
  startTime?: string | null;
  statusCode: string;
  isVoteOpen: boolean;
  /** null: 로그인·투표 여부를 아직 알 수 없음 */
  hasVoted: boolean | null;
  now: Date;
  closingWindowMinutes?: number;
}

const parseKstStartDateTime = (
  gameDate?: string | null,
  startTime?: string | null,
): Date | null => {
  if (!gameDate || !startTime) {
    return null;
  }
  const datePart = gameDate.trim().slice(0, 10);
  const timeMatch = startTime.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !timeMatch) {
    return null;
  }
  const hh = timeMatch[1].padStart(2, '0');
  const mm = timeMatch[2];
  const parsed = new Date(`${datePart}T${hh}:${mm}:00+09:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const resolvePredictionDeadlineBanner = ({
  gameDate,
  startTime,
  statusCode,
  isVoteOpen,
  hasVoted,
  now,
  closingWindowMinutes = 60,
}: PredictionDeadlineInput): PredictionDeadlineBannerState => {
  if (statusCode === 'LIVE') {
    return {
      mode: 'live-relay',
      minutesUntilStart: 0,
      headline: '실시간 경기 중계 진행 중',
      description: '문자중계와 이닝 스코어를 바로 확인하고 최신 상황으로 새로고침할 수 있습니다.',
    };
  }

  if (!isVoteOpen) {
    return {
      mode: 'none',
      minutesUntilStart: null,
      headline: '',
      description: '',
    };
  }

  const startAt = parseKstStartDateTime(gameDate, startTime);
  if (!startAt) {
    return {
      mode: 'none',
      minutesUntilStart: null,
      headline: '',
      description: '',
    };
  }

  const diffMs = startAt.getTime() - now.getTime();
  const minutesUntilStart = Math.ceil(diffMs / 60_000);
  if (minutesUntilStart <= 0 || minutesUntilStart > closingWindowMinutes) {
    return {
      mode: 'none',
      minutesUntilStart: null,
      headline: '',
      description: '',
    };
  }

  return {
    mode: 'closing-soon',
    minutesUntilStart,
    headline: `승부예측 마감까지 ${minutesUntilStart}분`,
    description: hasVoted === null
      ? '경기 시작 전까지 승부예측에 참여할 수 있습니다.'
      : hasVoted
        ? '투표가 완료되었습니다. 경기 시작 전까지 선택을 변경할 수 있습니다.'
        : '아직 투표 전입니다. 경기 시작 전 승리 팀을 선택해보세요.',
  };
};
