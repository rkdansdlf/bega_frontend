import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { StadiumTodaySummary } from '../../api/stadiumToday';
import StadiumTodayContextCard from './StadiumTodayContextCard';

const base: StadiumTodaySummary = {
  stadiumId: 'JAMSIL',
  date: '2026-05-01',
  games: [{ gameId: 'g1', homeTeam: 'LG', awayTeam: 'KT', startTime: '18:30:00' }],
  recruitingPartyCount: 5,
  parties: [
    {
      id: 7,
      homeTeam: 'LG',
      awayTeam: 'KT',
      gameTime: '18:30:00',
      section: '1루 응원석',
      currentParticipants: 2,
      maxParticipants: 4,
    },
  ],
};

const render = (summary: StadiumTodaySummary, stadiumId = 'JAMSIL') =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(StadiumTodayContextCard, { stadiumId, initialSummary: summary }),
    ),
  );

describe('StadiumTodayContextCard', () => {
  it('shows today games, the total recruiting count, and party links', () => {
    const html = render(base);
    assert.match(html, /18:30/);
    assert.match(html, /모집 중인 메이트 (<!-- -->)?5(<!-- -->)?건/);
    assert.match(html, /href="\/mate\/7"/);
  });

  it('distinguishes a day without games from missing data', () => {
    assert.match(render({ ...base, games: [] }), /열리는 경기가 없습니다/);
    assert.match(render({ ...base, games: [], manualDataRequest: {} }), /준비하고 있습니다/);
  });

  it('hides a summary that belongs to another stadium', () => {
    assert.equal(render(base, 'DAEGU'), '');
  });
});
