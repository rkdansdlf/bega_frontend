import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { LABEL, TITLE, reportDeployFailure, resolveDeployAlert } = require('./ci-deploy-alert.cjs');

const NOW = new Date('2026-11-30T03:00:00.000Z');

const makeContext = (overrides = {}) => ({
  repo: { owner: 'acme', repo: 'web' },
  serverUrl: 'https://github.com',
  runId: 4242,
  sha: '0123456789abcdef0123456789abcdef01234567',
  eventName: 'push',
  payload: {},
  ...overrides,
});

const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { status });

/** 호출 기록을 남기는 가짜 GitHub 클라이언트. 각 동작은 overrides 로 바꿀 수 있다. */
const makeGithub = (overrides = {}) => {
  const calls = [];
  const record = (name, impl) => async (args) => {
    calls.push({ name, args });
    return impl(args);
  };
  const issues = {
    getLabel: record('getLabel', async () => ({ data: {} })),
    createLabel: record('createLabel', async () => ({ data: {} })),
    listForRepo: record('listForRepo', async () => ({ data: [] })),
    create: record('create', async () => ({ data: { number: 7 } })),
    createComment: record('createComment', async () => ({ data: {} })),
    update: record('update', async () => ({ data: {} })),
    ...overrides.issues,
  };
  const actions = {
    listJobsForWorkflowRun: record('listJobsForWorkflowRun', async () => ({
      data: {
        jobs: [
          { name: 'Validate Cloudflare release', conclusion: 'failure', steps: [
            { name: 'Checkout', conclusion: 'success' },
            { name: 'Run strict SEO gate', conclusion: 'failure' },
          ] },
          { name: 'Deploy validated artifact to Cloudflare', conclusion: 'skipped', steps: [] },
        ],
      },
    })),
    ...overrides.actions,
  };
  return { github: { rest: { issues, actions } }, calls };
};

const names = (calls) => calls.map((call) => call.name);
const find = (calls, name) => calls.find((call) => call.name === name)?.args;

test('opens one labelled issue with the run link, short sha and the failed job and step names', async () => {
  const { github, calls } = makeGithub();

  const result = await reportDeployFailure({ github, context: makeContext(), now: NOW });

  assert.deepEqual(result, { action: 'created', number: 7 });
  const issue = find(calls, 'create');
  assert.equal(issue.title, TITLE);
  assert.deepEqual(issue.labels, [LABEL]);
  assert.match(issue.body, /https:\/\/github\.com\/acme\/web\/actions\/runs\/4242/);
  assert.match(issue.body, /`0123456`/);
  assert.match(issue.body, /Validate Cloudflare release → 단계: Run strict SEO gate/);
  assert.match(issue.body, /2026-11-30T03:00:00.000Z/);
  // 실패하지 않은 잡은 나열하지 않는다
  assert.doesNotMatch(issue.body, /Deploy validated artifact to Cloudflare/);
});

test('adds a comment instead of a second issue while an alert is already open', async () => {
  const { github, calls } = makeGithub({
    issues: { listForRepo: async () => ({ data: [{ number: 12, title: TITLE }] }) },
  });

  const result = await reportDeployFailure({ github, context: makeContext(), now: NOW });

  assert.deepEqual(result, { action: 'commented', number: 12 });
  assert.ok(!names(calls).includes('create'));
  assert.equal(find(calls, 'createComment').issue_number, 12);
  assert.match(find(calls, 'createComment').body, /다시 실패했습니다/);
});

test('ignores pull requests and issues with other titles that carry the same label', async () => {
  const { github, calls } = makeGithub({
    issues: {
      listForRepo: async () => ({ data: [
        { number: 3, title: TITLE, pull_request: {} },
        { number: 4, title: '다른 이슈' },
      ] }),
    },
  });

  const result = await reportDeployFailure({ github, context: makeContext(), now: NOW });

  assert.equal(result.action, 'created');
  assert.ok(names(calls).includes('create'));
});

