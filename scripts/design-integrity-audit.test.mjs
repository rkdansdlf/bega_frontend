import assert from 'node:assert/strict';
import test from 'node:test';

import { compareWithContract, loadContract, matchException } from './design-integrity-audit.mjs';
import { DESIGN_INTEGRITY_RULES, evaluateOverlayLeak } from './lib/design-integrity-probe.mjs';
import { BENIGN, MUTATIONS } from './design-integrity-mutation.integration.mjs';

const finding = (overrides = {}) => ({
  rule: 'brand-palette', route: '/login', width: 390, theme: 'light',
  target: 'button "네이버 로그인" in [data-testid=login-social-naver]',
  detail: 'background rgb(3, 201, 86) is not a brand token colour',
  ...overrides,
});

test('a reviewed exception covers only the rule, target and detail it names', () => {
  const contract = { exceptions: [{ rule: 'brand-palette', target: '[data-testid=login-social-naver]', detail: 'rgb(3, 201, 86)' }] };
  assert.ok(matchException(finding(), contract.exceptions));
  assert.equal(matchException(finding({ rule: 'label-centering' }), contract.exceptions), undefined);
  assert.equal(matchException(finding({ detail: 'background rgb(5, 150, 105) is not a brand token colour' }), contract.exceptions), undefined);
  assert.equal(matchException(finding({ target: 'button "홈으로 이동" in [data-testid=not-found-home]' }), contract.exceptions), undefined);
});

test('new findings fail and unused exceptions are reported stale', () => {
  const used = { rule: 'brand-palette', target: '[data-testid=login-social-naver]' };
  const unused = { rule: 'label-centering', target: '[data-testid=navbar-capsule]' };
  const { unexpected, stale, excepted } = compareWithContract(
    [finding(), finding({ rule: 'document-overflow', target: 'document', detail: 'document scrolls 16px horizontally' })],
    { exceptions: [used, unused] },
  );
  assert.equal(excepted, 1);
  assert.deepEqual(unexpected.map((f) => f.rule), ['document-overflow']);
  assert.deepEqual(stale, [unused]);
});

test('every checked-in exception carries a reason and an owner', () => {
  const { exceptions } = loadContract();
  for (const entry of exceptions) {
    assert.ok(DESIGN_INTEGRITY_RULES.includes(entry.rule), `unknown rule ${entry.rule}`);
    assert.ok(entry.target && entry.reason && entry.owner, `incomplete exception ${JSON.stringify(entry)}`);
    if ('allowUnobserved' in entry) assert.ok(typeof entry.allowUnobserved === 'string' && entry.allowUnobserved.length > 20, 'allowUnobserved must explain why the finding is intermittent');
  }
});

test('overlay leak compares scroll lock and full-screen layers before/after', () => {
  const before = { htmlOverflow: 'visible', bodyOverflow: 'visible', bodyPosition: 'static', blockers: 0 };
  assert.deepEqual(evaluateOverlayLeak(before, { ...before }), []);
  assert.equal(evaluateOverlayLeak(before, { ...before, bodyOverflow: 'hidden' }).length, 1);
  assert.equal(evaluateOverlayLeak(before, { ...before, blockers: 1 }).length, 1);
});

test('the mutation suite exercises every rule and keeps benign controls', () => {
  const covered = new Set(MUTATIONS.map((m) => m.rule));
  for (const rule of DESIGN_INTEGRITY_RULES) assert.ok(covered.has(rule), `no mutation for ${rule}`);
  assert.ok(MUTATIONS.length >= 20);
  assert.ok(BENIGN.length >= 5);
});
