import {
  fetchMatePartiesPage,
  fetchMyPartyHistoryPage,
  fetchMyParties,
  fetchPopularMateSearchTerms,
  fetchPartyApplicationPage,
  fetchPartyApplications,
  fetchPartyById,
  fetchPartyCheckIns,
  fetchPartyMessages,
  fetchPartyMyApplication,
  fetchPartyReviews,
} from '../api/mate';
import type { MateHistoryTab } from '../types/mate';
import type { PartyApplicationListStatus } from '../api/mate';
import { MATE_KEYS, type MatePartyListKeyParams } from './mateQueryKeys';
import { getViewerQueryScope } from '../utils/viewerQueryScope';
import type { ViewerQueryScope } from '../utils/viewerQueryScope';

export const MATE_HISTORY_PAGE_SIZE = 20;
export const MATE_APPLICATION_PAGE_SIZE = 30;
export const MATE_APPLICATION_COUNT_PAGE_SIZE = 1;
export const MATE_APPLICATION_DETAIL_PAGE_SIZE = 100;

export type MateApplicationStatusTab = 'pending' | 'approved' | 'rejected';
export type MateApplicationPages = Record<MateApplicationStatusTab, number>;
export type MateApplicationTotalPages = Partial<Record<MateApplicationStatusTab, number>>;

export const clampMateApplicationPages = (
  pages: MateApplicationPages,
  totalPagesByTab: MateApplicationTotalPages,
): MateApplicationPages => {
  const next = { ...pages };
  let changed = false;

  for (const tab of ['pending', 'approved', 'rejected'] as const) {
    const totalPages = totalPagesByTab[tab];
    if (totalPages === undefined) continue;

    const lastPage = Math.max(0, totalPages - 1);
    const page = Math.min(Math.max(0, pages[tab]), lastPage);
    if (page !== pages[tab]) {
      next[tab] = page;
      changed = true;
    }
  }

  return changed ? next : pages;
};

export const getMatePartyListQueryOptions = (
  params: MatePartyListKeyParams,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyList(params, scope),
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchMatePartiesPage({
    ...params,
    status: params.status === 'all' ? undefined : params.status,
    signal,
  }),
  staleTime: 30 * 1000,
} as const);

export const getMateMyPartiesQueryOptions = (
  userId?: number | null,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.myParties(userId, scope),
  queryFn: fetchMyParties,
  staleTime: 5 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
} as const);

export const getMateMyPartyHistoryQueryOptions = (
  userId?: number | null,
  group: MateHistoryTab = 'all',
  size = MATE_HISTORY_PAGE_SIZE,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.myPartyHistory(userId, { group, size }, scope),
  queryFn: ({ pageParam = 0, signal }: { pageParam?: unknown; signal: AbortSignal }) => fetchMyPartyHistoryPage({
    group,
    page: typeof pageParam === 'number' ? pageParam : 0,
    size,
    signal,
  }),
  staleTime: 5 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
} as const);

export const getMatePopularSearchTermsQueryOptions = (
  limit = 5,
) => ({
  queryKey: MATE_KEYS.popularSearchTerms(limit),
  queryFn: () => fetchPopularMateSearchTerms(limit),
  staleTime: 60 * 1000,
} as const);

export const getMatePartyQueryOptions = (
  partyId: number | string,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.party(partyId, scope),
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchPartyById(partyId, {
    signal,
  }),
  retry: false,
} as const);

export const getMatePartyReviewsQueryOptions = (
  partyId: number | string,
) => ({
  queryKey: MATE_KEYS.partyReviews(partyId),
  queryFn: () => fetchPartyReviews(partyId),
  retry: false,
  staleTime: 60 * 1000,
} as const);

export const getMatePartyMyApplicationQueryOptions = (
  partyId: number | string,
  userId?: number | null,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyMyApplication(partyId, userId, scope),
  queryFn: () => fetchPartyMyApplication(partyId),
  retry: false,
  staleTime: 30 * 1000,
} as const);

export const getMatePartyApplicationsQueryOptions = (
  partyId: number | string,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyApplications(partyId, scope),
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchPartyApplications(
    partyId,
    { page: 0, size: MATE_APPLICATION_DETAIL_PAGE_SIZE, signal },
  ),
  retry: false,
  staleTime: 30 * 1000,
} as const);

export const getMatePartyApplicationPageQueryOptions = (
  partyId: number | string,
  status: PartyApplicationListStatus,
  page = 0,
  size = MATE_APPLICATION_PAGE_SIZE,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyApplicationPage(partyId, status, page, size, scope),
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchPartyApplicationPage(
    partyId,
    status,
    { page, size, signal },
  ),
  retry: false,
  staleTime: 30 * 1000,
} as const);

export const getMatePartyApplicationInfiniteQueryOptions = (
  partyId: number | string,
  status: PartyApplicationListStatus,
  size = MATE_APPLICATION_DETAIL_PAGE_SIZE,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyApplicationPages(partyId, status, size, scope),
  queryFn: ({ pageParam = 0, signal }: { pageParam?: unknown; signal: AbortSignal }) => fetchPartyApplicationPage(
    partyId,
    status,
    { page: typeof pageParam === 'number' ? pageParam : 0, size, signal },
  ),
  initialPageParam: 0,
  getNextPageParam: ({ last, number, totalPages }: { last?: boolean; number: number; totalPages: number }) =>
    last || number + 1 >= totalPages ? undefined : number + 1,
  retry: false,
  staleTime: 30 * 1000,
} as const);

export const getMatePartyMessagesQueryOptions = (
  partyId: number | string,
) => ({
  queryKey: MATE_KEYS.partyMessages(partyId),
  queryFn: () => fetchPartyMessages(partyId),
  retry: false,
  staleTime: 10 * 1000,
} as const);

export const getMatePartyCheckInsQueryOptions = (
  partyId: number | string,
  scope: ViewerQueryScope = getViewerQueryScope(),
) => ({
  queryKey: MATE_KEYS.partyCheckIns(partyId, scope),
  queryFn: () => fetchPartyCheckIns(partyId),
  retry: false,
  refetchInterval: 15 * 1000,
} as const);
