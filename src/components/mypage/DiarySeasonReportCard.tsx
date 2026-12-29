import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import { fetchDiarySeasonReport, type DiarySeasonReport } from '../../api/diarySeasonReport';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { shareSeasonReport } from '../../utils/diarySeasonReportShare';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import { Button } from '../ui/button';

const copySummary = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('직관 리포트 요약이 복사되었습니다.');
  } catch {
    toast.error('클립보드 복사에 실패했습니다.');
  }
};

const shareReport = async (report: DiarySeasonReport) => {
  const outcome = await shareSeasonReport(navigator, {
    title: `${report.seasonYear} 시즌 직관 승률 리포트`,
    text: report.shareSummaryText,
  });
  if (outcome === 'unavailable') {
    await copySummary(report.shareSummaryText);
  }
};

export function DiarySeasonReportView({ report }: { report: DiarySeasonReport }) {
  const metrics = [
    {
      label: '올해 직관',
      value: `${report.totalCount}경기`,
      sub: `${report.totalWins}승 ${report.totalDraws}무 ${report.totalLosses}패`,
    },
    { label: '올해 승률', value: `${report.winRate.toFixed(1)}%` },
    { label: '최장 연승', value: `${report.longestWinStreak}연승`, sub: `현재 ${report.currentWinStreak}연승` },
    {
      label: '최다 방문 구장',
      value: report.mostVisitedStadium || '집계 중',
      sub: report.mostVisitedCount > 0 ? `${report.mostVisitedCount}회 방문` : undefined,
    },
  ];

  return (
    <div className="mypage-season-panel mb-4" data-testid="diary-season-report-card">
      <h2 className="mypage-season-panel-title break-keep">
        {report.seasonYear} 시즌 리포트 · {report.personaTitle}
      </h2>
      <p className="text-caption text-muted-foreground break-keep">{report.personaTagline}</p>

      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="min-w-0">
            <dt className="text-caption text-muted-foreground">{metric.label}</dt>
            <dd className="text-body font-bold tabular-nums break-keep">{metric.value}</dd>
            {metric.sub && <dd className="text-caption text-muted-foreground tabular-nums">{metric.sub}</dd>}
          </div>
        ))}
      </dl>

      {report.highlights.length > 0 && (
        <ul className="mt-4 space-y-1 text-caption break-keep">
          {report.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void shareReport(report)}>
          리포트 공유
        </Button>
        <Button size="sm" variant="outline" onClick={() => void copySummary(report.shareSummaryText)}>
          요약 복사
        </Button>
      </div>
    </div>
  );
}

export default function DiarySeasonReportCard() {
  const viewerScope = useViewerQueryScope();
  const { data, isError, refetch } = useQuery<DiarySeasonReport>({
    // 통계 키 아래에 두어 일기를 저장·삭제할 때 함께 갱신되게 한다.
    queryKey: [...PRIVATE_QUERY_KEYS.diaryStatistics(viewerScope), 'season-report'],
    queryFn: fetchDiarySeasonReport,
    staleTime: 5 * 60 * 1000,
  });

  if (data) {
    return <DiarySeasonReportView report={data} />;
  }

  return (
    <div className="mypage-season-panel mb-4" data-testid="diary-season-report-status">
      {isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-caption text-muted-foreground">시즌 리포트를 불러오지 못했어요.</p>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <p role="status" className="text-caption text-muted-foreground">시즌 리포트를 불러오는 중...</p>
      )}
    </div>
  );
}
