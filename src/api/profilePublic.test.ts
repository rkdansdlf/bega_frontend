import test from 'node:test';
import assert from 'node:assert/strict';

import { fetchPublicUserProfileByHandle } from './profilePublic';

test('fetchPublicUserProfileByHandle는 공개 프로필 경로를 same-origin fetch로 호출한다', async (t) => {
  let requestUrl = '';

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    return new Response(JSON.stringify({
      success: true,
      data: {
        handle: '@slug',
        name: 'Slug User',
        profileImageUrl: null,
        favoriteTeam: '없음',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await fetchPublicUserProfileByHandle('@slug');

  assert.equal(response.handle, '@slug');
  assert.equal(response.favoriteTeam, null);
  assert.match(requestUrl, /\/api\/users\/profile\/%40slug$/);
});

test('공개 프로필 오류는 안내 문구와 HTTP 상태를 보존한다', async (t) => {
  let status = 404;
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ message: '합성 조회 실패' }), {
    status, headers: { 'content-type': 'application/json' },
  }));
  for (const expected of [404, 503]) {
    status = expected;
    await assert.rejects(fetchPublicUserProfileByHandle('@slug'), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal((error as Error & { statusCode: number | null }).statusCode, expected);
      assert.equal(error.message, expected === 404 ? '합성 조회 실패' : '서비스 연결이 불안정합니다. 잠시 후 다시 시도해주세요.');
      return true;
    });
  }
});

