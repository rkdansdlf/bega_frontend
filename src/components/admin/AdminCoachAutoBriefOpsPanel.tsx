import type { FocusEvent } from 'react';

import type {
  AdminCoachAutoBriefOpsHealth,
  AdminCoachAutoBriefOpsWindow,
} from '../../types/admin';
import { Button } from '../ui/button';
import { AdminBadge, AdminStatusBadge, adminNativeSelectClassName } from './AdminPanelPrimitives';
import {
  AdminAlertTriangleIcon,
  AdminClipboardIcon,
  AdminRefreshIcon,
} from './AdminDetailIcons';
import { AdminCalendarIcon } from './AdminPanelIcons';

interface AdminCoachAutoBriefOpsPanelProps {
  health: AdminCoachAutoBriefOpsHealth | null;
  loading: boolean;
  error: string | null;
  selectedWindow: AdminCoachAutoBriefOpsWindow;
  startDate: string;
  endDate: string;
  commandCopyState: 'idle' | 'done' | 'error';
  onWindowChange: (value: AdminCoachAutoBriefOpsWindow) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onRefresh: () => void | Promise<void>;
  onApplyCustomWindow: () => void | Promise<void>;
  onCopyCommand: () => void | Promise<void>;
}

const formatCount = (value?: number) => value ?? '—';

const summaryLabels = {
  unresolved: <>Unre<wbr />solved</>,
  failedLocked: <>FAILED_<wbr />LOCKED</>,
  pendingWait: <>PENDING_<wbr />WAIT</>,
  insufficient: <>Insuf<wbr />ficient</>,
};

const handleHealthControlFocus = (event: FocusEvent<HTMLDivElement>) => {
  const target = event.target as HTMLElement;
  if (!event.currentTarget.contains(target) || !target.matches('[data-testid="admin-ai-auto-brief-refresh"],[data-testid="admin-ai-auto-brief-window-trigger"],[data-testid="admin-ai-auto-brief-start-date"],[data-testid="admin-ai-auto-brief-end-date"],[data-testid="admin-ai-auto-brief-apply-custom"]')) return;
  requestAnimationFrame(() => {
    const doc = target.ownerDocument;
    if (doc.activeElement !== target || !target.isConnected) return;
    const rect = target.getBoundingClientRect();
    const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!hit || (hit !== target && !target.contains(hit))) {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
  });
};

const cacheStateTone = (cacheState: string): string => {
  const normalized = cacheState.toUpperCase();
  if (normalized === 'FAILED_LOCKED') {
    return 'border-red-500/30 bg-red-500/10 text-red-200';
  }
  if (normalized === 'PENDING_WAIT' || normalized === 'PENDING') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
  }
  if (normalized === 'FAILED') {
    return 'border-orange-500/30 bg-orange-500/10 text-orange-200';
  }
  if (normalized === 'MISSING' || normalized === 'UNAVAILABLE') {
    return 'border-slate-600 bg-slate-800 text-slate-200';
  }
  return 'border-slate-600 bg-slate-800 text-slate-200';
};

const qualityTone = (dataQuality: string): string => {
  const normalized = dataQuality.toLowerCase();
  if (normalized === 'grounded') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200';
  }
  if (normalized === 'partial') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
  }
  if (normalized === 'insufficient') {
    return 'border-red-500/30 bg-red-500/10 text-red-200';
  }
  return 'border-slate-600 bg-slate-800 text-slate-200';
};