test('creates the label only when it does not exist yet', async () => {
  const missing = makeGithub({ issues: { getLabel: async () => { throw httpError(404); } } });
  await reportDeployFailure({ github: missing.github, context: makeContext(), now: NOW });
  assert.ok(names(missing.calls).includes('createLabel'));

  const present = makeGithub();
  await reportDeployFailure({ github: present.github, context: makeContext(), now: NOW });
  assert.ok(!names(present.calls).includes('createLabel'));
});

test('still alerts when the jobs API cannot be read, and says so in the body', async () => {
  const { github, calls } = makeGithub({
    actions: { listJobsForWorkflowRun: async () => { throw httpError(403); } },
  });

  const result = await reportDeployFailure({ github, context: makeContext(), now: NOW });

  assert.equal(result.action, 'created');
  assert.match(find(calls, 'create').body, /목록을 읽지 못했습니다/);
});

test('never puts log text, commit messages or user input into the issue body', async () => {
  // 커밋 메시지와 입력은 신뢰할 수 없는 문자열일 수 있다. 본문은 링크와 잡·단계 이름만 쓴다.
  const hostile = '@everyone [click](http://evil.test) <img src=x onerror=alert(1)>';
  const { github, calls } = makeGithub();
  const context = makeContext({
    payload: { head_commit: { message: hostile }, inputs: { note: hostile } },
  });

  await reportDeployFailure({ github, context, now: NOW });

  const { body } = find(calls, 'create');
  assert.doesNotMatch(body, /@everyone|evil\.test|onerror/);
});

test('marks a drill run clearly so it is not mistaken for an outage', async () => {
  const { github, calls } = makeGithub();
  const context = makeContext({ eventName: 'workflow_dispatch', payload: { inputs: { alert_drill: 'true' } } });

  await reportDeployFailure({ github, context, now: NOW });

  assert.match(find(calls, 'create').body, /훈련 실행/);
  assert.match(find(calls, 'create').body, /배포는 수행되지 않았습니다/);
});

test('a real failure body does not claim to be a drill', async () => {
  const { github, calls } = makeGithub();

  await reportDeployFailure({ github, context: makeContext(), now: NOW });

  assert.doesNotMatch(find(calls, 'create').body, /훈련 실행/);
});

test('does not throw when issues are disabled or the token lacks permission', async () => {
  for (const status of [403, 404, 410]) {
    const warnings = [];
    const { github } = makeGithub({ issues: { create: async () => { throw httpError(status); } } });

    const result = await reportDeployFailure({
      github, context: makeContext(), core: { warning: (message) => warnings.push(message) }, now: NOW,
    });

    assert.deepEqual(result, { action: 'skipped', reason: `HTTP ${status}` });
    assert.equal(warnings.length, 1);
  }
});

test('rethrows unexpected errors so a broken alert is visible instead of silent', async () => {
  const { github } = makeGithub({ issues: { create: async () => { throw httpError(500); } } });

  await assert.rejects(reportDeployFailure({ github, context: makeContext(), now: NOW }), /HTTP 500/);
});

test('closes every open alert with a comment when a deploy succeeds', async () => {
  const { github, calls } = makeGithub({
    issues: { listForRepo: async () => ({ data: [{ number: 5, title: TITLE }, { number: 6, title: TITLE }] }) },
  });

  const result = await resolveDeployAlert({ github, context: makeContext() });

  assert.deepEqual(result, { closed: 2 });
  const updates = calls.filter((call) => call.name === 'update').map((call) => call.args);
  assert.deepEqual(updates.map((u) => u.issue_number), [5, 6]);
  assert.ok(updates.every((u) => u.state === 'closed' && u.state_reason === 'completed'));
  assert.equal(calls.filter((call) => call.name === 'createComment').length, 2);
});

test('does nothing on success when there is no open alert', async () => {
  const { github, calls } = makeGithub();

  const result = await resolveDeployAlert({ github, context: makeContext() });

  assert.deepEqual(result, { closed: 0 });
  assert.ok(!names(calls).includes('update'));
});

test('resolving never fails the workflow when issues are unavailable', async () => {
  const { github } = makeGithub({ issues: { listForRepo: async () => { throw httpError(410); } } });

  assert.deepEqual(
    await resolveDeployAlert({ github, context: makeContext(), core: { warning() {} } }),
    { closed: 0, skipped: true },
  );
});
