import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolvePredictionDeadlineBanner } from './predictionDeadline';

describe('resolvePredictionDeadlineBanner', () => {
  it('returns closing-soon state within 60 minutes of game start', () => {
    const result = resolvePredictionDeadlineBanner({
      gameDate: '2026-07-11',
      startTime: '18:30',
      statusCode: 'SCHEDULED',
      isVoteOpen: true,
      hasVoted: false,
      now: new Date('2026-07-11T18:05:00+09:00'),
    });

    assert.equal(result.mode, 'closing-soon');
    assert.equal(result.minutesUntilStart, 25);
    assert.equal(result.headline, '승부예측 마감까지 25분');
    assert.ok(result.description.includes('아직 투표 전'));
  });

  it('returns live-relay state when game is LIVE', () => {
    const result = resolvePredictionDeadlineBanner({
      gameDate: '2026-07-11',
      startTime: '18:30',
      statusCode: 'LIVE',
      isVoteOpen: false,
      hasVoted: true,
      now: new Date('2026-07-11T19:15:00+09:00'),
    });

    assert.equal(result.mode, 'live-relay');
    assert.ok(result.headline.includes('실시간 경기 중계'));
  });

  it('returns none when game is far away or already completed', () => {
    const distant = resolvePredictionDeadlineBanner({
      gameDate: '2026-07-11',
      startTime: '18:30',
      statusCode: 'SCHEDULED',
      isVoteOpen: true,
      hasVoted: false,
      now: new Date('2026-07-11T15:00:00+09:00'),
    });
    assert.equal(distant.mode, 'none');

    const completed = resolvePredictionDeadlineBanner({
      gameDate: '2026-07-11',
      startTime: '18:30',
      statusCode: 'COMPLETED',
      isVoteOpen: false,
      hasVoted: true,
      now: new Date('2026-07-11T22:00:00+09:00'),
    });
    assert.equal(completed.mode, 'none');
  });
});

describe('resolvePredictionDeadlineBanner without vote information', () => {
  it('does not claim the user has not voted when the vote is unknown', () => {
    const result = resolvePredictionDeadlineBanner({
      gameDate: '2026-07-11',
      startTime: '18:30',
      statusCode: 'SCHEDULED',
      isVoteOpen: true,
      hasVoted: null,
      now: new Date('2026-07-11T18:05:00+09:00'),
    });

    assert.equal(result.mode, 'closing-soon');
    assert.equal(result.description, '경기 시작 전까지 승부예측에 참여할 수 있습니다.');
  });
});
