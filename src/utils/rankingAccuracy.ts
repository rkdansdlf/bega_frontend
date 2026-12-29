import type { SavedPredictionResponse } from '../types/ranking';

export interface RankingTeamComparisonItem {
  teamId: string;
  teamName: string;
  predictedRank: number;
  actualRank: number | null;
  rankDiff: number | null;
  exactMatch: boolean;
  withinOneRank: boolean;
}

export interface RankingAccuracySummary {
  seasonYear: number;
  totalTeams: number;
  rankedTeams: number;
  exactMatchCount: number;
  withinOneRankCount: number;
  playoffMatchCount: number;
  averageRankError: number;
  accuracyScore: number;
  gradeLabel: string;
  shareSummary: string;
  comparisons: RankingTeamComparisonItem[];
}

const PLAYOFF_CUTOFF = 5;

export function formatRankDiffBadge(rankDiff: number | null): string | null {
  if (rankDiff === null || rankDiff === 0) {
    return null;
  }
  return rankDiff > 0 ? `+${rankDiff}` : `${rankDiff}`;
}

export function computeRankingAccuracySummary(
  result: SavedPredictionResponse,
): RankingAccuracySummary {
  const details = result.teamDetails ?? [];
  let rankedTeams = 0;
  let exactMatchCount = 0;
  let withinOneRankCount = 0;
  let playoffMatchCount = 0;
  let totalAbsError = 0;

  const comparisons: RankingTeamComparisonItem[] = details.map((detail, index) => {
    const predictedRank = index + 1;
    const actualRank = detail.currentRank ?? null;
    let rankDiff: number | null = null;
    let exactMatch = false;
    let withinOneRank = false;

    if (actualRank !== null) {
      rankedTeams += 1;
      rankDiff = predictedRank - actualRank;
      const absDiff = Math.abs(rankDiff);
      totalAbsError += absDiff;
      exactMatch = absDiff === 0;
      withinOneRank = absDiff <= 1;
      if (exactMatch) {
        exactMatchCount += 1;
      }
      if (withinOneRank) {
        withinOneRankCount += 1;
      }
      if (predictedRank <= PLAYOFF_CUTOFF && actualRank <= PLAYOFF_CUTOFF) {
        playoffMatchCount += 1;
      }
    }

    return {
      teamId: detail.teamId,
      teamName: detail.teamName,
      predictedRank,
      actualRank,
      rankDiff,
      exactMatch,
      withinOneRank,
    };
  });

  const averageRankError = rankedTeams > 0
    ? Math.round((totalAbsError / rankedTeams) * 10) / 10
    : 0;
  const accuracyScore = rankedTeams > 0
    ? Math.max(0, Math.min(100, Math.round(100 - averageRankError * 18)))
    : 0;

  let gradeLabel = '순위 집계 대기';
  if (rankedTeams > 0) {
    if (accuracyScore >= 85) {
      gradeLabel = '야구 예언가';
    } else if (accuracyScore >= 65) {
      gradeLabel = '전력 분석가';
    } else if (accuracyScore >= 45) {
      gradeLabel = '열정 야구팬';
    } else {
      gradeLabel = '이변의 목격자';
    }
  }

  const shareSummary = rankedTeams > 0
    ? `${result.seasonYear} KBO 순위 예측 정확도 ${accuracyScore}점 (${gradeLabel}) · 정적중 ${exactMatchCount}팀 · ±1위 이내 ${withinOneRankCount}팀 · 가을야구 ${playoffMatchCount}팀 적중`
    : `${result.seasonYear} KBO 순위 예측 완료 · 실제 순위 집계 후 적중률이 자동 계산됩니다.`;

  return {
    seasonYear: result.seasonYear,
    totalTeams: details.length,
    rankedTeams,
    exactMatchCount,
    withinOneRankCount,
    playoffMatchCount,
    averageRankError,
    accuracyScore,
    gradeLabel,
    shareSummary,
    comparisons,
  };
}
