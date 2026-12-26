import type { TicketAutoFillSummary } from '../../utils/ticketAutoFill';

interface MateTicketAutoFillSummaryProps {
  summary: TicketAutoFillSummary;
  onDismiss?: () => void;
}

export default function MateTicketAutoFillSummary({
  summary,
  onDismiss,
}: MateTicketAutoFillSummaryProps) {
  if (summary.filledLabels.length === 0 && summary.missingLabels.length === 0) {
    return null;
  }

  const confidencePercent = summary.confidence !== null
    ? Math.round(summary.confidence * 100)
    : null;

  return (
    <div
      data-testid="mate-ticket-autofill-summary"
      role="status"
      aria-live="polite"
      className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">티켓 OCR 자동 입력 완료</p>
            {summary.gameMatched && (
              <span className="rounded-full bg-emerald-600/15 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                KBO 일정 자동 매칭
              </span>
            )}
            {confidencePercent !== null && (
              <span className="text-xs text-emerald-700 dark:text-emerald-300">
                인식률 {confidencePercent}%
              </span>
            )}
          </div>
          {summary.filledLabels.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {summary.filledLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-md bg-white/90 px-2 py-0.5 text-xs font-medium text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-100 dark:ring-emerald-800"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="자동 입력 요약 닫기"
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            닫기
          </button>
        )}
      </div>

      {summary.missingLabels.length > 0 && (
        <p className="mt-2.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900/60">
          직접 확인·입력이 필요한 항목: {summary.missingLabels.join(', ')}
        </p>
      )}
    </div>
  );
}
