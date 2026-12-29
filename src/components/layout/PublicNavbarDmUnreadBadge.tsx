import { QueryClientProvider, useQuery } from '@tanstack/react-query';

import { queryClient } from '../../lib/queryClient';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';

interface PublicNavbarDmUnreadBadgeProps {
  stateOverride?: 'error' | 'loading';
  unreadCountOverride?: number;
}

function PublicNavbarDmUnreadBadgeContent({
  stateOverride,
  unreadCountOverride,
}: PublicNavbarDmUnreadBadgeProps) {
  const viewerScope = useViewerQueryScope();
  const { data: dmUnreadSummary } = useQuery({
    queryKey: [...PRIVATE_QUERY_KEYS.dmInbox(viewerScope), 'unread-summary'],
    queryFn: async () => {
      const { fetchDmUnreadSummary } = await import('../../api/dmUnreadSummary');
      return fetchDmUnreadSummary();
    },
    enabled: unreadCountOverride === undefined && stateOverride === undefined,
    staleTime: 30_000,
  });
  const unreadCountCandidate = unreadCountOverride
    ?? dmUnreadSummary?.unreadRoomCount
    ?? 0;
  const dmUnreadCount = Number.isFinite(unreadCountCandidate)
    ? Math.max(0, Math.trunc(unreadCountCandidate))
    : 0;

  if (stateOverride !== undefined || dmUnreadCount <= 0) {
    return (
      <span
        hidden
        aria-hidden="true"
        data-testid="public-navbar-dm-unread-badge-empty"
      />
    );
  }

  return (
    <span
      data-testid="public-navbar-dm-unread-badge"
      role="status"
      aria-label={`${dmUnreadCount}개의 읽지 않은 메시지`}
      className="pointer-events-none absolute -top-0.5 -right-0.5 z-10 inline-flex h-4 min-w-4 max-w-7 items-center justify-center overflow-hidden rounded-full bg-red-600 px-1 text-10 font-bold leading-none text-white"
    >
      {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
    </span>
  );
}

export default function PublicNavbarDmUnreadBadge({
  stateOverride,
  unreadCountOverride,
}: PublicNavbarDmUnreadBadgeProps = {}) {
  return (
    <QueryClientProvider client={queryClient}>
      <PublicNavbarDmUnreadBadgeContent
        stateOverride={stateOverride}
        unreadCountOverride={unreadCountOverride}
      />
    </QueryClientProvider>
  );
}
