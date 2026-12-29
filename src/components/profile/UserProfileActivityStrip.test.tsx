import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import UserProfileActivityStrip from './UserProfileActivityStrip';
import { fetchPublicProfileActivitySummary } from '../../api/profileActivityPublic';

describe('UserProfileActivityStrip', () => {
  it('renders cheer post, diary, mate counts, and activity tier badge', () => {
    const html = renderToStaticMarkup(
      createElement(UserProfileActivityStrip, {
        handle: '@twinsfan',
        accentColor: '#C30452',
        initialSummary: {
          handle: '@twinsfan',
          favoriteTeamId: 'LG',
          favoriteTeamName: 'LG 트윈스',
          cheerPostCount: 14,
          diaryCount: 6,
          mateHostedCount: 2,
          mateJoinedCount: 3,
          totalMateCount: 5,
          activityTier: '열혈 직관러',
        },
      }),
    );

    assert.match(html, /data-testid="user-profile-activity-strip"/);
    assert.match(html, /data-testid="user-profile-activity-tier"[^>]*>열혈 직관러</);
    assert.match(html, /data-testid="user-profile-activity-posts"[^>]*>14</);
    assert.match(html, /data-testid="user-profile-activity-diaries"[^>]*>6</);
    assert.match(html, /data-testid="user-profile-activity-mates"[^>]*>5</);
  });

  it('renders nothing when summary is absent', () => {
    const html = renderToStaticMarkup(
      createElement(UserProfileActivityStrip, {
        handle: '@twinsfan',
        initialSummary: null,
      }),
    );

    assert.equal(html, '');
  });

  it('renders nothing when handle is missing or blank', () => {
    const html = renderToStaticMarkup(
      createElement(UserProfileActivityStrip, {
        handle: null,
        initialSummary: {
          handle: '@twinsfan',
          cheerPostCount: 1,
          diaryCount: 0,
          mateHostedCount: 0,
          mateJoinedCount: 0,
          totalMateCount: 0,
          activityTier: '응원 루키',
        },
      }),
    );

    assert.equal(html, '');
  });

  it('unwraps ApiResponse envelope in fetchPublicProfileActivitySummary', async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = '';
    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      return new Response(
        JSON.stringify({
          success: true,
          message: 'ok',
          data: {
            handle: '@twinsfan',
            cheerPostCount: 14,
            diaryCount: 6,
            mateHostedCount: 2,
            mateJoinedCount: 3,
            totalMateCount: 5,
            activityTier: '열혈 직관러',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof globalThis.fetch;

    try {
      const summary = await fetchPublicProfileActivitySummary('@twinsfan');
      assert.match(requestedUrl, /\/users\/profile\/%40twinsfan\/activity-summary$/);
      assert.equal(summary.activityTier, '열혈 직관러');
      assert.equal(summary.totalMateCount, 5);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
