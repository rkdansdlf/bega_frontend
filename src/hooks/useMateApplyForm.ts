import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { createApplication } from '../api/mate';
import { getApiErrorStatus } from '../api/errorStatus';
import type { TicketInfo } from '../api/ticket';
import type { Party } from '../types/mate';
import { getApiErrorMessage } from '../utils/errorUtils';
import { buildLoginPath, getCurrentRelativeUrl } from '../utils/loginRedirect';
import {
  clearMateApplyDraft,
  loadMateApplyDraft,
  saveMateApplyDraft,
} from '../utils/mateApplyDraft';
import { validateMateApplyMessage } from '../utils/mateValidation';
import { formatStadiumDisplayName } from '../utils/stadiumDisplay';
import { isViewerQueryScopeCurrent } from '../utils/viewerQueryScope';
import {
  setMatePartyMyApplicationQueryData,
  updateMatePartyApplicationsQueryData,
} from './mateApplyRoute';
import { useViewerQueryScope } from './useViewerQueryScope';

export interface MateApplyPaymentCapabilityState {
  isPending: boolean;
  isError: boolean;
  sellingPaymentRequired: boolean;
}

export interface MateApplyPresentation {
  isSelling: boolean;
  isSellingPaymentBlocked: boolean;
  paymentCapabilityNotice: string;
  reservationDepositAmount: number;
  ticketAmount: number;
  sellingPrice: number;
  primaryAmount: number;
  submitLabel: string;
  flowBadgeLabel: string;
  flowDescription: string;
  policyHighlights: string[];
  nextSteps: string[];
  isSubmitReady: boolean;
  summaryAmountLabel: string;
  summaryTrustLabel: string;
  stadiumDisplayName: string;
}

export function deriveMateApplyPresentation({
  party,
  paymentCapabilityState,
  isSubmitting,
  message,
}: {
  party: Party;
  paymentCapabilityState: MateApplyPaymentCapabilityState;
  isSubmitting: boolean;
  message: string;
}): MateApplyPresentation {
  const isSelling = party.status === 'SELLING';
  const isSellingPaymentBlocked = isSelling && (
    paymentCapabilityState.isPending
    || paymentCapabilityState.isError
    || paymentCapabilityState.sellingPaymentRequired
  );
  const paymentCapabilityNotice = paymentCapabilityState.isError
    ? '구매 가능 여부를 확인하지 못해 신청을 잠시 막았어요. 새로고침 후 다시 시도해 주세요.'
    : paymentCapabilityState.isPending
      ? '구매 가능 여부를 확인하는 중입니다.'
      : '지금은 티켓 구매 신청을 받을 수 없어요. 앱 결제 기능을 준비하고 있습니다.';

  const reservationDepositAmount = party.reservationDepositAmount || 0;
  const ticketAmount = party.ticketPrice || 0;
  const sellingPrice = party.price || 0;
  const primaryAmount = isSelling
    ? sellingPrice
    : (reservationDepositAmount > 0 ? reservationDepositAmount : ticketAmount);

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

  return {
    isSelling,
    isSellingPaymentBlocked,
    paymentCapabilityNotice,
    reservationDepositAmount,
    ticketAmount,
    sellingPrice,
    primaryAmount,
    submitLabel,
    flowBadgeLabel,
    flowDescription,
    policyHighlights,
    nextSteps,
    isSubmitReady: isSelling || message.length >= 10,
    summaryAmountLabel: isSelling
      ? '구매 신청 금액'
      : (reservationDepositAmount > 0 ? '예약금' : '거래 기준 금액'),
    summaryTrustLabel: party.ticketVerified ? '호스트 티켓 인증' : '티켓 인증 확인 전',
    stadiumDisplayName: formatStadiumDisplayName(party.stadium),
  };
}

interface UseMateApplyFormParams {
  id: string | undefined;
  party: Party | null;
  currentUserId: number | null;
  returnTo: string | null;
  socialVerified: boolean | undefined;
  paymentCapabilityState: MateApplyPaymentCapabilityState;
  initialState?: {
    message: string;
    isSubmitting: boolean;
    showVerificationDialog: boolean;
    ticketVerified: boolean;
    ticketInfo: TicketInfo | null;
  };
  isVisualQaOverride: boolean;
  navigate: NavigateFunction;
  logout: (silent?: boolean) => void;
}

