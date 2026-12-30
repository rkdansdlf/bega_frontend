import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import type { Config } from 'tailwindcss';

import config from '../../../tailwind.config.js';
import { Card } from './card';
import { Input } from './input';
import { Textarea } from './textarea';
import { StatusBadge } from './status-badge';
import { Skeleton } from './skeleton';

test('Card defaults to an outline and offers two borderless surfaces', async () => {
  const standard = renderToStaticMarkup(createElement(Card));
  const subtle = renderToStaticMarkup(createElement(Card, { variant: 'subtle' }));
  const flat = renderToStaticMarkup(createElement(Card, { variant: 'flat' }));
  assert.match(standard, /data-variant="default"/);
  assert.match(standard, /bg-card border border-border dark:border-border\/60/);
  assert.match(subtle, /data-variant="subtle"/);
  assert.match(subtle, /bg-muted\/70/);
  assert.match(flat, /data-variant="flat"/);
  assert.match(flat, /bg-card/);
  for (const markup of [subtle, flat]) {
    assert.doesNotMatch(markup, /(?:\s|")border(?:\s|")|\bshadow-/);
  }

  const generated = await postcss([tailwindcss({ ...(config as Config), content: [{ raw: standard + subtle }] })])
    .process('@tailwind utilities;', { from: undefined });
  assert.match(generated.css, /background-color:\s*hsl\(var\(--muted\) \/ 0\.7\)/);
  assert.match(generated.css, /border-color:\s*hsl\(var\(--border\) \/ 0\.6\)/);
});

test('Card merges explicit surfaces and border colors with its variant', () => {
  const markup = renderToStaticMarkup(createElement(Card, { className: 'border-primary/30 bg-muted' }));
  assert.match(markup, /border border-primary\/30 bg-muted/);
  assert.doesNotMatch(markup, /bg-card|border-border/);

  const darkMarkup = renderToStaticMarkup(createElement(Card, { className: 'dark:border-primary' }));
  assert.match(darkMarkup, /border-border dark:border-primary/);
  assert.doesNotMatch(darkMarkup, /dark:border-border/);

  const flat = renderToStaticMarkup(createElement(Card, { variant: 'flat', className: 'border-2 border-border' }));
  assert.match(flat, /border-2 border-border/);
});

test('default skeleton has a visible dark surface on the shared dark card', () => {
  const html = renderToStaticMarkup(createElement(Skeleton));
  assert.match(html, /dark:bg-input/);
  const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
  const dark = css.slice(css.indexOf('  .dark {'));
  assert.match(dark, /--input:\s*160 8% 42%/);
  assert.match(dark, /--border-default:\s*var\(--primitive-color-neutral-300\)/);
  assert.match(dark, /--card:\s*var\(--surface-raised\)/);
  assert.match(dark, /--surface-raised:\s*var\(--surface-panel-raised-dark\)/);
  const input = dark.match(/--input:\s*[\d.]+\s+[\d.]+%\s+([\d.]+)%/);
  const card = css.match(/--surface-panel-raised-dark:\s*[\d.]+\s+[\d.]+%\s+([\d.]+)%/);
  assert.ok(input && card);
  assert.ok(Number(input[1]) - Number(card[1]) >= 10, 'skeleton must be lighter than the dark card');
});

test('form controls emit a supported light surface utility and keep dark/focus/invalid styles', async () => {
  const controlProps = { 'aria-label': '입력', 'aria-invalid': true, disabled: true } as const;
  const html = [
    renderToStaticMarkup(createElement(Input, controlProps)),
    renderToStaticMarkup(createElement(Textarea, controlProps)),
  ].join('');
  assert.doesNotMatch(html, /bg-input-background/);
  assert.equal((html.match(/(?:\s|\")bg-background(?:\s|\")/g) ?? []).length, 2);
  assert.equal((html.match(/dark:bg-input\/30/g) ?? []).length, 2);
  assert.equal((html.match(/aria-\[invalid=true\]:border-destructive/g) ?? []).length, 2);
  const generated = await postcss([tailwindcss({ ...(config as Config), content: [{ raw: html }] })])
    .process('@tailwind utilities;', { from: undefined });
  assert.match(generated.css, /\.bg-background\s*\{[^}]*background-color:\s*hsl\(var\(--background\)\)/s);
});

test('filled badge uses an exact-value brand token without changing custom marker/text colors', () => {
  const html = renderToStaticMarkup(createElement(StatusBadge, {
    variant: 'filled', label: '상태', dotColor: '#123456', filledTextColor: '#abcdef',
  }));
  assert.match(html, /bg-primary-deep/);
  assert.doesNotMatch(html, /bg-\[#173b34\]/);
  assert.match(html, /color:#123456/);
  assert.match(html, /color:#abcdef/);
  const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
  assert.match(css, /--brand-primary-deep:\s*23 59 52\s*;/);
  const colors = config.theme?.extend?.colors as Record<string, Record<string, string>> | undefined;
  assert.equal(colors?.primary?.deep, 'rgb(var(--brand-primary-deep) / <alpha-value>)');
});
