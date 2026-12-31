import type {
  StreakMilestoneBadge,
  StreakMilestoneSummary,
} from '../../api/leaderboardStreakMilestones';

const getStatusLabel = ({ achieved, nextTarget }: StreakMilestoneBadge) => {
  if (nextTarget) {
    return achieved ? '다시 도전 중' : '도전 중';
  }
  return achieved ? '달성' : '미달성';
};

export default function LeaderboardStreakMilestoneCard({
  summary,
}: {
  summary: StreakMilestoneSummary | null;
}) {
  if (!summary) {
    return null;
  }

  return (
    <section
      aria-label="예측 연승 마일스톤"
      data-testid="leaderboard-streak-milestone-card"
      className="mx-auto mt-6 min-w-0 max-w-5xl rounded-xl border border-border bg-card p-4 [overflow-wrap:anywhere]"
    >
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h2 className="break-keep text-body font-bold text-foreground">연속 적중 마일스톤</h2>
        <p
          data-testid="leaderboard-streak-current"
          className="break-keep text-caption tabular-nums text-muted-foreground"
        >
          현재 {summary.currentStreak}연승 · 최고 {summary.maxStreak}연승
        </p>
      </div>
      <p
        data-testid="leaderboard-streak-milestone-headline"
        className="mt-1 break-keep text-caption text-foreground"
      >
        {summary.headline}
      </p>

      <div
        role="progressbar"
        aria-label={`${summary.nextMilestoneTarget}연승 목표 진행률`}
        aria-valuenow={summary.progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${summary.progressPercent}%` }}
        />
      </div>

      <ul
        data-testid="leaderboard-streak-badge-list"
        className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(5rem,100%),1fr))] gap-2"
      >
        {summary.milestones.map((badge) => (
          <li
            key={badge.targetStreak}
            className={`min-w-0 rounded-lg px-2 py-2 text-center text-caption break-keep tabular-nums ${
              badge.nextTarget ? 'bg-primary/10' : 'bg-muted'
            }`}
          >
            <p
              className={`font-bold ${
                badge.achieved || badge.nextTarget ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              {badge.targetStreak}연승
            </p>
            <p className="text-muted-foreground">{getStatusLabel(badge)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
