import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readSource = (relativePath: string) => readFile(new URL(relativePath, import.meta.url), 'utf8');

test('mate public entry uses semantic surfaces and the shared control radius', async () => {
  const page = await readSource('./MatePage.tsx');
  const samples = await readSource('../components/mate/MateGuestSampleList.tsx');

  for (const source of [page, samples]) {
    assert.doesNotMatch(source, /bg-gray-50|bg-white|text-gray-(?:500|700|900)/);
  }

  assert.match(page, /bg-background/);
  assert.match(page, /bg-card/);
  assert.match(page, /border-border/);
  assert.match(page, /text-muted-foreground/);
  // One primary CTA; the home shortcut stays a text link so the two never compete.
  assert.equal((page.match(/<Button\b/g) ?? []).length, 1);
  assert.match(page, /data-testid="mate-login-cta"/);
  assert.match(page, /underline-offset-4[^"]*"\s*>\s*홈에서 경기 보기/);
  assert.doesNotMatch(page, /rounded-full/);
  assert.match(samples, /rounded-2xl border border-border\/80 bg-card/);
  assert.match(samples, /미리보기 예시/);
  assert.match(samples, /text-foreground/);
  assert.match(samples, /text-muted-foreground/);
});
