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
