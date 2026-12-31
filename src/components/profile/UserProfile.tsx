import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { fetchPublicUserProfileByHandle, PublicProfileError } from '../../api/profilePublic';
import { fetchUserPostsByHandle } from '../../api/cheerPublic';
import { getPublicFollowCounts, type FollowCountResponse, type FollowToggleResponse } from '../../api/followPublic';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { Button } from '../ui/button';
import {
    UserProfileArrowLeftIcon,
    UserProfileDiamondIcon,
    UserProfileMessageCircleIcon,
    UserProfilePenSquareIcon,
    UserProfileTrophyIcon,
    UserProfileUserIcon,
    UserProfileUsersIcon,
    UserProfileXCircleIcon,
} from './UserProfileIcons';
import { Skeleton } from '../ui/skeleton';
import { getTeamKoreanName } from '../../utils/teamNames';
import { getTeamTheme } from '../../utils/teamColors';
import { useTheme } from '../../hooks/useTheme';
import { getNextPageParamFromPageResponse } from '../../utils/pageResponsePagination';
import { useAuthProfileSnapshot, useAuthSession } from '../../store/authStore';
import { profileQueryKeys } from '../../hooks/profileQueryKeys';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { isViewerQueryScopeCurrent } from '../../utils/viewerQueryScope';

const FollowButton = lazy(() => import('./FollowButton'));
const UserListModal = lazy(() => import('./UserListModal'));
const UserProfilePostsSection = lazy(() => import('./UserProfilePostsSection'));
const UserProfileActivityStrip = lazy(() => import('./UserProfileActivityStrip'));

