// utils/prediction.ts
import {
  COACH_BRIEFING_DISPLAY_MESSAGE,
  COACH_BRIEFING_DISPLAY_TITLE,
  COACH_BRIEFING_MANUAL_HINT,
} from './predictionCoachPresentation';

export {
  COACH_BRIEFING_DISPLAY_MESSAGE,
  COACH_BRIEFING_DISPLAY_TITLE,
  COACH_BRIEFING_MANUAL_HINT,
  getCoachAnalysisUnavailableMessage,
  getCoachBriefingDataQualityNotice,
  getCoachBriefingGroundingReasonLabels,
  resolveCoachAnalysisPresentation,
} from './predictionCoachPresentation';
export type {
  CoachAnalysisPresentation,
  CoachAnalysisPresentationMode,
  CoachBriefingDataQualityNotice,
} from './predictionCoachPresentation';
export { buildCoachBriefingRequestDescriptor } from './coachBriefingRequestDescriptor';
export type {
  CoachAnalysisType,
  CoachBriefingAnalyzePayload,
  CoachBriefingLeagueSnapshot,
  CoachBriefingRequestDescriptor,
  CoachBriefingRequestDescriptorInput,
  CoachRequestMode,
} from './coachBriefingRequestDescriptor';

export interface RawAiBriefing {
  title?: string;
  message?: string;
  answer?: string;
  summary?: string;
  displayText?: string;
  structuredData?: {
    headline?: string;
    summary?: string;
    detailed_markdown?: string;
    coach_note?: string;
    analysis?: {
      summary?: string;
      verdict?: string;
      strengths?: string[];
      weaknesses?: string[];
      risks?: Array<{ area?: string; description?: string }>;
      why_it_matters?: string[];
      swing_factors?: string[];
      watch_points?: string[];
      uncertainty?: string[];
    };
  };
}

export interface NormalizedAiBriefing {
  title: string;
  message: string;
  displayText: string;
}

export interface ParseAiBriefingOptions {
  fallbackTitle?: string;
  fallbackMessage?: string;
  fallbackHintMessage?: string;
}

export interface NormalizeCoachBriefingOptions extends ParseAiBriefingOptions {}


const DEFAULT_COACH_BRIEFING_PARSE_OPTIONS = {
  fallbackTitle: COACH_BRIEFING_DISPLAY_TITLE,
  fallbackMessage: COACH_BRIEFING_DISPLAY_MESSAGE,
  fallbackHintMessage: COACH_BRIEFING_MANUAL_HINT,
};

const stripCodeFence = (rawText: string): string => {
  const jsonFenceMatch = rawText.match(/```json\n([\s\S]*?)```/i);
  if (jsonFenceMatch?.[1]) {
    return jsonFenceMatch[1].trim();
  }

  const genericFenceMatch = rawText.match(/```([\s\S]*?)```/);
  if (genericFenceMatch?.[1]) {
    return genericFenceMatch[1].trim();
  }

  return rawText;
};

const stripMarkdownArtifacts = (value: string): string => {
  return value
    // Code blocks → space
    .replace(/```[\s\S]*?```/g, ' ')
    // Structural elements (headers, lists, images, blockquotes, table separators) → remove
    .replace(/^\s*#{1,6}\s*|^\s*[-*+]\s+|^\s*\d+\.\s+|!\[[^\]]*\]\([^)]+\)|^>\s*|^\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*$/gm, '')
    // Links → keep text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Inline formatting (bold/italic/strikethrough/code) → keep content
    .replace(/\*{3}(.*?)\*{3}|\*{2}(.*?)\*{2}|__(.*?)__|~~(.*?)~~|\*([^*]*)\*|_([^_]*)_|`([^`]+)`/g,
      (_, g1, g2, g3, g4, g5, g6, g7) => g1 ?? g2 ?? g3 ?? g4 ?? g5 ?? g6 ?? g7 ?? '')
    // Table pipes → space, collapse whitespace
    .replace(/\|/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

const normalizeLineForBrief = (value: string): string => (
  value
    .replace(/\n{2,}/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
);

const isMeaningfulMessage = (text: string): boolean => {
  const trimmed = text.trim();

  if (!trimmed) return false;
  if (trimmed.length < 8) return false;
  if (trimmed === COACH_BRIEFING_DISPLAY_TITLE) return false;
  if (/^[-#`*_~]+$/.test(trimmed)) return false;
  return true;
};

