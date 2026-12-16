import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type NextLoad = (url: string, context: unknown) => unknown;
const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: (url: string, context: unknown, next: NextLoad) => unknown }) => void;
};
registerHooks({ load(url, context, next) {
  if (url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: 'export default {};' };
  return next(url, context);
} });
const { default: Runtime } = await import('../AdminPageRuntimeContent');

test('admin menu bounds mobile columns, keeps wide-screen labels on one line, and keeps tab semantics', () => {
  const html = renderToStaticMarkup(createElement<NonNullable<Parameters<typeof Runtime>[0]>>(Runtime, { dataRuntimeOverride: createElement('p', null, '합성 패널') }));
  assert.ok(html.includes('grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))]'));
  // Equal 6.5rem columns split '클라이언트 에러' and '스토브리그' mid-word at 1280px
  // (design-integrity row-alignment, 2026-12-15): from sm up, tabs size to their label.
  assert.ok(html.includes('sm:flex sm:flex-wrap'));
  assert.equal((html.match(/sm:flex-\[1_1_auto\]/g) ?? []).length, 10);
  assert.equal((html.match(/sm:whitespace-nowrap/g) ?? []).length, 10);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 10);
  assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.match(html, /data-testid="admin-tab-users" aria-selected="true"/);
  const ids = Array.from(html.matchAll(/data-testid="admin-tab-([^\"]+)"/g), (m) => m[1]);
  assert.deepEqual(ids, ['users', 'posts', 'parties', 'reports', 'game-status', 'client-errors', 'seat-views', 'offseason', 'stadiums', 'ai']);
  assert.match(html, /합성 패널/);
});
