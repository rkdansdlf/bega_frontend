/**
 * Design integrity probe — what a person sees, not what the DOM claims.
 *
 * The existing Cypress/Visual QA suites assert boxes: an element exists, is
 * visible, is at least 44px, does not overflow its parent, its pill matches its
 * box. They pass while the *content* inside those boxes is visibly wrong. Each
 * rule here was written against a defect that escaped those suites (see
 * docs/design-integrity-escape-analysis.md) and is proven by
 * scripts/design-integrity-mutation.integration.mjs to fail when that defect is
 * injected.
 *
 * `designIntegrityProbe` runs inside the page (Playwright `page.evaluate`, or
 * `cy.window().then(win => win.eval(...))`). It must stay self-contained: no
 * imports, no closures over module scope.
 *
 * Rules
 *   label-centering   A bounded control's single-line label sits in the middle
 *                     of the box a person sees (border box, |Δy| <= 3px).
 *   control-escape    No interactive control is pushed outside the viewport or
 *                     cut by an `overflow: hidden/clip` ancestor horizontally.
 *   document-overflow The document never scrolls horizontally.
 *   chrome-occlusion  At the top and the bottom of the page, no content control
 *                     sits under fixed/sticky chrome (navbar, bottom tab bar,
 *                     floating buttons).
 *   brand-palette     A filled green control uses a brand token colour
 *                     (index.css --primary / --action-primary-* /
 *                     --brand-primary-*), not an ad-hoc Tailwind green.
 *   overlay-leak      After an overlay closes, scroll lock and backdrops are gone
 *                     (evaluated by the journey runner via `scrollLockState`).
 */

export const DESIGN_INTEGRITY_RULES = Object.freeze([
  'label-centering',
  'control-escape',
  'document-overflow',
  'chrome-occlusion',
  'brand-palette',
  'overlay-leak',
]);

