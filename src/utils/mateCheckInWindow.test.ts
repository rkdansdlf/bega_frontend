import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getMateCheckInWindow } from './mateCheckInWindow';

const at = (time: string) => new Date(`2026-05-01T${time}:00+09:00`);

describe('getMateCheckInWindow', () => {
  it('returns null on a day other than the game day in KST', () => {
    assert.equal(getMateCheckInWindow('2026-05-02', '18:30:00', at('12:00')), null);
  });

  it('uses the KST date even when UTC is still the previous day', () => {
    assert.equal(getMateCheckInWindow('2026-05-01', '14:00', at('08:00'))?.phase, 'upcoming');
  });

  it('switches to urgent within an hour and to started at game time', () => {
    assert.deepEqual(getMateCheckInWindow('2026-05-01', '18:30', at('17:30')), {
      phase: 'urgent',
      minutesUntilStart: 60,
    });
    assert.equal(getMateCheckInWindow('2026-05-01', '18:30', at('18:30'))?.phase, 'started');
  });

  it('returns null for an unreadable time', () => {
    assert.equal(getMateCheckInWindow('2026-05-01', '', at('12:00')), null);
  });
});
