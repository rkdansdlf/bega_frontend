import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

type RecoveryBootstrapWindow = {
  location: { pathname: string; search: string; hash: string };
  history: { state: object; replaceState: (state: object, title: string, url: string) => void };
  setTimeout: (handler: () => void, timeoutMs: number) => number;
  __begaRecoveryToken?: string;
  __begaRecoveryTokenGeneration?: object;
};

const loadBootstrap = async () => {
  const [html, headers, script] = await Promise.all([
    readFile(new URL('../../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../../public/_headers', import.meta.url), 'utf8'),
    readFile(new URL('../../public/recovery-token-bootstrap.js', import.meta.url), 'utf8'),
  ]);
  const bootstrapTag = '<script src="/recovery-token-bootstrap.js" referrerpolicy="no-referrer"></script>';
  const bootstrapIndex = html.indexOf(bootstrapTag);
  assert.notEqual(bootstrapIndex, -1, 'account recovery bootstrap must be loaded without a referrer');
  for (const resourceTag of [
    '<script src="/theme-init.js',
    '<link rel="icon"',
    '<link rel="manifest"',
    '<link rel="preconnect" href="https://cdn.jsdelivr.net',
    '<script async src="/performance-shell-init.js"',
    '<script type="module"',
  ]) {
    assert.ok(bootstrapIndex < html.indexOf(resourceTag), `${resourceTag} must load after token cleanup`);
  }
  const globalReferrerPolicyIndex = headers.indexOf('Referrer-Policy: strict-origin-when-cross-origin');
  const recoveryReferrerPolicyIndex = headers.indexOf('/account/deletion/recovery*');
  assert.ok(globalReferrerPolicyIndex >= 0, 'global referrer policy must remain explicit');
  assert.ok(recoveryReferrerPolicyIndex > globalReferrerPolicyIndex, 'recovery override must follow the global policy');
  assert.match(
    headers.slice(recoveryReferrerPolicyIndex),
    /^\/account\/deletion\/recovery\*\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer/m,
  );
  const passwordResetReferrerPolicyIndex = headers.indexOf('/password/reset/confirm*');
  assert.ok(passwordResetReferrerPolicyIndex > globalReferrerPolicyIndex, 'password reset override must follow the global policy');
  assert.match(
    headers.slice(passwordResetReferrerPolicyIndex),
    /^\/password\/reset\/confirm\*\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer/m,
  );
  const signupVerifyReferrerPolicyIndex = headers.indexOf('/signup/verify-email*');
  assert.ok(signupVerifyReferrerPolicyIndex > globalReferrerPolicyIndex, 'signup verification override must follow the global policy');
  assert.match(
    headers.slice(signupVerifyReferrerPolicyIndex),
    /^\/signup\/verify-email\*\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer/m,
  );

  return script;
};

const runBootstrap = (script: string, href: string) => {
  const url = new URL(href);
  const location = { pathname: url.pathname, search: url.search, hash: url.hash };
  const historyState = { marker: 'existing-state' };
  const timers: Array<{ callback: () => void; delay: number }> = [];
  let replaceCount = 0;
  const window: RecoveryBootstrapWindow = {
    location,
    setTimeout: (callback, delay) => timers.push({ callback, delay }),
    history: {
      state: historyState,
      replaceState: (state: unknown, _title: string, nextUrl: string) => {
        assert.equal(state, historyState);
        const next = new URL(nextUrl, url.origin);
        location.pathname = next.pathname;
        location.search = next.search;
        location.hash = next.hash;
        replaceCount += 1;
      },
    },
  };

  vm.runInNewContext(script, { window, URLSearchParams, decodeURIComponent });
  return { window, replaceCount, timers };
};

test('legacy recovery query token is captured and removed before document resources load', async () => {
  const script = await loadBootstrap();
  const { window, replaceCount, timers } = runBootstrap(
    script,
    'https://frontend.test/account/deletion/recovery?token=legacy-token&redirect=%2Fhome#view=1',
  );

  assert.equal(window.__begaRecoveryToken, 'legacy-token');
  assert.ok(window.__begaRecoveryTokenGeneration);
  assert.equal(window.location.search, '?redirect=%2Fhome');
  assert.equal(window.location.hash, '#view=1');
  assert.equal(replaceCount, 1);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 60_000);
  timers[0].callback();
  assert.equal(window.__begaRecoveryToken, undefined);
});