const parseStructuredAiPayload = (rawText: string): Record<string, unknown> | null => {
  const candidateText = stripCodeFence(rawText);
  const braceStart = candidateText.indexOf('{');
  const braceEnd = candidateText.lastIndexOf('}');
  if (braceStart === -1 || braceEnd <= braceStart) {
    return null;
  }

  const candidate = candidateText.slice(braceStart, braceEnd + 1).trim();
  if (!candidate.startsWith('{') || !candidate.endsWith('}')) {
    return null;
  }

  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
};

const toPlainText = (value: unknown): string => {
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
};

const normalizeParsedPayloadText = (value: unknown): string => (
  normalizeLineForBrief(stripMarkdownArtifacts(toPlainText(value)))
);

const normalizeBriefSource = (input: RawAiBriefing | string): {
  title: string;
  message: string;
  answer: string;
  summary: string;
  structuredData?: RawAiBriefing['structuredData'];
} => {
  if (typeof input === 'string') {
    return {
      title: '',
      message: input.trim(),
      answer: input.trim(),
      summary: '',
      structuredData: undefined,
    };
  }

  return {
    title: (input.title || '').trim(),
    message: (input.message || '').trim(),
    answer: (input.answer || '').trim(),
    summary: (input.summary || '').trim(),
    structuredData: input.structuredData,
  };
};

