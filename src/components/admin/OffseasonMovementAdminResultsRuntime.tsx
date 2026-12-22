import { AdminBadge } from './AdminPanelPrimitives';
import { TEAM_DATA } from '../../constants/teams';
import type { AdminOffseasonMovement } from '../../types/admin';
import { formatDate } from '../../utils/formatters';
import { sanitizeExternalUrl } from '../../utils/safeExternalUrl';
import { AdminEditIcon, AdminLinkIcon } from './AdminDetailIcons';
import TeamLogo from '../common/TeamLogo';
import { Button } from '../ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import {
  AdminCalendarIcon,
  AdminTrashIcon,
} from './AdminPanelIcons';

type CsvImportReport = {
  fileName: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  errors: string[];
};

type QualityOption = {
  value: string;
  label: string;
  hint: string;
};

const adminFieldLabelClassName =
  'text-caption font-semibold text-slate-400';

const adminOffseasonResultsInteractionStyle = `
[data-testid^="admin-offseason-source-"],
[data-testid^="admin-offseason-edit-"],
[data-testid^="admin-offseason-delete-"] {
  transition: color 150ms ease, background-color 150ms ease, transform 150ms ease;
}
[data-testid^="admin-offseason-source-"]:active {
  color: rgb(224 242 254);
  transform: scale(0.98);
}
[data-testid^="admin-offseason-edit-"]:active {
  background-color: rgb(16 185 129 / 0.2);
  transform: scale(0.98);
}
[data-testid^="admin-offseason-delete-"]:active {
  background-color: rgb(239 68 68 / 0.2);
  transform: scale(0.98);
}
`;

const getSectionBadgeClass = (section: string) => {
  if (section.includes('FA')) {
    return 'bg-sky-500/20 text-sky-300 border-0';
  }
  if (section.includes('트레이드')) {
    return 'bg-orange-500/20 text-orange-300 border-0';
  }
  if (section.includes('외국인')) {
    return 'bg-amber-500/20 text-amber-300 border-0';
  }
  if (section.includes('방출') || section.includes('웨이버')) {
    return 'bg-slate-700 text-slate-200 border-0';
  }
  if (section.includes('군')) {
    return 'bg-emerald-500/20 text-emerald-300 border-0';
  }

  return 'bg-slate-700 text-slate-200 border-0';
};

const hasTextValue = (value?: string | null) => Boolean(value?.trim());

const hasStructuredValue = (movement: AdminOffseasonMovement) =>
  Boolean(
    movement.contractTerm?.trim()
      || movement.contractValue?.trim()
      || movement.optionDetails?.trim()
      || movement.counterpartyTeam?.trim()
      || movement.counterpartyDetails?.trim(),
  );

const hasSourceValue = (movement: AdminOffseasonMovement) =>
  Boolean(movement.sourceLabel?.trim() || movement.sourceUrl?.trim());

const formatDateTimeLabel = (value?: string | null) => {
  if (!value) {
    return '-';
  }

  const normalized = value.includes('T') ? value : `${value}T00:00`;
  const [datePart, timePart = ''] = normalized.split('T');

  if (!timePart) {
    return formatDate(datePart);
  }

  return `${formatDate(datePart)} ${timePart.slice(0, 5)}`;
};

export interface OffseasonMovementAdminResultsRuntimeProps {
  csvReport: CsvImportReport | null;
  movements: AdminOffseasonMovement[];
  filteredMovements: AdminOffseasonMovement[];
  loading: boolean;
  listError?: string | null;
  activeQualityOption: QualityOption;
  onOpenEditDialog: (movement: AdminOffseasonMovement) => void;
  onDeleteTargetChange: (movement: AdminOffseasonMovement | null) => void;
}

