import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PredictionDeadlineLiveBanner from './PredictionDeadlineLiveBanner';

describe('PredictionDeadlineLiveBanner', () => {
  it('renders countdown banner when closing soon', () => {
    const html = renderToStaticMarkup(
      createElement(PredictionDeadlineLiveBanner, {
        banner: {
          mode: 'closing-soon',
          minutesUntilStart: 20,
          headline: '승부예측 마감까지 20분',
          description: '아직 투표 전입니다. 경기 시작 전 승리 팀을 선택해보세요.',
        },
      }),
    );

    assert.ok(html.includes('prediction-deadline-countdown-banner'));
    assert.ok(html.includes('승부예측 마감까지 20분'));
    assert.ok(html.includes('마감 임박'));
  });

  it('renders live relay quick-link and refresh controls when game is LIVE', () => {
    const html = renderToStaticMarkup(
      createElement(PredictionDeadlineLiveBanner, {
        banner: {
          mode: 'live-relay',
          minutesUntilStart: 0,
          headline: '실시간 경기 중계 진행 중',
          description: '문자중계와 이닝 스코어를 바로 확인하고 최신 상황으로 새로고침할 수 있습니다.',
        },
        onRefreshLive: () => {},
      }),
    );

    assert.ok(html.includes('prediction-live-relay-banner'));
    assert.ok(html.includes('문자중계 바로가기'));
    assert.ok(html.includes('중계 새로고침'));
  });
});
