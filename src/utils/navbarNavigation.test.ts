import assert from 'node:assert/strict';
import test from 'node:test';

import { buildNavbarNavPath } from './navbarNavigation';

const withTimezone = <T>(timezone: string, run: () => T): T => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = timezone;
  try {
    return run();
  } finally {
    if (previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTimezone;
    }
  }
};

test('buildNavbarNavPath는 전력분석실을 오늘 날짜 prediction 목록 경로로 만든다', () => {
  assert.equal(
    buildNavbarNavPath('prediction', new Date(2026, 5, 25)),
    '/prediction?date=2026-06-25',
  );
});

test('buildNavbarNavPath는 KST 연초에도 예측 날짜를 Seoul 기준으로 전달한다', () => {
  withTimezone('America/Los_Angeles', () => {
    assert.equal(
      buildNavbarNavPath('prediction', new Date('2027-01-01T00:00:00.000Z')),
      '/prediction?date=2027-01-01',
    );
  });
});

test('buildNavbarNavPath는 일반 nav item을 기존 루트 경로로 유지한다', () => {
  assert.equal(buildNavbarNavPath('cheer'), '/cheer');
  assert.equal(buildNavbarNavPath('stadium'), '/stadium');
  assert.equal(buildNavbarNavPath('mate'), '/mate');
});

test('isNavbarNavItemActive는 prediction 목록과 상세를 전력분석실 활성 경로로 취급한다', async () => {
  const { isNavbarNavItemActive } = await import('./navbarNavigation');

  assert.equal(isNavbarNavItemActive('prediction', '/prediction'), true);
  assert.equal(isNavbarNavItemActive('prediction', '/prediction/matches/20260625TEST0'), true);
  assert.equal(isNavbarNavItemActive('prediction', '/schedule'), false);
  assert.equal(isNavbarNavItemActive('prediction', '/cheer'), false);
});
