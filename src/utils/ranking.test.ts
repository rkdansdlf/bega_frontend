import assert from 'node:assert/strict';
import test from 'node:test';

import { extractTeamIds, initializeKakaoSDK, restoreTeamsFromIds } from './ranking';
import type { Team } from '../types/ranking';

const allTeams: Team[] = [
  { id: 'samsung', name: '삼성 라이온즈', shortName: '삼성', color: '#074CA1' },
  { id: 'lg', name: 'LG 트윈스', shortName: 'LG', color: '#C30452' },
  { id: 'doosan', name: '두산 베어스', shortName: '두산', color: '#131230' },
  { id: 'kia', name: '기아 타이거즈', shortName: '기아', color: '#EA0029' },
];

test('extractTeamIds는 ranking payload를 canonical team code로 변환한다', () => {
  const result = extractTeamIds([
    allTeams[0],
    allTeams[1],
    allTeams[2],
    allTeams[3],
  ]);

  assert.deepEqual(result, ['SS', 'LG', 'DB', 'KIA']);
});

test('restoreTeamsFromIds는 canonical team code도 기존 팀 객체로 복원한다', () => {
  const restored = restoreTeamsFromIds(['SS', 'KIA', 'LG'], allTeams);

  assert.equal(restored[0]?.id, 'samsung');
  assert.equal(restored[1]?.id, 'kia');
  assert.equal(restored[2]?.id, 'lg');
});

test('initializeKakaoSDK는 SDK를 받지 못하면 false를 돌려주고 다음 시도에서 다시 받는다', async (t) => {
  type FakeScript = { dataset: Record<string, string>; onload?: () => void; onerror?: () => void; remove: () => void };
  const attached: FakeScript[] = [];
  let requests = 0;
  let online = false;
  let initialized = false;
  const fakeWindow: Record<string, unknown> = {};
  const fakeDocument = {
    querySelector: () => {
      const script = attached[0];
      return script ? { addEventListener: () => undefined } : null;
    },
    createElement: () => {
      const script: FakeScript = {
        dataset: {},
        remove: () => { attached.splice(attached.indexOf(script), 1); },
      };
      return script;
    },
    head: {
      appendChild: (script: FakeScript) => {
        attached.push(script);
        requests += 1;
        queueMicrotask(() => {
          if (!online) {
            script.onerror?.();
            return;
          }
          fakeWindow.Kakao = { isInitialized: () => initialized, init: () => { initialized = true; } };
          script.onload?.();
        });
      },
    },
  };
  const original = {
    window: Object.getOwnPropertyDescriptor(globalThis, 'window'),
    document: Object.getOwnPropertyDescriptor(globalThis, 'document'),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: fakeWindow });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: fakeDocument });
  t.after(() => {
    for (const key of ['window', 'document'] as const) {
      const descriptor = original[key];
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });

  assert.equal(await initializeKakaoSDK('test-key'), false);
  assert.equal(attached.length, 0);

  online = true;
  const second = await Promise.race([
    initializeKakaoSDK('test-key'),
    new Promise<string>((resolve) => { setTimeout(() => resolve('timeout'), 500); }),
  ]);
  assert.equal(second, true);
  assert.equal(requests, 2);
});
