import type { components } from './generated/openapi';
import { privateGet } from './privateClient';

type Schema = Required<components['schemas']['DiarySeasonReportDto']>;
type NullableField = 'mostVisitedStadium' | 'bestOpponent' | 'luckyDay' | 'happiestMonth';

/** 올해(서울 기준) 직관 기록 리포트. 값이 없는 항목은 서버가 null 로 보낸다. */
export type DiarySeasonReport = Omit<Schema, NullableField> & {
  [K in NullableField]: string | null;
};

export const fetchDiarySeasonReport = async (): Promise<DiarySeasonReport> =>
  privateGet<DiarySeasonReport>('/diary/season-report');
