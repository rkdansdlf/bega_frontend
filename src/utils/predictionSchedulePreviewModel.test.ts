import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPredictionScheduleDateRail,
  getPredictionScheduleTodayKey,
} from './predictionSchedulePreviewModel';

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
