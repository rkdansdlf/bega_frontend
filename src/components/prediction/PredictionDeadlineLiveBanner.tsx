import { useState } from 'react';
import type { PredictionDeadlineBannerState } from '../../utils/predictionDeadline';

interface PredictionDeadlineLiveBannerProps {
  banner: PredictionDeadlineBannerState;
  isRefreshing?: boolean;
  onRefreshLive?: () => void;
}

export default function PredictionDeadlineLiveBanner({
  banner,
  isRefreshing = false,
  onRefreshLive,
}: PredictionDeadlineLiveBannerProps) {
  const [isRelayMissing, setIsRelayMissing] = useState(false);

  const scrollToLiveRelayTimeline = () => {
    const target = document.querySelector('[data-testid="prediction-live-relay-timeline"]');
    setIsRelayMissing(!target);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (banner.mode === 'none') {
    return null;
  }

  if (banner.mode === 'live-relay') {
    return (
      <div
        data-testid="prediction-live-relay-banner"
        role="status"
        aria-live="polite"
        className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/85 px-4 py-3 text-sm text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-semibold">
            <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-rose-500 animate-pulse motion-reduce:animate-none" />
            <span>{banner.headline}</span>
          </div>
          <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-200">
            {banner.description}
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={scrollToLiveRelayTimeline}
            className="min-h-11 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            문자중계 바로가기
          </button>
          {onRefreshLive && (
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isRefreshing}
              className="min-h-11 rounded-lg border border-rose-300 bg-white/90 px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
            >
              {isRefreshing ? '갱신 중...' : '중계 새로고침'}
            </button>
          )}
        </div>
        {isRelayMissing ? (
          <p className="basis-full text-xs">아직 표시할 문자중계가 없습니다.</p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-testid="prediction-deadline-countdown-banner"
      role="status"
      aria-live="polite"
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100"
    >
      <div className="min-w-0">
        <p className="font-semibold">{banner.headline}</p>
        <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200">
          {banner.description}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-amber-600/15 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
        마감 임박
      </span>
    </div>
  );
}
