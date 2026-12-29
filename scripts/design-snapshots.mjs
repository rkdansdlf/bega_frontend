#!/usr/bin/env node
/**
 * Pixel comparison of key screens against human-approved baselines.
 *
 * Baselines live in contracts/design-snapshots/*.png. A baseline is "approved"
 * by being reviewed and merged in a pull request: `--update` only writes
 * candidates into that folder, it never makes a failing run pass on its own.
 *
 * Pixels are only comparable when every run renders the same way, so this
 * script refuses to run outside the pinned Playwright image (same Chromium,
 * same system fonts) unless DESIGN_SNAPSHOT_ALLOW_HOST=1. Use:
 *
 *   npm run design-snapshots          # compare (dev server on 127.0.0.1:5180)
 *   npm run design-snapshots:update   # write candidate baselines for review
 *
 * Determinism: fixed clock and timezone, API stubbed, external hosts blocked,
 * Pretendard served from node_modules/pretendard (the CDN copy the app loads
 * after the first interaction), animations and carets frozen.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { AUDIT_USER, installOfflineBoundary, loadPlaywright, settle, stubApi } from './reflow-320-audit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PINNED_IMAGE = 'mcr.microsoft.com/playwright:v1.63.0-noble';
export const BASELINE_DIR = path.join(ROOT, 'contracts/design-snapshots');
const REPORT_DIR = path.join(ROOT, 'reports/design-snapshots');
const FIXED_TIME = '2026-07-26T10:00:00+09:00';
const PRETENDARD_CDN = /^https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard@v1\.3\.9\/dist\/(.+)$/;

/** Screens a visitor reaches in one or two clicks; light and dark where the design differs. */
export const SCREENS = [
  { name: 'home-desktop-light', route: '/home', width: 1280, theme: 'light' },
  { name: 'home-mobile-dark', route: '/home', width: 390, theme: 'dark' },
  { name: 'mate-desktop-light', route: '/mate', width: 1280, theme: 'light' },
  { name: 'cheer-mobile-light', route: '/cheer', width: 390, theme: 'light' },
  { name: 'prediction-error-desktop-dark', route: '/prediction', width: 1280, theme: 'dark' },
  { name: 'stadium-desktop-light', route: '/stadium', width: 1280, theme: 'light' },
  { name: 'login-mobile-light', route: '/login', width: 390, theme: 'light', loggedOut: true },
  { name: 'mypage-desktop-light', route: '/mypage', width: 1280, theme: 'light' },
  { name: 'dm-thread-mobile-light', route: '/messages/@testuser', width: 390, theme: 'light', waitFor: 'textarea' },
  { name: 'not-found-desktop-light', route: '/this-route-does-not-exist', width: 1280, theme: 'light', waitFor: '[data-testid="not-found-home"]' },
];

/**
 * Per-pixel: any channel differing by more than `channel`; per-screen: more than `maxPixels` such pixels.
 * Renders in the pinned image are byte-identical run to run, so the limits are tight on purpose:
 * a 16-step colour swap on a 56px button (green-900 vs primary-dark) must fail. A ratio limit
 * would not catch it (0.17% of a 1280x900 frame).
 */
export const THRESHOLDS = { channel: 4, maxPixels: 25 };

export const comparePixels = (a, b, { channel = THRESHOLDS.channel } = {}) => {
  if (a.width !== b.width || a.height !== b.height) return { sizeMismatch: true, ratio: 1, diff: null };
  const diff = Buffer.alloc(a.data.length);
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    if (delta > channel) {
      changed += 1;
      diff[i] = 255; diff[i + 1] = 0; diff[i + 2] = 0; diff[i + 3] = 255;
    } else {
      // Faded copy of the baseline so the red pixels have context.
      diff[i] = diff[i + 1] = diff[i + 2] = 255 - Math.round((255 - (a.data[i] + a.data[i + 1] + a.data[i + 2]) / 3) * 0.25);
      diff[i + 3] = 255;
    }
  }
  return { sizeMismatch: false, ratio: changed / (a.width * a.height), changed, diff };
};

