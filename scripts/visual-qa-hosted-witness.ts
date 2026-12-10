import coverageContract from '../contracts/visual-qa-coverage-v1.json';
import stateManifest from '../contracts/visual-qa-component-states-v1.json';
import witnessRegistry from '../contracts/visual-qa-hosted-witnesses-v1.json';
import { expandComponentStateCombinations } from './visual-qa-component-states.mjs';

type HostedObligation = {
  id: string;
  componentId: string;
  stateCombinationId: string;
  mountOnly: boolean;
  hostScenarioIds: string[];
};

type WitnessDefinition = {
  obligationId: string;
  parentScenarioId: string;
  selectors: string[];
};

type HostedWitness = WitnessDefinition & { componentId: string };

type WitnessCheck = {
  selector: string;
  matchedCount: number;
  visibleCount: number;
  status: 'pass' | 'fail';
};

export type HostedObservation = {
  obligationId: string;
  componentId: string;
  parentScenarioId: string;
  status: 'pass' | 'fail';
  checks: WitnessCheck[];
};

export const HOSTED_OBLIGATIONS: HostedObligation[] = stateManifest.components.flatMap((entry) => {
  if (entry.status !== 'registered' || entry.renderAccess !== 'hosted') return [];
  const axes = entry.axes as Record<string, { notApplicable?: object }>;
  const mountOnly = Object.keys(coverageContract.stateCatalog)
    .every((axis) => axes[axis]?.notApplicable != null) && entry.variants.notApplicable != null;
  const combinations: Array<{ id: string }> = mountOnly
    ? [{ id: 'default' }]
    : expandComponentStateCombinations(entry, coverageContract);
  return combinations.map(({ id }) => ({
    id: `hosted:${entry.id}:${id}`,
    componentId: entry.id,
    stateCombinationId: id,
    mountOnly,
    hostScenarioIds: entry.render.hostScenarioIds ?? [],
  }));
});

const childSelector = /^(?:html\.(?:light|dark) )?\[data-testid="[a-z0-9-]+"\](?:\[(?:role|aria-[a-z-]+)="[^"]+"\])*$/;

export const indexHostedWitnesses = (definitions: readonly WitnessDefinition[]) => {
  const obligationsById = new Map(HOSTED_OBLIGATIONS.map((obligation) => [obligation.id, obligation]));
  const witnessesByParent = new Map<string, HostedWitness[]>();
  const seenObligations = new Set<string>();
  for (const definition of definitions) {
    const { obligationId, parentScenarioId, selectors } = definition;
    const obligation = obligationsById.get(obligationId);
    if (!obligation) throw new Error(`Unknown hosted obligation: ${obligationId}`);
    if (seenObligations.has(obligationId)) throw new Error(`Duplicate hosted witness: ${obligationId}`);
    if (!obligation.hostScenarioIds.includes(parentScenarioId)) {
      throw new Error(`Hosted witness refers to an undeclared host scenario: ${parentScenarioId}`);
    }
    if (!Array.isArray(selectors) || selectors.length === 0
      || new Set(selectors).size !== selectors.length
      || selectors.some((selector) => typeof selector !== 'string' || !childSelector.test(selector))) {
      throw new Error(`Hosted witness requires distinct child selectors: ${obligationId}`);
    }
    const siblings = witnessesByParent.get(parentScenarioId) ?? [];
    siblings.push({ obligationId, parentScenarioId, selectors, componentId: obligation.componentId });
    witnessesByParent.set(parentScenarioId, siblings);
    seenObligations.add(obligationId);
  }
  return witnessesByParent;
};

if (witnessRegistry.schemaVersion !== 1) throw new Error('Unrecognized hosted witness registry version.');
const witnessesByParent = indexHostedWitnesses(witnessRegistry.witnesses);

export const hostedWitnessesForParent = (parentScenarioId: string): readonly HostedWitness[] =>
  witnessesByParent.get(parentScenarioId) ?? [];

// Keep this function self-contained so Playwright can evaluate it in the rendered page.
export const observeHostedWitnesses = (
  { parentScenarioId, witnesses }: { parentScenarioId: string; witnesses: readonly HostedWitness[] },
  pageDocument: Document = document,
): HostedObservation[] => {
  const surfaces = pageDocument.querySelectorAll('[data-vqa-harness-surface]');
  const surface = surfaces.length === 1 ? surfaces[0] : null;
  const correctParent = surface?.getAttribute('data-vqa-rendered-scenario-id') === parentScenarioId;

  return witnesses.map(({ obligationId, componentId, parentScenarioId: expectedParent, selectors }) => {
    const checks: WitnessCheck[] = selectors.map((selector) => {
      const matches = [...pageDocument.querySelectorAll(selector)];
      const visibleCount = matches.filter((element) => {
        if (element === surface || !surface?.contains(element)) return false;
        const rect = element.getBoundingClientRect();
        const view = pageDocument.defaultView;
        if (!view || rect.width <= 0 || rect.height <= 0) return false;
        for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
          const style = view.getComputedStyle(ancestor);
          if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0) {
            return false;
          }
        }
        return true;
      }).length;
      return {
        selector,
        matchedCount: matches.length,
        visibleCount,
        status: matches.length === 1 && visibleCount === 1 ? 'pass' : 'fail',
      };
    });
    return {
      obligationId,
      componentId,
      parentScenarioId,
      status: correctParent && expectedParent === parentScenarioId
        && checks.length > 0 && checks.every(({ status }) => status === 'pass') ? 'pass' : 'fail',
      checks,
    };
  });
};
