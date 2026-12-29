import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

import HomeFavoriteTeamFocusCard from './HomeFavoriteTeamFocusCard';
import {
  buildFavoriteFocusBadgeText,
  findFavoriteTeamGame,
  formatFavoriteFocusMeta,
  formatFavoriteFocusScore,
  resolveFavoriteTeamCode,
} from '../../utils/homeFavoriteFocus';
import { getKstDateKey } from '../../utils/kstDate';
import type { Game } from '../../types/home';

const sampleHomeGame: Game = {
  gameId: '20260510OBLG0',
  gameDate: '2026-05-10',
  sourceDate: '2026-05-10',
  time: '18:30',
  stadium: '잠실',
  gameStatus: 'COMPLETED',
  gameStatusKr: '경기 종료',
  gameInfo: '',
  leagueType: 'REGULAR',
  homeTeam: 'LG',
  homeTeamFull: 'LG 트윈스',
  awayTeam: 'OB',
  awayTeamFull: '두산 베어스',
  homeScore: 5,
  awayScore: 2,
};

const renderCard = (props: Parameters<typeof HomeFavoriteTeamFocusCard>[0]) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(HomeFavoriteTeamFocusCard, props)),
  );

describe('homeFavoriteFocus helpers', () => {
  it('normalizes legacy aliases and Korean team names', () => {
    assert.equal(resolveFavoriteTeamCode('OB'), 'DB');
    assert.equal(resolveFavoriteTeamCode('HT'), 'KIA');
    assert.equal(resolveFavoriteTeamCode('WO'), 'KH');
    assert.equal(resolveFavoriteTeamCode('NX'), 'KH');
    assert.equal(resolveFavoriteTeamCode('SK'), 'SSG');
    assert.equal(resolveFavoriteTeamCode('두산 베어스'), 'DB');
    assert.equal(resolveFavoriteTeamCode('SL'), 'SSG');
    assert.equal(resolveFavoriteTeamCode('BE'), 'HH');
    assert.equal(resolveFavoriteTeamCode('MBC'), 'LG');
    assert.equal(resolveFavoriteTeamCode('LOT'), 'LT');
    assert.equal(resolveFavoriteTeamCode('없음'), null);
    assert.equal(resolveFavoriteTeamCode('   '), null);
    assert.equal(resolveFavoriteTeamCode(null), null);
  });

  it('matches games across legacy aliases and prefers active games over cancelled ones', () => {
    const cancelledGame: Game = {
      ...sampleHomeGame,
      gameId: '20260510OBLG1',
      gameStatus: 'CANCELLED',
      gameStatusKr: '경기 취소',
    };
    assert.equal(findFavoriteTeamGame([cancelledGame, sampleHomeGame], 'DB')?.gameId, '20260510OBLG0');
    assert.equal(findFavoriteTeamGame([cancelledGame], 'DB')?.gameId, '20260510OBLG1');
    assert.equal(findFavoriteTeamGame([sampleHomeGame], 'SS'), null);
  });

  it('formats score in favorite-team-first order for home and away games', () => {
    assert.equal(formatFavoriteFocusScore(sampleHomeGame, true), '5 : 2');
    assert.equal(formatFavoriteFocusScore(sampleHomeGame, false), '2 : 5');
    assert.equal(
      formatFavoriteFocusScore({ ...sampleHomeGame, homeScore: undefined, awayScore: 2 }, true),
      null,
    );
  });

  it('omits empty separator tokens from meta and builds date-aware badges', () => {
    assert.equal(formatFavoriteFocusMeta('18:30', '잠실'), '18:30 · 잠실');
    assert.equal(formatFavoriteFocusMeta('18:30', '   '), '18:30');
    assert.equal(formatFavoriteFocusMeta('', '잠실'), '잠실');
    assert.equal(formatFavoriteFocusMeta('', ''), '');
    assert.equal(
      buildFavoriteFocusBadgeText({
        isSameDayMatch: true,
        isHome: true,
        selectedDateKey: '2026-05-10',
        todayDateKey: '2026-05-10',
      }),
      '내 응원팀 오늘 경기 · 홈',
    );
    assert.equal(
      buildFavoriteFocusBadgeText({
        isSameDayMatch: true,
        isHome: false,
        selectedDateKey: '2026-05-12',
        todayDateKey: '2026-05-10',
      }),
      '내 응원팀 경기 · 2026-05-12 · 원정',
    );
    assert.equal(
      buildFavoriteFocusBadgeText({
        isSameDayMatch: false,
        isHome: false,
        focusDate: '2026-05-12',
      }),
      '다음 예정 경기 · 2026-05-12',
    );
  });
});

