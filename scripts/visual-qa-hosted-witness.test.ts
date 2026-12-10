import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import {
  HOSTED_OBLIGATIONS,
  hostedWitnessesForParent,
  indexHostedWitnesses,
  observeHostedWitnesses,
} from './visual-qa-hosted-witness';

const componentId = 'src/components/MateApplyPage.tsx#MateApplyFallback';
const parentScenarioId = 'state:src/components/MateApplyPage.tsx#MateApplyPage:data=single|variant.phase=fallback|variant.theme=dark';
const childObligationId = `hosted:${componentId}:data=single|variant.theme=dark`;
const selector = 'html.dark [data-testid="mate-apply-page-fallback"][role="status"]';

test('every hosted symbol produces canonical state or mount obligations', () => {
  assert.equal(new Set(HOSTED_OBLIGATIONS.map(({ componentId }) => componentId)).size, 500);
  assert.equal(HOSTED_OBLIGATIONS.filter(({ mountOnly }) => mountOnly).length, 363);
  assert.equal(HOSTED_OBLIGATIONS.filter(({ mountOnly }) => !mountOnly).length, 1105);
  assert.equal(new Set(HOSTED_OBLIGATIONS.map(({ id }) => id)).size, HOSTED_OBLIGATIONS.length);
  assert.deepEqual(hostedWitnessesForParent(parentScenarioId).find(({ obligationId }) => obligationId === childObligationId), {
    obligationId: childObligationId,
    componentId,
    parentScenarioId,
    selectors: [selector],
  });
  assert.deepEqual(hostedWitnessesForParent('unknown'), []);
});

test('registry rejects unknown child or parent identity, duplicate witnesses and empty selectors', () => {
  const witness = { obligationId: childObligationId, parentScenarioId, selectors: [selector] };
  assert.throws(() => indexHostedWitnesses([{ ...witness, obligationId: 'unknown' }]), /Unknown hosted obligation/);
  assert.throws(() => indexHostedWitnesses([{ ...witness, parentScenarioId: 'unknown' }]), /undeclared host scenario/);
  assert.throws(() => indexHostedWitnesses([witness, witness]), /Duplicate hosted witness/);
  assert.throws(() => indexHostedWitnesses([{ ...witness, selectors: [] }]), /child selectors/);
  assert.throws(() => indexHostedWitnesses([{ ...witness, selectors: ['[data-vqa-harness-surface]'] }]), /child selectors/);
});

const mockDocument = ({
  mounted = true,
  visible = true,
  parent = parentScenarioId,
  inside = true,
  count = 1,
}: { mounted?: boolean; visible?: boolean; parent?: string; inside?: boolean; count?: number } = {}) => {
  const surface = {
    getAttribute: () => parent,
    contains: () => inside,
    parentElement: null,
  };
  const child = {
    getBoundingClientRect: () => ({ width: 20, height: 20 }),
    parentElement: surface,
  };
  return {
    querySelectorAll: (query: string) => {
      if (query === '[data-vqa-harness-surface]') return [surface];
      if (query === selector && mounted) return Array.from({ length: count }, () => child);
      return [];
    },
    defaultView: {
      getComputedStyle: () => ({
        display: 'block',
        visibility: visible ? 'visible' : 'hidden',
        opacity: '1',
      }),
    },
  } as unknown as Document;
};

test('only a uniquely visible child inside the expected rendered parent passes', () => {
  const payload = { parentScenarioId, witnesses: hostedWitnessesForParent(parentScenarioId) };
  const [observed] = observeHostedWitnesses(payload, mockDocument());
  assert.equal(observed.status, 'pass');
  assert.deepEqual(observed.checks, [{ selector, matchedCount: 1, visibleCount: 1, status: 'pass' }]);

  for (const options of [
    { mounted: false },
    { visible: false },
    { parent: 'different-scenario' },
    { inside: false },
    { count: 2 },
  ]) {
    assert.equal(observeHostedWitnesses(payload, mockDocument(options))[0].status, 'fail');
  }
});

test('Playwright can serialize the browser observer without module bindings', () => {
  const observe = runInNewContext(`(${String(observeHostedWitnesses)})`, {
    document: mockDocument(),
  }) as typeof observeHostedWitnesses;
  const [observation] = observe({
    parentScenarioId,
    witnesses: hostedWitnessesForParent(parentScenarioId),
  });
  assert.equal(observation.status, 'pass');
});
