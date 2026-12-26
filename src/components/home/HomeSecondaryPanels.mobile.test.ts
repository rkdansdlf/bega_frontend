import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readSource = () => readFile(new URL('./HomeSecondaryPanels.tsx', import.meta.url), 'utf8');

test('home calendar dialog preserves the full 320px grid width and scrolls at low height', async () => {
  const source = await readSource();

  assert.match(source, /fixed inset-0 z-\[80\] overflow-y-auto bg-black\/50 px-0 sm:px-4/);
  assert.match(source, /flex min-h-full items-start justify-center py-2 sm:items-center sm:py-6/);
  assert.match(source, /max-h-\[calc\(100dvh-1rem\)\][^"']*overflow-y-auto/);
  assert.match(source, /w-full max-w-lg[^"']*p-0[^"']*sm:p-6/);
  assert.doesNotMatch(source, /max-w-\[calc\(100%-2rem\)\]/);
});

test('home calendar dialog spaces its header without narrowing the calendar grid', async () => {
  const source = await readSource();

  assert.match(source, /px-4 pt-4 sm:p-0/);
  assert.match(source, /className="mb-2 mx-auto rounded-md border"/);
});

test('home panel headers wrap actions before narrow text scaling can break their labels', async () => {
  const source = await readSource();

  assert.match(source, /className="flex min-h-11 flex-wrap items-center justify-between gap-2 sm:gap-x-3"/);
  assert.match(source, /<span className="min-w-0 break-keep">\{title\}<\/span>/);
  assert.match(source, /className="shrink-0 rounded-full px-3 text-15 font-bold whitespace-nowrap/);
});

test('home secondary carousel bleed stays within the parent mobile gutters at 200% text size', async () => {
  const source = await readSource();

  assert.match(source, /className="-mx-3 overflow-x-auto px-3 pb-2 scrollbar-hide/);
});
