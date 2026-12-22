#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildIssues } from './visual-qa-lib.mjs';
import { VISUAL_QA_PROBE } from './visual-qa-audit.mjs';
import { installOfflineBoundary, loadPlaywright, settle, stubApi } from './reflow-320-audit.mjs';

export const ROUTE_FLOW_WIDTHS = [320, 390, 1280];
export const ROUTE_FLOW_ZOOMS = [1, 2];
export const ROUTE_FLOW_SERVICE_WORKERS = 'block';

export const routeFlowContextOptions = (width) => ({
  viewport: { width, height: width <= 430 ? 844 : 900 },
  serviceWorkers: ROUTE_FLOW_SERVICE_WORKERS,
});

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = resolve(dirname(SCRIPT_PATH), '..');

export const PRODUCT_DEFECT_SOURCES = {
  navbar: {
    source: 'src/components/layout/PublicNavbar.tsx',
    symbol: 'PublicNavbar',
    selectors: [
      'a[aria-label="BEGA BASEBALL GUIDE 홈"]',
      '[data-testid="navbar-notification-trigger"]',
      '[data-testid="navbar-dm-icon"]',
      'button[aria-label="메뉴 열기"]',
      '[data-testid="navbar-menu-toggle"]',
    ],
  },
  ticketModal: {
    source: 'src/components/ticket/TicketUploadModal.tsx',
    symbol: 'TicketUploadModal',
    selectors: [
      '[data-testid="ticket-upload-dialog"] h2',
      '[data-testid="ticket-upload-dropzone"]',
      '[data-testid="ticket-upload-cancel"]',
      '[data-testid="ticket-upload-dialog"] button[aria-label="닫기"]',
    ],
  },
};

export const HOME_FLOW_SOURCE = {
  source: 'src/components/home/HomeRuntime.tsx',
  symbol: 'HomeRuntime',
  route: '/home',
  selectors: {
    priorityPanel: '[data-testid="home-match-priority-panel"]',
    gameCard: '[data-testid="home-game-card"]',
    primaryAction: '[data-testid="home-secondary-prediction-cta"], [data-testid="home-offseason-cta"]',
    datePrev: '[data-testid="home-date-prev"]',
    dateNext: '[data-testid="home-date-next"]',
  },
};

export const MY_PAGE_FLOW_SOURCE = {
  source: 'src/components/mypage/MyPageRuntime.tsx',
  symbol: 'MyPageRuntime',
  route: '/mypage',
  selectors: {
    shell: '[data-testid="mypage-prototype-shell"]',
    statsToggle: '[data-testid="mypage-toggle-stats"]',
    statsPanel: '[data-testid="mypage-monthly-visit-bars"]',
    seasonMenu: 'nav[aria-label="마이페이지 메뉴"] button',
    seasonHeatmap: '[data-testid="mypage-season-heatmap"]',
    ticketOpen: '[data-testid="mypage-ticket-upload-open"]',
    dialog: '[data-testid="ticket-upload-dialog"]',
    cancel: '[data-testid="ticket-upload-dialog"] [data-testid="ticket-upload-cancel"]',
  },
};

export const HOME_ASSERTION_IDS = [
  'home-priority-panel-missing',
  'home-priority-heading-missing',
  'home-game-cards-missing',
  'home-fixture-content-missing',
  'home-primary-action-missing',
  'home-date-navigation-missing',
  'home-date-navigation-not-updated',
  'home-title-overlap-after-date-navigation',
  'home-navbar-interactive-overlap',
  'home-navbar-content-overflow',
  'home-title-header-overlap',
  'mobile-bottom-dock-unreachable',
];

export const MY_PAGE_ASSERTION_IDS = [
  'mypage-shell-missing',
  'mypage-stats-flow-missing',
  'mypage-season-flow-missing',
  'mypage-ticket-flow-missing',
  'mypage-ticket-escape-missing',
];

export const STADIUM_FLOW_SOURCE_IDENTITIES = [
  {
    source: 'src/pages/AppRoutes.tsx',
    symbol: 'StadiumGuide',
    responsibility: 'route binding for /stadium',
  },
  {
    source: 'src/components/stadium/StadiumGuide.tsx',
    symbol: 'StadiumGuide',
    responsibility: 'lazy fallback and runtime boundary',
  },
  {
    source: 'src/components/stadium/StadiumGuide.tsx',
    symbol: 'StadiumGuideRuntime',
    responsibility: 'resolved stadium guide surface',
  },
];

export const STADIUM_ASSERTION_IDS = [
  'stadium-seat-map-missing',
  'stadium-guide-select-missing',
  'stadium-guide-select-focus-missing',
  'stadium-guide-title-reflow',
  'stadium-guide-description-reflow',
  'mobile-bottom-dock-unreachable',
];

export const TICKET_MODAL_FLOW_SOURCE_IDENTITIES = [
  {
    source: 'src/components/ticket/TicketUploadModal.tsx',
    symbol: 'TicketUploadModal',
    responsibility: 'ticket dialog surface and keyboard close path',
  },
  {
    source: 'src/components/ui/plain-dialog.tsx',
    symbol: 'PlainDialog',
    responsibility: 'shared dialog title and close-control layout',
  },
];

export const TICKET_MODAL_ASSERTION_IDS = [
  'mypage-ticket-flow-missing',
  'mypage-ticket-escape-missing',
];

