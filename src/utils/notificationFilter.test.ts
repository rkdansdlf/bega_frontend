import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NotificationData } from '../types/notification';
import {
  countUnreadByNotificationTab,
  filterNotifications,
  getNotificationTabLabel,
} from './notificationFilter';

const sampleNotifications: NotificationData[] = [
  {
    id: 1,
    type: 'GAME_DAY_REMINDER',
    title: '경기 당일',
    message: '체크인하세요',
    relatedId: 10,
    isRead: false,
    createdAt: '2026-07-11T09:00:00Z',
  },
  {
    id: 2,
    type: 'POST_COMMENT',
    title: '댓글',
    message: '새 댓글',
    relatedId: 20,
    isRead: true,
    createdAt: '2026-07-11T08:00:00Z',
  },
  {
    id: 3,
    type: 'PREDICTION_DEADLINE_REMINDER',
    title: '승부예측 마감',
    message: '경기 시작 30분 전',
    relatedId: null,
    isRead: false,
    createdAt: '2026-07-11T07:00:00Z',
  },
  {
    id: 4,
    type: 'RANKING_PREDICTION_SETTLED',
    title: '정산 완료',
    message: '포인트 지급',
    relatedId: null,
    isRead: true,
    createdAt: '2026-07-11T06:00:00Z',
  },
];

describe('notificationFilter', () => {
  it('filters prediction notifications and applies unreadOnly flag', () => {
    const allPrediction = filterNotifications(sampleNotifications, 'PREDICTION', false);
    assert.deepEqual(allPrediction.map((n) => n.id), [3, 4]);

    const unreadPrediction = filterNotifications(sampleNotifications, 'PREDICTION', true);
    assert.deepEqual(unreadPrediction.map((n) => n.id), [3]);
  });

  it('counts unread notifications accurately per tab', () => {
    const counts = countUnreadByNotificationTab(sampleNotifications);
    assert.deepEqual(counts, {
      ALL: 2,
      MATE: 1,
      CHEER: 0,
      PREDICTION: 1,
    });
  });

  it('returns Korean tab labels for all four tabs', () => {
    assert.equal(getNotificationTabLabel('ALL'), '전체');
    assert.equal(getNotificationTabLabel('MATE'), '메이트');
    assert.equal(getNotificationTabLabel('CHEER'), '응원석');
    assert.equal(getNotificationTabLabel('PREDICTION'), '승부예측');
  });

  it('keeps NEW_DEVICE_LOGIN in ALL only without inflating category tabs', () => {
    const notifications: NotificationData[] = [
      {
        id: 10,
        type: 'NEW_DEVICE_LOGIN',
        title: '새 기기 로그인',
        message: '새로운 환경에서 로그인했습니다.',
        relatedId: null,
        isRead: false,
        createdAt: '2026-07-11T10:00:00Z',
      },
    ];

    assert.deepEqual(filterNotifications(notifications, 'ALL', false).map((n) => n.id), [10]);
    assert.deepEqual(filterNotifications(notifications, 'ALL', true).map((n) => n.id), [10]);
    assert.deepEqual(filterNotifications(notifications, 'MATE', false), []);
    assert.deepEqual(filterNotifications(notifications, 'CHEER', false), []);
    assert.deepEqual(filterNotifications(notifications, 'PREDICTION', false), []);
    assert.deepEqual(countUnreadByNotificationTab(notifications), {
      ALL: 1,
      MATE: 0,
      CHEER: 0,
      PREDICTION: 0,
    });
  });

  it('matches account-deletion mate notifications under MATE', () => {
    const notifications: NotificationData[] = [
      {
        id: 21,
        type: 'PARTY_CANCELLED_HOST_DELETED',
        title: '파티 취소',
        message: '호스트가 탈퇴했습니다.',
        relatedId: 501,
        isRead: false,
        createdAt: '2026-07-11T11:00:00Z',
      },
      {
        id: 22,
        type: 'PARTY_PARTICIPANT_LEFT',
        title: '참여자 탈퇴',
        message: '참여자가 탈퇴했습니다.',
        relatedId: 502,
        isRead: false,
        createdAt: '2026-07-11T10:30:00Z',
      },
    ];

    assert.deepEqual(filterNotifications(notifications, 'MATE', false).map((n) => n.id), [21, 22]);
    assert.deepEqual(countUnreadByNotificationTab(notifications), {
      ALL: 2,
      MATE: 2,
      CHEER: 0,
      PREDICTION: 0,
    });
  });
});
