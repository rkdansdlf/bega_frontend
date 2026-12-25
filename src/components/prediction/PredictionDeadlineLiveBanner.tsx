import { useState } from 'react';
import type { PredictionDeadlineBannerState } from '../../utils/predictionDeadline';
import { Button } from '../ui/button';

interface PredictionDeadlineLiveBannerProps {
  state: PredictionDeadlineBannerState;
  /** null: 로그인·투표 여부를 아직 알 수 없음 */
  hasVoted: boolean | null;
  onReloadRelay: () => void;
}

export default function PredictionDeadlineLiveBanner({
  state,
  hasVoted,
  onReloadRelay,
}: PredictionDeadlineLiveBannerProps) {
  const [isRelayMissing, setIsRelayMissing] = useState(false);

  if (state.kind === 'none') {
    return null;
  }

  if (state.kind === 'closing-soon') {
    return (
      <div
        data-testid="prediction-deadline-banner"
        className="mb-3 rounded-lg border border-amber-600 bg-muted/40 px-3 py-3 text-15 text-foreground dark:border-amber-400"
      >
        <p className="font-bold">승부예측 마감까지 약 {state.minutesLeft}분</p>
        <p className="mt-1">
          {hasVoted === true
            ? '투표를 완료했어요.'
            : hasVoted === false
              ? '아직 투표하지 않았어요. 경기 시작 전에 참여해 주세요.'
              : '경기 시작 전까지 투표할 수 있어요.'}
        </p>
      </div>
    );
  }

  const scrollToRelay = () => {
    const relay = document.querySelector('[data-testid="prediction-live-relay-timeline"]');
    setIsRelayMissing(!relay);
    relay?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      data-testid="prediction-live-banner"
      className="mb-3 rounded-lg border border-border bg-muted/40 px-3 py-3 text-15 text-foreground"
    >
      <p className="font-bold">경기가 진행 중이에요.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" data-testid="prediction-live-scroll" onClick={scrollToRelay}>
          문자중계 바로가기
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          data-testid="prediction-live-reload"
          onClick={onReloadRelay}
        >
          중계 새로고침
        </Button>
      </div>
      {isRelayMissing ? (
        <p role="status" className="mt-2">아직 표시할 문자중계가 없어요.</p>
      ) : null}
    </div>
  );
}
