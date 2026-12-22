import assert from 'node:assert/strict';
import test from 'node:test';
import { handleNotificationPanelClick } from './notificationPanelClick';
import type { NotificationData } from '../../types/notification';
import type { ViewerQueryScope } from '../../utils/viewerQueryScope';

const notification = {
  id: 45,
  isRead: false,
  type: 'POST_COMMENT',
  relatedId: 900,
} as NotificationData;

const createDeferred = () => {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const createDependencies = (request: Promise<void>, currentScope: () => ViewerQueryScope) => {
  const markedRead: number[] = [];
  const navigated: number[] = [];
  const errors: unknown[] = [];
  const startScope = currentScope();

  return {
    markedRead,
    navigated,
    errors,
    dependencies: {
      getViewerScope: () => startScope,
      isViewerScopeCurrent: (scope: ViewerQueryScope) => {
        const current = currentScope();
        return current.viewerId === scope.viewerId && current.sessionEpoch === scope.sessionEpoch;
      },
      markAsReadRequest: async () => request,
      markAsRead: (notificationId: number) => markedRead.push(notificationId),
      navigate: (value: NotificationData) => navigated.push(value.id),
      onError: (error: unknown) => errors.push(error),
    },
  };
};

test('notification click ignores a delayed read success from a previous viewer', async () => {
  const request = createDeferred();
  let scope: ViewerQueryScope = { viewerId: 101, sessionEpoch: 4 };
  const fixture = createDependencies(request.promise, () => scope);
  const click = handleNotificationPanelClick(notification, fixture.dependencies);

  scope = { viewerId: 202, sessionEpoch: 5 };
  request.resolve();
  await click;

  assert.deepEqual(fixture.markedRead, []);
  assert.deepEqual(fixture.navigated, []);
  assert.deepEqual(fixture.errors, []);
});

test('notification click suppresses an error from a previous viewer session', async () => {
  const request = createDeferred();
  let scope: ViewerQueryScope = { viewerId: 101, sessionEpoch: 4 };
  const fixture = createDependencies(request.promise, () => scope);
  const click = handleNotificationPanelClick(notification, fixture.dependencies);

  scope = { viewerId: 101, sessionEpoch: 5 };
  request.reject(new Error('old session request failed'));
  await click;

  assert.deepEqual(fixture.markedRead, []);
  assert.deepEqual(fixture.navigated, []);
  assert.deepEqual(fixture.errors, []);
});

test('notification click marks and routes when the viewer session remains current', async () => {
  let scope: ViewerQueryScope = { viewerId: 101, sessionEpoch: 4 };
  const fixture = createDependencies(Promise.resolve(), () => scope);
  await handleNotificationPanelClick(notification, fixture.dependencies);

  assert.deepEqual(fixture.markedRead, [notification.id]);
  assert.deepEqual(fixture.navigated, [notification.id]);
  assert.deepEqual(fixture.errors, []);
});
