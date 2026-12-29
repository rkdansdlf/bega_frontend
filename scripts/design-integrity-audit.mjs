#!/usr/bin/env node
/**
 * Design integrity gate: runs scripts/lib/design-integrity-probe.mjs over every
 * route and over click journeys, then compares the findings against a reviewed
 * exception contract. Fails on any finding not in the contract and on any
 * contract entry that no longer matches (so exceptions cannot rot).
 *
 *   DESIGN_INTEGRITY_BASE_URL  app origin (default http://127.0.0.1:5180)
 *   DESIGN_INTEGRITY_WIDTHS    comma list (default 1280,390)
 *   DESIGN_INTEGRITY_THEMES    comma list (default light,dark)
 *   DESIGN_INTEGRITY_ROUTES    comma list (default: reflow audit route set)
 *   DESIGN_INTEGRITY_REPORT    report path (default reports/design-integrity-report.json)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  AUDIT_USER, AUTHED_ROUTES, LOGGED_OUT_ROUTES, PUBLIC_ROUTES,
  installOfflineBoundary, loadPlaywright, settle, stubApi,
} from './reflow-320-audit.mjs';
import { findFixture } from './reflow-320-fixtures.mjs';
import { designIntegrityProbe, evaluateOverlayLeak, scrollLockState } from './lib/design-integrity-probe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONTRACT_PATH = path.join(ROOT, 'contracts/design-integrity-exceptions-v1.json');

const list = (value, fallback) => (value ? value.split(',').map((item) => item.trim()).filter(Boolean) : fallback);

// Stadiums other than Jamsil, each with its own seat map component: [stadiumId, name, team].
const SEAT_MAP_STADIUMS = [
  ['DAEGU', '대구 삼성 라이온즈파크', '삼성'],
  ['INCHEON', '인천 SSG 랜더스필드', 'SSG'],
  ['DAEJEON', '대전 한화생명볼파크', '한화'],
  ['GOCHEOK', '고척 스카이돔', '키움'],
  ['GWANGJU', '광주 기아 챔피언스필드', 'KIA'],
  ['CHANGWON', '창원 NC 파크', 'NC'],
  ['SAJIK', '부산 사직야구장', '롯데'],
  ['SUWON', '수원 KT 위즈파크', 'KT'],
];
// Suwon's blocks carry no testid, so its SVG buttons are matched by aria-pressed.
const NO_SEARCH_TOGGLE = new Set(['GWANGJU', 'CHANGWON']);
const SEAT_BLOCK_SELECTOR = '[role="button"][data-testid*="-seat-block-"], [role="button"][data-testid$="-hit-area"], [data-testid*="-seat-block-"] [role="button"], svg [role="button"][aria-pressed]';

export const JOURNEYS = [
  {
    name: 'desktop main navigation',
    width: 1280,
    start: '/home',
    // Every step is a click a visitor makes; the probe runs after each one.
    steps: ['구장가이드', '같이가요', '응원석', '전력분석실'].map((label) => ({
      label: `click nav "${label}"`,
      run: (page) => page.locator('nav[aria-label="주 메뉴"]').getByText(label, { exact: true }).first().click(),
    })),
  },
  {
    name: 'mobile menu drawer open/close',
    width: 390,
    start: '/home',
    overlay: {
      open: (page) => page.locator('[aria-label="메뉴 열기"]').first().click(),
      close: (page) => page.keyboard.press('Escape'),
    },
  },
  {
    name: 'mobile direct message thread',
    width: 390,
    start: '/messages',
    steps: [{ label: 'open thread', run: (page) => page.goto(new URL('/messages/@testuser', page.url()).toString(), { waitUntil: 'commit' }) }],
  },
  // Click states found by the exploratory click sweep (docs §12-10). Each failed
  // on the code before its fix. `font` is the root font size in px (32 = 200% text).
  {
    name: 'cheer feed clicks at 200% text',
    width: 320,
    font: 32,
    start: '/cheer',
    steps: [
      { label: 'open repost menu', run: (page) => page.locator('[aria-label^="리포스트 (현재"]').first().click() },
      { label: 'close repost menu', run: (page) => page.keyboard.press('Escape') },
      { label: 'hover image attach', run: (page) => page.locator('[aria-label="이미지 첨부"]').first().hover() },
      { label: 'click live tab', run: (page) => page.locator('button[aria-pressed]').filter({ hasText: /^라이브$/ }).first().click() },
    ],
  },
  {
    name: 'cheer detail stats at 200% text',
    width: 320,
    font: 32,
    start: '/cheer/1',
    steps: [{ label: 'toggle stats', run: (page) => page.locator('[aria-label="응원 현황 토글"]').first().click() }],
  },
  {
    name: 'mypage settings at 200% text',
    width: 320,
    font: 32,
    start: '/mypage',
    steps: [{ label: 'open settings', run: (page) => page.locator('button, [role="tab"]').filter({ hasText: /^설정$/ }).first().click() }],
  },
  {
    name: 'mypage settings tabs on a phone',
    width: 390,
    start: '/mypage',
    steps: [{ label: 'open settings', run: (page) => page.locator('button, [role="tab"]').filter({ hasText: /^설정$/ }).first().click() }],
  },
  {
    // The audit's route pass covers 16px text only. At 390px with 200% text some dock labels wrap to
    // two lines, and centred dock items left the one-line icons 12.5px lower (docs §12-13).
    name: 'home dock at 200% text on a phone',
    width: 390,
    font: 32,
    start: '/home',
    steps: [{ label: 'open public menu', run: (page) => page.locator('[aria-label="응원석"]').first().hover() }],
  },
  {
    // The manual match form (shown when the match list is empty or fails) grew past the screen at
    // 320px/200%: its grid had an implicit auto column, sized by the longest <option> (docs §12-14).
    // The dev-only fixture button fills the ticket step so "다음" reaches the match step.
    name: 'mate create manual match at 200% text',
    width: 320,
    font: 32,
    start: '/mate/create',
    steps: [
      { label: 'fill ticket fixture', run: (page) => page.locator('button').filter({ hasText: '(테스트 데이터로 채우기)' }).first().click() },
      { label: 'next to match step', run: (page) => page.locator('button').filter({ hasText: /^다음/ }).first().click() },
    ],
  },
  {
    // The dialog renders in a portal outside the dark-only admin console: its panel stayed bg-white
    // under dark inputs and slate-400 labels (2.56:1), and its submit was off-palette emerald (docs §12-14).
    name: 'admin stove league add dialog',
    width: 390,
    start: '/admin',
    steps: [
      { label: 'open stove league', run: (page) => page.locator('button, [role="tab"]').filter({ hasText: '스토브리그' }).first().click() },
      { label: 'open add dialog', run: (page) => page.locator('button').filter({ hasText: '이동 추가' }).first().click() },
    ],
  },
  {
    // Quoting a cheer shows the original as an embedded card; its avatar initial and handle were
    // below 4.5:1 on the card's hover background (docs §12-14).
    name: 'cheer quote preview',
    width: 390,
    start: '/profile/@testuser',
    steps: [
      { label: 'open repost menu', run: (page) => page.locator('[aria-label^="리포스트 (현재"]').first().click() },
      { label: 'choose quote', run: (page) => page.locator('button, [role="menuitem"]').filter({ hasText: '인용하기' }).first().click() },
    ],
  },
  {
    // Dark sweep (docs §12-15): the match step's hint was gray-500 on the black dark page (4.34:1).
    name: 'mate create match step on a phone',
    width: 390,
    start: '/mate/create',
    steps: [
      { label: 'fill ticket fixture', run: (page) => page.locator('button').filter({ hasText: '(테스트 데이터로 채우기)' }).first().click() },
      { label: 'next to match step', run: (page) => page.locator('button').filter({ hasText: /^다음/ }).first().click() },
    ],
  },
  {
    // Dark sweep (docs §12-15): the dark-only admin console used slate-500 for captions, which is
    // 3.1-4.2:1 on every slate-800..950 surface. The AI ops empty state shows after a refresh.
    name: 'admin AI ops empty state',
    width: 1280,
    start: '/admin',
    steps: [
      { label: 'open AI ops', run: (page) => page.locator('button, [role="tab"]').filter({ hasText: 'AI 운영' }).first().click() },
      { label: 'refresh status', run: (page) => page.locator('[aria-label="운영 상태 새로고침"]').first().click() },
    ],
  },
  {
    // Dark sweep (docs §12-15): the active emoji category was text-primary on primary/20 (3.86:1).
    name: 'cheer comment emoji picker',
    width: 1280,
    start: '/profile/@testuser',
    steps: [
      { label: 'open comments', run: (page) => page.locator('[aria-label^="댓글 "][aria-label$="개"]').first().click() },
      { label: 'open emoji picker', run: (page) => page.locator('[aria-label="이모지 선택"]').first().click() },
    ],
  },
  {
    // Light sweep (docs §12-16): the team error card was slate-500 on red-50 (4.35:1).
    name: 'cheer sidebar team error',
    width: 1280,
    start: '/cheer',
    setup: (context) => context.route(/\/api\/franchises(?:\/|\?|$)/, (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false}' })),
    steps: [
      { label: 'team error card', run: (page) => page.locator('[data-testid="cheer-sidebar-team-retry"]').first().waitFor({ timeout: 15000 }) },
    ],
  },
  {
    // Docs §12-15: the no-permission card showed the bare team code in raw Hanwha orange (2.88:1).
    // The post is served as someone else's so the card renders.
    name: 'cheer edit without permission',
    width: 1280,
    start: '/cheer/edit/1',
    setup: (context) => context.route(/\/api\/cheer\/posts\/1(?:\?|$)/, (route) => (route.request().method() === 'GET'
      ? route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...findFixture(route.request().url()).body(route.request().url(), {}), isOwner: false }),
      })
      : route.fallback())),
    steps: [
      { label: 'no-permission card', run: (page) => page.getByText('수정 권한이 없습니다').first().waitFor({ timeout: 15000 }) },
    ],
  },
  {
    // Wide sweep (docs §12-17): block chips were white on the raw zone fills (red 3.76:1), the count
    // was slate-400 (2.56:1), and the stadium chip was brand green on the dark finder (2.15:1).
    name: 'stadium block finder',
    width: 390,
    start: '/stadium',
    steps: [
      { label: 'pick a block', run: (page) => page.locator('[data-testid="jamsil-seat-block-accessible-first"]').locator('visible=true').first().click() },
      { label: 'open block search', run: (page) => page.getByRole('button', { name: '잠실 구역 검색 열기' }).locator('visible=true').first().click() },
    ],
  },
  {
    // Wide sweep (docs §12-17): the submit button was white on the zone color (cyan 2.43:1) and the
    // character count was slate-400 (2.56:1).
    name: 'stadium seat view upload',
    width: 390,
    start: '/stadium',
    steps: [
      { label: 'pick a block', run: (page) => page.locator('[data-testid="jamsil-seat-block-accessible-first"]').locator('visible=true').first().click() },
      { label: 'open upload', run: (page) => page.getByRole('button', { name: /시야 사진 올리기/ }).locator('visible=true').first().click() },
    ],
  },
  {
    // Wide sweep (docs §12-17): "적용 중" was brand green on the dark panel (2.63:1).
    name: 'stadium secondary filter',
    width: 390,
    start: '/stadium',
    steps: [
      { label: 'expand secondary filters', run: (page) => page.locator('button').filter({ hasText: '등급·위치' }).first().click() },
      { label: 'apply premium', run: (page) => page.locator('button').filter({ hasText: /^프리미엄/ }).first().click() },
    ],
  },
  // Docs §12-17: each stadium keeps its own finder, panels and zone palette, so a fix in one does not
  // reach the others. Daegu's finder chips were white on raw zone orange (2.26-2.80:1) and its meta
  // labels slate-400 (2.45:1); the other seven failed the same way before the fix. Jamsil is covered
  // above. The fixture lists only Jamsil, so each journey serves its own stadium.
  ...SEAT_MAP_STADIUMS.map(([stadiumId, stadiumName, team]) => ({
    name: `stadium ${stadiumId[0]}${stadiumId.slice(1).toLowerCase()} block ${NO_SEARCH_TOGGLE.has(stadiumId) ? 'upload' : 'search'}`,
    width: 390,
    start: `/stadium/${stadiumId}`,
    setup: (context) => context.route(/\/api\/stadiums(?:\?|$)/, (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ stadiumId, stadiumName, team, lat: 36, lng: 127.5, address: '주소', phone: null }]),
    })),
    steps: [
      {
        label: 'pick a block',
        // Changwon's overlay labels sit over its block paths, so a pointer click can be intercepted.
        run: async (page) => {
          const block = page.locator(SEAT_BLOCK_SELECTOR).locator('visible=true').first();
          await block.click({ timeout: 5000 }).catch(() => block.dispatchEvent('click'));
        },
      },
      // Gwangju and Changwon show no search toggle, so their second step opens the upload dialog.
      NO_SEARCH_TOGGLE.has(stadiumId)
        ? { label: 'open upload', run: (page) => page.getByRole('button', { name: /시야 사진 올리기/ }).locator('visible=true').first().click() }
        : { label: 'open block search', run: (page) => page.getByRole('button', { name: /구역 검색 열기/ }).locator('visible=true').first().click() },
    ],
  })),
  {
    // Desktop wide sweep (docs §12-18): right-aligned at sm+, the write dialog's emoji picker grew past
    // the dialog's left edge and its first two columns were clipped.
    name: 'cheer write emoji picker on desktop',
    width: 1280,
    start: '/cheer/write',
    steps: [
      { label: 'open emoji picker', run: (page) => page.locator('[aria-label="이모지 선택"]').first().click() },
      { label: 'reaction emojis', run: (page) => page.locator('[aria-label="이모지 선택기"] button').filter({ hasText: '반응' }).first().click() },
    ],
  },
  {
    // Depth-2 sweep after PR 147 (docs §12-19): keep measuring the diary editor's result chips.
    name: 'mypage diary new entry',
    width: 390,
    start: '/mypage',
    steps: [
      { label: 'win filter', run: (page) => page.locator('button').filter({ hasText: /^승$/ }).locator('visible=true').first().click() },
      { label: 'new entry', run: (page) => page.locator('button').filter({ hasText: '새 기록 남기기' }).locator('visible=true').first().click() },
      { label: 'select win result', run: async (page) => {
        const win = page.getByTestId('diary-edit-runtime-ready').getByRole('button', { name: '승', exact: true });
        await win.click();
        await win.and(page.locator('[aria-pressed="true"]')).waitFor();
      } },
    ],
  },
  {
    name: 'mate chat at 200% text',
    width: 320,
    font: 32,
    start: '/mate/1',
    steps: [{ label: 'ask host', run: (page) => page.locator('button').filter({ hasText: '호스트에게 문의' }).first().click() }],
  },
];

const setRootFont = async (page, font) => {
  if (!font || font === 16) return;
  await page.evaluate((px) => { document.documentElement.style.fontSize = `${px}px`; }, font);
  await page.waitForTimeout(300);
};

export const loadContract = (file = CONTRACT_PATH) => JSON.parse(readFileSync(file, 'utf8'));

export const matchException = (finding, exceptions) => exceptions.find((entry) => entry.rule === finding.rule
  && (!entry.route || entry.route === finding.route)
  && (!entry.width || entry.width === finding.width)
  && (!entry.theme || entry.theme === finding.theme)
  && finding.target.includes(entry.target)
  && (!entry.detail || finding.detail.includes(entry.detail)));

/**
 * A rule listed in `contract.rollout` fails only on routes under the listed
 * prefixes; elsewhere its findings are counted as known debt (reported, not
 * failing) until those screens are fixed and the prefix list grows. Rules not
 * listed fail everywhere.
 */
