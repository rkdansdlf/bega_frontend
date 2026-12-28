import type { AiModerationResult } from '../api/aiModeration';

export type ModerationUiTone = 'safe' | 'warning' | 'danger';
export type RecommendedAdminReportAction =
  | 'DISMISS'
  | 'WARNING'
  | 'REQUIRE_MODIFICATION'
  | 'TAKE_DOWN';

export interface ModerationGuidanceMeta {
  tone: ModerationUiTone;
  riskLabel: string;
  categoryLabel: string;
  recommendedAction: RecommendedAdminReportAction;
  recommendedActionLabel: string;
  composerHint: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  SAFE: '안전',
  INAPPROPRIATE: '부적절 표현',
  SPAM: '스팸·도배',
  SPOILER: '스포일러',
};

export const getModerationCategoryLabel = (category: string): string => {
  const normalized = category.trim().toUpperCase();
  return CATEGORY_LABELS[normalized] ?? (normalized || '기타');
};

export const resolveModerationGuidance = (
  result: AiModerationResult,
): ModerationGuidanceMeta => {
  const categoryLabel = getModerationCategoryLabel(result.category);
  if (result.action === 'BLOCK' || result.riskLevel === 'HIGH') {
    return {
      tone: 'danger',
      riskLabel: '고위험 · 게시 제한 권장',
      categoryLabel,
      recommendedAction: 'TAKE_DOWN',
      recommendedActionLabel: '게시물 비공개 권장',
      composerHint: '커뮤니티 가이드라인 위반 가능성이 높습니다. 표현을 수정한 뒤 다시 점검해 주세요.',
    };
  }
  if (result.riskLevel === 'MEDIUM') {
    const isSpoiler = result.category.trim().toUpperCase() === 'SPOILER';
    return {
      tone: 'warning',
      riskLabel: '주의 필요',
      categoryLabel,
      recommendedAction: isSpoiler ? 'REQUIRE_MODIFICATION' : 'WARNING',
      recommendedActionLabel: isSpoiler ? '수정 요청 권장' : '경고 검토 권장',
      composerHint: '일부 표현이 신고 대상이 될 수 있습니다. 등록 전 문구를 한 번 더 확인해 주세요.',
    };
  }
  return {
    tone: 'safe',
    riskLabel: '안전',
    categoryLabel,
    recommendedAction: 'DISMISS',
    recommendedActionLabel: '신고 기각 검토',
    composerHint: '커뮤니티 가이드라인 기준에 적합한 응원글입니다.',
  };
};

/** 백엔드 트리아지 상한(게시글 5,000 + 신고 사유 머리말 100 code point). */
const ADMIN_TRIAGE_INPUT_MAX_LENGTH = 5100;

export const buildAdminTriageInput = (
  postContent?: string | null,
  reportReason?: string | null,
): string => {
  const sections: string[] = [];
  const trimmedReason = reportReason?.trim();
  const trimmedContent = postContent?.trim();
  if (trimmedReason) {
    sections.push(`[신고 사유] ${trimmedReason}`);
  }
  if (trimmedContent) {
    sections.push(`[게시물 내용] ${trimmedContent}`);
  }
  // 서버와 같은 code point 단위로 잘라 이모지가 반으로 쪼개지지 않게 한다.
  return Array.from(sections.join('\n')).slice(0, ADMIN_TRIAGE_INPUT_MAX_LENGTH).join('');
};

export const formatAdminTriageMemoLine = (result: AiModerationResult): string => {
  const guidance = resolveModerationGuidance(result);
  return `[AI 트리아지] 위험도=${result.riskLevel}(${guidance.categoryLabel}) / 판정=${result.action}(${result.decisionSource}) / 권장=${guidance.recommendedActionLabel} - ${result.reason}`;
};

// 백엔드 AdminReportActionReq.adminMemo 의 @Size(max = 1000) 과 맞춘다.
export const ADMIN_MEMO_MAX_LENGTH = 1000;

export const appendAdminMemoLine = (memo: string, line: string): string => {
  const base = memo.trim();
  return (base ? `${base}\n${line}` : line).slice(0, ADMIN_MEMO_MAX_LENGTH);
};
