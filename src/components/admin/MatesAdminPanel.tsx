import { useState } from 'react';
import { AdminBadge } from './AdminPanelPrimitives';
import { Button } from '../ui/button';
import PlainDialog from '../ui/plain-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { formatGameDate } from '../../utils/formatters';
import { AdminCalendarIcon, AdminTrashIcon } from './AdminPanelIcons';

interface AdminMate {
  id: number;
  title: string;
  hostName: string;
  gameDate: string;
  maxMembers: number;
  currentMembers: number;
  status: string;
}

interface MatesAdminPanelProps {
  mates: AdminMate[];
  loading?: boolean;
  error?: string | null;
  handleDeleteMate: (mateId: number) => void;
  tableClassName?: string;
}

const statusBadge: Record<string, { className: string; label: string }> = {
  pending: { className: 'bg-amber-500/20 text-amber-300 border-0', label: '모집중' },
  matched: { className: 'bg-emerald-500/20 text-emerald-300 border-0', label: '매칭완료' },
  selling: { className: 'bg-sky-500/20 text-sky-300 border-0', label: '티켓판매' },
  sold: { className: 'bg-slate-700 text-slate-300 border-0', label: '판매완료' },
  completed: { className: 'bg-slate-700 text-slate-300 border-0', label: '완료' },
};

export function MatesAdminPanel({ mates, loading = false, error = null, handleDeleteMate, tableClassName }: MatesAdminPanelProps) {
  const [pendingDeleteMate, setPendingDeleteMate] = useState<AdminMate | null>(null);

  return (
    <>
      <div
        data-testid="admin-mates-panel"
        aria-busy={loading || undefined}
        className="min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-800"
      >
        {loading && (
          <div data-testid="admin-mates-loading" role="status" aria-live="polite"
            className="flex min-h-40 min-w-0 items-center justify-center px-4 py-10 text-center text-slate-400 break-keep [overflow-wrap:anywhere]">
            메이트 조회 중
          </div>
        )}
        {error && (
          <div data-testid="admin-mates-error"
            className="flex min-h-40 min-w-0 items-center justify-center px-4 py-10 text-center text-red-300 break-keep [overflow-wrap:anywhere]">
            {error}
          </div>
        )}
        {mates.length === 0 ? (loading || error ? null : (
          <div
            data-testid="admin-mates-empty"
            role="status"
            aria-live="polite"
            className="flex min-h-40 flex-col items-center justify-center py-10 text-slate-500"
          >
            <AdminCalendarIcon className="mb-3 h-12 w-12 opacity-30" />
            메이트 모임이 없습니다.
          </div>
        )) : (
          <Table aria-label="메이트 모임 목록" className={tableClassName ?? 'min-w-[860px]'}>
          <TableHeader>
            <TableRow className="bg-slate-800/50 border-slate-700 hover:bg-slate-800/50">
              <TableHead className="text-slate-400 font-semibold">ID</TableHead>
              <TableHead className="text-slate-400 font-semibold">제목</TableHead>
              <TableHead className="text-slate-400 font-semibold">호스트</TableHead>
              <TableHead className="text-slate-400 font-semibold">경기일</TableHead>
              <TableHead className="text-slate-400 font-semibold">인원</TableHead>
              <TableHead className="text-slate-400 font-semibold">상태</TableHead>
              <TableHead className="text-slate-400 font-semibold text-right">관리</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mates.map((mate) => (
                <TableRow
                  key={mate.id}
                  data-testid={`admin-mate-row-${mate.id}`}
                  className="border-slate-800 transition-colors duration-150 hover:bg-slate-800/30"
                >
                  <TableCell className="text-slate-300 font-mono text-caption">{mate.id}</TableCell>
                  <TableCell className="text-slate-200 font-semibold">
                    <span title={mate.title} className="block max-w-[200px] truncate whitespace-nowrap">{mate.title}</span>
                  </TableCell>
                  <TableCell className="text-slate-300">
                    <span title={mate.hostName} className="block max-w-[140px] truncate whitespace-nowrap">{mate.hostName}</span>
                  </TableCell>
                  <TableCell className="text-slate-400 text-caption">{formatGameDate(mate.gameDate)}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="text-sky-400 font-semibold">{mate.currentMembers}</span>
                      <span className="text-slate-600">/</span>
                      <span className="text-slate-400">{mate.maxMembers}</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <AdminBadge className={statusBadge[mate.status]?.className || 'bg-slate-700 text-slate-300 border-0'}>
                      {statusBadge[mate.status]?.label || mate.status}
                    </AdminBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="iconTouch"
                      data-testid={`admin-mate-delete-${mate.id}`}
                      aria-label={`메이트 모임 ${mate.id} 삭제`}
                      className="min-h-11 min-w-11 rounded-lg text-slate-500 transition-colors duration-150 hover:bg-red-500/10 hover:text-red-400"
                      onClick={() => setPendingDeleteMate(mate)}
                    >
                      <AdminTrashIcon className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
            ))}
          </TableBody>
          </Table>
        )}
      </div>

      <PlainDialog
        open={Boolean(pendingDeleteMate)}
        onClose={() => setPendingDeleteMate(null)}
        title="메이트 모임을 삭제하시겠습니까?"
        description="연결된 신청·결제·대화·체크인 등의 기록이 있으면 삭제가 차단됩니다. 연결 기록은 자동 삭제·환불되지 않으며 별도 정리 절차가 필요합니다."
        contentTestId="admin-mate-delete-dialog"
        headerTabStop
        className="sm:max-w-md !border-slate-800 !bg-slate-900 !text-slate-100 [&>div:first-child]:!border-slate-700 [&>div:last-child]:!border-slate-700 [&_h2]:!text-slate-100 [&_p]:!text-slate-300 [&_p_span]:!text-slate-100"
        footer={(
          <>
            <Button
              variant="outline"
              data-testid="admin-mate-delete-cancel"
              onClick={() => setPendingDeleteMate(null)}
              className="!min-h-11 sm:!min-h-11 !border-slate-700 !bg-slate-800 !text-slate-100 hover:!bg-slate-700"
            >
              취소
            </Button>
            <Button
              data-testid="admin-mate-delete-confirm"
              onClick={() => {
                if (!pendingDeleteMate) return;
                handleDeleteMate(pendingDeleteMate.id);
                setPendingDeleteMate(null);
              }}
              className="!min-h-11 sm:!min-h-11 !border-0 !bg-red-500 !text-white shadow-sm hover:!bg-red-600"
            >
              삭제
            </Button>
          </>
        )}
      >
        {pendingDeleteMate ? (
          <p className="text-caption text-slate-400">
            <span className="font-semibold text-slate-200">{pendingDeleteMate.title}</span> 모임은 연결 기록이 없는 경우에만 삭제됩니다.
          </p>
        ) : null}
      </PlainDialog>
    </>
  );
}