const extractHeadingFromText = (text: string): string => {
  const normalizedText = stripCodeFence(text).trim();
  if (!normalizedText) return '';

  const rawLines = normalizedText.split('\n').map((line) => line.trim()).filter(Boolean);
  const headingLine = rawLines.find((line) => /^\s*#{1,6}\s+/.test(line));

  if (!headingLine) {
    return '';
  }

  return normalizeLineForBrief(headingLine.replace(/^\s*#{1,6}\s+/, ''));
};

const extractPayloadTitleCandidatesFromText = (text: string): string[] => {
  const payload = parseStructuredAiPayload(text);
  if (!payload) {
    return [];
  }

  const headline = toPlainText(payload.headline);
  const normalizedHeadline = normalizeParsedPayloadText(headline);
  return normalizedHeadline ? [normalizedHeadline] : [];
};

const collectCandidatesFromText = (text: string): string[] => {
  const cleaned = stripCodeFence(text).trim();
  if (!cleaned) return [];

  const payload = parseStructuredAiPayload(cleaned);
  const candidates: string[] = [];

  if (payload) {
    const payloadSummary = normalizeParsedPayloadText(payload.summary);
    if (payloadSummary) candidates.push(payloadSummary);

    const payloadCoachNote = normalizeParsedPayloadText(payload.coach_note);
    if (payloadCoachNote) candidates.push(payloadCoachNote);

    const payloadDetailedMarkdown = normalizeParsedPayloadText(payload.detailed_markdown);
    if (payloadDetailedMarkdown) candidates.push(payloadDetailedMarkdown);

    const analysis = payload.analysis;
    if (typeof analysis === 'object' && analysis !== null && !Array.isArray(analysis)) {
      const analysisRecord = analysis as Record<string, unknown>;
      const analysisSummary = normalizeParsedPayloadText(analysisRecord.summary);
      if (analysisSummary) candidates.push(analysisSummary);

      const analysisVerdict = normalizeParsedPayloadText(analysisRecord.verdict);
      if (analysisVerdict) candidates.push(analysisVerdict);

      const analysisStrengths = analysisRecord.strengths;
      if (Array.isArray(analysisStrengths)) {
        analysisStrengths.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const analysisWeaknesses = analysisRecord.weaknesses;
      if (Array.isArray(analysisWeaknesses)) {
        analysisWeaknesses.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const whyItMatters = analysisRecord.why_it_matters;
      if (Array.isArray(whyItMatters)) {
        whyItMatters.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const swingFactors = analysisRecord.swing_factors;
      if (Array.isArray(swingFactors)) {
        swingFactors.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const watchPoints = analysisRecord.watch_points;
      if (Array.isArray(watchPoints)) {
        watchPoints.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const uncertainty = analysisRecord.uncertainty;
      if (Array.isArray(uncertainty)) {
        uncertainty.forEach((item) => {
          const raw = toPlainText(item);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }

      const analysisRisks = analysisRecord.risks;
      if (Array.isArray(analysisRisks)) {
        analysisRisks.forEach((item) => {
          if (!item || typeof item !== 'object') {
            return;
          }
          const risk = item as Record<string, unknown>;
          const raw = toPlainText(risk.description) || toPlainText(risk.area);
          if (raw) {
            candidates.push(normalizeParsedPayloadText(raw));
          }
        });
      }
    }
  }

  const fallbackText = normalizeParsedPayloadText(cleaned);
  if (fallbackText) candidates.push(fallbackText);

  return candidates.filter(Boolean);
};

const collectStructuredDataCandidates = (payload: RawAiBriefing['structuredData']): string[] => {
  if (!payload || typeof payload !== 'object') return [];
  const candidates: string[] = [];
  const values: Array<[string, keyof NonNullable<RawAiBriefing['structuredData']>]> = [
    ['summary', 'summary'],
  ];

  for (const [_, key] of values) {
    const text = normalizeParsedPayloadText(payload[key]);
    if (text) candidates.push(text);
  }

  const analysis = payload.analysis;
  if (analysis && typeof analysis === 'object' && !Array.isArray(analysis)) {
    const structuredAnalysis = analysis as Record<string, unknown>;
    const analysisSummary = normalizeParsedPayloadText(structuredAnalysis.summary);
    if (analysisSummary) candidates.push(analysisSummary);

    const verdict = normalizeParsedPayloadText(structuredAnalysis.verdict);
    if (verdict) candidates.push(verdict);

    const strengths = structuredAnalysis.strengths;
    if (Array.isArray(strengths)) {
      strengths.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }

    const weaknesses = structuredAnalysis.weaknesses;
    if (Array.isArray(weaknesses)) {
      weaknesses.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }

    const risks = structuredAnalysis.risks;
    if (Array.isArray(risks)) {
      risks.forEach((value) => {
        const normalized = normalizeParsedPayloadText(
          typeof value === 'object' && value !== null
            ? normalizeLineForBrief(JSON.stringify(value))
            : value,
        );
        if (normalized) candidates.push(normalized);
      });
    }

    const whyItMatters = structuredAnalysis.why_it_matters;
    if (Array.isArray(whyItMatters)) {
      whyItMatters.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }

    const swingFactors = structuredAnalysis.swing_factors;
    if (Array.isArray(swingFactors)) {
      swingFactors.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }

    const watchPoints = structuredAnalysis.watch_points;
    if (Array.isArray(watchPoints)) {
      watchPoints.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }

    const uncertainty = structuredAnalysis.uncertainty;
    if (Array.isArray(uncertainty)) {
      uncertainty.forEach((value) => {
        const normalized = normalizeParsedPayloadText(value);
        if (normalized) candidates.push(normalized);
      });
    }
  }

  const detail = normalizeParsedPayloadText(payload.detailed_markdown);
  if (detail) {
    candidates.push(detail);
  }

  const coachNote = normalizeParsedPayloadText(payload.coach_note);
  if (coachNote) {
    candidates.push(coachNote);
  }

  return candidates.filter(Boolean);
};

const extractPayloadTitle = (payload: RawAiBriefing['structuredData']): string => {
  if (!payload || typeof payload !== 'object') return '';
  if (typeof payload.headline === 'string' && payload.headline.trim()) {
    return normalizeLineForBrief(payload.headline);
  }
  const summary = toPlainText(payload.summary);
  return summary ? normalizeParsedPayloadText(summary) : '';
};

export const parseAiBriefing = (
  rawText: string | RawAiBriefing,
  options: ParseAiBriefingOptions = {},
): NormalizedAiBriefing => {
  const fallbackTitle = (options.fallbackTitle || COACH_BRIEFING_DISPLAY_TITLE).trim();
  const fallbackMessage = (options.fallbackMessage || COACH_BRIEFING_DISPLAY_MESSAGE).trim();

  const normalizedSource = normalizeBriefSource(rawText || '');

  const titleCandidates: string[] = [
    normalizedSource.title,
    extractPayloadTitle(normalizedSource.structuredData),
    ...extractPayloadTitleCandidatesFromText(normalizedSource.answer),
    ...extractPayloadTitleCandidatesFromText(normalizedSource.message),
    ...extractPayloadTitleCandidatesFromText(normalizedSource.summary),
    extractHeadingFromText(normalizedSource.answer || normalizedSource.message),
    extractHeadingFromText(normalizedSource.summary),
  ];

  const title = titleCandidates
    .map((candidate) => normalizeLineForBrief(candidate))
    .find((candidate) => isMeaningfulMessage(candidate))
    || fallbackTitle;

  const messageCandidates: string[] = [];

  if (normalizedSource.answer) {
    messageCandidates.push(...collectCandidatesFromText(normalizedSource.answer));
  }

  if (normalizedSource.structuredData) {
    messageCandidates.push(...collectStructuredDataCandidates(normalizedSource.structuredData));
  }

  if (normalizedSource.message) {
    messageCandidates.push(...collectCandidatesFromText(normalizedSource.message));
  }

  if (normalizedSource.summary) {
    messageCandidates.push(...collectCandidatesFromText(normalizedSource.summary));
  }

  const message = messageCandidates
    .map((candidate) => normalizeLineForBrief(candidate))
    .find(isMeaningfulMessage) || fallbackMessage;

  const fallback = isMeaningfulMessage(normalizeLineForBrief(message))
    ? normalizeLineForBrief(message)
    : fallbackMessage;

  return {
    title,
    message: fallback,
    displayText: fallback,
  };
};

export const normalizeCoachBriefing = (
  rawText: string | RawAiBriefing,
  options: NormalizeCoachBriefingOptions = {},
): NormalizedAiBriefing => {
  const normalizedOptions: ParseAiBriefingOptions = {
    ...DEFAULT_COACH_BRIEFING_PARSE_OPTIONS,
    ...options,
  };

  const source = rawText == null ? '' : rawText;
  return parseAiBriefing(source, normalizedOptions);
};

const COACH_ANALYSIS_FOCUS_LABELS: Record<string, string> = {
  recent_form: '최근 전력',
  bullpen: '불펜 상태',
  starter: '선발 투수',
  matchup: '상대 전적',
  batting: '타격 생산성',
};

export const getCoachAnalysisFocusSectionNotice = (
  missingFocusSections?: string[] | null,
): string | null => {
  const labels = Array.isArray(missingFocusSections)
    ? Array.from(new Set(
      missingFocusSections
        .filter((focus): focus is string => typeof focus === 'string' && focus.length > 0)
        .map((focus) => COACH_ANALYSIS_FOCUS_LABELS[focus] || focus),
    ))
    : [];

  if (labels.length === 0) {
    return null;
  }

  if (labels.length === 1) {
    return `${labels[0]} 섹션은 확인된 정보 범위로 축약되었습니다.`;
  }

  return `${labels.join(', ')} 섹션은 확인된 정보 범위로 축약되었습니다.`;
};

export const getCoachGenerationModeNotice = (
  generationMode?: string | null,
  dataQuality?: string | null,
): string | null => {
  void generationMode;
  void dataQuality;
  return null;
};