const raw = async (input) => {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

/**
 * Chrome caches scaled decodes per image file and may draw a small use of a file from the copy it already
 * scaled for a larger use. A team logo shown at 32px and 16px on /mate then rasters in one of two ways
 * (56px apart) depending on which was painted first, i.e. on machine speed; waiting or repainting does not
 * undo it. Giving every <img> its own copy of the file removes that sharing without touching the layout.
 */
const separateImageCopies = (page) => page.evaluate(() => Promise.all([...document.images].map(async (img) => {
  if (!img.currentSrc || !img.naturalWidth) return;
  const copy = URL.createObjectURL(await (await fetch(img.currentSrc)).blob());
  img.closest('picture')?.querySelectorAll('source').forEach((source) => source.remove());
  img.removeAttribute('srcset');
  img.src = copy;
  await img.decode();
})));

/** Returns the screen as painted, and the same page painted again with no scaled image shared. */
const capture = async (browser, baseUrl, screen) => {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.width > 600 ? 900 : 844 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    reducedMotion: 'reduce',
    colorScheme: screen.theme,
  });
  await context.clock.setFixedTime(new Date(FIXED_TIME));
  await installOfflineBoundary(context, baseUrl);
  await context.route(PRETENDARD_CDN, (route) => {
    const [, rest] = route.request().url().match(PRETENDARD_CDN);
    const file = path.join(ROOT, 'node_modules/pretendard/dist', rest.replace('.min.css', '.css'));
    if (!existsSync(file)) return route.abort();
    return route.fulfill({
      status: 200,
      body: readFileSync(file),
      contentType: file.endsWith('.css') ? 'text/css' : 'font/woff2',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  if (screen.loggedOut) {
    await context.route((url) => /^\/api(?:\/|$)/.test(new URL(url).pathname), (route) => route.fulfill({
      status: 503, contentType: 'application/json', body: '{"success":false}',
    }));
  } else {
    await stubApi(context, { pageOrigin: baseUrl });
  }
  await context.addInitScript(([user, theme]) => {
    if (user) {
      window.__BEGA_TEST_AUTH_PROFILE__ = { data: user };
      try { window.localStorage.setItem('auth-bootstrap-hint', '1'); } catch { /* storage unavailable */ }
    }
    try { window.localStorage.setItem('kbo-theme', theme); } catch { /* storage unavailable */ }
  }, [screen.loggedOut ? null : AUDIT_USER, screen.theme]);
  const page = await context.newPage();
  try {
    await page.goto(new URL(screen.route, baseUrl).toString(), { waitUntil: 'commit' });
    await settle(page);
    if (screen.waitFor) await page.waitForSelector(screen.waitFor, { timeout: 15_000 });
    // The app loads Pretendard after the first interaction; trigger it without moving anything.
    await page.evaluate(() => window.dispatchEvent(new Event('keydown')));
    await page.waitForFunction(() => [...document.fonts].some((f) => /Pretendard/i.test(f.family) && f.status === 'loaded'), null, { timeout: 15_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
    // Lazy chunks (the desktop nav menu, for one) mount ~1.5s after load: wait until
    // the DOM has been quiet for a second and no loading placeholder is left on screen.
    await page.evaluate(() => new Promise((resolve) => {
      let timer;
      const done = () => { observer.disconnect(); resolve(); };
      const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 1000); });
      observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      timer = setTimeout(done, 1000);
      setTimeout(done, 12_000);
    }));
    await page.waitForFunction(() => ![...document.querySelectorAll('.animate-pulse,[aria-busy="true"]')]
      .some((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; }),
    null, { timeout: 10_000 }).catch(() => { throw new Error(`${screen.name}: loading placeholders still on screen`); });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    // Settle every image before the shot: the dock's chatbot mascot is a 4776x5000 PNG drawn at 20px,
    // and Chrome rasters it differently (113px) depending on whether its decode finished before the
    // first paint. Wait for each decode, then two frames so the decoded images are repainted.
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.waitForTimeout(300);
    const shot = await page.screenshot({ animations: 'disabled' });
    await separateImageCopies(page);
    await page.waitForTimeout(300);
    return { shot, unsharedShot: await page.screenshot({ animations: 'disabled' }) };
  } finally {
    await context.close();
  }
};

const main = async () => {
  const update = process.argv.includes('--update');
  if (process.env.DESIGN_SNAPSHOT_IN_CONTAINER !== '1' && process.env.DESIGN_SNAPSHOT_ALLOW_HOST !== '1') {
    console.error(`design-snapshots: run inside ${PINNED_IMAGE} (npm run design-snapshots), or set DESIGN_SNAPSHOT_ALLOW_HOST=1 to experiment locally; host renders are not comparable to the baselines.`);
    process.exit(2);
  }
  const baseUrl = process.env.DESIGN_INTEGRITY_BASE_URL ?? 'http://127.0.0.1:5180';
  const only = process.env.DESIGN_SNAPSHOT_ONLY?.split(',');
  const module = await loadPlaywright();
  const playwright = module.chromium ? module : module.default;
  const browser = await playwright.chromium.launch({ headless: true });
  mkdirSync(REPORT_DIR, { recursive: true });
  mkdirSync(BASELINE_DIR, { recursive: true });
  const failures = [];
  try {
    for (const screen of SCREENS.filter((s) => !only || only.includes(s.name))) {
      const { shot, unsharedShot } = await capture(browser, baseUrl, screen);
      const baselinePath = path.join(BASELINE_DIR, `${screen.name}.png`);
      writeFileSync(path.join(REPORT_DIR, `${screen.name}.actual.png`), shot);
      if (update) {
        writeFileSync(baselinePath, shot);
        console.log(`candidate  ${screen.name} -> ${path.relative(ROOT, baselinePath)} (review and approve in the PR)`);
        continue;
      }
      if (!existsSync(baselinePath)) {
        failures.push(screen.name);
        console.log(`MISSING    ${screen.name}: no approved baseline`);
        continue;
      }
      const [expected, actual] = await Promise.all([raw(baselinePath), raw(shot)]);
      const result = comparePixels(expected, actual);
      if (result.sizeMismatch) {
        failures.push(screen.name);
        console.log(`SIZE       ${screen.name}: ${expected.width}x${expected.height} -> ${actual.width}x${actual.height}`);
      } else if (result.changed > THRESHOLDS.maxPixels) {
        // A real design change shows in both shots; only the image-cache difference disappears in the second.
        const unshared = comparePixels(expected, await raw(unsharedShot));
        if (!unshared.sizeMismatch && unshared.changed <= THRESHOLDS.maxPixels) {
          console.log(`ok         ${screen.name}: ${unshared.changed} pixels changed (${result.changed} before separating shared image decodes)`);
          continue;
        }
        failures.push(screen.name);
        const diffPath = path.join(REPORT_DIR, `${screen.name}.diff.png`);
        await sharp(result.diff, { raw: { width: actual.width, height: actual.height, channels: 4 } }).png().toFile(diffPath);
        console.log(`DIFF       ${screen.name}: ${result.changed} pixels changed (limit ${THRESHOLDS.maxPixels}) -> ${path.relative(ROOT, diffPath)}`);
      } else {
        console.log(`ok         ${screen.name}: ${result.changed} pixels changed`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.log(`design-snapshots: ${failures.length} screen(s) differ from the approved baseline. If the change is intended, run npm run design-snapshots:update and get the new PNGs approved in review.`);
    process.exitCode = 1;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
