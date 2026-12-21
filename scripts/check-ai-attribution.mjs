#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const IDENTITY_PATTERN = /(?:^|[^a-z0-9])claude(?:[^a-z0-9]|$)|anthropic/i;
const TRAILER_PATTERN = /^\s*(?:co-authored-by:.*(?:claude|anthropic)|claude-session:|(?:\u{1f916}\s*)?generated\s+(?:with|by)[^a-z0-9]*(?:\[)?claude)/iu;

export const findForbiddenMessageLines = (text) => {
  if (!text) return [];
  return String(text)
    .split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line) && TRAILER_PATTERN.test(line));
};

export const findForbiddenIdentity = (label, name, email) => {
  const combined = `${name ?? ''} ${email ?? ''}`.trim();
  if (!combined) return [];
  return IDENTITY_PATTERN.test(combined) ? [`${label}: ${name ?? ''} <${email ?? ''}>`] : [];
};

export const checkPullRequestMetadata = ({ title = '', body = '' } = {}) => {
  const findings = [];
  for (const line of findForbiddenMessageLines(title)) {
    findings.push(`pr title: ${line}`);
  }
  for (const line of findForbiddenMessageLines(body)) {
    findings.push(`pr body: ${line}`);
  }
  return findings;
};

export const checkCommits = (commits = []) => {
  const findings = [];
  for (const commit of commits) {
    const shortSha = (commit.sha ?? 'unknown').slice(0, 9);
    for (const hit of findForbiddenIdentity('author', commit.authorName, commit.authorEmail)) {
      findings.push(`${shortSha} ${hit}`);
    }
    for (const hit of findForbiddenIdentity('committer', commit.committerName, commit.committerEmail)) {
      findings.push(`${shortSha} ${hit}`);
    }
    for (const line of findForbiddenMessageLines(commit.message)) {
      findings.push(`${shortSha} message: ${line}`);
    }
  }
  return findings;
};

export const readCommitsFromGit = (baseSha, headSha, cwd = process.cwd()) => {
  const raw = execFileSync(
    'git',
    ['log', '--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x1e', `${baseSha}..${headSha}`],
    { cwd, encoding: 'utf8' },
  );
  return raw
    .split('\x1e')
    .map((entry) => entry.replace(/^\r?\n/, ''))
    .filter((entry) => entry.trim().length > 0)
    .map((entry) => {
      const [sha, authorName, authorEmail, committerName, committerEmail, message = ''] = entry.split('\x00');
      return { sha, authorName, authorEmail, committerName, committerEmail, message };
    });
};

const parseArgs = (argv) => {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--base' || token === '--head') {
      const value = argv[index + 1];
      if (!value) throw new Error(`Missing value for ${token}`);
      options[token.slice(2)] = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return options;
};

const main = () => {
  const args = parseArgs(process.argv.slice(2));
  const findings = [];
  let baseSha = args.base;
  let headSha = args.head;

  if (!baseSha && !headSha && process.env.GITHUB_EVENT_PATH) {
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
    if (event.pull_request) {
      findings.push(...checkPullRequestMetadata({
        title: event.pull_request.title ?? '',
        body: event.pull_request.body ?? '',
      }));
      baseSha = event.pull_request.base?.sha;
      headSha = event.pull_request.head?.sha;
    }
  }

  if (baseSha && headSha) {
    findings.push(...checkCommits(readCommitsFromGit(baseSha, headSha)));
  }

  if (findings.length > 0) {
    console.error('[ai-attribution-policy] Forbidden AI attribution or identity found:');
    for (const finding of findings) {
      console.error(`  - ${finding}`);
    }
    console.error('Remove AI attribution lines and use operator commit identity. See CLAUDE.md.');
    process.exitCode = 1;
    return;
  }

  console.log('[ai-attribution-policy] OK');
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
