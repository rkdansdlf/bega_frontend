import assert from 'node:assert/strict';
import test from 'node:test';

import {
    deriveMetricCategory,
    extractMetricNumbers,
    getCoachDataQualityLabel,
    normalizeMetricRisk,
    normalizeMetricTrend,
    normalizeRiskItems,
    normalizeSentiment,
    parseStructuredCoachPayload,
} from './coachAnalysisResultParser';

test('getCoachDataQualityLabel은 데이터 품질 등급을 한글 라벨로 변환한다', () => {
    assert.equal(getCoachDataQualityLabel('grounded'), '경기 데이터 반영');
    assert.equal(getCoachDataQualityLabel('partial'), '');
    assert.equal(getCoachDataQualityLabel('insufficient'), '데이터 확인 필요');
    assert.equal(getCoachDataQualityLabel(undefined), '근거 확인 중');
});

test('deriveMetricCategory와 extractMetricNumbers는 지표 메타를 분류·추출한다', () => {
    assert.equal(deriveMetricCategory('불펜 ERA'), '불펜');
    assert.equal(deriveMetricCategory('팀 OPS'), '타격');
    assert.equal(deriveMetricCategory('득점권 타율'), '핵심지표');
    assert.deepEqual(extractMetricNumbers('ERA 3.45 / WHIP 1.18'), [3.45, 1.18]);
});

test('normalizeMetricRisk·normalizeMetricTrend·normalizeSentiment는 경계값을 안전하게 정규화한다', () => {
    assert.equal(normalizeMetricRisk(0), 0);
    assert.equal(normalizeMetricRisk(2), 2);
    assert.equal(normalizeMetricRisk(99), 2);
    assert.equal(normalizeMetricTrend('up'), 'up');
    assert.equal(normalizeMetricTrend('down'), 'down');
    assert.equal(normalizeMetricTrend('flat'), 'neutral');
    assert.equal(normalizeSentiment('positive'), 'positive');
    assert.equal(normalizeSentiment('negative'), 'negative');
    assert.equal(normalizeSentiment('unknown'), 'neutral');
});

test('normalizeRiskItems는 객체가 아닌 항목은 버리고 빠진 level은 1로 채운다', () => {
    const items = normalizeRiskItems([
        '선발 투구 수 증가로 불펜 가동이 빨라질 수 있습니다.',
        { area: '불펜', level: 2, description: '필승조 연투 부담이 큽니다.' },
        { area: '선발', description: '투구 수 관리가 필요합니다.' },
        null,
    ]);

    assert.equal(items.length, 2);
    assert.equal(items[0].area, '불펜');
    assert.equal(items[0].level, 2);
    assert.equal(items[1].area, '선발');
    assert.equal(items[1].level, 1);
});

test('parseStructuredCoachPayload는 JSON 문자열과 코드펜스 JSON을 파싱한다', () => {
    const parsed = parseStructuredCoachPayload(
        '```json\n{"headline":"잠실 맞대결 요약","sentiment":"positive"}\n```',
    );
    assert.equal(parsed?.headline, '잠실 맞대결 요약');
    assert.equal(parsed?.sentiment, 'positive');
    assert.equal(parseStructuredCoachPayload('not-json'), null);
});
