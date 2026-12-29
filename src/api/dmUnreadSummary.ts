import { privateGet } from './privateClient';
import { fetchMyDmRooms } from './dm';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

export interface DmUnreadSummary {
  unreadRoomCount: number;
  totalRoomCount: number;
  latestUnreadRoomId: number | null;
  latestUnreadHandle: string | null;
  latestUnreadSenderName: string | null;
  latestUnreadPreview: string | null;
}

export async function fetchDmUnreadSummary(): Promise<DmUnreadSummary> {
  try {
    const response = await privateGet<ApiEnvelope<DmUnreadSummary>>('/dm/unread-summary');
    if (response.success && response.data) {
      return response.data;
    }
  } catch {
    // 롤링 배포 중 엔드포인트 미배포 시 기존 목록 조회로 안전 폴백
  }

  const rooms = await fetchMyDmRooms();
  const unreadRooms = rooms.filter((room) => room.hasUnread);
  const latest = unreadRooms[0];
  return {
    unreadRoomCount: unreadRooms.length,
    totalRoomCount: rooms.length,
    latestUnreadRoomId: latest?.roomId ?? null,
    latestUnreadHandle: latest?.targetUser?.handle ?? null,
    latestUnreadSenderName: latest?.targetUser?.name ?? null,
    latestUnreadPreview: latest?.lastMessage?.content ?? null,
  };
}
