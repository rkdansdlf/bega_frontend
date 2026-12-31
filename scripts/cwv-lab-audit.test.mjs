import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(scriptDir, '..');
const labScriptPath = path.join(scriptDir, 'cwv-lab-audit.mjs');

const writeMockPlaywrightModule = (filePath) => {
  writeFileSync(filePath, `
import { writeFileSync } from 'node:fs';
const metricNumber = (name, fallback) => {
  const value = Number(process.env[name] || fallback);
  return Number.isFinite(value) ? value : fallback;
};

let pageLoads = 0;

const createLocator = () => ({
  first() {
    return this;
  },
  count: async () => 1,
  isVisible: async () => true,
  isEnabled: async () => true,
  scrollIntoViewIfNeeded: async () => undefined,
  click: async () => undefined,
});

// Replays sample requests through the registered routes, newest first, the way
// Playwright resolves them, and logs how each one was answered.
const SAMPLE_REQUESTS = [
  { method: 'GET', url: 'https://api.example.test/api/leaderboard' },
  { method: 'OPTIONS', url: 'https://api.example.test/api/leaderboard' },
  { method: 'GET', url: 'https://api.example.test/api/auth/mypage' },
  { method: 'GET', url: 'http://127.0.0.1:5180/assets/api/chunk.js' },
];

const matches = (matcher, url) => (
  typeof matcher === 'function'
    ? matcher(new URL(url))
    : new URL(url).pathname.startsWith(matcher.replace('**', '').replace('*', ''))
);

const replayRequests = async (routes) => {
  const results = [];
  for (const sample of SAMPLE_REQUESTS) {
    const entry = routes.findLast(([matcher]) => matches(matcher, sample.url));
    let response = null;
    await entry?.[1]({
      request: () => ({
        url: () => sample.url,
        method: () => sample.method,
        headers: () => ({}),
      }),
      fulfill: async (value) => {
        response = value;
      },
    });
    results.push({ ...sample, status: response?.status ?? null });
  }
  return results;
};

const createPage = (routes = []) => ({
  addInitScript: async () => undefined,
  route: async (matcher, handler) => {
    routes.push([matcher, handler]);
  },
  getByRole: () => createLocator(),
  locator: () => createLocator(),
  goto: async () => {
    pageLoads += 1;
    if (process.env.CWV_LAB_MOCK_GOTO_ERROR) {
      throw new Error(process.env.CWV_LAB_MOCK_GOTO_ERROR);
    }
    if (process.env.CWV_LAB_MOCK_REQUEST_LOG) {
      writeFileSync(process.env.CWV_LAB_MOCK_REQUEST_LOG, JSON.stringify(await replayRequests(routes)));
    }
    return { status: () => 200 };
  },
  evaluate: async (fn) => {
    const source = String(fn);
    if (source.includes('window.__cwvLabPendingAction') && source.includes('return startTime')) {
      return 100;
    }
    if (source.includes('window.__cwvLabMetrics.syntheticActions.push')) {
      return undefined;
    }
    if (!source.includes('performance.getEntriesByType')) {
      return undefined;
    }

    const lcp = metricNumber('CWV_LAB_MOCK_LCP', 1000);
    const cls = metricNumber('CWV_LAB_MOCK_CLS', 0.01);
    const slowLoad = Number(process.env.CWV_LAB_MOCK_SLOW_LOAD);
    const synthetic = pageLoads === slowLoad ? 504 : metricNumber('CWV_LAB_MOCK_SYNTHETIC', 50);

    return {
      finalUrl: 'http://127.0.0.1:5180/',
      title: 'Mock CWV Lab',
      navigation: {
        requestStart: 0,
        responseStart: 4,
        domContentLoaded: 20,
        loadEventEnd: 30,
        duration: 30,
      },
      fcp: 100,
      lcp: {
        startTime: lcp,
        size: 1200,
        url: null,
        element: 'main',
      },
      cls,
      layoutShifts: cls > 0
        ? [{ startTime: 50, value: cls, sources: [{ node: 'main' }] }]
        : [],
      layoutShiftCount: cls > 0 ? 1 : 0,
      longTaskCount: 0,
      longTaskTotal: 0,
      longestLongTask: 0,
      syntheticInteractionMax: synthetic,
      syntheticActions: [{ label: 'mock action', startTime: 100, duration: synthetic }],
      lcpElement: 'main',
      lcpUrl: null,
    };
  },
});

const browser = {
  newContext: async () => ({
    newPage: async () => createPage(),
    close: async () => undefined,
  }),
  close: async () => undefined,
};

export const chromium = {
  launch: async () => browser,
};
`, 'utf8');
};

