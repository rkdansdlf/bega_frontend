import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  fetchHomeFavoriteTeamFocus,
  type HomeFavoriteTeamFocusResponse,
} from './homeFavoriteFocus';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('fetchHomeFavoriteTeamFocus', () => {
  it('requests /api/home/favorite-team-focus with date param and unwraps ApiResponse envelope', async () => {
    let requestedUrl = '';
    const payload: HomeFavoriteTeamFocusResponse = {
      teamId: 'LG',
      teamName: 'LG 트윈스',
      teamColor: '#C30452',
      hasGameToday: false,
      focusType: 'NEXT_SCHEDULED_GAME',
      focusDate: '2026-05-12',
      homeGame: false,
      opponentTeamId: 'SS',
      opponentTeamName: '삼성 라이온즈',
      game: null,
      headline: '오늘은 LG 트윈스 휴식일 · 다음 경기 2026-05-12 vs 삼성 라이온즈',
    };

    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({ success: true, message: 'ok', data: payload }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const result = await fetchHomeFavoriteTeamFocus('2026-05-11');
    assert.ok(requestedUrl.endsWith('/home/favorite-team-focus?date=2026-05-11'));
    assert.deepEqual(result, payload);
  });

  it('returns raw focus payload when response is not wrapped in data envelope', async () => {
    let requestedUrl = '';
    const payload: HomeFavoriteTeamFocusResponse = {
      teamId: 'HH',
      teamName: '한화 이글스',
      hasGameToday: false,
      focusType: 'NO_UPCOMING_GAME',
      focusDate: '2026-12-27',
      homeGame: false,
      game: null,
      headline: '한화 이글스의 향후 7일 내 예정된 경기가 없습니다.',
    };

    globalThis.fetch = (async (input: string | URL | Request) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const result = await fetchHomeFavoriteTeamFocus();
    assert.ok(requestedUrl.endsWith('/home/favorite-team-focus'));
    assert.ok(!requestedUrl.includes('?date='));
    assert.deepEqual(result, payload);
  });
});