// Every record below is deliberately tied to a source/contract/fixture and a
// concrete route-flow assertion. The result writer adds the source and
// validator hashes plus browser version for each matrix case, so a screenshot
// or assertion cannot be reused without its execution context.
export const ROUTE_FLOW_EVIDENCE_RECORDS = [
  {
    id: 'home-content-and-navigation',
    flow: 'home',
    source: HOME_FLOW_SOURCE,
    contractComponentIds: ['src/pages/AppRoutes.tsx#Home'],
    contractStatuses: ['registered'],
    hostScenarioIds: [
      'state:src/pages/AppRoutes.tsx#AppRoutes:data=single|variant.route=home|variant.theme=light',
      'state:src/pages/AppRoutes.tsx#AppRoutes:data=single|variant.route=home|variant.theme=dark',
    ],
    fixtureIds: ['home bootstrap', 'home widgets'],
    scenarioIds: ['/home#home-content-and-navigation'],
    validator: 'homeAssertions',
    assertionIds: HOME_ASSERTION_IDS,
  },
  {
    id: 'mypage-stats-and-ticket-host',
    flow: 'mypage',
    source: MY_PAGE_FLOW_SOURCE,
    contractComponentIds: ['src/pages/AppRoutes.tsx#MyPage'],
    contractStatuses: ['registered'],
    hostScenarioIds: [
      'state:src/pages/AppRoutes.tsx#AppRoutes:data=single|variant.route=mypage|variant.theme=light',
      'state:src/pages/AppRoutes.tsx#AppRoutes:data=single|variant.route=mypage|variant.theme=dark',
    ],
    fixtureIds: ['auth/mypage', 'my page diary entries', 'my page diary statistics'],
    scenarioIds: ['/mypage#stats-tab-open', '/mypage#ticket-dialog-keyboard'],
    validator: 'myPageAssertions',
    assertionIds: MY_PAGE_ASSERTION_IDS,
  },
  {
    id: 'ticket-upload-modal-host',
    flow: 'mypage',
    source: TICKET_MODAL_FLOW_SOURCE_IDENTITIES,
    contractComponentIds: ['src/components/mypage/MyPageRuntime.tsx#TicketUploadModal'],
    contractStatuses: ['registered'],
    hostScenarioIds: [
      'state:src/components/ticket/TicketUploadModal.tsx#TicketUploadModal:data=empty|interactions=default|system=online|variant.gameMatch=missing',
    ],
    fixtureIds: ['auth/mypage', 'ticket-upload-dialog:empty'],
    scenarioIds: ['/mypage#ticket-dialog-keyboard'],
    validator: 'myPageAssertions',
    assertionIds: TICKET_MODAL_ASSERTION_IDS,
  },
  {
    id: 'stadium-guide-route-and-runtime',
    flow: 'stadium',
    source: STADIUM_FLOW_SOURCE_IDENTITIES,
    contractComponentIds: [
      'src/pages/AppRoutes.tsx#StadiumGuide',
      'src/components/stadium/StadiumGuide.tsx#StadiumGuide',
      'src/components/stadium/StadiumGuide.tsx#StadiumGuideRuntime',
    ],
    contractStatuses: ['registered', 'registered', 'registered'],
    hostScenarioIds: [
      'state:src/components/stadium/StadiumGuide.tsx#StadiumGuide:variant.phase=fallback|variant.theme=light',
      'state:src/components/stadium/StadiumGuide.tsx#StadiumGuide:variant.phase=fallback|variant.theme=dark',
      'state:src/components/stadium/StadiumGuide.tsx#StadiumGuide:variant.phase=runtime|variant.theme=light',
      'state:src/components/stadium/StadiumGuide.tsx#StadiumGuide:variant.phase=runtime|variant.theme=dark',
    ],
    fixtureIds: ['stadium guide list', 'stadium guide places'],
    scenarioIds: ['/stadium#seat-map-render-focus'],
    validator: 'stadiumAssertions',
    assertionIds: STADIUM_ASSERTION_IDS,
  },
  {
    id: 'navbar-200-percent-interactive-surface',
    flow: 'product-defects',
    source: PRODUCT_DEFECT_SOURCES.navbar,
    contractComponentIds: [],
    contractStatuses: [],
    hostScenarioIds: [],
    fixtureIds: ['auth/mypage'],
    scenarioIds: ['/mypage#ticket-dialog-keyboard', '/stadium#seat-map-render-focus'],
    validator: 'productDefectAssertions',
    assertionIds: ['navbar-interactive-overlap'],
  },
  {
    id: 'ticket-modal-200-percent-surface',
    flow: 'product-defects',
    source: TICKET_MODAL_FLOW_SOURCE_IDENTITIES,
    contractComponentIds: ['src/components/mypage/MyPageRuntime.tsx#TicketUploadModal'],
    contractStatuses: ['registered'],
    hostScenarioIds: [
      'state:src/components/ticket/TicketUploadModal.tsx#TicketUploadModal:data=empty|interactions=default|system=online|variant.gameMatch=missing',
    ],
    fixtureIds: ['auth/mypage', 'ticket-upload-dialog:empty'],
    scenarioIds: ['/mypage#ticket-dialog-keyboard'],
    validator: 'productDefectAssertions',
    assertionIds: [
      'ticket-modal-title-overflow',
      'ticket-modal-title-close-overlap',
      'ticket-modal-dropzone-clipped',
      'ticket-modal-interactive-overlap',
    ],
  },
];

export const routeFlowLabel = ({ browser, route, width, zoom }) => (
  `${browser}:${route}:${width}px:${zoom * 100}%`
);

const sha256File = async (path) => createHash('sha256').update(await readFile(path)).digest('hex');

const sourcePathsForRecord = (record) => {
  const sources = Array.isArray(record.source) ? record.source : [record.source];
  return sources.map(({ source }) => ({ source, path: join(PROJECT_ROOT, source) }));
};

export const loadRouteFlowEvidenceContext = async () => {
  const sourceSnapshots = {};
  for (const record of ROUTE_FLOW_EVIDENCE_RECORDS) {
    for (const { source, path } of sourcePathsForRecord(record)) {
      if (!sourceSnapshots[source]) sourceSnapshots[source] = await sha256File(path);
    }
  }
  return {
    validatorScript: 'scripts/visual-qa-route-flow.integration.mjs',
    validatorScriptSha256: await sha256File(SCRIPT_PATH),
    fixtureRegistry: 'scripts/reflow-320-fixtures.mjs',
    fixtureRegistrySha256: await sha256File(join(PROJECT_ROOT, 'scripts/reflow-320-fixtures.mjs')),
    sourceSnapshots,
  };
};

export const buildRouteFlowEvidenceManifest = ({
  context,
  browser,
  browserVersion,
  width,
  height,
  zoom,
}) => ROUTE_FLOW_EVIDENCE_RECORDS.map((record) => {
  const sources = (Array.isArray(record.source) ? record.source : [record.source]).map((source) => ({
    source: source.source,
    symbol: source.symbol,
    responsibility: source.responsibility,
    sourceSnapshotSha256: context.sourceSnapshots[source.source],
  }));
  return {
    id: record.id,
    flow: record.flow,
    sources,
    contractComponentIds: record.contractComponentIds,
    contractStatuses: record.contractStatuses,
    hostScenarioIds: record.hostScenarioIds,
    fixtureIds: record.fixtureIds,
    fixtureRegistry: context.fixtureRegistry,
    fixtureRegistrySha256: context.fixtureRegistrySha256,
    scenarioIds: record.scenarioIds,
    validator: record.validator,
    validatorScript: context.validatorScript,
    validatorScriptSha256: context.validatorScriptSha256,
    assertionIds: record.assertionIds,
    execution: {
      browser,
      browserVersion,
      platform: process.platform,
      architecture: process.arch,
      viewport: { width, height },
      requestedZoom: zoom,
      zoomMethod: 'document.documentElement.style.fontSize',
    },
  };
});

export const resolveRouteFlowStatus = ({ blocked = false, errors = [], issues = [] } = {}) => {
  if (blocked) return 'NOT_TESTED';
  if (errors.length > 0) return 'FAIL';
  if (issues.length > 0) return 'REVIEW';
  return 'PASS';
};

const waitFor = async (page, selector, timeout = 10_000) => {
  await page.locator(selector).first().waitFor({ state: 'visible', timeout });
};

const waitForCondition = async (page, predicate, arg, timeout = 10_000) => {
  await page.waitForFunction(predicate, arg, { timeout });
};

