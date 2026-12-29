import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchMyRivalPromotionSummary,
  type LeaderboardRivalPromotionSummary,
} from '../../api/leaderboardRival';

export interface LeaderboardRivalPromotionCardProps {
  initialSummary?: LeaderboardRivalPromotionSummary | null;
}

export default function LeaderboardRivalPromotionCard({
  initialSummary,
}: LeaderboardRivalPromotionCardProps) {
  const [summary, setSummary] = useState<LeaderboardRivalPromotionSummary | null>(
    initialSummary ?? null,
  );

  useEffect(() => {
    if (initialSummary !== undefined) {
      setSummary(initialSummary);
      return;
    }

    const controller = new AbortController();
    void fetchMyRivalPromotionSummary(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSummary(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSummary(null);
        }
      });

    return () => controller.abort();
  }, [initialSummary]);

  if (!summary) {
    return null;
  }

  const immediateRival =
    summary.rivalsAhead.length > 0
      ? summary.rivalsAhead[summary.rivalsAhead.length - 1]
      : null;

  return (
    <section
      aria-label="내 근접 라이벌 및 승급 예측"
      data-testid="leaderboard-rival-promotion-card"
      className="mx-auto mt-6 min-w-0 max-w-5xl rounded-xl border border-primary/25 bg-card p-4 [overflow-wrap:anywhere] dark:border-primary/35"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="min-w-0 break-keep text-base font-extrabold text-foreground [overflow-wrap:anywhere]">
            근접 라이벌 & 승급 예측
          </h2>
          <span
            data-testid="leaderboard-rival-my-tier"
            className="flex-shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary dark:bg-primary/25 dark:text-primary-light"
          >
            #{summary.myRank} · {summary.currentTierLabel} Lv.{summary.myLevel}
          </span>
        </div>
        <Link
          to="/prediction"
          data-testid="leaderboard-rival-predict-cta"
          className="flex-shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-95"
        >
          오늘 경기 예측하기
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-border bg-muted p-3">
          <p className="text-xs font-semibold text-muted-foreground">
            바로 위 라이벌 추월
          </p>
          {immediateRival ? (
            <>
              <p
                data-testid="leaderboard-rival-overtake-headline"
                className="mt-1 break-keep text-sm font-extrabold text-foreground [overflow-wrap:anywhere]"
              >
                {immediateRival.userName} ({immediateRival.rank}위) 추월까지{' '}
                <span className="tabular-nums text-primary dark:text-primary-light">
                  {summary.pointsToOvertakeNextRival.toLocaleString()}점
                </span>
              </p>
              <p className="mt-0.5 break-keep text-xs text-muted-foreground [overflow-wrap:anywhere]">
                다음 적중 시 +{summary.nextWinComboPoints.toLocaleString()}점 · 약{' '}
                {summary.estimatedWinsToOvertakeNextRival}승 필요
              </p>
            </>
          ) : (
            <p
              data-testid="leaderboard-rival-top-rank"
              className="mt-1 break-keep text-sm font-extrabold text-primary dark:text-primary-light"
            >
              현재 시즌 1위를 지키고 있어요!
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-border bg-muted p-3">
          <p className="text-xs font-semibold text-muted-foreground">
            다음 티어 승급
          </p>
          {summary.nextTierLabel ? (
            <>
              <p
                data-testid="leaderboard-rival-next-tier"
                className="mt-1 break-keep text-sm font-extrabold text-foreground [overflow-wrap:anywhere]"
              >
                {summary.nextTierLabel} 승급까지{' '}
                <span className="tabular-nums text-primary dark:text-primary-light">
                  {summary.pointsToNextTier.toLocaleString()} EXP
                </span>
              </p>
              <p className="mt-0.5 break-keep text-xs text-muted-foreground [overflow-wrap:anywhere]">
                기본 적중 기준 약 {summary.estimatedWinsToNextTier}승 남음
              </p>
            </>
          ) : (
            <p
              data-testid="leaderboard-rival-max-tier"
              className="mt-1 break-keep text-sm font-extrabold text-primary dark:text-primary-light"
            >
              최고 티어({summary.currentTierLabel}) 달성 완료!
            </p>
          )}
        </div>
      </div>

      {(summary.rivalsAhead.length > 0 || summary.rivalsBehind.length > 0) && (
        <div
          data-testid="leaderboard-rival-ladder"
          className="mt-3 space-y-1.5 border-t border-border pt-3"
        >
          {summary.rivalsAhead.map((rival) => (
            <div
              key={`ahead-${rival.rank}-${rival.handle}`}
              className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs"
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                #{rival.rank} {rival.userName} ({rival.tierLabel})
              </span>
              <span className="flex-shrink-0 font-bold tabular-nums text-rose-600 dark:text-rose-300">
                +{rival.scoreGap.toLocaleString()}점
              </span>
            </div>
          ))}
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-extrabold text-primary dark:bg-primary/20 dark:text-primary-light">
            <span className="min-w-0 flex-1 truncate">
              #{summary.myRank} 나 ({summary.currentTierLabel})
            </span>
            <span className="flex-shrink-0 tabular-nums">{summary.myScore.toLocaleString()}점</span>
          </div>
          {summary.rivalsBehind.map((rival) => (
            <div
              key={`behind-${rival.rank}-${rival.handle}`}
              className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs"
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                #{rival.rank} {rival.userName} ({rival.tierLabel})
              </span>
              <span className="flex-shrink-0 font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                -{rival.scoreGap.toLocaleString()}점
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
