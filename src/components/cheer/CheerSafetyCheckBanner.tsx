import { useEffect, useState } from 'react';
import { checkCheerPostSafety, type AiModerationResult } from '../../api/aiModeration';
import { resolveModerationGuidance } from '../../utils/aiModerationGuidance';

interface CheerSafetyCheckBannerProps {
  content: string;
  disabled?: boolean;
  initialResult?: AiModerationResult | null;
}

const TONE_CLASS_MAP = {
  safe: 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100',
  warning: 'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100',
  danger: 'border-rose-200 bg-rose-50/90 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-100',
} as const;

export default function CheerSafetyCheckBanner({
  content,
  disabled = false,
  initialResult = null,
}: CheerSafetyCheckBannerProps) {
  const [result, setResult] = useState<AiModerationResult | null>(initialResult);
  const [checkedContent, setCheckedContent] = useState<string>(initialResult ? content.trim() : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedContent = content.trim();
  const isStale = Boolean(result && checkedContent !== trimmedContent);

  useEffect(() => {
    if (!trimmedContent) {
      setResult(null);
      setCheckedContent('');
      setError(null);
    }
  }, [trimmedContent]);

  const handleRunSafetyCheck = async () => {
    if (!trimmedContent || loading || disabled) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const moderationResult = await checkCheerPostSafety(trimmedContent);
      setResult(moderationResult);
      setCheckedContent(trimmedContent);
    } catch {
      setError('AI 안전 점검을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const guidance = result && !isStale ? resolveModerationGuidance(result) : null;

  return (
    <div
      data-testid="cheer-safety-check-banner"
      className="mt-2 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="cheer-safety-check-btn"
          onClick={handleRunSafetyCheck}
          disabled={disabled || loading || !trimmedContent}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--cheer-line-10)] px-3 py-1 text-caption font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {loading ? 'AI 안전 점검 중...' : result && !isStale ? 'AI 안전 다시 점검' : 'AI 안전 점검'}
        </button>
        {isStale ? (
          <span className="text-caption text-slate-500 dark:text-slate-400">
            내용이 변경되었습니다. 다시 점검할 수 있습니다.
          </span>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-caption text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </p>
      ) : null}

      {result && guidance ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="cheer-safety-check-result"
          className={`rounded-xl border px-3 py-2.5 text-caption ${TONE_CLASS_MAP[guidance.tone]}`}
        >
          <div className="flex flex-wrap items-center gap-2 font-bold">
            <span>{guidance.riskLabel}</span>
            <span className="rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-semibold dark:bg-white/10">
              {guidance.categoryLabel}
            </span>
            <span className="text-[11px] font-medium opacity-75">
              {result.decisionSource}
            </span>
          </div>
          <p className="mt-1 leading-relaxed">{result.reason || guidance.composerHint}</p>
          {guidance.tone !== 'safe' ? (
            <p className="mt-1 text-[11px] opacity-85">{guidance.composerHint}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
