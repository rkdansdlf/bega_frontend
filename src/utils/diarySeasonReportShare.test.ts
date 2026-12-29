import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shareSeasonReport } from './diarySeasonReportShare';

const data = { title: 't', text: 'x' };
const failingWith = (name: string) => ({
  share: async () => { throw Object.assign(new Error(name), { name }); },
});

describe('shareSeasonReport', () => {
  it('reports a successful share', async () => {
    assert.equal(await shareSeasonReport({ share: async () => {} }, data), 'shared');
  });

  it('does not fall back to copying when the user cancels', async () => {
    assert.equal(await shareSeasonReport(failingWith('AbortError'), data), 'cancelled');
  });

  it('allows the copy fallback when sharing is missing or fails', async () => {
    assert.equal(await shareSeasonReport({}, data), 'unavailable');
    assert.equal(await shareSeasonReport(failingWith('NotAllowedError'), data), 'unavailable');
  });
});