const createFixture = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'cwv-lab-test-'));
  const jsonPath = path.join(root, 'cwv-lab-audit.json');
  const markdownPath = path.join(root, 'cwv-lab-audit.md');
  const mockPlaywrightPath = path.join(root, 'mock-playwright.mjs');

  mkdirSync(root, { recursive: true });
  writeMockPlaywrightModule(mockPlaywrightPath);

  return {
    root,
    jsonPath,
    markdownPath,
    mockPlaywrightPath,
  };
};

const runLabAudit = (fixture, env = {}, extraArgs = [], routeArg = '/') => {
  const commandArgs = [
    labScriptPath,
  ];

  if (routeArg !== null) {
    commandArgs.push('--routes', routeArg);
  }

  commandArgs.push(
    '--iterations',
    '1',
    '--settle-ms',
    '1',
    '--json',
    fixture.jsonPath,
    '--markdown',
    fixture.markdownPath,
    ...extraArgs,
  );

  return spawnSync(process.execPath, commandArgs, {
  cwd: frontendRoot,
  env: {
    ...process.env,
    PLAYWRIGHT_MODULE_URL: pathToFileURL(fixture.mockPlaywrightPath).href,
    ...env,
  },
  encoding: 'utf8',
  });
};

test('cwv lab default route set covers core public journeys', () => {
  const fixture = createFixture();
  const result = runLabAudit(fixture, {}, [], null);

  assert.equal(result.status, 0, result.stderr || result.stdout);

  const report = JSON.parse(readFileSync(fixture.jsonPath, 'utf8'));
  const markdown = readFileSync(fixture.markdownPath, 'utf8');

  assert.deepEqual(report.routes, ['/', '/home', '/prediction', '/cheer', '/mate']);
  assert.match(markdown, /- Routes: \/, \/home, \/prediction, \/cheer, \/mate/);
});

test('cwv lab gate passes when strict lab SLOs and synthetic interaction pass', () => {
  const fixture = createFixture();
  const result = runLabAudit(fixture, {}, ['--fail-on-review']);

  assert.equal(result.status, 0, result.stderr || result.stdout);

  const report = JSON.parse(readFileSync(fixture.jsonPath, 'utf8'));
  const markdown = readFileSync(fixture.markdownPath, 'utf8');

  assert.equal(report.ok, true);
  assert.equal(report.failOnReview, true);
  assert.equal(report.summaries.every((summary) => summary.strictLabAssessment === 'pass'), true);
  assert.equal(report.summaries.every((summary) => summary.syntheticInteractionStrictPass === true), true);
  assert.match(markdown, /- Mode: gate \(review fails\)/);
});

test('cwv lab gate fails when synthetic interaction misses internal SLO', () => {
  const fixture = createFixture();
  const result = runLabAudit(fixture, {
    CWV_LAB_MOCK_SYNTHETIC: '150',
  }, ['--fail-on-review']);

  assert.equal(result.status, 1);

  const report = JSON.parse(readFileSync(fixture.jsonPath, 'utf8'));

  assert.equal(report.ok, false);
  assert.equal(report.summaries.every((summary) => summary.officialLabAssessment === 'pass'), true);
  assert.equal(report.summaries.every((summary) => summary.strictLabAssessment === 'review'), true);
  assert.equal(report.summaries.every((summary) => summary.syntheticInteractionStrictPass === false), true);
  assert.match(result.stderr, /gate failed/);
});

test('cwv lab gate failure names each route, metric, value and limit on stderr', () => {
  const cases = [
    [{ CWV_LAB_MOCK_LCP: '1800.4' }, 'LCP p75=1800.4ms limit=1800ms samples=[1800.4ms]'],
    [{ CWV_LAB_MOCK_CLS: '0.0512' }, 'CLS p75=0.0512 limit=0.05 samples=[0.0512]'],
    [{ CWV_LAB_MOCK_SYNTHETIC: '150' }, 'synthetic interaction p75=150ms limit=100ms samples=[150ms]'],
  ];

  for (const [env, expected] of cases) {
    const result = runLabAudit(createFixture(), env, ['--fail-on-review'], '/home');

    assert.equal(result.status, 1);
    // Only the metric that crossed its limit is listed, once per viewport.
    assert.deepEqual(result.stderr.trim().split('\n'), [
      '[cwv:lab] gate failed: report requires review',
      `[cwv:lab]   /home | Desktop 1440 | ${expected}`,
      `[cwv:lab]   /home | Mobile 390 | ${expected}`,
    ]);
  }
});

