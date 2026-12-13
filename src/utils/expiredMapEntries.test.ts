import assert from 'node:assert/strict';
import test from 'node:test';
import { createTimedMap } from './expiredMapEntries';

test('an idle cache expires staggered entries while preserving the home TTL boundary', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  let monotonicNow = 0;
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);
  const entries = createTimedMap<string, string>(60_001);
  entries.set('first', 'old response');
  monotonicNow += 10_000;
  t.mock.timers.tick(10_000);
  entries.set('second', 'current response');

  monotonicNow += 50_000;
  t.mock.timers.tick(50_000);
  assert.equal(entries.get('first'), 'old response');
  monotonicNow += 1;
  t.mock.timers.tick(1);
  assert.equal(entries.size, 1);
  assert.equal(entries.get('first'), undefined);
  assert.equal(entries.get('second'), 'current response');

  monotonicNow += 10_000;
  t.mock.timers.tick(10_000);
  assert.equal(entries.size, 0);
});

test('a wall-clock rollback does not extend an idle cache entry past its TTL', (t) => {
  const now = 1_800_000_000_000;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let monotonicNow = 0;
  let wallClockNow = now;
  t.mock.method(Date, 'now', () => wallClockNow);
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);
  const entries = createTimedMap<string, string>(60_001);
  entries.set('date', 'old response');

  wallClockNow = now - 86_400_000;
  monotonicNow = 60_000;
  t.mock.timers.tick(60_000);
  assert.equal(entries.size, 1);

  monotonicNow = 60_001;
  t.mock.timers.tick(1);

  assert.equal(entries.size, 0);
});

test('invalidating the earliest entry reschedules expiry and clearing cancels the timer', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  let monotonicNow = 0;
  t.mock.method(globalThis.performance, 'now', () => monotonicNow);
  const schedule = t.mock.method(globalThis, 'setTimeout');
  const cancel = t.mock.method(globalThis, 'clearTimeout');
  const entries = createTimedMap<string, number>(30_000);
  entries.set('first', 1);
  monotonicNow += 5_000;
  t.mock.timers.tick(5_000);
  entries.set('second', 2);
  assert.equal(schedule.mock.callCount(), 1);

  entries.deleteWhere((key) => key === 'first');
  assert.equal(cancel.mock.callCount(), 1);
  assert.equal(schedule.mock.callCount(), 2);
  assert.equal(schedule.mock.calls[1].arguments[1], 30_000);

  entries.clear();
  assert.equal(cancel.mock.callCount(), 2);
  t.mock.timers.tick(30_000);
  assert.equal(entries.size, 0);
  assert.equal(schedule.mock.callCount(), 2);
});
