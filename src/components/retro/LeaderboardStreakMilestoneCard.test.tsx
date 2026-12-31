import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  fetchMyStreakMilestones,
  type StreakMilestoneSummary,
} from '../../api/leaderboardStreakMilestones';
import LeaderboardStreakMilestoneCard from './LeaderboardStreakMilestoneCard';

const summary: StreakMilestoneSummary = {
  currentStreak: 4,
  maxStreak: 7,
  nextMilestoneTarget: 5,
  remainingToNextMilestone: 1,
  progressPercent: 80,
  headline: '5연승까지 1번 더 맞히면 돼요.',
  milestones: [
    { targetStreak: 3, achieved: true, nextTarget: false },
    { targetStreak: 5, achieved: true, nextTarget: true },
    { targetStreak: 7, achieved: true, nextTarget: false },
    { targetStreak: 10, achieved: false, nextTarget: false },
  ],
};


describe('LeaderboardStreakMilestoneCard', () => {
  it('shows progress and distinguishes a retried milestone from an achieved one', () => {
    const html = renderToStaticMarkup(createElement(LeaderboardStreakMilestoneCard, { summary }));

    assert.match(html, /현재 4연승 · 최고 7연승/);
    assert.match(html, /aria-valuenow="80"/);
    assert.match(html, /5연승<\/p><p[^>]*>다시 도전 중/);
    assert.match(html, /7연승<\/p><p[^>]*>달성</);
    assert.match(html, /10연승<\/p><p[^>]*>미달성/);
    assert.doesNotMatch(html, /보상|\d+P/);
  });

  it('renders nothing without a summary', () => {
    assert.equal(renderToStaticMarkup(createElement(LeaderboardStreakMilestoneCard, { summary: null })), '');
  });

  it('unwraps the API envelope', async (t) => {
    t.mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify({ success: true, data: summary }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }));

    assert.deepEqual(await fetchMyStreakMilestones(), summary);
  });
});
