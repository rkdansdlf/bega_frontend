import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { formatDate } from '../../utils/predictionDates';
import {
  PredictionChevronLeftIcon,
  PredictionChevronRightIcon,
  PredictionTrendingUpIcon,
} from './PredictionShellIcons';
import { PREDICTION_BRAND_SURFACE_CLASS } from './predictionUiTokens';

interface PredictionMatchTabEmptyStateProps {
  currentDate: string;
  isToday: boolean;
  nearestNavigationDate: { date: string; isPast: boolean } | null;
  canMovePrevDate: boolean;
  canMoveNextDate: boolean;
  onPrevDate: () => void;
  onNextDate: () => void;
  onNearestNavigation: () => void;
}

export default function PredictionMatchTabEmptyState({
  currentDate,
  isToday,
  nearestNavigationDate,
  canMovePrevDate,
  canMoveNextDate,
  onPrevDate,
  onNextDate,
  onNearestNavigation,
}: PredictionMatchTabEmptyStateProps) {
  return (
    <Card className={`${PREDICTION_BRAND_SURFACE_CLASS} relative flex min-h-[220px] flex-col items-center justify-center overflow-hidden rounded-xl border-0 p-5 text-center sm:min-h-[260px] sm:p-7 md:min-h-[300px]`}>
      <svg viewBox="0 0 400 220" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M200 210 L80 120 L200 30 L320 120 Z" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="1.5" />
        <path d="M30 230 A200 200 0 0 1 370 230" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="1.5" />
        <circle cx="200" cy="120" r="26" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="1.5" />
      </svg>
      <div className="hidden md:block">
        <button
          type="button"
          onClick={onPrevDate}
          disabled={!canMovePrevDate}
          aria-label="이전 날짜 보기"
          className="absolute left-6 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
        >
          <PredictionChevronLeftIcon size={36} />
        </button>
        <button
          type="button"
          onClick={onNextDate}
          disabled={!canMoveNextDate}
          aria-label="다음 날짜 보기"
          className="absolute right-6 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
        >
          <PredictionChevronRightIcon size={36} />
        </button>
      </div>

      <PredictionTrendingUpIcon className="relative mb-4 h-8 w-8 text-white/80" />
      <div className="relative mb-3">
        <p className="text-13 font-semibold tabular-nums text-white/80">
          {formatDate(currentDate)}
        </p>
      </div>
      <h3 className="relative mb-2 text-20 font-extrabold tracking-normal text-white">
        {isToday ? '오늘은 경기가 없습니다' : '선택한 날짜에 경기가 없습니다'}
      </h3>
      {nearestNavigationDate && (
        <p className="relative text-13 font-medium tabular-nums text-white/80 sm:text-body">
          {nearestNavigationDate.isPast ? '이전 경기' : '다음 경기'} · {formatDate(nearestNavigationDate.date)}
        </p>
      )}
      {nearestNavigationDate ? (
        <Button
          type="button"
          variant="outline"
          data-testid="prediction-empty-nearest-date-btn"
          className="relative mt-5 min-h-11 w-full max-w-xs border-0 bg-white text-primary-dark shadow-sm hover:bg-white/90"
          onClick={onNearestNavigation}
        >
          {nearestNavigationDate.isPast ? '이전 경기 결과 보기' : '다음 경기 예측하러 가기'}
        </Button>
      ) : null}
    </Card>
  );
}
