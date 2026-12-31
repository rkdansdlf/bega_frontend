import { lazy, Suspense, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import grassDecor from '../../assets/3aa01761d11828a81213baa8e622fec91540199d.webp';
import { MateApplyChevronLeftIcon as MateChevronLeftIcon } from '../icons/MateApplyIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { useMatePartyFromRoute } from '../../hooks/mateApplyRoute';
import { useMateApplyForm } from '../../hooks/useMateApplyForm';
import { useAuthAccessActions, useAuthSession } from '../../store/authStore';
import { Alert, AlertDescription } from '../ui/alert';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { checkSocialVerified, fetchMatePaymentCapability } from '../../api/mate';
import { normalizeMateListReturnTo } from '../../utils/mate';
import VerificationRequiredDialog from '../common/VerificationRequiredDialog';
import type { TicketInfo } from '../../api/ticket';
import LoadingSpinner from '../common/LoadingSpinner';
import { clearMateApplyDraft } from '../../utils/mateApplyDraft';
import { mateMetaLabelClass, mateMobileBarClass, mateApplySectionCardClass } from '../../utils/mateFlowUi';
import type { Party } from '../../types/mate';
import {
  MateApplyAmountPolicyCard,
  MateApplyMessageCard,
  MateApplyPartySummaryCard,
} from './MateApplySections';

const MateApplyTicketVerificationPanel = lazy(() => import('./MateApplyTicketVerificationPanel'));

function MatePill({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex max-w-full items-center whitespace-normal rounded-md border px-2.5 py-1 text-body font-semibold [overflow-wrap:anywhere] ${className}`}>
      {children}
    </span>
  );
}

export type MateApplyVisualQaStateOverride = {
  currentUserId: number | null;
  isAuthLoading: boolean;
  isPartyLoading: boolean;
  isPartyRevalidating: boolean;
  isSubmitting: boolean;
  message: string;
  party: Party | null;
  partyError: string | null;
  paymentCapability: 'available' | 'error' | 'pending' | 'required';
  showVerificationDialog: boolean;
  ticketInfo: TicketInfo | null;
  ticketPanelPhase: 'fallback' | 'resolved';
  ticketVerified: boolean;
};

interface MateApplyProps {
  visualQaStateOverride?: MateApplyVisualQaStateOverride;
}

export default function MateApply({ visualQaStateOverride: visualQaStateOverrideProp }: MateApplyProps = {}) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : visualQaStateOverrideProp;
  const { isAuthLoading: liveAuthLoading, userId: liveCurrentUserId } = useAuthSession();
  const { logout } = useAuthAccessActions();
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const returnTo = normalizeMateListReturnTo(
    location.state && typeof location.state === 'object'
      ? (location.state as { returnTo?: unknown }).returnTo
      : undefined,
  );
  const {
    party: liveParty,
    isLoading: livePartyLoading,
    isRevalidating: livePartyRevalidating,
    error: livePartyError,
  } = useMatePartyFromRoute(id);
  const currentUserId = visualQaStateOverride?.currentUserId ?? liveCurrentUserId;
  const isAuthLoading = visualQaStateOverride?.isAuthLoading ?? liveAuthLoading;
  const party = visualQaStateOverride ? visualQaStateOverride.party : liveParty;
  const isPartyLoading = visualQaStateOverride?.isPartyLoading ?? livePartyLoading;
  const isPartyRevalidating = visualQaStateOverride?.isPartyRevalidating ?? livePartyRevalidating;
  const partyError = visualQaStateOverride ? visualQaStateOverride.partyError : livePartyError;

  const paymentCapabilityQuery = useQuery({
    queryKey: ['mate', 'payment-capability'],
    queryFn: fetchMatePaymentCapability,
    enabled: visualQaStateOverride == null && Boolean(currentUserId && !isAuthLoading && party),
    staleTime: 30 * 1000,
    retry: false,
  });

  // 신청 전에 계정 연동(본인인증) 상태를 미리 확인해, 작성을 다 마친 뒤에야 거절당하는 일을 줄인다.
  const socialVerifiedQuery = useQuery({
    queryKey: ['mate', 'social-verified', currentUserId],
    queryFn: () => checkSocialVerified(currentUserId as number),
    enabled: visualQaStateOverride == null && Boolean(currentUserId && !isAuthLoading),
    staleTime: 30 * 1000,
    retry: false,
  });
  const socialVerified = socialVerifiedQuery.data?.data;

  const paymentCapabilityState = {
    isPending: visualQaStateOverride
      ? visualQaStateOverride.paymentCapability === 'pending'
      : paymentCapabilityQuery.isPending,
    isError: visualQaStateOverride
      ? visualQaStateOverride.paymentCapability === 'error'
      : paymentCapabilityQuery.isError,
    sellingPaymentRequired: visualQaStateOverride
      ? visualQaStateOverride.paymentCapability === 'required'
      : paymentCapabilityQuery.data?.sellingPaymentRequired === true,
  };

  const {
    message,
    setMessage,
    isSubmitting,
    showVerificationDialog,
    setShowVerificationDialog,
    ticketVerified,
    setTicketVerified,
    ticketInfo,
    setTicketInfo,
    isDraftHydrated,
    draftViewerId,
    presentation,
    handleSubmit,
  } = useMateApplyForm({
    id,
    party,
    currentUserId,
    returnTo,
    socialVerified,
    paymentCapabilityState,
    initialState: visualQaStateOverride
      ? {
        message: visualQaStateOverride.message,
        isSubmitting: visualQaStateOverride.isSubmitting,
        showVerificationDialog: visualQaStateOverride.showVerificationDialog,
        ticketVerified: visualQaStateOverride.ticketVerified,
        ticketInfo: visualQaStateOverride.ticketInfo,
      }
      : undefined,
    isVisualQaOverride: Boolean(visualQaStateOverride),
    navigate,
    logout,
  });

  if (isAuthLoading || (!visualQaStateOverride && (draftViewerId !== currentUserId || !isDraftHydrated))
    || (isPartyLoading && !party)) {
    return (
      <div
        data-testid="mate-apply-loading"
        className="min-h-dvh min-w-0 overflow-x-clip bg-background"
      >
        <LoadingSpinner text="파티 정보를 불러오는 중입니다..." fullScreen />
      </div>
    );
  }

  if (partyError || !party || !presentation) {
    return (
      <div
        data-testid="mate-apply-error"
        className="flex min-h-dvh min-w-0 items-center justify-center overflow-x-clip bg-background px-4 transition-colors duration-200 dark:bg-background"
      >
        <img
          src={grassDecor}
          alt=""
          className="fixed bottom-0 left-0 w-full h-24 object-cover object-top z-0 pointer-events-none opacity-30"
          aria-hidden="true"
          decoding="async"
          fetchpriority="low"
          loading="lazy"
        />
        <div className="z-10 min-w-0 max-w-lg text-center">
          <p className="mb-4 min-w-0 break-keep text-lg text-gray-600 [overflow-wrap:anywhere] dark:text-white">{partyError || '파티 정보를 불러오는 중입니다...'}</p>
          <Button
            data-testid="mate-apply-error-return"
            onClick={() => navigate('/mate')}
            variant="outline"
            size="touch"
            className="dark:bg-card dark:text-white dark:border-border dark:hover:bg-gray-700"
          >
            목록으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  const ticketVerificationFallback = (
    <div
      role="status"
      aria-label="티켓 인증 화면 준비 중"
      data-testid="mate-apply-ticket-fallback"
      className="h-40 animate-pulse rounded-xl bg-muted/70 dark:bg-white/10"
    />
  );

  return (
    <div
      data-testid="mate-apply"
      className="relative min-h-dvh min-w-0 overflow-x-clip break-keep bg-gray-50 [overflow-wrap:break-word] transition-colors duration-200 dark:bg-background"
    >
      <img
        src={grassDecor}
        alt=""
        className="fixed bottom-0 left-0 w-full h-24 object-cover object-top z-0 pointer-events-none opacity-30"
        aria-hidden="true"
        decoding="async"
        fetchpriority="low"
        loading="lazy"
      />

      <div className="mate-apply-column min-w-0">
        <div className="relative z-10 mx-auto max-w-3xl px-[min(1rem,5vw)] py-6 pb-8 sm:px-6 sm:py-8 lg:px-8">
          <Button
            data-testid="mate-apply-back"
            variant="ghost"
            size="touch"
            onClick={() => {
              if (id) {
                clearMateApplyDraft(id, currentUserId);
              }
              navigate(`/mate/${id}`, { state: { returnTo } });
            }}
            className="mb-3 -ml-2 text-gray-800 dark:text-gray-100 sm:mb-4"
          >
            <MateChevronLeftIcon className="w-4 h-4 mr-2" />
            뒤로
          </Button>

          <div className="mb-6 sm:mb-8">
            <MatePill className="border-border bg-card text-foreground">
              {presentation.flowBadgeLabel}
            </MatePill>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-primary dark:text-primary-light sm:text-3xl">
              {presentation.isSelling ? '티켓 구매' : '파티 참여 신청'}
            </h1>
            <p className="mt-2 max-w-2xl text-body text-gray-600 dark:text-white sm:text-base">
              {presentation.flowDescription}
            </p>
          </div>
          {isPartyRevalidating && (
            <Alert className="mb-6 border-blue-200 bg-blue-50 dark:bg-blue-900/20">
              <AlertDescription className="text-blue-700 dark:text-blue-300 text-body">
                최신 파티 정보를 다시 확인하고 있습니다.
              </AlertDescription>
            </Alert>
          )}
          {socialVerified === false && (
            <Alert data-testid="mate-apply-verification-notice" className="mb-6 border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20">
              <AlertDescription className="flex flex-col gap-3 text-amber-800 dark:text-amber-200">
                <span>신청하려면 소셜 계정 연동(본인인증)이 필요해요. 미리 연동해 두면 신청이 거절되지 않아요.</span>
                <Button
                  type="button"
                  size="touch"
                  variant="outline"
                  data-testid="mate-apply-verification-notice-action"
                  onClick={() => setShowVerificationDialog(true)}
                >
                  계정 연동 안내 보기
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {presentation.isSellingPaymentBlocked && (
            <Alert className="mb-6 border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20">
              <AlertDescription className="text-amber-800 dark:text-amber-200">
                {presentation.paymentCapabilityNotice}
              </AlertDescription>
            </Alert>
          )}

          <MateApplyPartySummaryCard party={party} presentation={presentation} />

          {!presentation.isSelling && (
            <MateApplyMessageCard message={message} onChange={setMessage} />
          )}

          {!presentation.isSelling && (
            <Card className={`mb-6 p-3 sm:p-6 ${mateApplySectionCardClass}`}>
              {visualQaStateOverride?.ticketPanelPhase === 'fallback' ? (
                ticketVerificationFallback
              ) : (
                <Suspense fallback={ticketVerificationFallback}>
                  <MateApplyTicketVerificationPanel
                    gameDate={party.gameDate}
                    ticketVerified={ticketVerified}
                    ticketInfo={ticketInfo}
                    onVerified={(nextTicketInfo) => {
                      setTicketInfo(nextTicketInfo);
                      setTicketVerified(Boolean(nextTicketInfo.verificationToken));
                    }}
                    onReset={() => {
                      setTicketVerified(false);
                      setTicketInfo(null);
                    }}
                  />
                </Suspense>
              )}
            </Card>
          )}

          <MateApplyAmountPolicyCard
            presentation={presentation}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        </div>

        <div className={`mobile-bottom-bar ${mateMobileBarClass} mx-4 sm:mx-auto sm:max-w-3xl lg:hidden`}>
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="min-w-0 flex-1 basis-[180px]">
              <p className={mateMetaLabelClass}>
                {presentation.summaryAmountLabel}
              </p>
              <p className="mt-1 min-w-0 break-all text-lg font-black text-primary dark:text-primary-light">
                {presentation.primaryAmount.toLocaleString()}원
              </p>
              {!presentation.isSelling && !presentation.isSubmitReady && (
                <p className="mt-1 text-body text-gray-500 dark:text-white">
                  메시지를 10자 이상 입력해주세요
                </p>
              )}
            </div>
            <Button
              data-testid="mate-apply-submit-mobile"
              onClick={handleSubmit}
              disabled={!presentation.isSubmitReady || isSubmitting || presentation.isSellingPaymentBlocked}
              className="w-full break-keep bg-primary text-white max-sm:px-3 sm:w-auto sm:min-w-[150px]"
              size="touchLg"
            >
              {presentation.submitLabel}
            </Button>
          </div>
        </div>
      </div>

      <VerificationRequiredDialog
        isOpen={showVerificationDialog}
        onClose={() => setShowVerificationDialog(false)}
        returnPath={id ? `/mate/${id}/apply` : null}
      />
    </div>
  );
}
