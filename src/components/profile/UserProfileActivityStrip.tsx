import { useEffect, useState } from 'react';
import {
  fetchPublicProfileActivitySummary,
  type PublicProfileActivitySummary,
} from '../../api/profileActivityPublic';

export interface UserProfileActivityStripProps {
  handle?: string | null;
  accentColor?: string;
  initialSummary?: PublicProfileActivitySummary | null;
}

export default function UserProfileActivityStrip({
  handle,
  accentColor,
  initialSummary = null,
}: UserProfileActivityStripProps) {
  const [summary, setSummary] = useState<PublicProfileActivitySummary | null>(initialSummary);

  useEffect(() => {
    const trimmed = handle?.trim();
    if (!trimmed) {
      setSummary(null);
      return;
    }
    if (initialSummary) {
      setSummary(initialSummary);
      return;
    }

    const controller = new AbortController();
    void fetchPublicProfileActivitySummary(trimmed, controller.signal)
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
  }, [handle, initialSummary]);

  if (!handle?.trim() || !summary) {
    return null;
  }

  return (
    <section
      aria-label="팬 활동 요약"
      data-testid="user-profile-activity-strip"
      className="px-4 sm:px-6 mb-6"
    >
      <div className="min-w-0 rounded-xl border border-gray-200/80 bg-[var(--cheer-sub-card)] p-4 dark:border-border">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            팬 활동 요약
          </h3>
          <span
            data-testid="user-profile-activity-tier"
            className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-white"
            style={accentColor ? { backgroundColor: accentColor } : undefined}
          >
            {summary.activityTier}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 text-center sm:grid-cols-3">
          <div className="min-w-0 rounded-lg bg-white/90 p-2.5 dark:bg-card/80">
            <p className="break-keep text-xs text-gray-500 dark:text-white/70">응원글</p>
            <p
              data-testid="user-profile-activity-posts"
              className="mt-0.5 text-base font-extrabold tabular-nums text-gray-900 dark:text-white"
            >
              {summary.cheerPostCount}
            </p>
          </div>
          <div className="min-w-0 rounded-lg bg-white/90 p-2.5 dark:bg-card/80">
            <p className="break-keep text-xs text-gray-500 dark:text-white/70">직관 기록</p>
            <p
              data-testid="user-profile-activity-diaries"
              className="mt-0.5 text-base font-extrabold tabular-nums text-gray-900 dark:text-white"
            >
              {summary.diaryCount}
            </p>
          </div>
          <div className="min-w-0 rounded-lg bg-white/90 p-2.5 dark:bg-card/80">
            <p className="break-keep text-xs text-gray-500 dark:text-white/70">메이트 참여</p>
            <p
              data-testid="user-profile-activity-mates"
              className="mt-0.5 text-base font-extrabold tabular-nums text-gray-900 dark:text-white"
            >
              {summary.totalMateCount}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
