import {
  getPasswordResetTokenFromLocation,
  removePasswordResetTokenFromLocation,
} from './passwordResetLink';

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

export const readPasswordResetToken = (search: string, hash: string): string =>
  getPasswordResetTokenFromLocation(search, hash);

export const stripPasswordResetTokenFromUrl = (href: string): string => {
  const url = new URL(href);
  const safe = removePasswordResetTokenFromLocation(url.search, url.hash);
  return `${url.pathname}${safe.search}${safe.hash}`;
};
