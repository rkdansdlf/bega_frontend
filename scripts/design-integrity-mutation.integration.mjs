#!/usr/bin/env node
/**
 * Measures whether the design integrity gate can actually see design defects.
 *
 * Each mutation injects one visible defect into a live page (the kind a person
 * notices within a few clicks) and expects a specific rule to fire. Benign
 * mutations change the page in ways that are *not* defects and must not fire
 * anything new. The run reports detection rate and false-positive count, and
 * fails below the thresholds.
 *
 *   DESIGN_INTEGRITY_BASE_URL     app origin (default http://127.0.0.1:5180)
 *   DESIGN_INTEGRITY_MIN_DETECTION minimum detection ratio (default 0.9)
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { AUDIT_USER, installOfflineBoundary, loadPlaywright, settle, stubApi } from './reflow-320-audit.mjs';
import { designIntegrityProbe, evaluateOverlayLeak, scrollLockState } from './lib/design-integrity-probe.mjs';

const firstVisible = (selector) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find((el) => el.getBoundingClientRect().width > 0)`;

/** `apply` is page-side source evaluated with `new Function`, so it stays serialisable. */
export const MUTATIONS = [
  // label-centering
  { name: 'nav label pinned to top of its pill', route: '/mate', width: 1280, rule: 'label-centering',
    apply: `${firstVisible('nav[aria-label="주 메뉴"] a')}.style.alignItems = 'flex-start';` },
  { name: 'nav label pushed down by asymmetric padding', route: '/mate', width: 1280, rule: 'label-centering',
    apply: `const a = ${firstVisible('nav[aria-label="주 메뉴"] a')}; a.style.paddingTop = '14px'; a.style.boxSizing = 'border-box'; a.style.alignItems = 'flex-start';` },
  { name: 'primary button label dropped to bottom', route: '/this-route-does-not-exist', width: 1280, rule: 'label-centering',
    apply: `const b = document.querySelector('[data-testid="not-found-home"]'); b.style.display = 'flex'; b.style.alignItems = 'flex-end'; b.style.height = '56px';` },
  { name: 'tall secondary button with label at top', route: '/this-route-does-not-exist', width: 390, rule: 'label-centering',
    apply: `const b = document.querySelector('[data-testid="not-found-back"]'); b.style.display = 'flex'; b.style.alignItems = 'flex-start'; b.style.height = '64px';` },
  { name: 'login submit label misaligned', route: '/login', width: 390, rule: 'label-centering', loggedOut: true,
    apply: `const b = [...document.querySelectorAll('form button[type="submit"]')].find((el) => el.getBoundingClientRect().width > 0); b.style.display = 'flex'; b.style.alignItems = 'flex-start'; b.style.height = '60px';` },

  // control-escape / document-overflow
  { name: 'button shoved past the right edge', route: '/this-route-does-not-exist', width: 390, rule: 'control-escape',
    apply: `document.querySelector('[data-testid="not-found-back"]').style.transform = 'translateX(260px)';` },
  { name: 'control cut by overflow-hidden card', route: '/this-route-does-not-exist', width: 1280, rule: 'control-escape',
    apply: `const b = document.querySelector('[data-testid="not-found-home"]'); b.parentElement.style.overflow = 'hidden'; b.parentElement.style.position = 'relative'; b.style.position = 'absolute'; b.style.left = '-120px';` },
  { name: 'DM delete button regression (absolute outside gutter)', route: '/messages/@testuser', width: 390, rule: 'document-overflow', waitFor: '[aria-label="메시지 삭제"]',
    apply: `const b = document.querySelector('[aria-label="메시지 삭제"]'); b.style.position = 'absolute'; b.style.right = '-16px'; b.style.top = '-16px';` },
  { name: 'wide banner forces horizontal scroll', route: '/home', width: 390, rule: 'document-overflow',
    apply: `const d = document.createElement('div'); d.style.width = '520px'; d.style.height = '20px'; document.querySelector('main, #root').appendChild(d);` },
  { name: 'fixed-width table row on mobile', route: '/notice', width: 390, rule: 'document-overflow',
    apply: `const d = document.createElement('div'); d.style.minWidth = '480px'; d.textContent = 'x'; (document.querySelector('main') ?? document.body).prepend(d);` },

  // chrome-occlusion
  { name: 'bottom tab bar taller than page padding', route: '/this-route-does-not-exist', width: 390, rule: 'chrome-occlusion',
    apply: `const n = document.createElement('nav'); n.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:420px;background:#fff;z-index:60'; document.body.appendChild(n);` },
  { name: 'sticky header grown over first controls', route: '/this-route-does-not-exist', width: 1280, rule: 'chrome-occlusion',
    apply: `const h = document.createElement('header'); h.style.cssText = 'position:fixed;left:0;right:0;top:0;height:600px;background:#fff;z-index:60'; document.body.appendChild(h);` },
  { name: 'floating action button parked on a button of a non-scrolling page', route: '/this-route-does-not-exist', width: 390, rule: 'chrome-occlusion',
    apply: `const r = document.querySelector('[data-testid="not-found-back"]').getBoundingClientRect(); const f = document.createElement('button'); f.setAttribute('aria-label', 'floating'); f.style.cssText = 'position:fixed;z-index:9999;width:56px;height:56px;border-radius:9999px;left:' + (r.left + r.width / 2 - 28) + 'px;top:' + (r.top + r.height / 2 - 28) + 'px'; document.body.appendChild(f);` },

  // brand-palette
  { name: 'primary CTA switched to emerald-600', route: '/this-route-does-not-exist', width: 1280, rule: 'brand-palette',
    apply: `document.querySelector('[data-testid="not-found-home"]').style.backgroundColor = '#059669';` },
  { name: 'chatbot launcher back to green-900', route: '/mypage', width: 1280, rule: 'brand-palette',
    apply: `document.querySelector('[data-testid="chatbot-request-launcher"], [data-testid="chatbot-floating-button"]').style.backgroundColor = '#14532d';` },
  { name: 'near-miss primary (#245a4b)', route: '/this-route-does-not-exist', width: 390, rule: 'brand-palette',
    apply: `document.querySelector('[data-testid="not-found-home"]').style.backgroundColor = '#245a4b';` },
  { name: 'tailwind green-700 CTA', route: '/home', width: 1280, rule: 'brand-palette',
    apply: `const b = [...document.querySelectorAll('button')].find((el) => el.getBoundingClientRect().width > 0 && el.innerText.trim()); b.style.backgroundColor = '#15803d';` },

  // text-contrast
  { name: 'cheer type badge back to fixed #8fb4de (light theme)', route: '/cheer', width: 390, rule: 'text-contrast',
    apply: `const b = [...document.querySelectorAll('[data-testid="cheer-post-card"] span')].find((el) => el.textContent.trim() === '응원' && el.getBoundingClientRect().width > 0); b.className = 'shrink-0 rounded-full px-2 py-0.5 text-body font-bold'; b.style.backgroundColor = 'rgba(49, 82, 136, 0.2)'; b.style.color = '#8fb4de';` },
  { name: 'cheer inactive tab label back to slate-500', route: '/cheer', width: 1280, rule: 'text-contrast',
    apply: `document.querySelector('[data-testid="cheer-tab-popular"]').style.color = 'rgb(100, 116, 139)';` },
  { name: 'muted helper text set to slate-400 on white', route: '/this-route-does-not-exist', width: 390, rule: 'text-contrast',
    apply: `const p = document.createElement('p'); p.textContent = '도움말 문구'; p.style.cssText = 'color:#94a3b8;background:#fff;font-size:14px'; (document.querySelector('main') ?? document.body).prepend(p);` },

  { name: 'selected tab pill (absolute underlay) turned white under white label', route: '/mate', width: 1280, rule: 'text-contrast',
    apply: `const t = document.querySelector('[data-testid="mate-status-tab-all"]'); const pill = [...t.querySelectorAll('span')].find((el) => getComputedStyle(el).position === 'absolute'); pill.style.backgroundColor = '#ffffff';` },

  // row-alignment
  { name: 'cheer dock write label dropped below the other tab labels', route: '/cheer', width: 390, rule: 'row-alignment',
    // PR 147 replaced the raised write button with a flat page-action bar, so the old mutation (dropping the
    // raised button's negative margin) changed nothing. This one pushes the write label down within the bar.
    apply: `document.querySelector('[data-testid="cheer-bottom-nav-write"] span').style.marginTop = '14px';` },
  { name: 'one cheer feed tab label pushed down', route: '/cheer', width: 1280, rule: 'row-alignment',
    apply: `const b = document.querySelector('[data-testid="cheer-tab-following"]'); b.style.alignItems = 'flex-end'; b.style.paddingBottom = '2px'; b.style.minHeight = '60px';` },
  { name: 'wrapped cheer feed tab label pushed to the bottom of its tab', route: '/cheer', width: 1280, rule: 'row-alignment',
    apply: `const tabs = [...document.querySelector('[data-testid="cheer-tab-following"]').parentElement.children]; tabs.forEach((t) => { t.style.display = 'inline-flex'; t.style.alignItems = 'center'; t.style.minHeight = '72px'; }); const b = document.querySelector('[data-testid="cheer-tab-following"]'); b.style.whiteSpace = 'normal'; b.style.maxWidth = '2.5em'; b.style.minHeight = '160px'; b.style.alignItems = 'flex-end';` },

  { name: 'centred dock items with one label wrapped drop the other icons', route: '/home', width: 390, rule: 'row-alignment', loggedOut: true, waitFor: '[data-testid="public-navbar-bottom-stadium"]',
    apply: `document.querySelectorAll('[data-testid^="public-navbar-bottom-"], [data-testid="public-mobile-chatbot-tab"]').forEach((a) => { a.style.justifyContent = 'center'; a.style.paddingTop = '0'; a.style.minHeight = '72px'; }); document.querySelector('[data-testid="public-navbar-bottom-stadium"] [data-mobile-chrome-label]').style.maxWidth = '2.2em';` },

  // tab-clipped
  { name: 'home season tabs forced into one scrolling row at normal text', route: '/home', width: 390, rule: 'tab-clipped',
    apply: `const t = document.querySelector('[role="tablist"][aria-label="경기 구분 선택"]'); t.style.display = 'flex'; t.style.overflowX = 'auto'; t.querySelectorAll('[role="tab"]').forEach((tab) => { tab.style.flex = '0 0 auto'; tab.style.minWidth = '12rem'; });` },

  { name: 'home season tab list wider than its card at normal text', route: '/home', width: 390, rule: 'tab-clipped',
    apply: `const t = document.querySelector('[role="tablist"][aria-label="경기 구분 선택"]'); t.style.setProperty('width', 'calc(100% + 32px)', 'important'); t.style.setProperty('max-width', 'none', 'important'); t.style.setProperty('flex', 'none', 'important');` },

  // popover-out-of-view
  { name: 'emoji picker opened below the fold of the write dialog body', route: '/cheer/write', width: 1280, rule: 'popover-out-of-view', waitFor: '[data-testid="cheer-write-emoji"]',
    apply: `const host = document.querySelector('[data-testid="cheer-write-emoji"]').parentElement; const p = document.createElement('div'); p.style.cssText = 'position:absolute;left:0;z-index:50;width:300px;height:320px;background:#fff;top:100%;margin-top:8px'; for (let i = 0; i < 6; i++) { const b = document.createElement('button'); b.textContent = 'emoji ' + i; p.appendChild(b); } host.appendChild(p);` },

  // overlay-leak (journey-level)
  { name: 'drawer closes but leaves body scroll-locked', route: '/home', width: 390, rule: 'overlay-leak', overlay: true,
    apply: `document.body.style.overflow = 'hidden';` },
  { name: 'drawer closes but leaves its backdrop', route: '/home', width: 390, rule: 'overlay-leak', overlay: true,
    apply: `const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:70'; document.body.appendChild(d);` },
  { name: 'html left overflow hidden after close', route: '/home', width: 390, rule: 'overlay-leak', overlay: true,
    apply: `document.documentElement.style.overflow = 'hidden';` },
];

