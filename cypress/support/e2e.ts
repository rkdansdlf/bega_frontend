// ***********************************************************
// This file is processed and loaded automatically before your
// test files. Use it to put global configuration and behavior.
// ***********************************************************

import './commands';

// The Vite dev server serves source modules by path, and this app keeps API clients
// under src/api/. A spec stub such as cy.intercept('**/api/**', 503) then also
// answers /src/api/cheerApi.ts, the lazy chunk that imports it fails with "Failed to
// fetch dynamically imported module", and the test dies before asserting anything
// (screen-type-regression 10/26, cheer-bookmarks-visual-acceptance 0/48 on 2026-12-15).
// Production builds serve hashed /assets/ files, so CI against a build never saw it.
// A middleware registered first passes dev-server module requests straight through:
// once it calls req.continue(), no later stub handles the request.
const DEV_SERVER_MODULE = /^\/(?:src|node_modules|@vite|@id|@fs|@react-refresh)(?:\/|$)/;
beforeEach(() => {
    cy.intercept({ pathname: DEV_SERVER_MODULE, middleware: true }, (req) => {
        req.continue();
    });
});

beforeEach(() => {
    cy.env(['blockExternalNetwork']).then(({ blockExternalNetwork }) => {
        if (blockExternalNetwork !== true) return;

        cy.intercept({
            url: /^https?:\/\/(?!(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)).+/
        }, { forceNetworkError: true });
    });
});

// Hide fetch/XHR requests from command log
const app = window.top;
if (app && !app.document.head.querySelector('[data-hide-command-log-request]')) {
    const style = app.document.createElement('style');
    style.innerHTML = '.command-name-request, .command-name-xhr { display: none }';
    style.setAttribute('data-hide-command-log-request', '');
    app.document.head.appendChild(style);
}
