import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { fetchDiarySeasonReport, type DiarySeasonReport } from '../../api/diarySeasonReport';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';

export default function DiarySeasonReportCard({ initialReport }: { initialReport?: DiarySeasonReport }) {
  const [copied, setCopied] = useState(false);
  const viewerScope = useViewerQueryScope();
  // 통계 키의 하위 키라서 일기 저장·삭제 때 통계와 함께 무효화된다.
  const { data } = useQuery({
    queryKey: [...PRIVATE_QUERY_KEYS.diaryStatistics(viewerScope), 'season-report'],
    queryFn: fetchDiarySeasonReport,
    enabled: !initialReport,
    staleTime: 5 * 60 * 1000,
  });
  const report = initialReport ?? data;

  // 올해 기록만 담는 리포트는 누적 통계로 대신 만들 수 없어, 응답이 없으면 숨긴다.
  if (!report) {
    return null;
  }

  // 올해 첫 직관 전에는 승률과 하이라이트를 보여 줄 기록이 없다.
  const hasGames = report.totalCount > 0;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(report.shareSummaryText);
      setCopied(true);
      toast.success('직관 리포트 요약이 복사되었습니다.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('클립보드 복사에 실패했습니다.');
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${report.seasonYear} 시즌 직관 승률 리포트`,
          text: report.shareSummaryText,
        });
        return;
      } catch (error) {
        // 사용자가 공유 시트를 닫은 경우에는 복사하지 않는다.
        if (error instanceof Error && error.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopySummary();
  };

  return (
    <section
      data-testid="diary-season-report-card"
      aria-label="시즌 직관 승률 리포트 카드"
      className="mb-5 overflow-hidden rounded-xl border border-border bg-card p-5 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary dark:bg-primary/25 dark:text-primary-light">
            {report.seasonYear} 시즌 직관 리포트
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {report.personaTitle}
          </h2>
          <p className="text-sm text-muted-foreground">
            {report.personaTagline}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            리포트 공유
          </button>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            {copied ? '복사됨' : '요약 복사'}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-muted px-3 py-2.5">
          <p className="text-xs text-muted-foreground">올해 직관</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{report.totalCount}경기</p>
          <p className="text-xs text-muted-foreground">
            {report.totalWins}승 {report.totalDraws}무 {report.totalLosses}패
          </p>
        </div>
        <div className="rounded-xl bg-muted px-3 py-2.5">
          <p className="text-xs text-muted-foreground">직관 승률</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-primary dark:text-primary-light">
            {hasGames ? `${report.winRate.toFixed(1)}%` : '-'}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasGames ? '올해 기준' : '기록 대기'}
          </p>
        </div>
        <div className="rounded-xl bg-muted px-3 py-2.5">
          <p className="text-xs text-muted-foreground">최장 연승</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums">{report.longestWinStreak}연승</p>
          <p className="text-xs text-muted-foreground">
            현재 {report.currentWinStreak}연승
          </p>
        </div>
        <div className="rounded-xl bg-muted px-3 py-2.5">
          <p className="text-xs text-muted-foreground">최애 구장</p>
          <p className="mt-0.5 truncate text-base font-bold">
            {report.mostVisitedStadium || '집계 중'}
          </p>
          <p className="text-xs text-muted-foreground">
            {report.mostVisitedCount > 0 ? `${report.mostVisitedCount}회 방문` : '기록 대기'}
          </p>
        </div>
      </div>

      {hasGames && report.highlights.length > 0 && (
        <ul className="mt-3.5 flex flex-wrap gap-1.5">
          {report.highlights.map((item) => (
            <li
              key={item}
              className="rounded-md bg-muted px-2.5 py-1 text-xs text-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