export function useMateApplyForm({
  id,
  party,
  currentUserId,
  returnTo,
  socialVerified,
  paymentCapabilityState,
  initialState,
  isVisualQaOverride,
  navigate,
  logout,
}: UseMateApplyFormParams) {
  const queryClient = useQueryClient();
  const viewerScope = useViewerQueryScope();

  const [message, setMessage] = useState(() => initialState?.message ?? '');
  const [isSubmitting, setIsSubmitting] = useState(() => initialState?.isSubmitting ?? false);
  const [showVerificationDialog, setShowVerificationDialog] = useState(
    () => initialState?.showVerificationDialog ?? false,
  );
  const [ticketVerified, setTicketVerified] = useState(() => initialState?.ticketVerified ?? false);
  const [ticketInfo, setTicketInfo] = useState<TicketInfo | null>(
    () => initialState?.ticketInfo ?? null,
  );
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);
  const [draftViewerId, setDraftViewerId] = useState(currentUserId);
  const restoredDraftIdentityRef = useRef<string | null>(null);
  const previousDraftIdentityRef = useRef<{ partyId: string; viewerId: number | null } | null>(null);

  const redirectToLogin = (replace = false) => {
    logout(true);
    navigate(buildLoginPath(getCurrentRelativeUrl()), replace ? { replace: true } : undefined);
  };

  useEffect(() => {
    if (isVisualQaOverride || !id) {
      return;
    }

    const previousDraftIdentity = previousDraftIdentityRef.current;
    if (previousDraftIdentity
      && previousDraftIdentity.viewerId === currentUserId
      && previousDraftIdentity.partyId !== id) {
      clearMateApplyDraft(previousDraftIdentity.partyId, previousDraftIdentity.viewerId);
    }

    previousDraftIdentityRef.current = { partyId: id, viewerId: currentUserId };
  }, [currentUserId, id, isVisualQaOverride]);

  useEffect(() => {
    if (isVisualQaOverride) {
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
  }, [currentUserId, id, isVisualQaOverride]);

  useEffect(() => {
    if (isVisualQaOverride) return;
    setIsSubmitting(false);
    setShowVerificationDialog(false);
  }, [viewerScope.sessionEpoch, viewerScope.viewerId, isVisualQaOverride]);

  useEffect(() => {
    if (isVisualQaOverride || !id || !isDraftHydrated || draftViewerId !== currentUserId) {
      return;
    }

    saveMateApplyDraft(id, currentUserId, {
      message,
      ticketVerified,
      ticketInfo,
    });
  }, [currentUserId, draftViewerId, id, isDraftHydrated, isVisualQaOverride, message, ticketInfo, ticketVerified]);

  const presentation = party
    ? deriveMateApplyPresentation({
      party,
      paymentCapabilityState,
      isSubmitting,
      message,
    })
    : null;

  const handleSubmit = async () => {
    if (!party || !presentation) {
      return;
    }

    if (presentation.isSellingPaymentBlocked) {
      toast.error(presentation.paymentCapabilityNotice);
      return;
    }

    if (!currentUserId) {
      redirectToLogin();
      return;
    }

    if (!presentation.isSelling) {
      const validationError = validateMateApplyMessage(message);
      if (validationError) {
        toast.warning(validationError);
        return;
      }
    }

    const submissionScope = viewerScope;
    setIsSubmitting(true);

    const applyMessage = message || (
      presentation.isSelling ? '티켓 구매 신청합니다.' : '함께 즐거운 관람 부탁드립니다.'
    );

    try {
      if (presentation.isSelling && presentation.primaryAmount <= 0) {
        throw new Error('판매 가격 정보가 올바르지 않습니다.');
      }

      const createdApplication = await createApplication({
        partyId: party.id,
        message: applyMessage,
        verificationToken: presentation.isSelling ? null : ticketInfo?.verificationToken ?? null,
        ticketVerified: presentation.isSelling ? false : ticketVerified,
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
      toast.success(presentation.isSelling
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

  return {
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
  };
}