/** Changes that are not defects: the gate must stay quiet. */
export const BENIGN = [
  { name: 'home season tabs get tighter padding but all stay in view', route: '/home', width: 390,
    apply: `document.querySelectorAll('[role="tablist"][aria-label="경기 구분 선택"] [role="tab"]').forEach((tab) => { tab.style.paddingInline = '4px'; });` },
  { name: 'CTA recoloured to another brand token', route: '/this-route-does-not-exist', width: 1280,
    apply: `document.querySelector('[data-testid="not-found-home"]').style.backgroundColor = 'rgb(var(--brand-primary-hover))';` },
  { name: 'button made taller but still centred', route: '/this-route-does-not-exist', width: 390,
    apply: `const b = document.querySelector('[data-testid="not-found-home"]'); b.style.display = 'flex'; b.style.alignItems = 'center'; b.style.justifyContent = 'center'; b.style.height = '64px';` },
  { name: 'content scrolled under sticky header mid-page', route: '/notice', width: 390,
    apply: `window.scrollTo({ top: 200, behavior: 'instant' });` },
  { name: 'intentional horizontal chip scroller', route: '/home', width: 390,
    apply: `const s = document.createElement('div'); s.style.cssText = 'display:flex;gap:8px;overflow-x:auto;width:100%'; for (let i = 0; i < 12; i++) { const b = document.createElement('button'); b.textContent = 'chip ' + i; b.style.cssText = 'flex:none;min-width:80px;height:36px'; s.appendChild(b); } (document.querySelector('main') ?? document.body).prepend(s);` },
  { name: 'cheer type badge recoloured to another readable pair', route: '/cheer', width: 390,
    apply: `const b = [...document.querySelectorAll('[data-testid="cheer-post-card"] span')].find((el) => el.textContent.trim() === '응원' && el.getBoundingClientRect().width > 0); b.style.backgroundColor = '#e0f2fe'; b.style.color = '#0c4a6e';` },
  { name: 'all cheer dock labels shifted together', route: '/cheer', width: 390,
    apply: `document.querySelectorAll('nav [data-mobile-chrome-label]').forEach((el) => { el.style.transform = 'translateY(2px)'; el.style.position = 'relative'; el.style.top = '1px'; });` },
  { name: 'one centred cheer feed tab label wraps onto more lines', route: '/cheer', width: 1280,
    apply: `const tabs = [...document.querySelector('[data-testid="cheer-tab-following"]').parentElement.children]; tabs.forEach((t) => { t.style.display = 'inline-flex'; t.style.alignItems = 'center'; t.style.minHeight = '72px'; }); const b = document.querySelector('[data-testid="cheer-tab-following"]'); b.style.whiteSpace = 'normal'; b.style.maxWidth = '2.5em';` },
  { name: 'top-aligned dock item with one label wrapped', route: '/home', width: 390, loggedOut: true, waitFor: '[data-testid="public-navbar-bottom-stadium"]',
    apply: `document.querySelector('[data-testid="public-navbar-bottom-stadium"] [data-mobile-chrome-label]').style.maxWidth = '2.2em';` },
  { name: 'emoji picker opened above its button inside the write dialog body', route: '/cheer/write', width: 1280, waitFor: '[data-testid="cheer-write-emoji"]',
    apply: `const host = document.querySelector('[data-testid="cheer-write-emoji"]').parentElement; const p = document.createElement('div'); p.style.cssText = 'position:absolute;left:0;z-index:50;width:300px;height:320px;background:#fff;bottom:100%;margin-bottom:8px'; for (let i = 0; i < 6; i++) { const b = document.createElement('button'); b.textContent = 'emoji ' + i; p.appendChild(b); } host.appendChild(p);` },
  { name: 'modal dialog over the page', route: '/this-route-does-not-exist', width: 390,
    apply: `const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:80'; document.body.appendChild(d);` },
];

