import { useQuery } from '@tanstack/react-query';
import { fetchHotPosts, type CheerPost } from '../../api/cheerApi';
import CheerCard from './CheerCard';
import { AlertCircleIcon, FlameIcon } from '../icons/CheerFlowIcons';

export type CheerHotVisualQaStateOverride = {
    hotPosts?: CheerPost[];
    hotPostsState?: 'loading' | 'error' | 'ready';
    onRetry?: () => void;
};

export default function CheerHot({
    visualQaStateOverride: requestedVisualQaStateOverride,
}: {
    visualQaStateOverride?: CheerHotVisualQaStateOverride;
}) {
    const visualQaStateOverride = import.meta.env?.PROD === true
        ? undefined
        : requestedVisualQaStateOverride;
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['cheer-hot', 'HYBRID'],
        queryFn: () => fetchHotPosts({ page: 0, size: 5, algorithm: 'HYBRID' }),
        staleTime: 3 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        enabled: visualQaStateOverride === undefined,
    });

    const hotPosts = visualQaStateOverride?.hotPosts ?? data?.content ?? [];
    const hotPostsState = visualQaStateOverride?.hotPostsState
        ?? (isLoading ? 'loading' : isError ? 'error' : 'ready');

    if (hotPostsState === 'loading') {
        return (
            <div data-testid="cheer-hot" className="bg-red-50/50 dark:bg-[var(--cheer-sub-card)] rounded-2xl p-5 border border-red-100 dark:border-border">
                <div className="flex items-center gap-2 mb-4">
                    <FlameIcon className="w-5 h-5 text-red-600 fill-red-500 dark:text-red-400 dark:fill-red-400" />
                    <h2 className="text-lg font-bold text-red-700 dark:text-red-400">인기 피드</h2>
                </div>
                <div className="space-y-3">
                    {[1, 2, 3].map((index) => (
                        <div key={index} className="rounded-lg border border-red-100 dark:border-border p-3 animate-pulse">
                            <div className="h-3 w-16 bg-red-100 dark:bg-[var(--cheer-chip-bg)] rounded" />
                            <div className="mt-2 h-4 w-full bg-red-100 dark:bg-[var(--cheer-chip-bg)] rounded" />
                            <div className="mt-2 h-4 w-5/6 bg-red-100 dark:bg-[var(--cheer-chip-bg)] rounded" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (hotPostsState === 'error') {
        return (
            <div data-testid="cheer-hot" className="bg-red-50/50 dark:bg-[var(--cheer-sub-card)] rounded-2xl p-5 border border-red-100 dark:border-border">
                <div className="flex items-center gap-2 mb-3">
                    <AlertCircleIcon className="w-5 h-5 text-red-600 dark:text-red-400" />
                    <h2 className="text-lg font-bold text-red-700 dark:text-red-400">인기 피드</h2>
                </div>
                <p className="text-body text-[#64748B] dark:text-white">데이터를 불러오지 못했습니다.</p>
                <p className="mt-1 text-body text-slate-500 dark:text-white">
                    네트워크 상태를 확인하고 다시 시도해 주세요
                </p>
                <button
                    type="button"
                    data-testid="cheer-hot-retry"
                    onClick={() => {
                        if (visualQaStateOverride?.onRetry) {
                            visualQaStateOverride.onRetry();
                            return;
                        }
                        void refetch();
                    }}
                    className="mt-3 min-h-11 rounded-full border border-red-200 dark:border-border px-4 py-1.5 text-body font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-input/50"
                >
                    다시 시도
                </button>
            </div>
        );
    }

    if (!hotPosts.length) {
        return (
            <div data-testid="cheer-hot" className="bg-red-50/50 dark:bg-[var(--cheer-sub-card)] rounded-2xl p-5 border border-red-100 dark:border-border">
                <div className="flex items-center gap-2 mb-4">
                    <FlameIcon className="w-5 h-5 text-red-600 fill-red-500 dark:text-red-400 dark:fill-red-400" />
                    <h2 className="text-lg font-bold text-red-700 dark:text-red-400">인기 피드</h2>
                </div>
                <p className="text-body text-[#64748B] dark:text-white">지금은 표시할 인기 글이 없습니다.</p>
            </div>
        );
    }

    return (
        <div data-testid="cheer-hot" className="bg-red-50/50 dark:bg-[var(--cheer-sub-card)] rounded-2xl p-5 border border-red-100 dark:border-border">
            <div className="flex items-center gap-2 mb-4">
                <FlameIcon className="w-5 h-5 text-red-600 fill-red-500 dark:text-red-400 dark:fill-red-400" />
                <h2 className="text-lg font-bold text-red-700 dark:text-red-400">인기 피드</h2>
            </div>

            <div className="space-y-3">
                {hotPosts.map(post => (
                    <CheerCard key={post.id} post={post} isHotItem />
                ))}
            </div>
        </div>
    );
}
