import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { migrateDirectory, migrateNeutralClasses } from './codemod-neutral-tokens.mjs';

test('rewrites allowlisted colors across a class list without changing other utilities', () => {
  const input = '<div className="bg-white border border-zinc-200 p-3 dark:bg-zinc-900 dark:border-zinc-800 text-xs text-slate-500 dark:text-slate-400" />';
  const expected = '<div className="bg-card border border-border p-3 text-xs text-muted-foreground" />';

  assert.deepEqual(migrateNeutralClasses(input), { source: expected, replacements: 3 });
  assert.deepEqual(migrateNeutralClasses(expected), { source: expected, replacements: 0 });
});

test('preserves adjacent token boundaries when dark variants appear first', () => {
  assert.deepEqual(
    migrateNeutralClasses('<div className=" dark:bg-slate-900 dark:text-slate-400 bg-white text-slate-500 " />'),
    { source: '<div className=" bg-card text-muted-foreground " />', replacements: 2 },
  );
});

test('handles literal conditional branches and leaves competing or dynamic colors intact', () => {
  const input = `<div>
    <div className={selected ? 'border-gray-200 dark:border-border' : 'text-sm text-gray-500 dark:text-gray-400'} />
    <div className="bg-white dark:bg-slate-900 dark:bg-card" />
    <div className="bg-white/80 dark:bg-slate-900" />
    <div className="bg-white hover:bg-red-100 sm:bg-red-200 dark:bg-slate-900" />
    <div className="border-gray-200 dark:border-border hover:border-primary" />
    <div className="bg-white dark:hover:bg-slate-900" />
    <div className={\`bg-white dark:bg-slate-900 \${override}\`} />
    <div className={\`p-2 \${active ? 'bg-white dark:bg-slate-900' : 'bg-muted'}\`} />
    <div className={\`bg-red-600 \${active ? 'bg-white dark:bg-zinc-900' : 'bg-muted'}\`} />
    <div className={\`p-2 \${active ? 'bg-white dark:bg-zinc-900' : 'bg-muted'} \${override}\`} />
    <span title="bg-white dark:bg-slate-900">text-gray-500 dark:text-gray-400</span>
  </div>`;
  const expected = input
    .replace('border-gray-200 dark:border-border', 'border-border')
    .replace('text-sm text-gray-500 dark:text-gray-400', 'text-sm text-muted-foreground')
    .replace("'bg-white dark:bg-slate-900' : 'bg-muted'", "'bg-card' : 'bg-muted'");

  assert.deepEqual(migrateNeutralClasses(input), { source: expected, replacements: 3 });
});

test('previews without writing and applies only to production TSX files', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'neutral-codemod-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const original = 'const Card = <div className={"bg-white dark:bg-slate-900"} />;\n';
  const component = path.join(dir, 'Card.tsx');
  const fixture = path.join(dir, 'Card.fixture.tsx');
  await Promise.all([writeFile(component, original), writeFile(fixture, original)]);

  const expected = { filesChanged: 1, replacements: 1 };
  assert.deepEqual(await migrateDirectory(dir, { dryRun: true }), expected);
  assert.equal(await readFile(component, 'utf8'), original);
  assert.deepEqual(await migrateDirectory(dir), expected);
  assert.equal(await readFile(component, 'utf8'), original.replace('bg-white dark:bg-slate-900', 'bg-card'));
  assert.equal(await readFile(fixture, 'utf8'), original);
});

test('applies the expanded exact pairs and reuses an existing semantic utility', () => {
  const input = '<div className="bg-card bg-white p-4 dark:bg-card border border-slate-200 dark:border-slate-800 text-gray-900 dark:text-white" />';
  assert.deepEqual(migrateNeutralClasses(input), {
    source: '<div className="bg-card p-4 border border-border text-foreground" />',
    replacements: 3,
  });
  assert.equal(migrateNeutralClasses('<div className="bg-zinc-50 dark:bg-zinc-950" />').source, '<div className="bg-muted" />');
});

test('preserves fixed themes, excluded paths and unpaired or translucent colors', () => {
  const pair = '<div className="bg-white dark:bg-card" />';
  for (const filename of ['src/components/landing/Phone.tsx', 'src/components/stadiums/seats.tsx',
    'src/components/retro/Card.tsx', 'src/visual-qa/Card.tsx', 'src/components/prediction/coachStyleTokens.ts',
    'src/components/common/Card.spec.tsx']) {
    assert.deepEqual(migrateNeutralClasses(pair, filename), { source: pair, replacements: 0 });
  }
  const fixedTheme = `<main data-fixed-theme>${pair}</main>`;
  const darkPanel = `<main className="dark">${pair}</main>`;
  const opacity = '<div className="bg-white dark:bg-zinc-900/50 text-white" />';
  for (const source of [fixedTheme, darkPanel, opacity]) {
    assert.deepEqual(migrateNeutralClasses(source), { source, replacements: 0 });
  }
});
