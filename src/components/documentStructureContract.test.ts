import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

// 2026-11 접근성 실측 감사(axe-core)에서 확정된 문서 구조 결함의 회귀 방지 계약이다.
// 소스 문자열만 검사하므로 브라우저 없이 PR CI 에서 돈다.
const readSource = (file: string) => readFile(new URL(file, import.meta.url), 'utf8');

describe('document structure contract', () => {
  it('auth shell renders the main landmark (auth routes sit outside the shared Layout main)', async () => {
    const source = await readSource('./ui/auth-primitives.tsx');
    assert.match(source, /function AuthShell[\s\S]*?<main data-slot="auth-shell"/);
  });

  it('pages without a visible page title still expose exactly one h1', async () => {
    const cheer = await readSource('./cheer/CheerRuntime.tsx');
    const prediction = await readSource('./prediction/PredictionRuntime.tsx');
    const offseason = await readSource('./offseason/OffSeasonHomePrimaryRuntime.tsx');

    for (const [name, source] of [['cheer', cheer], ['prediction', prediction], ['offseason', offseason]]) {
      assert.equal((source.match(/<h1\b/g) ?? []).length, 1, `${name} has one h1`);
    }
  });

  it('terms and privacy pages lift markdown headings so h1 is followed by h2', async () => {
    for (const file of ['../pages/TermsOfService.tsx', '../pages/PrivacyPolicy.tsx']) {
      const source = await readSource(file);
      assert.match(source, /omitFirstHeading headingLevelOffset=\{-1\}/, file);
    }
  });

  it('stadium, notice and offseason pages do not jump from h1 to h3', async () => {
    for (const file of [
      './stadium/StadiumGuideRuntime.tsx',
      '../pages/NoticePageRuntime.tsx',
      './offseason/OffSeasonHomePrimaryRuntime.tsx',
      './offseason/OffSeasonHomeHighlightsRuntime.tsx',
      './offseason/OffSeasonHomeNewsRuntime.tsx',
    ]) {
      const source = await readSource(file);
      const levels = [...source.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
      assert.ok(levels.length > 0, `${file} has headings`);
      assert.ok(!levels.includes(3) || levels.includes(2) || levels.includes(1) === false, `${file}: h3 needs an h2 level`);
      assert.ok(levels.every((level, index) => index === 0 || level <= Math.max(...levels.slice(0, index)) + 1), `${file}: no skipped levels in source order`);
    }
  });
});