export const homeAssertions = (evidence) => {
  const failures = [];
  if (!evidence?.priorityPanelVisible) {
    failures.push({
      id: 'home-priority-panel-missing',
      message: 'the real home match-priority panel is not visible',
      evidence,
    });
  }
  if (!evidence?.priorityHeadingVisible) {
    failures.push({
      id: 'home-priority-heading-missing',
      message: 'the home match-priority panel has no visible fixture heading',
      evidence,
    });
  }
  if ((evidence?.gameCardCount ?? 0) < 1) {
    failures.push({
      id: 'home-game-cards-missing',
      message: 'the fixture-backed home match panel has no game card',
      evidence,
    });
  }
  if (!evidence?.fixtureTeamsVisible) {
    failures.push({
      id: 'home-fixture-content-missing',
      message: 'the home panel does not expose the fixture teams from the stubbed payload',
      evidence,
    });
  }
  if (!evidence?.primaryActionVisible) {
    failures.push({
      id: 'home-primary-action-missing',
      message: 'the home primary route action is not visible',
      evidence,
    });
  }
  if (!evidence?.dateNextVisible || evidence?.dateNextDisabled) {
    failures.push({
      id: 'home-date-navigation-missing',
      message: 'the home next-date control is missing or disabled despite fixture navigation data',
      evidence,
    });
  }
  if (evidence?.dateNavigationChecked && !evidence.dateNavigationUpdated) {
    failures.push({
      id: 'home-date-navigation-not-updated',
      message: 'the home next-date interaction did not update the route query',
      evidence,
    });
  }
  if (evidence?.dateNavigationChecked
      && evidence?.requireNoTitleOverlapAfterDateNavigation
      && evidence?.homeTitleHeaderOverlapAfterDateNavigation) {
    failures.push({
      id: 'home-title-overlap-after-date-navigation',
      message: 'the Home page title overlaps the sticky navbar after mobile date navigation',
      evidence: evidence.homeTitleHeaderOverlapAfterDateNavigation,
    });
  }
  if (evidence?.dateNavigationChecked && (evidence?.navbarInteractiveOverlaps?.length ?? 0) > 0) {
    failures.push({
      id: 'home-navbar-interactive-overlap',
      message: 'the sticky public navbar covers a Home date control after asynchronous date reflow',
      evidence: evidence.navbarInteractiveOverlaps,
    });
  }
  if ((evidence?.navbarContentOverflows?.length ?? 0) > 0) {
    failures.push({
      id: 'home-navbar-content-overflow',
      message: 'visible Home navbar content extends outside its capsule',
      evidence: evidence.navbarContentOverflows,
    });
  }
  const homeTitleHeaderOverlapAtTop = evidence
    && Object.prototype.hasOwnProperty.call(evidence, 'homeTitleHeaderOverlapAtTop')
    ? evidence.homeTitleHeaderOverlapAtTop
    : (evidence?.scrollY ?? 0) <= 1 ? evidence?.homeTitleHeaderOverlap : null;
  if (homeTitleHeaderOverlapAtTop) {
    failures.push({
      id: 'home-title-header-overlap',
      message: 'the sticky public navbar overlaps the Home page title at the top of the page',
      evidence: homeTitleHeaderOverlapAtTop,
    });
  }
  return failures;
};

export const myPageAssertions = (evidence) => {
  const failures = [];
  if (!evidence?.shellVisible) {
    failures.push({
      id: 'mypage-shell-missing',
      message: 'the authenticated MyPage runtime shell is not visible',
      evidence,
    });
  }
  if (!evidence?.statsToggleVisible || !evidence?.statsPanelVisible) {
    failures.push({
      id: 'mypage-stats-flow-missing',
      message: 'the MyPage stats control did not expose its expected panel',
      evidence,
    });
  }
  if (!evidence?.seasonHeatmapVisible) {
    failures.push({
      id: 'mypage-season-flow-missing',
      message: 'the MyPage season navigation did not expose its heatmap',
      evidence,
    });
  }
  if (!evidence?.ticketOpenVisible || !evidence?.dialogVisible || !evidence?.cancelFocused) {
    failures.push({
      id: 'mypage-ticket-flow-missing',
      message: 'the MyPage ticket action did not open a focusable upload dialog',
      evidence,
    });
  }
  if (!evidence?.dialogClosedByEscape) {
    failures.push({
      id: 'mypage-ticket-escape-missing',
      message: 'the MyPage ticket dialog did not close through Escape',
      evidence,
    });
  }
  return failures;
};

export const stadiumAssertions = (evidence) => {
  const failures = [];
  if (!evidence?.seatMapVisible) {
    failures.push({
      id: 'stadium-seat-map-missing',
      message: 'the stadium route did not expose the real seat-map surface',
      evidence,
    });
  }
  if (!evidence?.guideSelectVisible) {
    failures.push({
      id: 'stadium-guide-select-missing',
      message: 'the stadium route did not expose the guide selector',
      evidence,
    });
  }
  if (!evidence?.guideSelectFocused) {
    failures.push({
      id: 'stadium-guide-select-focus-missing',
      message: 'the stadium guide selector did not receive focus',
      evidence,
    });
  }
  if ((evidence?.titleLineCount ?? 0) < 1
      || (evidence?.titleLineCount ?? 0) > 1
      || evidence?.titleOverflowsHero) {
    failures.push({
      id: 'stadium-guide-title-reflow',
      message: 'the Stadium Guide title breaks into an excessively narrow column or overflows its hero',
      evidence: {
        titleLineCount: evidence?.titleLineCount ?? null,
        titleOverflowsHero: evidence?.titleOverflowsHero ?? null,
        heroWidth: evidence?.heroWidth ?? null,
      },
    });
  }
  if ((evidence?.descriptionLineCount ?? 0) < 1
      || (evidence?.descriptionLineCount ?? 0) > 8
      || evidence?.descriptionOverflowsHero) {
    failures.push({
      id: 'stadium-guide-description-reflow',
      message: 'the Stadium Guide description is too narrow or overflows its hero',
      evidence: {
        descriptionLineCount: evidence?.descriptionLineCount ?? null,
        descriptionOverflowsHero: evidence?.descriptionOverflowsHero ?? null,
        heroWidth: evidence?.heroWidth ?? null,
      },
    });
  }
  return failures;
};

