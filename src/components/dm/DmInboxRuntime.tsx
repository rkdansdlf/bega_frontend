import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { fetchMyDmRooms } from '../../api/dm';
import { useAuthSession } from '../../store/authStore';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import type { DmInboxRoom } from '../../types/dm';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { Button } from '../ui/button';
import {
  DirectMessageMessageCircleIcon as MessageCircleIcon,
  DirectMessageXCircleIcon as XCircleIcon,
} from './DirectMessageIcons';

export type DmInboxRuntimeVisualQaStateOverride = {
  rooms: DmInboxRoom[];
  isLoading: boolean;
  hasLoadError?: boolean;
  onRoomClick?: (room: DmInboxRoom) => void;
};

export type DmInboxRuntimeProps = {
  visualQaStateOverride?: DmInboxRuntimeVisualQaStateOverride;
};

const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return '방금';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
};

const RoomRow = ({ room, onClick }: { room: DmInboxRoom; onClick: () => void }) => {
  const { targetUser, lastMessage, hasUnread } = room;
  return (
    <button
      type="button"
      onClick={onClick}
      onFocus={(event) => {
        const target = event.currentTarget;
        if (!target.matches(':focus-visible')) return;
        const doc = target.ownerDocument;
        doc.defaultView?.requestAnimationFrame(() => {
          if (!target.isConnected || doc.activeElement !== target) return;
          const header = doc.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
          if (!header) return;
          const rect = target.getBoundingClientRect();
          const headerRect = header.getBoundingClientRect();
          if (headerRect.bottom > 0 && rect.top < headerRect.bottom + 4 && rect.bottom > headerRect.top
            && rect.left < headerRect.right && rect.right > headerRect.left) {
            target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          }
        });
      }}
      className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-gray-100 bg-white p-4 px-3 shadow-sm transition-colors hover:bg-gray-50 dark:border-border dark:bg-card dark:hover:bg-input/50 sm:flex-nowrap sm:gap-3 sm:p-4"
      data-testid="dm-inbox-room-row"
    >
      <div className="relative flex-shrink-0">
        <ProfileAvatar
          src={targetUser?.profileImageUrl}
          alt={targetUser?.name ?? '사용자'}
          fallbackName={targetUser?.name}
          width={48}
          height={48}
        />
        {hasUnread && (
          <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-red-500 dark:border-card" />
        )}
      </div>

      <div className="min-w-0 flex-1 text-left">
        <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center">
          <span className={`w-full min-w-0 truncate text-sm sm:w-auto sm:flex-1 ${hasUnread ? 'font-bold text-gray-900 dark:text-white' : 'font-medium text-gray-800 dark:text-gray-200'}`}>
            {targetUser?.name ?? '알 수 없는 사용자'}
          </span>
          <span className="min-w-0 max-w-[48px] shrink truncate text-xs text-gray-500 dark:text-gray-400 sm:max-w-none">
            {targetUser?.handle ? `@${targetUser.handle.replace(/^@/, '')}` : ''}
          </span>
        </div>
        {lastMessage ? (
          <p className={`truncate text-sm ${hasUnread ? 'font-semibold text-gray-700 dark:text-gray-300' : 'text-gray-500 dark:text-gray-400'}`}>
            {lastMessage.content}
          </p>
        ) : (
          <p className="truncate text-sm text-gray-500 dark:text-gray-400">대화를 시작해보세요.</p>
        )}
      </div>

      <div className="flex w-full shrink-0 items-center justify-end gap-2 text-right sm:w-auto">
        {lastMessage && (
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            {formatRelativeTime(lastMessage.createdAt)}
          </span>
        )}
        {hasUnread && (
          <span className="mt-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white" />
        )}
      </div>
    </button>
  );
};

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center break-keep py-20 text-center">
    <div className="mb-4 rounded-full bg-gray-100 p-6 dark:bg-secondary">
      <MessageCircleIcon className="h-8 w-8 text-gray-400 dark:text-gray-500" />
    </div>
    <p className="mb-1 font-bold text-gray-900 dark:text-white">아직 대화가 없습니다</p>
    <p className="text-sm text-gray-500 dark:text-gray-400">
      팔로우한 사용자의 프로필에서 메시지를 보내보세요.
    </p>
  </div>
);

const ErrorState = ({ onRetry }: { onRetry: () => void }) => (
  <div
    className="flex flex-col items-center justify-center break-keep py-20 text-center"
    data-testid="dm-inbox-error"
    role="alert"
  >
    <XCircleIcon className="mb-4 h-12 w-12 text-red-600 dark:text-red-500" />
    <p className="mb-1 font-bold text-gray-900 dark:text-white">대화 목록을 불러오지 못했습니다</p>
    <p className="text-sm text-gray-500 dark:text-gray-400">
      네트워크 상태를 확인하고 다시 시도해 주세요.
    </p>
    <Button variant="outline" size="touch" className="mt-4" onClick={onRetry} data-testid="dm-inbox-retry">
      다시 시도
    </Button>
  </div>
);

export default function DmInboxRuntime({
  visualQaStateOverride: requestedVisualQaStateOverride,
}: DmInboxRuntimeProps = {}) {
  const viewerScope = useViewerQueryScope();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthSession();
  const visualQaStateOverride = import.meta.env.DEV
    ? requestedVisualQaStateOverride
    : undefined;

  const inboxQuery = useQuery({
    queryKey: PRIVATE_QUERY_KEYS.dmInbox(viewerScope),
    queryFn: fetchMyDmRooms,
    staleTime: 15_000,
    enabled: isLoggedIn && visualQaStateOverride === undefined,
  });
  const rooms = visualQaStateOverride?.rooms ?? inboxQuery.data ?? [];
  const isLoading = visualQaStateOverride?.isLoading ?? inboxQuery.isLoading;
  const hasLoadError = visualQaStateOverride?.hasLoadError ?? inboxQuery.isLoadingError;

  const handleRoomClick = (room: DmInboxRoom) => {
    visualQaStateOverride?.onRoomClick?.(room);
    const handle = room.targetUser?.handle?.replace(/^@/, '');
    if (handle) {
      navigate(`/messages/@${handle}`);
    }
  };

  return (
    <div
      className="min-h-screen bg-background px-4 py-10 transition-colors duration-200 sm:px-6 lg:px-8"
      data-testid="dm-inbox-runtime"
    >
      <div className="mx-auto max-w-2xl space-y-3">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white" data-testid="dm-inbox-title">
          메시지
        </h1>

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-border dark:bg-card">
                <div className="h-12 w-12 flex-shrink-0 rounded-full bg-gray-200 dark:bg-secondary" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-24 max-w-full rounded bg-gray-200 dark:bg-secondary" />
                  <div className="h-3 w-40 max-w-full rounded bg-gray-100 dark:bg-secondary/60" />
                </div>
              </div>
            ))}
          </div>
        ) : hasLoadError ? (
          <ErrorState onRetry={() => { void inboxQuery.refetch(); }} />
        ) : rooms.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-2" data-testid="dm-inbox-list">
            {rooms.map((room) => (
              <RoomRow key={room.roomId} room={room} onClick={() => handleRoomClick(room)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
