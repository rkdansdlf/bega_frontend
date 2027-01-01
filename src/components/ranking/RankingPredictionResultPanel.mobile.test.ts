import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('ranking result rows contain unbroken team names inside the mobile card', async () => {
  const source = await readFile(new URL('./RankingPredictionResultPanel.tsx', import.meta.url), 'utf8');

  assert.match(source, /className={`min-w-0 overflow-hidden flex flex-wrap items-center gap-\[10px\] rounded-xl border p-\[10px\]/);
  assert.match(source, /className="block max-w-full flex-auto break-keep [^"]*\[overflow-wrap:anywhere\]/);
});
