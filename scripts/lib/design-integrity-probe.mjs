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
 *   text-contrast     Visible text meets WCAG AA against the colour actually
 *                     behind it (ancestor backgrounds composited): 4.5:1, or
 *                     3:1 for large text (>= 24px, or >= 18.66px bold).
 *                     Disabled controls and text over images/gradients are
 *                     skipped: their background cannot be read from styles.
 *   tab-clipped       At normal text (root <= 16px) every tab of a tab list is
 *                     fully visible: not cut by the list or a clipping ancestor,
 *                     and the list does not stick out past the card holding it.
 *   row-alignment     Labels of sibling items in one row of a nav, tab list or
 *                     toolbar sit on one line (bottom edges within 3px of the
 *                     row's median) — e.g. a raised centre button whose label
 *                     drops below the other tab labels. When labels wrapped
 *                     to different line counts, the row may share either its
 *                     first line (top-aligned stacks) or its centre line,
 *                     and icons above such labels still share one line.
 *   popover-out-of-view  A popup (absolutely positioned, stacked above the page
 *                     with z-index >= 20, holding controls) is at least 90%
 *                     visible when shown: not cut or scrolled away by an
 *                     ancestor that clips or scrolls (the page's own scroll
 *                     does not count: the popup is one scroll away).
 *                     A picker opened below the fold of a dialog's scrolling
 *                     body passes every box check while nobody can see it.
 *   overlay-leak      After an overlay closes, scroll lock and backdrops are gone
 *                     (evaluated by the journey runner via `scrollLockState`).
 */

export const DESIGN_INTEGRITY_RULES = Object.freeze([
  'label-centering',
  'control-escape',
  'document-overflow',
  'chrome-occlusion',
  'brand-palette',
  'text-contrast',
  'row-alignment',
  'overlay-leak',
  'tab-clipped',
  'popover-out-of-view',
]);

/* eslint-disable no-restricted-globals */
export function designIntegrityProbe(options = {}) {
  const rules = new Set(options.rules ?? [
    'label-centering', 'control-escape', 'document-overflow', 'chrome-occlusion', 'brand-palette', 'text-contrast', 'row-alignment',
    'tab-clipped', 'popover-out-of-view',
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

  // --- tab-clipped -------------------------------------------------------------
  // control-escape skips anything inside a sideways scroller, which suits chip rails. A tab row is
  // different: at normal text every tab should be in view, and a cut-off label ("예정경") reads as a
  // broken layout. Large text may scroll the row, so only a root font of 16px or less counts.
  if (rules.has('tab-clipped') && parseFloat(getComputedStyle(doc).fontSize) <= 16) {
    for (const tablist of document.querySelectorAll('[role="tablist"]')) {
      if (!isRendered(tablist)) continue;
      // The visible strip is the tab list's box cut by every ancestor that clips
      // horizontally: a full-width list inside a narrower overflow-hidden or
      // scrolling wrapper hides its last tab just the same.
      const listBox = tablist.getBoundingClientRect();
      let left = listBox.left;
      let right = listBox.right;
      let spill = null;
      let clipped = false;
      for (let el = tablist.parentElement; el && el !== document.body; el = el.parentElement) {
        const r = el.getBoundingClientRect();
        // A list wider than the card that holds it spills over the card's padding
        // to the screen edge even when nothing clips it. Below a scrolling or
        // clipping ancestor the overflow is that ancestor's to show, not a spill.
        if (!spill && !clipped && (listBox.right > r.right + 2 || listBox.left < r.left - 2)) spill = Math.round(Math.max(listBox.right - r.right, r.left - listBox.left));
        if (getComputedStyle(el).overflowX === 'visible') continue;
        clipped = true;
        left = Math.max(left, r.left);
        right = Math.min(right, r.right);
      }
      if (spill) add('tab-clipped', tablist, `tab list sticks out ${spill}px past its container`);
      for (const tab of tablist.querySelectorAll('[role="tab"]')) {
        if (!isRendered(tab)) continue;
        const rect = tab.getBoundingClientRect();
        const visible = Math.min(rect.right, right) - Math.max(rect.left, left);
        if (visible < rect.width - 2) add('tab-clipped', tab, `only ${Math.max(0, Math.round(visible))} of ${Math.round(rect.width)}px of the tab is inside its tab list`);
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

  // --- text-contrast -----------------------------------------------------------
  if (rules.has('text-contrast')) {
    const rgba = (c) => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length >= 3 ? [v[0], v[1], v[2], v[3] ?? 1] : null; };
    const over = (top, bottom) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1); };
    const lum = ([r, g, b]) => { const f = (x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
    // Background behind `el`: composite ancestor backgrounds until one is opaque.
    // null when an image/gradient or partial opacity makes it unknowable.
    // A selected pill is often an absolutely positioned sibling painted behind the
    // label (`<span class="absolute inset-0 bg-primary">`), not an ancestor background.
    const underlay = (child, rect) => {
      const cx = (rect.left + rect.right) / 2; const cy = (rect.top + rect.bottom) / 2;
      let found = null;
      for (const sib of child.parentElement?.children ?? []) {
        if (sib === child || sib.contains(child)) continue;
        const ss = getComputedStyle(sib);
        if (ss.position !== 'absolute' || ss.visibility === 'hidden' || ss.display === 'none') continue;
        const z = parseInt(ss.zIndex, 10);
        if (Number.isFinite(z) && z > 0) continue; // painted above, not behind
        const sr = sib.getBoundingClientRect();
        if (cx < sr.left || cx > sr.right || cy < sr.top || cy > sr.bottom) continue;
        const c = rgba(ss.backgroundColor);
        if (c && c[3] > 0 && !(ss.backgroundImage && ss.backgroundImage !== 'none')) found = c;
      }
      return found;
    };
    const backdrop = (el) => {
      const layers = [];
      const rect = el.getBoundingClientRect();
      for (let node = el; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        if (parseFloat(s.opacity) < 1) return null;
        if (s.backgroundImage && s.backgroundImage !== 'none') return null;
        const c = rgba(s.backgroundColor);
        if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
        const under = node.parentElement ? underlay(node, rect) : null;
        if (under) { layers.push(under); if (under[3] >= 1) break; }
      }
      let out = [255, 255, 255, 1];
      for (let i = layers.length - 1; i >= 0; i -= 1) out = over(layers[i], out);
      return out;
    };
    const seen = new Set();
    for (const el of document.body.querySelectorAll('*')) {
      if (seen.size > 600) break;
      if (!isRendered(el) || el.closest('svg, [aria-hidden="true"], [data-design-exception], :disabled, [aria-disabled="true"]')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      const s = getComputedStyle(el);
      if (s.webkitTextFillColor && s.webkitTextFillColor !== s.color && rgba(s.webkitTextFillColor)?.[3] === 0) continue;
      const bg = backdrop(el);
      const fgRaw = rgba(s.color);
      if (!bg || !fgRaw || fgRaw[3] === 0) continue;
      const fg = over(fgRaw, bg);
      const size = parseFloat(s.fontSize); const bold = Number(s.fontWeight) >= 700;
      const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      const got = ratio(fg, bg);
      const key = `${s.color}|${bg.join(',')}|${el.textContent.trim().slice(0, 12)}`;
      if (got + 0.05 < need && !seen.has(key)) {
        seen.add(key);
        add('text-contrast', el, `contrast ${got.toFixed(2)}:1 < ${need}:1 (${s.color} on rgb(${bg.slice(0, 3).map(Math.round).join(', ')}))`);
      }
    }
  }

  // --- row-alignment -----------------------------------------------------------
  if (rules.has('row-alignment')) {
    const labelBox = (item) => {
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
      let last = null;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent.trim()) last = n;
      if (!last) return null;
      // The label is the block that holds the last text: a wrapped label may be split into
      // one inline span per word, and only all of them together give its first line.
      let block = last.parentElement;
      while (block !== item && block.parentElement && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
      const rects = [];
      const words = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      for (let n = words.nextNode(); n; n = words.nextNode()) {
        if (!n.textContent.trim()) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        rects.push(...[...range.getClientRects()].filter((q) => q.height > 0));
      }
      if (!rects.length) return null;
      const lines = new Set(rects.map((q) => Math.round(q.top))).size;
      return { top: Math.min(...rects.map((q) => q.top)), bottom: Math.max(...rects.map((q) => q.bottom)), lines };
    };
    for (const row of document.querySelectorAll('nav, [role="tablist"], [role="toolbar"]')) {
      if (!isRendered(row)) continue;
      const items = [...row.querySelectorAll('a[href], button, [role="tab"]')]
        .filter((el) => isRendered(el) && !el.parentElement.closest('a[href], button, [role="tab"]') && el.closest('nav, [role="tablist"], [role="toolbar"]') === row)
        .map((el) => ({ el, box: el.getBoundingClientRect(), label: labelBox(el) }))
        .filter((it) => it.label);
      if (items.length < 3) continue;
      // One horizontal row: every item overlaps the row's vertical band.
      const top = Math.max(...items.map((it) => it.box.top));
      const bottom = Math.min(...items.map((it) => it.box.bottom));
      if (bottom <= top) continue;
      // Labels that wrapped to different line counts cannot share a bottom edge.
      // The row then lines up either on the first line (top-aligned stacks, e.g.
      // the mobile dock) or on the centre (centred tabs); either one passes.
      const mixedLines = new Set(items.map((it) => it.label.lines)).size > 1;
      const medianOf = (edge) => { const v = items.map(edge).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
      const lines = mixedLines
        ? [(it) => it.label.top, (it) => (it.label.top + it.label.bottom) / 2]
        : [(it) => it.label.bottom];
      const offsets = lines.map((edge) => { const median = medianOf(edge); return items.map((it) => edge(it) - median); });
      const best = offsets.reduce((a, b) => (Math.max(...a.map(Math.abs)) <= Math.max(...b.map(Math.abs)) ? a : b));
      for (const [index, it] of items.entries()) {
        const delta = best[index];
        if (Math.abs(delta) > 3) add('row-alignment', it.el, `label sits ${delta.toFixed(1)}px off its row's label line`);
      }
      // Icon-over-label items that centre their stack keep the label centres level when one label
      // wraps, but the icons above them drop out of line. Only checked when labels wrapped
      // differently, so an intentionally raised button in a one-line row is left alone.
      if (mixedLines) {
        const iconOf = (el) => [...el.querySelectorAll('svg, img')].find((icon) => {
          const r = icon.getBoundingClientRect();
          return r.width >= 12 && r.height >= 12 && getComputedStyle(icon).position !== 'absolute';
        });
        const icons = items.map((it) => iconOf(it.el)?.getBoundingClientRect());
        if (icons.every(Boolean)) {
          const tops = icons.map((r) => r.top).sort((a, b) => a - b);
          const median = tops[Math.floor(tops.length / 2)];
          for (const [index, it] of items.entries()) {
            const delta = icons[index].top - median;
            if (Math.abs(delta) > 3) add('row-alignment', it.el, `icon sits ${delta.toFixed(1)}px off its row's icon line`);
          }
        }
      }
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

  // --- popover-out-of-view ----------------------------------------------------
  if (rules.has('popover-out-of-view')) {
    const popups = new Set();
    for (const el of controls) {
      for (let node = el.parentElement; node && node !== doc; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.position === 'fixed') break; // sheets and dialogs are positioned against the screen
        if (style.position === 'absolute' && (parseInt(style.zIndex, 10) || 0) >= 20) { popups.add(node); break; }
      }
    }
    for (const popup of popups) {
      if (!isRendered(popup)) continue;
      if (popup.querySelectorAll(INTERACTIVE).length < 3) continue; // badges and single floating buttons
      const rect = popup.getBoundingClientRect();
      // Only ancestors count: past the viewport the page itself scrolls to it.
      let { left, right, top, bottom } = rect;
      for (let node = popup.parentElement; node && node !== doc && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        const box = node.getBoundingClientRect();
        if (style.overflowX !== 'visible') { left = Math.max(left, box.left); right = Math.min(right, box.right); }
        if (style.overflowY !== 'visible') { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom); }
        if (style.position === 'fixed') break;
      }
      const area = rect.width * rect.height;
      const seen = Math.max(0, right - left) * Math.max(0, bottom - top);
      if (seen < area * 0.9) add('popover-out-of-view', popup, `only ${Math.round((seen / area) * 100)}% of the ${Math.round(rect.width)}x${Math.round(rect.height)}px popup is in view`);
    }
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
