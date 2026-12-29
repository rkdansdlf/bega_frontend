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

const { default: HomeGameCard } = await import('./HomeGameCard');

type HomeGameCardGame = Parameters<typeof HomeGameCard>[0]['game'];

const createGame = (overrides: Partial<HomeGameCardGame> = {}): HomeGameCardGame => ({
  homeTeam: 'LG',
  homeTeamFull: 'LG 트윈스',
  awayTeam: 'KT',
  awayTeamFull: 'KT 위즈',
  time: '18:30',
  stadium: '잠실',
  gameInfo: '',
  ...overrides,
});

// onSelectPrediction makes the card a button whose aria-label carries the announced result.
const render = (game: HomeGameCardGame) => renderToStaticMarkup(
  createElement(HomeGameCard, { game, onSelectPrediction: () => undefined }),
);

test('home team logo placeholders use the theme foreground for readable text', () => {
  const markup = renderToStaticMarkup(createElement(HomeGameCard, {
    game: createGame(),
    shouldMountTeamLogo: false,
  }));
  const placeholders = [...markup.matchAll(/<div class="([^"]*)" aria-label="[^"]* 로고"/g)];

  assert.ok(placeholders.length >= 2);
  for (const [, classes] of placeholders) {
    assert.match(classes, /(?:^|\s)text-foreground(?:\s|$)/);
    assert.doesNotMatch(classes, /(?:^|\s)text-primary(?:\s|$)/);
  }
});

const ariaLabelOf = (markup: string) => markup.match(/aria-label="([^"]*)"/)?.[1] ?? '';
const WINNER_PATTERN = / (승|패|무)(,|$| ·)/;

// Backend GameStatusResolver passes SUSPENDED and DELAYED through; HomePageGameService on main labels
// them 경기 중단 / 경기 지연. A partial score on such a game is not a final result.
for (const [status, label] of [['SUSPENDED', '경기 중단'], ['DELAYED', '경기 지연']] as const) {
  test(`HomeGameCard does not declare a winner for ${status} games with a partial score`, () => {
    const markup = render(createGame({ gameStatus: status, gameStatusKr: label, homeScore: 3, awayScore: 1 }));

    assert.doesNotMatch(ariaLabelOf(markup), WINNER_PATTERN);
    assert.doesNotMatch(markup, />종료</);
    assert.doesNotMatch(markup, /결과 보기/);
    assert.doesNotMatch(markup, /상태 미정/);
    assert.match(markup, new RegExp(label));
  });

  test(`HomeGameCard labels ${status} games without relying on gameStatusKr`, () => {
    const markup = render(createGame({ gameStatus: status, homeScore: 0, awayScore: 0 }));

    assert.match(markup, new RegExp(label));
    assert.doesNotMatch(markup, /상태 미정/);
    assert.doesNotMatch(markup, />무승부</);
    assert.doesNotMatch(ariaLabelOf(markup), WINNER_PATTERN);
  });
}

test('HomeGameCard never shows an outcome for an unrecognised status even when scores exist', () => {
  const markup = render(createGame({ gameStatus: 'SOMETHING_NEW', homeScore: 5, awayScore: 2 }));

  assert.doesNotMatch(ariaLabelOf(markup), WINNER_PATTERN);
  assert.doesNotMatch(markup, />종료</);
  assert.doesNotMatch(markup, /결과 보기/);
});

test('HomeGameCard still shows final outcome labels for completed games', () => {
  const markup = render(createGame({ gameStatus: 'COMPLETED', homeScore: 5, awayScore: 2 }));

  assert.match(ariaLabelOf(markup), /KT 위즈 2 패, LG 트윈스 5 승/);
  assert.match(markup, />경기 종료</);
});

for (const [awayScore, homeScore, winnerScore] of [[3, 10, 10], [10, 3, 10]]) {
  test(`HomeGameCard displays a single two-row result with one visible winner for ${awayScore}–${homeScore}`, () => {
    const markup = render(createGame({ gameStatus: 'COMPLETED', awayScore, homeScore }));

    const labels = [...markup.matchAll(/aria-label="(\d+점[^"]*)"/g)].map((match) => match[1]);
    assert.deepEqual(labels, [`${awayScore}점, ${awayScore > homeScore ? '승' : '패'}`, `${homeScore}점, ${homeScore > awayScore ? '승' : '패'}`]);
    assert.equal([...markup.matchAll(/>승리</g)].length, 1);
    const rows = markup.split('data-testid="home-final-score-row"').slice(1);
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal(row.includes('>승리<'), row.includes(`aria-label="${winnerScore}점, 승"`));
    }
  });
}

test('HomeGameCard does not display a winner for a draw or a pending result', () => {
  const draw = render(createGame({ gameStatus: 'DRAW', homeScore: 3, awayScore: 3 }));
  const pending = render(createGame({ gameStatus: 'UNRESOLVED_MISSING', homeScore: 5, awayScore: 2 }));
  assert.match(draw, />무승부</);
  assert.match(pending, />결과 확인 중</);
  assert.doesNotMatch(draw, />승리</);
  assert.doesNotMatch(pending, />승리</);
});

test('HomeGameCard score badges carry no win/loss for live games', () => {
  const markup = render(createGame({ gameStatus: 'LIVE', homeScore: 2, awayScore: 1 }));
  const badgeLabels = [...markup.matchAll(/aria-label="(\d+점[^"]*)"/g)].map((match) => match[1]);

  assert.ok(badgeLabels.length >= 2, `expected score badges, got ${JSON.stringify(badgeLabels)}`);
  for (const label of badgeLabels) assert.match(label, /^\d+점$/);
  assert.doesNotMatch(markup, />승리</);
});

test('HomeGameCard score badges keep win/loss for completed games', () => {
  const markup = render(createGame({ gameStatus: 'COMPLETED', homeScore: 5, awayScore: 2 }));
  const badgeLabels = [...markup.matchAll(/aria-label="(\d+점[^"]*)"/g)].map((match) => match[1]);

  assert.ok(badgeLabels.includes('2점, 패'), JSON.stringify(badgeLabels));
  assert.ok(badgeLabels.includes('5점, 승'), JSON.stringify(badgeLabels));
});

test('HomeGameCard shows live scores without outcome labels', () => {
  const markup = render(createGame({ gameStatus: 'LIVE', homeScore: 2, awayScore: 1 }));

  assert.match(markup, /LIVE/);
  assert.doesNotMatch(markup, />종료</);
  assert.match(ariaLabelOf(markup), /KT 위즈 1, LG 트윈스 2/);
  assert.doesNotMatch(ariaLabelOf(markup), WINNER_PATTERN);
});

test('HomeGameCard never shows a raw status code as the badge label', () => {
  const markup = render(createGame({ gameStatus: 'SUSPENDED', gameStatusKr: 'SUSPENDED', homeScore: 3, awayScore: 1 }));

  assert.match(markup, /경기 중단/);
  assert.doesNotMatch(markup, />SUSPENDED</);
  assert.doesNotMatch(ariaLabelOf(markup), /SUSPENDED/);
});
