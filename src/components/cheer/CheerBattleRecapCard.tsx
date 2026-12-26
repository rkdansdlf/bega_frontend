import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  fetchCheerBattleRecap,
  type CheerBattleGameRecap,
  type CheerBattleRecapResponse,
} from '../../api/cheerBattleRecap';

interface CheerBattleRecapCardProps {
  onOpenComposer?: () => void;
  initialRecap?: CheerBattleRecapResponse | null;
}

export default function CheerBattleRecapCard({
  onOpenComposer,
  initialRecap = null,
}: CheerBattleRecapCardProps) {
  const [recap, setRecap] = useState<CheerBattleRecapResponse | null>(initialRecap);

  useEffect(() => {
    if (initialRecap) {
      setRecap(initialRecap);
      return;
    }

    let cancelled = false;
    fetchCheerBattleRecap()
      .then((data) => {
        if (!cancelled) {
          setRecap(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRecap(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialRecap]);

  if (!recap || !Array.isArray(recap.games) || recap.games.length === 0) {
    return null;
  }

  const topGames = recap.games.slice(0, 3);

  const handleCopyShare = async (game: CheerBattleGameRecap) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(game.shareText);
        toast.success('응원 배틀 리캡 문구를 복사했습니다. 응원글에 붙여넣어 공유해 보세요!');
      }
    } catch {
      toast.error('클립보드 복사에 실패했습니다.');
    }
  };

  return (
    <section
      data-testid="cheer-battle-recap-card"
      className="rounded-2xl border border-border/70 bg-white p-4 dark:border-border dark:bg-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-body font-black text-slate-900 dark:text-white">오늘의 응원 배틀 리캡</h2>
          <p className="mt-1 text-caption font-semibold text-slate-500 dark:text-slate-300">
            누적 {recap.totalVotesAcrossGames.toLocaleString()}표 · {recap.date}
          </p>
        </div>
        {onOpenComposer ? (
          <button
            type="button"
            data-testid="cheer-battle-recap-write"
            onClick={onOpenComposer}
            className="min-h-9 shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-caption font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            응원글 쓰기
          </button>
        ) : null}
      </div>

      <ul className="mt-3 space-y-3">
        {topGames.map((game) => {
          const awayWidth = Math.max(8, Math.min(92, Math.round(game.awayVoteRate)));
          const winnerLabel = game.totalVotes === 0
            ? '투표 대기'
            : game.battleWinnerTeam === 'DRAW'
              ? '50:50 접전'
              : `${game.battleWinnerTeam} 화력 우세`;

          return (
            <li
              key={game.gameId}
              className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-secondary/60"
            >
              <div className="flex items-center justify-between gap-2 text-caption font-black text-slate-900 dark:text-white">
                <span>
                  {game.awayTeam} vs {game.homeTeam}
                  {game.awayScore != null && game.homeScore != null
                    ? ` (${game.awayScore}:${game.homeScore})`
                    : ''}
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-11 font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                  {winnerLabel}
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${awayWidth}%` }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between text-11 font-semibold text-slate-500 dark:text-slate-300">
                <span>{game.awayTeam} {game.awayVoteRate}% ({game.awayVotes.toLocaleString()})</span>
                <span>{game.homeTeam} {game.homeVoteRate}% ({game.homeVotes.toLocaleString()})</span>
              </div>

              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  data-testid="cheer-battle-recap-share"
                  onClick={() => handleCopyShare(game)}
                  className="min-h-8 rounded-lg bg-slate-900 px-2.5 py-1 text-11 font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  리캡 문구 복사
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
