import assert from 'node:assert/strict';
import test from 'node:test';

import type { Game } from '../types/prediction';
import { buildScheduleLiveSummaryPollingKey } from './usePredictionLiveSummaryPolling';

// 폴링은 오늘(로컬 날짜) 경기만 대상으로 한다.
const todayKey = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

const game = (overrides: Partial<Game>): Game => ({
  gameId: '20990502LGKT0',
  gameDate: todayKey(),
  homeTeam: 'LG',
  awayTeam: 'KT',
  stadium: '잠실',
  ...overrides,
}) as Game;

test('buildScheduleLiveSummaryPollingKey 는 폴링 대상이 없으면 빈 문자열을 반환한다', () => {
  assert.equal(buildScheduleLiveSummaryPollingKey([]), '');
  assert.equal(
    buildScheduleLiveSummaryPollingKey([game({ gameStatus: 'COMPLETED', homeScore: 3, awayScore: 1 })]),
    '',
  );
});

test('buildScheduleLiveSummaryPollingKey 는 진행 중인 경기 ID 만 순서대로 잇는다', () => {
  assert.equal(
    buildScheduleLiveSummaryPollingKey([
      game({ gameId: 'live-1', gameStatus: 'LIVE' }),
      game({ gameId: 'done', gameStatus: 'COMPLETED', homeScore: 3, awayScore: 1 }),
      game({ gameId: 'live-2', gameStatus: 'LIVE' }),
    ]),
    'live-1,live-2',
  );
});
