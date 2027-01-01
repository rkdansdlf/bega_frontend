import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchPartyFavoriteSummary,
  type PartyFavoriteSummary,
} from '../../api/mateFavoriteSummary';

interface MateFavoriteClosingSoonCardProps {
  refreshKey?: number;
  /** Visual QA 하네스가 네트워크 없이 렌더할 때 주입한다. */
  initialSummary?: PartyFavoriteSummary;
}

export default function MateFavoriteClosingSoonCard({
  refreshKey = 0,
  initialSummary,
}: MateFavoriteClosingSoonCardProps = {}) {
  const [closingSoonOnly, setClosingSoonOnly] = useState(false);
  const [summary, setSummary] = useState<PartyFavoriteSummary | null>(initialSummary ?? null);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    if (initialSummary) {
      return;
    }

    const controller = new AbortController();
    setIsFailed(false);

    fetchPartyFavoriteSummary({ closingSoonOnly, closingSoonDays: 3, limit: 6 }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSummary(data);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') {
          return;
        }
        setIsFailed(true);
      });

    return () => controller.abort();
  }, [closingSoonOnly, initialSummary, refreshKey]);

  if (isFailed || !summary || summary.totalFavoriteCount === 0) {
    return null;
  }

  return (
    <MateFavoriteClosingSoonView
      summary={summary}
      closingSoonOnly={closingSoonOnly}
      onFilterChange={setClosingSoonOnly}
    />
  );
}

interface MateFavoriteClosingSoonViewProps {
  summary: PartyFavoriteSummary;
  closingSoonOnly: boolean;
  onFilterChange: (closingSoonOnly: boolean) => void;
}

export function MateFavoriteClosingSoonView({
  summary,
  closingSoonOnly,
  onFilterChange,
}: MateFavoriteClosingSoonViewProps) {
  const filters = [
    { id: 'all', value: false, label: `전체 찜 (${summary.totalFavoriteCount})` },
    { id: 'closing-soon', value: true, label: `마감 임박 (${summary.closingSoonCount})` },
  ];

  return (
    <section
      data-testid="mate-favorites-closing-soon-card"
      aria-label="찜한 파티 및 마감 임박 필터"
      className="mb-4 rounded-xl border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="break-keep text-body font-semibold text-foreground">내가 찜한 파티</h2>
        <div role="group" aria-label="찜 파티 필터" className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              data-testid={`mate-favorites-filter-${filter.id}`}
              aria-pressed={closingSoonOnly === filter.value}
              onClick={() => onFilterChange(filter.value)}
              className={`min-h-11 rounded-full border px-4 text-caption font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                closingSoonOnly === filter.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {summary.items.length === 0 ? (
        <p className="mt-3 text-caption text-muted-foreground">
          {closingSoonOnly ? '마감 임박한 찜 파티가 없습니다.' : '찜한 파티가 아직 없습니다.'}
        </p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {summary.items.map((item) => (
            <li key={item.partyId}>
              <Link
                to={`/mate/${item.partyId}`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-caption transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {item.awayTeam} @ {item.homeTeam}
                  </p>
                  <p className="truncate text-muted-foreground">
                    {item.stadium} · {item.section}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="font-semibold text-foreground">
                    {item.daysUntilGame === 0 ? 'D-DAY' : `D-${item.daysUntilGame}`}
                  </p>
                  <p className="text-muted-foreground">잔여 {item.remainingSeats}석</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
