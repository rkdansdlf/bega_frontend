import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  classifyFile,
  scanComponentsRoot,
  renderMarkdown,
  updateFlatComponentsBaseline,
  checkFlatComponents,
} from './audit-flat-components.mjs';

const createTempProject = (files = [], dirs = []) => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flat-components-audit-'));
  const componentsDir = path.join(rootDir, 'src', 'components');
  fs.mkdirSync(componentsDir, { recursive: true });
  for (const dir of dirs) {
    fs.mkdirSync(path.join(componentsDir, dir), { recursive: true });
  }
  for (const file of files) {
    fs.writeFileSync(path.join(componentsDir, file), '', 'utf8');
  }
  return rootDir;
};

test('classifyFile routes pages, domain prefixes, common suffixes, and unclassified files', () => {
  assert.equal(classifyFile('MatePage.tsx'), 'src/pages');
  assert.equal(classifyFile('AppRoutes.tsx'), 'src/pages');
  assert.equal(classifyFile('Login.tsx'), 'src/components/auth');
  assert.equal(classifyFile('MatePartyCard.tsx'), 'src/components/mate');
  assert.equal(classifyFile('CheerDetail.tsx'), 'src/components/cheer');
  assert.equal(classifyFile('PredictionRuntime.tsx'), 'src/components/prediction');
  assert.equal(classifyFile('DiaryForm.tsx'), 'src/components/diary');
  assert.equal(classifyFile('StadiumGuide.tsx'), 'src/components/stadium');
  assert.equal(classifyFile('ChatBotRuntime.tsx'), 'src/components/chatbot');
  assert.equal(classifyFile('DirectMessagePanel.tsx'), 'src/components/dm');
  assert.equal(classifyFile('NotificationPanel.tsx'), 'src/components/mypage');
  assert.equal(classifyFile('OffSeasonList.tsx'), 'src/components/offseason');
  assert.equal(classifyFile('HomeRuntime.tsx'), 'src/components/home');
  assert.equal(classifyFile('AdminShell.tsx'), 'src/components/admin');
  assert.equal(classifyFile('Navbar.tsx'), 'src/components/layout');
  assert.equal(classifyFile('ConfirmDialog.tsx'), 'src/components/common');
  assert.equal(classifyFile('SomethingRandom.tsx'), 'unclassified');
});

test('scanComponentsRoot separates non-test files, test files, and stadium directories', () => {
  const rootDir = createTempProject(
    [
      'MatePartyCard.tsx',
      'MatePartyCard.test.tsx',
      'CheerDetail.tsx',
      'CheerDetail.spec.ts',
      'README.md',
    ],
    ['jamsil', 'sajik', 'common'],
  );

  try {
    const result = scanComponentsRoot(rootDir);
    assert.deepEqual(result.flatFiles, ['CheerDetail.tsx', 'MatePartyCard.tsx']);
    assert.deepEqual(result.flatTests, ['CheerDetail.spec.ts', 'MatePartyCard.test.tsx']);
    assert.deepEqual(result.stadiumDirsFound, ['jamsil', 'sajik']);
    assert.deepEqual(result.groups.get('src/components/mate'), ['MatePartyCard.tsx']);
    assert.deepEqual(result.groups.get('src/components/cheer'), ['CheerDetail.tsx']);

    const markdown = renderMarkdown(result);
    assert.match(markdown, /npm run test:unit/);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('updateFlatComponentsBaseline and checkFlatComponents handle missing, ok, removed, and violations', () => {
  const rootDir = createTempProject(['Alpha.tsx', 'Beta.tsx']);

  try {
    const missing = checkFlatComponents(rootDir);
    assert.equal(missing.ok, false);
    assert.equal(missing.reason, 'missing-baseline');

    const saved = updateFlatComponentsBaseline(rootDir);
    assert.equal(saved.count, 2);

    const unchanged = checkFlatComponents(rootDir);
    assert.equal(unchanged.ok, true);
    assert.equal(unchanged.reason, 'ok');
    assert.deepEqual(unchanged.violations, []);
    assert.deepEqual(unchanged.removed, []);

    fs.unlinkSync(path.join(rootDir, 'src', 'components', 'Beta.tsx'));
    const removed = checkFlatComponents(rootDir);
    assert.equal(removed.ok, true);
    assert.deepEqual(removed.removed, ['Beta.tsx']);
    assert.equal(removed.currentCount, 1);
    assert.equal(removed.baselineCount, 2);

    fs.writeFileSync(path.join(rootDir, 'src', 'components', 'NewMateWidget.tsx'), '', 'utf8');
    const violated = checkFlatComponents(rootDir);
    assert.equal(violated.ok, false);
    assert.equal(violated.reason, 'violations');
    assert.deepEqual(violated.violations, ['NewMateWidget.tsx']);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});