export const collectHomeEvidence = async (page) => page.evaluate((source) => {
  const panel = document.querySelector(source.selectors.priorityPanel);
  const panelText = panel?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const heading = panel?.querySelector('h2, h3');
  const primaryAction = document.querySelector(source.selectors.primaryAction);
  const datePrevious = document.querySelector(source.selectors.datePrev);
  const dateNext = document.querySelector(source.selectors.dateNext);
  const pageTitle = document.querySelector('main h1') ?? document.querySelector('h1');
  const gameCards = panel?.querySelectorAll(source.selectors.gameCard) ?? [];
  const rectData = (rect) => ({
    x: Number((rect.x ?? rect.left).toFixed(2)),
    y: Number((rect.y ?? rect.top).toFixed(2)),
    width: Number(rect.width.toFixed(2)),
    height: Number(rect.height.toFixed(2)),
    right: Number(rect.right.toFixed(2)),
    bottom: Number(rect.bottom.toFixed(2)),
  });
  const intersect = (left, right) => {
    const x = Math.max(left.left, right.left);
    const y = Math.max(left.top, right.top);
    const rightEdge = Math.min(left.right, right.right);
    const bottomEdge = Math.min(left.bottom, right.bottom);
    return rightEdge > x && bottomEdge > y
      ? { left: x, top: y, right: rightEdge, bottom: bottomEdge, width: rightEdge - x, height: bottomEdge - y }
      : null;
  };
  const navbarRoot = document.querySelector('header');
  const navbar = document.querySelector('[data-testid="navbar-capsule"]') ?? navbarRoot;
  const navbarRect = navbar?.getBoundingClientRect();
  const pageTitleRect = pageTitle?.getBoundingClientRect();
  const navbarContentOverflows = navbar instanceof HTMLElement && navbarRect
    ? [...navbar.children].flatMap((child) => {
      if (!(child instanceof HTMLElement)) return [];
      const style = getComputedStyle(child);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity || '1') <= 0.01) {
        return [];
      }
      const childRect = child.getBoundingClientRect();
      if (childRect.width <= 0 || childRect.height <= 0) return [];
      const overflows = childRect.left < navbarRect.left - 0.5
        || childRect.right > navbarRect.right + 0.5
        || childRect.top < navbarRect.top - 0.5
        || childRect.bottom > navbarRect.bottom + 0.5;
      return overflows
        ? [{ className: String(child.className || child.tagName), rect: rectData(childRect), navbarRect: rectData(navbarRect) }]
        : [];
    })
    : [];
  const homeTitleHeaderOverlap = navbarRect && pageTitleRect
    ? intersect(navbarRect, pageTitleRect)
    : null;
  const navbarInteractiveOverlaps = navbar instanceof HTMLElement && navbarRect
    ? [
      ['home-primary-action', primaryAction],
      ['home-date-prev', datePrevious],
      ['home-date-next', dateNext],
    ].flatMap(([id, element]) => {
      if (!(element instanceof HTMLElement)) return [];
      const elementRect = element.getBoundingClientRect();
      const overlap = intersect(navbarRect, elementRect);
      if (!overlap) return [];
      const hitPoint = [
        [overlap.left + overlap.width / 2, overlap.top + overlap.height / 2],
        [overlap.left + 1, overlap.top + 1],
      ].find(([x, y]) => {
        const topElement = document.elementFromPoint(x, y);
        return topElement && navbarRoot
          && (navbarRoot === topElement || navbarRoot.contains(topElement));
      });
      return hitPoint
        ? [{ id, elementRect: rectData(elementRect), navbarRect: rectData(navbarRect), overlap: rectData(overlap) }]
        : [];
    })
    : [];
  return {
    source,
    priorityPanelVisible: panel instanceof HTMLElement && panel.getBoundingClientRect().height > 0,
    priorityHeadingVisible: heading instanceof HTMLElement
      && heading.getBoundingClientRect().height > 0
      && (heading.textContent?.trim().length ?? 0) > 0,
    priorityHeadingText: heading?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    pageTitleText: pageTitle?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    pageTitleRect: pageTitleRect ? rectData(pageTitleRect) : null,
    homeTitleHeaderOverlap: homeTitleHeaderOverlap ? rectData(homeTitleHeaderOverlap) : null,
    scrollY: window.scrollY,
    navbarContentOverflows,
    gameCardCount: gameCards.length,
    fixtureTeamsVisible: panelText.includes('한화 이글스') && panelText.includes('롯데 자이언츠'),
    panelText: panelText.slice(0, 1000),
    primaryActionVisible: primaryAction instanceof HTMLElement && primaryAction.getBoundingClientRect().height > 0,
    dateNextVisible: dateNext instanceof HTMLElement && dateNext.getBoundingClientRect().height > 0,
    dateNextDisabled: dateNext instanceof HTMLButtonElement ? dateNext.disabled : null,
    navbarInteractiveOverlaps,
    url: window.location.href,
  };
}, HOME_FLOW_SOURCE);

const collectProductDefectEvidence = async (page) => page.evaluate((sourceMap) => {
  const rectData = (rect) => ({
    x: Number((rect.x ?? rect.left).toFixed(2)),
    y: Number((rect.y ?? rect.top).toFixed(2)),
    width: Number(rect.width.toFixed(2)),
    height: Number(rect.height.toFixed(2)),
    right: Number(rect.right.toFixed(2)),
    bottom: Number(rect.bottom.toFixed(2)),
  });
  const intersect = (a, b) => {
    const left = Math.max(a.left, b.left);
    const top = Math.max(a.top, b.top);
    const right = Math.min(a.right, b.right);
    const bottom = Math.min(a.bottom, b.bottom);
    return right > left && bottom > top
      ? { left, top, right, bottom, width: right - left, height: bottom - top }
      : null;
  };
  const clipRect = (element) => {
    let visible = {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
    };
    let ancestor = element.parentElement;
    while (ancestor) {
      const style = getComputedStyle(ancestor);
      const clips = ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflow)
        || ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX)
        || ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowY);
      if (clips) {
        const next = intersect(visible, ancestor.getBoundingClientRect());
        if (!next) return null;
        visible = next;
      }
      ancestor = ancestor.parentElement;
    }
    return visible;
  };
  const visibleRect = (element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const clip = clipRect(element);
    const visible = clip ? intersect(rect, clip) : rect;
    return visible ? { rect, visible } : null;
  };
  const selector = (element) => element?.getAttribute('data-testid')
    || element?.getAttribute('aria-label')
    || element?.tagName?.toLowerCase()
    || null;
  const elementForSelector = (candidate) => document.querySelector(candidate);
  const targetRect = (candidate) => visibleRect(elementForSelector(candidate));
  const navbarTargets = sourceMap.navbar.selectors
    .map((candidate) => ({ candidate, element: elementForSelector(candidate) }))
    .filter(({ element }) => element instanceof HTMLElement)
    .map(({ candidate, element }) => {
      const geometry = targetRect(candidate);
      return {
        candidate,
        selector: selector(element),
        element,
        geometry,
      };
    })
    // A responsive toggle can intentionally expose both a semantic and a
    // data-testid selector. Treat those as one control, otherwise the audit
    // reports the element overlapping itself in the 200% matrix.
    .filter((target, index, targets) => targets.findIndex((candidate) => candidate.element === target.element) === index);
  const overlaps = [];
  for (let leftIndex = 0; leftIndex < navbarTargets.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < navbarTargets.length; rightIndex += 1) {
      const left = navbarTargets[leftIndex];
      const right = navbarTargets[rightIndex];
      if (!left.geometry?.visible || !right.geometry?.visible) continue;
      const area = intersect(left.geometry.visible, right.geometry.visible);
      if (!area) continue;
      const points = [
        [area.left + (area.width / 2), area.top + (area.height / 2)],
        [area.left + 2, area.top + 2],
        [area.right - 2, area.bottom - 2],
      ].filter(([x, y]) => x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight);
      const hitByOtherControl = points.some(([x, y]) => {
        const topElement = document.elementFromPoint(x, y);
        return topElement && (left.element === topElement || left.element.contains(topElement)
          || right.element === topElement || right.element.contains(topElement));
      });
      overlaps.push({
        left: left.selector,
        right: right.selector,
        area: rectData(area),
        hitByOtherControl,
      });
    }
  }
  const title = elementForSelector(sourceMap.ticketModal.selectors[0]);
  const titleRange = title ? document.createRange() : null;
  if (titleRange) titleRange.selectNodeContents(title);
  const titleTextRect = titleRange?.getBoundingClientRect() ?? null;
  const dropzone = targetRect(sourceMap.ticketModal.selectors[1]);
  const cancel = targetRect(sourceMap.ticketModal.selectors[2]);
  const closeButton = targetRect(sourceMap.ticketModal.selectors[3]);
  const titleCloseOverlap = titleTextRect && closeButton?.visible
    ? intersect(titleTextRect, closeButton.visible)
    : null;
  const dropzoneVisibleRatio = dropzone?.rect.width > 0 && dropzone.rect.height > 0
    ? dropzone.visible.height / dropzone.rect.height
    : 0;
  const visibleTicketOverlap = dropzone?.visible && cancel?.visible
    ? intersect(dropzone.visible, cancel.visible)
    : null;
  return {
    sourceMap,
    navbar: {
      targets: navbarTargets.map(({ candidate, selector: targetSelector, geometry }) => ({
        candidate,
        selector: targetSelector,
        rect: geometry?.rect ? rectData(geometry.rect) : null,
        visibleRect: geometry?.visible ? rectData(geometry.visible) : null,
      })),
      actualInteractiveOverlaps: overlaps.filter((overlap) => overlap.hitByOtherControl),
    },
    ticketModal: {
      title: {
        selector: selector(title),
        lineCount: titleRange ? [...titleRange.getClientRects()].length : 0,
        rect: title ? rectData(title.getBoundingClientRect()) : null,
        textRect: titleTextRect ? rectData(titleTextRect) : null,
      },
      closeButton: closeButton ? {
        rect: rectData(closeButton.rect),
        visibleRect: rectData(closeButton.visible),
      } : null,
      titleCloseOverlap: titleCloseOverlap ? rectData(titleCloseOverlap) : null,
      dropzone: dropzone ? {
        rect: rectData(dropzone.rect),
        visibleRect: rectData(dropzone.visible),
        visibleRatio: Number(dropzoneVisibleRatio.toFixed(3)),
      } : null,
      cancel: cancel ? {
        rect: rectData(cancel.rect),
        visibleRect: rectData(cancel.visible),
      } : null,
      actualInteractiveOverlap: visibleTicketOverlap ? rectData(visibleTicketOverlap) : null,
    },
  };
}, PRODUCT_DEFECT_SOURCES);