export function AdminCoachAutoBriefOpsPanel({
  health,
  loading,
  error,
  selectedWindow,
  startDate,
  endDate,
  commandCopyState,
  onWindowChange,
  onStartDateChange,
  onEndDateChange,
  onRefresh,
  onApplyCustomWindow,
  onCopyCommand,
}: AdminCoachAutoBriefOpsPanelProps) {
  const summary = health?.summary;
  const gate = health?.gate;
  const latestReport = health?.latest_report;
  const gateFailures = gate?.checks.failed ?? [];
  const gateWarnings = gate?.checks.warnings ?? [];
  const gateVerdict = gate?.verdict ?? '—';
  const failedLockedCount = gate?.failed_locked_count ?? summary?.cache_state_breakdown?.FAILED_LOCKED;
  const pendingWaitCount = gate?.pending_wait_count ?? summary?.cache_state_breakdown?.PENDING_WAIT;
  const insufficientCount = gate?.insufficient_count ?? summary?.data_quality_breakdown?.insufficient;
  const gateThresholds = gate?.thresholds;

  return (
    <div
      data-testid="admin-coach-auto-brief-ops-panel"
      aria-busy={loading}
      onFocusCapture={handleHealthControlFocus}
      className="admin-ai-health-window-panel min-w-0 overflow-hidden rounded-2xl border border-amber-500/20 bg-slate-900/90 px-[clamp(12px,4vw,20px)] py-5 shadow-sm"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
            <AdminAlertTriangleIcon className="h-5 w-5 text-amber-300" />
            Coach Auto Brief Ops
          </h3>
          <p className="mt-1 text-caption text-slate-400">
            unresolved cache, quality 상태, 최근 prewarm report를 한 번에 확인합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onRefresh}
          data-testid="admin-ai-auto-brief-refresh"
          aria-label="운영 상태 새로고침"
          title="운영 상태 새로고침"
          disabled={loading}
            className="min-h-11 max-w-full whitespace-normal text-slate-300 hover:bg-amber-500/10 hover:text-amber-200"
        >
          <AdminRefreshIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <div className="mt-5 space-y-4">
        <div className="admin-ai-health-controls grid min-w-0 gap-3 md:grid-cols-[180px_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor="admin-ai-auto-brief-window" className="text-caption text-slate-400">조회 window</label>
            <select
              id="admin-ai-auto-brief-window"
              data-testid="admin-ai-auto-brief-window-trigger"
              value={selectedWindow}
              onChange={(event) => onWindowChange(event.target.value as AdminCoachAutoBriefOpsWindow)}
              className={adminNativeSelectClassName}
            >
              <option value="today">today</option>
              <option value="tomorrow">tomorrow</option>
              <option value="custom">custom</option>
            </select>
            <p data-testid="admin-ai-auto-brief-window-value" aria-hidden="true" className="admin-ai-health-current-value text-caption text-slate-400">
              현재 선택: {selectedWindow}
            </p>
          </div>

          {selectedWindow === 'custom' ? (
            <div className="admin-ai-health-date-grid grid min-w-0 gap-3 md:grid-cols-[1fr_1fr_auto]">
              <label htmlFor="admin-ai-auto-brief-start-date" className="grid min-w-0 gap-1.5 text-caption text-slate-400">
                시작일
                <input
                  id="admin-ai-auto-brief-start-date"
                  data-testid="admin-ai-auto-brief-start-date"
                  type="date"
                  value={startDate}
                  onChange={(event) => onStartDateChange(event.target.value)}
                  className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-caption text-slate-200 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                <span data-testid="admin-ai-auto-brief-start-date-value" aria-hidden="true" className="admin-ai-health-current-value">
                  {startDate || '날짜 미선택'}
                </span>
              </label>
              <label htmlFor="admin-ai-auto-brief-end-date" className="grid min-w-0 gap-1.5 text-caption text-slate-400">
                종료일
                <input
                  id="admin-ai-auto-brief-end-date"
                  data-testid="admin-ai-auto-brief-end-date"
                  type="date"
                  value={endDate}
                  onChange={(event) => onEndDateChange(event.target.value)}
                  className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-caption text-slate-200 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                <span data-testid="admin-ai-auto-brief-end-date-value" aria-hidden="true" className="admin-ai-health-current-value">
                  {endDate || '날짜 미선택'}
                </span>
              </label>
              <div className="flex items-end">
                <Button
                  type="button"
                  onClick={onApplyCustomWindow}
                  data-testid="admin-ai-auto-brief-apply-custom"
                  disabled={loading || !startDate || !endDate}
                  className="w-full bg-amber-500 text-slate-950 hover:bg-amber-400"
                >
                  적용
                </Button>
              </div>
            </div>
          ) : (
            <div className="admin-ai-health-window-summary flex min-w-0 items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-caption text-slate-400">
              <AdminCalendarIcon className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {health?.date_window ?? '선택된 window를 불러오는 중입니다.'}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div
            data-testid="admin-ai-auto-brief-error"
            role="alert"
            className="min-w-0 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-caption text-red-200 [overflow-wrap:anywhere]"
          >
            {error}
          </div>
        )}

        <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/70 p-[clamp(12px,3vw,16px)]">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-white">Default Gate</h4>
            <AdminStatusBadge status={gateVerdict} />
            <AdminBadge className="border-slate-700 bg-slate-900 text-slate-300">
              unresolved≤{gateThresholds?.max_unresolved ?? '-'}
            </AdminBadge>
            <AdminBadge className="border-slate-700 bg-slate-900 text-slate-300">
              failed_locked≤{gateThresholds?.max_failed_locked ?? '-'}
            </AdminBadge>
            <AdminBadge className="border-slate-700 bg-slate-900 text-slate-300">
              pending_wait≤{gateThresholds?.max_pending_wait ?? '-'}
            </AdminBadge>
            <AdminBadge className="border-slate-700 bg-slate-900 text-slate-300">
              insufficient≤{gateThresholds?.max_insufficient_ratio?.toFixed(2) ?? '-'}
            </AdminBadge>
          </div>
          <p
            data-testid="admin-ai-auto-brief-gate-explanation"
            className="mt-2 text-caption text-slate-500 lg:pr-[5.75rem]"
          >
            AI ops health 응답이 계산한 기본 운영 gate 결과입니다. wrapper와 admin 패널이 같은 threshold와 verdict를 공유합니다.
          </p>
          {gate && (
            <p className="mt-2 text-caption text-slate-500">
              insufficient ratio {gate.insufficient_ratio.toFixed(3)} · selected minimum {gate.thresholds.min_selected_targets}
            </p>
          )}
          {!gate && (
            <p className="mt-3 text-caption text-amber-200">
              서버 gate 정보가 아직 없어 verdict를 확정할 수 없습니다.
            </p>
          )}
          {gateFailures.length > 0 && (
            <div className="mt-3 min-w-0 space-y-1 text-caption text-red-200 [overflow-wrap:anywhere]">
              {gateFailures.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          )}
          {gateFailures.length === 0 && gateWarnings.length > 0 && (
            <div className="mt-3 min-w-0 space-y-1 text-caption text-amber-200 [overflow-wrap:anywhere]">
              {gateWarnings.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          )}
          {gate && gateFailures.length === 0 && gateWarnings.length === 0 && (
            <p className="mt-3 text-caption text-emerald-200">
              현재 window는 기본 운영 gate 기준을 만족합니다.
            </p>
          )}
        </div>

        <div
          data-testid="admin-ai-auto-brief-summary-grid"
          className="grid min-w-0 gap-3"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))' }}
        >
          <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/70 p-[clamp(12px,3vw,16px)]">
            <p className="min-w-0 break-normal text-caption uppercase tracking-wide text-slate-500">{summaryLabels.unresolved}</p>
            <p data-testid="admin-ai-auto-brief-count-unresolved" className="mt-3 min-w-0 break-all text-2xl font-semibold text-amber-200">
              {formatCount(summary?.unresolved_count)}
            </p>
            <p className="mt-2 min-w-0 text-caption text-slate-500 [overflow-wrap:anywhere]">
              selected <span data-testid="admin-ai-auto-brief-count-selected">{formatCount(summary?.selected_target_count)}</span>
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/70 p-[clamp(12px,3vw,16px)]">
            <p className="min-w-0 break-normal text-caption uppercase tracking-wide text-slate-500">{summaryLabels.failedLocked}</p>
            <p data-testid="admin-ai-auto-brief-count-failed-locked" className="mt-3 min-w-0 break-all text-2xl font-semibold text-red-200">{formatCount(failedLockedCount)}</p>
            <p className="mt-2 min-w-0 text-caption text-slate-500 [overflow-wrap:anywhere]">운영 재예열 필요</p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/70 p-[clamp(12px,3vw,16px)]">
            <p className="min-w-0 break-normal text-caption uppercase tracking-wide text-slate-500">{summaryLabels.pendingWait}</p>
            <p data-testid="admin-ai-auto-brief-count-pending-wait" className="mt-3 min-w-0 break-all text-2xl font-semibold text-amber-200">{formatCount(pendingWaitCount)}</p>
            <p className="mt-2 min-w-0 text-caption text-slate-500 [overflow-wrap:anywhere]">대기/재확인 상태</p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/70 p-[clamp(12px,3vw,16px)]">
            <p className="min-w-0 break-normal text-caption uppercase tracking-wide text-slate-500">{summaryLabels.insufficient}</p>
            <p data-testid="admin-ai-auto-brief-count-insufficient" className="mt-3 min-w-0 break-all text-2xl font-semibold text-red-200">{formatCount(insufficientCount)}</p>
            <p className="mt-2 min-w-0 text-caption text-slate-500 [overflow-wrap:anywhere]">근거 부족 브리핑</p>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div
            data-testid="admin-ai-auto-brief-command-card"
            className="min-w-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70 p-4"
          >
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="font-semibold text-white">권장 prewarm 명령</h4>
                <p className="mt-1 text-caption text-slate-500">
                  unresolved 우선 예열용 기본 명령입니다.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={onCopyCommand}
                data-testid="admin-ai-auto-brief-copy-command"
                disabled={!health?.recommended_command}
                className="!min-h-11 text-slate-300 hover:bg-amber-500/10 hover:text-amber-200"
              >
                <AdminClipboardIcon className="mr-2 h-4 w-4" />
                {commandCopyState === 'done' ? '복사됨' : commandCopyState === 'error' ? '복사 실패' : '명령 복사'}
              </Button>
            </div>
            <pre
              data-testid="admin-ai-auto-brief-command"
              className="mt-4 min-w-0 max-w-full overflow-hidden whitespace-pre-wrap break-all rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-caption leading-6 text-slate-300"
            >
              {health?.recommended_command ?? 'health 응답을 불러오면 권장 명령이 표시됩니다.'}
            </pre>
            <p
              data-testid="admin-ai-auto-brief-runbook-row"
              className="mt-3 min-w-0 overflow-hidden text-caption text-slate-500"
            >
              runbook: <span data-testid="admin-ai-auto-brief-runbook" className="block max-w-full break-all font-mono text-slate-300">{health?.runbook_path ?? 'task/operations/coach-auto-brief-prewarm-runbook.md'}</span>
            </p>
          </div>

          <div
            data-testid="admin-ai-auto-brief-report-card"
            className="min-w-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70 p-4"
          >
            <h4 className="font-semibold text-white">최신 report</h4>
            {latestReport ? (
              <div
                data-testid="admin-ai-auto-brief-report-content"
                className="mt-4 min-w-0 space-y-3 text-caption text-slate-300 [overflow-wrap:anywhere]"
              >
                <p className="break-all font-mono text-caption text-slate-400">{latestReport.path}</p>
                <p>finished: {latestReport.run_finished_at ?? '-'}</p>
                <p>date window: {latestReport.date_window ?? '-'}</p>
                <div className="flex flex-wrap gap-2">
                  <AdminBadge className="border-sky-500/30 bg-sky-500/10 text-sky-200">
                    completed {latestReport.completed_count}
                  </AdminBadge>
                  <AdminBadge className="border-amber-500/30 bg-amber-500/10 text-amber-200">
                    unresolved {latestReport.unresolved_count}
                  </AdminBadge>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-caption text-slate-500">
                저장된 auto_brief report가 아직 없습니다.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center gap-2 text-white">
            <AdminAlertTriangleIcon className="h-4 w-4 text-amber-300" />
            <h4 className="font-semibold">최근 unresolved 경기</h4>
          </div>
          {health && health.unresolved_targets.length > 0 ? (
            <div
              data-testid="admin-ai-auto-brief-unresolved-list"
              style={{ maxHeight: '60dvh' }}
              className="mt-4 min-w-0 space-y-3 overflow-y-auto overscroll-contain pr-1"
            >
              {health?.unresolved_targets.map((item) => (
                <div
                  key={item.cache_key}
                  data-testid={`admin-ai-auto-brief-unresolved-${item.game_id}`}
                  className="min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 p-4 [overflow-wrap:anywhere]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminBadge className={cacheStateTone(item.cache_state)}>
                      {item.cache_state}
                    </AdminBadge>
                    <AdminBadge className={qualityTone(item.data_quality)}>
                      {item.data_quality}
                    </AdminBadge>
                    <span className="text-caption text-slate-500">
                      {item.game_date} {item.away_team_id}@{item.home_team_id}
                    </span>
                  </div>
                  <p className="mt-3 text-caption font-semibold text-white">
                    {item.headline || `${item.away_team_id} vs ${item.home_team_id}`}
                  </p>
                  <p className="mt-2 text-caption text-slate-400">
                    {item.reason ?? '상세 사유 없음'} · {item.stage_label} · {item.game_status_bucket}
                  </p>
                  <p className="mt-2 break-all font-mono text-caption text-slate-500">
                    {item.cache_key}
                  </p>
                </div>
              ))}
            </div>
          ) : health ? (
            <div
              data-testid="admin-ai-auto-brief-unresolved-empty"
              className="mt-4 min-w-0 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-caption text-emerald-200 [overflow-wrap:anywhere]"
            >
              현재 window 기준 unresolved 대상이 없습니다.
            </div>
          ) : loading ? (
            <div
              data-testid="admin-ai-auto-brief-unresolved-loading"
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="mt-4 min-w-0 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-caption text-slate-300 [overflow-wrap:anywhere]"
            >
              현재 window의 unresolved 대상을 확인하고 있습니다.
            </div>
          ) : error ? (
            <div
              data-testid="admin-ai-auto-brief-unresolved-error"
              role="status"
              aria-live="polite"
              className="mt-4 min-w-0 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-caption text-red-200 [overflow-wrap:anywhere]"
            >
              조회 실패로 현재 unresolved 대상 상태를 확인할 수 없습니다.
            </div>
          ) : (
            <div
              data-testid="admin-ai-auto-brief-unresolved-unknown"
              role="status"
              className="mt-4 min-w-0 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-caption text-slate-300 [overflow-wrap:anywhere]"
            >
              운영 상태를 확인할 수 없습니다.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
