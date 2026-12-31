import {
  MateApplyAlertTriangleIcon as MateAlertTriangleIcon,
  MateApplyMessageSquareIcon as MateMessageSquareIcon,
  MateApplyShieldIcon as MateShieldIcon,
  MateApplyWalletIcon as MateWalletIcon,
} from '../icons/MateApplyIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Textarea } from '../ui/textarea';
import TeamLogo from '../common/TeamLogo';
import { formatGameDate } from '../../utils/mate';
import { mateMetaLabelClass, mateApplySectionCardClass } from '../../utils/mateFlowUi';
import type { Party } from '../../types/mate';
import type { MateApplyPresentation } from '../../hooks/useMateApplyForm';

const INSET_PANEL_CLASS = 'rounded-xl border border-gray-200/80 bg-gray-50/90 dark:border-border/70 dark:bg-secondary/70';

function SectionDivider({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-gray-200 dark:bg-border ${className}`} aria-hidden="true" />;
}

export function MateApplyPartySummaryCard({
  party,
  presentation,
}: {
  party: Party;
  presentation: MateApplyPresentation;
}) {
  return (
    <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${mateApplySectionCardClass}`}>
      <div className="flex flex-col gap-4 sm:gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200/80 bg-gray-50/90 px-3 py-3 dark:border-border/70 dark:bg-secondary/70 sm:w-auto sm:gap-3 sm:px-4">
            <div className="h-10 w-10 shrink-0 sm:h-12 sm:w-12">
              <TeamLogo teamId={party.homeTeam} size="full" />
            </div>
            <span className="text-base font-black italic text-primary dark:text-primary-light sm:text-lg">VS</span>
            <div className="h-10 w-10 shrink-0 sm:h-12 sm:w-12">
              <TeamLogo teamId={party.awayTeam} size="full" />
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="min-w-0 text-base font-black leading-tight text-primary dark:text-primary-light [overflow-wrap:anywhere] sm:text-lg">
              {presentation.stadiumDisplayName}
            </h3>
            <p className="mt-1 text-body text-gray-600 dark:text-white">
              {formatGameDate(party.gameDate)} {party.gameTime.substring(0, 5)}
            </p>
          </div>
        </div>
        <div className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-left sm:w-auto sm:min-w-[170px] sm:text-right">
          <div className="flex flex-wrap items-center justify-between gap-x-4 sm:block">
            <p className={mateMetaLabelClass}>
              {presentation.summaryAmountLabel}
            </p>
            <p className="min-w-0 break-all text-right text-xl font-black text-primary dark:text-primary-light sm:mt-2 sm:text-2xl">
              {presentation.primaryAmount.toLocaleString()}원
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(6.5rem,40%)),1fr))] gap-2.5 sm:gap-3 md:grid-cols-4">
        <div className={`${INSET_PANEL_CLASS} col-span-full p-3 md:col-span-1`}>
          <p className={mateMetaLabelClass}>좌석</p>
          <p className="mt-1 min-w-0 text-body font-semibold text-foreground [overflow-wrap:anywhere] line-clamp-2">{party.section}</p>
        </div>
        <div className={`${INSET_PANEL_CLASS} p-3`}>
          <p className={mateMetaLabelClass}>호스트</p>
          <p className="mt-1 min-w-0 break-keep text-body font-semibold text-foreground [overflow-wrap:anywhere]">{party.hostName}</p>
        </div>
        {/* 모바일(2열)에서는 반쪽 타일(호스트·현재 상태)이 짝을 이루도록 전폭 타일을 맨 뒤로 보낸다. md 이상(4열)은 DOM 순서 그대로. */}
        <div className={`${INSET_PANEL_CLASS} order-last col-span-full p-3 md:order-none md:col-span-1`}>
          <p className={mateMetaLabelClass}>인증 정보</p>
          <p className="mt-1 min-w-0 break-keep text-body font-semibold text-foreground [overflow-wrap:anywhere]">{presentation.summaryTrustLabel}</p>
        </div>
        <div className={`${INSET_PANEL_CLASS} p-3`}>
          <p className={mateMetaLabelClass}>현재 상태</p>
          <p className="mt-1 min-w-0 break-keep text-body font-semibold text-foreground [overflow-wrap:anywhere]">
            {presentation.isSellingPaymentBlocked
              ? presentation.flowBadgeLabel
              : presentation.isSelling
                ? '구매 신청 가능'
                : '참여 신청 가능'}
          </p>
        </div>
      </div>
    </Card>
  );
}

