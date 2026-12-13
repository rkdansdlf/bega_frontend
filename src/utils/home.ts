// utils/home.ts
import { DAYS_OF_WEEK } from '../constants/home';
import { Game, LeagueStartDates } from '../types/home';

const LEAGUE_START_DATES_STORAGE_KEY = 'kbo:leagueStartDates';

const isValidDateString = (value: unknown): value is string => {
    if (typeof value !== 'string' || value.length === 0) {
        return false;
    }
    return !Number.isNaN(new Date(value).getTime());
};

// 포스트시즌·한국시리즈 시작일은 해당 일정이 정해지기 전까지 백엔드가 null로 내려준다.
const isOptionalDateString = (value: unknown): boolean => value == null || isValidDateString(value);

const isValidLeagueStartDates = (value: unknown): value is LeagueStartDates => {
    if (!value || typeof value !== 'object') {
        return false;
    }
    const candidate = value as Record<string, unknown>;
    return isValidDateString(candidate.regularSeasonStart)
        && isOptionalDateString(candidate.postseasonStart)
        && isOptionalDateString(candidate.koreanSeriesStart);
};

export const cacheLeagueStartDates = (dates: LeagueStartDates): void => {
    if (typeof window === 'undefined' || !isValidLeagueStartDates(dates)) {
        return;
    }

    try {
        window.localStorage.setItem(LEAGUE_START_DATES_STORAGE_KEY, JSON.stringify(dates));
    } catch {
        // no-op
    }
};

/**
 * Date를 API 요청 형식으로 변환 (YYYY-MM-DD)
 */
export const formatDateForAPI = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Date를 한글 형식으로 변환 (YYYY.MM.DD(요일))
 */
export const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const dayOfWeek = DAYS_OF_WEEK[date.getDay()];
    return `${year}.${month}.${day}(${dayOfWeek})`;
};

/**
 * 이전에 서버에서 받아 저장해 둔 리그 시작 날짜를 반환한다.
 * 저장된 값이 없으면 null을 반환하며, 날짜를 추정해 만들지 않는다.
 */
export const getCachedLeagueStartDates = (): LeagueStartDates | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    try {
        const cached = window.localStorage.getItem(LEAGUE_START_DATES_STORAGE_KEY);
        if (!cached) {
            return null;
        }
        const parsed: unknown = JSON.parse(cached);
        return isValidLeagueStartDates(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

/**
 * 날짜 변경 (일 단위)
 */
export const changeDate = (currentDate: Date, days: number): Date => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + days);
    return newDate;
};

/**
 * 비시즌 여부 확인 (11월 15일 ~ 3월 21일)
 */
export const isOffSeasonForUI = (date: Date): boolean => {
    const month = date.getMonth() + 1;
    const day = date.getDate();

    // 11월 15일 ~ 3월 21일은 비시즌
    if (month >= 11 || month <= 2 || (month === 3 && day < 22)) {
        return true;
    }
    return false;
};

/**
 * 리그별로 경기 필터링
 */
export const filterGamesByLeague = (games: Game[]) => {
    return {
        regular: games.filter(g => g.leagueType === 'REGULAR'),
        postseason: games.filter(g => g.leagueType === 'POSTSEASON'),
        koreanseries: games.filter(g => g.leagueType === 'KOREAN_SERIES')
    };
};
