import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fetchMateHostTrustSummary } from '../../api/mateHostTrust';
import MateHostTrustSummaryCard from './MateHostTrustSummaryCard';

describe('MateHostTrustSummaryCard', () => {
  it('renders trust metrics, highlights, and full reviews button for veteran host', () => {
    const html = renderToStaticMarkup(
      createElement(MateHostTrustSummaryCard, {
        hostHandle: '@jamsilhost',
        hostName: '잠실호스트',
        onOpenHostReviews: () => {},
        initialSummary: {
          hostHandle: '@jamsilhost',
          hostName: '잠실호스트',
          completedHostPartyCount: 4,
          totalReviewCount: 5,
          averageRating: 4.8,
          positiveReviewRate: 100,
          trustBadge: '베테랑 호스트',
          recentHighlights: [
            { rating: 5, comment: '다음에도 같이 가고 싶어요', createdAt: '2026-05-12T10:00:00Z' },
            { rating: 4, comment: '자리 안내가 친절해요', createdAt: '2026-05-09T10:00:00Z' },
          ],
        },
      }),
    );

    assert.match(html, /data-testid="mate-host-trust-summary-card"/);
    assert.match(html, /data-testid="mate-host-trust-badge"[^>]*>베테랑 호스트</);
    assert.match(html, /data-testid="mate-host-trust-rating"[^>]*>★ 4\.8</);
    assert.match(html, /data-testid="mate-host-trust-positive"[^>]*>100%</);
    assert.match(html, /data-testid="mate-host-trust-completed"[^>]*>4회</);
    assert.match(html, /data-testid="mate-host-trust-highlights"/);
    assert.match(html, /다음에도 같이 가고 싶어요/);
    assert.match(html, /자리 안내가 친절해요/);
    assert.match(html, /data-testid="mate-host-trust-open-reviews"/);
    assert.match(html, /전체 후기 5개/);
  });

  it('renders new host empty review guidance cleanly', () => {
    const html = renderToStaticMarkup(
      createElement(MateHostTrustSummaryCard, {
        hostHandle: '@newhost',
        hostName: '뉴호스트',
        onOpenHostReviews: () => {},
        initialSummary: {
          hostHandle: '@newhost',
          hostName: '뉴호스트',
          completedHostPartyCount: 0,
          totalReviewCount: 0,
          averageRating: 0,
          positiveReviewRate: 0,
          trustBadge: '신규 호스트',
          recentHighlights: [],
        },
      }),
    );

    assert.match(html, /data-testid="mate-host-trust-badge"[^>]*>신규 호스트</);
    assert.match(html, /data-testid="mate-host-trust-rating"[^>]*>-</);
    assert.match(html, /data-testid="mate-host-trust-positive"[^>]*>-</);
    assert.match(html, /data-testid="mate-host-trust-completed"[^>]*>0회</);
    assert.match(html, /아직 등록된 동행 후기가 없습니다\. 첫 직관 메이트가 되어보세요\./);
    assert.doesNotMatch(html, /data-testid="mate-host-trust-open-reviews"/);
  });

  it('renders nothing when initialSummary is null or hostHandle is blank', () => {
    const nullSummaryHtml = renderToStaticMarkup(
      createElement(MateHostTrustSummaryCard, {
        hostHandle: '@jamsilhost',
        initialSummary: null,
      }),
    );
    const blankHandleHtml = renderToStaticMarkup(
      createElement(MateHostTrustSummaryCard, {
        hostHandle: '   ',
        initialSummary: {
          hostHandle: '@jamsilhost',
          completedHostPartyCount: 1,
          totalReviewCount: 1,
          averageRating: 5,
          positiveReviewRate: 100,
          trustBadge: '신규 호스트',
          recentHighlights: [],
        },
      }),
    );

    assert.equal(nullSummaryHtml, '');
    assert.equal(blankHandleHtml, '');
  });

  it('unwraps ApiResponse envelope and rejects on error in fetchMateHostTrustSummary', async () => {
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
            hostHandle: '@jamsilhost',
            hostName: '잠실호스트',
            completedHostPartyCount: 4,
            totalReviewCount: 5,
            averageRating: 4.8,
            positiveReviewRate: 100,
            trustBadge: '베테랑 호스트',
            recentHighlights: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof globalThis.fetch;

    try {
      const summary = await fetchMateHostTrustSummary('@jamsilhost');
      assert.match(requestedUrl, /\/reviews\/host\/%40jamsilhost\/trust-summary$/);
      assert.equal(summary.trustBadge, '베테랑 호스트');
      assert.equal(summary.averageRating, 4.8);
      assert.equal(summary.completedHostPartyCount, 4);

      globalThis.fetch = (async () => new Response(
        JSON.stringify({ success: false, message: 'not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      )) as typeof globalThis.fetch;

      await assert.rejects(() => fetchMateHostTrustSummary('@unknown'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
