import { useEffect, useState } from 'react';
import {
  fetchPendingReviewReminders,
  submitQuickMateReview,
  type PendingReviewItem,
  type PendingReviewReminderSummary,
} from '../../api/matePendingReviews';

const QUICK_REVIEW_TAGS = [
  '시간 약속을 잘 지켜요',
  '응원이 즐거웠어요',
  '소통이 친절해요',
  '다음에도 함께하고 싶어요',
] as const;

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const CARD_CLASS = 'mb-5 rounded-xl border border-border bg-card p-4';

interface MatePendingReviewCardProps {
  authUserId?: number | null;
  /** 주어지면 조회하지 않고 이 값으로 렌더링합니다 (Visual QA). */
  initialSummary?: PendingReviewReminderSummary;
}

export default function MatePendingReviewCard({
  authUserId,
  initialSummary,
}: MatePendingReviewCardProps) {
  const [items, setItems] = useState<PendingReviewItem[]>(initialSummary?.items ?? []);
  const [totalCount, setTotalCount] = useState(initialSummary?.totalPendingCount ?? 0);
  const [reloadKey, setReloadKey] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialSummary) return;

    if (!authUserId) {
      setItems([]);
      setTotalCount(0);
      setFeedback(null);
      return;
    }

    const controller = new AbortController();
    fetchPendingReviewReminders(5, controller.signal)
      .then((summary) => {
        if (controller.signal.aborted) return;
        setItems(summary.items ?? []);
        setTotalCount(summary.totalPendingCount ?? (summary.items?.length ?? 0));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
          setTotalCount(0);
        }
      });

    return () => controller.abort();
  }, [authUserId, reloadKey, initialSummary]);

  const current = items[0];

  if (!authUserId || dismissed || (!current && !feedback)) {
    return null;
  }

  const feedbackMessage = feedback ? (
    <p role="status" className="text-caption font-medium text-[hsl(var(--status-success-text))]">
      {feedback}
    </p>
  ) : null;

  const dismissButton = (label: string) => (
    <button
      type="button"
      onClick={() => setDismissed(true)}
      className={`min-h-11 min-w-11 shrink-0 rounded-lg text-caption font-medium text-muted-foreground hover:text-foreground ${FOCUS_RING}`}
    >
      {label}
    </button>
  );

  if (!current) {
    return (
      <section data-testid="mate-pending-review-card" aria-label="직관 메이트 후기 결과" className={CARD_CLASS}>
        <div className="flex items-center justify-between gap-3">
          {feedbackMessage}
          {dismissButton('닫기')}
        </div>
      </section>
    );
  }

  const roleLabel = current.revieweeRole === 'HOST' ? '호스트' : '동행 메이트';

  const handleQuickTagClick = (tag: string) => {
    setComment((prev) => {
      if (!prev.trim()) return tag;
      if (prev.includes(tag)) return prev;
      return `${prev.trim()} · ${tag}`.slice(0, 200);
    });
  };

  const handleSubmit = async () => {
    if (submitting || rating === null) return;
    setSubmitting(true);
    setErrorMessage(null);
    setFeedback(null);

    try {
      await submitQuickMateReview({
        partyId: current.partyId,
        revieweeHandle: current.revieweeHandle,
        rating,
        comment,
      });

      const remaining = items.slice(1);
      const remainingCount = Math.max(0, totalCount - 1);
      setItems(remaining);
      setTotalCount(remainingCount);
      setRating(null);
      setComment('');
      setFeedback(`${current.revieweeName}님에게 ${rating}점 후기를 남겼습니다.`);
      if (remaining.length === 0 && remainingCount > 0) {
        setReloadKey((key) => key + 1);
      }
    } catch {
      setErrorMessage('후기 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section data-testid="mate-pending-review-card" aria-label="미작성 직관 메이트 후기 리마인드" className={CARD_CLASS}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-caption text-muted-foreground tabular-nums">
            <span className="font-bold text-foreground">미작성 후기 {totalCount}건</span>
            {' · '}
            {current.gameDate ? `${current.gameDate} · ` : ''}
            {current.stadium}
            {current.section ? ` (${current.section})` : ''}
          </p>
          <h2 className="break-keep text-body font-bold text-foreground">
            {current.revieweeName}{' '}
            <span className="text-caption font-medium text-muted-foreground">
              ({roleLabel})님과의 직관은 어떠셨나요?
            </span>
          </h2>
        </div>
        {dismissButton('나중에')}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="별점 선택" className="flex items-center">
          {[1, 2, 3, 4, 5].map((score) => (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={rating === score}
              aria-label={`${score}점`}
              onClick={() => setRating(score)}
              className={`h-11 w-11 rounded-lg text-body ${FOCUS_RING} ${
                rating !== null && score <= rating
                  ? 'text-[hsl(var(--status-warning-text))]'
                  : 'text-muted-foreground'
              }`}
            >
              {rating !== null && score <= rating ? '★' : '☆'}
            </button>
          ))}
          <span className="ml-1.5 break-keep text-caption font-medium text-muted-foreground tabular-nums">
            {rating === null ? '별점을 선택해 주세요' : `${rating}.0점`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_REVIEW_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleQuickTagClick(tag)}
              className={`min-h-11 rounded-full border border-border px-3 text-caption font-medium text-foreground hover:bg-muted ${FOCUS_RING}`}
            >
              + {tag}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={comment}
          maxLength={200}
          onChange={(event) => setComment(event.target.value)}
          placeholder="한줄 후기를 남겨주세요 (선택, 최대 200자)"
          aria-label="한줄 후기"
          className={`min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-caption text-foreground placeholder:text-muted-foreground dark:bg-input/30 ${FOCUS_RING}`}
        />
        <button
          type="button"
          disabled={submitting || rating === null}
          onClick={handleSubmit}
          className={`min-h-11 shrink-0 rounded-lg bg-primary px-4 text-caption font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 ${FOCUS_RING}`}
        >
          {submitting ? '저장 중...' : '후기 바로 남기기'}
        </button>
      </div>

      {feedbackMessage ? <div className="mt-2">{feedbackMessage}</div> : null}
      {errorMessage && (
        <p role="alert" className="mt-2 text-caption font-medium text-destructive">
          {errorMessage}
        </p>
      )}
    </section>
  );
}
