import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ADMIN_MEMO_MAX_LENGTH,
  appendAdminMemoLine,
  buildAdminTriageInput,
  formatAdminTriageMemoLine,
  resolveModerationGuidance,
} from './aiModerationGuidance';

describe('aiModerationGuidance', () => {
  it('maps HIGH/BLOCK results to danger tone and TAKE_DOWN recommendation', () => {
    const meta = resolveModerationGuidance({
      category: 'INAPPROPRIATE',
      reason: '심한 비속어가 포함되어 있습니다.',
      action: 'BLOCK',
      decisionSource: 'MODEL',
      riskLevel: 'HIGH',
    });

    assert.equal(meta.tone, 'danger');
    assert.equal(meta.categoryLabel, '부적절 표현');
    assert.equal(meta.recommendedAction, 'TAKE_DOWN');
  });

  it('maps MEDIUM SPOILER results to REQUIRE_MODIFICATION recommendation', () => {
    const meta = resolveModerationGuidance({
      category: 'SPOILER',
      reason: '경기 결과 스포일러 표현이 감지되었습니다.',
      action: 'ALLOW',
      decisionSource: 'RULE',
      riskLevel: 'MEDIUM',
    });

    assert.equal(meta.tone, 'warning');
    assert.equal(meta.recommendedAction, 'REQUIRE_MODIFICATION');
  });

  it('builds combined admin triage text and memo summary cleanly', () => {
    const input = buildAdminTriageInput('문제 게시물 원문', '욕설 및 비방');
    assert.ok(input.includes('[신고 사유] 욕설 및 비방'));
    assert.ok(input.includes('[게시물 내용] 문제 게시물 원문'));

    const memo = formatAdminTriageMemoLine({
      category: 'SAFE',
      reason: '정상 응원글입니다.',
      action: 'ALLOW',
      decisionSource: 'FALLBACK',
      riskLevel: 'LOW',
    });
    assert.ok(memo.includes('[AI 트리아지]'));
    assert.ok(memo.includes('위험도=LOW(안전)'));
  });

  it('appends memo lines without exceeding the backend admin memo limit', () => {
    assert.equal(appendAdminMemoLine('  ', '근거'), '근거');
    assert.equal(appendAdminMemoLine('기존 메모 ', '근거'), '기존 메모\n근거');

    const clamped = appendAdminMemoLine('기존 메모', '가'.repeat(ADMIN_MEMO_MAX_LENGTH));
    assert.equal(clamped.length, ADMIN_MEMO_MAX_LENGTH);
    assert.equal(clamped.startsWith('기존 메모\n'), true);
  });

  it('keeps the whole post in the triage input without splitting emoji', () => {
    const longest = `${'가'.repeat(4998)}🔥끝`;
    assert.ok(buildAdminTriageInput(longest, 'SPAM').endsWith('🔥끝'));

    const overflow = buildAdminTriageInput('🔥'.repeat(6000), null);
    assert.equal(Array.from(overflow).length, 5100);
    assert.ok(overflow.endsWith('🔥'));
  });
});
