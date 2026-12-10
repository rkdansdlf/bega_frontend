// ***********************************************************
// This file is processed and loaded automatically before your
// test files. Use it to put global configuration and behavior.
// ***********************************************************

import './commands';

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
