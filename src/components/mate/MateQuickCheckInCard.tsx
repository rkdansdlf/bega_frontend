import { useEffect, useState } from 'react';
import { fetchMyCheckInStatus } from '../../api/mateCheckInStatus';
import { useCurrentTime } from '../../hooks/useCurrentTime';
import { getMateCheckInWindow } from '../../utils/mateCheckInWindow';
import { Button } from '../ui/button';

export interface MateQuickCheckInCardProps {
  partyId: number;
  gameDate: string;
  gameTime: string;
  onOpenCheckInPage: () => void;
  initialCheckedIn?: boolean;
  initialNow?: Date;
}

const formatRemaining = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}분`;
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`;
};

export default function MateQuickCheckInCard({
  partyId,
  gameDate,
  gameTime,
  onOpenCheckInPage,
  initialCheckedIn,
  initialNow,
}: MateQuickCheckInCardProps) {
  const currentTime = useCurrentTime(60_000);
  const [checkedIn, setCheckedIn] = useState<boolean | null>(initialCheckedIn ?? null);
  const window = getMateCheckInWindow(gameDate, gameTime, initialNow ?? currentTime);
  const isGameDay = window !== null;

  useEffect(() => {
    if (initialCheckedIn !== undefined || !isGameDay) return undefined;
    const controller = new AbortController();
    void fetchMyCheckInStatus(partyId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setCheckedIn(value);
      })
      .catch(() => {
        // 상태를 모르면 카드를 띄우지 않는다. 기존 체크인 버튼은 그대로 남는다.
        if (!controller.signal.aborted) setCheckedIn(null);
      });
    return () => controller.abort();
  }, [partyId, isGameDay, initialCheckedIn]);

  if (!window || checkedIn === null) {
    return null;
  }

  const message = checkedIn
    ? '체크인을 완료했습니다.'
    : window.phase === 'started'
      ? '경기가 시작됐습니다. 아직 체크인하지 않았어요.'
      : `경기 시작까지 ${formatRemaining(window.minutesUntilStart)} 남았습니다.`;

  return (
    <section
      aria-label="경기 당일 체크인"
      data-testid="mate-quick-checkin-card"
      data-phase={checkedIn ? 'done' : window.phase}
      className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-white p-4 shadow-sm [overflow-wrap:anywhere] dark:bg-card"
    >
      <div className="min-w-0 flex-1 basis-48">
        <h3 className="break-keep text-sm font-extrabold text-gray-900 dark:text-white">오늘 직관 체크인</h3>
        <p className="mt-1 break-keep text-sm text-gray-600 dark:text-white/80">{message}</p>
      </div>
      {!checkedIn && (
        <Button type="button" size="touch" onClick={onOpenCheckInPage} className="w-full font-bold sm:w-auto">
          지금 체크인
        </Button>
      )}
    </section>
  );
}
