import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  fetchMyRivalPromotionSummary,
  type LeaderboardRivalPromotionSummary,
} from '../../api/leaderboardRival';
import LeaderboardRivalPromotionCard from './LeaderboardRivalPromotionCard';

const renderCard = (initialSummary: LeaderboardRivalPromotionSummary | null) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(LeaderboardRivalPromotionCard, { initialSummary }),
    ),
  );

describe('LeaderboardRivalPromotionCard', () => {
  it('renders nearby rivals, overtake gap, next tier promotion progress, and prediction CTA', () => {
    const html = renderCard({
      scope: 'season',
      myRank: 3,
      totalRankedUsers: 50,
      myScore: 1300,
      myLevel: 9,
      currentStreak: 2,
      nextWinComboPoints: 300,
      currentTierName: 'ROOKIE',
      currentTierLabel: '루키',
      nextTierName: 'MINOR_LEAGUER',
      nextTierLabel: '마이너리거',
      pointsToNextTier: 3000,
      estimatedWinsToNextTier: 30,
      pointsToOvertakeNextRival: 251,
      estimatedWinsToOvertakeNextRival: 1,
      rivalsAhead: [
        { rank: 2, handle: '@closer', userName: '마무리', score: 1550, scoreGap: 250, userLevel: 10, tierLabel: '루키' },
      ],
      rivalsBehind: [
        { rank: 4, handle: '@rookie4', userName: '추격자', score: 1100, scoreGap: 200, userLevel: 8, tierLabel: '루키' },
      ],
    });

    assert.match(html, /data-testid="leaderboard-rival-promotion-card"/);
    assert.match(html, /data-testid="leaderboard-rival-my-tier"[^>]*>#3 · 루키 Lv\.9</);
    assert.match(html, /data-testid="leaderboard-rival-overtake-headline"/);
    assert.match(html, /마무리 \(2위\) 추월까지/);
    assert.match(html, /251점/);
    assert.match(html, /다음 적중 시 \+300점 · 약 1승 필요/);
    assert.match(html, /data-testid="leaderboard-rival-next-tier"/);
    assert.match(html, /마이너리거 승급까지/);
    assert.match(html, /3,000 EXP/);
    assert.match(html, /data-testid="leaderboard-rival-ladder"/);
    assert.match(html, /추격자/);
    assert.match(html, /data-testid="leaderboard-rival-predict-cta"[^>]*href="\/prediction"/);
  });

  it('renders top rank and max tier messages cleanly for #1 Hall of Fame user', () => {
    const html = renderCard({
      scope: 'season',
      myRank: 1,
      totalRankedUsers: 50,
      myScore: 9900,
      myLevel: 65,
      currentStreak: 4,
      nextWinComboPoints: 500,
      currentTierName: 'HALL_OF_FAME',
      currentTierLabel: '명예의 전당',
      nextTierName: null,
      nextTierLabel: null,
      pointsToNextTier: 0,
      estimatedWinsToNextTier: 0,
      pointsToOvertakeNextRival: 0,
      estimatedWinsToOvertakeNextRival: 0,
      rivalsAhead: [],
      rivalsBehind: [],
    });

    assert.match(html, /data-testid="leaderboard-rival-top-rank"[^>]*>현재 시즌 1위를 지키고 있어요!</);
    assert.match(html, /data-testid="leaderboard-rival-max-tier"[^>]*>최고 티어\(명예의 전당\) 달성 완료!</);
    assert.doesNotMatch(html, /data-testid="leaderboard-rival-ladder"/);
  });

  it('renders nothing when initialSummary is null', () => {
    assert.equal(renderCard(null), '');
  });

  it('unwraps ApiResponse envelope and rejects on error in fetchMyRivalPromotionSummary', async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = '';

    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrl = typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
      return new Response(
        JSON.stringify({
          success: true,
          message: 'ok',
          data: {
            scope: 'season',
            myRank: 3,
            totalRankedUsers: 50,
            myScore: 1300,
            myLevel: 9,
            currentStreak: 2,
            nextWinComboPoints: 300,
            currentTierName: 'ROOKIE',
            currentTierLabel: '루키',
            nextTierName: 'MINOR_LEAGUER',
            nextTierLabel: '마이너리거',
            pointsToNextTier: 3000,
            estimatedWinsToNextTier: 30,
            pointsToOvertakeNextRival: 251,
            estimatedWinsToOvertakeNextRival: 1,
            rivalsAhead: [],
            rivalsBehind: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof globalThis.fetch;

    try {
      const summary = await fetchMyRivalPromotionSummary();
      assert.match(requestedUrl, /\/leaderboard\/me\/rival-promotion$/);
      assert.equal(summary.myRank, 3);
      assert.equal(summary.currentTierName, 'ROOKIE');
      assert.equal(summary.pointsToNextTier, 3000);

      globalThis.fetch = (async () => new Response(
        JSON.stringify({ success: false, message: 'unauthorized' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      )) as typeof globalThis.fetch;

      await assert.rejects(() => fetchMyRivalPromotionSummary());
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
