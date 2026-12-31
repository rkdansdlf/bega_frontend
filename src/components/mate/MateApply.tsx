import { lazy, Suspense, type ReactNode, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import grassDecor from '../../assets/3aa01761d11828a81213baa8e622fec91540199d.webp';
import {
  MateApplyAlertTriangleIcon as MateAlertTriangleIcon,
  MateApplyChevronLeftIcon as MateChevronLeftIcon,
  MateApplyMessageSquareIcon as MateMessageSquareIcon,
  MateApplyShieldIcon as MateShieldIcon,
  MateApplyWalletIcon as MateWalletIcon,
} from '../icons/MateApplyIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Textarea } from '../ui/textarea';
import {
  setMatePartyMyApplicationQueryData,
  updateMatePartyApplicationsQueryData,
  useMatePartyFromRoute,
} from '../../hooks/mateApplyRoute';
import { useAuthAccessActions, useAuthSession } from '../../store/authStore';
import TeamLogo from '../common/TeamLogo';
import { Alert, AlertDescription } from '../ui/alert';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { checkSocialVerified, createApplication, fetchMatePaymentCapability } from '../../api/mate';
import { getApiErrorStatus } from '../../api/errorStatus';
import { formatGameDate, normalizeMateListReturnTo } from '../../utils/mate';
import VerificationRequiredDialog from '../common/VerificationRequiredDialog';
import type { TicketInfo } from '../../api/ticket';
import { getApiErrorMessage } from '../../utils/errorUtils';
import LoadingSpinner from '../common/LoadingSpinner';
import { buildLoginPath, getCurrentRelativeUrl } from '../../utils/loginRedirect';
import {
  clearMateApplyDraft,
  loadMateApplyDraft,
  saveMateApplyDraft,
} from '../../utils/mateApplyDraft';
import { mateMetaLabelClass, mateMobileBarClass } from '../../utils/mateFlowUi';
import { validateMateApplyMessage } from '../../utils/mateValidation';
import { formatStadiumDisplayName } from '../../utils/stadiumDisplay';
import type { Party } from '../../types/mate';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { isViewerQueryScopeCurrent } from '../../utils/viewerQueryScope';

const MateApplyTicketVerificationPanel = lazy(() => import('./MateApplyTicketVerificationPanel'));

function MatePill({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex max-w-full items-center whitespace-normal rounded-md border px-2.5 py-1 text-body font-semibold [overflow-wrap:anywhere] ${className}`}>
      {children}
    </span>
  );
}

function SectionDivider({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-gray-200 dark:bg-border ${className}`} aria-hidden="true" />;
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
  const queryClient = useQueryClient();
  const viewerScope = useViewerQueryScope();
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

  const [message, setMessage] = useState(() => visualQaStateOverride?.message ?? '');
  const [isSubmitting, setIsSubmitting] = useState(() => visualQaStateOverride?.isSubmitting ?? false);
  const [showVerificationDialog, setShowVerificationDialog] = useState(() => (
    visualQaStateOverride?.showVerificationDialog ?? false
  ));
  const [ticketVerified, setTicketVerified] = useState(() => visualQaStateOverride?.ticketVerified ?? false);
  const [ticketInfo, setTicketInfo] = useState<TicketInfo | null>(() => visualQaStateOverride?.ticketInfo ?? null);
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);
  const [draftViewerId, setDraftViewerId] = useState(currentUserId);
  const restoredDraftIdentityRef = useRef<string | null>(null);
  const previousDraftIdentityRef = useRef<{ partyId: string; viewerId: number | null } | null>(null);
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

  const redirectToLogin = (replace = false) => {
    logout(true);
    navigate(buildLoginPath(getCurrentRelativeUrl()), replace ? { replace: true } : undefined);
  };

  useEffect(() => {
    if (visualQaStateOverride) {
      return;
    }
    if (!id) {
      return;
    }

    const previousDraftIdentity = previousDraftIdentityRef.current;
    if (previousDraftIdentity
      && previousDraftIdentity.viewerId === currentUserId
      && previousDraftIdentity.partyId !== id) {
      clearMateApplyDraft(previousDraftIdentity.partyId, previousDraftIdentity.viewerId);
    }

    previousDraftIdentityRef.current = { partyId: id, viewerId: currentUserId };
  }, [currentUserId, id, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride) {
      return;
    }
    setIsDraftHydrated(false);
    setMessage('');
    setTicketVerified(false);
    setTicketInfo(null);
    restoredDraftIdentityRef.current = null;

    if (!id) {
      setDraftViewerId(currentUserId);
      setIsDraftHydrated(true);
      return;
    }

    const draft = loadMateApplyDraft(id, currentUserId);
    if (!draft) {
      setDraftViewerId(currentUserId);
      setIsDraftHydrated(true);
      return;
    }

    setMessage(draft.message);
    setTicketVerified(draft.ticketVerified);
    setTicketInfo(draft.ticketInfo);

    const draftIdentity = `${currentUserId ?? 'anonymous'}:${id}`;
    if (restoredDraftIdentityRef.current !== draftIdentity) {
      restoredDraftIdentityRef.current = draftIdentity;
      toast.info('이전 신청 내용을 복원했습니다. 필요한 정보만 다시 확인해주세요.');
    }

    setDraftViewerId(currentUserId);
    setIsDraftHydrated(true);
  }, [currentUserId, id, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride) return;
    setIsSubmitting(false);
    setShowVerificationDialog(false);
  }, [viewerScope.sessionEpoch, viewerScope.viewerId, visualQaStateOverride]);

  useEffect(() => {
    if (visualQaStateOverride || !id || !isDraftHydrated || draftViewerId !== currentUserId) {
      return;
    }

    saveMateApplyDraft(id, currentUserId, {
      message,
      ticketVerified,
      ticketInfo,
    });
  }, [currentUserId, draftViewerId, id, isDraftHydrated, message, ticketInfo, ticketVerified, visualQaStateOverride]);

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

  if (partyError || !party) {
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

  const isSelling = party.status === 'SELLING';
  const paymentCapabilityPending = visualQaStateOverride
    ? visualQaStateOverride.paymentCapability === 'pending'
    : paymentCapabilityQuery.isPending;
  const paymentCapabilityError = visualQaStateOverride
    ? visualQaStateOverride.paymentCapability === 'error'
    : paymentCapabilityQuery.isError;
  const sellingPaymentRequired = visualQaStateOverride
    ? visualQaStateOverride.paymentCapability === 'required'
    : paymentCapabilityQuery.data?.sellingPaymentRequired === true;
  const isSellingPaymentBlocked = isSelling && (
    paymentCapabilityPending
    || paymentCapabilityError
    || sellingPaymentRequired
  );
  const paymentCapabilityNotice = paymentCapabilityError
    ? '구매 가능 여부를 확인하지 못해 신청을 잠시 막았어요. 새로고침 후 다시 시도해 주세요.'
    : paymentCapabilityPending
      ? '구매 가능 여부를 확인하는 중입니다.'
      : '지금은 티켓 구매 신청을 받을 수 없어요. 앱 결제 기능을 준비하고 있습니다.';
  const reservationDepositAmount = party.reservationDepositAmount || 0;
  const ticketAmount = party.ticketPrice || 0;
  const sellingPrice = party.price || 0;
  const sectionCardClass = 'border border-gray-200/80 bg-white shadow-md ring-1 ring-black/5 dark:border-border/80 dark:bg-card/90 dark:shadow-[0_18px_40px_rgba(0,0,0,0.45)] dark:ring-white/10';
  const insetPanelClass = 'rounded-xl border border-gray-200/80 bg-gray-50/90 dark:border-border/70 dark:bg-secondary/70';
  const primaryAmount = isSelling ? sellingPrice : (reservationDepositAmount > 0 ? reservationDepositAmount : ticketAmount);
  const submitLabel = isSellingPaymentBlocked
    ? '앱 결제 준비 중'
    : isSubmitting
      ? '신청 중...'
      : (isSelling ? '직거래 신청하기' : '참여 신청하기');
  const flowBadgeLabel = isSellingPaymentBlocked ? '결제 준비 중' : '직거래 베타';
  const flowDescription = isSellingPaymentBlocked
    ? paymentCapabilityNotice
    : isSelling
      ? '구매 신청 후 호스트 승인 시 채팅으로 직거래 시간과 장소를 조율합니다.'
    : '호스트에게 메시지를 보내고, 승인 후 채팅으로 직거래 및 관람 일정을 조율합니다.';
  const policyHighlights = isSellingPaymentBlocked
    ? [
      '앱 결제 기능을 준비하고 있어 지금은 구매 신청을 받지 않습니다.',
      '준비가 끝나면 이 화면에서 바로 신청할 수 있어요.',
    ]
    : [
      '현재 베타에서는 앱 내 결제를 제공하지 않습니다.',
      '승인 후 채팅에서 거래 시간과 장소를 조율합니다.',
      '플랫폼 결제/환불 없이 신청 취소만 처리됩니다.',
    ];
  const nextSteps = isSelling
    ? [
      '구매 신청 후 호스트 승인 여부를 기다립니다.',
      '승인되면 상세페이지 또는 채팅방에서 거래 일정을 조율합니다.',
      '경기 당일에는 체크인 또는 전달 상태를 다시 확인하세요.',
    ]
    : [
      '메시지와 티켓 인증(선택)을 제출합니다.',
      '호스트 승인 후 채팅방이 열리고 일정 조율이 시작됩니다.',
      '직거래 베타에서는 채팅에서 직접 만남 장소를 확정합니다.',
    ];
  const isSubmitReady = isSelling || message.length >= 10;
  const summaryAmountLabel = isSelling ? '구매 신청 금액' : (reservationDepositAmount > 0 ? '예약금' : '거래 기준 금액');
  const summaryTrustLabel = party.ticketVerified ? '호스트 티켓 인증' : '티켓 인증 확인 전';
  const stadiumDisplayName = formatStadiumDisplayName(party.stadium);
  const ticketVerificationFallback = (
    <div
      role="status"
      aria-label="티켓 인증 화면 준비 중"
      data-testid="mate-apply-ticket-fallback"
      className="h-40 animate-pulse rounded-xl bg-muted/70 dark:bg-white/10"
    />
  );

  const handleSubmit = async () => {
    if (isSellingPaymentBlocked) {
      toast.error(paymentCapabilityNotice);
      return;
    }

    if (!currentUserId) {
      redirectToLogin();
      return;
    }

    if (!isSelling) {
      const validationError = validateMateApplyMessage(message);
      if (validationError) {
        toast.warning(validationError);
        return;
      }
    }

    const submissionScope = viewerScope;
    setIsSubmitting(true);

    const applyMessage = message || (isSelling ? '티켓 구매 신청합니다.' : '함께 즐거운 관람 부탁드립니다.');

    try {
      if (isSelling && primaryAmount <= 0) {
        throw new Error('판매 가격 정보가 올바르지 않습니다.');
      }

      const createdApplication = await createApplication({
        partyId: party.id,
        message: applyMessage,
        verificationToken: isSelling ? null : ticketInfo?.verificationToken ?? null,
        ticketVerified: isSelling ? false : ticketVerified,
        ticketImageUrl: null,
      });

      if (!isViewerQueryScopeCurrent(submissionScope)) return;

      if (id) {
        clearMateApplyDraft(id, currentUserId);
      }
      setMatePartyMyApplicationQueryData(queryClient, party.id, currentUserId, createdApplication, viewerScope);
      updateMatePartyApplicationsQueryData(queryClient, party.id, (applications) => (
        applications.some((application) => application.id === createdApplication.id)
          ? applications
          : [createdApplication, ...applications]
      ), viewerScope);
      toast.success(isSelling
        ? '구매 신청이 접수되었습니다. 호스트 승인 후 직거래로 진행됩니다.'
        : '참여 신청이 접수되었습니다.');
      navigate(`/mate/${party.id}`, { state: { returnTo } });
    } catch (error: unknown) {
      if (!isViewerQueryScopeCurrent(submissionScope)) return;

      const status = getApiErrorStatus(error);

      if (status === 401) {
        redirectToLogin();
        return;
      }

      if (status === 403) {
        if (socialVerified === true) {
          // 계정 연동은 이미 되어 있으므로 본인인증 안내 대신 일반적인 거절 안내를 보여준다.
          toast.error('이 파티에는 신청할 수 없습니다.', {
            description: '신청 권한이 없어 처리되지 않았어요. 계속 문제가 되면 문의해 주세요.',
          });
        } else {
          setShowVerificationDialog(true);
        }
      } else {
        console.error('신청 처리 오류:', error);
        toast.error(getApiErrorMessage(error, '신청 처리 중 오류가 발생했습니다.'));
      }
    } finally {
      if (isViewerQueryScopeCurrent(submissionScope)) {
        setIsSubmitting(false);
      }
    }
  };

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
              {flowBadgeLabel}
            </MatePill>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-primary sm:text-3xl">
              {isSelling ? '티켓 구매' : '파티 참여 신청'}
            </h1>
            <p className="mt-2 max-w-2xl text-body text-gray-600 dark:text-white sm:text-base">
              {flowDescription}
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
          {isSellingPaymentBlocked && (
            <Alert className="mb-6 border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20">
              <AlertDescription className="text-amber-800 dark:text-amber-200">
                {paymentCapabilityNotice}
              </AlertDescription>
            </Alert>
          )}

          <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${sectionCardClass}`}>
            <div className="flex flex-col gap-4 sm:gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200/80 bg-gray-50/90 px-3 py-3 dark:border-border/70 dark:bg-secondary/70 sm:w-auto sm:gap-3 sm:px-4">
                  <div className="h-10 w-10 shrink-0 sm:h-12 sm:w-12">
                    <TeamLogo teamId={party.homeTeam} size="full" />
                  </div>
                  <span className="text-base font-black italic text-primary sm:text-lg">VS</span>
                  <div className="h-10 w-10 shrink-0 sm:h-12 sm:w-12">
                    <TeamLogo teamId={party.awayTeam} size="full" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="min-w-0 text-base font-black leading-tight text-primary [overflow-wrap:anywhere] sm:text-lg">
                    {stadiumDisplayName}
                  </h3>
                  <p className="mt-1 text-body text-gray-600 dark:text-white">
                    {formatGameDate(party.gameDate)} {party.gameTime.substring(0, 5)}
                  </p>
                </div>
              </div>
              <div className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-left sm:w-auto sm:min-w-[170px] sm:text-right">
                <div className="flex flex-wrap items-center justify-between gap-x-4 sm:block">
                  <p className={mateMetaLabelClass}>
                    {summaryAmountLabel}
                  </p>
                  <p className="min-w-0 break-all text-right text-xl font-black text-primary sm:mt-2 sm:text-2xl">
                    {primaryAmount.toLocaleString()}원
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(6.5rem,40%)),1fr))] gap-2.5 sm:gap-3 md:grid-cols-4">
              <div className={`${insetPanelClass} col-span-full p-3 md:col-span-1`}>
                <p className={mateMetaLabelClass}>좌석</p>
                <p className="mt-1 min-w-0 text-body font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white line-clamp-2">{party.section}</p>
              </div>
              <div className={`${insetPanelClass} p-3`}>
                <p className={mateMetaLabelClass}>호스트</p>
                <p className="mt-1 min-w-0 break-keep text-body font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white">{party.hostName}</p>
              </div>
              {/* 모바일(2열)에서는 반쪽 타일(호스트·현재 상태)이 짝을 이루도록 전폭 타일을 맨 뒤로 보낸다. md 이상(4열)은 DOM 순서 그대로. */}
              <div className={`${insetPanelClass} order-last col-span-full p-3 md:order-none md:col-span-1`}>
                <p className={mateMetaLabelClass}>인증 정보</p>
                <p className="mt-1 min-w-0 break-keep text-body font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white">{summaryTrustLabel}</p>
              </div>
              <div className={`${insetPanelClass} p-3`}>
                <p className={mateMetaLabelClass}>현재 상태</p>
                <p className="mt-1 min-w-0 break-keep text-body font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white">{isSellingPaymentBlocked ? flowBadgeLabel : isSelling ? '구매 신청 가능' : '참여 신청 가능'}</p>
              </div>
            </div>
          </Card>

          {!isSelling && (
            <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${sectionCardClass}`}>
              <div className="flex items-center gap-2 mb-4">
                <MateMessageSquareIcon className="w-5 h-5 shrink-0 text-primary" />
                <h3 className="font-bold text-primary">소개 메시지</h3>
              </div>
              <p className="mb-4 text-body text-gray-500 dark:text-white">
                호스트가 승인할 때 참고합니다. 관람 스타일과 전달 방법을 간단히 적어주세요.
              </p>
              <label htmlFor="message" className="mb-2 block text-body font-semibold text-gray-900 dark:text-white">
                호스트에게 전달할 메시지
              </label>
              <Textarea
                id="message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="예: 3루에서 조용히 보는 편이고, 경기 30분 전에 도착해요."
                className="mate-apply-dock-clearance min-h-[120px] mb-2 border-gray-200 bg-white dark:border-border dark:bg-card/70"
                maxLength={200}
              />
              <p className="text-body text-gray-500 dark:text-white">
                {message.length}/200
              </p>
            </Card>
          )}

          {!isSelling && (
            <Card className={`mb-6 p-3 sm:p-6 ${sectionCardClass}`}>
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

            <Card className={`mb-6 p-[min(1.25rem,6.25vw)] sm:p-6 ${sectionCardClass}`}>
            <div className="flex items-center gap-2 mb-4">
              <MateWalletIcon className="w-5 h-5 shrink-0 text-primary" />
              <h3 className="font-bold text-primary">거래 기준 금액</h3>
            </div>

            <div className={`${insetPanelClass} p-[min(1rem,5vw)] sm:p-5`}>
              {!isSelling && (
                <div className="space-y-3">
                  <div className="flex flex-wrap justify-between gap-x-3">
                    <span className="text-gray-700 dark:text-white">티켓 가격</span>
                    <span className="min-w-0 break-all text-right text-gray-900 dark:text-white">
                      {ticketAmount.toLocaleString()}원
                    </span>
                  </div>
                  <SectionDivider />
                  <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <span className="font-bold text-gray-900 dark:text-white">
                      거래 기준 금액
                    </span>
                    <span className="min-w-0 break-all text-right text-lg font-bold text-primary">
                      {ticketAmount.toLocaleString()}원
                    </span>
                  </div>
                </div>
              )}

              {isSelling && (
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <span className="font-semibold text-gray-700 dark:text-white">티켓 판매가</span>
                  <span className="min-w-0 break-all text-right text-lg font-bold text-primary">
                    {sellingPrice.toLocaleString()}원
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className={`${insetPanelClass} p-[min(1rem,5vw)]`}>
                <div className="mb-3 flex items-center gap-2">
                  <MateShieldIcon className="w-4 h-4 shrink-0 text-primary" />
                  <h4 className="text-body font-bold text-gray-900 dark:text-white">정책 안내</h4>
                </div>
                <ul className="space-y-2 text-body text-gray-600 dark:text-white">
                  {policyHighlights.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={`${insetPanelClass} p-[min(1rem,5vw)]`}>
                <div className="mb-3 flex items-center gap-2">
                  <MateAlertTriangleIcon className="w-4 h-4 shrink-0 text-primary" />
                  <h4 className="text-body font-bold text-gray-900 dark:text-white">다음 단계</h4>
                </div>
                <ul className="space-y-2 text-body text-gray-600 dark:text-white">
                  {nextSteps.map((item) => (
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
                onClick={handleSubmit}
                disabled={!isSubmitReady || isSubmitting || isSellingPaymentBlocked}
                className="w-full bg-primary text-white sm:min-h-11"
                size="lg"
              >
                {submitLabel}
              </Button>

              {!isSelling && !isSubmitReady && (
                <p className="mt-2 text-center text-body text-gray-500 dark:text-white">
                  메시지를 10자 이상 입력해주세요
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className={`mobile-bottom-bar ${mateMobileBarClass} mx-4 sm:mx-auto sm:max-w-3xl lg:hidden`}>
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="min-w-0 flex-1 basis-[180px]">
              <p className={mateMetaLabelClass}>
                {summaryAmountLabel}
              </p>
              <p className="mt-1 min-w-0 break-all text-lg font-black text-primary dark:text-primary-light">
                {primaryAmount.toLocaleString()}원
              </p>
              {!isSelling && !isSubmitReady && (
                <p className="mt-1 text-body text-gray-500 dark:text-white">
                  메시지를 10자 이상 입력해주세요
                </p>
              )}
            </div>
            <Button
              data-testid="mate-apply-submit-mobile"
              onClick={handleSubmit}
              disabled={!isSubmitReady || isSubmitting || isSellingPaymentBlocked}
              className="w-full break-keep bg-primary text-white max-sm:px-3 sm:w-auto sm:min-w-[150px]"
              size="touchLg"
            >
              {submitLabel}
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
