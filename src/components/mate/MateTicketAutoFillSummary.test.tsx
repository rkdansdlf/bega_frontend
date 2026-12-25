import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MateTicketAutoFillSummary from './MateTicketAutoFillSummary';

describe('MateTicketAutoFillSummary', () => {
  it('renders filled badges, match badge, and confidence percentage', () => {
    const html = renderToStaticMarkup(
      createElement(MateTicketAutoFillSummary, {
        summary: {
          filledFields: ['gameDate', 'stadium', 'ticketPrice'],
          filledLabels: ['경기일', '구장', '티켓 가격'],
          missingFields: [],
          missingLabels: [],
          confidence: 0.93,
          gameMatched: true,
        },
      }),
    );

    assert.ok(html.includes('티켓 OCR 자동 입력 완료'));
    assert.ok(html.includes('KBO 일정 자동 매칭'));
    assert.ok(html.includes('인식률 93%'));
    assert.ok(html.includes('경기일'));
    assert.ok(html.includes('티켓 가격'));
    assert.doesNotMatch(html, /직접 확인·입력이 필요한 항목/);
  });

  it('renders amber callout when required fields are missing', () => {
    const html = renderToStaticMarkup(
      createElement(MateTicketAutoFillSummary, {
        summary: {
          filledFields: ['gameDate'],
          filledLabels: ['경기일'],
          missingFields: ['cheeringSide', 'ticketPrice'],
          missingLabels: ['응원 방향', '티켓 가격'],
          confidence: null,
          gameMatched: false,
        },
      }),
    );

    assert.ok(html.includes('직접 확인·입력이 필요한 항목: 응원 방향, 티켓 가격'));
  });
});
