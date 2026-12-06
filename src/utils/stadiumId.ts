/**
 * Single source of truth for stadium id shape (URL/path-safe slug).
 * Public stadium detail SEO routes use the reviewed static entries in seo-routes.json.
 * Add a route there when an operator confirms a new public stadium id and display name.
 */
export const STADIUM_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
