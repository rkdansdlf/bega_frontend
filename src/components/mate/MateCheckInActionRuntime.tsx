import { cn } from '../../lib/utils';
import {
  mateInsetPanelClass,
  mateMetaLabelClass,
  mateMobileBarClass,
  mateSectionCardClass,
} from '../../utils/mateFlowUi';
import { MateCheckCircleIcon, MateLoaderIcon } from '../icons/MateFlowIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

interface MateCheckInActionRuntimeProps {
  isCheckedIn: boolean;
  isChecking: boolean;
  allCheckedIn: boolean;
  isHost: boolean;
  checkedInCount: number;
  totalParticipants: number;
  onCheckIn: () => void;
  onComplete: () => void;
  onNavigateToChat: () => void;
}

export default function MateCheckInActionRuntime({
  isCheckedIn,
  isChecking,
  allCheckedIn,
  isHost,
  checkedInCount,
  totalParticipants,
  onCheckIn,
  onComplete,
  onNavigateToChat,
}: MateCheckInActionRuntimeProps) {
  const safeTotalParticipants = Number.isFinite(totalParticipants)
    ? Math.max(0, Math.trunc(totalParticipants))
    : 0;
  const safeCheckedInCount = Number.isFinite(checkedInCount)
    ? Math.min(safeTotalParticipants, Math.max(0, Math.trunc(checkedInCount)))
    : 0;
  const primaryMobileAction = !isCheckedIn
    ? {
      label: isChecking ? '처리 중...' : '체크인하기',
      onClick: onCheckIn,
      disabled: isChecking,
      className: 'bg-primary text-white',
    }
    : allCheckedIn
      ? {
        label: '목록으로 돌아가기',
        onClick: onComplete,
        disabled: false,
        className: 'bg-primary text-white',
      }
      : null;
  const mobileSummary = !isCheckedIn
    ? `${safeCheckedInCount}/${safeTotalParticipants}명 체크인 완료`
    : allCheckedIn
      ? `${safeCheckedInCount}/${safeTotalParticipants}명 · 전원 체크인 완료`
      : isHost
        ? `${safeCheckedInCount}/${safeTotalParticipants}명 · 참여자 도착 확인 중`
        : `${safeCheckedInCount}/${safeTotalParticipants}명 · 다른 참여자의 체크인을 기다리는 중`;

  return (
    <div data-testid="mate-check-in-action-runtime" className="min-w-0">
      <Card className={`hidden overflow-hidden p-5 lg:sticky lg:top-6 lg:flex ${mateSectionCardClass}`}>
        <div className="min-w-0">
          <p className={mateMetaLabelClass}>
            우선 작업
          </p>
          <h3 className="mt-2 text-lg font-black text-gray-900 dark:text-white">지금 해야 할 일</h3>
          <p className="mt-2 text-body leading-6 text-gray-600 dark:text-white">
            {!isCheckedIn
              ? '먼저 본인 체크인을 완료하세요. 그 다음 그룹 진행률을 확인하면 됩니다.'
              : allCheckedIn
                ? '전체 체크인이 마무리되었습니다. 목록으로 돌아가 다음 파티를 찾아보세요.'
                : isHost
                  ? '다른 참여자의 도착 상태를 확인하고 필요하면 채팅에서 위치를 조율하세요.'
                  : '다른 참여자가 도착할 때까지 채팅에서 위치와 시간을 다시 맞출 수 있습니다.'}
          </p>

          <div className="mt-4 space-y-2">
            {!isCheckedIn ? (
              <Button
                data-testid="mate-check-in-desktop-check-in"
                onClick={onCheckIn}
                disabled={isChecking}
                className="w-full bg-primary text-white sm:min-h-[max(44px,2.25rem)]"
              >
                {isChecking ? (
                  <>
                    <MateLoaderIcon className="mr-2 h-4 w-4 animate-spin" />
                    처리 중...
                  </>
                ) : (
                  <>
                    <MateCheckCircleIcon className="mr-2 h-4 w-4" />
                    체크인하기
                  </>
                )}
              </Button>
            ) : allCheckedIn ? (
              <Button
                data-testid="mate-check-in-desktop-complete"
                onClick={onComplete}
                className="w-full bg-primary text-white sm:min-h-[max(44px,2.25rem)]"
              >
                목록으로 돌아가기
              </Button>
            ) : (
              <div className={`${mateInsetPanelClass} p-4 text-body text-gray-600 dark:text-white`}>
                {isHost ? '아직 도착하지 않은 참여자를 기다리는 중입니다.' : '다른 참여자의 체크인 완료를 기다리는 중입니다.'}
              </div>
            )}

            <Button
              data-testid="mate-check-in-desktop-chat"
              variant="outline"
              className="w-full border-primary text-primary hover:bg-primary/10 dark:text-primary-light sm:min-h-[max(44px,2.25rem)]"
              onClick={onNavigateToChat}
            >
              채팅으로 이동
            </Button>
          </div>

          <div className={`${mateInsetPanelClass} mt-4 p-4`}>
            <p className="text-body font-semibold text-gray-900 dark:text-white">체크인 기준</p>
            <ul className="mt-3 space-y-2 text-body text-gray-600 dark:text-white">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>내가 체크인하면 전체 진행률에 반영됩니다.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>QR 코드와 4자리 코드 중 어느 것으로 체크인해도 똑같이 기록됩니다.</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>모두 체크인하면 완료됩니다.</span>
              </li>
            </ul>
          </div>
        </div>
      </Card>

      <div
        data-testid="mate-check-in-mobile-bar"
        aria-live="polite"
        className={`${mateMobileBarClass} lg:hidden`}
      >
        <div className="mx-auto min-w-0 max-w-6xl overflow-hidden">
          <div className="min-w-0">
            <p className={mateMetaLabelClass}>
              체크인 요약
            </p>
            <p className="mt-1 max-w-full text-body font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white">
              {mobileSummary}
            </p>
          </div>
          <div className={cn('mt-3 grid min-w-0 gap-2', primaryMobileAction ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))]' : 'grid-cols-1')}>
            <Button
              data-testid="mate-check-in-mobile-chat"
              onClick={onNavigateToChat}
              variant="outline"
              size="touch"
              className="min-w-0 w-full border-primary px-3 text-primary hover:bg-primary/10"
            >
              채팅으로
            </Button>
            {primaryMobileAction ? (
              <Button
                data-testid="mate-check-in-mobile-primary"
                onClick={primaryMobileAction.onClick}
                disabled={primaryMobileAction.disabled}
                size="touch"
                className={cn('min-w-0 w-full px-3', primaryMobileAction.className)}
              >
                {primaryMobileAction.label}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