export default function OffseasonMovementAdminResultsRuntime({
  csvReport,
  movements,
  filteredMovements,
  loading,
  listError = null,
  activeQualityOption,
  onOpenEditDialog,
  onDeleteTargetChange,
}: OffseasonMovementAdminResultsRuntimeProps) {
  return (
    <div
      data-testid="admin-offseason-results-runtime"
      className="min-w-0 max-w-full space-y-4"
    >
      <style>{adminOffseasonResultsInteractionStyle}</style>
      {csvReport && (
        <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div>
              <p title={csvReport.fileName} className="max-w-full truncate text-caption font-semibold text-sky-200">{csvReport.fileName} 업로드 결과</p>
              <p className="mt-1 text-caption text-slate-300">
                총 {csvReport.totalRows}행 중 등록 {csvReport.createdCount}건, 수정 {csvReport.updatedCount}건,
                실패 {csvReport.failedCount}건
              </p>
            </div>
            <AdminBadge className="border-0 bg-sky-500/15 text-sky-200">CSV Import</AdminBadge>
          </div>
          {csvReport.errors.length > 0 && (
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <p className={adminFieldLabelClassName}>실패 행</p>
              <div className="mt-2 space-y-1 text-caption text-slate-300">
                {csvReport.errors.slice(0, 5).map((message) => (
                  <p key={message} title={message} className="line-clamp-2 [overflow-wrap:anywhere]">{message}</p>
                ))}
                {csvReport.errors.length > 5 && (
                <p className="text-caption text-slate-400">추가 실패 {csvReport.errors.length - 5}건은 같은 파일을 수정한 뒤 다시 업로드하면 됩니다.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div role="status" aria-live="polite" aria-busy="true" className="flex min-w-0 flex-col items-center justify-center gap-3 px-2 py-16 text-center text-slate-400 sm:flex-row">
          <div className="h-8 w-8 shrink-0 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent motion-reduce:animate-none" />
          <span className="min-w-0 break-keep [overflow-wrap:anywhere]">스토브리그 이동 목록을 불러오는 중...</span>
        </div>
      ) : filteredMovements.length === 0 ? (listError ? (
        <div data-testid="admin-offseason-results-error" role="status" aria-live="polite"
          className="min-w-0 rounded-2xl border border-red-500/30 px-2 py-16 text-center text-red-300 break-keep [overflow-wrap:anywhere]">
          목록을 불러오지 못했습니다. 새로고침으로 다시 시도해 주세요.
        </div>
      ) : (
        <div
          data-testid="admin-offseason-empty-results"
          role="status"
          className="max-w-full rounded-2xl border border-slate-800 px-4 py-16 text-center text-slate-400 [overflow-wrap:anywhere]"
        >
          <AdminCalendarIcon className="mx-auto mb-3 h-12 w-12 opacity-30" />
          {movements.length === 0
            ? '조건에 맞는 스토브리그 이동이 없습니다.'
            : `${activeQualityOption.label} 조건에 맞는 누락 건이 없습니다.`}
        </div>
      )) : (
        <div data-testid="admin-offseason-results-scroll" className="max-w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-800">
          <Table aria-label="스토브리그 이동 관리 결과" className="min-w-[1120px]">
            <TableHeader>
              <TableRow className="bg-slate-800/50 border-slate-700 hover:bg-slate-800/50">
                <TableHead className="text-slate-400 font-semibold">날짜</TableHead>
                <TableHead className="text-slate-400 font-semibold">구분</TableHead>
                <TableHead className="text-slate-400 font-semibold">팀</TableHead>
                <TableHead className="text-slate-400 font-semibold">선수</TableHead>
                <TableHead className="text-slate-400 font-semibold">요약</TableHead>
                <TableHead className="text-slate-400 font-semibold">계약</TableHead>
                <TableHead className="text-slate-400 font-semibold">출처</TableHead>
                <TableHead className="text-slate-400 font-semibold">발표 시각</TableHead>
                <TableHead className="text-slate-400 font-semibold text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMovements.map((movement) => {
                const sourceUrl = sanitizeExternalUrl(movement.sourceUrl);
                return (
                  <TableRow
                    key={movement.id}
                    data-testid={`admin-offseason-row-${movement.id}`}
                    data-vqa-max-height="160"
                    className="border-slate-800 transition-colors duration-150 hover:bg-slate-800/30"
                  >
                    <TableCell className="whitespace-nowrap text-slate-300 text-caption font-semibold">{formatDate(movement.movementDate)}</TableCell>
                    <TableCell title={movement.section} className="w-[140px] max-w-[140px]">
                      <AdminBadge className={`${getSectionBadgeClass(movement.section)} max-w-full truncate`}>
                        {movement.section}
                      </AdminBadge>
                    </TableCell>
                    <TableCell className="w-[140px] max-w-[140px]">
                      <div className="flex min-w-0 items-center gap-2">
                        <TeamLogo team={TEAM_DATA[movement.teamCode]?.name || movement.teamCode} size={24} />
                        <div className="min-w-0">
                          <p title={TEAM_DATA[movement.teamCode]?.fullName || movement.teamCode} className="truncate text-caption font-semibold text-slate-100">{TEAM_DATA[movement.teamCode]?.fullName || movement.teamCode}</p>
                          <p title={movement.teamCode} className="truncate text-caption text-slate-400">{movement.teamCode}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="w-[140px] max-w-[140px]">
                      <p title={movement.playerName} className="truncate text-caption font-semibold text-slate-200">
                        {movement.playerName}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[280px]">
                      <div className="space-y-1">
                        <p title={movement.summary?.trim() || movement.details?.trim() || '요약 없음'} className="line-clamp-2 text-caption text-slate-300 [overflow-wrap:anywhere]">
                          {movement.summary?.trim() || movement.details?.trim() || '요약 없음'}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {!hasTextValue(movement.summary) && (
                            <AdminBadge className="border-0 bg-amber-500/15 text-12 text-amber-200">요약 없음</AdminBadge>
                          )}
                          {!hasTextValue(movement.details) && (
                            <AdminBadge className="border-0 bg-amber-500/15 text-12 text-amber-200">상세 메모 없음</AdminBadge>
                          )}
                          {!hasStructuredValue(movement) && (
                            <AdminBadge className="border-0 bg-amber-500/15 text-12 text-amber-200">구조화 없음</AdminBadge>
                          )}
                          {!hasSourceValue(movement) && (
                            <AdminBadge className="border-0 bg-sky-500/15 text-12 text-sky-200">출처 없음</AdminBadge>
                          )}
                        </div>
                        {movement.details?.trim() && movement.summary?.trim() && movement.details !== movement.summary && (
                        <p title={movement.details} className="line-clamp-1 text-caption text-slate-400 [overflow-wrap:anywhere]">{movement.details}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="w-[140px] max-w-[140px]">
                      <div className="space-y-1 text-caption">
                        <p title={movement.contractValue || '-'} className="truncate font-semibold text-emerald-300">{movement.contractValue || '-'}</p>
                        <p title={movement.contractTerm || movement.optionDetails || '-'} className="truncate text-slate-400">{movement.contractTerm || movement.optionDetails || '-'}</p>
                      </div>
                    </TableCell>
                    <TableCell className="w-[140px] max-w-[140px]">
                      <div className="space-y-1 text-caption">
                        <p title={movement.sourceLabel || '-'} className="truncate text-slate-200">{movement.sourceLabel || '-'}</p>
                        {sourceUrl ? (
                          <a
                            href={sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            data-testid={`admin-offseason-source-${movement.id}`}
                            data-vqa-min-touch="44"
                            aria-label={`${movement.playerName} 이동 원문 열기`}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 text-caption text-sky-300 hover:text-sky-200"
                          >
                            <AdminLinkIcon className="h-3 w-3" />
                            원문
                          </a>
                        ) : (
                        <p className="text-caption text-slate-400">링크 없음</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-caption text-slate-400">{formatDateTimeLabel(movement.announcedAt)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="iconTouch"
                          data-testid={`admin-offseason-edit-${movement.id}`}
                          data-vqa-min-touch="44"
                          aria-label={`${movement.playerName} 이동 수정`}
                          onClick={() => onOpenEditDialog(movement)}
                          className="min-h-11 min-w-11 text-slate-300 hover:bg-emerald-500/10 hover:text-emerald-300"
                        >
                          <AdminEditIcon className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconTouch"
                          data-testid={`admin-offseason-delete-${movement.id}`}
                          data-vqa-min-touch="44"
                          aria-label={`${movement.playerName} 이동 삭제`}
                          onClick={() => onDeleteTargetChange(movement)}
                          className="min-h-11 min-w-11 text-slate-400 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <AdminTrashIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
