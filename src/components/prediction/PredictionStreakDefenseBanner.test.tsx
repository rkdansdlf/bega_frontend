import assert from 'node:assert/strict';
import test from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { StreakDefenseSummary } from '../../api/streakDefense';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import { getViewerQueryScope } from '../../utils/viewerQueryScope';
import PredictionStreakDefenseBanner from './PredictionStreakDefenseBanner';

const GAME_ID = '20260711LGO0';

const atRiskSummary: StreakDefenseSummary = {
  currentStreak: 4,
  maxStreak: 6,
  nextStreakMilestone: 5,
  winsToNextMilestone: 1,
  atRisk: true,
  goldenGloveCount: 2,
  magicBatCount: 1,
  scouterCount: 0,
  goldenGloveActiveForGame: false,
  magicBatActiveForGame: false,
  recommendedPowerup: 'GOLDEN_GLOVE',
  recommendationReason: '현재 4연승 중입니다.',
};

const render = (summary?: StreakDefenseSummary, activePowerups: string[] = []) => {
  const queryClient = new QueryClient();
  if (summary) {
    queryClient.setQueryData(
      PRIVATE_QUERY_KEYS.streakDefense(GAME_ID, getViewerQueryScope()),
      summary,
    );
  }

  return renderToStaticMarkup(createElement(
    QueryClientProvider,
    { client: queryClient },
    createElement(PredictionStreakDefenseBanner, {
      gameId: GAME_ID,
      activePowerups,
      onQuickUsePowerup: async () => {},
    }),
  ));
};

test('shows the streak warning and the quick-apply button', () => {
  const html = render(atRiskSummary);

  assert.match(html, /연승 방어 필요/);
  assert.match(html, /골든 글러브 바로 적용/);
});

test('hides quick-apply once the recommended powerup is active for the game', () => {
  const html = render(atRiskSummary, ['GOLDEN_GLOVE']);

  assert.doesNotMatch(html, /prediction-streak-quick-apply/);
});

test('shows the protected badge when the golden glove is applied', () => {
  const html = render({
    ...atRiskSummary,
    atRisk: false,
    goldenGloveActiveForGame: true,
    recommendedPowerup: null,
  });

  assert.match(html, /연승 보호 적용됨/);
  assert.doesNotMatch(html, /prediction-streak-quick-apply/);
});

test('renders nothing before the summary is available', () => {
  assert.equal(render(), '');
});
