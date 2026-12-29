import { useEffect, useState } from 'react';

import { fetchAdminAiFeedbackSummary, type AdminAiFeedbackSummary } from '../../api/adminAiFeedback';
import { Button } from '../ui/button';

const PERIOD_OPTIONS = [7, 14, 30] as const;

interface AdminAiFeedbackQualityViewProps {
  summary: AdminAiFeedbackSummary | null;
  loading: boolean;
  error: boolean;
  days: number;
  onDaysChange: (days: number) => void;
  onRefresh: () => void;
}

const formatDateTime = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR');
};

export function AdminAiFeedbackQualityView({
  summary,
  loading,
  error,
  days,
  onDaysChange,
  onRefresh,
}: AdminAiFeedbackQualityViewProps) {
  const metrics = summary
    ? [
      { label: '총 피드백', value: summary.total_count.toLocaleString('ko-KR') },
      { label: '만족도', value: summary.total_count > 0 ? `${summary.satisfaction_rate}%` : '—' },
      { label: '좋아요', value: summary.up_count.toLocaleString('ko-KR') },
      { label: '싫어요', value: summary.down_count.toLocaleString('ko-KR') },
    ]
    : [];

  return (
    <section
      data-testid="admin-ai-feedback-quality-panel"
      aria-busy={loading}
      aria-labelledby="admin-ai-feedback-quality-title"
      className="min-w-0 space-y-4 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-4 [overflow-wrap:anywhere]"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <h3 id="admin-ai-feedback-quality-title" className="text-lg font-semibold text-white">
          챗봇 답변 평가
        </h3>
        <div className="flex flex-wrap gap-2">
          {PERIOD_OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              variant="ghost"
              aria-pressed={days === option}
              onClick={() => onDaysChange(option)}
              className={`min-h-11 ${days === option ? 'bg-slate-700 text-white' : 'text-slate-300'}`}
            >
              최근 {option}일
            </Button>
          ))}
          <Button type="button" variant="ghost" data-testid="admin-ai-feedback-refresh" onClick={onRefresh} disabled={loading} className="min-h-11 text-slate-300">
            새로고침
          </Button>
        </div>
      </div>

      {loading ? (
        <p role="status" className="text-caption text-slate-400">평가 집계를 불러오는 중...</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-caption text-red-300">평가 집계를 불러오지 못했습니다.</p>
      ) : null}

      {summary && !loading && !error ? (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metrics.map((metric) => (
              <div key={metric.label} className="min-w-0 rounded-xl border border-slate-800 bg-slate-800/50 p-3">
                <dt className="text-caption text-slate-400">{metric.label}</dt>
                <dd className="text-lg font-semibold text-white">{metric.value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <h4 className="text-caption font-semibold text-slate-200">싫어요가 많은 질문</h4>
              {summary.top_negative_questions.length === 0 ? (
                <p className="text-caption text-slate-400">해당 기간에 싫어요 평가가 없습니다.</p>
              ) : (
                <ol className="space-y-2">
                  {summary.top_negative_questions.map((item) => (
                    <li key={item.question} className="rounded-xl border border-slate-800 p-3 text-caption text-slate-300">
                      <p className="text-white">{item.question}</p>
                      <p>싫어요 {item.down_count}건{item.latest_reason ? ` · ${item.latest_reason}` : ''}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <h4 className="text-caption font-semibold text-slate-200">최근 싫어요 · 사실 제보</h4>
              {summary.recent_negative_items.length === 0 ? (
                <p className="text-caption text-slate-400">최근 항목이 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {summary.recent_negative_items.map((item) => (
                    <li key={item.feedback_id} className="rounded-xl border border-slate-800 p-3 text-caption text-slate-300">
                      <p className="text-white">{item.question}</p>
                      {item.reason ? <p>사유: {item.reason}</p> : null}
                      {item.corrected_fact ? <p className="text-amber-200">제보: {item.corrected_fact}</p> : null}
                      <p className="text-slate-400">
                        {formatDateTime(item.created_at)}{item.source ? ` · 출처: ${item.source}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default function AdminAiFeedbackQualityPanel() {
  const [days, setDays] = useState<number>(PERIOD_OPTIONS[0]);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<{ key: string; summary: AdminAiFeedbackSummary | null } | null>(null);
  const requestKey = `${days}:${reloadKey}`;

  useEffect(() => {
    let cancelled = false;
    fetchAdminAiFeedbackSummary(days).then(
      (summary) => { if (!cancelled) setResult({ key: requestKey, summary }); },
      () => { if (!cancelled) setResult({ key: requestKey, summary: null }); },
    );
    return () => { cancelled = true; };
  }, [days, requestKey]);

  const loading = result?.key !== requestKey;

  return (
    <AdminAiFeedbackQualityView
      summary={loading ? null : result.summary}
      loading={loading}
      error={!loading && result.summary === null}
      days={days}
      onDaysChange={setDays}
      onRefresh={() => setReloadKey((value) => value + 1)}
    />
  );
}
