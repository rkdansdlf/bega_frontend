import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CheerSafetyCheckBanner from './CheerSafetyCheckBanner';

describe('CheerSafetyCheckBanner', () => {
  it('renders safety check trigger button when idle', () => {
    const html = renderToStaticMarkup(
      createElement(CheerSafetyCheckBanner, {
        content: '오늘 경기 화이팅!',
      }),
    );

    assert.ok(html.includes('data-testid="cheer-safety-check-btn"'));
    assert.ok(html.includes('AI 안전 점검'));
  });

  it('renders high-risk warning banner and guidance when blocked', () => {
    const html = renderToStaticMarkup(
      createElement(CheerSafetyCheckBanner, {
        content: '부적절 표현 테스트',
        initialResult: {
          category: 'INAPPROPRIATE',
          reason: '공격적인 표현이 감지되었습니다.',
          action: 'BLOCK',
          decisionSource: 'MODEL',
          riskLevel: 'HIGH',
        },
      }),
    );

    assert.ok(html.includes('data-testid="cheer-safety-check-result"'));
    assert.ok(html.includes('고위험 · 게시 제한 권장'));
    assert.ok(html.includes('부적절 표현'));
    assert.ok(html.includes('공격적인 표현이 감지되었습니다.'));
  });
});
