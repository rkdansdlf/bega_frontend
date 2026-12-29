import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import OffseasonFavoriteTeamHighlightCard from './OffseasonFavoriteTeamHighlightCard';

describe('OffseasonFavoriteTeamHighlightCard', () => {
  it('renders favorite team counts, highlights, and filter CTA', () => {
    const html = renderToStaticMarkup(
      createElement(OffseasonFavoriteTeamHighlightCard, {
        favoriteTeamCode: 'LG',
        isTeamFilterActive: false,
        onToggleTeamFilter: () => {},
        initialSummary: {
          teamCode: 'LG',
          totalMovements: 3,
          faCount: 1,
          tradeCount: 1,
          foreignCount: 1,
          otherCount: 0,
          latestMovementDate: '2026-11-20',
          recentHighlights: [
            {
              id: 1,
              movementDate: '2026-11-20',
              section: 'FA',
              playerName: '홍길동',
              summary: '4년 총액 60억 FA 계약',
              contractValue: '60억원',
              counterpartyTeam: null,
            },
          ],
        },
      }),
    );

    assert.match(html, /data-testid="offseason-favorite-team-card"/);
    assert.ok(html.includes('FA 1건'));
    assert.ok(html.includes('트레이드 1건'));
    assert.ok(html.includes('홍길동'));
    assert.ok(html.includes('60억원'));
    assert.match(html, /data-testid="offseason-favorite-team-filter-toggle"/);
  });

  it('switches button label when team filter is already active', () => {
    const html = renderToStaticMarkup(
      createElement(OffseasonFavoriteTeamHighlightCard, {
        favoriteTeamCode: 'LG',
        isTeamFilterActive: true,
        onToggleTeamFilter: () => {},
        initialSummary: {
          teamCode: 'LG',
          totalMovements: 0,
          faCount: 0,
          tradeCount: 0,
          foreignCount: 0,
          otherCount: 0,
          latestMovementDate: null,
          recentHighlights: [],
        },
      }),
    );

    assert.ok(html.includes('전체 구단 보기'));
    assert.ok(html.includes('아직 등록된'));
  });

  it('renders nothing when favoriteTeamCode is blank', () => {
    const html = renderToStaticMarkup(
      createElement(OffseasonFavoriteTeamHighlightCard, {
        favoriteTeamCode: '',
        isTeamFilterActive: false,
        onToggleTeamFilter: () => {},
      }),
    );

    assert.equal(html, '');
  });
});
