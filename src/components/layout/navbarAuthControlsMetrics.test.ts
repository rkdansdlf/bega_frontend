import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

import {
  ADMIN_BUTTON_EXPANDED_WIDTH,
  AUTH_PENDING_BUTTON_EXPANDED_WIDTH,
  COMPACT_AUTH_BUTTON_SIZE,
  LOGOUT_BUTTON_EXPANDED_WIDTH,
  PROFILE_LABEL_EXPANDED_EXTRA_WIDTH,
  getDesktopAuthControlsCompactSavings,
} from './navbarAuthControlsMetrics';

describe('desktop auth controls metrics', () => {
  it('match the literal widths the auth controls render with', async () => {
    const source = await readFile(new URL('../PublicNavbarDesktopAuthControls.tsx', import.meta.url), 'utf8');

    assert.match(source, new RegExp(`authButtonStyle\\(${AUTH_PENDING_BUTTON_EXPANDED_WIDTH}\\)`));
    assert.match(source, new RegExp(`style=\\{authButtonStyle\\(${ADMIN_BUTTON_EXPANDED_WIDTH}\\)\\}`));
    assert.match(source, new RegExp(`style=\\{authButtonStyle\\(${LOGOUT_BUTTON_EXPANDED_WIDTH}\\)\\}`));
    assert.match(
      source,
      new RegExp(`width: \`\\$\\{COMPACT_AUTH_BUTTON_SIZE \\+ \\(${PROFILE_LABEL_EXPANDED_EXTRA_WIDTH} \\* expandedProgress\\)\\}px\``),
    );
  });

  it('report the width the controls give back in icon-only mode', () => {
    const compact = COMPACT_AUTH_BUTTON_SIZE;

    assert.equal(getDesktopAuthControlsCompactSavings({ isLoggedIn: false, isAdmin: false }), 0);
    assert.equal(
      getDesktopAuthControlsCompactSavings({ isAuthBootstrapPending: true, isLoggedIn: false, isAdmin: false }),
      AUTH_PENDING_BUTTON_EXPANDED_WIDTH - compact,
    );
    assert.equal(
      getDesktopAuthControlsCompactSavings({ isLoggedIn: true, isAdmin: false }),
      PROFILE_LABEL_EXPANDED_EXTRA_WIDTH + (LOGOUT_BUTTON_EXPANDED_WIDTH - compact),
    );
    assert.equal(
      getDesktopAuthControlsCompactSavings({ isLoggedIn: true, isAdmin: true }),
      PROFILE_LABEL_EXPANDED_EXTRA_WIDTH
        + (ADMIN_BUTTON_EXPANDED_WIDTH - compact)
        + (LOGOUT_BUTTON_EXPANDED_WIDTH - compact),
    );
  });
});
