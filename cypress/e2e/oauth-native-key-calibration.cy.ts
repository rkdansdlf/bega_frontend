/// <reference types="cypress" />

// Inert DOM fixture: no application auth handlers or backend requests.
// Records which driver keys act like a real Enter. Without text ('press', 'debugger') the key arrives but the button is
// not clicked, so specs that need a native Enter have to send text as 'debugger-text' does.
describe('Native button key calibration', () => {
  for (const method of ['press', 'debugger', 'debugger-text', 'space', 'pointer'] as const) {
    it(`focuses a standalone button and activates it with ${method}`, () => {
      const origin = new URL(String(Cypress.config('baseUrl'))).origin;
      expect(new URL(origin).hostname).to.equal('127.0.0.1');
      const events: Array<{ kind: string; key?: string; trusted: boolean; defaultPrevented?: boolean }> = [];
      const unexpected: string[] = [];
      cy.intercept({ url: '**', middleware: true }, (req) => {
        const url = new URL(req.url);
        if (url.origin !== origin || url.pathname !== '/offline.html' || req.method !== 'GET') {
          unexpected.push(`${req.method} ${url.pathname}`); return req.reply({ statusCode: 503, body: {} });
        }
      });
      cy.visit('/offline.html');
      cy.document().then((doc) => {
        doc.body.replaceChildren();
        const button = doc.createElement('button'); button.textContent = 'Synthetic control'; button.id = 'synthetic-control';
        button.addEventListener('keydown', (event) => events.push({ kind: 'keydown', key: event.key, trusted: event.isTrusted }));
        button.addEventListener('keyup', (event) => events.push({ kind: 'keyup', key: event.key, trusted: event.isTrusted }));
        button.addEventListener('click', (event) => events.push({ kind: 'click', trusted: event.isTrusted }));
        doc.addEventListener('keydown', (event) => events.push({ kind: 'document-keydown', key: event.key, trusted: event.isTrusted, defaultPrevented: event.defaultPrevented }));
        doc.body.append(button);
      });
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should('have.id', 'synthetic-control');
      if (method === 'press') cy.press(Cypress.Keyboard.Keys.ENTER);
      else if (method === 'debugger' || method === 'debugger-text') cy.then(async () => {
        const text = method === 'debugger-text' ? { text: '\r', unmodifiedText: '\r' } : {};
        await Cypress.automation('remote:debugger:protocol', { command: 'Input.dispatchKeyEvent', params: { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, ...text } });
        await Cypress.automation('remote:debugger:protocol', { command: 'Input.dispatchKeyEvent', params: { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 } });
      });
      else if (method === 'space') cy.press(Cypress.Keyboard.Keys.SPACE);
      else cy.get('#synthetic-control').click();
      cy.document().then((doc) => {
        const active = doc.activeElement?.id ?? null;
        cy.writeFile(`${Cypress.config('screenshotsFolder')}/key-calibration-${method}.json`, { method, active, events, unexpected });
      });
      cy.then(() => {
        expect(unexpected).to.deep.equal([]);
        if (method !== 'pointer') {
          const key = method === 'space' ? ' ' : 'Enter';
          expect(events.filter((event) => event.kind === 'keydown' && event.key === key && event.trusted), `trusted ${key}`).to.have.length(1);
          expect(events.filter((event) => event.kind === 'click' && event.trusted), 'trusted click').to.have.length(method === 'press' || method === 'debugger' ? 0 : 1);
        } else expect(events.filter((event) => event.kind === 'click'), 'pointer control click').to.have.length(1);
      });
    });
  }
});