test('cwv lab gate failure reports load errors and unmeasured metrics on stderr', () => {
  const result = runLabAudit(createFixture(), {
    CWV_LAB_MOCK_GOTO_ERROR: 'page.goto: Timeout 30000ms exceeded.\nCall log: noise',
  }, ['--fail-on-review'], '/home');

  assert.equal(result.status, 1);
  assert.match(result.stderr, /\/home \| Mobile 390 \| LCP p75=not measured limit=1800ms/);
  assert.match(result.stderr, /\/home \| Mobile 390 \| error: page\.goto: Timeout 30000ms exceeded\.\n/);
  assert.doesNotMatch(result.stderr, /Call log/);
});

test('cwv lab leaves only the first page load of the run out of the gate', () => {
  const coldStart = createFixture();
  const coldResult = runLabAudit(coldStart, { CWV_LAB_MOCK_SLOW_LOAD: '1' }, ['--fail-on-review']);

  assert.equal(coldResult.status, 0, coldResult.stderr || coldResult.stdout);
  const report = JSON.parse(readFileSync(coldStart.jsonPath, 'utf8'));
  assert.equal(report.warmupSample.syntheticInteractionMax, 504);
  assert.equal(report.samples.length, 2);
  assert.match(readFileSync(coldStart.markdownPath, 'utf8'), /- Warm-up \(not scored\): .*synthetic=504ms/);

  // The same slowness on the first scored load still fails.
  const scoredResult = runLabAudit(createFixture(), { CWV_LAB_MOCK_SLOW_LOAD: '2' }, ['--fail-on-review']);
  assert.equal(scoredResult.status, 1);
  assert.match(scoredResult.stderr, /Desktop 1440 \| synthetic interaction p75=504ms limit=100ms/);
});

test('cwv lab audit-only mode records review without failing the process', () => {
  const fixture = createFixture();
  const result = runLabAudit(fixture, {
    CWV_LAB_MOCK_LCP: '2200',
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);

  const report = JSON.parse(readFileSync(fixture.jsonPath, 'utf8'));
  const markdown = readFileSync(fixture.markdownPath, 'utf8');

  assert.equal(report.ok, false);
  assert.equal(report.failOnReview, false);
  assert.equal(report.summaries.every((summary) => summary.officialLabAssessment === 'pass'), true);
  assert.equal(report.summaries.every((summary) => summary.strictLabAssessment === 'review'), true);
  assert.match(markdown, /- Mode: audit-only/);
});

const replayStatuses = (env = {}, extraArgs = []) => {
  const fixture = createFixture();
  const logPath = path.join(fixture.root, 'requests.json');
  const result = runLabAudit(fixture, {
    CWV_LAB_MOCK_ALL_API: '',
    ...env,
    CWV_LAB_MOCK_REQUEST_LOG: logPath,
  }, extraArgs);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  return {
    statuses: JSON.parse(readFileSync(logPath, 'utf8')).map((entry) => entry.status),
    report: JSON.parse(readFileSync(fixture.jsonPath, 'utf8')),
  };
};

test('cwv lab mocks every /api/* request when CWV_LAB_MOCK_ALL_API is set', () => {
  const { statuses, report } = replayStatuses({ CWV_LAB_MOCK_ALL_API: 'true' });

  // catch-all GET, preflight, specific mock still wins, asset path untouched
  assert.deepEqual(statuses, [200, 204, 401, null]);
  assert.equal(report.mockAllApi, true);
});

test('cwv lab leaves unmocked /api/* requests live by default', () => {
  const { statuses, report } = replayStatuses();

  assert.deepEqual(statuses, [null, null, 401, null]);
  assert.equal(report.mockAllApi, false);
});

test('cwv lab --live-api overrides CWV_LAB_MOCK_ALL_API', () => {
  const { statuses, report } = replayStatuses({ CWV_LAB_MOCK_ALL_API: 'true' }, ['--live-api']);

  assert.deepEqual(statuses, [null, null, 401, null]);
  assert.equal(report.mockAllApi, false);
});
