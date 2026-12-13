import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

import worker from './index';

const headersRecord = (headers: Headers): Record<string, string> => {
  const record: Record<string, string> = {};
  headers.forEach((value, name) => { record[name] = value; });
  return record;
};

test('recovery bridge performs a private canonical navigation in Chromium', async () => {
  const initialUrl = 'https://begabaseball.xyz/account/deletion/recovery?token=query-secret&redirect=%2Fhome#token=fragment-secret&view=1';
  const bridgeResponse = await worker.fetch(new Request(initialUrl, {
    headers: { accept: 'text/html' },
  }), { ASSETS: { fetch: async () => new Response('unexpected') } });
  const bridgeHtml = await bridgeResponse.text();
  const bridgeHeaders = headersRecord(bridgeResponse.headers);
  const requests: Array<{ url: string; referer?: string }> = [];
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext();
    await context.route('**/*', async (route) => {
      const request = route.request();
      const requestUrl = new URL(request.url());
      requests.push({ url: request.url(), referer: request.headers().referer });

      if (requestUrl.origin === 'https://begabaseball.xyz') {
        const cspProbe = '<script>location.hash = location.hash + "&csp_probe=executed"</script>';
        await route.fulfill({
          status: bridgeResponse.status,
          headers: bridgeHeaders,
          body: bridgeHtml.replace('<script nonce=', `${cspProbe}<script nonce=`),
        });
        return;
      }

      if (requestUrl.origin === 'https://www.begabaseball.xyz') {
        const response = await worker.fetch(new Request(request.url(), {
          method: request.method(),
          headers: request.headers(),
        }), { ASSETS: { fetch: async () => new Response(
          '<!doctype html><html><body>canonical recovery</body></html>',
          { headers: { 'content-type': 'text/html' } },
        ) } });
        await route.fulfill({
          status: response.status,
          headers: headersRecord(response.headers),
          body: await response.text(),
        });
        return;
      }

      await route.abort();
    });

    const page = await context.newPage();
    const canonicalNavigation = page.waitForURL((url) => (
      url.origin === 'https://www.begabaseball.xyz'
      && url.pathname === '/account/deletion/recovery'
      && url.search === '?redirect=%2Fhome'
    ), { waitUntil: 'load' });
    await page.goto(initialUrl, { waitUntil: 'domcontentloaded' });
    await canonicalNavigation;

    assert.deepEqual(requests.map(({ url }) => {
      const parsed = new URL(url);
      return { origin: parsed.origin, search: parsed.search };
    }), [
      { origin: 'https://begabaseball.xyz', search: '?token=query-secret&redirect=%2Fhome' },
      { origin: 'https://www.begabaseball.xyz', search: '?redirect=%2Fhome' },
    ]);
    assert.equal(requests[1].referer, undefined);
    assert.equal(new URL(page.url()).hash, '#token=fragment-secret&view=1');
    assert.equal(new URL(page.url()).hash.includes('csp_probe'), false);
    assert.equal(await page.locator('body').innerText(), 'canonical recovery');
  } finally {
    await browser.close();
  }
});
