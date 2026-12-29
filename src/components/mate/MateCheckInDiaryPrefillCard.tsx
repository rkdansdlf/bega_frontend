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
}

export default function MateCheckInDiaryPrefillCard({
  partyId,
}: MateCheckInDiaryPrefillCardProps) {
  const navigate = useNavigate();
  const [prefill, setPrefill] = useState<CheckInDiaryPrefill | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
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
  }, [partyId]);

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

  return (
    <section
      data-testid="mate-checkin-diary-prefill-card"
      aria-label="직관 일기 원클릭 연동"
      className="mt-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white p-4 shadow-sm dark:border-emerald-800/60 dark:from-emerald-950/30 dark:to-gray-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              체크인 완료! 직관 일기 바로 남기기
            </h3>
            {prefill.alreadyWritten ? (
              <span
                data-testid="mate-checkin-diary-written-badge"
                className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"
              >
                작성 완료
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
            {prefill.stadium} · {prefill.section}
            {prefill.seatDetail ? ` ${prefill.seatDetail}` : ''} ({prefill.gameDate})
          </p>
          {prefill.suggestedMemo ? (
            <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
              “{prefill.suggestedMemo}”
            </p>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="mate-checkin-diary-prefill-cta"
          onClick={handleOpenDiary}
          className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          {prefill.alreadyWritten ? '작성한 일기 보기' : '직관 일기 자동 채우기'}
        </button>
      </div>
    </section>
  );
}
