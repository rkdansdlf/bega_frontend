#!/usr/bin/env node
/**
 * scripts/check-docs-drift.mjs
 *
 * 문서 내 로컬 절대 경로, 플레이스홀더 저장소 URL, Google 리다이렉트 래퍼 URL,
 * 깨진 상대 마크다운 링크를 검출해 PR/CI에서 문서 드리프트를 차단합니다.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT_DIR = path.resolve(SCRIPT_DIR, '..');
export const DEFAULT_FILES = ['README.md'];

export const FORBIDDEN_PATTERNS = [
  { pattern: /\/Users\/[^\s)`'"]+/g, reason: '로컬 macOS 절대 경로 포함' },
  { pattern: /[A-Za-z]:\\[^\s)`'"]+/g, reason: '로컬 Windows 절대 경로 포함' },
  { pattern: /your-username\/bega-frontend/g, reason: '플레이스홀더 저장소 URL 포함' },
  { pattern: /https?:\/\/www\.google\.com\/search\?q=/g, reason: 'Google 리다이렉트 래퍼 URL 포함' },
];

const stripFencedCodeBlocks = (content) => content.replace(/```[\s\S]*?```/g, '');

const normalizeRelativeLinkTarget = (rawLink) => {
  let cleaned = rawLink.trim();
  if (cleaned.startsWith('<') && cleaned.endsWith('>')) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const hashIndex = cleaned.indexOf('#');
  if (hashIndex !== -1) {
    cleaned = cleaned.slice(0, hashIndex);
  }
  const queryIndex = cleaned.indexOf('?');
  if (queryIndex !== -1) {
    cleaned = cleaned.slice(0, queryIndex);
  }
  return cleaned.trim();
};

export function checkDocsDrift({ rootDir = DEFAULT_ROOT_DIR, files = DEFAULT_FILES } = {}) {
  const errors = [];

  for (const file of files) {
    const fullPath = path.resolve(rootDir, file);
    if (!fs.existsSync(fullPath)) {
      errors.push(`[MISSING-FILE] ${file}: 파일이 존재하지 않습니다.`);
      continue;
    }

    const content = fs.readFileSync(fullPath, 'utf8');
    for (const { pattern, reason } of FORBIDDEN_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      const matches = content.match(regex);
      if (matches) {
        errors.push(`[DOCS-DRIFT] ${file}: ${reason} -> ${matches.slice(0, 3).join(', ')}`);
      }
    }

    const contentWithoutCodeBlocks = stripFencedCodeBlocks(content);
    const linkRegex = /\[[^\]]*\]\((?!https?:\/\/|#|mailto:)([^)]+)\)/g;
    for (const [, rawLink] of contentWithoutCodeBlocks.matchAll(linkRegex)) {
      const clean = normalizeRelativeLinkTarget(rawLink);
      if (!clean) {
        continue;
      }
      const targetPath = path.resolve(path.dirname(fullPath), clean);
      if (!fs.existsSync(targetPath)) {
        errors.push(`[BROKEN-LINK] ${file}: 존재하지 않는 경로 -> ${rawLink}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

function run() {
  const result = checkDocsDrift();
  if (!result.ok) {
    for (const error of result.errors) {
      console.error(error);
    }
    process.exit(1);
  }
  console.log('Docs drift check passed.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  run();
}
