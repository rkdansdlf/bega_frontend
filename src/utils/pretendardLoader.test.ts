import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { type TestContext } from 'node:test';
import vm from 'node:vm';

const loaderSource = readFileSync(new URL('../../public/pretendard-loader.js', import.meta.url), 'utf8');

const bootLoader = (t: TestContext) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const target = new EventTarget();
  const stylesheets: string[] = [];
  vm.runInNewContext(loaderSource, {
    window: target,
    document: {
      createElement: () => ({}),
      head: { appendChild: (link: { href: string }) => stylesheets.push(link.href) },
    },
    setTimeout,
    clearTimeout,
  });
  return {
    fire: (...names: string[]) => names.forEach((name) => target.dispatchEvent(new Event(name))),
    settle: () => t.mock.timers.tick(1000),
    stylesheets,
  };
};

test('Pretendard는 상호작용 전에는 불러오지 않는다', (t) => {
  const { settle, stylesheets } = bootLoader(t);
  settle();
  assert.equal(stylesheets.length, 0);
});

for (const name of ['scroll', 'keydown']) {
  test(`Pretendard는 첫 ${name}에서 한 번만 불러온다`, (t) => {
    const { fire, settle, stylesheets } = bootLoader(t);
    fire(name);
    assert.equal(stylesheets.length, 1);
    fire('scroll', 'keydown', 'pointerdown', 'pointerup');
    settle();
    assert.equal(stylesheets.length, 1);
  });
}

test('누르는 도중에는 폰트를 바꾸지 않고 클릭이 전달된 뒤에 불러온다', (t) => {
  const { fire, settle, stylesheets } = bootLoader(t);
  fire('pointerdown', 'scroll');
  settle();
  assert.equal(stylesheets.length, 0, '누르고 있는 동안');
  fire('pointerup', 'click');
  assert.equal(stylesheets.length, 0, '클릭 처리 중');
  settle();
  assert.equal(stylesheets.length, 1, '클릭 이후');
});

test('손을 뗀 직후 다시 누르면 두 번째 누름이 끝날 때까지 기다린다', (t) => {
  const { fire, settle, stylesheets } = bootLoader(t);
  fire('pointerdown', 'pointerup', 'pointerdown');
  settle();
  assert.equal(stylesheets.length, 0);
  fire('pointercancel');
  settle();
  assert.equal(stylesheets.length, 1);
});
