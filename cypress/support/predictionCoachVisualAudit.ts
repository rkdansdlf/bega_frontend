/// <reference types="cypress" />

// Shared by prediction-coach-visual.cy.ts (live capture + report) and
// prediction-coach-reference-capture.cy.ts (manual reference capture).

export const SCREENSHOT_PREFIX = 'prediction-coach-visual-audit';

export const referenceArtboards = [
  { id: 'v5-default-light', label: 'V5Card default light', width: 740, height: 620 },
  { id: 'v5-loading-light', label: 'V5Card loading light', width: 740, height: 520 },
  { id: 'v5-partial-light', label: 'V5Card partial light', width: 740, height: 660 },
  { id: 'v5-guest-light', label: 'V5Card guest light', width: 740, height: 500 },
  { id: 'v5-default-dark', label: 'V5Card default dark', width: 740, height: 620 },
  { id: 'v5-loading-dark', label: 'V5Card loading dark', width: 740, height: 520 },
  { id: 'v5-partial-dark', label: 'V5Card partial dark', width: 740, height: 660 },
  { id: 'v5-guest-dark', label: 'V5Card guest dark', width: 740, height: 500 },
  { id: 'final-c1-refined', label: 'C1Refined confirmed full layout', width: 1180, height: 1480 },
  { id: 'v-a', label: 'VerdictA memo', width: 820, height: 400 },
  { id: 'r-d', label: 'RiskD timeline', width: 820, height: 500 },
  { id: 'r-e', label: 'RiskE versus aware', width: 820, height: 520 },
  { id: 'm-full', label: 'Mobile full sheet', width: 520, height: 1620 },
  { id: 'm-pieces', label: 'Mobile memo and risk pieces', width: 1180, height: 620 },
];

export const screenshotName = (folder: 'reference' | 'live', id: string) => (
  `${SCREENSHOT_PREFIX}/${folder}/${id}`
);

export const captureElement = (selector: string, folder: 'reference' | 'live', id: string) => {
  cy.get(selector, { timeout: 60000 })
    .scrollIntoView({ duration: 0 })
    .should('be.visible')
    .then(($element) => {
      const rect = $element[0].getBoundingClientRect();
      expect(rect.width, `${id} width`).to.be.greaterThan(0);
      expect(rect.height, `${id} height`).to.be.greaterThan(0);
    });
  cy.get(selector).screenshot(screenshotName(folder, id), { overwrite: true });
};
