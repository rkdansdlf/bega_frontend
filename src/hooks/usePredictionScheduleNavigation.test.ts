import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPredictionDeepLinkSignature,
  resolvePredictionDeepLinkInputs,
  resolvePredictionLoadErrorDirection,
} from './usePredictionScheduleNavigation';

test('resolvePredictionDeepLinkInputs 는 쿼리 값을 location state 보다 우선한다', () => {
  const inputs = resolvePredictionDeepLinkInputs(
    new URLSearchParams('date=2099-05-02'),
    { date: '2099-05-09' },
  );

  assert.equal(inputs.rawDeepLinkDate, '2099-05-02');
  assert.equal(inputs.deepLinkDate, '2099-05-02');
  assert.equal(inputs.deepLinkGameId, '');
});

test('resolvePredictionDeepLinkInputs 는 잘못된 날짜를 원문만 남기고 버린다', () => {
  const inputs = resolvePredictionDeepLinkInputs(new URLSearchParams('date=not-a-date'), null);

  assert.equal(inputs.rawDeepLinkDate, 'not-a-date');
  assert.equal(inputs.deepLinkDate, '');
});

test('딥링크 시그니처와 날짜 조회 오류 방향을 판정한다', () => {
  assert.equal(buildPredictionDeepLinkSignature('G1', '2099-05-02'), 'G1|2099-05-02');
  assert.equal(resolvePredictionLoadErrorDirection('2099-05-03', '2099-05-02'), 'future');
  assert.equal(resolvePredictionLoadErrorDirection('2099-05-02', '2099-05-02'), 'future');
  assert.equal(resolvePredictionLoadErrorDirection('2099-05-01', '2099-05-02'), 'past');
  assert.equal(resolvePredictionLoadErrorDirection('2099-05-01', ''), 'future');
});
