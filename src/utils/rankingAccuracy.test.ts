import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SavedPredictionResponse } from '../types/ranking';
import {
  computeRankingAccuracySummary,
  formatRankDiffBadge,
} from './rankingAccuracy';

const buildSavedPrediction = (
  teamDetails: SavedPredictionResponse['teamDetails'],
): SavedPredictionResponse => ({
  id: 10,
  shareId: 'share-1',
  seasonYear: 2026,
  teamIdsInOrder: (teamDetails ?? []).map((item) => item.teamId),
  teamDetails,
  createdAt: '2026-03-01T00:00:00',
  exactMatchCount: 2,
  settledAt: null,
});

describe('rankingAccuracy', () => {
  it('computes accuracy score, within-one count, playoff matches, and average rank error', () => {
    const summary = computeRankingAccuracySummary(
      buildSavedPrediction([
        { teamId: 'LG', teamName: 'LG 트윈스', currentRank: 1, lastSeasonRank: 2 },
        { teamId: 'DB', teamName: '두산 베어스', currentRank: 3, lastSeasonRank: 4 },
        { teamId: 'SS', teamName: '삼성 라이온즈', currentRank: 2, lastSeasonRank: 1 },
        { teamId: 'KIA', teamName: 'KIA 타이거즈', currentRank: 4, lastSeasonRank: 3 },
        { teamId: 'KT', teamName: 'KT 위즈', currentRank: 7, lastSeasonRank: 5 },
      ]),
    );

    assert.equal(summary.rankedTeams, 5);
    assert.equal(summary.exactMatchCount, 2);
    assert.equal(summary.withinOneRankCount, 4);
    assert.equal(summary.playoffMatchCount, 4);
    assert.equal(summary.averageRankError, 0.8);
    assert.equal(summary.accuracyScore, 86);
    assert.equal(summary.gradeLabel, '야구 예언가');
    assert.ok(summary.shareSummary.includes('86점 (야구 예언가)'));
    assert.equal(summary.comparisons[1]?.rankDiff, -1);
    assert.equal(summary.comparisons[2]?.rankDiff, 1);
  });

  it('handles pre-season predictions with no currentRank gracefully', () => {
    const summary = computeRankingAccuracySummary(
      buildSavedPrediction([
        { teamId: 'LG', teamName: 'LG 트윈스', currentRank: null, lastSeasonRank: 2 },
        { teamId: 'SS', teamName: '삼성 라이온즈', currentRank: null, lastSeasonRank: 1 },
      ]),
    );

    assert.equal(summary.rankedTeams, 0);
    assert.equal(summary.accuracyScore, 0);
    assert.equal(summary.gradeLabel, '순위 집계 대기');
  });

  it('formats rank difference badges with explicit sign', () => {
    assert.equal(formatRankDiffBadge(2), '+2');
    assert.equal(formatRankDiffBadge(-3), '-3');
    assert.equal(formatRankDiffBadge(0), null);
    assert.equal(formatRankDiffBadge(null), null);
  });
});