export const productDefectAssertions = (evidence, { zoom } = {}) => {
  if (zoom !== 2) return [];
  const failures = [];
  if ((evidence.navbar?.actualInteractiveOverlaps?.length ?? 0) > 0) {
    failures.push({
      id: 'navbar-interactive-overlap',
      message: 'navbar notification/DM/menu controls have an actual hit-area overlap',
      evidence: evidence.navbar.actualInteractiveOverlaps,
    });
  }
  if (evidence.ticketModal?.title && evidence.ticketModal.title.lineCount > 2) {
    failures.push({
      id: 'ticket-modal-title-overflow',
      message: 'ticket modal title is split into more than two visual lines',
      evidence: evidence.ticketModal.title,
    });
  }
  if (evidence.ticketModal?.titleCloseOverlap) {
    failures.push({
      id: 'ticket-modal-title-close-overlap',
      message: 'ticket modal title text overlaps the dialog close control',
      evidence: evidence.ticketModal.titleCloseOverlap,
    });
  }
  if (evidence.ticketModal?.dropzone && evidence.ticketModal.dropzone.visibleRatio < 0.85) {
    failures.push({
      id: 'ticket-modal-dropzone-clipped',
      message: 'ticket upload dropzone is mostly clipped by the scroll body at 200% text zoom',
      evidence: evidence.ticketModal.dropzone,
    });
  }
  if (evidence.ticketModal?.actualInteractiveOverlap) {
    failures.push({
      id: 'ticket-modal-interactive-overlap',
      message: 'ticket upload dropzone and cancel button visibly overlap',
      evidence: evidence.ticketModal.actualInteractiveOverlap,
    });
  }
  return failures;
};

export const screenshotEvidenceFilename = (browserName, label) => `${browserName}-${label}.png`;

const screenshotEvidence = async (page, outputDir, label) => {
  if (!outputDir) return null;
  await mkdir(outputDir, { recursive: true });
  const browserName = page.context().browser()?.browserType().name() ?? 'unknown';
  const screenshotPath = join(outputDir, screenshotEvidenceFilename(browserName, label));
  await page.screenshot({ path: screenshotPath, fullPage: false });
  const sha256 = createHash('sha256').update(await readFile(screenshotPath)).digest('hex');
  return { path: screenshotPath, sha256 };
};

const measureBottomDockReachability = async (page) => page.evaluate(async () => {
  const dock = document.querySelector(
    '[data-testid="public-mobile-bottom-nav"], [data-testid="auth-mobile-bottom-nav"]',
  );
  if (!dock || window.innerWidth > 640) {
    return { applicable: false, reachable: null, reason: dock ? 'desktop viewport' : 'no mobile dock' };
  }

  const main = document.querySelector('main');
  const controls = [...(main?.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [role="button"]',
  ) ?? [])].filter((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none'
      && style.visibility !== 'hidden'
      && Number(style.opacity || '1') > 0.01
      && rect.width > 0
      && rect.height > 0;
  });
  const target = controls.sort((left, right) => (
    right.getBoundingClientRect().bottom - left.getBoundingClientRect().bottom
  ))[0];
  if (!target) {
    return { applicable: true, reachable: false, reason: 'no visible main control' };
  }

  const rootStyle = document.documentElement.style;
  const previousScrollBehavior = rootStyle.scrollBehavior;
  rootStyle.scrollBehavior = 'auto';
  target.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'instant' });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const targetRect = target.getBoundingClientRect();
  const dockRect = dock.getBoundingClientRect();
  const centerX = targetRect.left + targetRect.width / 2;
  const centerY = targetRect.top + targetRect.height / 2;
  const centerInViewport = centerX >= 0 && centerX < window.innerWidth
    && centerY >= 0 && centerY < window.innerHeight;
  const centerUnderDock = centerInViewport
    && centerX >= dockRect.left && centerX <= dockRect.right
    && centerY >= dockRect.top && centerY <= dockRect.bottom;
  const topElement = centerInViewport ? document.elementFromPoint(centerX, centerY) : null;
  const centerReceivesInput = Boolean(topElement && (topElement === target || target.contains(topElement)));
  const scrollContainers = [];
  for (let ancestor = target.parentElement; ancestor instanceof HTMLElement; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor);
    if (!/(auto|scroll|hidden)/.test(style.overflowY)) continue;
    const rect = ancestor.getBoundingClientRect();
    scrollContainers.push({
      testId: ancestor.dataset.testid || null,
      overflowY: style.overflowY,
      scrollTop: Number(ancestor.scrollTop.toFixed(2)),
      scrollHeight: ancestor.scrollHeight,
      clientHeight: ancestor.clientHeight,
      paddingBottom: style.paddingBottom,
      scrollPaddingBottom: style.scrollPaddingBottom,
      top: Number(rect.top.toFixed(2)),
      bottom: Number(rect.bottom.toFixed(2)),
    });
  }
  const documentScrollRoot = document.scrollingElement;
  const evidence = {
    applicable: true,
    reachable: centerInViewport && (!centerUnderDock || centerReceivesInput),
    scrollY: Number(window.scrollY.toFixed(2)),
    target: target.dataset.testid || `${target.tagName.toLowerCase()}${target.getAttribute('aria-label') ? `:${target.getAttribute('aria-label')}` : ''}`,
    targetRect: {
      top: Number(targetRect.top.toFixed(2)),
      bottom: Number(targetRect.bottom.toFixed(2)),
    },
    dockTop: Number(dockRect.top.toFixed(2)),
    centerUnderDock,
    centerReceivesInput,
    topElement: topElement instanceof HTMLElement
      ? topElement.dataset.testid || topElement.tagName.toLowerCase()
      : null,
    documentScroll: documentScrollRoot ? {
      scrollTop: Number(documentScrollRoot.scrollTop.toFixed(2)),
      maxScrollTop: documentScrollRoot.scrollHeight - documentScrollRoot.clientHeight,
    } : null,
    scrollContainers,
  };
  rootStyle.scrollBehavior = previousScrollBehavior;
  return evidence;
});

