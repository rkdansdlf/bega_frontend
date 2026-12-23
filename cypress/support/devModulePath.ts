/**
 * True for paths only the Vite dev server serves: source modules, dependencies, Vite's own
 * client, and the files outside src/ that the app imports (seo-routes.json, the policy docs).
 * Anchored at the root, so real endpoints such as /api/... never match.
 */
export const isDevModulePath = (pathname: string): boolean =>
    /^\/(?:(?:src|node_modules|@vite|@id)\/|@react-refresh$|seo-routes\.json$|docs\/[^/]+\.md$)/.test(pathname);
