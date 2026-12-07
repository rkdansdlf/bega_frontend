export const PASSWORD_RESET_TOKEN_EVENT = 'bega:password-reset-token';

export const readStagedPasswordResetToken = (): string | undefined => {
  const browserWindow = globalThis.window;
  if (!browserWindow || typeof CustomEvent !== 'function') {
    return undefined;
  }
  const detail: { token?: string } = {};
  browserWindow.dispatchEvent(new CustomEvent(PASSWORD_RESET_TOKEN_EVENT, { detail }));
  return detail.token;
};

export const clearStagedPasswordResetToken = (): void => {
  const browserWindow = globalThis.window;
  if (!browserWindow || typeof CustomEvent !== 'function') {
    return;
  }
  browserWindow.dispatchEvent(new CustomEvent(PASSWORD_RESET_TOKEN_EVENT, { detail: { clear: true } }));
};

export const readPasswordResetToken = (search: string, hash: string): string => {
  const fragmentToken = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash).get('token');
  const queryToken = new URLSearchParams(search).get('token');
  return fragmentToken || queryToken || '';
};

export const stripPasswordResetTokenFromUrl = (href: string): string => {
  const url = new URL(href);
  url.searchParams.delete('token');

  const fragment = new URLSearchParams(url.hash.slice(1));
  fragment.delete('token');
  url.hash = fragment.toString() ? `#${fragment}` : '';

  return `${url.pathname}${url.search}${url.hash}`;
};
