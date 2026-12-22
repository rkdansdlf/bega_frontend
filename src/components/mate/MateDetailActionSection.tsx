import { useEffect, useRef, useState } from 'react';

import { Button } from '../ui/plain-button';
import MobilePageActions from '../layout/MobilePageActions';
import {
  MateDetailParticipationBlock,
  MateDetailPriceBox,
  MateDetailQrHint,
  MateDetailReferenceCard,
  buildMateDetailViewModel,
} from './MateDetailReferenceBlocks';
import {
  MateDetailClockIcon as MateClockIcon,
  MateDetailShareIcon as MateShareIcon,
  MateDetailUsersIcon as MateUsersIcon,
} from '../icons/MateDetailIcons';
import { buildMateShareActions } from '../cheer/CheerLinkedEntryActions';
import { mateMobileBarClass } from '../../utils/mateFlowUi';
import type { Party } from '../../types/mate';

export interface MateDetailActionContext {
  eyebrow: string;
  title: string;
  detail: string;
}

export interface MateDetailActionButton {
  key: string;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'default' | 'outline' | 'ghost';
  className?: string;
}

export interface MateDetailActionSectionVisualQaStateOverride {
  layout: 'desktop' | 'mobile';
  sheetOpen: boolean;
}

interface MateDetailActionSectionProps {
  party: Party;
  actionContext: MateDetailActionContext;
  actionButtons: MateDetailActionButton[];
  isAwaitingApproval: boolean;
  primaryMobileAction: MateDetailActionButton | null;
  canAccessCheckIn: boolean;
  isHost: boolean;
  onOpenQrPanel: () => void;
  onShare: () => void;
  onShareToCheer: () => void;
  isShareToCheerPending: boolean;
  onBrowsePartyList: () => void;
  visualQaStateOverride?: MateDetailActionSectionVisualQaStateOverride;
}

const getMobileActionClass = (actionKey: string) => {
  if (actionKey === 'checkin') return 'border-[#5b21b6] text-violet-800 hover:bg-[#5b21b6]/10 dark:border-violet-400/70 dark:text-violet-300 dark:hover:bg-violet-950/30';
  if (actionKey === 'sale') return 'border-orange-600 text-orange-700 hover:bg-orange-50 dark:border-orange-400/70 dark:text-orange-300 dark:hover:bg-orange-950/30';
  if (actionKey === 'cancel') return 'border-red-200 text-red-600 hover:text-red-700 hover:bg-red-50 dark:border-red-400/50 dark:text-red-300 dark:hover:text-red-300 dark:hover:bg-red-950/30';
  if (actionKey === 'back') return 'border-primary text-primary hover:bg-primary/10 dark:border-emerald-400/60 dark:text-emerald-300 dark:hover:bg-emerald-950/30';
  return 'bg-primary text-white';
};

const formatAmount = (value: number) => `${value.toLocaleString()}원`;

