import { privatePost } from './privateClient';

export type ModerationAction = 'ALLOW' | 'BLOCK';
export type ModerationDecisionSource = 'RULE' | 'MODEL' | 'FALLBACK';
export type ModerationRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface AiModerationResult {
  category: string;
  reason: string;
  action: ModerationAction;
  decisionSource: ModerationDecisionSource;
  riskLevel: ModerationRiskLevel;
}

export const checkCheerPostSafety = async (
  content: string,
): Promise<AiModerationResult> =>
  privatePost<AiModerationResult, { content: string }>(
    '/ai/moderation/safety-check',
    { content },
  );

export const triageAdminReportSafety = async (
  content: string,
): Promise<AiModerationResult> =>
  privatePost<AiModerationResult, { content: string }>(
    '/ai/moderation/triage',
    { content },
  );
