import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CheerBattleRecapResponse } from '../../api/cheerBattleRecap';
import CheerBattleRecapCard from './CheerBattleRecapCard';

describe('CheerBattleRecapCard', () => {
  it('renders battle recap vote split, winner badge, and share controls', () => {
    const html = renderToStaticMarkup(
      createElement(CheerBattleRecapCard, {
        onOpenComposer: () => {},
        initialRecap: {
          date: '2026-07-11',
          totalVotesAcrossGames: 160,
          games: [
            {
              gameId: 'G1',
              stadium: '잠실',
              homeTeam: 'LG',
              awayTeam: 'OB',
              homeScore: 5,
              awayScore: 3,
              gameStatus: 'COMPLETED',
              homeVotes: 100,
              awayVotes: 60,
              totalVotes: 160,
              homeVoteRate: 62.5,
              awayVoteRate: 37.5,
              battleWinnerTeam: 'LG',
              shareText: '[응원 배틀 리캡] OB vs LG — LG 팬 화력 우세! (62.5% · 총 160표) #BEGA #응원배틀',
            },
          ],
        },
      }),
    );

    assert.ok(html.includes('data-testid="cheer-battle-recap-card"'));
    assert.ok(html.includes('OB vs LG (3:5)'));
    assert.ok(html.includes('LG 화력 우세'));
    assert.ok(html.includes('62.5%'));
    assert.ok(html.includes('data-testid="cheer-battle-recap-share"'));
    assert.ok(html.includes('data-testid="cheer-battle-recap-write"'));
  });

  it('renders draw badge cleanly for tied votes', () => {
    const html = renderToStaticMarkup(
      createElement(CheerBattleRecapCard, {
        initialRecap: {
          date: '2026-07-11',
          totalVotesAcrossGames: 80,
          games: [
            {
              gameId: 'G2',
              stadium: '수원',
              homeTeam: 'KT',
              awayTeam: 'NC',
              homeScore: null,
              awayScore: null,
              gameStatus: 'SCHEDULED',
              homeVotes: 40,
              awayVotes: 40,
              totalVotes: 80,
              homeVoteRate: 50.0,
              awayVoteRate: 50.0,
              battleWinnerTeam: 'DRAW',
              shareText: '[응원 배틀 리캡] NC vs KT 팽팽한 50:50 접전! (총 80표) #BEGA #응원배틀',
            },
          ],
        },
      }),
    );

    assert.ok(html.includes('50:50 접전'));
  });

  it('labels a game without votes as waiting instead of a draw', () => {
    const html = renderToStaticMarkup(
      createElement(CheerBattleRecapCard, {
        initialRecap: {
          date: '2026-07-11',
          totalVotesAcrossGames: 0,
          games: [
            {
              gameId: 'G3',
              stadium: '사직',
              homeTeam: 'LT',
              awayTeam: 'SS',
              homeScore: null,
              awayScore: null,
              gameStatus: 'SCHEDULED',
              homeVotes: 0,
              awayVotes: 0,
              totalVotes: 0,
              homeVoteRate: 50.0,
              awayVoteRate: 50.0,
              battleWinnerTeam: 'DRAW',
              shareText: '[응원 배틀] SS vs LT 응원 화력 대결 참여해 보세요! #BEGA #응원배틀',
            },
          ],
        },
      }),
    );

    assert.ok(html.includes('투표 대기'));
    assert.ok(!html.includes('50:50 접전'));
  });

  it('renders nothing when the response carries no game list', () => {
    const html = renderToStaticMarkup(
      createElement(CheerBattleRecapCard, {
        initialRecap: {} as CheerBattleRecapResponse,
      }),
    );

    assert.equal(html, '');
  });

  it('renders nothing when no games exist', () => {
    const html = renderToStaticMarkup(
      createElement(CheerBattleRecapCard, {
        initialRecap: {
          date: '2026-07-11',
          totalVotesAcrossGames: 0,
          games: [],
        },
      }),
    );

    assert.equal(html, '');
  });
});