export const bottomDockReachabilityAssertions = (evidence) => {
  if (!evidence?.applicable || evidence.reachable !== false) {
    return [];
  }
  return [{
    id: 'mobile-bottom-dock-unreachable',
    message: 'the last visible main-page control cannot receive input above the fixed mobile dock',
    evidence,
  }];
};

const setTextZoom = async (page, zoom, selectors = []) => {
  const before = await page.evaluate((keySelectors) => {
    const read = (selector) => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).fontSize : null;
    };
    return {
      rootFontSize: getComputedStyle(document.documentElement).fontSize,
      keyFontSizes: Object.fromEntries(keySelectors.map((selector) => [selector, read(selector)])),
    };
  }, selectors);
  await page.evaluate((nextZoom) => {
    document.documentElement.style.fontSize = `${16 * nextZoom}px`;
  }, zoom);
  await page.waitForTimeout(250);
  const after = await page.evaluate((keySelectors) => {
    const read = (selector) => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).fontSize : null;
    };
    return {
      rootFontSize: getComputedStyle(document.documentElement).fontSize,
      keyFontSizes: Object.fromEntries(keySelectors.map((selector) => [selector, read(selector)])),
    };
  }, selectors);
  return {
    method: 'document.documentElement.style.fontSize',
    requestedZoom: zoom,
    before,
    after,
  };
};

const measureFocusedRoute = async (page, route, width, zoom, flow) => {
  const viewport = { width, height: width <= 430 ? 844 : 900 };
  const measurement = await page.evaluate(VISUAL_QA_PROBE);
  return {
    flow,
    route,
    viewport,
    zoom,
    focus: await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof HTMLElement
        ? { selector: active.id ? `#${active.id}` : active.getAttribute('data-testid') }
        : null;
    }),
    focusObscured: measurement.focusObscured ?? [],
    focusPartiallyObscured: measurement.focusPartiallyObscured ?? [],
    issues: buildIssues({ route: `${route}#flow=${flow}`, viewport, measurement }),
  };
};

const runStadiumFlow = async (page, baseUrl, width, zoom, evidenceDir) => {
  await page.goto(new URL('/stadium', baseUrl).toString(), { waitUntil: 'commit' });
  await settle(page);
  const zoomMetrics = await setTextZoom(page, zoom, ['#stadium-guide-select', '[data-testid="stadium-seat-map"] h2']);
  // The page renders a mobile and a desktop seat-map; only one is displayed per
  // viewport, so target the visible instance instead of the DOM-first (possibly hidden) one.
  const visibleSeatMap = '[data-testid="stadium-seat-map"]:visible';
  await waitFor(page, visibleSeatMap);
  const seatMapVisible = await page.locator(visibleSeatMap).first().isVisible();
  const guideSelect = page.locator('#stadium-guide-select');
  const guideSelectVisible = await guideSelect.isVisible();
  await guideSelect.focus();
  const guideSelectFocused = await page.evaluate(() => document.activeElement?.id === 'stadium-guide-select');
  const heroLayout = await page.evaluate(() => {
    const hero = document.querySelector('.stadium-hero-container');
    const title = hero?.querySelector('[data-testid="stadium-guide-title"]');
    const description = hero?.querySelector('[data-testid="stadium-guide-description"]');
    const countLines = (element) => {
      if (!element) return 0;
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    };
    const overflows = (element, container) => Boolean(element && container
      && (element.scrollWidth > element.clientWidth + 1
        || element.getBoundingClientRect().right > container.getBoundingClientRect().right + 1));
    return {
      heroWidth: hero ? Number(hero.clientWidth.toFixed(2)) : null,
      titleLineCount: countLines(title),
      titleOverflowsHero: overflows(title, hero),
      descriptionLineCount: countLines(description),
      descriptionOverflowsHero: overflows(description, hero),
    };
  });
  const stadiumEvidence = {
    sourceIdentities: STADIUM_FLOW_SOURCE_IDENTITIES,
    seatMapVisible,
    guideSelectVisible,
    guideSelectFocused,
    ...heroLayout,
  };
  const stadiumAssertionFailures = stadiumAssertions(stadiumEvidence);
  const normal = await measureFocusedRoute(page, '/stadium', width, zoom, 'seat-map-render-focus');
  normal.zoomMetrics = zoomMetrics;
  normal.stadiumEvidence = stadiumEvidence;
  normal.stadiumAssertionIds = STADIUM_ASSERTION_IDS;
  normal.stadiumAssertionFailures = stadiumAssertionFailures;
  normal.productEvidence = await collectProductDefectEvidence(page);
  normal.productEvidence.assertionFailures = [
    ...stadiumAssertionFailures,
    ...productDefectAssertions(normal.productEvidence, { zoom }),
  ];
  normal.productEvidence.screenshot = zoom === 2
    ? await screenshotEvidence(page, evidenceDir, `stadium-seat-map-render-focus-${width}-${zoom * 100}`)
    : null;
  normal.bottomDockReachability = await measureBottomDockReachability(page);
  const bottomDockFailures = bottomDockReachabilityAssertions(normal.bottomDockReachability);
  normal.stadiumAssertionFailures.push(...bottomDockFailures);
  normal.productEvidence.assertionFailures.push(...bottomDockFailures);
  return { normal };
};

