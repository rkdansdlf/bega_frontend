import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { OffseasonMovement } from './offseasonListTypes';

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
    if (url.endsWith('/src/components/ui/plain-dialog.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { createElement } from 'react';
          export default function PlainDialog({ open, children }) {
            return open ? createElement('section', { 'data-testid': 'fixture-dialog' }, children) : null;
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { OffseasonMovementDetailPanel } = await import('./OffseasonMovementDetailPanel');

const movementFixture: OffseasonMovement = {
  id: 1,
  date: '2099-02-03',
  section: 'FIXTURE',
  team: 'FIXTURE_TEAM',
  player: 'Fixture Player',
  summary: 'Synthetic fixture summary',
  remarks: 'Synthetic fixture note',
  isBigEvent: false,
  estimatedAmount: 0,
  sourceLabel: 'Fixture source',
};

const renderPanel = (sourceUrl: string) => renderToStaticMarkup(createElement(OffseasonMovementDetailPanel, {
  movement: { ...movementFixture, sourceUrl },
  isMobile: false,
  open: true,
  onOpenChange() {},
}));

test('offseason detail panel omits unsafe source links', () => {
  const html = renderPanel(' JaVaScRiPt:alert(1) ');

  assert.match(html, /Fixture source/);
  assert.doesNotMatch(html, /<a\b/);
  assert.doesNotMatch(html, /javascript:/i);
});

test('offseason detail panel keeps a normal HTTPS source link', () => {
  const html = renderPanel('https://example.invalid/fixture-source');

  assert.match(html, /<a\b[^>]*href="https:\/\/example\.invalid\/fixture-source"/);
  assert.match(html, /원문 출처 열기/);
});
