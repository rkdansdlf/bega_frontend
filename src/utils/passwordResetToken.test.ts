import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {
  clearStagedPasswordResetToken,
  readPasswordResetToken,
  readStagedPasswordResetToken,
  stripPasswordResetTokenFromUrl,
} from './passwordResetToken';

test('password reset token prefers the fragment and keeps legacy query links readable', () => {
  assert.equal(readPasswordResetToken('?token=query-token', '#token=fragment-token'), 'fragment-token');
  assert.equal(readPasswordResetToken('?token=query-token', ''), 'query-token');
  assert.equal(readPasswordResetToken('', '#token=token%2Bwith%26reserved%3Dchars'), 'token+with&reserved=chars');
});

test('password reset URL cleanup removes query and fragment tokens but preserves other parameters', () => {
  assert.equal(
    stripPasswordResetTokenFromUrl('https://bega.test/password/reset/confirm?token=old&redirect=%2Fhome#token=new&step=confirm'),
    '/password/reset/confirm?redirect=%2Fhome#step=confirm',
  );
  assert.equal(
    stripPasswordResetTokenFromUrl('https://bega.test/password/reset/confirm?redirect=%2Fhome'),
    '/password/reset/confirm?redirect=%2Fhome',
  );
});

test('theme-init stages and strips password reset token without leaking a window global', () => {
  const themeInitSource = readFileSync(new URL('../../public/theme-init.js', import.meta.url), 'utf8');
  const eventTarget = new EventTarget();
  let replacedUrl = '';
  const mockWindow = Object.assign(eventTarget, {
    location: {
      origin: 'https://bega.test',
      href: 'https://bega.test/password/reset/confirm?redirect=%2Fhome#token=staged-reset-token',
      pathname: '/password/reset/confirm',
      search: '?redirect=%2Fhome',
      hash: '#token=staged-reset-token',
    },
    history: {
      state: null,
      pushState() {},
      replaceState(_state: unknown, _unused: string, url?: string | URL | null) {
        replacedUrl = String(url ?? '');
      },
    },
    matchMedia: () => ({ matches: false }),
    setTimeout,
  });

  const mockStorage = new Map<string, string>();
  const mockElement = {
    classList: { remove() {}, add() {} },
    style: { setProperty() {}, backgroundColor: '', color: '' },
  };
  const sandbox = {
    window: mockWindow,
    document: {
      documentElement: mockElement,
      body: mockElement,
      getElementById: () => null,
    },
    localStorage: {
      getItem: (key: string) => mockStorage.get(key) ?? null,
      setItem: (key: string, value: string) => { mockStorage.set(key, value); },
      removeItem: (key: string) => { mockStorage.delete(key); },
    },
    URL,
    URLSearchParams,
    Event,
    CustomEvent,
    queueMicrotask,
  };

  vm.runInNewContext(themeInitSource, sandbox);

  assert.equal(replacedUrl, '/password/reset/confirm?redirect=%2Fhome');
  assert.equal('__begaPasswordResetToken' in mockWindow, false);

  const originalWindow = globalThis.window;
  Object.defineProperty(globalThis, 'window', { value: mockWindow, configurable: true, writable: true });
  try {
    // Supports React StrictMode double-read before effect clears the staged token.
    assert.equal(readStagedPasswordResetToken(), 'staged-reset-token');
    assert.equal(readStagedPasswordResetToken(), 'staged-reset-token');

    clearStagedPasswordResetToken();
    assert.equal(readStagedPasswordResetToken(), undefined);
  } finally {
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true, writable: true });
  }
});

test('theme-init normalizes backslash and encoded-slash recovery pathnames in replaceState', () => {
  const themeInitSource = readFileSync(new URL('../../public/theme-init.js', import.meta.url), 'utf8');
  const mockStorage = new Map<string, string>();
  const mockElement = {
    classList: { remove() {}, add() {} },
    style: { setProperty() {}, backgroundColor: '', color: '' },
  };
  const cases = [
    {
      pathname: '/password%5Creset%5Cconfirm',
      search: '?redirect=%2Fhome',
      hash: '#token=reset-backslash',
      expectedReplacedUrl: '/password/reset/confirm?redirect=%2Fhome',
    },
    {
      pathname: '/password\\reset\\confirm',
      search: '?token=reset-literal',
      hash: '',
      expectedReplacedUrl: '/password/reset/confirm',
    },
    {
      pathname: '/account%5Cdeletion%5Crecovery',
      search: '?redirect=%2Fhome',
      hash: '#token=recovery-backslash',
      expectedReplacedUrl: '/account/deletion/recovery?redirect=%2Fhome',
    },
    {
      pathname: '/account%2Fdeletion%2Frecovery',
      search: '?token=recovery-encoded-slash',
      hash: '',
      expectedReplacedUrl: '/account/deletion/recovery',
    },
  ];

  for (const { pathname, search, hash, expectedReplacedUrl } of cases) {
    let replacedUrl = '';
    const eventTarget = new EventTarget();
    const mockWindow = Object.assign(eventTarget, {
      location: {
        origin: 'https://bega.test',
        href: `https://bega.test${pathname}${search}${hash}`,
        pathname,
        search,
        hash,
      },
      history: {
        state: null,
        pushState() {},
        replaceState(_state: unknown, _unused: string, url?: string | URL | null) {
          replacedUrl = String(url ?? '');
        },
      },
      matchMedia: () => ({ matches: false }),
      setTimeout,
    });
    vm.runInNewContext(themeInitSource, {
      window: mockWindow,
      document: { documentElement: mockElement, body: mockElement, getElementById: () => null },
      localStorage: {
        getItem: (key: string) => mockStorage.get(key) ?? null,
        setItem: (key: string, value: string) => { mockStorage.set(key, value); },
        removeItem: (key: string) => { mockStorage.delete(key); },
      },
      URL,
      URLSearchParams,
      Event,
      CustomEvent,
      queueMicrotask,
    });
    assert.equal(replacedUrl, expectedReplacedUrl, pathname);
  }
});
