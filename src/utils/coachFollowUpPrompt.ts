import type { CoachAnalysisData } from '../api/coach';

export interface CoachFollowUpPromptItem {
  id: string;
  label: string;
  prompt: string;
}

export interface BuildCoachFollowUpPromptsParams {
  analysisData: CoachAnalysisData;
  awayTeamName?: string | null;
  homeTeamName?: string | null;
  isReviewMode: boolean;
}

const cleanText = (value: string | null | undefined, maxLen = 48): string => {
  if (!value) return '';
  const collapsed = value.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  return collapsed.length > maxLen ? `${collapsed.slice(0, maxLen).trim()}…` : collapsed;
};

export function buildCoachFollowUpPrompts({
  analysisData,
  awayTeamName,
  homeTeamName,
  isReviewMode,
}: BuildCoachFollowUpPromptsParams): CoachFollowUpPromptItem[] {
  const matchupLabel = awayTeamName && homeTeamName
    ? `${awayTeamName} vs ${homeTeamName}`
    : homeTeamName || awayTeamName || '이번 경기';
  const modeLabel = isReviewMode ? '경기 리뷰' : '경기 프리뷰';
  const headline = cleanText(analysisData.dashboard?.headline || analysisData.verdict, 42);
  const topRisk = cleanText(analysisData.risks?.[0]?.area, 28);
  const topMetric = cleanText(analysisData.metrics?.[0]?.name, 28);

  const items: CoachFollowUpPromptItem[] = [
    {
      id: 'verdict-evidence',
      label: '핵심 판단 근거 더 보기',
      prompt: headline
        ? `${matchupLabel} ${modeLabel}에서 '${headline}' 판단의 핵심 기록 근거를 구체적인 수치와 함께 더 자세히 설명해줘.`
        : `${matchupLabel} ${modeLabel}의 핵심 판단 근거를 구체적인 기록 수치와 함께 더 자세히 설명해줘.`,
    },
  ];

  if (topRisk) {
    items.push({
      id: 'risk-deep-dive',
      label: `${topRisk} 리스크 분석`,
      prompt: `${matchupLabel} 경기에서 '${topRisk}' 리스크가 승부 흐름에 미치는 영향과 대응 포인트를 자세히 알려줘.`,
    });
  } else if (topMetric) {
    items.push({
      id: 'metric-deep-dive',
      label: `${topMetric} 지표 해설`,
      prompt: `${matchupLabel} 경기에서 '${topMetric}' 지표가 가지는 의미와 최근 추세를 자세히 설명해줘.`,
    });
  }

  items.push({
    id: 'matchup-detail',
    label: isReviewMode ? '승부처·핵심 선수 복기' : '상대 전적·핵심 매치업',
    prompt: isReviewMode
      ? `${matchupLabel} 경기의 결정적 승부처와 경기 흐름을 바꾼 핵심 선수의 활약을 정리해줘.`
      : `${matchupLabel} 최근 상대 전적과 선발·불펜 및 핵심 타자 매치업 포인트를 정리해줘.`,
  });

  return items;
}