function ProfileBadge({
    className = '',
    style,
    children,
}: {
    className?: string;
    style?: CSSProperties;
    children: ReactNode;
}) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-body font-semibold ${className}`}
            style={style}
        >
            {children}
        </span>
    );
}

export interface UserProfileProps {
    visualQaPhase?: 'fallback' | 'resolved';
    visualQaRuntimeOverride?: ReactNode;
}

export default function UserProfile({
    visualQaPhase: requestedVisualQaPhase,
    visualQaRuntimeOverride: visualQaRuntimeOverrideProp,
}: UserProfileProps = {}) {
    const visualQaPhase = import.meta.env.PROD === true ? undefined : requestedVisualQaPhase;
    const visualQaRuntimeOverride = import.meta.env.PROD === true ? undefined : visualQaRuntimeOverrideProp;
    if (visualQaPhase === 'fallback') {
        return <div data-testid="user-profile-fallback">사용자 프로필을 불러오는 중입니다.</div>;
    }
    if (visualQaPhase === 'resolved' && visualQaRuntimeOverride) {
        return <>{visualQaRuntimeOverride}</>;
    }

    const { handle } = useParams<{ handle: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { isLoggedIn } = useAuthSession();
    const { userHandle: currentUserHandle } = useAuthProfileSnapshot();
    const viewerScope = useViewerQueryScope();
    const postsSectionRef = useRef<HTMLDivElement | null>(null);

    const [userListModalType, setUserListModalType] = useState<'followers' | 'following' | null>(null);

    // URL에 @가 없는 경우 붙여줌 (UX)
    const normalizedHandle = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : undefined;

    const {
        data: profile,
        isLoading: isProfileLoading,
        error: profileError,
        refetch: refetchProfile,
    } = useQuery({
        queryKey: profileQueryKeys.publicProfile(normalizedHandle, viewerScope),
        queryFn: () => fetchPublicUserProfileByHandle(normalizedHandle!),
        enabled: !!normalizedHandle,
        retry: 0,
    });

    // 팔로워/팔로잉 카운트 조회
    const { data: followCounts } = useQuery({
        queryKey: profileQueryKeys.followCounts(profile?.handle, viewerScope),
        queryFn: () => getPublicFollowCounts(profile!.handle),
        enabled: !!profile?.handle,
    });

    const {
        data: postsData,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading: isPostsLoading,
        isError: isPostsError,
        refetch: refetchPosts,
    } = useInfiniteQuery({
        queryKey: profileQueryKeys.userPosts(normalizedHandle, viewerScope),
        queryFn: ({ pageParam = 0 }) => fetchUserPostsByHandle(normalizedHandle!, pageParam),
        getNextPageParam: getNextPageParamFromPageResponse,
        enabled: !!profile?.handle, // Only fetch posts if user exists
        initialPageParam: 0,
    });

    // 팀 테마 색상 계산
    const { resolvedTheme } = useTheme();
    const theme = getTeamTheme(profile?.favoriteTeam, resolvedTheme === 'dark' ? 'dark' : 'light');

    const handleFollowChange = (response: FollowToggleResponse) => {
        if (!profile?.handle || !isViewerQueryScopeCurrent(viewerScope)) return;
        queryClient.setQueryData<FollowCountResponse>(profileQueryKeys.followCounts(profile.handle, viewerScope), (prev) => ({
            followerCount: response.followerCount,
            followingCount: response.followingCount,
            isFollowedByMe: response.following,
            notifyNewPosts: response.notifyNewPosts,
            blockedByMe: prev?.blockedByMe ?? false,
            blockingMe: prev?.blockingMe ?? false,
        }));
    };

    // Infinite scroll handler
    useEffect(() => {
        const handleScroll = () => {
            if (
                window.innerHeight + document.documentElement.scrollTop >=
                document.documentElement.offsetHeight - 500 &&
                hasNextPage &&
                !isFetchingNextPage &&
                !isPostsError
            ) {
                fetchNextPage();
            }
        };

        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [hasNextPage, isFetchingNextPage, isPostsError, fetchNextPage]);

    // 숫자 포맷 (1000 -> 1k)
    const formatCount = (count: number): string => {
        if (count >= 1000) {
            return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
        }
        return count.toString();
    };

    const scrollToPostsSection = () => {
        postsSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
        });
    };
    const userListModalTitle = userListModalType === 'followers' ? '팔로워' : '팔로잉';

    if (isProfileLoading) {
        return (
            <div className="max-w-2xl mx-auto pb-8">
                <div className="flex items-center px-4 py-4">
                    <Skeleton className="h-5 w-16" />
                </div>
                {/* 프로필 카드 스켈레톤 */}
                <div className="bg-[var(--cheer-card-bg)] shadow-sm border border-[var(--cheer-line-10)] overflow-hidden">
                    {/* 배너 */}
                    <Skeleton className="h-[150px] w-full" />
                    {/* 아바타 */}
                    <div className="px-6 -mt-[50px] relative z-10">
                        <div className="w-20 h-20 sm:w-[100px] sm:h-[100px] rounded-full p-1 bg-white dark:bg-border shadow-sm">
                            <Skeleton className="h-full w-full rounded-full" />
                        </div>
                    </div>
                    {/* 이름 & 핸들 */}
                    <div className="px-6 pt-4 pb-6 space-y-3">
                        <Skeleton className="h-8 w-40 max-w-full" />
                        <Skeleton className="h-4 w-28" />
                        <div className="flex flex-wrap gap-2">
                            <Skeleton className="h-6 w-20 rounded-full" />
                            <Skeleton className="h-6 w-24 rounded-full" />
                        </div>
                    </div>
                    {/* 통계 행 */}
                    <div className="flex items-center justify-around py-4 border-y border-[var(--cheer-line-10)]">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="text-center space-y-1">
                                <Skeleton className="h-6 w-12 mx-auto" />
                                <Skeleton className="h-4 w-14 mx-auto" />
                            </div>
                        ))}
                    </div>
                    {/* 바이오 */}
                    <div className="px-6 py-6">
                        <Skeleton className="h-20 w-full rounded-xl" />
                    </div>
                </div>
                {/* 게시글 섹션 스켈레톤 */}
                <div className="mt-6 px-4 space-y-4">
                    <Skeleton className="h-7 w-36 max-w-full" />
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="bg-[var(--cheer-card-bg)] border border-[var(--cheer-line-10)] rounded-xl p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <Skeleton className="h-10 w-10 rounded-full" />
                                <div className="min-w-0 space-y-1 flex-1">
                                    <Skeleton className="h-4 w-24 max-w-full" />
                                    <Skeleton className="h-3 w-16" />
                                </div>
                            </div>
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-4/5" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    const profileNotFound = profileError instanceof PublicProfileError && profileError.statusCode === 404;
    const profileErrorStatus = profileError instanceof PublicProfileError ? profileError.statusCode : null;
    const mayShowPreviousProfile = profileErrorStatus === null || profileErrorStatus >= 500
        || profileErrorStatus === 408 || profileErrorStatus === 429;
    if (profileError && !profileNotFound && (!profile || !mayShowPreviousProfile)) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center break-keep break-words px-4 text-center" role="alert">
                <UserProfileXCircleIcon className="mb-4 h-12 w-12 text-red-600 dark:text-red-500" />
                <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">프로필을 불러오지 못했습니다.</h2>
                <p className="mb-6 text-gray-500 dark:text-white">잠시 후 다시 시도해 주세요.</p>
                <button type="button" onClick={() => { void refetchProfile(); }}
                    className="min-h-11 rounded-lg px-3 font-semibold text-primary hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    다시 시도
                </button>
            </div>
        );
    }

    if (profileNotFound || !profile) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center break-keep break-words px-4 text-center">
                <UserProfileXCircleIcon className="h-12 w-12 text-red-600 dark:text-red-500 mb-4" />
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    사용자를 찾을 수 없습니다.
                </h2>
                <p className="mb-6 text-gray-500 dark:text-white">
                    존재하지 않거나 삭제된 사용자일 수 있습니다.
                </p>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="flex min-h-11 items-center rounded-lg px-3 text-primary font-semibold hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                    <UserProfileArrowLeftIcon className="w-4 h-4 mr-2" />
                    뒤로 가기
                </button>
            </div>
        );
    }

    // 중복 게시글 제거
    const allPosts = postsData?.pages.flatMap((page) => page.content) || [];
    const uniquePosts = allPosts.filter(
        (post, index, self) => index === self.findIndex((p) => p.id === post.id)
    );
    const totalPosts = postsData?.pages[0]?.totalElements || 0;

    const isOwnProfile = isLoggedIn && Boolean(currentUserHandle) && profile?.handle
        ? currentUserHandle === profile.handle
        : false;
    const isBlockedRelationship = Boolean(followCounts?.blockedByMe || followCounts?.blockingMe);
    const canMessageUser = Boolean(followCounts?.isFollowedByMe && !isBlockedRelationship);
    const messagePath = profile.handle
        ? `/messages/${encodeURIComponent(profile.handle.replace(/^@/, ''))}`
        : null;
    const messageDisabledReason = !followCounts
        ? '메시지 가능 여부를 확인하고 있습니다.'
        : isBlockedRelationship
            ? '차단 관계인 사용자에게는 메시지를 보낼 수 없습니다.'
            : canMessageUser
                ? null
                : '팔로우한 사용자에게만 메시지를 보낼 수 있습니다.';

    return (
        <div className="max-w-2xl mx-auto break-keep break-words pb-8">
            {profileError && (
                <div role="alert" className="mx-4 mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 p-3 text-red-700 dark:border-red-900 dark:text-red-300">
                    <span>프로필을 다시 불러오지 못했습니다. 표시된 정보가 이전 내용일 수 있습니다.</span>
                    <button type="button" onClick={() => { void refetchProfile(); }}
                        className="min-h-11 rounded px-3 font-semibold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                        다시 시도
                    </button>
                </div>
            )}
            {/* Back Button */}
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex items-center text-gray-500 hover:text-gray-700 dark:text-white dark:hover:text-gray-200 px-4 py-4 transition-colors"
            >
                <UserProfileArrowLeftIcon className="w-5 h-5 mr-1" />
                <span>뒤로</span>
            </button>

            {/* Profile Card */}
            <div className="bg-[var(--cheer-card-bg)] shadow-sm border border-[var(--cheer-line-10)] overflow-hidden">
                {/* Banner */}
                <div className="h-[150px] relative" style={{ background: theme.gradient }}>
                    {/* Optional: subtle pattern or team logo watermark */}
                </div>

                {/* Avatar - overlapping banner */}
                <div className="px-6 -mt-[50px] relative z-10">
                    <ProfileAvatar
                        src={profile.profileImageUrl ?? undefined}
                        alt={profile.name}
                        fallbackName={profile.name}
                        width={96}
                        height={96}
                        showRing
                        ringClassName="p-1 bg-white/95 dark:bg-border shadow-sm"
                        className="shadow-sm"
                    />
                </div>

                {/* Profile Info */}
                <div className="px-6 pt-4 pb-6">
                    {/* Name & Handle */}
                    <div className="mb-3">
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {profile.name}
                        </h1>
                        <p className="text-gray-500 dark:text-white [overflow-wrap:anywhere]">{profile.handle}</p>
                    </div>

                    {/* Badges */}
                    <div className="flex flex-wrap gap-2 mb-4">
                        {/* Points Badge */}
                        <ProfileBadge
                            className="px-3 py-1 border-0"
                            style={{
                                backgroundColor: theme.softBg,
                                color: theme.accent,
                            }}
                        >
                            <UserProfileDiamondIcon className="w-3.5 h-3.5 mr-1" />
                            {profile.cheerPoints?.toLocaleString() || 0} P
                        </ProfileBadge>

                        {/* Team Badge */}
                        {profile.favoriteTeam && profile.favoriteTeam !== '없음' && (
                            <ProfileBadge
                                className="px-3 py-1 border-0"
                                style={{
                                    backgroundColor: theme.primary,
                                    color: theme.contrastText,
                                }}
                            >
                                <UserProfileTrophyIcon className="w-3.5 h-3.5 mr-1" />
                                {getTeamKoreanName(profile.favoriteTeam)}
                            </ProfileBadge>
                        )}
                    </div>

                </div>

                {/* Statistics Row */}
                <div className="flex flex-wrap items-center justify-around gap-y-2 py-4 border-y border-[var(--cheer-line-10)]">
                    <div className="text-center">
                        <span className="font-bold text-lg text-gray-900 dark:text-white block">
                            {formatCount(totalPosts)}
                        </span>
                        <span className="text-body text-gray-500 dark:text-white flex items-center justify-center gap-1">
                            <UserProfilePenSquareIcon className="w-3.5 h-3.5" />
                            게시글
                        </span>
                    </div>
                    <button
                        type="button"
                        className="text-center hover:bg-gray-50 dark:hover:bg-gray-700/50 p-1 rounded-lg transition-colors cursor-pointer"
                        onClick={() => setUserListModalType('followers')}
                    >
                        <span className="font-bold text-lg text-gray-900 dark:text-white block">
                            {formatCount(followCounts?.followerCount || 0)}
                        </span>
                        <span className="text-body text-gray-500 dark:text-white flex items-center justify-center gap-1">
                            <UserProfileUsersIcon className="w-3.5 h-3.5" />
                            팔로워
                        </span>
                    </button>
                    <button
                        type="button"
                        className="text-center hover:bg-gray-50 dark:hover:bg-gray-700/50 p-1 rounded-lg transition-colors cursor-pointer"
                        onClick={() => setUserListModalType('following')}
                    >
                        <span className="font-bold text-lg text-gray-900 dark:text-white block">
                            {formatCount(followCounts?.followingCount || 0)}
                        </span>
                        <span className="text-body text-gray-500 dark:text-white flex items-center justify-center gap-1">
                            <UserProfileUserIcon className="w-3.5 h-3.5" />
                            팔로잉
                        </span>
                    </button>
                </div>

                {/* Action Buttons */}
                {!isOwnProfile && isLoggedIn && (
                    <div className="mt-4 px-6 mb-6 space-y-2">
                        <div className="flex flex-wrap gap-3">
                            <Suspense
                                fallback={
                                    <div className="h-10 flex-1 rounded-md border border-gray-200 bg-gray-50 dark:border-border dark:bg-secondary/50" />
                                }
                            >
                                <FollowButton
                                    handle={profile.handle}
                                    initialFollowing={followCounts?.isFollowedByMe ?? false}
                                    initialNotify={followCounts?.notifyNewPosts ?? false}
                                    initialBlocked={followCounts?.blockedByMe ?? false}
                                    initialBlocking={followCounts?.blockingMe ?? false}
                                    onFollowChange={handleFollowChange}
                                    size="default"
                                    showNotifyOption={true}
                                    className="min-w-fit flex-1 sm:min-h-11"
                                    style={{
                                        backgroundColor: theme.primary,
                                        color: theme.contrastText,
                                    }}
                                />
                            </Suspense>
                            <Button
                                variant="outline"
                                className="min-w-fit flex-1 sm:min-h-11"
                                onClick={scrollToPostsSection}
                            >
                                <UserProfilePenSquareIcon className="w-4 h-4 mr-2" />
                                작성글 보기
                            </Button>
                        </div>
                        <Button
                            variant={canMessageUser ? 'default' : 'outline'}
                            disabled={!canMessageUser}
                            onClick={() => {
                                if (canMessageUser && messagePath) {
                                    navigate(messagePath);
                                }
                            }}
                            className="w-full sm:min-h-11"
                            style={canMessageUser ? {
                                backgroundColor: theme.primary,
                                color: theme.contrastText,
                            } : undefined}
                        >
                            <UserProfileMessageCircleIcon className="w-4 h-4 mr-2" />
                            메시지 보내기
                        </Button>
                        {messageDisabledReason ? (
                            <p className="text-body text-gray-500 dark:text-white flex items-center gap-1.5">
                                <UserProfileMessageCircleIcon className="w-3.5 h-3.5" />
                                {messageDisabledReason}
                            </p>
                        ) : null}
                    </div>
                )}

                {/* Bio Section */}
                <div className="px-[min(1.5rem,5vw)] mb-6">
                    <div className="px-[min(1rem,3vw)] py-4 bg-[var(--cheer-sub-card)] rounded-xl relative">
                        <span aria-hidden="true" className="absolute top-2.5 left-3 text-lg leading-none text-gray-300 dark:text-white">
                            "
                        </span>
                        <div className="pl-[min(1.5rem,5vw)]">
                            {profile.bio ? (
                                <p className="text-gray-600 dark:text-white whitespace-pre-wrap leading-relaxed">
                                    {profile.bio}
                                </p>
                            ) : (
                                <p className="text-gray-500 dark:text-white italic text-body">
                                    아직 자기소개가 없습니다.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Fan Activity Summary Strip */}
                <Suspense fallback={null}>
                    <UserProfileActivityStrip
                        handle={profile.handle}
                        accentColor={theme.accent}
                    />
                </Suspense>
            </div>

            {/* Posts Section */}
            <div ref={postsSectionRef} className="mt-6 px-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-4">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <UserProfilePenSquareIcon className="w-5 h-5" style={{ color: theme.accent }} />
                        작성한 게시글
                    </h2>
                    <span className="text-body text-gray-500 dark:text-white">
                        {totalPosts}개의 글
                    </span>
                </div>

                <Suspense fallback={null}>
                    <UserProfilePostsSection
                        primaryColor={theme.primary}
                        uniquePosts={uniquePosts}
                        isPostsLoading={isPostsLoading}
                        isPostsError={isPostsError}
                        hasNextPage={Boolean(hasNextPage)}
                        isFetchingNextPage={isFetchingNextPage}
                        onRetryPosts={() => {
                            void (uniquePosts.length > 0 ? fetchNextPage() : refetchPosts());
                        }}
                    />
                </Suspense>
            </div>

            {/* User List Modal */}
            {profile && userListModalType ? (
                <Suspense fallback={null}>
                    <UserListModal
                        isOpen
                        onClose={() => setUserListModalType(null)}
                        userHandle={profile.handle}
                        type={userListModalType}
                        title={userListModalTitle}
                    />
                </Suspense>
            ) : null}
        </div>
    );
}
