import assert from 'node:assert/strict';
import test from 'node:test';

import type { NotificationData } from '../types/notification';

const storage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
    clear: () => storage.clear(),
  },
});

const { queryClient } = await import('../lib/queryClient');
const { useAuthStore } = await import('./authStore');
const { useNotificationStore } = await import('./notificationStore');
const { useMateRecentSearchStore } = await import('./mateRecentSearchStore');
const { useCheerRecentSearchStore } = await import('./cheerRecentSearchStore');
const { getViewerQueryScope, isViewerQueryScopeCurrent } = await import('../utils/viewerQueryScope');
const { completeNotificationRead } = await import('../components/mypage/notificationClickSession');
const { runNotificationSessionAction } = await import('../components/mypage/notificationSessionAction');

const notification = (id: number): NotificationData => ({
  id,
  type: 'APPLICATION_APPROVED',
  title: `알림 ${id}`,
  message: '신청이 승인되었습니다.',
  relatedId: id,
  isRead: false,
  createdAt: '2026-10-15T00:00:00Z',
});

test('logout clears prior-viewer notifications and private query caches', async (t) => {
  t.after(() => {
    useAuthStore.getState().reset();
    useNotificationStore.getState().reset();
    useMateRecentSearchStore.getState().clearRecentSearches();
    useCheerRecentSearchStore.getState().clearRecentSearches();
    queryClient.clear();
    storage.clear();
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  useAuthStore.getState().login('viewer-a@example.invalid', 'Viewer A', null, 'ROLE_USER', undefined, 101);
  useMateRecentSearchStore.getState().addRecentSearch('viewer A mate search');
  useCheerRecentSearchStore.getState().addRecentSearch('viewer A cheer search');
  useNotificationStore.getState().setNotifications([notification(1), notification(2)]);
  useNotificationStore.getState().markAsRead(1);
  useNotificationStore.getState().removeNotification(2);
  queryClient.setQueryData(['notifications'], [notification(1), notification(2)]);
  const privateSessionKeys = [
    ['dm', 'inbox', 101, 1],
    ['dmRoomBootstrap', 'viewer-b', 101, 1],
    ['dmMessages', 42, 101, 1],
    ['chat', 'unread-count'],
    ['accountSessions', 101, 1],
    ['accountSecurityEvents', 101, 1],
    ['connectedProviders', 101, 1],
    ['trustedDevices', 101, 1],
    ['diaries', 101, 1],
    ['statistics', 101, 1],
    ['blockedUsers', 101, 1],
    ['powerups', 'inventory', 101, 1],
    ['powerups', 'active', 101, 1],
    ['leaderboard', 'me', 101, 1],
    ['prediction-stats-me', 101, 1],
    ['cheer-bookmarks', 101, 1],
    ['cheer', 'my-posts', { page: 0 }, 101, 1],
    ['userList', 'me', 'followers', 101, 1],
    ['followCounts', 'me', 101, 1],
  ] as const;
  privateSessionKeys.forEach((key, index) => queryClient.setQueryData(key, index + 1));

  assert.equal(await useAuthStore.getState().logout(true), true);

  const state = useNotificationStore.getState();
  assert.deepEqual(state.notifications, []);
  assert.equal(state.locallyReadIds.size, 0);
  assert.equal(state.locallyDeletedIds.size, 0);
  assert.equal(queryClient.getQueryData(['notifications']), undefined);
  assert.deepEqual(privateSessionKeys.map((key) => queryClient.getQueryData(key)), Array(19).fill(undefined));
  assert.deepEqual(useMateRecentSearchStore.getState().recentSearches, []);
  assert.deepEqual(useCheerRecentSearchStore.getState().recentSearches, []);
});

test('account switch clears the previous viewer chat unread cache', (t) => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    },
  });

  t.after(() => {
    useAuthStore.getState().reset();
    useMateRecentSearchStore.getState().clearRecentSearches();
    useCheerRecentSearchStore.getState().clearRecentSearches();
    queryClient.clear();
    storage.clear();
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  const chatUnreadKey = ['chat', 'unread-count'] as const;
  useAuthStore.getState().login('viewer-a@example.invalid', 'Viewer A', null, 'ROLE_USER', undefined, 101);
  queryClient.setQueryData(chatUnreadKey, 7);
  useMateRecentSearchStore.getState().addRecentSearch('viewer A mate search');
  useCheerRecentSearchStore.getState().addRecentSearch('viewer A cheer search');

  useAuthStore.getState().login('viewer-b@example.invalid', 'Viewer B', null, 'ROLE_USER', undefined, 202);

  assert.equal(useAuthStore.getState().user?.id, 202);
  assert.equal(queryClient.getQueryData(chatUnreadKey), undefined);
  assert.deepEqual(useMateRecentSearchStore.getState().recentSearches, []);
  assert.deepEqual(useCheerRecentSearchStore.getState().recentSearches, []);
});

test('a previous viewer read response cannot mark the new viewer notification', async (t) => {
  t.after(() => {
    useAuthStore.getState().reset();
    useNotificationStore.getState().reset();
    useMateRecentSearchStore.getState().clearRecentSearches();
    useCheerRecentSearchStore.getState().clearRecentSearches();
    queryClient.clear();
  });
  useAuthStore.getState().login('a@example.invalid', 'A', null, 'ROLE_USER', undefined, 101);
  const scope = getViewerQueryScope();
  let finish!: () => void;
  const pending = completeNotificationRead({
    notificationId: 1,
    isRead: false,
    isCurrent: () => isViewerQueryScopeCurrent(scope),
    request: () => new Promise<void>((resolve) => { finish = resolve; }),
    markAsRead: (id) => useNotificationStore.getState().markAsRead(id),
  });
  useAuthStore.getState().login('b@example.invalid', 'B', null, 'ROLE_USER', undefined, 202);
  useNotificationStore.getState().setNotifications([notification(1)]);
  finish();
  assert.equal(await pending, false);
  assert.equal(useNotificationStore.getState().notifications[0]?.isRead, false);
});

test('a stale rendered notification cannot issue a read in the new session', async (t) => {
  t.after(() => {
    useAuthStore.getState().reset();
    queryClient.clear();
  });
  useAuthStore.getState().login('a@example.invalid', 'A', null, 'ROLE_USER', undefined, 101);
  const renderedScope = getViewerQueryScope();
  useAuthStore.getState().login('b@example.invalid', 'B', null, 'ROLE_USER', undefined, 202);
  let requested = false;
  const continueClick = await completeNotificationRead({
    notificationId: 1,
    isRead: false,
    isCurrent: () => isViewerQueryScopeCurrent(renderedScope),
    request: async () => { requested = true; },
    markAsRead: () => { throw new Error('stale read was applied'); },
  });
  assert.equal(continueClick, false);
  assert.equal(requested, false);
});

test('stale notification delete and bulk-read actions cannot target the new session', async (t) => {
  t.after(() => {
    useAuthStore.getState().reset();
    queryClient.clear();
  });
  useAuthStore.getState().login('a@example.invalid', 'A', null, 'ROLE_USER', undefined, 101);
  const renderedScope = getViewerQueryScope();
  useAuthStore.getState().login('b@example.invalid', 'B', null, 'ROLE_USER', undefined, 202);
  for (const action of ['delete', 'bulk-read']) {
    let called = false;
    await runNotificationSessionAction({
      isCurrent: () => isViewerQueryScopeCurrent(renderedScope),
      request: async () => { called = true; },
      apply: () => { throw new Error(`${action} was applied`); },
      onError: () => { throw new Error(`${action} reported an error`); },
    });
    assert.equal(called, false, action);
  }
});