export const isEnforced = (finding, rollout = {}) => {
  const prefixes = rollout[finding.rule];
  if (!prefixes) return true;
  return prefixes.some((prefix) => finding.route === prefix || finding.route.startsWith(`${prefix}/`) || finding.route.startsWith(`${prefix}?`));
};

export const compareWithContract = (findings, contract) => {
  const exceptions = contract.exceptions ?? [];
  const used = new Set();
  const unexpected = [];
  const debt = [];
  for (const finding of findings) {
    const entry = matchException(finding, exceptions);
    if (entry) used.add(entry);
    else if (isEnforced(finding, contract.rollout)) unexpected.push(finding);
    else debt.push(finding);
  }
  // `allowUnobserved` (with its own reason) is for findings that only appear in some
  // runs, e.g. a submit button that is enabled or disabled depending on load timing.
  const stale = exceptions.filter((entry) => !used.has(entry) && !entry.allowUnobserved);
  return { unexpected, stale, debt, excepted: findings.length - unexpected.length - debt.length };
};

const launch = async () => {
  const module = await loadPlaywright();
  const playwright = module.chromium ? module : module.default;
  return playwright.chromium.launch({ headless: true });
};

const newPage = async (browser, { baseUrl, width, theme, authed }) => {
  const context = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 } });
  await installOfflineBoundary(context, baseUrl);
  if (authed) {
    await stubApi(context, { pageOrigin: baseUrl });
  } else {
    await context.route((url) => /^\/api(?:\/|$)/.test(new URL(url).pathname), (route) => route.fulfill({
      status: 503, contentType: 'application/json', body: '{"success":false}',
    }));
  }
  await context.addInitScript(([user, nextTheme]) => {
    if (user) {
      window.__BEGA_TEST_AUTH_PROFILE__ = { data: user };
      try { window.localStorage.setItem('auth-bootstrap-hint', '1'); } catch { /* storage unavailable */ }
    }
    try { window.localStorage.setItem('kbo-theme', nextTheme); } catch { /* storage unavailable */ }
  }, [authed ? AUDIT_USER : null, theme]);
  return context.newPage();
};

