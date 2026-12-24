import { lazy, Suspense } from 'react';

import type { OffSeasonHomeVisualQaStateOverride } from '../components/offseason/OffSeasonHome';

const OffSeasonHomeRuntime = lazy(() => import('../components/offseason/OffSeasonHome'));

export type OffSeasonHomePageVisualQaOverride =
  | { phase: 'fallback' }
  | { phase: 'runtime'; runtime: OffSeasonHomeVisualQaStateOverride };

interface OffSeasonHomePageProps {
  visualQaStateOverride?: OffSeasonHomePageVisualQaOverride;
}

const offseasonHomeFallback = (
  <div
    className="min-h-screen bg-gray-50 px-4 py-6 transition-colors dark:bg-background sm:px-6 md:px-6 md:py-8"
    data-testid="offseason-home-page-fallback"
  >
    <div className="space-y-6 md:space-y-8">
      <div className="h-11 w-44 rounded-lg bg-white dark:bg-card" />
      <div className="rounded-2xl bg-primary px-6 py-6 shadow-sm">
        <div className="h-5 w-36 rounded-full bg-white/20" />
        <div className="mt-3 h-8 max-w-md rounded-2xl bg-white/15" />
        <div className="mt-3 h-6 max-w-sm rounded-xl bg-white/10" />
      </div>
      <div className="h-20 rounded-2xl border border-border bg-card" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="h-44 animate-pulse rounded-3xl border border-gray-200 bg-white dark:border-border dark:bg-card"
          />
        ))}
      </div>
    </div>
  </div>
);

export default function OffSeasonHomePage(props: OffSeasonHomePageProps = {}) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;

  if (visualQaStateOverride?.phase === 'fallback') {
    return offseasonHomeFallback;
  }

  return (
    <Suspense fallback={offseasonHomeFallback}>
      <OffSeasonHomeRuntime
        visualQaStateOverride={visualQaStateOverride?.phase === 'runtime'
          ? visualQaStateOverride.runtime
          : undefined}
      />
    </Suspense>
  );
}