export default function MateDetailActionSection({
  party,
  actionContext,
  actionButtons,
  isAwaitingApproval,
  primaryMobileAction,
  canAccessCheckIn,
  isHost,
  onOpenQrPanel,
  onShare,
  onShareToCheer,
  isShareToCheerPending,
  onBrowsePartyList,
  visualQaStateOverride: requestedVisualQaStateOverride,
}: MateDetailActionSectionProps) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : requestedVisualQaStateOverride;
  const visualQaLayout = visualQaStateOverride?.layout;
  const [showSheet, setShowSheet] = useState(visualQaStateOverride?.sheetOpen ?? false);
  const showSheetValue = showSheet;
  const summaryTriggerRef = useRef<HTMLButtonElement | null>(null);
  const primaryTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const actionSheetRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasSheetOpenRef = useRef(false);
  // 모바일 CTA 바는 화면 기준 fixed 도킹이라 문서 흐름에서 빠진다. 바 높이만큼 문서 끝에 빈 공간을 두어
  // 마지막 콘텐츠가 바에 가려지지 않게 한다. 글자 크기 확대 등으로 높이가 바뀌어도 따라가도록 측정한다.
  const [mobileBarElement, setMobileBarElement] = useState<HTMLElement | null>(null);
  const [mobileBarHeight, setMobileBarHeight] = useState(0);
  useEffect(() => {
    if (!mobileBarElement || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const updateHeight = () => setMobileBarHeight(Math.ceil(mobileBarElement.getBoundingClientRect().height));
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(mobileBarElement);
    return () => observer.disconnect();
  }, [mobileBarElement]);
  const view = buildMateDetailViewModel(party);
  const applyLabel = party.status === 'SELLING'
    ? '직거래 신청하기'
    : view.remainingSeats === 1 ? '마지막 자리 신청하기' : '메이트 신청하기';
  const compactAmountLabel = view.reservationDepositAmount > 0
    ? `예약금 ${formatAmount(view.reservationDepositAmount)}`
    : '승인 후 직거래 조율';
  const shareActions = buildMateShareActions({
    isHost,
    status: party.status,
    onShare,
    onShareToCheer,
  });

  const getActionLabel = (action: MateDetailActionButton) => {
    if (action.key === 'apply') return applyLabel;
    return action.label;
  };

  useEffect(() => {
    if (!showSheetValue || typeof window === 'undefined') {
      if (wasSheetOpenRef.current) {
        wasSheetOpenRef.current = false;
        (lastTriggerRef.current ?? primaryTriggerRef.current)?.focus();
      }
      return undefined;
    }

    wasSheetOpenRef.current = true;
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowSheet(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const sheet = actionSheetRef.current;
      if (!sheet) return;
      const focusable = [...sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.getAttribute('aria-hidden') !== 'true');
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!sheet.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSheetValue]);

  const renderActionButtons = (surface: 'desktop' | 'sheet') => (
    <div className="min-w-0 space-y-2">
      {isAwaitingApproval && (
        <div
          className="flex min-w-0 items-start gap-3 rounded-13 border border-amber-100 bg-amber-50 p-4 text-13 text-amber-800 [overflow-wrap:anywhere] dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          data-testid={surface === 'desktop' ? 'mate-pending-status' : 'mate-detail-sheet-pending-status'}
        >
          <MateClockIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <p className="font-black">신청이 접수되었습니다.</p>
            <p className="mt-1 leading-[1.45]">호스트 승인 전까지는 자유롭게 취소할 수 있고, 승인되면 채팅방 입장 버튼이 열립니다.</p>
          </div>
        </div>
      )}
      {actionButtons.length > 0 ? actionButtons.map((action) => (
        <Button
          key={action.key}
          onClick={action.onClick}
          disabled={action.disabled}
          variant={action.variant}
          data-testid={surface === 'desktop'
            ? `mate-detail-action-${action.key}`
            : `mate-detail-sheet-action-${action.key}`}
          data-pending={action.disabled}
          style={{
            height: 'auto',
            lineHeight: 1.45,
            overflowWrap: 'anywhere',
            paddingBottom: '0.75rem',
            paddingTop: '0.75rem',
            whiteSpace: 'normal',
          }}
          className={`min-h-11 min-w-0 w-full focus-visible:ring-2 active:scale-[0.98] motion-reduce:transform-none sm:min-h-11 ${action.className ?? ''}`}
        >
          {getActionLabel(action)}
        </Button>
      )) : (
        <div className="rounded-13 border border-gray-200 bg-gray-50 p-4 text-13 text-gray-600 dark:border-border dark:bg-secondary/70 dark:text-white">
          현재 바로 실행할 수 있는 액션은 없습니다. 상태 변화를 기다리거나 목록으로 돌아가세요.
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        data-testid="mate-desktop-action-rail"
        data-layout={visualQaLayout === 'desktop' ? 'desktop' : 'responsive'}
        className={visualQaLayout === 'desktop'
          ? 'flex min-w-0 flex-col gap-3.5 overflow-x-hidden'
          : 'hidden flex-col gap-3.5 lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh_-_7rem)] lg:overflow-y-auto lg:pr-1'}
      >
        <MateDetailReferenceCard className="p-5 shadow-[0_8px_24px_rgba(15,23,42,0.07)]">
          <MateDetailParticipationBlock party={party} />
          <div className="my-3.5">
            <MateDetailPriceBox party={party} />
          </div>
          {renderActionButtons('desktop')}
          <Button
            data-testid="mate-detail-desktop-browse"
            variant="outline"
            className="mt-2 min-h-11 w-full rounded-13 border-gray-200 bg-white px-3 py-3 text-caption font-bold text-gray-700 focus-visible:ring-2 active:scale-[0.98] motion-reduce:transform-none dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 sm:min-h-11"
            onClick={onBrowsePartyList}
          >
            비슷한 파티 보기
          </Button>
          <p className="m-0 mt-3 text-center text-12 leading-[1.5] text-gray-500 dark:text-white/55">승인 전 결제 없음 · 채팅에서 장소 조율</p>
        </MateDetailReferenceCard>
        <MateDetailQrHint canAccessCheckIn={canAccessCheckIn} onOpenQrPanel={onOpenQrPanel} />
        {shareActions.cheer && (
          <button
            type="button"
            data-testid="mate-share-to-cheer"
            className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-11 border border-primary bg-white p-3 text-13 font-bold text-primary [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transform-none dark:bg-card dark:text-emerald-300 dark:focus-visible:ring-offset-[#000000]"
            onClick={shareActions.cheer.onClick}
            disabled={isShareToCheerPending}
            aria-busy={isShareToCheerPending}
            aria-label={isShareToCheerPending ? '응원석 공유 대상을 확인하고 있습니다.' : shareActions.cheer.label}
          >
            <MateShareIcon className="h-4 w-4" />
            {isShareToCheerPending ? '공유 확인 중...' : shareActions.cheer.label}
          </button>
        )}
        <button
          type="button"
          data-testid="mate-detail-desktop-share-friend"
          className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-11 border border-gray-200 bg-white p-3 text-13 font-bold text-gray-600 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] motion-reduce:transform-none dark:border-border dark:bg-card dark:text-white dark:focus-visible:ring-offset-[#000000]"
          onClick={shareActions.friend.onClick}
        >
          <MateShareIcon className="h-4 w-4" /> 친구에게 공유
        </button>
      </aside>

      {primaryMobileAction && visualQaLayout !== 'desktop' && (
        <div data-layout="mobile" className={`${mateMobileBarClass} min-w-0 overflow-x-hidden lg:hidden`}>
          <div className="mx-auto max-w-3xl">
            <button
              type="button"
              onClick={(event) => {
                lastTriggerRef.current = event.currentTarget;
                setShowSheet(true);
              }}
              data-testid="mate-detail-mobile-summary"
              ref={summaryTriggerRef}
              aria-expanded={showSheetValue}
              aria-controls="mate-detail-action-sheet"
              className="mb-2 flex min-h-11 min-w-0 w-full items-center justify-between gap-3 rounded-lg bg-transparent px-2 py-1 text-left [overflow-wrap:anywhere] hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98] motion-reduce:transform-none dark:hover:bg-white/5"
            >
              <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-12 font-bold text-gray-900 dark:text-white sm:gap-2 sm:text-13">
                <span className="min-w-0 truncate text-primary">{compactAmountLabel}</span>
                <span className="h-[3px] w-[3px] shrink-0 rounded-full bg-gray-300 dark:bg-white/30" />
                <span className="shrink-0 text-red-600 dark:text-red-400">{view.remainingSeats}자리 남음</span>
              </span>
              <span className="shrink-0 text-12 font-semibold text-gray-500 dark:text-white/60">자세히</span>
            </button>
          </div>
        </div>
      )}

      {visualQaLayout !== 'desktop' && (
        <>
          <MobilePageActions label="같이가요 상세 하단 메뉴" testId="mate-mobile-action-bar" elementRef={setMobileBarElement}>
            {primaryMobileAction ? (
              <Button
                data-testid="mate-detail-mobile-primary"
                onClick={(event) => {
                  lastTriggerRef.current = event.currentTarget;
                  setShowSheet(true);
                }}
                disabled={primaryMobileAction.disabled}
                aria-expanded={showSheetValue}
                aria-controls="mate-detail-action-sheet"
                ref={primaryTriggerRef}
                variant={primaryMobileAction.key === 'manage' || primaryMobileAction.key === 'apply' || primaryMobileAction.key === 'chat' ? 'default' : (primaryMobileAction.variant ?? 'outline')}
                className={`min-h-11 min-w-0 flex-col gap-0.5 whitespace-normal rounded-18 px-2 py-1 text-11 font-black leading-none [overflow-wrap:anywhere] focus-visible:ring-2 active:scale-[0.98] motion-reduce:transform-none ${primaryMobileAction.disabled ? 'bg-gray-300 text-gray-500 dark:bg-secondary/80 dark:text-white' : getMobileActionClass(primaryMobileAction.key)}`}
              >
                <MateUsersIcon aria-hidden="true" className="size-5 shrink-0" />
                <span>{getActionLabel(primaryMobileAction)}</span>
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={onBrowsePartyList} className="min-h-11 rounded-18">
                모집 목록
              </Button>
            )}
          </MobilePageActions>
          <div aria-hidden="true" className="mate-dock-fixed-spacer lg:hidden" style={{ height: mobileBarHeight }} />
        </>
      )}

      {showSheetValue && visualQaLayout !== 'desktop' && (
        <div
          data-testid="mate-detail-action-sheet-backdrop"
          className="fixed inset-0 z-[90] flex min-w-0 items-end overflow-x-hidden bg-slate-900/45 dark:bg-black/70 lg:hidden"
          onClick={() => setShowSheet(false)}
        >
          <section
            id="mate-detail-action-sheet"
            data-testid="mate-detail-action-sheet"
            ref={actionSheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mate-detail-action-sheet-title"
            className="max-h-[calc(100dvh_-_1.5rem_-_env(safe-area-inset-bottom))] min-w-0 w-full overflow-x-hidden overflow-y-auto rounded-t-20 bg-white px-[18px] pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-18px_44px_rgba(15,23,42,0.18)] [overflow-wrap:anywhere] dark:bg-[#000000] dark:shadow-[0_-18px_44px_rgba(0,0,0,0.45)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
              <div className="h-1 w-10 rounded-full bg-gray-300 dark:bg-white/20" aria-hidden="true" />
              <button
                type="button"
                data-testid="mate-detail-action-sheet-close"
                ref={closeButtonRef}
                aria-label="상세 액션 닫기"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-2xl leading-none text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98] motion-reduce:transform-none dark:text-white/70"
                onClick={() => setShowSheet(false)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <p className="m-0 text-12 font-black text-primary dark:text-emerald-300">{actionContext.eyebrow}</p>
            <h3 id="mate-detail-action-sheet-title" className="m-0 mt-1 text-18 font-black text-gray-900 [overflow-wrap:anywhere] dark:text-white">{actionContext.title}</h3>
            <p className="m-0 mt-1 text-13 leading-[1.5] text-gray-600 [overflow-wrap:anywhere] dark:text-white/70">{actionContext.detail}</p>
            <p className="mb-4 mt-2 text-13 text-gray-500 [overflow-wrap:anywhere] dark:text-white/60">{party.section} · {view.seatDetailLabel}</p>
            <div className="mb-3.5"><MateDetailParticipationBlock party={party} /></div>
            <div className="mb-4"><MateDetailPriceBox party={party} /></div>
            {renderActionButtons('sheet')}
            {shareActions.cheer && (
              <Button
                data-testid="mate-detail-sheet-share-to-cheer"
                className="mt-2 min-h-11 min-w-0 w-full whitespace-normal rounded-13 border-primary px-4 py-3 text-body font-black text-primary [overflow-wrap:anywhere] focus-visible:ring-2 active:scale-[0.98] motion-reduce:transform-none sm:min-h-11"
                variant="outline"
                onClick={shareActions.cheer.onClick}
                disabled={isShareToCheerPending}
                aria-busy={isShareToCheerPending}
                aria-label={isShareToCheerPending ? '응원석 공유 대상을 확인하고 있습니다.' : shareActions.cheer.label}
              >
                {isShareToCheerPending ? '공유 확인 중...' : shareActions.cheer.label}
              </Button>
            )}
            <p className="m-0 mt-3 text-center text-12 text-gray-500 dark:text-white/55">승인 전 결제 없음 · 채팅에서 장소 조율</p>
          </section>
        </div>
      )}
    </>
  );
}
