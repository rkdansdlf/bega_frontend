import assert from 'node:assert/strict';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { PredictionDeadlineBannerState } from '../../utils/predictionDeadline';
import PredictionDeadlineLiveBanner from './PredictionDeadlineLiveBanner';

const render = (state: PredictionDeadlineBannerState, hasVoted: boolean | null = null) =>
  renderToStaticMarkup(createElement(PredictionDeadlineLiveBanner, {
    state,
    hasVoted,
    onReloadRelay: () => {},
  }));

test('PredictionDeadlineLiveBanner: 마감 임박 시 남은 시간과 투표 여부를 안내한다', () => {
  const closingSoon = { kind: 'closing-soon', minutesLeft: 12 } as const;

  assert.match(render(closingSoon, false), /약 12분.*아직 투표하지 않았어요/);
  assert.match(render(closingSoon, true), /투표를 완료했어요/);
  assert.doesNotMatch(render(closingSoon), /투표하지 않았어요|완료했어요/);
});

test('PredictionDeadlineLiveBanner: 진행 중에는 중계 버튼을 보이고 none이면 렌더하지 않는다', () => {
  const live = render({ kind: 'live-relay' });

  assert.match(live, /문자중계 바로가기/);
  assert.match(live, /중계 새로고침/);
  assert.equal(render({ kind: 'none' }), '');
});
