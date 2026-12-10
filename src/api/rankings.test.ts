import test from 'node:test';
import assert from 'node:assert/strict';

import {
  fetchRankingSnapshot,
  getRankingSnapshotQueryOptions,
} from './rankings';

const withTimezone = async <T>(timezone: string, run: () => Promise<T> | T): Promise<T> => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = timezone;
  try {
    return await run();
  } finally {
    if (previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTimezone;
    }
  }
};

test('fetchRankingSnapshot은 explicit seasonYear가 있으면 exact-season 랭킹 엔드포인트를 사용한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({
      rankingSeasonYear: 2025,
      rankingSourceMessage: '2025 시즌 순위 데이터',
      isOffSeason: false,
      rankings: [],
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await fetchRankingSnapshot({ seasonYear: 2025 });

  assert.equal(response.rankingSeasonYear, 2025);
  assert.match(requestUrl, /\/api\/kbo\/rankings\/2025$/);
  assert.equal(requestInit?.credentials, 'include');
  assert.equal(requestInit?.headers && (requestInit.headers as Record<string, string>).Accept, 'application/json');
});

test('fetchRankingSnapshot은 auto mode에서 snapshot 엔드포인트를 사용한다', async (t) => {
  let requestUrl = '';

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    return new Response(JSON.stringify({
      rankingSeasonYear: 2026,
      rankingSourceMessage: '2026 시즌 순위 데이터',
      isOffSeason: false,
      rankings: [],
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await fetchRankingSnapshot();

  assert.equal(response.rankingSeasonYear, 2026);
  assert.match(requestUrl, /\/api\/kbo\/rankings\/snapshot$/);
});

test('fetchRankingSnapshot은 전달받은 signal로 진행 중 요청을 취소한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => (
    new Promise<Response>((_resolve, reject) => {
      const abort = () => reject(new DOMException('AbortError', 'AbortError'));
      if (init?.signal?.aborted) {
        abort();
        return;
      }
      init?.signal?.addEventListener('abort', abort, { once: true });
    })
  ));

  const controller = new AbortController();
  const promise = fetchRankingSnapshot({
    date: new Date('2026-03-16T12:00:00'),
    signal: controller.signal,
  });

  controller.abort();

  await assert.rejects(promise, (error: unknown) => (
    error instanceof DOMException && error.name === 'AbortError'
  ));
});

test('getRankingSnapshotQueryOptions는 auto와 explicit seasonYear를 서로 다른 캐시 키로 분리한다', () => {
  const date = new Date('2026-03-16T03:00:00.000Z');

  assert.deepEqual(getRankingSnapshotQueryOptions({ date }).queryKey, ['ranking-snapshot', '2026-03-16', 'auto']);
  assert.deepEqual(getRankingSnapshotQueryOptions({ seasonYear: 2025 }).queryKey, ['ranking-snapshot', 'today', 2025]);
});

test('fetchRankingSnapshot은 서부 시간대에서도 KBO 날짜와 시즌 연도를 유지한다', async (t) => {
  await withTimezone('America/Los_Angeles', async () => {
    let requestUrl = '';

    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      requestUrl = typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

      return new Response(JSON.stringify([]), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    });

    const date = new Date('2027-01-01T00:00:00.000Z');
    const response = await fetchRankingSnapshot({ date });
    const queryDate = new URL(requestUrl, 'http://localhost').searchParams.get('date');

    assert.equal(queryDate, '2027-01-01');
    assert.equal(response.rankingSeasonYear, 2027);
    assert.deepEqual(
      getRankingSnapshotQueryOptions({ date }).queryKey,
      ['ranking-snapshot', '2027-01-01', 'auto'],
    );
  });
});

test('fetchRankingSnapshot은 legacy 배열 응답도 스냅샷 형태로 정규화한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify([
    {
      teamId: 'HH',
      teamName: '한화 이글스',
      rank: 1,
      wins: 80,
      losses: 55,
      draws: 0,
      winRate: '0.593',
      games: 135,
      gamesBehind: 0,
    },
  ]), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  const response = await fetchRankingSnapshot({ seasonYear: 2026 });

  assert.equal(response.rankingSeasonYear, 2026);
  assert.equal(response.rankingSourceMessage, '2026 시즌 순위 데이터');
  assert.equal(response.isOffSeason, false);
  assert.equal(response.rankings[0]?.teamId, 'HH');
});
