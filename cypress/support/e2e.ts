// ***********************************************************
// This file is processed and loaded automatically before your
// test files. Use it to put global configuration and behavior.
// ***********************************************************

import './commands';
import { interceptDiarySeasonReport } from './diarySeasonReport';

// The Vite dev server serves source modules by path, and this app keeps API clients
// under src/api/. A spec stub such as cy.intercept('**/api/**', 503) then also
// answers /src/api/cheerApi.ts, the lazy chunk that imports it fails with "Failed to
// fetch dynamically imported module", and the test dies before asserting anything
// (screen-type-regression 10/26, cheer-bookmarks-visual-acceptance 0/48 on 2026-12-15).
// Production builds serve hashed /assets/ files, so CI against a build never saw it.
// A middleware registered first passes those source modules straight through:
// once it calls req.continue(), no later stub handles the request.
// cy.intercept('**/auth/**') does the same to /src/components/auth/ (AuthLayout.tsx), so every
// login, recovery and OAuth screen died the same way (account-recovery-read-design 0/12).
// Only those two folders are passed through. Specs intercept other source modules on purpose
// (chatbot-modal-a11y delays ChatBotSessionRuntime.tsx to show its loading fallback,
// auth.cy.ts and account-recovery-token-privacy watch /src/main.tsx), and a wider
// pass-through silently disables those handlers. AccountDeletionRecovery.tsx is left out for the same
// reason: account-recovery-token-privacy holds it back to check the address before it loads.
const STUB_SHADOWED_SOURCE_MODULE = /^\/src\/(?:api\/|components\/auth\/(?!AccountDeletionRecovery\.tsx))/;
beforeEach(() => {
    cy.intercept({ pathname: STUB_SHADOWED_SOURCE_MODULE, middleware: true }, (req) => {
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

// 개별 스펙이 나중에 등록한 가로채기가 이 기본값보다 우선한다.
beforeEach(interceptDiarySeasonReport);

// Hide fetch/XHR requests from command log
const app = window.top;
if (app && !app.document.head.querySelector('[data-hide-command-log-request]')) {
    const style = app.document.createElement('style');
    style.innerHTML = '.command-name-request, .command-name-xhr { display: none }';
    style.setAttribute('data-hide-command-log-request', '');
    app.document.head.appendChild(style);
}