const runMyPageFlow = async (page, baseUrl, width, zoom, evidenceDir) => {
  await page.goto(new URL('/mypage', baseUrl).toString(), { waitUntil: 'commit' });
  await settle(page);
  const zoomMetrics = await setTextZoom(page, zoom, [
    MY_PAGE_FLOW_SOURCE.selectors.statsToggle,
    `${MY_PAGE_FLOW_SOURCE.selectors.statsPanel} h2`,
    `${MY_PAGE_FLOW_SOURCE.selectors.dialog} h2`,
  ]);
  await waitFor(page, MY_PAGE_FLOW_SOURCE.selectors.statsToggle);
  const shellVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.shell).isVisible();
  const statsToggleVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.statsToggle).isVisible();
  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.statsToggle).click();
  await waitFor(page, MY_PAGE_FLOW_SOURCE.selectors.statsPanel);
  const statsPanelVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.statsPanel).isVisible();
  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.statsToggle).focus();
  const stats = await measureFocusedRoute(page, '/mypage', width, zoom, 'stats-tab-open');
  stats.zoomMetrics = zoomMetrics;
  stats.productEvidence = await collectProductDefectEvidence(page);
  stats.productEvidence.assertionFailures = productDefectAssertions(stats.productEvidence, { zoom });
  stats.productEvidence.screenshot = zoom === 2
    ? await screenshotEvidence(page, evidenceDir, `mypage-stats-tab-open-${width}-${zoom * 100}`)
    : null;

  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.seasonMenu).first().click();
  await waitFor(page, MY_PAGE_FLOW_SOURCE.selectors.seasonHeatmap);
  const seasonHeatmapVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.seasonHeatmap).isVisible();

  await waitFor(page, MY_PAGE_FLOW_SOURCE.selectors.ticketOpen);
  const ticketOpenVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.ticketOpen).isVisible();
  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.ticketOpen).click();
  await waitFor(page, MY_PAGE_FLOW_SOURCE.selectors.dialog);
  const dialogVisible = await page.locator(MY_PAGE_FLOW_SOURCE.selectors.dialog).isVisible();
  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.cancel).focus();
  const cancelFocused = await page.evaluate((selector) => document.activeElement === document.querySelector(selector), MY_PAGE_FLOW_SOURCE.selectors.cancel);
  const dialog = await measureFocusedRoute(page, '/mypage', width, zoom, 'ticket-dialog-keyboard');
  dialog.zoomMetrics = zoomMetrics;
  dialog.productEvidence = await collectProductDefectEvidence(page);
  dialog.productEvidence.assertionFailures = productDefectAssertions(dialog.productEvidence, { zoom });
  dialog.productEvidence.screenshot = zoom === 2
    ? await screenshotEvidence(page, evidenceDir, `mypage-ticket-dialog-keyboard-${width}-${zoom * 100}`)
    : null;
  await page.keyboard.press('Escape');
  await page.locator(MY_PAGE_FLOW_SOURCE.selectors.dialog).waitFor({ state: 'hidden', timeout: 5_000 });
  const dialogClosedByEscape = !(await page.locator(MY_PAGE_FLOW_SOURCE.selectors.dialog).isVisible());
  const myPageEvidence = {
    source: MY_PAGE_FLOW_SOURCE,
    shellVisible,
    statsToggleVisible,
    statsPanelVisible,
    seasonHeatmapVisible,
    ticketOpenVisible,
    dialogVisible,
    cancelFocused,
    dialogClosedByEscape,
  };
  const myPageAssertionFailures = myPageAssertions(myPageEvidence);
  stats.myPageEvidence = myPageEvidence;
  stats.myPageAssertionIds = MY_PAGE_ASSERTION_IDS;
  stats.myPageAssertionFailures = myPageAssertionFailures;
  dialog.myPageEvidence = myPageEvidence;
  dialog.myPageAssertionIds = MY_PAGE_ASSERTION_IDS;
  dialog.myPageAssertionFailures = myPageAssertionFailures;
  dialog.ticketModalEvidence = {
    sourceIdentities: TICKET_MODAL_FLOW_SOURCE_IDENTITIES,
    dialogVisible,
    cancelFocused,
    dialogClosedByEscape,
  };
  dialog.ticketModalAssertionIds = TICKET_MODAL_ASSERTION_IDS;
  dialog.ticketModalAssertionFailures = myPageAssertionFailures.filter(({ id }) => (
    TICKET_MODAL_ASSERTION_IDS.includes(id)
  ));
  stats.productEvidence.assertionFailures = [...stats.productEvidence.assertionFailures, ...myPageAssertionFailures];
  dialog.productEvidence.assertionFailures = [...dialog.productEvidence.assertionFailures, ...myPageAssertionFailures];

  return { stats, dialog, reenteredSeasonLog: true, dialogClosedByEscape, source: MY_PAGE_FLOW_SOURCE };
};

const runHomeFlow = async (page, baseUrl, width, zoom, evidenceDir) => {
  await page.goto(new URL('/home', baseUrl).toString(), { waitUntil: 'commit' });
  await settle(page);
  const zoomMetrics = await setTextZoom(page, zoom, [
    'h1',
    HOME_FLOW_SOURCE.selectors.primaryAction,
    HOME_FLOW_SOURCE.selectors.dateNext,
    `${HOME_FLOW_SOURCE.selectors.priorityPanel} h3`,
  ]);
  await waitFor(page, HOME_FLOW_SOURCE.selectors.priorityPanel);
  await waitFor(page, HOME_FLOW_SOURCE.selectors.gameCard);
  const initialHomeEvidence = await collectHomeEvidence(page);
  const initialLayoutScreenshot = zoom === 2
    ? await screenshotEvidence(page, evidenceDir, `home-layout-before-focus-${width}-${zoom * 100}`)
    : null;
  await page.locator(HOME_FLOW_SOURCE.selectors.dateNext).focus();
  const evidence = await collectHomeEvidence(page);
  const initialFailures = homeAssertions({
    ...evidence,
    homeTitleHeaderOverlapAtTop: initialHomeEvidence.homeTitleHeaderOverlap,
  });
  const beforeNavigationUrl = page.url();
  const dateNext = page.locator(HOME_FLOW_SOURCE.selectors.dateNext);
  if (!await dateNext.isDisabled()) {
    await dateNext.click();
    await waitForCondition(page, (previousUrl) => window.location.href !== previousUrl, beforeNavigationUrl);
    await page.locator(`${HOME_FLOW_SOURCE.selectors.dateNext}:not([disabled])`).waitFor({ state: 'visible' });
    await settle(page);
  }
  const afterNavigationUrl = page.url();
  const postNavigationEvidence = await collectHomeEvidence(page);
  const navigationEvidence = {
    ...postNavigationEvidence,
    homeTitleHeaderOverlapAtTop: postNavigationEvidence.scrollY <= 1
      ? postNavigationEvidence.homeTitleHeaderOverlap
      : null,
    homeTitleHeaderOverlapAfterDateNavigation: postNavigationEvidence.homeTitleHeaderOverlap,
    homeTitleHeaderScrollY: initialHomeEvidence.scrollY,
    requireNoTitleOverlapAfterDateNavigation: zoom === 2 && width <= 430,
    dateNavigationChecked: true,
    dateNavigationUpdated: afterNavigationUrl !== beforeNavigationUrl,
    beforeNavigationUrl,
    afterNavigationUrl,
  };
  const failures = [...initialFailures, ...homeAssertions(navigationEvidence)];
  const normal = await measureFocusedRoute(page, '/home', width, zoom, 'home-content-and-navigation');
  normal.zoomMetrics = zoomMetrics;
  normal.homeInitialEvidence = initialHomeEvidence;
  normal.homeEvidence = navigationEvidence;
  normal.homeInitialLayoutScreenshot = initialLayoutScreenshot;
  normal.homeAssertionIds = HOME_ASSERTION_IDS;
  normal.homeAssertionFailures = failures;
  normal.productEvidence = {
    source: HOME_FLOW_SOURCE,
    assertionFailures: failures,
    initialLayoutScreenshot,
    screenshot: zoom === 2
      ? await screenshotEvidence(page, evidenceDir, `home-content-and-navigation-${width}-${zoom * 100}`)
      : null,
  };
  normal.bottomDockReachability = await measureBottomDockReachability(page);
  const bottomDockFailures = bottomDockReachabilityAssertions(normal.bottomDockReachability);
  normal.homeAssertionFailures.push(...bottomDockFailures);
  normal.productEvidence.assertionFailures.push(...bottomDockFailures);
  return { normal };
};