describe('HomeFavoriteTeamFocusCard', () => {
  it('renders nothing when favoriteTeam is null, blank, or 없음', () => {
    for (const favoriteTeam of [null, undefined, '', '   ', '없음']) {
      const html = renderCard({
        favoriteTeam,
        games: [sampleHomeGame],
        shouldMountTeamLogos: false,
        onSelectPrediction: () => {},
      });
      assert.equal(html, '');
    }
  });

  it('renders active home game with favorite-team-first score and action links', () => {
    const todayKey = getKstDateKey();
    const html = renderCard({
      favoriteTeam: 'LG',
      favoriteTeamColor: '#C30452',
      selectedDateKey: todayKey,
      games: [sampleHomeGame],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
    });

    assert.match(html, /data-testid="home-favorite-team-focus-card"/);
    assert.ok(html.includes('LG 트윈스 vs 두산 베어스'));
    assert.ok(html.includes('5 : 2'));
    assert.ok(!html.includes('2 : 5'));
    assert.ok(html.includes('내 응원팀 오늘 경기 · 홈'));
    assert.match(html, /data-testid="home-favorite-focus-predict"/);
    assert.match(html, /data-testid="home-favorite-focus-cheer"/);
    assert.match(html, /data-testid="home-favorite-focus-mate"/);
  });

  it('uses date-scoped badge when browsing a date other than KST today', () => {
    const html = renderCard({
      favoriteTeam: 'LG',
      selectedDateKey: '2020-05-10',
      games: [sampleHomeGame],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
    });

    assert.ok(html.includes('내 응원팀 경기 · 2020-05-10 · 홈'));
    assert.ok(!html.includes('내 응원팀 오늘 경기'));
  });

  it('renders NEXT_SCHEDULED_GAME fallback with away-ordered score and next game badge', () => {
    const html = renderCard({
      favoriteTeam: 'KIA',
      selectedDateKey: '2026-05-11',
      games: [sampleHomeGame],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
      initialFocus: {
        teamId: 'KIA',
        teamName: 'KIA 타이거즈',
        teamColor: '#EA0029',
        hasGameToday: false,
        focusType: 'NEXT_SCHEDULED_GAME',
        focusDate: '2026-05-12',
        homeGame: false,
        opponentTeamId: 'SS',
        opponentTeamName: '삼성 라이온즈',
        game: {
          ...sampleHomeGame,
          gameId: '20260512HTSS0',
          sourceDate: '2026-05-12',
          homeTeam: 'SS',
          homeTeamFull: '삼성 라이온즈',
          awayTeam: 'KIA',
          awayTeamFull: 'KIA 타이거즈',
          homeScore: 1,
          awayScore: 4,
          stadium: '대구',
        },
        headline: '오늘은 KIA 타이거즈 휴식일 · 다음 경기 2026-05-12 vs 삼성 라이온즈',
      },
    });

    assert.ok(html.includes('KIA 타이거즈 vs 삼성 라이온즈'));
    assert.ok(html.includes('4 : 1'));
    assert.ok(html.includes('다음 예정 경기 · 2026-05-12'));
  });

  it('labels TODAY_GAME from fallback as a same-day match instead of next scheduled', () => {
    const todayKey = getKstDateKey();
    const html = renderCard({
      favoriteTeam: 'LG',
      selectedDateKey: todayKey,
      games: [],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
      initialFocus: {
        teamId: 'LG',
        teamName: 'LG 트윈스',
        teamColor: '#C30452',
        hasGameToday: true,
        focusType: 'TODAY_GAME',
        focusDate: todayKey,
        homeGame: true,
        opponentTeamId: 'DB',
        opponentTeamName: '두산 베어스',
        game: sampleHomeGame,
        headline: 'LG 트윈스 오늘 홈경기 vs 두산 베어스 18:30',
      },
    });

    assert.ok(html.includes('내 응원팀 오늘 경기 · 홈'));
    assert.ok(!html.includes('다음 예정 경기'));
  });

  it('renders NO_UPCOMING_GAME headline with cheer link and hides NO_FAVORITE_TEAM', () => {
    const noUpcomingHtml = renderCard({
      favoriteTeam: 'HH',
      games: [],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
      initialFocus: {
        teamId: 'HH',
        teamName: '한화 이글스',
        teamColor: '#F37321',
        hasGameToday: false,
        focusType: 'NO_UPCOMING_GAME',
        focusDate: '2026-12-27',
        homeGame: false,
        game: null,
        headline: '한화 이글스의 향후 7일 내 예정된 경기가 없습니다.',
      },
    });

    assert.match(noUpcomingHtml, /data-testid="home-favorite-team-focus-card"/);
    assert.ok(noUpcomingHtml.includes('한화 이글스의 향후 7일 내 예정된 경기가 없습니다.'));
    assert.ok(noUpcomingHtml.includes('응원광장 가기'));
    assert.match(noUpcomingHtml, /data-testid="home-favorite-focus-cheer"/);

    const noFavoriteHtml = renderCard({
      favoriteTeam: 'HH',
      games: [],
      shouldMountTeamLogos: false,
      onSelectPrediction: () => {},
      initialFocus: {
        hasGameToday: false,
        focusType: 'NO_FAVORITE_TEAM',
        homeGame: false,
        headline: '응원팀을 설정하면 오늘 경기와 다음 일정을 바로 확인할 수 있습니다.',
      },
    });

    assert.equal(noFavoriteHtml, '');
  });
});
