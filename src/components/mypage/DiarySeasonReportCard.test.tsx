import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import type { DiarySeasonReport } from '../../api/diarySeasonReport';
import DiarySeasonReportCard from './DiarySeasonReportCard';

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
  mostVisitedStadium: '잠실 야구장',
  mostVisitedCount: 4,
  bestOpponent: null,
  luckyDay: null,
  happiestMonth: null,
  highlights: ['최장 직관 4연승 달성'],
  earnedBadges: [],
  shareSummaryText: '[BEGA 2026 직관 리포트]',
};

const render = (initialReport: DiarySeasonReport) => renderToStaticMarkup(
  <QueryClientProvider client={new QueryClient()}>
    <DiarySeasonReportCard initialReport={initialReport} />
  </QueryClientProvider>,
);

test('올해 기록을 지표와 하이라이트로 보여 준다', () => {
  const html = render(report);

  assert.match(html, /올해 직관/);
  assert.doesNotMatch(html, /누적/);
  assert.match(html, /83\.3%/);
  assert.match(html, /잠실 야구장/);
  assert.match(html, /최장 직관 4연승 달성/);
  assert.match(html, /리포트 공유/);
  assert.match(html, /요약 복사/);
});

test('올해 첫 직관 전에는 승률과 하이라이트를 숨긴다', () => {
  const html = render({
        ...report,
        personaTitle: '시즌 첫 직관 대기 중',
        personaTagline: '올해 첫 직관 일기를 남기면 시즌 리포트가 채워집니다.',
        totalCount: 0,
        totalWins: 0,
        totalLosses: 0,
        winRate: 0,
        longestWinStreak: 0,
        currentWinStreak: 0,
        mostVisitedStadium: null,
        mostVisitedCount: 0,
        highlights: ['첫 직관 일기를 작성하면 분석이 시작됩니다.'],
  });

  assert.match(html, /시즌 첫 직관 대기 중/);
  assert.match(html, /집계 중/);
  assert.doesNotMatch(html, /0\.0%/);
  assert.doesNotMatch(html, /분석이 시작됩니다/);
});
