import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { AdminAiFeedbackQualityView } from './AdminAiFeedbackQualityPanel';
import type { AdminAiFeedbackSummary } from '../../api/adminAiFeedback';

const summary: AdminAiFeedbackSummary = {
  window_days: 7,
  total_count: 4,
  up_count: 3,
  down_count: 1,
  satisfaction_rate: 75,
  top_negative_questions: [{ question: '오늘 선발 누구야?', down_count: 1, latest_reason: '틀린 정보' }],
  recent_negative_items: [{
    feedback_id: 1,
    question: '오늘 선발 누구야?',
    rating: 'DOWN',
    reason: null,
    corrected_fact: '선발이 바뀌었습니다',
    source: null,
    created_at: '2026-12-29T00:00:00+00:00',
  }],
};

const render = (props: { summary: AdminAiFeedbackSummary | null; loading: boolean; error: boolean }) =>
  renderToStaticMarkup(createElement(AdminAiFeedbackQualityView, {
    ...props,
    days: 7,
    onDaysChange: () => undefined,
    onRefresh: () => undefined,
  }));

test('집계 결과는 지표와 싫어요 질문, 사실 제보를 보여준다', () => {
  const html = render({ summary, loading: false, error: false });

  assert.match(html, /75%/);
  assert.match(html, /싫어요 1건 · 틀린 정보/);
  assert.match(html, /제보: 선발이 바뀌었습니다/);
});

test('평가가 없으면 만족도를 0%가 아닌 빈 값으로 보여준다', () => {
  const html = render({
    summary: { ...summary, total_count: 0, up_count: 0, down_count: 0, satisfaction_rate: 0, top_negative_questions: [], recent_negative_items: [] },
    loading: false,
    error: false,
  });

  assert.match(html, /만족도<\/dt><dd[^>]*>—/);
  assert.match(html, /싫어요 평가가 없습니다/);
});

test('조회 중과 실패 상태를 알린다', () => {
  assert.match(render({ summary: null, loading: true, error: false }), /role="status"/);
  assert.match(render({ summary: null, loading: false, error: true }), /role="alert"/);
});
