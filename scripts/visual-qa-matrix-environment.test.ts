import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertDesktopEnvironment,
  desktopEnvironmentBlockers,
  monitorTrustedInput,
  readDesktopMetrics,
  type MatrixEnvironment,
  type DesktopMetrics,
} from './visual-qa-matrix-environment';

const environment: MatrixEnvironment = {
  id: 'example',
  browser: 'webkit',
  viewport: { id: 'mobile', width: 320, height: 844, orientation: 'portrait' },
  colorScheme: 'dark',
  motionPreference: 'reduce',
  textScale: 1,
  browserZoom: 1,
  safeArea: 'none',
  inputMode: 'keyboard',
};

const metrics: DesktopMetrics = {
  width: 320,
  height: 844,
  orientation: 'portrait',
  mediaColorScheme: 'dark',
  mediaReducedMotion: true,
  mediumFontPx: 16,
  visualViewportScale: 1,
  devicePixelRatio: 1,
  safeAreaInsets: [0, 0, 0, 0],
  lastTrustedInput: 'keyboard',
};

test('desktop execution identifies each missing native capability', () => {
  assert.deepEqual(desktopEnvironmentBlockers({
    ...environment, textScale: 2, browserZoom: 2, safeArea: 'notched', inputMode: 'soft-keyboard',
  }), ['textScale', 'browserZoom', 'safeArea', 'inputMode']);
  assert.deepEqual(desktopEnvironmentBlockers(environment), []);
});

test('requested browser settings have to match trusted input and measured media and geometry', () => {
  assert.doesNotThrow(() => assertDesktopEnvironment(environment, 'webkit', metrics));
  assert.throws(() => assertDesktopEnvironment(environment, 'chromium', metrics), /browser/);
  assert.throws(() => assertDesktopEnvironment(environment, 'webkit', { ...metrics, width: 321 }), /viewport/);
  assert.throws(() => assertDesktopEnvironment(environment, 'webkit', { ...metrics, lastTrustedInput: null }), /inputMode/);
  assert.throws(() => assertDesktopEnvironment(environment, 'webkit', { ...metrics, mediaReducedMotion: false }), /motionPreference/);
  assert.throws(() => assertDesktopEnvironment(environment, 'webkit', { ...metrics, safeAreaInsets: [0, 1, 0, 0] }), /safeArea/);
});

test('browser probes serialize without transpiler helpers', () => {
  assert.doesNotMatch(monitorTrustedInput.toString(), /__name/);
  assert.doesNotMatch(readDesktopMetrics.toString(), /__name/);
});
