import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { Button } from '../ui/button';
import PlainDialog from '../ui/plain-dialog';
import {
  deleteAdminMate,
  deleteAdminPost,
  deleteAdminUser,
  demoteToUser,
  fetchAdminMates,
  fetchAdminPosts,
  fetchAdminUsers,
  promoteToAdmin,
} from '../../api/admin';
import type { AdminMate, AdminPost, AdminUser } from '../../types/admin';
import { useAuthProfileSnapshot } from '../../store/authStore';
import type { AdminTabValue } from './adminPageTabs';
import type AdminRoleChangeDialogContentComponent from './AdminRoleChangeDialogContent';
import type { MatesAdminPanel as MatesAdminPanelComponent } from './MatesAdminPanel';
import type { PostsAdminPanel as PostsAdminPanelComponent } from './PostsAdminPanel';
import type { UsersAdminPanel as UsersAdminPanelComponent } from './UsersAdminPanel';
import { isAdminUserDeletionBlocked } from './adminUserDeletionPolicy';

const UsersAdminPanel = lazy(() =>
  import('./UsersAdminPanel').then((module) => ({ default: module.UsersAdminPanel })),
);
const PostsAdminPanel = lazy(() =>
  import('./PostsAdminPanel').then((module) => ({ default: module.PostsAdminPanel })),
);
const MatesAdminPanel = lazy(() =>
  import('./MatesAdminPanel').then((module) => ({ default: module.MatesAdminPanel })),
);
const AdminRoleChangeDialogContent = lazy(() => import('./AdminRoleChangeDialogContent'));

export interface PendingRoleChange {
  userId: number;
  userName: string;
  userEmail: string;
  currentRole: string;
  targetRole: 'ROLE_ADMIN' | 'ROLE_USER';
}

type CommunityActiveTab = 'parties' | 'posts' | 'users';

export interface AdminCommunityRuntimeVisualQaState {
  panelPhase: 'fallback' | 'resolved';
  roleDialogPhase: 'closed' | 'fallback' | 'resolved';
  searchTerm: string;
  users: AdminUser[];
  posts: AdminPost[];
  mates: AdminMate[];
  loading: boolean;
  currentUserId: number | null;
  userRole: 'ROLE_ADMIN' | 'ROLE_SUPER_ADMIN' | 'ROLE_USER' | null;
  pendingRoleChange: PendingRoleChange | null;
  roleChangeReason: string;
}

export interface AdminCommunityRuntimeVisualQaRenderers {
  users: (props: ComponentProps<typeof UsersAdminPanelComponent>) => ReactNode;
  posts: (props: ComponentProps<typeof PostsAdminPanelComponent>) => ReactNode;
  parties: (props: ComponentProps<typeof MatesAdminPanelComponent>) => ReactNode;
  roleDialog: (
    props: ComponentProps<typeof AdminRoleChangeDialogContentComponent>,
  ) => ReactNode;
}

export interface AdminCommunityRuntimeProps {
  activeTab: AdminTabValue;
  onErrorChange: (next: string | null) => void;
  onSuccessMessageChange: (next: string | null) => void;
  refreshStats: () => Promise<void>;
  visualQaStateOverride?: AdminCommunityRuntimeVisualQaState;
  visualQaRenderers?: AdminCommunityRuntimeVisualQaRenderers;
}

const communityPanelLabels: Record<CommunityActiveTab, string> = {
  parties: '메이트',
  posts: '게시글',
  users: '유저',
};

const isCommunityActiveTab = (activeTab: AdminTabValue): activeTab is CommunityActiveTab => (
  activeTab === 'parties' || activeTab === 'posts' || activeTab === 'users'
);

const AdminCommunityPanelFallback = ({ activeTab }: { activeTab: CommunityActiveTab }) => (
  <div
    data-testid={`admin-community-${activeTab}-fallback`}
    role="status"
    aria-live="polite"
    aria-busy="true"
    className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-16 text-center text-slate-400 [overflow-wrap:anywhere]"
  >
    {communityPanelLabels[activeTab]} 관리 로딩 중...
  </div>
);

