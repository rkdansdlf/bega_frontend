import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPredictionScheduleDateRail,
  getPredictionScheduleTodayKey,
  resolvePredictionScheduleStatus,
} from './predictionSchedulePreviewModel';
import type { Game } from '../types/prediction';

const withTimezone = <T>(timezone: string, run: () => T): T => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = timezone;
  try {
    return run();
  } finally {
    if (previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTimezone;
    }
  }
};

test('prediction date rail marks the KST calendar day as today in western timezones', () => {
  withTimezone('America/Los_Angeles', () => {
    const now = new Date('2026-03-23T15:30:00.000Z');
    const items = buildPredictionScheduleDateRail('2026-03-24', now);

    assert.equal(getPredictionScheduleTodayKey(now), '2026-03-24');
    assert.equal(items.find((item) => item.date === '2026-03-24')?.isToday, true);
  });
});

for (const [gameStatus, label] of [
  ['UNRESOLVED_MISSING', '결과 확인 중'],
  ['SUSPENDED', '중단'],
  ['DELAYED', '지연'],
] as const) {
  test(`schedule preview labels a past ${gameStatus} game with a partial score as ${label}, not 예정 or 종료`, () => {
    const game: Game = {
      gameId: '20260219LGKT0',
      homeTeam: 'LG',
      awayTeam: 'KT',
      stadium: '잠실',
      gameDate: '2026-02-19',
      gameStatus,
      homeScore: 3,
      awayScore: 1,
    };
    const status = resolvePredictionScheduleStatus(game, '2026-02-19', new Date('2026-02-20T12:00:00+09:00'));

    assert.equal(status.label, label);
    assert.notEqual(status.tone, 'closed');
    assert.notEqual(status.tone, 'scheduled');
  });
}
