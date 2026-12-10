export type MatrixEnvironment = {
  id: string;
  browser: 'chromium' | 'webkit';
  viewport: { id: string; width: number; height: number; orientation: 'portrait' | 'landscape' };
  colorScheme: 'light' | 'dark';
  motionPreference: 'no-preference' | 'reduce';
  textScale: number;
  browserZoom: number;
  safeArea: 'none' | 'notched';
  inputMode: 'pointer' | 'keyboard' | 'soft-keyboard';
};

type TrustedInput = 'pointer' | 'keyboard';
type InstrumentedWindow = Window & { __vqaLastTrustedInput?: TrustedInput };

export type DesktopMetrics = {
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  mediaColorScheme: MatrixEnvironment['colorScheme'];
  mediaReducedMotion: boolean;
  mediumFontPx: number;
  visualViewportScale: number | null;
  devicePixelRatio: number;
  safeAreaInsets: number[];
  lastTrustedInput: TrustedInput | null;
};

export const desktopEnvironmentBlockers = (environment: MatrixEnvironment) => [
  ...(environment.textScale === 1 ? [] : ['textScale']),
  ...(environment.browserZoom === 1 ? [] : ['browserZoom']),
  ...(environment.safeArea === 'none' ? [] : ['safeArea']),
  ...(environment.inputMode === 'soft-keyboard' ? ['inputMode'] : []),
];

export function assertDesktopEnvironment(environment: MatrixEnvironment, browser: string, metrics: DesktopMetrics) {
  const mismatches = desktopEnvironmentBlockers(environment);
  if (browser !== environment.browser) mismatches.push('browser');
  if (metrics.width !== environment.viewport.width || metrics.height !== environment.viewport.height
    || metrics.orientation !== environment.viewport.orientation) mismatches.push('viewport');
  if (metrics.mediaColorScheme !== environment.colorScheme) mismatches.push('colorScheme');
  if (metrics.mediaReducedMotion !== (environment.motionPreference === 'reduce')) mismatches.push('motionPreference');
  if (metrics.mediumFontPx !== 16) mismatches.push('textScale');
  if (metrics.visualViewportScale !== 1 || metrics.devicePixelRatio !== 1) mismatches.push('browserZoom');
  if (metrics.safeAreaInsets.length !== 4 || metrics.safeAreaInsets.some((inset) => inset !== 0)) mismatches.push('safeArea');
  if (metrics.lastTrustedInput !== environment.inputMode) mismatches.push('inputMode');
  if (mismatches.length) throw new Error(`Environment observation mismatch: ${[...new Set(mismatches)].join(', ')}`);
}

export function monitorTrustedInput() {
  const target = window as InstrumentedWindow;
  target.__vqaLastTrustedInput = undefined;
  document.addEventListener('keydown', (event) => {
    if (event.isTrusted) target.__vqaLastTrustedInput = 'keyboard';
  }, true);
  document.addEventListener('pointermove', (event) => {
    if (event.isTrusted) target.__vqaLastTrustedInput = 'pointer';
  }, true);
  document.addEventListener('pointerdown', (event) => {
    if (event.isTrusted) target.__vqaLastTrustedInput = 'pointer';
  }, true);
}

export function readDesktopMetrics(): DesktopMetrics {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;font-size:medium;'
    + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const safeAreaInsets = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
  const mediumFontPx = parseFloat(style.fontSize);
  probe.remove();
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    orientation: matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape',
    mediaColorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    mediaReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    visualViewportScale: window.visualViewport?.scale ?? null,
    devicePixelRatio: window.devicePixelRatio,
    mediumFontPx,
    safeAreaInsets,
    lastTrustedInput: (window as InstrumentedWindow).__vqaLastTrustedInput ?? null,
  };
}