test('fragment recovery token is captured and removed while preserving other URL state', async () => {
  const script = await loadBootstrap();
  const { window, replaceCount, timers } = runBootstrap(
    script,
    'https://frontend.test/account/deletion/recovery?redirect=%2Fhome#token=fragment%2Btoken%26value&view=info',
  );

  assert.equal(window.__begaRecoveryToken, 'fragment+token&value');
  assert.equal(window.location.search, '?redirect=%2Fhome');
  assert.equal(window.location.hash, '#view=info');
  assert.equal(replaceCount, 1);
  window.__begaRecoveryToken = 'newer-token';
  window.__begaRecoveryTokenGeneration = {};
  timers[0].callback();
  assert.equal(window.__begaRecoveryToken, 'newer-token');
});

test('bootstrap selects the first non-empty fragment token, then falls back to a query token', async () => {
  const script = await loadBootstrap();
  const cases = [
    {
      href: 'https://frontend.test/password/reset/confirm?token=query-token#token=&view=1',
      expected: 'query-token',
    },
    {
      href: 'https://frontend.test/password/reset/confirm?token=&token=query-token#view=1',
      expected: 'query-token',
    },
    {
      href: 'https://frontend.test/account/deletion/recovery#token=&token=fragment-token&view=1',
      expected: 'fragment-token',
    },
  ];

  for (const { href, expected } of cases) {
    const { window } = runBootstrap(script, href);
    assert.equal(window.__begaRecoveryToken, expected);
    assert.ok(!window.location.search.includes('token='));
    assert.ok(!window.location.hash.includes('token='));
  }
});

test('legacy password reset query token is captured and removed before document resources load', async () => {
  const script = await loadBootstrap();
  const { window, replaceCount, timers } = runBootstrap(
    script,
    'https://frontend.test/password/reset/confirm?token=legacy-reset-token&redirect=%2Flogin#step=confirm',
  );

  assert.equal(window.__begaRecoveryToken, 'legacy-reset-token');
  assert.ok(window.__begaRecoveryTokenGeneration);
  assert.equal(window.location.search, '?redirect=%2Flogin');
  assert.equal(window.location.hash, '#step=confirm');
  assert.equal(replaceCount, 1);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 60_000);
  timers[0].callback();
  assert.equal(window.__begaRecoveryToken, undefined);
});

test('fragment password reset token is captured and removed before document resources load', async () => {
  const script = await loadBootstrap();
  const { window, replaceCount, timers } = runBootstrap(
    script,
    'https://frontend.test/password/reset/confirm?redirect=%2Flogin#token=fragment-token&step=confirm',
  );

  assert.equal(window.__begaRecoveryToken, 'fragment-token');
  assert.ok(window.__begaRecoveryTokenGeneration);
  assert.equal(window.location.search, '?redirect=%2Flogin');
  assert.equal(window.location.hash, '#step=confirm');
  assert.equal(replaceCount, 1);
  assert.equal(timers.length, 1);
});

test('bootstrap leaves unrelated routes and their token-like query values untouched', async () => {
  const script = await loadBootstrap();
  const { window, replaceCount, timers } = runBootstrap(
    script,
    'https://frontend.test/home?token=unrelated',
  );

  assert.equal(window.__begaRecoveryToken, undefined);
  assert.equal(window.location.search, '?token=unrelated');
  assert.equal(replaceCount, 0);
  assert.equal(timers.length, 0);
});

