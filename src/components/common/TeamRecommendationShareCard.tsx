import { useMemo, useState } from 'react';
import { Button } from '../ui/button';
import TeamLogo from './TeamLogo';
import {
  applyRecommendedFavoriteTeam,
  type TeamRecommendationFavoriteResult,
} from '../../api/teamRecommendation';
import { resolveTeamCode } from '../../constants/teamIdentity';
import {
  TEAM_DATA,
  TEAM_NAME_TO_ID,
  getTeamColorByAnyKey,
  getTeamDescription,
} from '../../constants/teams';
import { primeUserProfileQuery } from '../../lib/queryClientRegistry';
import { useAuthStore } from '../../store/authStore';

export interface TeamRecommendationShareCardProps {
  recommendedTeam: string;
  recommendedTeamLabel: string;
  matchScore?: number;
  sortedTeamScores: Array<[string, number]>;
  onFavoriteTeamApplied?: (teamId: string) => void;
}

const getTeamDisplayName = (team: string): string =>
  TEAM_DATA[team]?.fullName || TEAM_DATA[team]?.name || team;

export function normalizeFavoriteTeamCode(team?: string | null): string | null {
  const trimmed = team?.trim();
  if (!trimmed || trimmed === '없음') {
    return null;
  }

  const mapped = TEAM_NAME_TO_ID[trimmed] ?? TEAM_NAME_TO_ID[trimmed.toUpperCase()];
  if (mapped) {
    return resolveTeamCode(mapped);
  }

  return resolveTeamCode(trimmed);
}

export function isSameFavoriteTeam(
  currentFavoriteTeam: string | null | undefined,
  recommendedTeam: string,
  recommendedTeamLabel?: string,
): boolean {
  const currentCode = normalizeFavoriteTeamCode(currentFavoriteTeam);
  if (!currentCode) {
    return false;
  }

  const recommendedCode = normalizeFavoriteTeamCode(recommendedTeam);
  if (recommendedCode && currentCode === recommendedCode) {
    return true;
  }

  const labelCode = normalizeFavoriteTeamCode(recommendedTeamLabel);
  return Boolean(labelCode && currentCode === labelCode);
}

export function buildTeamRecommendationShareText(params: {
  teamLabel: string;
  teamCode: string;
  matchScore?: number;
  runnerUpLabel?: string;
  customSummary?: string | null;
}): string {
  const { teamLabel, teamCode, matchScore, runnerUpLabel, customSummary } = params;
  const lines: string[] = [
    `[BEGA 구단 추천 테스트 결과]`,
    `나와 딱 맞는 KBO 구단은 ${teamLabel}!`,
  ];

  if (typeof matchScore === 'number' && matchScore > 0) {
    lines.push(`추천 매칭 점수: ${matchScore}점`);
  }

  if (runnerUpLabel) {
    lines.push(`2순위 추천 구단: ${runnerUpLabel}`);
  }

  const summary = customSummary?.trim() || getTeamDescription(teamCode);
  if (summary) {
    lines.push(summary);
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    lines.push(`${window.location.origin}/home`);
  }

  return lines.join('\n');
}

export interface ShareActionResult {
  ok: boolean;
  aborted?: boolean;
  feedback: string;
}

export async function copyTeamRecommendationShareText(
  shareText: string,
  clipboard: { writeText?: (text: string) => Promise<void> } | undefined =
    typeof navigator !== 'undefined' ? navigator.clipboard : undefined,
): Promise<ShareActionResult> {
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(shareText);
      return {
        ok: true,
        feedback: '결과 공유 카드를 클립보드에 복사했어요.',
      };
    } catch {
      return {
        ok: false,
        feedback: '복사에 실패했어요. 브라우저 권한을 확인해 주세요.',
      };
    }
  }

  return {
    ok: false,
    feedback: '이 브라우저에서는 클립보드 복사를 지원하지 않아요.',
  };
}

export async function shareTeamRecommendationText(
  params: {
    title: string;
    shareText: string;
  },
  nav: {
    share?: (data: ShareData) => Promise<void>;
    clipboard?: { writeText?: (text: string) => Promise<void> };
  } | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): Promise<ShareActionResult> {
  if (typeof nav?.share === 'function') {
    try {
      await nav.share({
        title: params.title,
        text: params.shareText,
      });
      return {
        ok: true,
        feedback: '추천 결과를 공유했어요.',
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return {
          ok: false,
          aborted: true,
          feedback: '',
        };
      }
      if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') {
        return {
          ok: false,
          aborted: true,
          feedback: '',
        };
      }
    }
  }

  return copyTeamRecommendationShareText(params.shareText, nav?.clipboard);
}

