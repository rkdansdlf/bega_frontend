import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('notification panel accepts deterministic data, tab, permission, time, and runtime state', async () => {
  const source = await readFile(new URL('./NotificationPanel.tsx', import.meta.url), 'utf8');

  assert.match(source, /notificationsOverride\?: readonly Notification\[\]/);
  assert.match(source, /initialActiveTabOverride\?: TabType/);
  assert.match(source, /browserPermissionOverride\?: BrowserNotificationPermission/);
  assert.match(source, /nowOverride\?: string/);
  assert.match(source, /runtimeOverride\?: NotificationPanelRuntime/);
  assert.match(source, /notificationsOverride === undefined && isLoggedIn/);
  assert.match(source, /notificationsOverride \?\? liveNotifications/);
});

test('bulk read submits IDs from the current fetched snapshot rather than live notifications', async () => {
  const source = await readFile(new URL('./NotificationPanel.tsx', import.meta.url), 'utf8');

  assert.match(source, /liveSnapshotNotificationIds: state\.snapshotNotificationIds/);
  assert.match(source, /const currentSnapshotIds = \[\.\.\.snapshotNotificationIds\]/);
  assert.match(source, /markAllAsReadRequest\(currentSnapshotIds\)[\s\S]*markAllAsRead\(result\.notificationIds\)/);
  assert.doesNotMatch(source, /markAllAsReadRequest\(notifications\.map/);
});

test('account-deletion mate notifications stay filterable and open their party', async () => {
  const source = await readFile(new URL('./NotificationPanel.tsx', import.meta.url), 'utf8');
  const filterSource = await readFile(new URL('../../utils/notificationFilter.ts', import.meta.url), 'utf8');
  const mateTypes = filterSource.match(/export const MATE_NOTIFICATION_TYPES: NotificationType\[\] = \[([\s\S]*?)\];/)?.[1];

  assert.ok(mateTypes, 'mate notification category should be defined');
  assert.match(mateTypes, /'PARTY_CANCELLED_HOST_DELETED'/);
  assert.match(mateTypes, /'PARTY_PARTICIPANT_LEFT'/);
  assert.match(filterSource, /MATE_NOTIFICATION_TYPES\.includes\(type\)/);
  assert.match(source, /import \{[\s\S]*filterNotifications[\s\S]*MATE_NOTIFICATION_TYPES[\s\S]*\} from '\.\.\/\.\.\/utils\/notificationFilter'/);
  assert.match(source, /filterNotifications\(notifications, activeTab, unreadOnly\)/);
  assert.match(source, /MATE_NOTIFICATION_TYPES\.includes\(notification\.type\)/);
  assert.match(source, /navigate\(`\/mate\/\$\{notification\.relatedId\}`\)/);
});

test('notification panel keeps every mobile action reachable without overlap', async () => {
  const source = await readFile(new URL('./NotificationPanel.tsx', import.meta.url), 'utf8');

  assert.match(source, /data-testid="notification-panel"/);
  assert.match(source, /data-testid=\{`notification-item-\$\{notification\.id\}`\}/);
  assert.match(source, /data-testid=\{`notification-delete-\$\{notification\.id\}`\}/);
  assert.match(source, /min-h-11 min-w-11/);
  assert.match(source, /opacity-100 sm:opacity-0/);
  assert.match(source, /break-keep \[overflow-wrap:break-word\]/);
  assert.match(source, /focus-visible:ring-2/);
  assert.doesNotMatch(source, /<div\s+key=\{notification\.id\}\s+onClick=/);
});

test('notification panel mobile header wraps tabs and full-count actions safely', async () => {
  const source = await readFile(new URL('./NotificationPanel.tsx', import.meta.url), 'utf8');

  assert.match(source, /data-testid="notification-tabs"/);
  assert.match(source, /flex-wrap/);
  assert.match(source, /NOTIFICATION_TAB_ORDER/);
  assert.match(source, /data-testid="notification-unread-only-toggle"/);
  assert.match(source, /data-testid="notification-unread-only-toggle"[\s\S]*?min-h-11/);
  assert.match(source, /data-testid="notification-mark-all-read"/);
  assert.match(source, /data-testid="notification-enable-browser"/);
  assert.match(source, /flex-col.*sm:flex-row/);
  assert.doesNotMatch(source, /'오늘': \[\],\s*'오늘': \[\]/);
});
