import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { applyRecommendedFavoriteTeam } from '../../api/teamRecommendation';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type ShareCardAuthFixture = {
  user: {
    id: number;
    email: string;
    name?: string;
    favoriteTeam?: string;
    favoriteTeamColor?: string;
    profileImageUrl?: string | null;
  } | null;
  setFavoriteTeam: (team: string, color: string) => void;
};

declare global {
  // eslint-disable-next-line no-var
  var __shareCardAuthState: ShareCardAuthFixture | undefined;
}

globalThis.__shareCardAuthState = {
  user: null,
  setFavoriteTeam: () => {},
};

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/test-team-logo.png";',
      };
    }
    if (url.endsWith('/src/store/authStore.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const useAuthStore = Object.assign(
            (selector) => selector(globalThis.__shareCardAuthState),
            {
              getState: () => globalThis.__shareCardAuthState,
              setState: (patch) => {
                globalThis.__shareCardAuthState = {
                  ...globalThis.__shareCardAuthState,
                  ...patch,
                };
              },
            },
          );
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const {
  default: TeamRecommendationShareCard,
  buildTeamRecommendationShareText,
  copyTeamRecommendationShareText,
  isSameFavoriteTeam,
  shareTeamRecommendationText,
} = await import('./TeamRecommendationShareCard');

const setAuthUser = (user: ShareCardAuthFixture['user']) => {
  globalThis.__shareCardAuthState = {
    user,
    setFavoriteTeam: () => {},
  };
};

const renderCard = (props: {
  recommendedTeam: string;
  recommendedTeamLabel: string;
  matchScore?: number;
  sortedTeamScores: Array<[string, number]>;
}) => renderToStaticMarkup(createElement(TeamRecommendationShareCard, props));

test('buildTeamRecommendationShareText includes team label, score, runner-up, and summary', () => {
  const withDefaultSummary = buildTeamRecommendationShareText({
    teamLabel: 'LG 트윈스',
    teamCode: 'LG',
    matchScore: 85,
    runnerUpLabel: '두산 베어스',
  });

  assert.match(withDefaultSummary, /LG 트윈스/);
  assert.match(withDefaultSummary, /85점/);
  assert.match(withDefaultSummary, /2순위 추천 구단: 두산 베어스/);
  assert.match(withDefaultSummary, /잠실을 홈으로 하는 전통의 강호/);

  const withCustomSummary = buildTeamRecommendationShareText({
    teamLabel: '두산 베어스',
    teamCode: 'DB',
    matchScore: 92,
    customSummary: '커스텀 요약 문구',
  });

  assert.match(withCustomSummary, /커스텀 요약 문구/);
  assert.doesNotMatch(withCustomSummary, /2순위 추천 구단:/);
});

test('isSameFavoriteTeam normalizes legacy codes, short names, and full Korean names', () => {
  assert.equal(isSameFavoriteTeam('OB', 'DB', '두산 베어스'), true);
  assert.equal(isSameFavoriteTeam('두산', 'OB', '두산 베어스'), true);
  assert.equal(isSameFavoriteTeam('HT', 'KIA', 'KIA 타이거즈'), true);
  assert.equal(isSameFavoriteTeam('SK', 'SSG', 'SSG 랜더스'), true);
  assert.equal(isSameFavoriteTeam('LG 트윈스', 'LG', 'LG 트윈스'), true);
  assert.equal(isSameFavoriteTeam('없음', 'LG', 'LG 트윈스'), false);
  assert.equal(isSameFavoriteTeam('LG', 'DB', '두산 베어스'), false);
  assert.equal(isSameFavoriteTeam(null, 'LG', 'LG 트윈스'), false);
});

test('hides quick-apply button for guests while keeping copy and share actions', () => {
  setAuthUser(null);

  const html = renderCard({
    recommendedTeam: 'KIA',
    recommendedTeamLabel: 'KIA 타이거즈',
    matchScore: 75,
    sortedTeamScores: [
      ['KIA', 75],
      ['SS', 50],
    ],
  });

  assert.doesNotMatch(html, /team-test-quick-apply/);
  assert.doesNotMatch(html, /team-test-favorite-badge/);
  assert.match(html, /team-test-copy-share/);
  assert.match(html, /team-test-native-share/);
});

test('shows quick-apply button for logged-in users with a different favorite team', () => {
  setAuthUser({
    id: 1,
    email: 'fan@bega.kr',
    name: '야구팬',
    favoriteTeam: '없음',
  });

  const html = renderCard({
    recommendedTeam: 'LG',
    recommendedTeamLabel: 'LG 트윈스',
    matchScore: 85,
    sortedTeamScores: [
      ['LG', 85],
      ['DB', 60],
    ],
  });

  assert.match(html, /team-test-quick-apply/);
  assert.match(html, /내 응원팀으로 원클릭 저장/);
  assert.doesNotMatch(html, /team-test-favorite-badge/);
});

test('shows current favorite badge and hides quick-apply for canonical and legacy matches', () => {
  setAuthUser({
    id: 2,
    email: 'lg@bega.kr',
    name: '트윈스팬',
    favoriteTeam: 'LG',
  });

  const canonicalHtml = renderCard({
    recommendedTeam: 'LG',
    recommendedTeamLabel: 'LG 트윈스',
    matchScore: 90,
    sortedTeamScores: [['LG', 90]],
  });

  assert.match(canonicalHtml, /team-test-favorite-badge/);
  assert.match(canonicalHtml, /현재 응원팀/);
  assert.doesNotMatch(canonicalHtml, /team-test-quick-apply/);

  setAuthUser({
    id: 3,
    email: 'ob@bega.kr',
    name: '베어스팬',
    favoriteTeam: 'OB',
  });

  const legacyHtml = renderCard({
    recommendedTeam: 'DB',
    recommendedTeamLabel: '두산 베어스',
    matchScore: 88,
    sortedTeamScores: [['DB', 88]],
  });

  assert.match(legacyHtml, /team-test-favorite-badge/);
  assert.match(legacyHtml, /현재 응원팀/);
  assert.doesNotMatch(legacyHtml, /team-test-quick-apply/);
});

test('applyRecommendedFavoriteTeam unwraps ApiResponse envelope and raw payload', async () => {
  const originalFetch = globalThis.fetch;
  const payload = {
    teamId: 'LG',
    teamName: 'LG 트윈스',
    teamShortName: 'LG',
    color: '#C30452',
    stadiumName: '잠실야구장',
    previousTeamId: null,
    changed: true,
    shareHeadline: 'BEGA 구단 추천 테스트 결과: LG 트윈스',
    shareSummary: '나와 가장 잘 맞는 KBO 구단은 LG 트윈스!',
  };

  try {
    let seenUrl = '';
    let seenMethod = '';
    let seenBody = '';
    globalThis.fetch = async (input, init) => {
      seenUrl = String(input);
      seenMethod = init?.method ?? 'GET';
      seenBody = typeof init?.body === 'string' ? init.body : '';
      return new Response(JSON.stringify({ success: true, message: 'ok', data: payload }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const envelopeResult = await applyRecommendedFavoriteTeam({ teamCode: 'LG', matchScore: 85 });
    assert.match(seenUrl, /\/quiz\/apply-favorite-team$/);
    assert.equal(seenMethod, 'POST');
    assert.deepEqual(JSON.parse(seenBody), { teamCode: 'LG', matchScore: 85 });
    assert.deepEqual(envelopeResult, payload);

    globalThis.fetch = async () => new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

    const rawResult = await applyRecommendedFavoriteTeam({ teamCode: 'LG', matchScore: 85 });
    assert.deepEqual(rawResult, payload);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('copy and share helpers handle Web Share API, AbortError, clipboard fallback, and missing clipboard', async () => {
  const copiedTexts: string[] = [];
  const clipboard = {
    writeText: async (text: string) => {
      copiedTexts.push(text);
    },
  };

  const copyResult = await copyTeamRecommendationShareText('copy me', clipboard);
  assert.equal(copyResult.ok, true);
  assert.equal(copyResult.feedback, '결과 공유 카드를 클립보드에 복사했어요.');
  assert.deepEqual(copiedTexts, ['copy me']);

  const unsupportedCopy = await copyTeamRecommendationShareText('copy me', undefined);
  assert.equal(unsupportedCopy.ok, false);
  assert.equal(unsupportedCopy.feedback, '이 브라우저에서는 클립보드 복사를 지원하지 않아요.');

  const sharedPayloads: ShareData[] = [];
  const nativeShareResult = await shareTeamRecommendationText(
    { title: '추천 결과', shareText: 'share me' },
    {
      share: async (data) => {
        sharedPayloads.push(data);
      },
      clipboard,
    },
  );
  assert.equal(nativeShareResult.ok, true);
  assert.equal(nativeShareResult.feedback, '추천 결과를 공유했어요.');
  assert.deepEqual(sharedPayloads, [{ title: '추천 결과', text: 'share me' }]);

  const abortResult = await shareTeamRecommendationText(
    { title: '추천 결과', shareText: 'abort me' },
    {
      share: async () => {
        const error = new Error('cancelled');
        error.name = 'AbortError';
        throw error;
      },
      clipboard,
    },
  );
  assert.equal(abortResult.ok, false);
  assert.equal(abortResult.aborted, true);
  assert.equal(abortResult.feedback, '');
  assert.deepEqual(copiedTexts, ['copy me']);

  const fallbackResult = await shareTeamRecommendationText(
    { title: '추천 결과', shareText: 'fallback me' },
    {
      share: async () => {
        throw new Error('share failed');
      },
      clipboard,
    },
  );
  assert.equal(fallbackResult.ok, true);
  assert.equal(fallbackResult.feedback, '결과 공유 카드를 클립보드에 복사했어요.');
  assert.deepEqual(copiedTexts, ['copy me', 'fallback me']);
});
