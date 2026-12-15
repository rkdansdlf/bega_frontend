/// <reference types="cypress" />

// Manual design-audit tool: captures artboards from the fused reference HTML that lives
// outside this repository (PREDICTION_COACH_REFERENCE_HTML, default ../output/reference/).
// It asserts nothing about the app, so it is not part of CI. The live captures and the
// 200% reflow assertions stay in prediction-coach-visual.cy.ts, whose report links these
// reference images when both specs run together.

import { captureElement, referenceArtboards } from '../support/predictionCoachVisualAudit';

const mountReferenceArtboardForCapture = (artboard: typeof referenceArtboards[number]) => {
  const slotSelector = `[data-dc-slot="${artboard.id}"]`;
  const captureSelector = `[data-testid="reference-artboard-${artboard.id}"]`;

  cy.get(slotSelector, { timeout: 120000 })
    .scrollIntoView({ duration: 0 })
    .find('.dc-card', { timeout: 120000 })
    .should('exist')
    .then(($source) => {
      const source = $source[0] as HTMLElement;
      expect(source.scrollWidth, `${artboard.id} source scrollWidth`).to.be.greaterThan(0);
      expect(source.scrollHeight, `${artboard.id} source scrollHeight`).to.be.greaterThan(0);

      cy.document().then((document) => {
        let host = document.getElementById('prediction-coach-reference-capture-host');
        if (!host) {
          host = document.createElement('div');
          host.id = 'prediction-coach-reference-capture-host';
          document.body.appendChild(host);
        }

        host.innerHTML = '';
        host.setAttribute('aria-hidden', 'true');
        host.setAttribute('style', [
          'position:fixed',
          'left:0',
          'top:0',
          'z-index:2147483647',
          'width:max-content',
          'height:max-content',
          'overflow:visible',
          'background:transparent',
          'padding:0',
          'margin:0',
        ].join(';'));

        const clone = source.cloneNode(true) as HTMLElement;
        clone.setAttribute('data-testid', `reference-artboard-${artboard.id}`);
        clone.setAttribute('style', [
          clone.getAttribute('style') || '',
          'position:relative!important',
          'left:0!important',
          'top:0!important',
          'transform:none!important',
          'visibility:visible!important',
          'opacity:1!important',
          'margin:0!important',
        ].filter(Boolean).join(';'));
        host.appendChild(clone);
      });
    });

  return captureSelector;
};

const loadReferenceCanvas = () => {
  const configuredEnv = ((Cypress.config() as unknown as { env?: Record<string, unknown> }).env) || {};
  cy.env<{ predictionCoachVisualAuditReferencePath?: string }>(['predictionCoachVisualAuditReferencePath'])
    .then((runtimeEnv) => {
      const referencePath = String(
        runtimeEnv?.predictionCoachVisualAuditReferencePath
        || configuredEnv.predictionCoachVisualAuditReferencePath
        || '',
      );
      expect(referencePath, 'reference html path').to.not.eq('');

      cy.task('predictionCoachVisualAudit:prepareReferenceHtml', { referencePath }).then((result) => {
        const preparedPath = String((result as { preparedPath?: string })?.preparedPath || '');
        expect(preparedPath, 'prepared reference html path').to.not.eq('');
        cy.readFile(preparedPath, 'utf8', { timeout: 10000 }).then((html) => {
          cy.visit('about:blank');
          cy.document().then((document) => {
            document.open();
            document.write(String(html));
            document.close();
          });
          cy.window().then((win) => {
            const errors = (win as unknown as { __REFERENCE_CANVAS_ERRORS?: string[] }).__REFERENCE_CANVAS_ERRORS || [];
            expect(errors, 'reference canvas boot errors').to.deep.eq([]);
          });
          cy.get('[data-dc-slot]', { timeout: 120000 }).should(($slots) => {
            expect($slots.length, 'reference artboard slots').to.be.greaterThan(0);
          });
        });
      });
    });
};

const captureReferenceArtboard = (artboard: typeof referenceArtboards[number]) => {
  cy.viewport(Math.max(artboard.width + 180, 1000), Math.max(artboard.height + 160, 700));
  const captureSelector = mountReferenceArtboardForCapture(artboard);
  captureElement(captureSelector, 'reference', artboard.id);
};

describe('Prediction coach visual reference capture', () => {
  it('captures reference artboards from the fused HTML', () => {
    loadReferenceCanvas();
    cy.get('[data-dc-slot="v5-default-light"] .dc-card', { timeout: 120000 }).should('exist');
    referenceArtboards.forEach(captureReferenceArtboard);
  });
});
