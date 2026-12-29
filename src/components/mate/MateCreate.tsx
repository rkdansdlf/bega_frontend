import { lazy, Suspense } from 'react';
import { OptimizedImage } from '../common/OptimizedImage';
import grassDecor from '../../assets/3aa01761d11828a81213baa8e622fec91540199d.webp';
import {
  MateCreateChevronLeftIcon as MateChevronLeftIcon,
  MateCreateChevronRightIcon as MateChevronRightIcon,
} from '../icons/MateCreateIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import {
  useMateCreateController,
  type UseMateCreateControllerReturn,
} from '../../hooks/useMateCreateController';
import type { PartyFormData } from '../../utils/mateCreateDraft';
import MateTicketAutoFillSummary from './MateTicketAutoFillSummary';

const MateCreateTicketStep = lazy(() => import('./MateCreateTicketStep'));
const MateCreateMatchStep = lazy(() => import('./MateCreateMatchStep'));
const MateCreateSeatStep = lazy(() => import('./MateCreateSeatStep'));
const MateCreateDescriptionStep = lazy(() => import('./MateCreateDescriptionStep'));
const MateCreateConfirmDialog = lazy(() => import('./MateCreateConfirmDialog'));
const VerificationRequiredDialog = lazy(() => import('../common/VerificationRequiredDialog'));

function MateCreateStepFallback() {
  return (
    <div
      data-testid="mate-create-step-fallback"
      role="status"
      aria-busy="true"
      className="min-w-0 py-16 text-center text-body text-gray-500 dark:text-white"
    >
      단계 로딩 중...
    </div>
  );
}

export type MateCreateVisualQaPhase =
  | 'ticket-fallback'
  | 'ticket-runtime'
  | 'match-fallback'
  | 'match-runtime'
  | 'seat-fallback'
  | 'seat-runtime'
  | 'description-fallback'
  | 'description-runtime'
  | 'confirm-fallback'
  | 'confirm-runtime'
  | 'verification-fallback'
  | 'verification-runtime';

export type MateCreateVisualQaStateOverride = {
  controller: Partial<UseMateCreateControllerReturn>;
  phase: MateCreateVisualQaPhase;
};

type MateCreateProps = {
  visualQaStateOverride?: MateCreateVisualQaStateOverride;
};

