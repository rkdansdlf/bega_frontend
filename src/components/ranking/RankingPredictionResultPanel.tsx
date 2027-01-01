import TeamLogo from '../common/TeamLogo';
import {
  PREDICTION_BRAND_TEXT_CLASS,
  PREDICTION_SOFT_CHIP_CLASS,
  PREDICTION_SURFACE_CARD_CLASS,
} from '../prediction/predictionUiTokens';
import type { SavedPredictionResponse } from '../../types/ranking';
import { formatRankDiffBadge } from '../../utils/rankingAccuracy';
import RankingPredictionAccuracyCard from './RankingPredictionAccuracyCard';
import { RankingCheckIcon } from './RankingPredictionIcons';

interface RankingPredictionResultPanelProps {
  result: SavedPredictionResponse;
}

export default function RankingPredictionResultPanel({ result }: RankingPredictionResultPanelProps) {
  const teamDetails = result.teamDetails ?? [];
  const exactMatchCount = result.exactMatchCount ?? 0;

  return (
    <div
      className={`${PREDICTION_SURFACE_CARD_CLASS} animate-fade-in-up rounded-2xl p-[16px] motion-reduce:animate-none md:col-span-2 lg:col-span-3`}
      data-testid="ranking-result-panel"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className={`${PREDICTION_BRAND_TEXT_CLASS} text-lg font-extrabold`}>
          {result.seasonYear} 시즌 결과
        </h2>
        <span
          className={`${PREDICTION_SOFT_CHIP_CLASS} rounded-md px-2 py-0.5 text-body font-semibold tabular-nums`}
          data-testid="ranking-result-score"
        >
          {teamDetails.length}개 중 {exactMatchCount}개 적중
        </span>
      </div>

      <RankingPredictionAccuracyCard result={result} />

      <div className="grid gap-2 sm:grid-cols-2">
        {teamDetails.map((detail, index) => {
          const predictedRank = index + 1;
          const isExactMatch = detail.currentRank === predictedRank;
          const rankDiff = detail.currentRank != null ? predictedRank - detail.currentRank : null;
          const rankDiffBadge = formatRankDiffBadge(rankDiff);

          return (
            <div
              key={detail.teamId}
              data-testid={`ranking-result-row-${detail.teamId}`}
              className={`min-w-0 overflow-hidden flex flex-wrap items-center gap-[10px] rounded-xl border p-[10px] ${
                isExactMatch
                  ? 'border-primary/50 bg-white dark:border-primary-light/50 dark:bg-card'
                  : 'border-slate-200 bg-white dark:border-border dark:bg-card'
              }`}
            >
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-body font-black text-slate-600 dark:bg-secondary/40 dark:text-white">
                {predictedRank}
              </div>
              <div className="flex size-[32px] flex-shrink-0 items-center justify-center rounded-full border border-slate-100 bg-slate-50 dark:border-border dark:bg-secondary/40">
                <TeamLogo teamId={detail.teamId} size={24} />
              </div>
              {/* The name gets its own line when the result does not fit beside it. */}
              <div className="flex min-w-[min(100%,7rem)] flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="block max-w-full flex-auto break-keep font-bold text-slate-900 [overflow-wrap:anywhere] dark:text-white">
                  {detail.teamName}
                </span>
                {isExactMatch ? (
                  <RankingCheckIcon
                    className="h-5 w-5 flex-shrink-0 text-primary dark:text-primary-light"
                    aria-label="정확히 적중"
                  />
                ) : (
                  <div className="flex max-w-full flex-wrap items-center gap-1.5">
                    {rankDiffBadge && (
                      <span
                        data-testid={`ranking-result-diff-${detail.teamId}`}
                        className={`rounded-full px-1.5 py-0.5 text-11 font-bold tabular-nums ${
                          (rankDiff ?? 0) > 0
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                        }`}
                      >
                        {rankDiffBadge}
                      </span>
                    )}
                    <span className="text-body font-semibold text-slate-600 dark:text-white/70">
                      실제 {detail.currentRank ?? '-'}위
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
