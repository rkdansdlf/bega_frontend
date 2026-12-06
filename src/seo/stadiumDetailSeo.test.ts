import assert from 'node:assert/strict';
import test from 'node:test';

import { buildStadiumDetailSeo } from './stadiumDetailSeo';
import { STADIUM_DISPLAY_CONFIGS } from '../utils/stadiumDisplay';

test('runtime stadium SEO uses the Korean stadium name', () => {
  const stadium = { stadiumId: 'JAMSIL', stadiumName: '잠실야구장' };
  const runtime = buildStadiumDetailSeo(stadium);
  assert.equal(runtime.title, '잠실야구장 구장 가이드 | BEGA');
  assert.equal(runtime.description, '잠실야구장의 좌석·주변 시설·방문 정보를 BEGA 구장 가이드에서 확인하세요.');
  assert.doesNotMatch(runtime.title, /JAMSIL/);
});

test('runtime stadium SEO falls back to the id when the name is missing', () => {
  assert.equal(buildStadiumDetailSeo({ stadiumId: 'X1', stadiumName: ' ' }).title, 'X1 구장 가이드 | BEGA');
});

test('/stadium listing copy comes from seo-routes.json headOnlyIndexableRoutes', async () => {
  const { STADIUM_INDEX_SEO } = await import('./stadiumDetailSeo');
  const { readFileSync } = await import('node:fs');
  const policy = JSON.parse(readFileSync(new URL('../../seo-routes.json', import.meta.url), 'utf-8'));
  const route = policy.headOnlyIndexableRoutes.find((entry: { path: string }) => entry.path === '/stadium');
  assert.equal(STADIUM_INDEX_SEO.title, route.title);
  assert.equal(STADIUM_INDEX_SEO.description, route.description);
  assert.equal(policy.indexableRoutes.some((entry: { path: string }) => entry.path === '/stadium'), false);
});

test('prerendered stadium detail routes come from the reviewed static stadium catalog', async () => {
  const { readFileSync } = await import('node:fs');
  const policy = JSON.parse(readFileSync(new URL('../../seo-routes.json', import.meta.url), 'utf-8'));
  const actual = policy.headOnlyIndexableRoutes
    .filter((entry: { path: string }) => entry.path.startsWith('/stadium/'))
    .map((entry: { path: string; title: string; description: string }) => ({
      path: entry.path,
      title: entry.title,
      description: entry.description,
    }))
    .sort((left: { path: string }, right: { path: string }) => left.path.localeCompare(right.path));
  const expected = Object.values(STADIUM_DISPLAY_CONFIGS)
    .map((stadium) => ({
      path: `/stadium/${stadium.stadiumId}`,
      title: `${stadium.shortName} 구장 가이드 | BEGA`,
      description: `${stadium.shortName}의 좌석·주변 시설·방문 정보를 BEGA 구장 가이드에서 확인하세요.`,
    }))
    .sort((left, right) => left.path.localeCompare(right.path));

  assert.deepEqual(actual, expected);
});

test('runtime stadium metadata matches the static route metadata for every configured stadium', async () => {
  const { readFileSync } = await import('node:fs');
  const policy = JSON.parse(readFileSync(new URL('../../seo-routes.json', import.meta.url), 'utf-8'));

  for (const stadium of Object.values(STADIUM_DISPLAY_CONFIGS)) {
    const route = policy.headOnlyIndexableRoutes.find(
      (entry: { path: string }) => entry.path === `/stadium/${stadium.stadiumId}`,
    );
    assert.ok(route, `${stadium.stadiumId} has a static detail route`);

    assert.deepEqual(
      buildStadiumDetailSeo({
        stadiumId: stadium.stadiumId,
        stadiumName: `${stadium.shortName} API 표기`,
        team: '내부 구단 데이터',
      }),
      { title: route.title, description: route.description },
      `${stadium.stadiumId} runtime head matches its static HTML head`,
    );
  }
});
