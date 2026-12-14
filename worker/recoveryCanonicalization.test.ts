import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

import worker from './index';

const runRecoveryBridge = async (browserHref: string): Promise<URL> => {
  const requestUrl = browserHref.split('#', 1)[0];
  const response = await worker.fetch(
    new Request(requestUrl),
    { ASSETS: { fetch: async () => new Response('unused') } },
  );
  const html = await response.text();
  const script = html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, 'recovery bridge script must be present');

  let redirectedUrl = '';
  const location = {
    href: browserHref,
    replace(url: string) {
      redirectedUrl = url;
    },
  };
  vm.runInNewContext(script, { location, URL, URLSearchParams });
  assert.notEqual(redirectedUrl, '', 'recovery bridge must navigate');
  return new URL(redirectedUrl);
};

test('recovery bridge ignores whitespace fragment tokens when a query token is available', async () => {
  const target = await runRecoveryBridge(
    'https://www.begabaseball.xyz/account/deletion/recovery?token=query-token#token=%20&view=1',
  );
  const params = new URLSearchParams(target.hash.slice(1));

  assert.equal(target.search, '');
  assert.equal(params.get('token'), 'query-token');
  assert.equal(params.get('view'), '1');
});

test('recovery bridge keeps a non-empty fragment token ahead of a query token', async () => {
  const target = await runRecoveryBridge(
    'https://www.begabaseball.xyz/account/deletion/recovery?token=query-token#token=fragment-token&view=1',
  );
  const params = new URLSearchParams(target.hash.slice(1));

  assert.equal(params.get('token'), 'fragment-token');
  assert.equal(params.get('view'), '1');
});

test('recovery bridge normalizes consecutive-slash pathnames to the canonical SPA route', async () => {
  const cases = [
    {
      href: 'https://begabaseball.xyz//password/reset/confirm?token=reset-token&redirect=%2Flogin',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?redirect=%2Flogin',
      expectedToken: 'reset-token',
    },
    {
      href: 'http://www.begabaseball.xyz/password//reset//confirm?token=reset-token',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '',
      expectedToken: 'reset-token',
    },
    {
      href: 'https://begabaseball.xyz//account/deletion/recovery?token=recovery-token#view=1',
      expectedPathname: '/account/deletion/recovery',
      expectedSearch: '',
      expectedToken: 'recovery-token',
    },
  ];

  for (const { href, expectedPathname, expectedSearch, expectedToken } of cases) {
    const target = await runRecoveryBridge(href);
    const params = new URLSearchParams(target.hash.slice(1));
    assert.equal(target.origin, 'https://www.begabaseball.xyz', href);
    assert.equal(target.pathname, expectedPathname, href);
    assert.equal(target.search, expectedSearch, href);
    assert.equal(params.get('token'), expectedToken, href);
  }
});