/* eslint-disable no-restricted-globals */
export function designIntegrityProbe(options = {}) {
  const rules = new Set(options.rules ?? [
    'label-centering', 'control-escape', 'document-overflow', 'chrome-occlusion', 'brand-palette',
  ]);
  const centeringTolerance = options.centeringTolerance ?? 3;
  const findings = [];
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const vh = window.innerHeight;
  const INTERACTIVE = 'button, a[href], [role="button"], [role="tab"], summary, input:not([type="hidden"]), textarea, select';

  const describe = (el) => {
    const label = (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.innerText || el.getAttribute('title') || '')
      .replace(/\s+/g, ' ').trim().slice(0, 32);
    const testId = el.closest('[data-testid]')?.getAttribute('data-testid');
    return `${el.tagName.toLowerCase()}${label ? ` "${label}"` : ''}${testId ? ` in [data-testid=${testId}]` : ''}`;
  };
  const add = (rule, el, detail) => findings.push({ rule, target: el ? describe(el) : 'document', detail });

  const isRendered = (el) => {
    if (el.closest('[aria-hidden="true"], [inert], [hidden]')) return false;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.display === 'contents') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    for (let node = el; node && node !== doc; node = node.parentElement) {
      if (parseFloat(getComputedStyle(node).opacity) < 0.05) return false;
    }
    return true;
  };
  const controls = [...document.querySelectorAll(INTERACTIVE)].filter(isRendered);

  // --- label-centering -------------------------------------------------------
  if (rules.has('label-centering')) {
    for (const el of controls) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) continue;
      const style = getComputedStyle(el);
      if (style.display === 'inline') continue; // running text links
      const rect = el.getBoundingClientRect();
      if (rect.height < 24 || rect.height > 80) continue;
      if (/column/.test(style.flexDirection) && /flex/.test(style.display)) continue;
      // Only controls whose label is plain text directly inside them (or in
      // inline wrappers): stacked/card layouts are out of scope.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => (node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      const lineTops = new Set();
      let top = Infinity; let bottom = -Infinity; let textNodes = 0; let hasHiddenText = false;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!parent || !isRendered(parent)) { hasHiddenText = true; continue; }
        if (parent !== el && getComputedStyle(parent).position === 'absolute') continue; // badges
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (r.width < 1) continue;
          lineTops.add(Math.round(r.top / 4));
          top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
        }
        textNodes += 1;
      }
      if (!textNodes || hasHiddenText || lineTops.size !== 1 || !Number.isFinite(top)) continue;
      // Centre against the box a person sees (border box): asymmetric padding
      // shifts the label just as visibly as a missing align-items does.
      if (rect.height < (bottom - top) + 2 * centeringTolerance) continue; // tight box: nothing to centre in
      const delta = (top + bottom) / 2 - (rect.top + rect.bottom) / 2;
      if (Math.abs(delta) > centeringTolerance) {
        add('label-centering', el, `label is ${delta > 0 ? 'below' : 'above'} centre by ${Math.abs(delta).toFixed(1)}px in a ${Math.round(rect.height)}px control`);
      }
    }
  }

  // --- document-overflow -----------------------------------------------------
  const docOverflow = Math.max(doc.scrollWidth, document.body.scrollWidth) - doc.clientWidth;
  if (rules.has('document-overflow') && docOverflow > 1) {
    const culprits = [...document.body.querySelectorAll('*')].filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.right <= vw + 1) return false;
      // Report the outermost element that escapes, not all of its descendants.
      const parent = el.parentElement?.getBoundingClientRect();
      return !parent || parent.right <= vw + 1;
    }).slice(0, 3).map(describe);
    add('document-overflow', null, `document scrolls ${docOverflow}px horizontally; escaping: ${culprits.join(', ') || 'unknown'}`);
  }

  // --- control-escape ----------------------------------------------------------
  if (rules.has('control-escape')) {
    for (const el of controls) {
      const rect = el.getBoundingClientRect();
      let clipped = false;
      let insideHorizontalScroller = false;
      for (let node = el.parentElement; node && node !== doc; node = node.parentElement) {
        const ox = getComputedStyle(node).overflowX;
        if (ox === 'visible') continue;
        const box = node.getBoundingClientRect();
        const scrollsX = (ox === 'auto' || ox === 'scroll') && node.scrollWidth > node.clientWidth + 1;
        if (scrollsX) { insideHorizontalScroller = true; break; }
        if ((ox === 'hidden' || ox === 'clip') && (rect.left < box.left - 2 || rect.right > box.right + 2)) {
          // A pill/segment that clips its own children's hover lift is fine;
          // a control cut by more than a third of its width is not.
          const visible = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
          if (visible < rect.width * 0.67) { clipped = true; break; }
        }
      }
      if (insideHorizontalScroller) continue;
      if (clipped) {
        add('control-escape', el, 'cut off by an overflow-hidden ancestor');
      } else if (rect.right > vw + 2 || rect.left < -2) {
        if (getComputedStyle(el).position === 'fixed' && (rect.right <= 0 || rect.left >= vw)) continue; // parked drawer
        add('control-escape', el, `extends ${Math.round(rect.right > vw ? rect.right - vw : -rect.left)}px outside the ${vw}px viewport`);
      }
    }
  }

  // --- brand-palette -----------------------------------------------------------
  if (rules.has('brand-palette')) {
    // Tokens are resolved inside each theme scope that exists on the page:
    // the document root, plus any nested `.dark` subtree (the admin console is
    // dark-only while the document stays light).
    const TOKENS = [
      'hsl(var(--primary))', 'hsl(var(--action-primary-bg))', 'hsl(var(--action-primary-bg-hover))', 'hsl(var(--action-primary-bg-active))',
      'rgb(var(--brand-primary-rest))', 'rgb(var(--brand-primary-hover))', 'rgb(var(--brand-primary-light))',
      'rgb(var(--brand-primary-deep))', 'rgb(var(--brand-primary-panel))',
    ];
    const scopes = [document.body, document.querySelector('.dark:not(html)')].filter(Boolean);
    const tokenValues = [];
    for (const scope of scopes) {
      const probe = document.createElement('span');
      scope.appendChild(probe);
      for (const value of TOKENS) {
        probe.style.color = '';
        probe.style.color = value;
        tokenValues.push(getComputedStyle(probe).color);
      }
      probe.remove();
    }
    const channels = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const allowed = tokenValues.map(channels).filter((c) => c.length >= 3);
    const hsl = ([r, g, b]) => {
      const R = r / 255; const G = g / 255; const B = b / 255;
      const max = Math.max(R, G, B); const min = Math.min(R, G, B); const l = (max + min) / 2; const d = max - min;
      if (!d) return [0, 0, l * 100];
      const s = d / (1 - Math.abs(2 * l - 1));
      let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
      h *= 60; if (h < 0) h += 360;
      return [h, s * 100, l * 100];
    };
    for (const el of controls) {
      if (el.closest('svg, [data-team-color], [data-design-exception]')) continue;
      const bg = getComputedStyle(el).backgroundColor;
      const c = channels(bg);
      if (c.length < 3 || (c[3] ?? 1) < 0.5) continue;
      const [h, s, l] = hsl(c);
      if (h < 110 || h > 180 || s < 25 || l < 10 || l > 60) continue; // not a brand-family green
      const match = allowed.some((a) => Math.abs(a[0] - c[0]) <= 3 && Math.abs(a[1] - c[1]) <= 3 && Math.abs(a[2] - c[2]) <= 3);
      if (!match) add('brand-palette', el, `background ${bg} is not a brand token colour`);
    }
  }

  // --- chrome-occlusion --------------------------------------------------------
  // A control under fixed/sticky chrome is only a defect if *no* scroll
  // position reveals it (the last row under a tab bar, the first under a grown
  // header, a FAB parked on the final link). Candidates are collected at the top
  // and bottom of the page, then each is scrolled through a range of viewport
  // positions; it is reported only if it is covered at every one of them.
  // Modal layers (or backdrops that hold one) are not chrome: what is behind
  // them is meant to be inert.
  if (rules.has('chrome-occlusion')) {
    const MODAL = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';
    const chromeOf = (node) => {
      for (let n = node; n && n !== doc; n = n.parentElement) {
        const p = getComputedStyle(n).position;
        if (p === 'fixed' || p === 'sticky') return n;
      }
      return null;
    };
    const visibleInScrollers = (el, x, y) => {
      for (let n = el.parentElement; n && n !== doc; n = n.parentElement) {
        const st = getComputedStyle(n);
        if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
        const b = n.getBoundingClientRect();
        if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false;
      }
      return true;
    };
    // null: not on screen / not assessable here; false: visible; element: covering chrome.
    const coverOf = (el) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2; const y = r.top + r.height / 2;
      if (x < 0 || x > vw || y < 0 || y > vh) return null;
      if (!visibleInScrollers(el, x, y)) return null;
      const hit = document.elementFromPoint(x, y);
      if (!hit || el.contains(hit) || hit.contains(el)) return false;
      const chrome = chromeOf(hit);
      if (!chrome || chrome.contains(el) || chrome.closest(MODAL) || chrome.querySelector(MODAL)) return false;
      return chrome;
    };
    const startY = window.scrollY;
    const maxY = Math.max(0, doc.scrollHeight - vh);
    const scrollTo = (top) => window.scrollTo({ top: Math.min(maxY, Math.max(0, top)), behavior: 'instant' });
    const candidates = new Map();
    for (const top of maxY > 0 ? [0, maxY] : [0]) {
      scrollTo(top);
      for (const el of controls) {
        if (chromeOf(el) || candidates.has(el)) continue;
        const chrome = coverOf(el);
        if (chrome) candidates.set(el, chrome);
      }
    }
    for (const [el, chrome] of candidates) {
      let revealed = false;
      for (const k of [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92]) {
        scrollTo(0);
        const r0 = el.getBoundingClientRect();
        scrollTo(r0.top + r0.height / 2 - vh * k);
        if (coverOf(el) === false) { revealed = true; break; }
      }
      if (!revealed) add('chrome-occlusion', el, `covered by fixed/sticky ${describe(chrome)} at every scroll position`);
    }
    window.scrollTo({ top: startY, behavior: 'instant' });
  }

  // De-duplicate repeated identical findings (lists of identical controls).
  const seen = new Map();
  for (const f of findings) {
    const key = `${f.rule}|${f.target}|${f.detail}`;
    seen.set(key, { ...f, count: (seen.get(key)?.count ?? 0) + 1 });
  }
  return [...seen.values()];
}

/** Scroll-lock / backdrop state, compared before opening and after closing an overlay. */
export function scrollLockState() {
  const style = (el) => getComputedStyle(el);
  const vw = window.innerWidth; const vh = window.innerHeight;
  const blockers = [...document.body.querySelectorAll('*')].filter((el) => {
    const s = style(el);
    if (s.position !== 'fixed' || s.visibility === 'hidden' || s.pointerEvents === 'none' || parseFloat(s.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width * r.height > vw * vh * 0.5;
  }).length;
  return {
    htmlOverflow: style(document.documentElement).overflow,
    bodyOverflow: style(document.body).overflow,
    bodyPosition: style(document.body).position,
    blockers,
  };
}

/** Pure comparison used by the journey runner and its unit test. */
export function evaluateOverlayLeak(before, after) {
  const leaks = [];
  for (const key of ['htmlOverflow', 'bodyOverflow', 'bodyPosition']) {
    if (before[key] !== after[key]) leaks.push(`${key} stayed "${after[key]}" (was "${before[key]}")`);
  }
  if (after.blockers > before.blockers) leaks.push(`${after.blockers - before.blockers} full-screen layer(s) left behind`);
  return leaks;
}
