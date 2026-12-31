import { useEffect, useState } from 'react';
import { triageAdminReportSafety, type AiModerationResult } from '../../api/aiModeration';
import {
  buildAdminTriageInput,
  formatAdminTriageMemoLine,
  resolveModerationGuidance,
} from '../../utils/aiModerationGuidance';

interface AdminReportAiTriageCardProps {
  reportId: number;
  postContent?: string | null;
  postPreview?: string | null;
  reportReason?: string | null;
  onApplyMemo?: (memoLine: string) => void;
  initialResult?: AiModerationResult | null;
}

const BADGE_CLASS_MAP = {
  safe: 'border-emerald-700/70 bg-emerald-950/60 text-emerald-200',
  warning: 'border-amber-600/70 bg-amber-950/60 text-amber-200',
  danger: 'border-rose-700/70 bg-rose-950/60 text-rose-200',
} as const;

export default function AdminReportAiTriageCard({
  reportId,
  postContent,
  postPreview,
  reportReason,
  onApplyMemo,
  initialResult = null,
}: AdminReportAiTriageCardProps) {
  const [result, setResult] = useState<AiModerationResult | null>(initialResult);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(initialResult);
    setError(null);
  }, [reportId, initialResult]);

  const triageInput = buildAdminTriageInput(postContent ?? postPreview, reportReason);

  const handleAnalyze = async () => {
    if (!triageInput || loading) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const nextResult = await triageAdminReportSafety(triageInput);
      setResult(nextResult);
    } catch {
      setError('AI 신고 트리아지 분석에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const guidance = result ? resolveModerationGuidance(result) : null;

  return (
    <section
      data-testid="admin-report-ai-triage-card"
      className="min-w-0 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-caption"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-200">AI 신고 위험도 트리아지</h3>
        <button
          type="button"
          data-testid="admin-report-ai-triage-run"
          onClick={handleAnalyze}
          disabled={loading || !triageInput}
          className="min-h-11 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-caption font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'AI 분석 중...' : result ? 'AI 다시 분석' : 'AI 위험도 분석'}
        </button>
      </div>

      {!triageInput ? (
        <p className="mt-2 text-slate-400">분석할 신고 사유 또는 게시물 내용이 없습니다.</p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-rose-300">
          {error}
        </p>
      ) : null}

      {result && guidance ? (
        <div
          data-testid="admin-report-ai-triage-result"
          className={`mt-3 rounded-lg border p-3 ${BADGE_CLASS_MAP[guidance.tone]}`}
        >
          <div className="flex flex-wrap items-center gap-2 font-bold">
            <span>{guidance.riskLabel}</span>
            <span className="rounded bg-black/30 px-2 py-0.5 text-11">
              {guidance.categoryLabel}
            </span>
            <span className="rounded bg-black/30 px-2 py-0.5 text-11">
              {result.action} · {result.decisionSource}
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed [overflow-wrap:anywhere]">{result.reason}</p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
            <span className="font-semibold">권장 조치: {guidance.recommendedActionLabel}</span>
            {onApplyMemo ? (
              <button
                type="button"
                data-testid="admin-report-ai-triage-apply-memo"
                onClick={() => onApplyMemo(formatAdminTriageMemoLine(result))}
                className="min-h-11 rounded-md bg-white/10 px-2.5 py-1 text-11 font-semibold text-white hover:bg-white/20"
              >
                권장 근거 메모 반영
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
