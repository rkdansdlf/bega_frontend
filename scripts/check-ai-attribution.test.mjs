import assert from 'node:assert/strict';
import test from 'node:test';

import {
  checkCommits,
  checkPullRequestMetadata,
  findForbiddenIdentity,
  findForbiddenMessageLines,
} from './check-ai-attribution.mjs';

test('findForbiddenMessageLines flags Claude trailers and ignores prose or comments', () => {
  const hits = findForbiddenMessageLines([
    'docs: update CLAUDE.md routing table',
    'The Claude agent opened this draft; operator reviewed it.',
    '# Co-Authored-By: Claude <noreply@anthropic.com>',
    'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>',
    '  co-authored-by: assistant <noreply@anthropic.com>',
    'Claude-Session: https://claude.ai/code/session_01abc',
    '🤖 Generated with [Claude Code](https://claude.com/claude-code)',
  ].join('\n'));

  assert.equal(hits.length, 4);
  assert.match(hits[0], /Co-Authored-By: Claude/);
  assert.match(hits[1], /anthropic\.com/);
  assert.match(hits[2], /Claude-Session:/);
  assert.match(hits[3], /Generated with/);
});

test('findForbiddenIdentity flags Claude and Anthropic identities only', () => {
  assert.equal(findForbiddenIdentity('author', 'Claude', 'operator@example.com').length, 1);
  assert.equal(findForbiddenIdentity('committer', 'Operator', 'noreply@anthropic.com').length, 1);
  assert.equal(findForbiddenIdentity('author', '강문일', 'ansdlf000616e@gmail.com').length, 0);
  assert.equal(findForbiddenIdentity('committer', 'GitHub', 'noreply@github.com').length, 0);
});

test('checkPullRequestMetadata reports offending title and body lines', () => {
  const clean = checkPullRequestMetadata({
    title: 'fix(ui): improve contrast',
    body: '## Changes\n- Updated button tokens\n\n## Verification\n- npm test',
  });
  assert.deepEqual(clean, []);

  const dirty = checkPullRequestMetadata({
    title: 'feat: x',
    body: 'Summary\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\nClaude-Session: https://claude.ai/code/session_01x',
  });
  assert.equal(dirty.length, 2);
});

test('checkCommits flags author, committer, and message violations', () => {
  const clean = checkCommits([{
    sha: '123456789abcdef',
    authorName: '강문일',
    authorEmail: 'ansdlf000616e@gmail.com',
    committerName: 'GitHub',
    committerEmail: 'noreply@github.com',
    message: 'fix: clean commit\n\nCo-authored-by: Kim Minsu <minsu@example.com>\n',
  }]);
  assert.deepEqual(clean, []);

  const dirty = checkCommits([{
    sha: 'abcdef123456789',
    authorName: 'Claude',
    authorEmail: 'noreply@anthropic.com',
    committerName: 'Claude',
    committerEmail: 'noreply@anthropic.com',
    message: 'fix: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n',
  }]);
  assert.equal(dirty.length, 3);
  assert.match(dirty[0], /abcdef123 author:/);
  assert.match(dirty[1], /abcdef123 committer:/);
  assert.match(dirty[2], /abcdef123 message:/);
});