const flattenFlowEvidence = (flowResult) => Object.values(flowResult)
  .flatMap((value) => (value && typeof value === 'object' && Array.isArray(value.issues) ? [value] : []));

const flattenProductFailures = (flowResult) => Object.values(flowResult)
  .flatMap((value) => value?.productEvidence?.assertionFailures ?? []);

export const runRouteFlowAudit = async ({
  baseUrl = process.env.VISUAL_QA_BASE_URL ?? 'http://127.0.0.1:5180',
  widths = ROUTE_FLOW_WIDTHS,
  zooms = ROUTE_FLOW_ZOOMS,
  browsers = ['chromium', 'webkit'],
  evidenceDir = process.env.VISUAL_QA_ROUTE_FLOW_EVIDENCE_DIR
    ?? '/private/tmp/kbo-visual-qa-route-flow/screenshots',
} = {}) => {
  const playwright = await loadPlaywright();
  const evidenceContext = await loadRouteFlowEvidenceContext();
  const results = [];
  for (const browserName of browsers) {
    const browserType = playwright[browserName];
    if (!browserType) {
      results.push({ browser: browserName, status: 'NOT_TESTED', reason: 'browser engine unavailable' });
      continue;
    }
    let browser;
    try {
      browser = await browserType.launch({ headless: true });
    } catch (error) {
      results.push({
        browser: browserName,
        status: 'NOT_TESTED',
        reason: error instanceof Error ? error.message : String(error),
      });
      continue;
    }
    try {
      const browserVersion = browser.version();
      for (const width of widths) {
        for (const zoom of zooms) {
          const context = await browser.newContext(routeFlowContextOptions(width));
          await installOfflineBoundary(context, baseUrl);
          const externalRequests = [];
          const failedRequests = [];
          context.on('requestfailed', (request) => {
            const requestUrl = new URL(request.url());
            failedRequests.push({
              url: `${requestUrl.origin}${requestUrl.pathname}`,
              error: request.failure()?.errorText ?? null,
            });
          });
          await context.route('**/*', (route) => {
            const requestUrl = new URL(route.request().url());
            if (requestUrl.origin !== new URL(baseUrl).origin) {
              externalRequests.push(requestUrl.origin);
              return route.abort();
            }
            return route.fallback();
          });
          await stubApi(context, { allowedOrigin: new URL(baseUrl).origin });
          await context.addInitScript(() => {
            try {
              window.localStorage.setItem('auth-bootstrap-hint', '1');
            } catch { /* local storage can be unavailable in hardened browsers */ }
          });
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', (error) => errors.push(error.message));
          try {
            const home = await runHomeFlow(page, baseUrl, width, zoom, evidenceDir);
            const stadium = await runStadiumFlow(page, baseUrl, width, zoom, evidenceDir);
            const mypage = await runMyPageFlow(page, baseUrl, width, zoom, evidenceDir);
            const issues = [...flattenFlowEvidence(home), ...flattenFlowEvidence(stadium), ...flattenFlowEvidence(mypage)]
              .flatMap((evidence) => evidence.issues);
            const productFailures = [
              ...flattenProductFailures(home),
              ...flattenProductFailures(stadium),
              ...flattenProductFailures(mypage),
            ];
            const evidenceManifest = buildRouteFlowEvidenceManifest({
              context: evidenceContext,
              browser: browserName,
              browserVersion,
              width,
              height: width <= 430 ? 844 : 900,
              zoom,
            });
            results.push({
              browser: browserName,
              browserVersion,
              width,
              zoom,
              status: resolveRouteFlowStatus({ errors, issues: [...issues, ...productFailures] }),
              issues,
              productFailures,
              externalRequests: [...new Set(externalRequests)],
              failedRequests,
              pageErrors: errors,
              evidenceManifest,
              flows: { home, stadium, mypage },
            });
          } catch (error) {
            results.push({
              browser: browserName,
              width,
              zoom,
              status: 'FAIL',
              browserVersion,
              errors: [error instanceof Error ? error.message : String(error)],
              externalRequests: [...new Set(externalRequests)],
              pageErrors: errors,
              evidenceManifest: buildRouteFlowEvidenceManifest({
                context: evidenceContext,
                browser: browserName,
                browserVersion,
                width,
                height: width <= 430 ? 844 : 900,
                zoom,
              }),
            });
          } finally {
            await context.close();
          }
        }
      }
    } finally {
      await browser.close();
    }
  }
  return results;
};

if (process.argv[1]?.endsWith('visual-qa-route-flow.integration.mjs')) {
  const outputPath = process.env.VISUAL_QA_ROUTE_FLOW_REPORT ?? '/private/tmp/kbo-visual-qa-route-flow.json';
  runRouteFlowAudit()
    .then(async (results) => {
      await writeFile(outputPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2)}\n`, 'utf8');
      const counts = results.reduce((summary, result) => {
        summary[result.status] = (summary[result.status] ?? 0) + 1;
        return summary;
      }, {});
      console.log(`[visual-qa:route-flow] ${JSON.stringify(counts)} report=${outputPath}`);
      if (results.some((result) => result.status === 'FAIL')) process.exitCode = 1;
      if (process.env.VISUAL_QA_ASSERT_PRODUCT_DEFECTS === '1'
        && results.some((result) => result.productFailures?.length > 0)) {
        console.error('[visual-qa:route-flow] product defect assertions failed');
        process.exitCode = 1;
      }
    })
    .catch((error) => {
      console.error(`[visual-qa:route-flow] FAILED ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    });
}