const probe = (page, options) => page.evaluate(designIntegrityProbe, options);

/**
 * Lazy chunks show full-screen "…불러오는 중" layers (e.g. /cheer/write mounts
 * the composer over the feed). Probing while one is up reports the page as
 * occluded. On a slow CI runner that happened in run 49474251015. Wait up to
 * 10s for fixed/sticky loading layers and [aria-busy=true] to clear. A layer
 * that never clears is still probed and reported.
 */
export const waitForTransientLoading = async (page, timeout = 10_000) => {
  await page.waitForFunction(() => ![...document.querySelectorAll('body *')].some((el) => {
    if (el.getAttribute('aria-busy') === 'true') return el.getClientRects().length > 0;
    const position = getComputedStyle(el).position;
    if (position !== 'fixed' && position !== 'sticky') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && /불러오는 중/.test(el.textContent ?? '') && el.children.length < 4;
  }), null, { timeout }).catch(() => {});
};

export const runDesignIntegrityAudit = async ({
  baseUrl = process.env.DESIGN_INTEGRITY_BASE_URL ?? 'http://127.0.0.1:5180',
  widths = list(process.env.DESIGN_INTEGRITY_WIDTHS, ['1280', '390']).map(Number),
  themes = list(process.env.DESIGN_INTEGRITY_THEMES, ['light', 'dark']),
  routes = list(process.env.DESIGN_INTEGRITY_ROUTES, [...PUBLIC_ROUTES, ...AUTHED_ROUTES]),
  journeys = process.env.DESIGN_INTEGRITY_SKIP_JOURNEYS === '1' ? [] : JOURNEYS,
} = {}) => {
  const browser = await launch();
  const findings = [];
  const errors = [];
  const push = (items, meta) => findings.push(...items.map((item) => ({ ...meta, ...item })));
  try {
    for (const theme of themes) {
      for (const width of widths) {
        const authed = await newPage(browser, { baseUrl, width, theme, authed: true });
        const anon = await newPage(browser, { baseUrl, width, theme, authed: false });
        for (const route of routes) {
          const page = LOGGED_OUT_ROUTES.includes(route) ? anon : authed;
          try {
            await page.goto(new URL(route, baseUrl).toString(), { waitUntil: 'commit' });
            await settle(page);
            await waitForTransientLoading(page);
            push(await probe(page), { route, width, theme, phase: 'load' });
          } catch (error) {
            errors.push({ route, width, theme, error: String(error).slice(0, 300) });
          }
        }
        await authed.context().close();
        await anon.context().close();
      }

      for (const journey of journeys) {
        const page = await newPage(browser, { baseUrl, width: journey.width, theme, authed: true });
        const meta = { route: `journey:${journey.name}`, width: journey.width, theme };
        try {
          // Optional: a journey can replace API responses (an error state, another author's post) before it loads.
          if (journey.setup) await journey.setup(page.context());
          await page.goto(new URL(journey.start, baseUrl).toString(), { waitUntil: 'commit' });
          await settle(page);
          await waitForTransientLoading(page);
          await setRootFont(page, journey.font);
          for (const step of journey.steps ?? []) {
            await step.run(page);
            await settle(page);
            await page.waitForTimeout(400); // let pills/drawers finish their transition
            push(await probe(page), { ...meta, phase: step.label });
          }
          if (journey.overlay) {
            const before = await page.evaluate(scrollLockState);
            await journey.overlay.open(page);
            await page.waitForTimeout(500);
            push(await probe(page, { rules: ['label-centering', 'control-escape', 'brand-palette'] }), { ...meta, phase: 'overlay open' });
            await journey.overlay.close(page);
            await page.waitForTimeout(700);
            const after = await page.evaluate(scrollLockState);
            push(evaluateOverlayLeak(before, after).map((detail) => ({ rule: 'overlay-leak', target: 'document', detail })), { ...meta, phase: 'overlay closed' });
          }
        } catch (error) {
          errors.push({ ...meta, error: String(error).slice(0, 300) });
        }
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
  }
  return { findings, errors };
};

const main = async () => {
  const reportPath = process.env.DESIGN_INTEGRITY_REPORT ?? path.join(ROOT, 'reports/design-integrity-report.json');
  const { findings, errors } = await runDesignIntegrityAudit();
  const contract = loadContract();
  const { unexpected, stale, excepted, debt } = compareWithContract(findings, contract);
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), unexpected, stale, excepted, debt, errors, findings }, null, 2));

  console.log(`design-integrity: ${findings.length} finding(s), ${excepted} covered by reviewed exceptions, ${unexpected.length} unexpected, ${debt.length} known debt (rollout), ${stale.length} stale exception(s), ${errors.length} scan error(s)`);
  for (const f of unexpected) console.log(`  FAIL ${f.rule} ${f.route} ${f.width}px ${f.theme} [${f.phase}] ${f.target}: ${f.detail}`);
  for (const e of stale) console.log(`  STALE exception ${e.rule} ${e.route ?? '*'} ${e.target} — no longer observed; remove it`);
  for (const e of errors) console.log(`  ERROR ${e.route} ${e.width}px ${e.theme}: ${e.error}`);
  console.log(`report: ${reportPath}`);
  if (unexpected.length || stale.length || errors.length) process.exitCode = 1;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
