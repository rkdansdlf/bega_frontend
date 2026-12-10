import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/test-team-logo.png";',
      };
    }

    return nextLoad(url, context);
  },
});

const { default: GameCard } = await import('./GameCard');

type GameCardGame = Parameters<typeof GameCard>[0]['game'];

const createGame = (overrides: Partial<GameCardGame> = {}): GameCardGame => ({
  homeTeam: 'LG',
  homeTeamFull: 'LG 트윈스',
  awayTeam: 'KT',
  awayTeamFull: 'KT 위즈',
  time: '18:30',
  stadium: '잠실',
  gameInfo: '정규시즌',
  ...overrides,
});

const render = (game: GameCardGame, variant?: 'default' | 'home') => (
  renderToStaticMarkup(createElement(GameCard, { game, variant }))
);

const assertScheduled = (markup: string) => {
  assert.match(markup, /경기 예정/);
  assert.doesNotMatch(markup, /상태 미정/);
  assert.match(markup, /VS/);
  assert.doesNotMatch(markup, />승</);
  assert.doesNotMatch(markup, />패</);
};

for (const status of ['UPCOMING', 'PRE_GAME', 'BEFORE_GAME', 'SCHEDULED', 'READY', 'NOT_STARTED']) {
  test(`GameCard default badge shows 경기 예정 for ${status} (gameStatus)`, () => {
    assertScheduled(render(createGame({ gameStatus: status })));
  });
}

test('GameCard default badge normalizes aliases from the legacy status field', () => {
  assertScheduled(render(createGame({ status: 'upcoming' })));
});

test('GameCard default badge shows LIVE for LIVE and IN_PROGRESS', () => {
  for (const status of ['LIVE', 'IN_PROGRESS']) {
    const markup = render(createGame({ gameStatus: status, homeScore: 1, awayScore: 0 }));
    assert.match(markup, /LIVE/);
    assert.doesNotMatch(markup, /상태 미정/);
  }
});

test('GameCard default badge shows 경기 종료 with outcomes for COMPLETED and FINAL', () => {
  for (const status of ['COMPLETED', 'FINAL']) {
    const markup = render(createGame({ gameStatus: status, homeScore: 5, awayScore: 2 }));
    assert.match(markup, /경기 종료/);
    assert.match(markup, />승</);
    assert.match(markup, />패</);
    assert.doesNotMatch(markup, /상태 미정/);
  }
});

test('GameCard default badge shows 무승부 with draw outcome for equal scores', () => {
  const markup = render(createGame({ gameStatus: 'DRAW', homeScore: 3, awayScore: 3 }));
  assert.match(markup, /무승부/);
  assert.match(markup, />무</);
  assert.doesNotMatch(markup, />승</);
  assert.doesNotMatch(markup, /상태 미정/);
});

test('GameCard default badge shows 결과 확인 중 and hides outcomes for UNRESOLVED_MISSING gameStatus', () => {
  const markup = render(createGame({ gameStatus: 'UNRESOLVED_MISSING', homeScore: 5, awayScore: 2 }));
  assert.match(markup, /결과 확인 중/);
  assert.doesNotMatch(markup, /상태 미정/);
  assert.doesNotMatch(markup, /경기 종료/);
  assert.doesNotMatch(markup, />승</);
  assert.doesNotMatch(markup, />패</);
});

test('GameCard default badge shows 결과 확인 중 and hides outcomes for UNRESOLVED_MISSING gameStatusKr', () => {
  const markup = render(createGame({
    gameStatus: 'COMPLETED',
    gameStatusKr: 'UNRESOLVED_MISSING',
    homeScore: 5,
    awayScore: 2,
  }));
  assert.match(markup, /결과 확인 중/);
  assert.doesNotMatch(markup, /상태 미정/);
  assert.doesNotMatch(markup, /경기 종료/);
  assert.doesNotMatch(markup, />승</);
  assert.doesNotMatch(markup, />패</);
});

test('GameCard default badge shows 경기 취소 / 경기 연기 and hides outcomes', () => {
  const cases: Array<[string, RegExp]> = [
    ['CANCELLED', /경기 취소/],
    ['POSTPONED', /경기 연기/],
  ];
  for (const [status, label] of cases) {
    const markup = render(createGame({ gameStatus: status, homeScore: 4, awayScore: 1 }));
    assert.match(markup, label);
    assert.doesNotMatch(markup, /상태 미정/);
    assert.doesNotMatch(markup, />승</);
    assert.doesNotMatch(markup, />패</);
  }
});

test('GameCard home variant shows 경기 예정 for UPCOMING', () => {
  const markup = render(createGame({ gameStatus: 'UPCOMING' }), 'home');
  assert.match(markup, /경기 예정/);
  assert.doesNotMatch(markup, /상태 미정/);
});