const keyOf = (f) => `${f.rule}|${f.target}|${f.detail}`;

const main = async () => {
  const baseUrl = process.env.DESIGN_INTEGRITY_BASE_URL ?? 'http://127.0.0.1:5180';
  const minDetection = Number(process.env.DESIGN_INTEGRITY_MIN_DETECTION ?? 0.9);
  const module = await loadPlaywright();
  const playwright = module.chromium ? module : module.default;
  const browser = await playwright.chromium.launch({ headless: true });

  const open = async ({ route, width, loggedOut, waitFor }) => {
    const context = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 } });
    await installOfflineBoundary(context, baseUrl);
    if (loggedOut) {
      await context.route((url) => /^\/api(?:\/|$)/.test(new URL(url).pathname), (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
    } else {
      await stubApi(context, { pageOrigin: baseUrl });
      await context.addInitScript((user) => {
        window.__BEGA_TEST_AUTH_PROFILE__ = { data: user };
        try { window.localStorage.setItem('auth-bootstrap-hint', '1'); } catch { /* storage unavailable */ }
      }, AUDIT_USER);
    }
    const page = await context.newPage();
    await page.goto(new URL(route, baseUrl).toString(), { waitUntil: 'commit' });
    await settle(page);
    if (waitFor) await page.waitForSelector(waitFor, { timeout: 10_000 });
    await page.waitForTimeout(400);
    return page;
  };
  const inject = (page, source) => page.evaluate((code) => { new Function(code)(); }, source);

  const results = [];
  try {
    for (const m of MUTATIONS) {
      const page = await open(m);
      try {
        let fired;
        if (m.overlay) {
          const before = await page.evaluate(scrollLockState);
          await page.locator('[aria-label="메뉴 열기"]').first().click();
          await page.waitForTimeout(500);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(700);
          const clean = evaluateOverlayLeak(before, await page.evaluate(scrollLockState));
          await inject(page, m.apply);
          const leaked = evaluateOverlayLeak(before, await page.evaluate(scrollLockState));
          fired = clean.length === 0 && leaked.length > 0 ? leaked : [];
        } else {
          const baseline = new Set((await page.evaluate(designIntegrityProbe)).map(keyOf));
          await inject(page, m.apply);
          await page.waitForTimeout(150);
          fired = (await page.evaluate(designIntegrityProbe)).filter((f) => f.rule === m.rule && !baseline.has(keyOf(f))).map((f) => `${f.target}: ${f.detail}`);
        }
        results.push({ kind: 'defect', name: m.name, rule: m.rule, detected: fired.length > 0, evidence: fired.slice(0, 2) });
      } catch (error) {
        results.push({ kind: 'defect', name: m.name, rule: m.rule, detected: false, evidence: [`mutation could not run: ${String(error).slice(0, 160)}`] });
      }
      await page.context().close();
    }
    for (const m of BENIGN) {
      const page = await open(m);
      try {
        const baseline = new Set((await page.evaluate(designIntegrityProbe)).map(keyOf));
        await inject(page, m.apply);
        await page.waitForTimeout(150);
        const fresh = (await page.evaluate(designIntegrityProbe)).filter((f) => !baseline.has(keyOf(f)));
        results.push({ kind: 'benign', name: m.name, falsePositive: fresh.length > 0, evidence: fresh.slice(0, 2).map((f) => `${f.rule} ${f.target}: ${f.detail}`) });
      } catch (error) {
        results.push({ kind: 'benign', name: m.name, falsePositive: true, evidence: [`benign change could not run: ${String(error).slice(0, 160)}`] });
      }
      await page.context().close();
    }
  } finally {
    await browser.close();
  }

  const defects = results.filter((r) => r.kind === 'defect');
  const detected = defects.filter((r) => r.detected).length;
  const falsePositives = results.filter((r) => r.kind === 'benign' && r.falsePositive);
  for (const r of results) {
    const ok = r.kind === 'defect' ? r.detected : !r.falsePositive;
    console.log(`${ok ? 'ok  ' : 'MISS'} [${r.kind}${r.rule ? `:${r.rule}` : ''}] ${r.name}${ok ? '' : ` — ${r.evidence.join(' | ') || 'nothing fired'}`}`);
  }
  const ratio = detected / defects.length;
  console.log(`detection ${detected}/${defects.length} (${Math.round(ratio * 100)}%), false positives ${falsePositives.length}/${BENIGN.length}`);
  if (ratio < minDetection || falsePositives.length > 0) process.exitCode = 1;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