export default function TeamRecommendationShareCard({
  recommendedTeam,
  recommendedTeamLabel,
  matchScore,
  sortedTeamScores,
  onFavoriteTeamApplied,
}: TeamRecommendationShareCardProps) {
  const user = useAuthStore((state) => state.user);
  const setFavoriteTeam = useAuthStore((state) => state.setFavoriteTeam);

  const [isApplying, setIsApplying] = useState(false);
  const [appliedResult, setAppliedResult] = useState<TeamRecommendationFavoriteResult | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const teamColor = useMemo(
    () => appliedResult?.color || getTeamColorByAnyKey(recommendedTeam),
    [appliedResult?.color, recommendedTeam],
  );

  const runnerUpLabel = useMemo(() => {
    const second = sortedTeamScores.find(([team]) => team !== recommendedTeam);
    return second ? getTeamDisplayName(second[0]) : undefined;
  }, [recommendedTeam, sortedTeamScores]);

  const isAlreadyFavorite = Boolean(
    user && isSameFavoriteTeam(user.favoriteTeam, recommendedTeam, recommendedTeamLabel),
  );

  const shareText = useMemo(
    () =>
      buildTeamRecommendationShareText({
        teamLabel: appliedResult?.teamName || recommendedTeamLabel,
        teamCode: recommendedTeam,
        matchScore,
        runnerUpLabel,
        customSummary: appliedResult?.shareSummary,
      }),
    [appliedResult?.shareSummary, appliedResult?.teamName, matchScore, recommendedTeam, recommendedTeamLabel, runnerUpLabel],
  );

  const handleOneClickApply = async () => {
    if (!user || !recommendedTeam || isApplying) {
      return;
    }

    setIsApplying(true);
    setApplyError(null);

    try {
      const result = await applyRecommendedFavoriteTeam({
        teamCode: recommendedTeam,
        matchScore,
      });
      const resolvedColor = result.color || teamColor;
      setFavoriteTeam(result.teamId, resolvedColor);
      const updatedUser = useAuthStore.getState().user;
      if (updatedUser?.id) {
        primeUserProfileQuery({
          ...updatedUser,
          name: updatedUser.name || '',
          favoriteTeam: result.teamId,
          favoriteTeamColor: resolvedColor,
          profileImageUrl: updatedUser.profileImageUrl ?? null,
        });
      }
      setAppliedResult(result);
      onFavoriteTeamApplied?.(result.teamId);
    } catch {
      setApplyError('응원팀 저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsApplying(false);
    }
  };

  const copyShareText = async (): Promise<boolean> => {
    const result = await copyTeamRecommendationShareText(shareText);
    setShareFeedback(result.feedback);
    return result.ok;
  };

  const handleNativeShare = async () => {
    const result = await shareTeamRecommendationText({
      title: `BEGA 구단 추천 결과: ${recommendedTeamLabel}`,
      shareText,
    });
    if (result.aborted) {
      return;
    }
    setShareFeedback(result.feedback);
  };

  return (
    <section
      aria-label="추천 결과 공유 및 응원팀 원클릭 설정"
      data-testid="team-test-share-card"
      className="mb-4 overflow-hidden rounded-2xl border-2 border-gray-200 bg-white text-left shadow-sm dark:border-border dark:bg-card/80"
    >
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: teamColor }}
        aria-hidden="true"
      />
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 flex-shrink-0 rounded-xl bg-gray-50 p-1.5 dark:bg-secondary/70">
              <TeamLogo team={recommendedTeam} size="sm" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                결과 공유 카드
              </p>
              <p className="truncate text-sm font-bold text-gray-900 dark:text-white">
                {recommendedTeamLabel}
                {typeof matchScore === 'number' && matchScore > 0 ? ` · ${matchScore}점` : ''}
              </p>
              {runnerUpLabel && (
                <p className="truncate text-xs text-gray-500 dark:text-gray-300">
                  2순위 추천: {runnerUpLabel}
                </p>
              )}
            </div>
          </div>

          {(isAlreadyFavorite || appliedResult) && (
            <span
              data-testid="team-test-favorite-badge"
              className="flex-shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
            >
              {appliedResult ? '응원팀 저장 완료' : '현재 응원팀'}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {user && !isAlreadyFavorite && !appliedResult && (
            <Button
              type="button"
              size="sm"
              onClick={handleOneClickApply}
              disabled={isApplying}
              data-testid="team-test-quick-apply"
              className="rounded-full bg-primary px-4 text-white hover:opacity-95"
            >
              {isApplying ? '저장 중...' : '내 응원팀으로 원클릭 저장'}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyShareText()}
            data-testid="team-test-copy-share"
            className="rounded-full border-gray-300 px-3.5 text-gray-700 dark:border-border dark:text-white"
          >
            결과 카드 복사
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleNativeShare()}
            data-testid="team-test-native-share"
            className="rounded-full border-gray-300 px-3.5 text-gray-700 dark:border-border dark:text-white"
          >
            공유하기
          </Button>
        </div>

        {applyError && (
          <p
            role="alert"
            data-testid="team-test-apply-error"
            className="mt-2 text-xs text-red-600 dark:text-red-400"
          >
            {applyError}
          </p>
        )}

        {shareFeedback && (
          <p
            role="status"
            data-testid="team-test-share-feedback"
            className="mt-2 text-xs text-primary"
          >
            {shareFeedback}
          </p>
        )}
      </div>
    </section>
  );
}
