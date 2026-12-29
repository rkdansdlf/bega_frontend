import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DiarySeasonReportView } from './DiarySeasonReportCard';
import type { DiarySeasonReport } from '../../api/diarySeasonReport';

const report: DiarySeasonReport = {
  seasonYear: 2026,
  personaTitle: '직관 불패 승리 요정',
  personaTagline: '직관 승률 83.3%',
  totalCount: 6,
  totalWins: 5,
  totalLosses: 1,
  totalDraws: 0,
  winRate: 83.3,
  yearlyCount: 6,
  yearlyWins: 5,
  yearlyWinRate: 83.3,
  longestWinStreak: 4,
  currentWinStreak: 3,
  mostVisitedStadium: '잠실야구장',
  mostVisitedCount: 4,
  bestOpponent: 'LG',
  luckyDay: '일',
  happiestMonth: '5월',
  highlights: ['승률이 가장 높은 요일: 일요일'],
  earnedBadges: [],
  shareSummaryText: '[BEGA 2026 직관 리포트]',
};

describe('DiarySeasonReportView', () => {
  it('renders the server report with its season year and share controls', () => {
    const html = renderToStaticMarkup(createElement(DiarySeasonReportView, { report }));

    for (const text of ['2026 시즌 리포트', '직관 불패 승리 요정', '83.3%', '잠실야구장',
      '승률이 가장 높은 요일: 일요일', '리포트 공유', '요약 복사']) {
      assert.ok(html.includes(text), text);
    }
  });
});
