import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AdminReportAiTriageCard from './AdminReportAiTriageCard';

describe('AdminReportAiTriageCard', () => {
  it('renders on-demand analyze trigger when no result is loaded yet', () => {
    const html = renderToStaticMarkup(
      createElement(AdminReportAiTriageCard, {
        reportId: 42,
        postPreview: '신고된 게시물 내용입니다.',
        reportReason: '욕설',
      }),
    );

    assert.ok(html.includes('data-testid="admin-report-ai-triage-card"'));
    assert.ok(html.includes('AI 위험도 분석'));
  });

  it('renders AI risk level, recommended action, and memo apply button', () => {
    const html = renderToStaticMarkup(
      createElement(AdminReportAiTriageCard, {
        reportId: 42,
        postPreview: '신고된 게시물 내용입니다.',
        reportReason: '욕설',
        onApplyMemo: () => {},
        initialResult: {
          category: 'INAPPROPRIATE',
          reason: '모욕적 표현이 포함되어 있습니다.',
          action: 'BLOCK',
          decisionSource: 'MODEL',
          riskLevel: 'HIGH',
        },
      }),
    );

    assert.ok(html.includes('data-testid="admin-report-ai-triage-result"'));
    assert.ok(html.includes('게시물 비공개 권장'));
    assert.ok(html.includes('권장 근거 메모 반영'));
  });
});
