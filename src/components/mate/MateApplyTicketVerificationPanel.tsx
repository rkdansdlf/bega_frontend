import { useState, type ChangeEvent, type KeyboardEvent } from 'react';

import { toast } from 'sonner';

import { analyzeTicket, type TicketInfo } from '../../api/ticket';
import { getApiErrorMessage } from '../../utils/errorUtils';
import { formatStadiumDisplayName } from '../../utils/stadiumDisplay';
import {
  MateCalendarIcon,
  MateCheckCircleIcon,
  MateLoaderIcon,
  MateMapPinIcon,
  MateShieldIcon,
  MateTicketIcon,
} from '../icons/MateFlowIcons';
import { Button } from '../ui/button';

export type MateApplyTicketVerificationVisualQaStateOverride = {
  isScanning: boolean;
};

interface MateApplyTicketVerificationPanelProps {
  gameDate: string;
  ticketVerified: boolean;
  ticketInfo: TicketInfo | null;
  onVerified: (ticketInfo: TicketInfo) => void;
  onReset: () => void;
  visualQaStateOverride?: MateApplyTicketVerificationVisualQaStateOverride;
}

const sanitizeUserFacingMessage = (message: string, fallback: string): string => {
  const trimmed = message.trim();
  if (!trimmed) {
    return fallback;
  }
  if (/^[a-z0-9_:-]+$/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
};

export default function MateApplyTicketVerificationPanel({
  gameDate,
  ticketVerified,
  ticketInfo,
  onVerified,
  onReset,
  visualQaStateOverride: visualQaStateOverrideProp,
}: MateApplyTicketVerificationPanelProps) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : visualQaStateOverrideProp;
  const [runtimeIsScanning, setRuntimeIsScanning] = useState(false);
  const isScanning = visualQaStateOverride?.isScanning ?? runtimeIsScanning;

  const handleTicketUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('파일 크기는 10MB 이하여야 합니다.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('이미지 파일만 업로드 가능합니다.');
      return;
    }

    setRuntimeIsScanning(true);
    try {
      const result = await analyzeTicket(file);
      onVerified(result);

      if (result.verificationToken) {
        if (result.date && result.date !== gameDate) {
          toast.warning('티켓의 날짜가 파티의 경기 날짜와 다릅니다. 확인해주세요.');
        }
        toast.success('티켓 인증이 완료되었습니다.');
      } else {
        toast.warning('티켓에서 충분한 정보를 추출하지 못했습니다. 더 선명한 사진으로 다시 시도해주세요.');
      }
    } catch (error) {
      console.error('Ticket OCR error:', error);
      const fallbackMessage = '티켓 분석에 실패했습니다. 다시 시도해주세요.';
      toast.error(sanitizeUserFacingMessage(getApiErrorMessage(error, fallbackMessage), fallbackMessage));
    } finally {
      setRuntimeIsScanning(false);
    }
  };

  const handleUploadKeyDown = (event: KeyboardEvent<HTMLLabelElement>) => {
    if (isScanning) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  return (
    <section
      data-testid="mate-apply-ticket-panel"
      aria-labelledby="mate-apply-ticket-title"
      className="min-w-0"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <MateTicketIcon className="w-5 h-5 text-primary" aria-hidden="true" />
        <h3 id="mate-apply-ticket-title" className="font-bold text-primary">티켓 인증 (선택)</h3>
        {ticketVerified && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-body font-semibold text-green-600 dark:bg-green-950/30 dark:text-green-300">
            <MateCheckCircleIcon className="w-3.5 h-3.5" aria-hidden="true" />
            인증 완료
          </span>
        )}
      </div>
      <p className="mb-4 text-body text-gray-500 dark:text-white">
        티켓 사진을 올리면 호스트에게 인증 배지가 표시되어 승인율이 높아집니다.
      </p>

      {ticketVerified ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
            <div className="mb-2 flex items-center gap-2">
              <MateShieldIcon className="w-4 h-4 text-green-600" aria-hidden="true" />
              <span className="font-semibold text-green-700 dark:text-green-400">티켓 인증 완료</span>
            </div>
            {ticketInfo && (
              <div className="min-w-0 space-y-1.5 text-body text-green-600 [overflow-wrap:anywhere] dark:text-green-300">
                {ticketInfo.date && (
                  <p className="flex items-center gap-1.5"><MateCalendarIcon className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">경기일 </span>{ticketInfo.date}</p>
                )}
                {ticketInfo.stadium && (
                  <p className="flex items-center gap-1.5"><MateMapPinIcon className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">구장 </span>{formatStadiumDisplayName(ticketInfo.stadium)}</p>
                )}
                {(ticketInfo.section || ticketInfo.row || ticketInfo.seat) && (
                  <p className="flex items-center gap-1.5"><MateTicketIcon className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">좌석 </span>{[ticketInfo.section, ticketInfo.row, ticketInfo.seat].filter(Boolean).join(' ')}</p>
                )}
              </div>
            )}
          </div>
          <Button
            data-testid="mate-ticket-reset"
            variant="ghost"
            className="w-full text-body text-gray-500 focus-visible:ring-inset dark:text-white sm:w-auto sm:min-h-11"
            onClick={onReset}
          >
            다시 인증하기
          </Button>
        </div>
      ) : (
        <div
          className={`rounded-2xl border-2 border-dashed p-2 text-center transition-colors sm:p-6 ${isScanning
            ? 'border-primary bg-slate-50 dark:bg-card/60'
            : 'border-slate-300 dark:border-border hover:border-primary hover:bg-slate-50 dark:hover:bg-input/50'
            }`}
        >
          <input
            type="file"
            id="ticketVerifyFile"
            accept="image/*"
            onChange={handleTicketUpload}
            className="hidden"
            disabled={isScanning}
          />
          <label
            data-testid="mate-ticket-upload"
            htmlFor="ticketVerifyFile"
            role="button"
            tabIndex={isScanning ? -1 : 0}
            aria-disabled={isScanning}
            onKeyDown={handleUploadKeyDown}
            className={`block min-h-11 rounded-xl outline-none transition-transform focus-visible:ring-2 focus-visible:ring-primary/50 active:scale-[0.98] ${isScanning ? 'pointer-events-none' : 'cursor-pointer'}`}
          >
            {isScanning ? (
              <div
                data-testid="mate-ticket-scanning"
                role="status"
                aria-live="polite"
                className="flex flex-col items-center gap-2"
              >
                <MateLoaderIcon className="w-10 h-10 text-primary animate-spin" aria-hidden="true" />
                <p className="font-semibold text-primary">AI가 티켓을 분석 중...</p>
              </div>
            ) : (
              <div className="flex min-w-0 flex-col items-center gap-2">
                <MateTicketIcon className="h-8 w-8 shrink-0 text-primary sm:h-10 sm:w-10" aria-hidden="true" />
                <p className="max-w-full break-keep font-semibold text-primary [overflow-wrap:anywhere]">티켓 사진 업로드</p>
                <p className="max-w-full break-keep text-body text-gray-500 dark:text-gray-400 [overflow-wrap:anywhere]">JPG, PNG (최대 10MB)</p>
              </div>
            )}
          </label>
        </div>
      )}
    </section>
  );
}
