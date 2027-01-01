import { useEffect, useState } from 'react';
import {
  fetchWeeklyPredictionRecap,
  type WeeklyPredictionRecap,
} from '../../api/leaderboardWeeklyRecap';

const PERIOD_OPTIONS = [7, 14] as const;

export default function LeaderboardWeeklyRecapCard() {
  const [days, setDays] = useState<(typeof PERIOD_OPTIONS)[number]>(7);
  const [recap, setRecap] = useState<WeeklyPredictionRecap | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetchWeeklyPredictionRecap(days, controller.signal)
      .then((data) => setRecap(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      });

    return () => controller.abort();
  }, [days]);

  if (failed || !recap) {
    return null;
  }

  return <LeaderboardWeeklyRecapView recap={recap} days={days} onDaysChange={setDays} />;
}

interface LeaderboardWeeklyRecapViewProps {
  recap: WeeklyPredictionRecap;
  days: (typeof PERIOD_OPTIONS)[number];
  onDaysChange: (days: (typeof PERIOD_OPTIONS)[number]) => void;
}

export function LeaderboardWeeklyRecapView({
  recap,
  days,
  onDaysChange,
}: LeaderboardWeeklyRecapViewProps) {
  const rankDeltaLabel = recap.estimatedRankGain > 0
    ? `▲ ${recap.estimatedRankGain}계단 상승`
    : '순위 유지';

  return (
    <section
      data-testid="leaderboard-weekly-recap-card"
      aria-label="주간 예측 적중률 리캡"
      className="mt-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-800/60 dark:bg-emerald-950/25"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
              {recap.topEventLabel}
            </span>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {rankDeltaLabel}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {recap.periodStart} ~ {recap.periodEnd}
            </span>
          </div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white sm:text-base">
            {recap.headline}
          </h3>
        </div>

        <div role="group" aria-label="리캡 기간 선택" className="flex items-center gap-1 rounded-full bg-white/80 p-0.5 ring-1 ring-emerald-200/80 dark:bg-gray-900/70 dark:ring-emerald-800/60">
          {PERIOD_OPTIONS.map((option) => {
            const active = days === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => onDaysChange(option)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
                }`}
              >
                최근 {option}일
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-white/90 px-3 py-2.5 dark:bg-gray-900/70">
          <p className="text-xs text-gray-500 dark:text-gray-400">획득 점수</p>
          <p className="mt-0.5 text-base font-black text-emerald-700 dark:text-emerald-300">
            +{recap.periodScore.toLocaleString()}점
          </p>
        </div>
        <div className="rounded-xl bg-white/90 px-3 py-2.5 dark:bg-gray-900/70">
          <p className="text-xs text-gray-500 dark:text-gray-400">적중 / 이변</p>
          <p className="mt-0.5 text-base font-black text-gray-900 dark:text-white">
            {recap.correctPredictionCount}건 / {recap.upsetBonusCount}건
          </p>
        </div>
        <div className="rounded-xl bg-white/90 px-3 py-2.5 dark:bg-gray-900/70">
          <p className="text-xs text-gray-500 dark:text-gray-400">누적 적중률</p>
          <p className="mt-0.5 text-base font-black text-gray-900 dark:text-white">
            {recap.overallAccuracyPercent.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-xl bg-white/90 px-3 py-2.5 dark:bg-gray-900/70">
          <p className="text-xs text-gray-500 dark:text-gray-400">현재 연승</p>
          <p className="mt-0.5 text-base font-black text-amber-600 dark:text-amber-300">
            {recap.currentStreak}연승
          </p>
        </div>
      </div>
    </section>
  );
}
