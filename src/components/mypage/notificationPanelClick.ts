import type { NotificationData } from '../../types/notification';
import type { ViewerQueryScope } from '../../utils/viewerQueryScope';

export interface NotificationPanelClickDependencies {
  getViewerScope: () => ViewerQueryScope;
  isViewerScopeCurrent: (scope: ViewerQueryScope) => boolean;
  markAsReadRequest: (notificationId: number) => Promise<void>;
  markAsRead: (notificationId: number) => void;
  navigate: (notification: NotificationData) => void;
  onError: (error: unknown) => void;
}

export const handleNotificationPanelClick = async (
  notification: NotificationData,
  dependencies: NotificationPanelClickDependencies,
): Promise<void> => {
  const scope = dependencies.getViewerScope();

  try {
    if (!notification.isRead) {
      await dependencies.markAsReadRequest(notification.id);
      if (!dependencies.isViewerScopeCurrent(scope)) return;
      dependencies.markAsRead(notification.id);
    }

    if (!dependencies.isViewerScopeCurrent(scope)) return;
    dependencies.navigate(notification);
  } catch (error) {
    if (!dependencies.isViewerScopeCurrent(scope)) return;
    dependencies.onError(error);
  }
};
