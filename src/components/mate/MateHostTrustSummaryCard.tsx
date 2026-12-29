import { useEffect, useState } from 'react';
import {
  fetchMateHostTrustSummary,
  type MateHostTrustSummary,
} from '../../api/mateHostTrust';

export interface MateHostTrustSummaryCardProps {
  hostHandle: string;
  hostName?: string;
  onOpenHostReviews?: () => void;
  initialSummary?: MateHostTrustSummary | null;
}

export default function MateHostTrustSummaryCard({
  hostHandle,
  hostName,
  onOpenHostReviews,
  initialSummary,
}: MateHostTrustSummaryCardProps) {
  const [summary, setSummary] = useState<MateHostTrustSummary | null>(initialSummary ?? null);

  useEffect(() => {
    const trimmed = hostHandle?.trim();
    if (!trimmed) {
      setSummary(null);
      return;
    }
    if (initialSummary !== undefined) {
      setSummary(initialSummary);
      return;
    }

    const controller = new AbortController();
    void fetchMateHostTrustSummary(trimmed, controller.signal)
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
  }, [hostHandle, initialSummary]);

  if (!hostHandle?.trim() || !summary) {
    return null;
  }

  const displayName = hostName || summary.hostName || summary.hostHandle;

  return (
    <section
      aria-label="호스트 신뢰 및 후기 요약"
      data-testid="mate-host-trust-summary-card"
      className="min-w-0 rounded-2xl border border-gray-200/90 bg-white p-4 shadow-sm [overflow-wrap:anywhere] dark:border-white/15 dark:bg-card"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="min-w-0 break-keep text-sm font-extrabold text-gray-900 [overflow-wrap:anywhere] dark:text-white">
            {displayName} 호스트 신뢰 요약
          </h3>
          <span
            data-testid="mate-host-trust-badge"
            className="flex-shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary dark:bg-primary/25 dark:text-primary-light"
          >
            {summary.trustBadge}
          </span>
        </div>
        {onOpenHostReviews && summary.totalReviewCount > 0 && (
          <button
            type="button"
            onClick={onOpenHostReviews}
            data-testid="mate-host-trust-open-reviews"
            className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 dark:border-border dark:bg-secondary dark:text-white dark:hover:bg-secondary/80"
          >
            전체 후기 {summary.totalReviewCount}개
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="min-w-0 rounded-xl bg-gray-50 p-2.5 dark:bg-secondary/60">
          <p className="text-xs text-gray-500 dark:text-white/70">평균 평점</p>
          <p
            data-testid="mate-host-trust-rating"
            className="mt-0.5 text-base font-black tabular-nums text-primary dark:text-primary-light"
          >
            {summary.totalReviewCount > 0 ? `★ ${summary.averageRating.toFixed(1)}` : '-'}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-gray-50 p-2.5 dark:bg-secondary/60">
          <p className="text-xs text-gray-500 dark:text-white/70">긍정 후기</p>
          <p
            data-testid="mate-host-trust-positive"
            className="mt-0.5 text-base font-black tabular-nums text-gray-900 dark:text-white"
          >
            {summary.totalReviewCount > 0 ? `${summary.positiveReviewRate}%` : '-'}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-gray-50 p-2.5 dark:bg-secondary/60">
          <p className="text-xs text-gray-500 dark:text-white/70">완료 직관</p>
          <p
            data-testid="mate-host-trust-completed"
            className="mt-0.5 text-base font-black tabular-nums text-gray-900 dark:text-white"
          >
            {summary.completedHostPartyCount}회
          </p>
        </div>
      </div>

      {summary.recentHighlights.length > 0 ? (
        <ul
          data-testid="mate-host-trust-highlights"
          className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 dark:border-border/70"
        >
          {summary.recentHighlights.map((item, idx) => (
            <li
              key={`${idx}-${item.createdAt ?? idx}`}
              className="flex min-w-0 items-start justify-between gap-2 text-xs text-gray-700 dark:text-white/90"
            >
              <span className="min-w-0 flex-1 break-keep [overflow-wrap:anywhere]">“{item.comment}”</span>
              {item.rating != null && (
                <span className="flex-shrink-0 font-bold tabular-nums text-amber-600 dark:text-amber-300">
                  ★ {item.rating}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 break-keep text-xs text-gray-500 dark:text-white/70">
          아직 등록된 동행 후기가 없습니다. 첫 직관 메이트가 되어보세요.
        </p>
      )}
    </section>
  );
}
