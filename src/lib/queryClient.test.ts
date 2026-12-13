import test from 'node:test';
import assert from 'node:assert/strict';

const createMemoryStorage = (): Storage => {
  const entries = new Map<string, string>();
  return {
    get length() { return entries.size; },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => { entries.delete(key); },
    setItem: (key, value) => { entries.set(key, String(value)); },
  };
};

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: createMemoryStorage(),
});

const { clearSessionScopedQueries, queryClient } = await import('./queryClient');

test('session cleanup removes viewer-specific and privileged query caches', (t) => {
  t.after(() => queryClient.clear());

  const feedKey = ['cheer-posts', 'all', 'all', 'default'];
  const detailKey = ['cheer-post', 45];
  const hotFeedKey = ['cheer-hot', 'HYBRID'];
  const stadiumFavoritesKey = ['stadium-favorites'];
  const adminStatsKey = ['admin', 'stats'];
  const searchKey = ['cheer', 'search', { q: 'team' }];
  const unrelatedKey = ['public-game-schedule', '2026-10-15'];

  queryClient.setQueryData(feedKey, { pages: [{ posts: [{ isOwner: true, liked: true }] }] });
  queryClient.setQueryData(detailKey, { isOwner: true, liked: true });
  queryClient.setQueryData(hotFeedKey, { content: [{ isOwner: true, liked: true, bookmarked: true }] });
  queryClient.setQueryData(stadiumFavoritesKey, ['jamsil']);
  queryClient.setQueryData(adminStatsKey, { userCount: 12, reportCount: 3 });
  queryClient.setQueryData(searchKey, { pages: [{ posts: [{ isOwner: true }] }] });
  queryClient.setQueryData(unrelatedKey, { games: [] });

  clearSessionScopedQueries();

  assert.equal(queryClient.getQueryData(feedKey), undefined);
  assert.equal(queryClient.getQueryData(detailKey), undefined);
  assert.equal(queryClient.getQueryData(hotFeedKey), undefined);
  assert.equal(queryClient.getQueryData(stadiumFavoritesKey), undefined);
  assert.equal(queryClient.getQueryData(adminStatsKey), undefined);
  assert.equal(queryClient.getQueryData(searchKey), undefined);
  assert.deepEqual(queryClient.getQueryData(unrelatedKey), { games: [] });
});

test('session cleanup does not restore an in-flight cheer-hot response from the prior viewer', async (t) => {
  t.after(() => queryClient.clear());

  const delayedKey = ['cheer-hot', 'HYBRID'];
  let resolvePriorViewer: ((value: { owner: string }) => void) | undefined;
  const pending = queryClient.fetchQuery({
    queryKey: delayedKey,
    queryFn: () => new Promise<{ owner: string }>((resolve) => {
      resolvePriorViewer = resolve;
    }),
    staleTime: 0,
    gcTime: 0,
  }).catch(() => undefined);

  await Promise.resolve();
  assert.equal(typeof resolvePriorViewer, 'function');

  clearSessionScopedQueries();
  resolvePriorViewer?.({ owner: 'viewer-a' });
  await pending;

  assert.equal(queryClient.getQueryData(delayedKey), undefined);
});
