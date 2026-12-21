import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { checkDocsDrift } from './check-docs-drift.mjs';

const createTempDocsProject = (files) => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-drift-check-'));
  for (const [relativePath, content] of Object.entries(files)) {
    const fullPath = path.join(rootDir, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
  return rootDir;
};

test('checkDocsDrift passes for valid relative links, anchors, external URLs, and code blocks', () => {
  const rootDir = createTempDocsProject({
    'README.md': [
      '# Example',
      '[React](https://react.dev/)',
      '[Section](#example)',
      '[Mail](mailto:test@example.com)',
      '[Guide](docs/guide.md#intro)',
      '```md',
      '[Ignored](does-not-exist.md)',
      '```',
    ].join('\n'),
    'docs/guide.md': '# Intro\n',
  });

  try {
    const result = checkDocsDrift({ rootDir });
    assert.equal(result.ok, true);
    assert.deepEqual(result.errors, []);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('checkDocsDrift detects macOS path, Windows path, placeholder URL, Google redirect, and broken link', () => {
  const cases = [
    {
      name: 'macOS absolute path',
      readme: 'See [file](/Users/mac/Project/KBO_platform/README.md)\n',
      expected: /로컬 macOS 절대 경로 포함/,
    },
    {
      name: 'Windows absolute path',
      readme: 'See C:\\Users\\dev\\bega_frontend\\README.md\n',
      expected: /로컬 Windows 절대 경로 포함/,
    },
    {
      name: 'placeholder repository URL',
      readme: 'git clone https://github.com/your-username/bega-frontend.git\n',
      expected: /플레이스홀더 저장소 URL 포함/,
    },
    {
      name: 'Google search redirect URL',
      readme: '[React](https://www.google.com/search?q=https%3A%2F%2Freact.dev%2F)\n',
      expected: /Google 리다이렉트 래퍼 URL 포함/,
    },
    {
      name: 'broken relative link',
      readme: '[Missing](docs/missing.md#top)\n',
      expected: /\[BROKEN-LINK\] README\.md: 존재하지 않는 경로 -> docs\/missing\.md#top/,
    },
  ];

  for (const tc of cases) {
    const rootDir = createTempDocsProject({ 'README.md': tc.readme });
    try {
      const result = checkDocsDrift({ rootDir });
      assert.equal(result.ok, false, `expected failure for ${tc.name}`);
      assert.ok(
        result.errors.some((error) => tc.expected.test(error)),
        `expected ${tc.expected} in ${JSON.stringify(result.errors)}`,
      );
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true });
    }
  }
});
