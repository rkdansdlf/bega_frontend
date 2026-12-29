import type { NotificationData, NotificationType } from '../types/notification';

export type NotificationCategoryTab = 'ALL' | 'MATE' | 'CHEER' | 'PREDICTION';

export const MATE_NOTIFICATION_TYPES: NotificationType[] = [
  'APPLICATION_RECEIVED',
  'APPLICATION_APPROVED',
  'APPLICATION_REJECTED',
  'PARTY_EXPIRED',
  'PARTY_AUTO_COMPLETED',
  'PARTY_CANCELLED_HOST_DELETED',
  'PARTY_PARTICIPANT_LEFT',
  'GAME_TOMORROW_REMINDER',
  'GAME_DAY_REMINDER',
  'CHECK_IN_DEADLINE_REMINDER',
  'HOST_RESPONSE_NUDGE',
  'REVIEW_REQUEST',
];

export const CHEER_NOTIFICATION_TYPES: NotificationType[] = [
  'POST_COMMENT',
  'COMMENT_REPLY',
  'POST_LIKE',
  'POST_REPOST',
  'NEW_FOLLOWER',
  'FOLLOWING_NEW_POST',
];

export const PREDICTION_NOTIFICATION_TYPES: NotificationType[] = [
  'RANKING_PREDICTION_SETTLED',
  'PREDICTION_DEADLINE_REMINDER',
];

export const NOTIFICATION_TAB_ORDER: NotificationCategoryTab[] = [
  'ALL',
  'MATE',
  'CHEER',
  'PREDICTION',
];

export const getNotificationTabLabel = (tab: NotificationCategoryTab): string => {
  switch (tab) {
    case 'ALL':
      return '전체';
    case 'MATE':
      return '메이트';
    case 'CHEER':
      return '응원석';
    case 'PREDICTION':
      return '승부예측';
  }
};

export const matchesNotificationTab = (
  type: NotificationType,
  tab: NotificationCategoryTab,
): boolean => {
  if (tab === 'ALL') return true;
  if (tab === 'MATE') return MATE_NOTIFICATION_TYPES.includes(type);
  if (tab === 'CHEER') return CHEER_NOTIFICATION_TYPES.includes(type);
  if (tab === 'PREDICTION') return PREDICTION_NOTIFICATION_TYPES.includes(type);
  return true;
};

export const filterNotifications = (
  notifications: readonly NotificationData[],
  tab: NotificationCategoryTab,
  unreadOnly: boolean,
): NotificationData[] =>
  notifications.filter((notification) => {
    if (unreadOnly && notification.isRead) {
      return false;
    }
    return matchesNotificationTab(notification.type, tab);
  });

export const countUnreadByNotificationTab = (
  notifications: readonly NotificationData[],
): Record<NotificationCategoryTab, number> => {
  const counts: Record<NotificationCategoryTab, number> = {
    ALL: 0,
    MATE: 0,
    CHEER: 0,
    PREDICTION: 0,
  };

  for (const notification of notifications) {
    if (notification.isRead) {
      continue;
    }
    counts.ALL += 1;
    if (MATE_NOTIFICATION_TYPES.includes(notification.type)) {
      counts.MATE += 1;
    } else if (PREDICTION_NOTIFICATION_TYPES.includes(notification.type)) {
      counts.PREDICTION += 1;
    } else if (CHEER_NOTIFICATION_TYPES.includes(notification.type)) {
      counts.CHEER += 1;
    }
  }

  return counts;
};
