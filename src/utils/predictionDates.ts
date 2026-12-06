import { DAYS_OF_WEEK } from '../constants/prediction';
import { getCalendarDateParts } from './dateKey';
import { getKstDateKey, getKstTomorrowDateKey } from './kstDate';

export const formatDate = (dateString: string): string => {
  const calendarDate = getCalendarDateParts(dateString);
  if (calendarDate) {
    return `${calendarDate.year}년 ${calendarDate.month}월 ${calendarDate.day}일 ${DAYS_OF_WEEK[calendarDate.weekday]}요일`;
  }

  const date = new Date(dateString);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 ${DAYS_OF_WEEK[date.getDay()]}요일`;
};

export const getTodayString = (now: Date = new Date()): string => getKstDateKey(now);

export const getTomorrowString = (now: Date = new Date()): string => getKstTomorrowDateKey(now);

