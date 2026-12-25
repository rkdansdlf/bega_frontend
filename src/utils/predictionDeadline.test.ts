import test from 'node:test';
import assert from 'node:assert/strict';
import { getPredictionDeadlineBannerState } from './predictionDeadline';

const stateAt = (
  now: string,
  statusCode: Parameters<typeof getPredictionDeadlineBannerState>[0]['statusCode'] = 'SCHEDULED',
  startTime: string | null = '18:30',
) => getPredictionDeadlineBannerState({
  statusCode,
  gameDate: '2026-07-11',
  startTime,
  currentTime: new Date(`2026-07-11T${now}+09:00`),
});

test('predictionDeadline: 시작 60분 이내에만 남은 분을 올림으로 안내한다', () => {
  assert.deepEqual(stateAt('17:29:59'), { kind: 'none' });
  assert.deepEqual(stateAt('17:30:00'), { kind: 'closing-soon', minutesLeft: 60 });
  assert.deepEqual(stateAt('18:29:30'), { kind: 'closing-soon', minutesLeft: 1 });
  assert.deepEqual(stateAt('18:30:00'), { kind: 'none' });
});

test('predictionDeadline: 진행 중이면 중계, 그 밖의 상태나 시각 누락은 배너가 없다', () => {
  assert.deepEqual(stateAt('19:00:00', 'LIVE'), { kind: 'live-relay' });
  assert.deepEqual(stateAt('18:00:00', 'POSTPONED'), { kind: 'none' });
  assert.deepEqual(stateAt('18:00:00', 'UNKNOWN'), { kind: 'none' });
  assert.deepEqual(stateAt('18:00:00', 'SCHEDULED', null), { kind: 'none' });
});