export function MateApplyMessageCard({
  message,
  onChange,
}: {
  message: string;
  onChange: (value: string) => void;
}) {
  return (
    <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${mateApplySectionCardClass}`}>
      <div className="flex items-center gap-2 mb-4">
        <MateMessageSquareIcon className="w-5 h-5 shrink-0 text-primary dark:text-primary-light" />
        <h3 className="font-bold text-primary dark:text-primary-light">소개 메시지</h3>
      </div>
      <p className="mb-4 text-body text-gray-500 dark:text-white">
        호스트가 승인할 때 참고합니다. 관람 스타일과 전달 방법을 간단히 적어주세요.
      </p>
      <label htmlFor="message" className="mb-2 block text-body font-semibold text-foreground">
        호스트에게 전달할 메시지
      </label>
      <Textarea
        id="message"
        value={message}
        onChange={(e) => onChange(e.target.value)}
        placeholder="예: 3루에서 조용히 보는 편이고, 경기 30분 전에 도착해요."
        className="mate-apply-dock-clearance min-h-[120px] mb-2 border-border bg-white dark:bg-card/70"
        maxLength={200}
      />
      <p className="text-body text-gray-500 dark:text-white">
        {message.length}/200
      </p>
    </Card>
  );
}

export function MateApplyAmountPolicyCard({
  presentation,
  isSubmitting,
  onSubmit,
}: {
  presentation: MateApplyPresentation;
  isSubmitting: boolean;
  onSubmit: () => void;
}) {
  return (
    <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${mateApplySectionCardClass}`}>
      <div className="flex items-center gap-2 mb-4">
        <MateWalletIcon className="w-5 h-5 shrink-0 text-primary dark:text-primary-light" />
        <h3 className="font-bold text-primary dark:text-primary-light">거래 기준 금액</h3>
      </div>

      <div className={`${INSET_PANEL_CLASS} p-[min(1rem,5vw)] sm:p-5`}>
        {!presentation.isSelling && (
          <div className="space-y-3">
            <div className="flex flex-wrap justify-between gap-x-3">
              <span className="text-gray-700 dark:text-white">티켓 가격</span>
              <span className="min-w-0 break-all text-right text-foreground">
                {presentation.ticketAmount.toLocaleString()}원
              </span>
            </div>
            <SectionDivider />
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="font-bold text-foreground">
                거래 기준 금액
              </span>
              <span className="min-w-0 break-all text-right text-lg font-bold text-primary dark:text-primary-light">
                {presentation.ticketAmount.toLocaleString()}원
              </span>
            </div>
          </div>
        )}

        {presentation.isSelling && (
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span className="font-semibold text-gray-700 dark:text-white">티켓 판매가</span>
            <span className="min-w-0 break-all text-right text-lg font-bold text-primary dark:text-primary-light">
              {presentation.sellingPrice.toLocaleString()}원
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className={`${INSET_PANEL_CLASS} p-[min(1rem,5vw)]`}>
          <div className="mb-3 flex items-center gap-2">
            <MateShieldIcon className="w-4 h-4 shrink-0 text-primary dark:text-primary-light" />
            <h4 className="text-body font-bold text-foreground">정책 안내</h4>
          </div>
          <ul className="space-y-2 text-body text-gray-600 dark:text-white">
            {presentation.policyHighlights.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${INSET_PANEL_CLASS} p-[min(1rem,5vw)]`}>
          <div className="mb-3 flex items-center gap-2">
            <MateAlertTriangleIcon className="w-4 h-4 shrink-0 text-primary dark:text-primary-light" />
            <h4 className="text-body font-bold text-foreground">다음 단계</h4>
          </div>
          <ul className="space-y-2 text-body text-gray-600 dark:text-white">
            {presentation.nextSteps.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 hidden lg:block">
        <Button
          data-testid="mate-apply-submit-desktop"
          onClick={onSubmit}
          disabled={!presentation.isSubmitReady || isSubmitting || presentation.isSellingPaymentBlocked}
          className="w-full bg-primary text-white sm:min-h-11"
          size="lg"
        >
          {presentation.submitLabel}
        </Button>

        {!presentation.isSelling && !presentation.isSubmitReady && (
          <p className="mt-2 text-center text-body text-gray-500 dark:text-white">
            메시지를 10자 이상 입력해주세요
          </p>
        )}
      </div>
    </Card>
  );
}
