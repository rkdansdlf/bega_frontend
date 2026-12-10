// utils/formatters.ts
import { getCalendarDateParts } from './dateKey';

const getDateParts = (dateString: string) => {
  const calendarDate = getCalendarDateParts(dateString);
  if (calendarDate) {
    return calendarDate;
  }

  const date = new Date(dateString);
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    weekday: date.getDay(),
  };
};

/**
 * 날짜를 "YYYY-MM-DD" 형식으로 포맷
 */
export const formatDate = (dateString: string): string => {
  const { year, month, day } = getDateParts(dateString);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/**
 * 날짜를 "YYYY년 MM월 DD일" 형식으로 포맷
 */
export const formatGameDate = (dateString: string): string => {
  const { year, month, day } = getDateParts(dateString);
  return `${year}년 ${month}월 ${day}일`;
};

/**
 * 상대 시간 표시 (예: "3분 전", "2시간 전")
 */
export const getTimeAgo = (createdAt: string): string => {
  const now = new Date();
  const created = new Date(createdAt);
  const diffMs = now.getTime() - created.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return '방금 전';
  if (diffMins < 60) return `${diffMins}분 전`;
  
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}시간 전`;
  
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}일 전`;
  
  return formatDate(createdAt);
};

/**
 * 날짜 포맷팅 (YYYY년 MM월 DD일 요일)
 */
export const formatDateWithDay = (dateString: string): string => {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const { year, month, day, weekday } = getDateParts(dateString);
  return `${year}년 ${month}월 ${day}일 ${days[weekday]}요일`;
};

/**
 * 경기 결과 텍스트
 */
export const getResultText = (
  team: 'home' | 'away',
  winner?: 'home' | 'away' | 'draw'
): string => {
  if (!winner) return '';
  if (winner === 'draw') return '무승부';
  return winner === team ? '승리' : '패배';
};
