import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

// 2026-11 접근성 실측 감사(axe-core)에서 확정된 이름·역할 결함의 회귀 방지 계약이다.
// 소스 문자열만 검사하므로 브라우저 없이 PR CI 에서 돈다.
const readSource = (file: string) => readFile(new URL(file, import.meta.url), 'utf8');

describe('accessible name and role contract', () => {
  it('home link name contains every visible logo text (WCAG 2.5.3 label in name)', async () => {
    for (const file of ['./layout/Navbar.tsx', './layout/PublicNavbar.tsx']) {
      const source = await readSource(file);
      const label = source.match(/<Link\s+to="\/home"\s+aria-label="([^"]+)"/)?.[1];
      assert.ok(label, `${file} home link has aria-label`);
      assert.ok(label.includes('BEGA'), `${file} label includes BEGA`);
      assert.ok(label.includes('BASEBALL GUIDE'), `${file} label includes BASEBALL GUIDE`);
    }
  });

  it('stadium place sort select has an accessible name', async () => {
    const source = await readSource('./stadium/StadiumGuidePlacesRuntime.tsx');
    assert.match(source, /<select\s+aria-label="장소 정렬"/);
  });

  it('landing vignette divs with aria-label declare a role (aria-label is ignored on role-less div)', async () => {
    for (const file of [
      './landing/vignettes/LandingGameDataVignette.tsx',
      './landing/vignettes/LandingPredictionVignette.tsx',
    ]) {
      const source = await readSource(file);
      const divs = source.match(/<div\b[^>]*aria-label=[\s\S]*?>/g) ?? [];
      assert.ok(divs.length > 0, `${file} still has labelled divs to check`);
      for (const tag of divs) {
        assert.match(tag, /\brole="/, `${file}: labelled div needs role -> ${tag.slice(0, 60)}`);
      }
    }
  });
});
