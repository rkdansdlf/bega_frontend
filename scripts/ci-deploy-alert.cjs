'use strict';

/**
 * Cloudflare 배포 실패 알림.
 *
 * 2026-11-05 ~ 11-28 동안 배포가 9번 연속 실패했지만 아무도 알아채지 못했다. GitHub Actions 의 기본
 * 실패 메일은 push 한 사람에게만 가고 쉽게 묻힌다. 그래서 배포가 실패하면 저장소에 이슈를 하나 열어
 * 저장소 구독자 모두에게 알리고, 다음 배포가 성공하면 그 이슈를 닫는다. 외부 서비스(Slack 등)는 쓰지 않는다.
 *
 * 이슈 본문에는 로그 내용을 넣지 않는다(링크, 커밋, 실패한 잡·단계 이름만). 로그의 민감한 값이 이슈로
 * 새지 않게 하고, 커밋 메시지나 사용자 입력이 마크다운·멘션으로 해석되지 않게 하기 위해서다.
 */

const LABEL = 'deploy-failure';
const LABEL_COLOR = 'b60205';
const LABEL_DESCRIPTION = 'Cloudflare 운영 배포 실패 자동 알림';
const TITLE = '[자동] Cloudflare 배포 실패';

const isStatus = (error, ...statuses) => statuses.includes(error?.status);

const runUrl = (context) => `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
const commitUrl = (context) => `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/commit/${context.sha}`;
const isDrill = (context) => String(context.payload?.inputs?.alert_drill) === 'true';

const ensureLabel = async (github, { owner, repo }) => {
  try {
    await github.rest.issues.getLabel({ owner, repo, name: LABEL });
  } catch (error) {
    if (!isStatus(error, 404)) throw error;
    await github.rest.issues.createLabel({
      owner, repo, name: LABEL, color: LABEL_COLOR, description: LABEL_DESCRIPTION,
    });
  }
};

const findOpenAlerts = async (github, { owner, repo }) => {
  const { data } = await github.rest.issues.listForRepo({
    owner, repo, state: 'open', labels: LABEL, per_page: 20,
  });
  // 이슈 목록 API 는 PR 도 돌려준다. 같은 라벨이 달린 다른 이슈와도 섞이지 않게 제목까지 확인한다.
  return data.filter((item) => !item.pull_request && item.title === TITLE);
};

/** 실패한 잡과 단계의 "이름"만 모은다. API 를 못 읽어도 알림 자체는 보내야 하므로 실패하면 빈 배열. */
const collectFailures = async (github, { owner, repo, runId }) => {
  try {
    const { data } = await github.rest.actions.listJobsForWorkflowRun({
      owner, repo, run_id: runId, per_page: 50,
    });
    return data.jobs
      .filter((job) => job.conclusion === 'failure')
      .map((job) => ({
        name: job.name,
        steps: (job.steps || []).filter((step) => step.conclusion === 'failure').map((step) => step.name),
      }));
  } catch {
    return [];
  }
};

const describeFailures = (failures) => {
  if (failures.length === 0) return '- 실패한 잡: 목록을 읽지 못했습니다. 실행 링크에서 확인하세요.';
  return [
    '- 실패한 잡:',
    ...failures.map((job) => `  - ${job.name}${job.steps.length ? ` → 단계: ${job.steps.join(', ')}` : ''}`),
  ].join('\n');
};

const summaryLines = (context, failures, now) => [
  `- 실행: ${runUrl(context)}`,
  `- 커밋: [\`${context.sha.slice(0, 7)}\`](${commitUrl(context)})`,
  `- 이벤트: ${context.eventName}`,
  `- 시각(UTC): ${now.toISOString()}`,
  describeFailures(failures),
];

