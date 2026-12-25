import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  fetchStreakDefenseSummary,
  type RecommendedPowerupType,
} from '../../api/streakDefense';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';

interface PredictionStreakDefenseBannerProps {
  gameId: string;
  activePowerups?: string[];
  disabled?: boolean;
  onQuickUsePowerup?: (type: RecommendedPowerupType) => Promise<unknown>;
}

const POWERUP_CTA_LABEL: Record<RecommendedPowerupType, string> = {
  GOLDEN_GLOVE: '골든 글러브 바로 적용',
  MAGIC_BAT: '매직 배트 바로 적용',
  SCOUTER: '스카우터 바로 적용',
};

export default function PredictionStreakDefenseBanner({
  gameId,
  activePowerups = [],
  disabled = false,
  onQuickUsePowerup,
}: PredictionStreakDefenseBannerProps) {
  const viewerScope = useViewerQueryScope();
  const [useFailed, setUseFailed] = useState(false);
  // ['powerups'] 하위 키라서 파워업 사용 후의 invalidate 로 함께 다시 조회된다.
  const { data: summary, isFetching } = useQuery({
    queryKey: PRIVATE_QUERY_KEYS.streakDefense(gameId, viewerScope),
    queryFn: () => fetchStreakDefenseSummary(gameId),
    staleTime: 30000,
    retry: false,
  });

  if (!summary) {
    return null;
  }

  // 이미 적용된 파워업을 다시 쓰면 재고만 한 번 더 차감되므로 버튼을 내린다.
  const recommended = summary.recommendedPowerup;
  const quickUseType = recommended && !activePowerups.includes(recommended) ? recommended : null;

  const handleQuickUse = async (type: RecommendedPowerupType) => {
    setUseFailed(false);
    try {
      await onQuickUsePowerup?.(type);
    } catch {
      setUseFailed(true);
    }
  };

  const containerClass = summary.atRisk
    ? 'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100'
    : summary.goldenGloveActiveForGame
      ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100'
      : 'border-slate-200 bg-slate-50/90 text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100';

  const statusBadge = summary.atRisk
    ? '연승 방어 필요'
    : summary.goldenGloveActiveForGame
      ? '연승 보호 적용됨'
      : summary.magicBatActiveForGame
        ? '매직 배트 적용됨'
        : '파워업 전략';

  return (
    <div
      data-testid="prediction-streak-defense-banner"
      className={`mb-3 rounded-xl border px-3.5 py-3 text-xs shadow-sm ${containerClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <span className="rounded-full bg-black/10 px-2 py-0.5 text-[11px] dark:bg-white/10">
            {statusBadge}
          </span>
          <span>
            현재 {summary.currentStreak}연승 (최고 {summary.maxStreak}연승)
          </span>
          <span className="font-medium opacity-80">
            · {summary.nextStreakMilestone}연승까지 {summary.winsToNextMilestone}승
          </span>
        </div>

        {quickUseType && onQuickUsePowerup ? (
          <button
            type="button"
            data-testid="prediction-streak-quick-apply"
            disabled={disabled || isFetching}
            onClick={() => handleQuickUse(quickUseType)}
            className="min-h-8 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
          >
            {POWERUP_CTA_LABEL[quickUseType]}
          </button>
        ) : null}
      </div>

      <p className="mt-1.5 leading-relaxed opacity-90">{summary.recommendationReason}</p>
      {useFailed ? (
        <p role="alert" className="mt-1.5 font-bold text-red-700 dark:text-red-300">
          아이템을 사용하지 못했습니다. 잠시 후 다시 시도해 주세요.
        </p>
      ) : null}
    </div>
  );
}
