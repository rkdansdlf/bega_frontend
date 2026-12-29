import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { WeeklyPredictionRecap } from '../../api/leaderboardWeeklyRecap';
import { LeaderboardWeeklyRecapView } from './LeaderboardWeeklyRecapCard';

const recap: WeeklyPredictionRecap = {
  periodDays: 7,
  periodStart: '2026-12-23',
  periodEnd: '2026-12-29',
  periodScore: 350,
  currentTotalScore: 1200,
  estimatedWeeklyRank: 12,
  estimatedTotalRank: 40,
  estimatedRankGain: 15,
  correctPredictionCount: 3,
  upsetBonusCount: 1,
  perfectDayCount: 1,
  streakBonusCount: 1,
  currentStreak: 3,
  maxStreak: 5,
  overallAccuracyPercent: 72,
  topEventLabel: '퍼펙트 데이',
  headline: '최근 7일간 퍼펙트 데이 달성!',
};

const render = (data: WeeklyPredictionRecap) =>
  renderToStaticMarkup(
    createElement(LeaderboardWeeklyRecapView, { recap: data, days: 7, onDaysChange: () => {} }),
  );

type ButtonProps = { onClick?: () => void; children?: ReactNode };

const findButtons = (node: ReactNode): ReactElement<ButtonProps>[] => {
  if (Array.isArray(node)) return node.flatMap(findButtons);
  if (!isValidElement<ButtonProps>(node)) return [];
  return node.type === 'button' ? [node] : findButtons(node.props.children);
};

describe('LeaderboardWeeklyRecapView', () => {
  it('shows score, accuracy, streak, rank gain, and the selected period', () => {
    const html = render(recap);

    assert.match(html, /▲ 15계단 상승/);
    assert.match(html, /\+350점/);
    assert.match(html, /72\.0%/);
    assert.match(html, /3연승/);
    assert.match(html, /aria-pressed="true"[^>]*>최근 (<!-- -->)?7/);
  });

  it('shows the unchanged-rank label when there is no rank gain', () => {
    assert.match(render({ ...recap, estimatedRankGain: 0 }), /순위 유지/);
  });

  it('requests the matching period when a button is clicked', () => {
    const changes: number[] = [];
    const tree = LeaderboardWeeklyRecapView({
      recap,
      days: 7,
      onDaysChange: (value) => changes.push(value),
    });

    findButtons(tree).forEach((button) => button.props.onClick?.());

    assert.deepEqual(changes, [7, 14]);
  });
});
