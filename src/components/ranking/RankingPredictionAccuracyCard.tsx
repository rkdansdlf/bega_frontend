import { useState } from 'react';
import type { SavedPredictionResponse } from '../../types/ranking';
import { computeRankingAccuracySummary } from '../../utils/rankingAccuracy';

interface RankingPredictionAccuracyCardProps {
  result: SavedPredictionResponse;
}

export default function RankingPredictionAccuracyCard({
  result,
}: RankingPredictionAccuracyCardProps) {
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const summary = computeRankingAccuracySummary(result);

  if (summary.totalTeams === 0) {
    return null;
  }

  const handleCopySummary = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(summary.shareSummary);
        setCopyFeedback('비교 요약을 복사했어요.');
        return;
      } catch {
        setCopyFeedback('복사에 실패했어요.');
        return;
      }
    }
    setCopyFeedback('클립보드 복사를 지원하지 않는 환경이에요.');
  };

  return (
    <section
      aria-label="순위 예측 적중률 비교 요약"
      data-testid="ranking-accuracy-summary-card"
      className="mb-4 rounded-xl border border-slate-200/80 bg-slate-50/90 p-[14px] dark:border-border dark:bg-secondary/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-slate-900 dark:text-white">
            실제 KBO 순위 비교
          </span>
          <span
            data-testid="ranking-accuracy-grade"
            className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary dark:bg-primary/20 dark:text-primary-light"
          >
            {summary.gradeLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleCopySummary()}
          data-testid="ranking-accuracy-copy-button"
          className="min-h-11 rounded-full border border-slate-300 bg-white px-4 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-border dark:bg-card dark:text-white dark:hover:bg-input/50"
        >
          요약 복사
        </button>
      </div>

      {summary.rankedTeams > 0 ? (
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(6rem,40%)),1fr))] gap-2 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,max(6rem,20%)),1fr))]">
          <div className="rounded-lg bg-white p-[10px] text-center shadow-sm dark:bg-card">
            <p className="text-xs text-slate-500 dark:text-white/60">예측 정확도</p>
            <p
              data-testid="ranking-accuracy-score"
              className="mt-0.5 text-base font-black tabular-nums text-primary dark:text-primary-light"
            >
              {summary.accuracyScore}점
            </p>
          </div>
          <div className="rounded-lg bg-white p-[10px] text-center shadow-sm dark:bg-card">
            <p className="text-xs text-slate-500 dark:text-white/60">±1위 근접</p>
            <p
              data-testid="ranking-accuracy-within-one"
              className="mt-0.5 text-base font-black tabular-nums text-slate-900 dark:text-white"
            >
              {summary.withinOneRankCount}팀
            </p>
          </div>
          <div className="rounded-lg bg-white p-[10px] text-center shadow-sm dark:bg-card">
            <p className="text-xs text-slate-500 dark:text-white/60">가을야구 적중</p>
            <p
              data-testid="ranking-accuracy-playoff"
              className="mt-0.5 text-base font-black tabular-nums text-slate-900 dark:text-white"
            >
              {summary.playoffMatchCount}/5
            </p>
          </div>
          <div className="rounded-lg bg-white p-[10px] text-center shadow-sm dark:bg-card">
            <p className="text-xs text-slate-500 dark:text-white/60">평균 순위 오차</p>
            <p
              data-testid="ranking-accuracy-avg-error"
              className="mt-0.5 text-base font-black tabular-nums text-slate-900 dark:text-white"
            >
              {summary.averageRankError.toFixed(1)}계단
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500 dark:text-white/70">
          실제 시즌 순위가 집계되면 예측 정확도와 평균 순위 오차가 자동으로 표시됩니다.
        </p>
      )}

      {copyFeedback && (
        <p
          role="status"
          data-testid="ranking-accuracy-copy-feedback"
          className="mt-2 text-xs font-medium text-primary dark:text-primary-light"
        >
          {copyFeedback}
        </p>
      )}
    </section>
  );
}
