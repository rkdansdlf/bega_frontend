import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import type { CheerPost } from '../../api/cheerApi';
import EndOfFeed from '../common/EndOfFeed';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import { UserProfilePenSquareIcon, UserProfileSpinnerIcon, UserProfileXCircleIcon } from './UserProfileIcons';

const CheerCard = lazy(() => import('../cheer/CheerCard'));

interface UserProfilePostsSectionProps {
    primaryColor: string;
    uniquePosts: CheerPost[];
    isPostsLoading: boolean;
    isPostsError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    onRetryPosts: () => void;
    visualQaPhase?: 'fallback' | 'resolved';
    visualQaRuntimeOverride?: ReactNode;
}

export default function UserProfilePostsSection({
    primaryColor,
    uniquePosts,
    isPostsLoading,
    isPostsError,
    hasNextPage,
    isFetchingNextPage,
    onRetryPosts,
    visualQaPhase: requestedVisualQaPhase,
    visualQaRuntimeOverride: visualQaRuntimeOverrideProp,
}: UserProfilePostsSectionProps) {
    const visualQaPhase = import.meta.env.PROD === true ? undefined : requestedVisualQaPhase;
    const visualQaRuntimeOverride = import.meta.env.PROD === true ? undefined : visualQaRuntimeOverrideProp;
    if (visualQaPhase === 'fallback') {
        return <div data-testid="user-profile-posts-section-fallback">게시글을 불러오는 중입니다.</div>;
    }
    if (visualQaPhase === 'resolved' && visualQaRuntimeOverride) {
        return <>{visualQaRuntimeOverride}</>;
    }

    if (isPostsLoading) {
        return (
            <div className="flex justify-center py-8 sm:py-10">
                <UserProfileSpinnerIcon className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
            </div>
        );
    }

    if (isPostsError && uniquePosts.length === 0) {
        return (
            <div className="rounded-2xl border border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] py-8 text-center sm:py-10">
                <UserProfileXCircleIcon className="mx-auto mb-3 h-10 w-10 text-red-600 dark:text-red-500" />
                <p className="mb-4 text-gray-600 dark:text-white">
                    게시글을 불러오지 못했습니다.
                </p>
                <Button variant="outline" className="sm:min-h-11" onClick={onRetryPosts}>
                    다시 시도
                </Button>
            </div>
        );
    }

    if (uniquePosts.length === 0) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] py-12 text-center sm:py-14">
                <UserProfilePenSquareIcon className="mx-auto mb-3 h-12 w-12 text-gray-300 dark:text-white" />
                <p className="text-gray-500 dark:text-white">
                    아직 작성한 게시글이 없습니다.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <Suspense
                fallback={
                    <div className="space-y-4">
                        {[0, 1].map((index) => (
                            <div
                                key={index}
                                className="rounded-xl border border-[var(--cheer-line-10)] bg-[var(--cheer-card-bg)] p-4"
                            >
                                <div className="mb-4 flex items-center gap-3">
                                    <Skeleton className="h-10 w-10 rounded-full" />
                                    <div className="space-y-2">
                                        <Skeleton className="h-4 w-24" />
                                        <Skeleton className="h-3 w-16" />
                                    </div>
                                </div>
                                <Skeleton className="mb-2 h-4 w-full" />
                                <Skeleton className="h-4 w-3/4" />
                            </div>
                        ))}
                    </div>
                }
            >
                <>
                    {uniquePosts.map((post) => (
                        <CheerCard key={post.id} post={post} teamColor={primaryColor} />
                    ))}
                </>
            </Suspense>
            {hasNextPage && isFetchingNextPage ? (
                <div className="flex justify-center py-4" data-testid="user-profile-posts-next-loader">
                    <UserProfileSpinnerIcon
                        className="h-6 w-6 animate-spin"
                        style={{ color: primaryColor }}
                    />
                </div>
            ) : null}
            {/* A failed next page keeps the posts already loaded; only the rest is offered again. */}
            {isPostsError && !isFetchingNextPage ? (
                <div role="alert" data-testid="user-profile-posts-next-error" className="flex flex-col items-center gap-3 py-4 text-center text-gray-600 dark:text-white">
                    <p>다음 게시글을 불러오지 못했습니다.</p>
                    <Button variant="outline" className="sm:min-h-11" onClick={onRetryPosts}>
                        다시 시도
                    </Button>
                </div>
            ) : null}
            {!hasNextPage ? <EndOfFeed /> : null}
        </div>
    );
}
