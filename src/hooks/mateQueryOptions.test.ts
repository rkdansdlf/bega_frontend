import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clampMateApplicationPages,
  MATE_APPLICATION_COUNT_PAGE_SIZE,
  getMatePopularSearchTermsQueryOptions,
  getMateMyPartiesQueryOptions,
  getMateMyPartyHistoryQueryOptions,
  getMatePartyApplicationsQueryOptions,
  getMatePartyApplicationPageQueryOptions,
  getMatePartyApplicationInfiniteQueryOptions,
  getMatePartyCheckInsQueryOptions,
  getMatePartyListQueryOptions,
  getMatePartyMessagesQueryOptions,
  getMatePartyMyApplicationQueryOptions,
  getMatePartyQueryOptions,
  getMatePartyReviewsQueryOptions,
} from './mateQueryOptions';
import type { ViewerQueryScope } from '../utils/viewerQueryScope';

const viewerScope: ViewerQueryScope = { viewerId: 99, sessionEpoch: 8 };

test('mate query options는 mate query key를 일관되게 구성한다', () => {
  assert.deepEqual(
    getMatePartyListQueryOptions({
      teamId: 'LG',
      page: 1,
      size: 9,
      status: 'PENDING',
      searchQuery: '잠실',
      gameDate: '2026-03-28',
      sortBy: 'gameDate',
      sortDir: 'asc',
    }, viewerScope).queryKey,
    ['mate', 'parties', 'list', {
      teamId: 'LG',
      stadium: 'all',
      page: 1,
      size: 9,
      status: 'PENDING',
      searchQuery: '잠실',
      gameDate: '2026-03-28',
      sortBy: 'gameDate',
      sortDir: 'asc',
    }, 'viewer', 99, 8],
  );
  assert.deepEqual(
    getMateMyPartiesQueryOptions(99, viewerScope).queryKey,
    ['mate', 'my-parties', 99, 'viewer', 99, 8],
  );
  assert.deepEqual(
    getMateMyPartyHistoryQueryOptions(99, 'completed', 20, viewerScope).queryKey,
    ['mate', 'my-party-history', 99, { group: 'completed', size: 20 }, 'viewer', 99, 8],
  );
  assert.deepEqual(getMatePartyQueryOptions(3, viewerScope).queryKey, ['mate', 'parties', 3, 'viewer', 99, 8]);
  assert.deepEqual(getMatePartyReviewsQueryOptions(3).queryKey, ['mate', 'parties', 3, 'reviews']);
  assert.deepEqual(
    getMatePartyMyApplicationQueryOptions(3, 99, viewerScope).queryKey,
    ['mate', 'parties', 3, 'viewer', 99, 8, 'my-application', 99],
  );
  assert.deepEqual(
    getMatePartyApplicationsQueryOptions(3, viewerScope).queryKey,
    ['mate', 'parties', 3, 'viewer', 99, 8, 'applications'],
  );
  assert.deepEqual(
    getMatePartyMessagesQueryOptions(3).queryKey,
    ['mate', 'parties', 3, 'messages'],
  );
  assert.deepEqual(
    getMatePartyCheckInsQueryOptions(3, viewerScope).queryKey,
    ['mate', 'parties', 3, 'viewer', 99, 8, 'check-ins'],
  );
  assert.deepEqual(
    getMatePopularSearchTermsQueryOptions(5).queryKey,
    ['mate', 'search-terms', 'popular', 5],
  );
});

test('mate query options는 shared staleTime 정책을 유지한다', () => {
  assert.equal(getMatePartyListQueryOptions({}).staleTime, 30 * 1000);
  assert.equal(getMateMyPartiesQueryOptions(99).staleTime, 5 * 60 * 1000);
  assert.equal(getMateMyPartiesQueryOptions(99).gcTime, 30 * 60 * 1000);
  assert.equal(getMateMyPartyHistoryQueryOptions(99, 'all').staleTime, 5 * 60 * 1000);
  assert.equal(getMateMyPartyHistoryQueryOptions(99, 'all').gcTime, 30 * 60 * 1000);
  assert.equal(getMatePartyReviewsQueryOptions(3).staleTime, 60 * 1000);
  assert.equal(getMatePartyMyApplicationQueryOptions(3, 99).staleTime, 30 * 1000);
  assert.equal(getMatePartyApplicationsQueryOptions(3).staleTime, 30 * 1000);
  assert.equal(getMatePartyMessagesQueryOptions(3).staleTime, 10 * 1000);
  assert.equal(getMatePartyCheckInsQueryOptions(3).refetchInterval, 15 * 1000);
  assert.equal(getMatePopularSearchTermsQueryOptions(5).staleTime, 60 * 1000);
});

test('party application query keys는 상태와 페이지를 분리하고 infinite query는 다음 페이지를 계산한다', () => {
  assert.deepEqual(
    getMatePartyApplicationPageQueryOptions(
      3, 'pending', 0, MATE_APPLICATION_COUNT_PAGE_SIZE, viewerScope,
    ).queryKey,
    ['mate', 'parties', 3, 'viewer', 99, 8, 'applications', 'page', {
      status: 'pending',
      page: 0,
      size: 1,
    }],
  );

  assert.deepEqual(
    getMatePartyApplicationPageQueryOptions(3, 'pending', 2, 30, viewerScope).queryKey,
    ['mate', 'parties', 3, 'viewer', 99, 8, 'applications', 'page', {
      status: 'pending',
      page: 2,
      size: 30,
    }],
  );

  const approvedPages = getMatePartyApplicationInfiniteQueryOptions(3, 'approved', 100, viewerScope);
  assert.deepEqual(approvedPages.queryKey, [
    'mate', 'parties', 3, 'viewer', 99, 8, 'applications', 'pages', { status: 'approved', size: 100 },
  ]);
  assert.equal(approvedPages.getNextPageParam({ last: false, number: 0, totalPages: 3 }), 1);
  assert.equal(approvedPages.getNextPageParam({ last: true, number: 2, totalPages: 3 }), undefined);
});

test('신청 건수가 줄어 총 페이지가 작아지면 상태별 현재 페이지를 유효한 마지막 페이지로 보정한다', () => {
  const pages = { pending: 2, approved: 1, rejected: 0 };

  assert.deepEqual(
    clampMateApplicationPages(pages, { pending: 2, approved: 0 }),
    { pending: 1, approved: 0, rejected: 0 },
  );
  assert.equal(clampMateApplicationPages(pages, { pending: 3 }), pages);
});
