/**
 * Everything except the static files the app under test serves itself.
 *
 * Routing those through `cy.intercept('**')` too leaves pass-through requests in flight when a spec ends, and the next
 * spec's browser then sometimes never connects (docs/design-integrity-escape-analysis.md §29, §30).
 *
 * Cypress tries a pattern on the full address and then on the path alone, so the path form has to be excluded too:
 * otherwise every static file still matches (§32).
 */
export const EXCEPT_LOCAL_STATIC_FILES = /^(?!(?:https?:\/\/127\.0\.0\.1:\d+)?\/(?!\/)[^?#]*\.(?:js|css|svg|png|webp|jpe?g|ico|woff2?|ttf)(?:[?#]|$))/;

/**
 * Keeps the production service worker out of the specs of this describe block.
 *
 * It refetches every static file in the background. When a spec ends during those requests, the next spec's browser
 * never connects and the rest of the run is lost (docs/design-integrity-escape-analysis.md §30).
 */
export const withoutServiceWorker = () => {
  beforeEach(() => {
    cy.on('window:before:load', (win) => {
      if (!('serviceWorker' in win.navigator)) return;
      Object.defineProperty(win.navigator.serviceWorker, 'register', {
        configurable: true,
        value: () => Promise.reject(new Error('Service workers are off in this spec')),
      });
    });
  });
};