const buildIssueBody = (context, failures, now) => [
  isDrill(context)
    ? '> 이 알림은 **훈련 실행**(`alert_drill`)으로 일부러 만든 것입니다. 실제 장애가 아니며 배포는 수행되지 않았습니다.\n'
    : '',
  'Cloudflare 운영 배포가 실패해서 **사이트에 새 변경이 반영되지 않았습니다.**',
  '',
  ...summaryLines(context, failures, now),
  '',
  '### 원인 확인',
  '1. 위 실행 링크에서 실패한 단계를 엽니다.',
  '2. `Run strict SEO gate` 단계의 `stadium API unavailable` 이면 빌드가 구장 API 에서 응답을 받지 못한 것입니다. '
    + '메시지에 `timeout`(무응답), `HTTP 4xx/5xx`(오류 응답), `network error [코드]`(DNS·연결 거부 등) 중 무엇인지 표시됩니다.',
  '3. 원인을 해결한 뒤 Actions → **Cloudflare Production Deploy** → Run workflow 에서 `dry_run=true` 로 먼저 검증하고, '
    + '통과하면 `dry_run=false` 로 배포합니다.',
  '',
  '이 이슈는 자동으로 만들어졌습니다. 이후 실패는 이 이슈에 댓글로 쌓이고, 배포가 성공하면 자동으로 닫힙니다.',
].filter((line, index) => !(index === 0 && line === '')).join('\n');

const buildCommentBody = (context, failures, now) => [
  isDrill(context) ? '훈련 실행으로 다시 실패했습니다(실제 장애 아님).' : '배포가 **다시 실패했습니다.**',
  '',
  ...summaryLines(context, failures, now),
].join('\n');

/** 배포 실패 시 호출: 열린 알림이 없으면 이슈를 만들고, 있으면 댓글을 추가한다. */
const reportDeployFailure = async ({ github, context, core, now = new Date() }) => {
  const { owner, repo } = context.repo;
  try {
    await ensureLabel(github, { owner, repo });
    const failures = await collectFailures(github, { owner, repo, runId: context.runId });
    const [existing] = await findOpenAlerts(github, { owner, repo });

    if (existing) {
      await github.rest.issues.createComment({
        owner, repo, issue_number: existing.number, body: buildCommentBody(context, failures, now),
      });
      return { action: 'commented', number: existing.number };
    }

    const { data } = await github.rest.issues.create({
      owner, repo, title: TITLE, labels: [LABEL], body: buildIssueBody(context, failures, now),
    });
    return { action: 'created', number: data.number };
  } catch (error) {
    // 저장소에서 이슈가 꺼져 있거나(410) 권한이 없는(403/404) 경우. 알림 실패가 배포 결과를 바꾸면 안 된다.
    if (isStatus(error, 403, 404, 410)) {
      core?.warning?.(`배포 실패 알림 이슈를 만들 수 없습니다(HTTP ${error.status}). 저장소의 Issues 설정과 권한을 확인하세요.`);
      return { action: 'skipped', reason: `HTTP ${error.status}` };
    }
    throw error;
  }
};

/** 배포 성공 시 호출: 열려 있는 알림 이슈를 모두 닫는다. */
const resolveDeployAlert = async ({ github, context, core }) => {
  const { owner, repo } = context.repo;
  try {
    const open = await findOpenAlerts(github, { owner, repo });
    for (const issue of open) {
      await github.rest.issues.createComment({
        owner, repo, issue_number: issue.number,
        body: `배포가 성공해서 자동으로 닫습니다.\n\n- 실행: ${runUrl(context)}\n- 커밋: [\`${context.sha.slice(0, 7)}\`](${commitUrl(context)})`,
      });
      await github.rest.issues.update({
        owner, repo, issue_number: issue.number, state: 'closed', state_reason: 'completed',
      });
    }
    return { closed: open.length };
  } catch (error) {
    if (isStatus(error, 403, 404, 410)) {
      core?.warning?.(`배포 실패 알림 이슈를 닫을 수 없습니다(HTTP ${error.status}).`);
      return { closed: 0, skipped: true };
    }
    throw error;
  }
};

module.exports = { LABEL, TITLE, reportDeployFailure, resolveDeployAlert };
