const pageActionPaths = [
  /^\/cheer(?:\/(?:bookmarks|write|edit\/[^/]+))?\/?$/,
  /^\/stadium(?:\/[^/]+)?\/?$/,
  /^\/prediction(?:\/matches\/[^/]+)?\/?$/,
  /^\/mate(?:\/[^/]+(?:\/(?:apply|manage|checkin|chat))?)?\/?$/,
];

export function reservesMobileActionSpace(pathname: string): boolean {
  return pageActionPaths.some((pattern) => pattern.test(pathname));
}

export const MOBILE_MENU_OPEN_EVENT = 'bega:mobile-menu-open';
