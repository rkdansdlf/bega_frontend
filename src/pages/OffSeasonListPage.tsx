import { lazy, Suspense } from 'react';

import type { OffSeasonListVisualQaStateOverride } from '../components/offseason/OffSeasonList';

const OffSeasonListRuntime = lazy(() => import('../components/offseason/OffSeasonList'));

export type OffSeasonListPageVisualQaOverride =
  | { phase: 'fallback' }
  | { phase: 'runtime'; runtime: OffSeasonListVisualQaStateOverride };

interface OffSeasonListPageProps {
  visualQaStateOverride?: OffSeasonListPageVisualQaOverride;
}

const offseasonListFallback = (
  <div
    className="min-h-screen bg-[#f4f7f5] pb-24 transition-colors dark:bg-[#000000]"
    data-testid="offseason-list-page-fallback"
  >
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-[16px] py-6 sm:px-6 md:gap-8 md:py-10">
      <div className="h-11 w-40 max-w-full rounded-full border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="rounded-32 bg-[#173b34] px-[16px] py-8 shadow-[0_24px_80px_-32px_rgba(16,37,32,0.9)] sm:px-6">
        <div className="h-5 w-32 max-w-full rounded-full bg-white/15" />
        <div className="mt-4 h-14 max-w-md rounded-2xl bg-white/10" />
        <div className="mt-3 h-6 max-w-lg rounded-xl bg-white/10" />
      </div>
      <div className="h-48 animate-pulse rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-[420px] animate-pulse rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  </div>
);

export default function OffSeasonListPage(props: OffSeasonListPageProps = {}) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;

  if (visualQaStateOverride?.phase === 'fallback') {
    return offseasonListFallback;
  }

  return (
    <Suspense fallback={offseasonListFallback}>
      <OffSeasonListRuntime
        visualQaStateOverride={visualQaStateOverride?.phase === 'runtime'
          ? visualQaStateOverride.runtime
          : undefined}
      />
    </Suspense>
  );
}
