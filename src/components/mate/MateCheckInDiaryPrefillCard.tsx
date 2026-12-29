import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchCheckInDiaryPrefill,
  type CheckInDiaryPrefill,
} from '../../api/mateCheckInDiaryPrefill';
import { useAuthStore } from '../../store/authStore';
import { useDiaryStore } from '../../store/diaryStore';

interface MateCheckInDiaryPrefillCardProps {
  partyId: number | string;
  /** 주어지면 조회하지 않고 이 값으로 렌더링합니다 (Visual QA). */
  initialPrefill?: CheckInDiaryPrefill;
}

export default function MateCheckInDiaryPrefillCard({
  partyId,
  initialPrefill,
}: MateCheckInDiaryPrefillCardProps) {
  const navigate = useNavigate();
  const [prefill, setPrefill] = useState<CheckInDiaryPrefill | null>(initialPrefill ?? null);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    if (initialPrefill) return;

    const controller = new AbortController();
    setIsFailed(false);

    fetchCheckInDiaryPrefill(partyId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setPrefill(data);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') {
          return;
        }
        setIsFailed(true);
      });

    return () => controller.abort();
  }, [partyId, initialPrefill]);

  if (isFailed || !prefill || !prefill.eligible) {
    return null;
  }

  const targetPath =
    prefill.diaryEditorPath ||
    (prefill.gameDate ? `/mypage?view=diaryEditor&date=${prefill.gameDate}` : '/mypage?view=diaryEditor');

  const handleOpenDiary = () => {
    if (!prefill.alreadyWritten && prefill.gameDate) {
      const diaryStore = useDiaryStore.getState();
      // 편집기는 현재 사용자의 초안만 읽으므로 소유자를 먼저 맞춘다.
      diaryStore.setViewerId(useAuthStore.getState().user?.id ?? null);
      diaryStore.setPendingDraft({
        date: prefill.gameDate,
        section: prefill.section ?? '',
        block: prefill.seatDetail ?? '',
        memo: prefill.suggestedMemo ?? '',
      });
    }
    navigate(targetPath);
  };

  const seat = [prefill.section, prefill.seatDetail].filter(Boolean).join(' ');
  const summary = [prefill.stadium, seat, prefill.gameDate].filter(Boolean).join(' · ');

  return (
    <section
      data-testid="mate-checkin-diary-prefill-card"
      aria-label="직관 일기 원클릭 연동"
      className="mt-4 rounded-xl border border-border bg-card p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-keep text-body font-bold text-foreground">
              체크인 완료! 직관 일기 바로 남기기
            </h3>
            {prefill.alreadyWritten ? (
              <span
                data-testid="mate-checkin-diary-written-badge"
                className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-caption font-bold text-foreground"
              >
                작성 완료
              </span>
            ) : null}
          </div>
          <p className="mt-1 break-keep text-caption text-muted-foreground [overflow-wrap:anywhere]">
            {summary}
          </p>
          {!prefill.alreadyWritten && prefill.suggestedMemo ? (
            <p className="mt-1 break-keep text-caption text-muted-foreground [overflow-wrap:anywhere]">
              “{prefill.suggestedMemo}”
            </p>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="mate-checkin-diary-prefill-cta"
          onClick={handleOpenDiary}
          className="min-h-11 shrink-0 rounded-lg bg-primary px-4 text-caption font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {prefill.alreadyWritten ? '작성한 일기 보기' : '직관 일기 자동 채우기'}
        </button>
      </div>
    </section>
  );
}