const AdminCommunityRoleDialogFallback = ({ onClose }: { onClose: () => void }) => (
  <PlainDialog
    open
    onClose={onClose}
    contentTestId="admin-community-role-dialog-fallback"
    ariaBusy
    title={<span className="text-slate-100">역할 변경 확인</span>}
    description={<span className="text-slate-300">확인 창을 준비하고 있습니다.</span>}
    className="max-w-md !border-slate-700 !bg-slate-900 !text-slate-100 [&>div:first-child]:!border-slate-700 [&>div:last-child]:!border-slate-700 [&_h2]:!text-slate-100 [&_p]:!text-slate-300"
    footer={(
      <Button
        type="button"
        variant="outline"
        data-testid="admin-role-change-fallback-cancel"
        className="!min-h-11 w-full whitespace-normal !border-slate-600 !bg-slate-800 !text-slate-100 hover:!bg-slate-700 sm:!min-h-11 sm:w-auto"
        onClick={onClose}
      >
        취소
      </Button>
    )}
  >
    <div className="min-w-0 py-2 text-center text-slate-300 [overflow-wrap:anywhere]" role="status" aria-live="polite" aria-busy="true">
      역할 변경 확인 창 로딩 중...
    </div>
  </PlainDialog>
);

export default function AdminCommunityRuntime({
  activeTab,
  onErrorChange,
  onSuccessMessageChange,
  refreshStats,
  visualQaStateOverride: requestedVisualQaStateOverride,
  visualQaRenderers: requestedVisualQaRenderers,
}: AdminCommunityRuntimeProps) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : requestedVisualQaStateOverride;
  const visualQaRenderers = import.meta.env?.PROD === true
    ? undefined
    : requestedVisualQaRenderers;
  const queryClient = useQueryClient();
  const { userId: liveCurrentUserId, userRole: liveUserRole } = useAuthProfileSnapshot();
  const currentUserId = visualQaStateOverride
    ? visualQaStateOverride.currentUserId
    : liveCurrentUserId;
  const userRole = visualQaStateOverride
    ? visualQaStateOverride.userRole
    : liveUserRole;
  const isSuperAdmin = userRole === 'ROLE_SUPER_ADMIN';

  const [searchTerm, setSearchTerm] = useState(visualQaStateOverride?.searchTerm ?? '');
  const [users, setUsers] = useState<AdminUser[]>(visualQaStateOverride?.users ?? []);
  const [posts, setPosts] = useState<AdminPost[]>(visualQaStateOverride?.posts ?? []);
  const [mates, setMates] = useState<AdminMate[]>(visualQaStateOverride?.mates ?? []);
  const [usersPendingCount, setUsersPendingCount] = useState(0);
  const loading = visualQaStateOverride?.loading ?? usersPendingCount > 0;
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [matesLoaded, setMatesLoaded] = useState(false);
  const [postsPendingCount, setPostsPendingCount] = useState(0);
  const [matesPendingCount, setMatesPendingCount] = useState(0);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [matesError, setMatesError] = useState<string | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<PendingRoleChange | null>(
    visualQaStateOverride?.pendingRoleChange ?? null,
  );
  const [roleChangeReason, setRoleChangeReason] = useState(
    visualQaStateOverride?.roleChangeReason ?? '',
  );
  const lastLoadedUsersSearchRef = useRef<string | undefined>(undefined);
  const roleChangeReturnFocusRef = useRef<HTMLElement | null>(null);

  const setPendingRoleChangeFromPanel = (change: PendingRoleChange | null) => {
    if (change && typeof document !== 'undefined') {
      const active = document.activeElement;
      roleChangeReturnFocusRef.current = active instanceof HTMLElement ? active : null;
    }
    setPendingRoleChange(change);
  };

  useEffect(() => {
    if (pendingRoleChange !== null) {
      return undefined;
    }

    const trigger = roleChangeReturnFocusRef.current;
    if (!trigger) {
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      if (!trigger.isConnected) {
        roleChangeReturnFocusRef.current = null;
        return;
      }

      trigger.focus({ preventScroll: true });
      const header = document.querySelector('header');
      const headerPosition = header ? window.getComputedStyle(header).position : '';
      const headerBottom = header && (headerPosition === 'sticky' || headerPosition === 'fixed')
        ? Math.max(0, header.getBoundingClientRect().bottom)
        : 0;
      const rect = trigger.getBoundingClientRect();
      const minTop = headerBottom + 8;
      const maxBottom = window.innerHeight - 8;

      if (rect.top < minTop) {
        window.scrollBy({ top: rect.top - minTop, behavior: 'auto' });
      } else if (rect.bottom > maxBottom) {
        window.scrollBy({ top: rect.bottom - maxBottom, behavior: 'auto' });
      }
      roleChangeReturnFocusRef.current = null;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [pendingRoleChange]);

  const loadUsers = async (search?: string) => {
    if (visualQaStateOverride) return;
    setUsersPendingCount((count) => count + 1);
    setUsersError(null);
    onErrorChange(null);

    try {
      const data = await fetchAdminUsers(search);
      setUsers(data);
      setUsersError(null);
      setUsersLoaded(true);
      lastLoadedUsersSearchRef.current = search;
    } catch (error) {
      console.error('유저 조회 오류:', error);
      setUsersError('사용자 조회 실패');
      onErrorChange(error instanceof Error ? error.message : '유저 목록을 불러오는데 실패했습니다.');
    } finally {
      setUsersPendingCount((count) => count - 1);
    }
  };

  const loadPosts = async () => {
    if (visualQaStateOverride) return;
    setPostsPendingCount((count) => count + 1);
    setPostsError(null);
    onErrorChange(null);
    try {
      const data = await fetchAdminPosts();
      setPosts(data);
      setPostsError(null);
      setPostsLoaded(true);
    } catch (error) {
      console.error('게시글 조회 오류:', error);
      setPostsError('게시글 조회 실패');
      onErrorChange('게시글을 불러오는데 실패했습니다.');
    } finally {
      setPostsPendingCount((count) => count - 1);
    }
  };

  const loadMates = async () => {
    if (visualQaStateOverride) return;
    setMatesPendingCount((count) => count + 1);
    setMatesError(null);
    onErrorChange(null);
    try {
      const data = await fetchAdminMates();
      setMates(data);
      setMatesError(null);
      setMatesLoaded(true);
    } catch (error) {
      console.error('메이트 조회 오류:', error);
      setMatesError('메이트 조회 실패');
      onErrorChange('메이트를 불러오는데 실패했습니다.');
    } finally {
      setMatesPendingCount((count) => count - 1);
    }
  };

  const clearSuccessMessageLater = () => {
    window.setTimeout(() => onSuccessMessageChange(null), 3000);
  };

  const handleDeleteUser = async (userId: number) => {
    const targetUser = users.find((user) => user.id === userId);
    if (targetUser && isAdminUserDeletionBlocked(userId, targetUser.role, currentUserId)) {
      onErrorChange('일반 사용자로 확인되고 현재 계정이 아닌 경우에만 삭제할 수 있습니다.');
      return;
    }
    if (visualQaStateOverride) {
      setUsers((current) => current.filter((user) => user.id !== userId));
      return;
    }
    try {
      const message = await deleteAdminUser(userId);
      onSuccessMessageChange(message);
      void loadUsers(searchTerm || undefined);
      void refreshStats();
      clearSuccessMessageLater();
    } catch (error) {
      console.error('유저 삭제 오류:', error);
      onErrorChange('유저 삭제에 실패했습니다.');
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (visualQaStateOverride) {
      setPosts((current) => current.filter((post) => post.id !== postId));
      return;
    }
    try {
      await deleteAdminPost(postId);
      onSuccessMessageChange('게시글이 삭제되었습니다.');
      void queryClient.invalidateQueries({ queryKey: ['cheer-posts'] });
      setPosts((prev) => prev.filter((post) => post.id !== postId));
      void refreshStats();
      clearSuccessMessageLater();
    } catch (error) {
      console.error('게시글 삭제 오류:', error);
      onErrorChange('게시글 삭제에 실패했습니다.');
    }
  };

  const handleDeleteMate = async (mateId: number) => {
    if (visualQaStateOverride) {
      setMates((current) => current.filter((mate) => mate.id !== mateId));
      return;
    }
    try {
      await deleteAdminMate(mateId);
      onSuccessMessageChange('메이트 모임이 삭제되었습니다.');
      setMates((prev) => prev.filter((mate) => mate.id !== mateId));
      void refreshStats();
      clearSuccessMessageLater();
    } catch (error) {
      console.error('메이트 삭제 오류:', error);
      onErrorChange(
        error instanceof Error && error.message.trim()
          ? error.message
          : '메이트 삭제에 실패했습니다.',
      );
    }
  };

  const handleRoleChange = async (
    userId: number,
    targetRole: 'ROLE_ADMIN' | 'ROLE_USER',
    reason?: string,
  ) => {
    if (visualQaStateOverride) {
      onSuccessMessageChange(
        targetRole === 'ROLE_ADMIN'
          ? '사용자를 관리자로 승격했습니다.'
          : '사용자를 일반 사용자로 강등했습니다.',
      );
      return;
    }
    try {
      if (targetRole === 'ROLE_ADMIN') {
        await promoteToAdmin(userId, reason);
        onSuccessMessageChange('사용자를 관리자로 승격했습니다.');
      } else {
        await demoteToUser(userId, reason);
        onSuccessMessageChange('사용자를 일반 사용자로 강등했습니다.');
      }
      await loadUsers(searchTerm || undefined);
      clearSuccessMessageLater();
    } catch (error) {
      console.error('역할 변경 오류:', error);
      onErrorChange(error instanceof Error ? error.message : '역할 변경에 실패했습니다.');
      window.setTimeout(() => onErrorChange(null), 4000);
    }
  };

  const handleRoleChangeConfirm = async () => {
    if (!pendingRoleChange) {
      return;
    }

    await handleRoleChange(
      pendingRoleChange.userId,
      pendingRoleChange.targetRole,
      roleChangeReason || undefined,
    );
    setPendingRoleChange(null);
    setRoleChangeReason('');
  };

  useEffect(() => {
    if (visualQaStateOverride) {
      return undefined;
    }
    if (activeTab !== 'users') {
      return undefined;
    }

    const normalizedSearch = searchTerm || undefined;
    if (normalizedSearch === lastLoadedUsersSearchRef.current) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      void loadUsers(normalizedSearch);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [activeTab, searchTerm, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride) {
      return;
    }
    if (activeTab === 'users' && !usersLoaded) {
      void loadUsers(searchTerm || undefined);
    }
  }, [activeTab, searchTerm, usersLoaded, visualQaStateOverride]);

  // One effect per list: a shared one refetched posts or mates whenever a late users response arrived.
  useEffect(() => {
    if (visualQaStateOverride) {
      return;
    }
    if (activeTab === 'posts' && !postsLoaded) {
      void loadPosts();
    }
  }, [activeTab, postsLoaded, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride) {
      return;
    }
    if (activeTab === 'parties' && !matesLoaded) {
      void loadMates();
    }
  }, [activeTab, matesLoaded, visualQaStateOverride]);

  const usersPanelProps: ComponentProps<typeof UsersAdminPanelComponent> = {
    searchTerm,
    setSearchTerm,
    users: users.map((user) => ({
      ...user,
      favoriteTeam: user.favoriteTeam ?? undefined,
    })),
    loading: visualQaStateOverride ? loading : loading || (!usersLoaded && !usersError),
    error: usersError,
    isSuperAdmin,
    currentUserId,
    handleDeleteUser,
    setPendingRoleChange: setPendingRoleChangeFromPanel,
    setRoleChangeReason,
    tableClassName: 'min-w-[860px]',
  };
  const postsPanelProps: ComponentProps<typeof PostsAdminPanelComponent> = {
    posts,
    loading: visualQaStateOverride ? visualQaStateOverride.loading : postsPendingCount > 0 || (!postsLoaded && !postsError),
    error: postsError,
    handleDeletePost,
    tableClassName: 'min-w-[860px]',
  };
  const matesPanelProps: ComponentProps<typeof MatesAdminPanelComponent> = {
    mates,
    loading: visualQaStateOverride ? visualQaStateOverride.loading : matesPendingCount > 0 || (!matesLoaded && !matesError),
    error: matesError,
    handleDeleteMate,
    tableClassName: 'min-w-[860px]',
  };
  const roleDialogProps: ComponentProps<typeof AdminRoleChangeDialogContentComponent> = {
    open: true,
    pendingRoleChange,
    roleChangeReason,
    setRoleChangeReason,
    onOpenChange: (open) => {
      if (!open) {
        setPendingRoleChange(null);
      }
    },
    onConfirm: handleRoleChangeConfirm,
  };

  if (visualQaStateOverride?.panelPhase === 'resolved') {
    if (!isCommunityActiveTab(activeTab) || visualQaRenderers?.[activeTab] === undefined) {
      throw new Error('AdminCommunityRuntime Visual QA active panel renderer is required.');
    }
  }
  if (
    visualQaStateOverride?.roleDialogPhase === 'resolved'
    && visualQaRenderers?.roleDialog === undefined
  ) {
    throw new Error('AdminCommunityRuntime Visual QA role dialog renderer is required.');
  }

  const renderResolvedPanel = (tab: CommunityActiveTab): ReactNode => {
    if (visualQaStateOverride) {
      if (tab === 'users') return visualQaRenderers?.users(usersPanelProps);
      if (tab === 'posts') return visualQaRenderers?.posts(postsPanelProps);
      return visualQaRenderers?.parties(matesPanelProps);
    }

    if (tab === 'users') return <UsersAdminPanel {...usersPanelProps} />;
    if (tab === 'posts') return <PostsAdminPanel {...postsPanelProps} />;
    return <MatesAdminPanel {...matesPanelProps} />;
  };

  const panelContent = isCommunityActiveTab(activeTab)
    ? visualQaStateOverride?.panelPhase === 'fallback'
      ? <AdminCommunityPanelFallback activeTab={activeTab} />
      : visualQaStateOverride?.panelPhase === 'resolved'
        ? renderResolvedPanel(activeTab)
        : (
          <Suspense fallback={<AdminCommunityPanelFallback activeTab={activeTab} />}>
            {renderResolvedPanel(activeTab)}
          </Suspense>
        )
    : null;

  const roleDialogContent = pendingRoleChange === null
    ? null
    : visualQaStateOverride
      ? visualQaStateOverride.roleDialogPhase === 'closed'
        ? null
        : visualQaStateOverride.roleDialogPhase === 'fallback'
          ? <AdminCommunityRoleDialogFallback onClose={() => setPendingRoleChange(null)} />
          : visualQaRenderers?.roleDialog(roleDialogProps)
      : (
        <Suspense fallback={<AdminCommunityRoleDialogFallback onClose={() => setPendingRoleChange(null)} />}>
          <AdminRoleChangeDialogContent {...roleDialogProps} />
        </Suspense>
      );

  return (
    <section
      data-testid="admin-community-runtime"
      aria-busy={visualQaStateOverride?.panelPhase === 'fallback'
        || (activeTab === 'posts' ? postsPanelProps.loading : activeTab === 'parties' ? matesPanelProps.loading : activeTab === 'users' && usersPanelProps.loading)
        || undefined}
      className="min-w-0 overflow-hidden"
    >
      {panelContent !== null ? (
        <div
          data-testid="admin-community-panel-frame"
          className="min-w-0 p-4 sm:p-6"
        >
          {panelContent}
        </div>
      ) : null}
      {roleDialogContent}
    </section>
  );
}