export default function MateCreate({
  visualQaStateOverride: requestedVisualQaStateOverride,
}: MateCreateProps = {}) {
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : requestedVisualQaStateOverride;
  const liveController = useMateCreateController({
    suppressExternalEffects: visualQaStateOverride != null,
  });
  const controller = visualQaStateOverride
    ? { ...liveController, ...visualQaStateOverride.controller }
    : liveController;
  const {
    createStep,
    canGoNext,
    canGoPrev,
    isScanning,
    isSubmitting,
    isSubmitDisabled,
    isLoadingMatches,
    isConfirming,
    availableMatches,
    errorType,
    formData,
    formErrors,
    updateFormData,
    goNext,
    goPrev,
    goToStep,
    isSocialVerificationMissing,
    confirmSubmit,
    cancelSubmit,
    retry,
    availableCategoryKeys,
    blockedStepMessage,
    fileErrorMessage,
    handleBack,
    handleDescriptionBlur,
    handleDescriptionChange,
    handleFileUpload,
    handleSubmit,
    knownStadiumNames,
    matchLoadErrorMessage,
    progressValue,
    selectMatch,
    setShowVerificationDialog,
    showVerificationDialog,
    ticketAutoFillSummary,
    dismissTicketAutoFillSummary,
  } = controller;
  const phase = visualQaStateOverride?.phase;
  const safeProgressValue = Number.isFinite(progressValue)
    ? Math.min(100, Math.max(0, progressValue))
    : 0;

  return (
    <div
      data-testid="mate-create"
      className="min-h-dvh min-w-0 overflow-x-clip break-keep bg-gray-50 [overflow-wrap:break-word] transition-colors duration-200 dark:bg-background"
    >
      <OptimizedImage
        src={grassDecor}
        alt=""
        className="fixed bottom-0 left-0 w-full h-24 object-cover object-top z-0 pointer-events-none opacity-30"
        width={2000}
        height={2000}
        sizes="100vw"
        fetchPriority="low"
      />

      <div className="relative z-10 mx-auto min-w-0 max-w-3xl px-[min(1rem,5vw)] pb-24 pt-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-6 sm:mb-8">
          <Button
            data-testid="mate-create-back"
            variant="ghost"
            size="touch"
            onClick={handleBack}
            className="-ml-2 mb-3 dark:text-white sm:mb-4 sm:ml-0"
          >
            <MateChevronLeftIcon className="w-4 h-4 mr-2" />
            뒤로
          </Button>
          <h1 className="mb-2 break-keep text-3xl sm:text-4xl text-primary [overflow-wrap:anywhere]">
            직관메이트 파티 만들기
          </h1>
          <p className="text-body text-gray-600 dark:text-white sm:text-base">단계별로 파티 정보를 입력해주세요</p>
        </div>

        <div className="mb-6 sm:mb-8">
          <div className="flex justify-between mb-2">
            <span className="text-body text-gray-600 dark:text-white">단계 {createStep} / 4</span>
            <span className="text-body text-primary">
              {safeProgressValue.toFixed(0)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-primary/20">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={safeProgressValue}
              className="h-full bg-primary transition-[width] duration-300"
              style={{ width: `${safeProgressValue}%` }}
            />
          </div>
        </div>

        {phase === undefined && isSocialVerificationMissing && !showVerificationDialog && (
          <div
            data-testid="mate-create-verification-notice"
            role="status"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-body text-amber-800 dark:border-amber-900 dark:bg-amber-950/25 dark:text-amber-200"
          >
            <p className="font-semibold">파티를 만들려면 소셜 계정 연동이 필요해요.</p>
            <p className="mt-1 [overflow-wrap:anywhere]">
              연동하지 않으면 마지막 단계에서 파티를 만들 수 없어요. 입력한 내용은 임시 저장돼요.
            </p>
            <Button
              type="button"
              variant="outline"
              size="touch"
              data-testid="mate-create-verification-notice-action"
              onClick={() => setShowVerificationDialog(true)}
              className="mt-3"
            >
              계정 연동 안내 보기
            </Button>
          </div>
        )}

        {phase === undefined && createStep > 1 && !formData.ticketFile && (
          <div
            data-testid="mate-create-ticket-reupload-notice"
            role="status"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-body text-amber-800 dark:border-amber-900 dark:bg-amber-950/25 dark:text-amber-200"
          >
            <p className="font-semibold">임시저장한 내용을 불러왔어요.</p>
            <p className="mt-1 [overflow-wrap:anywhere]">
              티켓 사진은 저장되지 않아 다시 올려야 파티를 만들 수 있어요. 지금 입력한 내용은 그대로 유지됩니다.
            </p>
            <Button
              type="button"
              variant="outline"
              size="touch"
              data-testid="mate-create-ticket-reupload-action"
              onClick={() => goToStep(1)}
              className="mt-3"
            >
              1단계에서 티켓 다시 올리기
            </Button>
          </div>
        )}

        {phase === undefined
          && (createStep === 2 || createStep === 3)
          && ticketAutoFillSummary && (
            <MateTicketAutoFillSummary
              summary={ticketAutoFillSummary}
              onDismiss={dismissTicketAutoFillSummary}
            />
          )}

        <Card className="min-w-0 px-[min(1.25rem,6.25vw)] py-5 sm:p-8">
          {createStep === 1 && (
            phase === 'ticket-fallback' ? <MateCreateStepFallback /> : (
              <Suspense fallback={<MateCreateStepFallback />}>
                <MateCreateTicketStep
                  isScanning={isScanning}
                  ticketFile={formData.ticketFile}
                  fileErrorMessage={fileErrorMessage}
                  errorType={errorType}
                  retry={retry}
                  onFileUpload={handleFileUpload}
                  updateFormData={updateFormData as (data: Partial<PartyFormData>) => void}
                  goNext={goNext}
                />
              </Suspense>
            )
          )}

          {createStep === 2 && (
            phase === 'match-fallback' ? <MateCreateStepFallback /> : (
              <Suspense fallback={<MateCreateStepFallback />}>
                <MateCreateMatchStep
                  formData={formData}
                  matchLoadErrorMessage={matchLoadErrorMessage}
                  isLoadingMatches={isLoadingMatches}
                  availableMatches={availableMatches}
                  retry={retry}
                  selectMatch={selectMatch}
                  updateFormData={updateFormData as (data: Partial<PartyFormData>) => void}
                  knownStadiumNames={knownStadiumNames}
                />
              </Suspense>
            )
          )}

          {createStep === 3 && (
            phase === 'seat-fallback' ? <MateCreateStepFallback /> : (
              <Suspense fallback={<MateCreateStepFallback />}>
                <MateCreateSeatStep
                  formData={formData}
                  availableCategoryKeys={availableCategoryKeys}
                  updateFormData={updateFormData as (data: Partial<PartyFormData>) => void}
                />
              </Suspense>
            )
          )}

          {createStep === 4 && (
            phase === 'description-fallback' ? <MateCreateStepFallback /> : (
              <Suspense fallback={<MateCreateStepFallback />}>
                <MateCreateDescriptionStep
                  formData={formData}
                  formErrors={formErrors}
                  onDescriptionChange={handleDescriptionChange}
                  onDescriptionBlur={handleDescriptionBlur}
                />
              </Suspense>
            )
          )}

          {/* Navigation Buttons */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:gap-4">
            {createStep > 1 && (
              <Button
                data-testid="mate-create-prev"
                variant="outline"
                size="touch"
                onClick={goPrev}
                disabled={!canGoPrev}
                className="flex-1"
              >
                이전
              </Button>
            )}
            {createStep < 4 ? (
              <Button
                data-testid="mate-create-next"
                size="touch"
                onClick={goNext}
                disabled={!canGoNext}
                className="flex-1 text-white bg-primary"
              >
                다음
                <MateChevronRightIcon className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button
                data-testid="mate-create-submit"
                size="touch"
                onClick={handleSubmit}
                disabled={isSubmitDisabled}
                className="flex-1 text-white bg-primary"
              >
                파티 만들기
              </Button>
            )}
          </div>
          {blockedStepMessage && (
            <p className={`mt-3 min-w-0 text-center text-body [overflow-wrap:anywhere] ${createStep === 4 ? 'text-red-600 dark:text-red-500' : 'text-amber-600'}`}>
              {blockedStepMessage}
            </p>
          )}
        </Card>
      </div>

      {isConfirming && (
        phase === 'confirm-fallback' ? (
          <div
            data-testid="mate-create-confirm-fallback"
            role="status"
            aria-busy="true"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          >
            <div className="w-full max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-6 text-center text-body text-muted-foreground shadow-dialog sm:max-w-md">
              파티 생성 확인 화면을 준비하고 있습니다.
            </div>
          </div>
        ) : (
          <Suspense fallback={(
            <div
              data-testid="mate-create-confirm-fallback"
              role="status"
              aria-busy="true"
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
            >
              <div className="w-full max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-6 text-center text-body text-muted-foreground shadow-dialog sm:max-w-md">
                파티 생성 확인 화면을 준비하고 있습니다.
              </div>
            </div>
          )}>
            <MateCreateConfirmDialog
              formData={formData}
              isSubmitting={isSubmitting}
              onCancel={cancelSubmit}
              onConfirm={confirmSubmit}
            />
          </Suspense>
        )
      )}

      {showVerificationDialog && (
        phase === 'verification-fallback' ? (
          <div
            data-testid="mate-create-verification-fallback"
            role="status"
            aria-busy="true"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          >
            <div className="w-full max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-6 text-center text-body text-muted-foreground shadow-dialog sm:max-w-md">
              본인 인증 안내를 준비하고 있습니다.
            </div>
          </div>
        ) : (
          <Suspense fallback={(
            <div
              data-testid="mate-create-verification-fallback"
              role="status"
              aria-busy="true"
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
            >
              <div className="w-full max-w-[calc(100vw-2rem)] rounded-xl border bg-background p-6 text-center text-body text-muted-foreground shadow-dialog sm:max-w-md">
                본인 인증 안내를 준비하고 있습니다.
              </div>
            </div>
          )}>
            <VerificationRequiredDialog
              isOpen={showVerificationDialog}
              onClose={() => setShowVerificationDialog(false)}
              returnPath="/mate/create"
            />
          </Suspense>
        )
      )}
    </div>
  );
}
