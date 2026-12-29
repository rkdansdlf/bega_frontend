import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CoachAnalysisData } from '../api/coach';
import { buildCoachFollowUpPrompts } from './coachFollowUpPrompt';
import {
  CHATBOT_OPEN_REQUEST_EVENT,
  CHATBOT_PROMPT_REQUEST_EVENT,
  consumePendingChatbotDraftPrompt,
  consumePendingChatbotOpenRequest,
  requestChatbotOpenWithPrompt,
} from './chatbotLauncher';

const makeAnalysisData = (overrides: Partial<CoachAnalysisData> = {}): CoachAnalysisData => ({
  dashboard: {
    headline: '선발 이닝 소화력에서 LG가 우세',
    context: '최근 5경기 기준',
    sentiment: 'positive',
    stats: [],
  },
  metrics: [
    {
      category: '투수',
      name: '불펜 평균자책점',
      value: '3.12',
      description: '안정적',
      risk_level: 2,
      trend: 'up',
    },
  ],
  detailed_analysis: '',
  coach_note: '',
  analysis_summary: '',
  verdict: 'LG 우세',
  strengths: [],
  weaknesses: [],
  risks: [
    {
      area: '7회 이후 불펜 과부하',
      level: 1,
      description: '연투 피로 누적',
    },
  ],
  why_it_matters: [],
  swing_factors: [],
  watch_points: [],
  uncertainty: [],
  ...overrides,
});

describe('coachFollowUpPrompt', () => {
  it('builds 3 preview follow-up prompts including top risk when risks exist', () => {
    const prompts = buildCoachFollowUpPrompts({
      analysisData: makeAnalysisData(),
      awayTeamName: '두산',
      homeTeamName: 'LG',
      isReviewMode: false,
    });

    assert.equal(prompts.length, 3);
    assert.ok(prompts[0].prompt.includes('두산 vs LG 경기 프리뷰'));
    assert.ok(prompts[0].prompt.includes('선발 이닝 소화력에서 LG가 우세'));
    assert.equal(prompts[1].id, 'risk-deep-dive');
    assert.ok(prompts[1].prompt.includes('7회 이후 불펜 과부하'));
    assert.equal(prompts[2].label, '상대 전적·핵심 매치업');
  });

  it('falls back to top metric when risks are empty in review mode', () => {
    const prompts = buildCoachFollowUpPrompts({
      analysisData: makeAnalysisData({ risks: [] }),
      awayTeamName: 'KIA',
      homeTeamName: '삼성',
      isReviewMode: true,
    });

    assert.equal(prompts.length, 3);
    assert.ok(prompts[0].prompt.includes('KIA vs 삼성 경기 리뷰'));
    assert.equal(prompts[1].id, 'metric-deep-dive');
    assert.ok(prompts[1].prompt.includes('불펜 평균자책점'));
    assert.equal(prompts[2].label, '승부처·핵심 선수 복기');
  });
});

describe('chatbotLauncher prompt handoff', () => {
  it('opens chatbot and stores a consumable draft prompt', () => {
    const target = new EventTarget();
    const receivedEvents: string[] = [];
    target.addEventListener(CHATBOT_OPEN_REQUEST_EVENT, () => receivedEvents.push('open'));
    target.addEventListener(CHATBOT_PROMPT_REQUEST_EVENT, () => receivedEvents.push('prompt'));

    requestChatbotOpenWithPrompt('  LG vs 두산 핵심 매치업 알려줘  ', target, '/prediction', 1000, null);

    assert.deepEqual(receivedEvents, ['open', 'prompt']);
    assert.equal(consumePendingChatbotOpenRequest(target, '/prediction', 1500), true);
    assert.equal(consumePendingChatbotDraftPrompt(target, 1500), 'LG vs 두산 핵심 매치업 알려줘');
    assert.equal(consumePendingChatbotDraftPrompt(target, 1600), null);
  });
});
