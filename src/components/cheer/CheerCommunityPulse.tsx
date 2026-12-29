import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { fetchHotPosts, type CheerPost } from '../../api/cheerApi';
import { fetchLeaderboard } from '../../api/leaderboardPublic';
import type { LeaderboardEntry } from '../../api/leaderboard';
import { extractPopularCheerTags } from '../../utils/cheerCommunityPulse';
import CheerBattleRecapCard from './CheerBattleRecapCard';

export type CheerCommunityPulseVisualQaStateOverride = {
  hotPosts?: Array<Pick<CheerPost, 'content'>>;
  hotPostsState?: 'loading' | 'error' | 'ready';
  weeklyLeaders?: LeaderboardEntry[];
  weeklyLeaderboardState?: 'loading' | 'error' | 'ready';
  onNavigate?: (path: string) => void;
};

export default function CheerCommunityPulse({
  visualQaStateOverride: requestedVisualQaStateOverride,
}: {
  visualQaStateOverride?: CheerCommunityPulseVisualQaStateOverride;
}) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : requestedVisualQaStateOverride;
  const navigate = useNavigate();
  const hotPostsQuery = useQuery({
    queryKey: ['cheer-hot', 'HYBRID'],
    queryFn: () => fetchHotPosts({ page: 0, size: 5, algorithm: 'HYBRID' }),
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    enabled: visualQaStateOverride === undefined,
  });
  const weeklyLeaderboardQuery = useQuery({
    queryKey: ['leaderboard', 'weekly', 0, 3],
    queryFn: () => fetchLeaderboard('weekly', 0, 3),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    enabled: visualQaStateOverride === undefined,
  });

  const hotPosts = visualQaStateOverride?.hotPosts ?? hotPostsQuery.data?.content ?? [];
  const hotPostsState = visualQaStateOverride?.hotPostsState
    ?? (hotPostsQuery.isLoading ? 'loading' : hotPostsQuery.isError ? 'error' : 'ready');
  const weeklyLeaders = visualQaStateOverride?.weeklyLeaders ?? weeklyLeaderboardQuery.data?.content ?? [];
  const weeklyLeaderboardState = visualQaStateOverride?.weeklyLeaderboardState
    ?? (weeklyLeaderboardQuery.isLoading ? 'loading' : weeklyLeaderboardQuery.isError ? 'error' : 'ready');
  const popularTags = extractPopularCheerTags(hotPosts);
  const goTo = (path: string) => {
    if (visualQaStateOverride?.onNavigate) {
      visualQaStateOverride.onNavigate(path);
      return;
    }
    navigate(path);
  };

  return (
    <div data-testid="cheer-community-pulse" className="space-y-4">
      <section className="rounded-2xl border border-border/70 bg-white p-4 dark:border-border dark:bg-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-body font-black text-slate-900 dark:text-white">인기 피드 태그</h2>
            <p className="mt-1 text-caption font-semibold text-slate-500 dark:text-slate-300">현재 인기 피드 5개 기준</p>
          </div>
          <span className="text-lg font-black text-slate-300 dark:text-slate-600">#</span>
        </div>
        {hotPostsState === 'loading' ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {[1, 2, 3].map((item) => <span key={item} className="h-8 w-20 animate-pulse rounded-full bg-slate-100 dark:bg-white/10" />)}
          </div>
        ) : popularTags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {popularTags.map((item) => (
              <button
              key={item.tag}
              type="button"
                data-testid="cheer-community-pulse-tag"
                className="min-h-11 rounded-full bg-slate-100 px-3 text-caption font-black text-slate-700 hover:bg-slate-200 dark:bg-secondary dark:text-white dark:hover:bg-slate-700"
                onClick={() => goTo(`/cheer?q=${encodeURIComponent(`#${item.tag}`)}`)}
              >
                #{item.tag} <span className="ml-1 text-slate-400 dark:text-slate-300">{item.count}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-caption font-semibold text-slate-500 dark:text-slate-300">
            {hotPostsState === 'error' ? '인기 피드 태그를 불러오지 못했습니다.' : '집계된 해시태그가 아직 없습니다.'}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-border/70 bg-white p-4 dark:border-border dark:bg-card">
        <div>
          <h2 className="text-body font-black text-slate-900 dark:text-white">주간 포인트 리더</h2>
          <p className="mt-1 text-caption font-semibold text-slate-500 dark:text-slate-300">이번 주 리더보드 점수 기준</p>
        </div>
        {weeklyLeaderboardState === 'loading' ? (
          <div className="mt-3 space-y-2">
            {[1, 2, 3].map((item) => <div key={item} className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-white/10" />)}
          </div>
        ) : weeklyLeaders.length > 0 ? (
          <ol className="mt-3 space-y-2">
            {weeklyLeaders.map((leader) => (
              <li key={`${leader.rank}-${leader.handle || leader.userName}`}>
                <button
                  type="button"
                  data-testid="cheer-community-pulse-leader"
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-slate-50 dark:hover:bg-input/50"
                  onClick={() => goTo(leader.handle ? `/profile/${leader.handle.startsWith('@') ? leader.handle : `@${leader.handle}`}` : '/leaderboard')}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-caption font-black text-slate-700 dark:bg-secondary dark:text-white">
                    {leader.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body font-black text-slate-900 dark:text-white">{leader.userName}</span>
                  <span className="shrink-0 text-caption font-black tabular-nums text-slate-500 dark:text-slate-300">{leader.score.toLocaleString()} P</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-caption font-semibold text-slate-500 dark:text-slate-300">
            {weeklyLeaderboardState === 'error' ? '주간 리더보드를 불러오지 못했습니다.' : '이번 주 집계 데이터가 아직 없습니다.'}
          </p>
        )}
      </section>

      {visualQaStateOverride === undefined ? (
        <CheerBattleRecapCard onOpenComposer={() => goTo('/cheer/write')} />
      ) : null}
    </div>
  );
}
