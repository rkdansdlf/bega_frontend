/**
 * Everything except the static files the app under test serves itself.
 *
 * Routing those through `cy.intercept('**')` too leaves pass-through requests in flight when a spec ends, and the next
 * spec's browser then sometimes never connects (docs/design-integrity-escape-analysis.md §29, §30).
 */
export const EXCEPT_LOCAL_STATIC_FILES = /^(?!https?:\/\/127\.0\.0\.1:\d+\/[^?#]*\.(?:js|css|svg|png|webp|jpe?g|ico|woff2?|ttf)(?:[?#]|$))/;
