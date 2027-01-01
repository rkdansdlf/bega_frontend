import assert from 'node:assert/strict';
import test from 'node:test';

import type { Game, MatchDayNavigation } from '../types/prediction';
import { normalizeDayNavigationMeta, selectInteractiveGameIds } from './usePredictionDayLoader';

test('normalizeDayNavigationMeta 는 이웃 날짜가 없으면 hasPrev/hasNext 를 끈다', () => {
  const { date, meta } = normalizeDayNavigationMeta({
    date: '2099-05-02',
    games: [],
    prevDate: null,
    nextDate: '2099-05-03',
    hasPrev: true,
    hasNext: true,
  } as MatchDayNavigation);

  assert.equal(date, '2099-05-02');
  assert.deepEqual(meta, { prevDate: null, nextDate: '2099-05-03', hasPrev: false, hasNext: true });
});

test('selectInteractiveGameIds 는 점수가 없는 경기 ID 만 고른다', () => {
  const games = [
    { gameId: 'scheduled' },
    { gameId: 'finished', homeScore: 2, awayScore: 1 },
    { gameId: 'partial', homeScore: 0 },
    { gameId: '' },
  ] as Game[];

  assert.deepEqual(selectInteractiveGameIds(games), ['scheduled']);
});
