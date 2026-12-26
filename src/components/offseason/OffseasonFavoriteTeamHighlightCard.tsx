import { useEffect, useState } from 'react';
import {
  fetchOffseasonTeamSummary,
  type OffseasonTeamSummary,
} from '../../api/offseasonTeamSummary';
import { getTeamKoreanName } from '../../utils/teamNames';

interface OffseasonFavoriteTeamHighlightCardProps {
  favoriteTeamCode: string;
  isTeamFilterActive: boolean;
  onToggleTeamFilter: () => void;
  initialSummary?: OffseasonTeamSummary | null;
}

export default function OffseasonFavoriteTeamHighlightCard({
  favoriteTeamCode,
  isTeamFilterActive,
  onToggleTeamFilter,
  initialSummary = null,
}: OffseasonFavoriteTeamHighlightCardProps) {
  const [summary, setSummary] = useState<OffseasonTeamSummary | null>(initialSummary);
  const trimmedCode = favoriteTeamCode.trim();

  useEffect(() => {
    if (!trimmedCode) {
      setSummary(null);
      return;
    }
    if (initialSummary) {
      setSummary(initialSummary);
      return;
    }

    let cancelled = false;
    fetchOffseasonTeamSummary(trimmedCode)
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSummary(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [trimmedCode, initialSummary]);

  if (!trimmedCode || !summary) {
    return null;
  }

  const teamLabel = getTeamKoreanName(summary.teamCode) || summary.teamCode;

  return (
    <section
      data-testid="offseason-favorite-team-card"
      aria-label={`${teamLabel} 오프시즌 하이라이트`}
      className="rounded-3xl border border-emerald-200/80 bg-white/95 p-5 shadow-sm dark:border-emerald-800/60 dark:bg-zinc-900/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
            내 응원팀 오프시즌 요약
          </span>
          <h2 className="mt-1.5 break-words text-lg font-black text-zinc-900 dark:text-white">
            {teamLabel} 이적시장 하이라이트 ({summary.totalMovements}건)
          </h2>
        </div>

        <button
          type="button"
          data-testid="offseason-favorite-team-filter-toggle"
          onClick={onToggleTeamFilter}
          aria-pressed={isTeamFilterActive}
          className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 ${
            isTeamFilterActive
              ? 'bg-zinc-900 text-white dark:bg-emerald-500 dark:text-zinc-950'
              : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100 dark:hover:bg-emerald-900/60'
          }`}
        >
          {isTeamFilterActive ? '전체 구단 보기' : `${teamLabel}만 보기`}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          FA {summary.faCount}건
        </span>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          트레이드 {summary.tradeCount}건
        </span>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          외국인 {summary.foreignCount}건
        </span>
        {summary.otherCount > 0 ? (
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            기타 {summary.otherCount}건
          </span>
        ) : null}
      </div>

      {summary.recentHighlights.length === 0 ? (
        <p className="mt-3 break-words text-sm text-zinc-500 dark:text-zinc-400">
          아직 등록된 {teamLabel} 오프시즌 이동 소식이 없습니다.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {summary.recentHighlights.map((item) => (
            <li
              key={item.id}
              className="min-w-0 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="flex items-start justify-between gap-2 font-bold text-zinc-900 dark:text-white">
                <span className="min-w-0 break-words">
                  [{item.section}] {item.playerName}
                </span>
                <span className="shrink-0 text-11 font-medium text-zinc-500 dark:text-zinc-400">
                  {item.movementDate}
                </span>
              </div>
              {item.summary ? (
                <p className="mt-1 line-clamp-2 break-words text-zinc-600 dark:text-zinc-300">{item.summary}</p>
              ) : null}
              {item.contractValue ? (
                <p className="mt-1 break-words text-11 font-semibold text-emerald-700 dark:text-emerald-300">
                  규모: {item.contractValue}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