test('bootstrap captures tokens and normalizes pathname on consecutive-slash recovery paths', async () => {
  const script = await loadBootstrap();
  const cases = [
    {
      href: 'https://frontend.test//password/reset/confirm?redirect=%2Flogin#token=reset-token&step=confirm',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?redirect=%2Flogin',
      expectedHash: '#step=confirm',
      expectedToken: 'reset-token',
    },
    {
      href: 'https://frontend.test/password//reset//confirm?token=reset-query-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedHash: '',
      expectedToken: 'reset-query-token',
    },
    {
      href: 'https://frontend.test//account/deletion/recovery#token=recovery-token&view=1',
      expectedPathname: '/account/deletion/recovery',
      expectedSearch: '',
      expectedHash: '#view=1',
      expectedToken: 'recovery-token',
    },
    {
      href: 'https://frontend.test/password%5Creset%5Cconfirm?redirect=%2Flogin#token=reset-backslash-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?redirect=%2Flogin',
      expectedHash: '',
      expectedToken: 'reset-backslash-token',
    },
    {
      href: 'https://frontend.test/password%2Freset%2Fconfirm?token=reset-encoded-slash-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedHash: '',
      expectedToken: 'reset-encoded-slash-token',
    },
    {
      href: 'https://frontend.test/account%5Cdeletion%5Crecovery?token=recovery-backslash-token#view=1',
      expectedPathname: '/account/deletion/recovery',
      expectedSearch: '',
      expectedHash: '#view=1',
      expectedToken: 'recovery-backslash-token',
    },
  ];

  for (const { href, expectedPathname, expectedSearch, expectedHash, expectedToken } of cases) {
    const { window, replaceCount } = runBootstrap(script, href);
    assert.equal(window.__begaRecoveryToken, expectedToken, href);
    assert.equal(window.location.pathname, expectedPathname, href);
    assert.equal(window.location.search, expectedSearch, href);
    assert.equal(window.location.hash, expectedHash, href);
    assert.equal(replaceCount, 1, href);
  }

  // Also verify literal backslash pathnames (when not pre-normalized by URL parsing) are cleaned in replaceState.
  let replacedUrl = '';
  const literalWindow: RecoveryBootstrapWindow = {
    location: { pathname: '/password\\reset\\confirm', search: '?token=literal-backslash', hash: '' },
    setTimeout: () => 0,
    history: {
      state: {},
      replaceState: (_state: unknown, _title: string, nextUrl: string) => { replacedUrl = nextUrl; },
    },
  };
  vm.runInNewContext(script, { window: literalWindow, URLSearchParams, decodeURIComponent });
  assert.equal(literalWindow.__begaRecoveryToken, 'literal-backslash');
  assert.equal(replacedUrl, '/password/reset/confirm');
});

test('bootstrap handles matrix params, .html suffixes, dot segments, and case-insensitive TOKEN keys', async () => {
  const script = await loadBootstrap();
  const cases = [
    {
      href: 'https://frontend.test/password/reset/confirm?TOKEN=upper-query&redirect=%2Flogin',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?redirect=%2Flogin',
      expectedHash: '',
      expectedToken: 'upper-query',
    },
    {
      href: 'https://frontend.test/password/reset/confirm#TOKEN=upper-fragment&step=confirm',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedHash: '#step=confirm',
      expectedToken: 'upper-fragment',
    },
    {
      href: 'https://frontend.test/password/reset/confirm;x=1?TOKEN=matrix-token&redirect=%2Fhome',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?redirect=%2Fhome',
      expectedHash: '',
      expectedToken: 'matrix-token',
    },
    {
      href: 'https://frontend.test/password/reset/confirm.html#Token=html-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedHash: '',
      expectedToken: 'html-token',
    },
    {
      href: 'https://frontend.test/password/reset/confirm/index.html#TOKEN=index-html-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedHash: '',
      expectedToken: 'index-html-token',
    },
    {
      href: 'https://frontend.test/account/deletion/recovery;x=1?TOKEN=recovery-upper&redirect=%2Fhome#TOKEN=recovery-frag&view=1',
      expectedPathname: '/account/deletion/recovery',
      expectedSearch: '?redirect=%2Fhome',
      expectedHash: '#view=1',
      expectedToken: 'recovery-frag',
    },
    {
      href: 'https://frontend.test/account/deletion/recovery.html#TOKEN=recovery-html',
      expectedPathname: '/account/deletion/recovery',
      expectedSearch: '',
      expectedHash: '',
      expectedToken: 'recovery-html',
    },
  ];

  for (const { href, expectedPathname, expectedSearch, expectedHash, expectedToken } of cases) {
    const { window, replaceCount } = runBootstrap(script, href);
    assert.equal(window.__begaRecoveryToken, expectedToken, href);
    assert.equal(window.location.pathname, expectedPathname, href);
    assert.equal(window.location.search, expectedSearch, href);
    assert.equal(window.location.hash, expectedHash, href);
    assert.equal(replaceCount, 1, href);
  }
});
