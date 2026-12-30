import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { CheerPost } from '../../api/cheerApi';
import { useCheerPost, useCheerMutations } from '../../hooks/useCheerQueries';
import { useAuthProfileSnapshot, useAuthSession } from '../../store/authStore';
import { parseError } from '../../utils/errorUtils';
import { buildLoginPath, getCurrentRelativeUrl } from '../../utils/loginRedirect';
import { resolveCheerLikeActionPostId, resolveCheerLikeDisplayCount } from '../../utils/cheerLikeState';
import { useConfirmDialog } from '../contexts/ConfirmDialogContext';
import { Button } from '../ui/button';

const LazyCheerDetailContent = lazy(() => import('./CheerDetailContent'));
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export type CheerDetailVisualQaStateOverride = {
    selectedPost: CheerPost | null;
    loading: boolean;
    error?: Error | null;
    isLoggedIn: boolean;
    authUserId?: number | null;
    authUserEmail?: string | null;
    authUserName?: string | null;
    authUserHandle?: string | null;
    authUserProfileImageUrl?: string | null;
    onRetry?: () => void;
};

export default function CheerDetail({
    visualQaStateOverride,
}: {
    visualQaStateOverride?: CheerDetailVisualQaStateOverride;
}) {
    const { postId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [isHighlighted] = useState(() => Boolean((location.state as { highlightCheerPost?: boolean } | null)?.highlightCheerPost));
    const {
        userId: authUserId,
        userEmail: authUserEmail,
        userName: authUserName,
        userHandle: authUserHandle,
        userProfileImageUrl: authUserProfileImageUrl,
    } = useAuthProfileSnapshot();
    const { isLoggedIn: sessionIsLoggedIn } = useAuthSession();
    const { confirm } = useConfirmDialog();
    const resolvedAuthUserId = visualQaStateOverride ? visualQaStateOverride.authUserId ?? null : authUserId;
    const resolvedAuthUserEmail = visualQaStateOverride ? visualQaStateOverride.authUserEmail ?? null : authUserEmail;
    const resolvedAuthUserName = visualQaStateOverride ? visualQaStateOverride.authUserName ?? null : authUserName;
    const resolvedAuthUserHandle = visualQaStateOverride ? visualQaStateOverride.authUserHandle ?? null : authUserHandle;
    const resolvedAuthUserProfileImageUrl = visualQaStateOverride
        ? visualQaStateOverride.authUserProfileImageUrl ?? null
        : authUserProfileImageUrl;
    const isLoggedIn = visualQaStateOverride?.isLoggedIn ?? sessionIsLoggedIn;
    const authUserDisplayName = resolvedAuthUserName || resolvedAuthUserEmail || '나';
    const areCommentRepliesAvailable = false;

    const parsedPostId = postId ? parseInt(postId, 10) : 0;
    const selectedPostQuery = useCheerPost(parsedPostId, {
        retry: false,
        enabled: visualQaStateOverride === undefined,
    });
    const selectedPost = visualQaStateOverride
        ? visualQaStateOverride.selectedPost
        : selectedPostQuery.data;
    const loading = visualQaStateOverride?.loading ?? selectedPostQuery.isLoading;
    const error = visualQaStateOverride ? visualQaStateOverride.error ?? null : selectedPostQuery.error;
    const refetchPost = () => {
        if (visualQaStateOverride) {
            visualQaStateOverride.onRetry?.();
            return Promise.resolve();
        }
        return selectedPostQuery.refetch();
    };
    const {
        toggleLikeMutation,
        toggleBookmarkMutation,
        deletePostMutation,
        repostMutation,
        cancelRepostMutation,
    } = useCheerMutations();

    useIsomorphicLayoutEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, [parsedPostId, selectedPost?.id]);

    const [commentCount, setCommentCount] = useState(0);
    const [isRepostMenuOpen, setIsRepostMenuOpen] = useState(false);
    const [isOwnerMenuOpen, setIsOwnerMenuOpen] = useState(false);
    const [isQuoteEditorOpen, setIsQuoteEditorOpen] = useState(false);
    const [hasMountedQuoteEditor, setHasMountedQuoteEditor] = useState(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    const [hasMountedReportModal, setHasMountedReportModal] = useState(false);

    const resolvedPostId = useMemo(() => {
        if (!selectedPost) return parsedPostId;
        if (selectedPost.repostType === 'SIMPLE' && selectedPost.originalPost?.id) {
            return selectedPost.originalPost.id;
        }
        return selectedPost.id;
    }, [parsedPostId, selectedPost]);

    const likeTargetPostId = useMemo(() => {
        if (!selectedPost) return parsedPostId;
        return resolveCheerLikeActionPostId(selectedPost);
    }, [parsedPostId, selectedPost]);

    const shouldLoadSeparateLikeTarget = Boolean(
        selectedPost && likeTargetPostId && likeTargetPostId !== selectedPost.id
    );

    const { data: likeInteractionPost } = useCheerPost(likeTargetPostId, {
        enabled: visualQaStateOverride === undefined && shouldLoadSeparateLikeTarget,
    });
    const { data: interactionPost } = useCheerPost(resolvedPostId, {
        enabled: visualQaStateOverride === undefined,
    });

    const interactionTargetPost = interactionPost ?? selectedPost;
    const interactionLikeTargetPost = likeInteractionPost ?? selectedPost;
    const interactionLikeCount = interactionLikeTargetPost
        ? resolveCheerLikeDisplayCount(interactionLikeTargetPost)
        : 0;
    const interactionLikedByMe = Boolean(interactionLikeTargetPost?.liked);
    const interactionRepostCount = interactionTargetPost?.repostCount ?? 0;
    const interactionRepostedByMe = Boolean(interactionTargetPost?.repostedByMe);
    const interactionBookmarked = Boolean(interactionTargetPost?.bookmarked);
    const interactionBookmarkCount = interactionTargetPost?.bookmarkCount ?? selectedPost?.bookmarkCount ?? 0;

    useEffect(() => {
        if (selectedPost) {
            setCommentCount(selectedPost.commentCount ?? 0);
        }
    }, [selectedPost]);

    useEffect(() => {
        if (isQuoteEditorOpen) {
            setHasMountedQuoteEditor(true);
        }
    }, [isQuoteEditorOpen]);

    useEffect(() => {
        if (isReportModalOpen) {
            setHasMountedReportModal(true);
        }
    }, [isReportModalOpen]);

    const redirectToLogin = () => {
        navigate(buildLoginPath(getCurrentRelativeUrl()));
    };

    const handleDelete = async () => {
        if (!selectedPost) return;
        const deleteConfirmed = await confirm({
            title: '게시글 삭제',
            description: '정말 삭제하시겠습니까?',
            confirmLabel: '삭제',
            variant: 'destructive',
        });
        if (!deleteConfirmed) return;
        try {
            await deletePostMutation.mutateAsync(selectedPost.id);
            navigate('/cheer');
        } catch (e) {
            const parsed = parseError(e);
            toast.error(parsed.message || '삭제 실패');
        }
    };

    const toggleLike = () => {
        if (!isLoggedIn) {
            redirectToLogin();
            return;
        }
        if (!likeTargetPostId) {
            toast.error('게시글 정보를 불러오지 못했습니다.');
            return;
        }
        toggleLikeMutation.mutate(likeTargetPostId);
    };

    const toggleBookmark = () => {
        if (!isLoggedIn) {
            redirectToLogin();
            return;
        }
        if (!resolvedPostId) {
            toast.error('게시글 정보를 불러오지 못했습니다.');
            return;
        }
        toggleBookmarkMutation.mutate(resolvedPostId);
    };

    const handleDisplayEdit = () => {
        if (selectedPost) {
            navigate(`/cheer/edit/${selectedPost.id}`);
        }
    };

    const handleSimpleRepost = () => {
        if (!selectedPost) return;
        if (!isLoggedIn) {
            redirectToLogin();
            return;
        }
        setIsRepostMenuOpen(false);
        const targetPostId =
            selectedPost.repostType === 'SIMPLE' && selectedPost.originalPost?.id
                ? selectedPost.originalPost.id
                : selectedPost.id;
        repostMutation.mutate(targetPostId);
    };

    const handleQuoteRepost = () => {
        if (!isLoggedIn) {
            redirectToLogin();
            return;
        }
        setIsRepostMenuOpen(false);
        setIsQuoteEditorOpen(true);
    };

    const handleCancelRepost = () => {
        if (!selectedPost) return;
        if (!isLoggedIn) {
            redirectToLogin();
            return;
        }
        setIsRepostMenuOpen(false);
        cancelRepostMutation.mutate(selectedPost.id);
    };

    const navigateToProfile = (handle?: string | null) => {
        if (!handle) return;
        navigate(`/profile/${handle}`);
    };

    if (loading && !selectedPost) {
        return (
            <div data-testid="cheer-detail-route" className="min-h-screen bg-[var(--cheer-page-bg)] font-sans pb-20">
                <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[var(--cheer-line-10)] bg-[var(--cheer-card-bg)]/80 px-4 backdrop-blur-md">
                    <div className="h-8 w-8 animate-skeleton-pulse rounded-full bg-[var(--cheer-chip-bg)]" />
                    <div className="mx-2 h-4 w-40 min-w-0 animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                    <div className="w-9" />
                </div>
                <div className="mx-auto max-w-3xl space-y-6 p-5">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 animate-skeleton-pulse rounded-full bg-[var(--cheer-chip-bg)]" />
                        <div className="min-w-0 flex-1 space-y-2">
                            <div className="h-3 w-24 max-w-full animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                            <div className="h-3 w-32 max-w-full animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                        </div>
                    </div>
                    <div className="space-y-3">
                        <div className="h-5 w-2/3 animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-4 w-full animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-4 w-5/6 animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                        <div className="h-4 w-4/6 animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                    </div>
                    <div className="h-40 animate-skeleton-pulse rounded-2xl bg-[var(--cheer-chip-bg)]" />
                </div>
            </div>
        );
    }

    if (error || !selectedPost) {
        const detailErrorMessage = error instanceof Error
            ? error.message
            : '게시글을 불러오지 못했습니다.';

        return (
            <div data-testid="cheer-detail-route" className="min-h-screen bg-[var(--cheer-page-bg)] font-sans px-4 py-12">
                <div className="mx-auto flex max-w-xl justify-center">
                    <div className="w-full rounded-3xl border border-[var(--cheer-line-10)] bg-[var(--cheer-card-bg)] p-[min(1.5rem,5vw)] text-center shadow-sm break-keep [overflow-wrap:anywhere]">
                        <p className="text-base font-bold text-slate-900 dark:text-white">
                            게시글을 불러오지 못했습니다.
                        </p>
                        <p className="mt-2 text-body font-bold text-slate-600 dark:text-white">
                            {detailErrorMessage}
                        </p>
                        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                            <Button size="touch" onClick={() => void refetchPost()}>
                                다시 시도
                            </Button>
                            <Button size="touch" variant="outline" onClick={() => navigate('/cheer')}>
                                목록으로 돌아가기
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div data-testid="cheer-detail-route" className="min-h-screen bg-[var(--cheer-page-bg)] font-sans pb-24 sm:pb-20">
            <div
                className={`mx-auto w-full max-w-[980px] px-4 sm:px-6 lg:px-8 ${isHighlighted ? 'rounded-3xl animate-cheer-highlight-flash' : ''}`}
            >
                <Suspense
                    fallback={(
                        <div className="mt-4 overflow-hidden rounded-3xl border border-[var(--cheer-line-10)] bg-[var(--cheer-card-bg)] p-5 shadow-sm">
                            <div className="mb-4 h-1.5 animate-skeleton-pulse rounded-full bg-[var(--cheer-chip-bg)]" />
                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <div className="h-10 w-10 shrink-0 animate-skeleton-pulse rounded-full bg-[var(--cheer-chip-bg)]" />
                                    <div className="min-w-0 flex-1 space-y-2">
                                        <div className="h-4 w-40 max-w-full animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                                        <div className="h-3 w-56 max-w-full animate-skeleton-pulse rounded bg-[var(--cheer-chip-bg)]" />
                                    </div>
                                </div>
                                <div className="h-32 animate-skeleton-pulse rounded-22 bg-[var(--cheer-chip-bg)]" />
                                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_196px]">
                                    <div className="h-64 animate-skeleton-pulse rounded-22 bg-[var(--cheer-chip-bg)]" />
                                    <div className="h-40 animate-skeleton-pulse rounded-18 bg-[var(--cheer-chip-bg)]" />
                                </div>
                            </div>
                        </div>
                    )}
                >
                    <LazyCheerDetailContent
                        parsedPostId={parsedPostId}
                        resolvedPostId={resolvedPostId}
                        selectedPost={selectedPost}
                        authUserId={resolvedAuthUserId}
                        authUserHandle={resolvedAuthUserHandle}
                        authUserDisplayName={authUserDisplayName}
                        authUserProfileImageUrl={resolvedAuthUserProfileImageUrl}
                        areCommentRepliesAvailable={areCommentRepliesAvailable}
                        commentCount={commentCount}
                        hasMountedQuoteEditor={hasMountedQuoteEditor}
                        hasMountedReportModal={hasMountedReportModal}
                        interactionBookmarked={interactionBookmarked}
                        interactionBookmarkCount={interactionBookmarkCount}
                        interactionLikeCount={interactionLikeCount}
                        interactionLikedByMe={interactionLikedByMe}
                        interactionRepostCount={interactionRepostCount}
                        interactionRepostedByMe={interactionRepostedByMe}
                        isLoggedIn={isLoggedIn}
                        isOwnerMenuOpen={isOwnerMenuOpen}
                        isQuoteEditorOpen={isQuoteEditorOpen}
                        isReportModalOpen={isReportModalOpen}
                        isRepostMenuOpen={isRepostMenuOpen}
                        confirm={confirm}
                        onCommentCountChange={setCommentCount}
                        onDeleteRequested={() => {
                            void handleDelete();
                        }}
                        onDisplayEdit={handleDisplayEdit}
                        onGoBack={() => navigate(-1)}
                        onNavigateToProfile={navigateToProfile}
                        onOwnerMenuOpenChange={setIsOwnerMenuOpen}
                        onQuoteEditorOpenChange={setIsQuoteEditorOpen}
                        onQuoteRepost={handleQuoteRepost}
                        onRedirectToLogin={redirectToLogin}
                        onReportModalOpenChange={setIsReportModalOpen}
                        onRepostMenuOpenChange={setIsRepostMenuOpen}
                        onSimpleRepost={handleSimpleRepost}
                        onToggleBookmark={toggleBookmark}
                        onToggleLike={toggleLike}
                        onCancelRepost={handleCancelRepost}
                    />
                </Suspense>
            </div>
        </div>
    );
}
