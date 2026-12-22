import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminOffseasonMovement } from '../../types/admin';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/src/components/common/TeamLogo.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { createElement } from 'react';
          export default function TeamLogo({ team }) {
            return createElement('span', { 'data-testid': 'fixture-team-logo' }, team);
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { default: OffseasonMovementAdminResultsRuntime } = await import('./OffseasonMovementAdminResultsRuntime');

const movementFixture: AdminOffseasonMovement = {
  id: 1,
  movementDate: '2099-02-03',
  section: 'FIXTURE',
  teamCode: 'FIXTURE_TEAM',
  playerName: 'Fixture Player',
  summary: 'Synthetic fixture summary',
  sourceLabel: 'Fixture source',
};

const renderResults = (sourceUrl: string) => {
  const movement = { ...movementFixture, sourceUrl };
  return renderToStaticMarkup(createElement(OffseasonMovementAdminResultsRuntime, {
    csvReport: null,
    movements: [movement],
    filteredMovements: [movement],
    loading: false,
    activeQualityOption: { value: 'all', label: '전체', hint: 'fixture' },
    onOpenEditDialog() {},
    onDeleteTargetChange() {},
  }));
};

test('admin offseason results omit unsafe source links', () => {
  const html = renderResults('  data:text/html,fixture  ');

  assert.match(html, /Fixture source/);
  assert.match(html, /링크 없음/);
  assert.doesNotMatch(html, /data-testid="admin-offseason-source-1"/);
  assert.doesNotMatch(html, /href="data:/i);
});

test('admin offseason results keep a normal HTTPS source link', () => {
  const html = renderResults('https://example.invalid/fixture-source');

  assert.match(html, /href="https:\/\/example\.invalid\/fixture-source"/);
  assert.match(html, /data-testid="admin-offseason-source-1"/);
});
