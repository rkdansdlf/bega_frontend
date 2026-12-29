import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import {
  buildPredictionScheduleDateRail,
  getPredictionScheduleMonthTitle,
  getPredictionScheduleTodayKey,
  parsePredictionScheduleDateKey,
} from '../../utils/predictionSchedulePreviewModel';
import { buildPredictionListPath } from '../../utils/predictionDeepLink';
import MobilePageActions, { mobilePageActionClass, mobilePageActionLabelClass } from '../layout/MobilePageActions';
import { Button } from '../ui/button';
import { PredictionCalendarDaysIcon, PredictionTrendingUpIcon } from './PredictionShellIcons';

const MOBILE_DATE_SHEET_SIZE = 7;

const getDateSheetMonthLabel = (dateKey: string) => {
  const date = parsePredictionScheduleDateKey(dateKey);
  if (!date) {
    return getPredictionScheduleMonthTitle(dateKey);
  }

  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
};

const getMobileDateSheetItems = (items: ReturnType<typeof buildPredictionScheduleDateRail>) => {
  if (items.length <= MOBILE_DATE_SHEET_SIZE) {
    return items;
  }

  const selectedIndex = Math.max(0, items.findIndex((item) => item.isSelected));
  const maxStartIndex = Math.max(0, items.length - MOBILE_DATE_SHEET_SIZE);
  const startIndex = Math.min(Math.max(0, selectedIndex - 3), maxStartIndex);
  return items.slice(startIndex, startIndex + MOBILE_DATE_SHEET_SIZE);
};

const getDateSheetFocusableElements = (container: HTMLElement | null) => {
  if (!container) {
    return [];
  }

  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute('disabled') && element.getAttribute('aria-hidden') !== 'true');
};

type PredictionMobileScheduleActionsProps = {
  isMatchTab: boolean;
  onMatchTab: () => void;
};

export default function PredictionMobileScheduleActions({ isMatchTab, onMatchTab }: PredictionMobileScheduleActionsProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date')?.trim() || '';
  const currentDateKey = parsePredictionScheduleDateKey(dateParam) ? dateParam : getPredictionScheduleTodayKey();
  const [isDateSheetOpen, setIsDateSheetOpen] = useState(false);
  const mobileDateTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileSelectedDateButtonRef = useRef<HTMLButtonElement>(null);
  const dateSheetDialogRef = useRef<HTMLDivElement>(null);
  const shouldRestoreMobileDateFocusRef = useRef(false);
  const mobileDateSheetItems = useMemo(
    () => getMobileDateSheetItems(buildPredictionScheduleDateRail(currentDateKey)),
    [currentDateKey],
  );

  const onGoToDate = (date: string) => {
    const replace = isMatchTab && /^\/prediction\/?$/.test(location.pathname) && !searchParams.has('gameId');
    onMatchTab();
    navigate(buildPredictionListPath({ date }), { replace });
  };

  const closeMobileDateSheet = useCallback(() => {
    shouldRestoreMobileDateFocusRef.current = true;
    setIsDateSheetOpen(false);
  }, []);

  useEffect(() => {
    if (!isDateSheetOpen) {
      if (shouldRestoreMobileDateFocusRef.current) {
        shouldRestoreMobileDateFocusRef.current = false;
        mobileDateTriggerRef.current?.focus();
      }
      return;
    }

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobileDateSheet();
      }
    };

    document.addEventListener('keydown', handleDocumentKeyDown);
    (mobileSelectedDateButtonRef.current ?? dateSheetDialogRef.current)?.focus();

    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [closeMobileDateSheet, isDateSheetOpen, currentDateKey]);

  useEffect(() => {
    if (!isDateSheetOpen) return;

    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setIsDateSheetOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [isDateSheetOpen]);

  const handleMobileDateSelect = (date: string) => {
    closeMobileDateSheet();
    onGoToDate(date);
  };

  const handleDateSheetKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') {
      return;
    }

    const focusableElements = getDateSheetFocusableElements(dateSheetDialogRef.current);
    if (focusableElements.length === 0) {
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  };

  return (
    <>
      <MobilePageActions label="전력분석실 하단 메뉴" testId="prediction-mobile-bottom-nav">
        <button
          type="button"
          aria-label="오늘 경기"
          data-testid="prediction-schedule-mobile-today-btn"
          onClick={() => onGoToDate(getPredictionScheduleTodayKey())}
          className={mobilePageActionClass}
        >
          <PredictionTrendingUpIcon aria-hidden="true" className="h-5 w-5" />
          <span className={mobilePageActionLabelClass}>오늘 경기</span>
        </button>
        <button
          type="button"
          aria-label="날짜 선택"
          data-testid="prediction-schedule-mobile-date-trigger"
          aria-haspopup="dialog"
          aria-expanded={isDateSheetOpen}
          aria-controls="prediction-mobile-date-sheet"
          ref={mobileDateTriggerRef}
          onClick={() => setIsDateSheetOpen(true)}
          className={mobilePageActionClass}
        >
          <PredictionCalendarDaysIcon aria-hidden="true" className="h-5 w-5" />
          <span className={mobilePageActionLabelClass}>날짜 선택</span>
        </button>
      </MobilePageActions>
      {isDateSheetOpen ? createPortal(
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 w-full bg-slate-950/45"
            onClick={closeMobileDateSheet}
          />
          <div
            id="prediction-mobile-date-sheet"
            ref={dateSheetDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="prediction-mobile-date-sheet-title"
            aria-describedby="prediction-mobile-date-sheet-description"
            tabIndex={-1}
            className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-t-20 bg-white px-4 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_40px_rgba(0,0,0,0.25)] outline-none dark:bg-card"
            onKeyDown={handleDateSheetKeyDown}
          >
            <span className="mx-auto block h-1 w-11 rounded-full bg-slate-200 dark:bg-border" />
            <div className="mt-3 flex items-center justify-between">
              <span
                id="prediction-mobile-date-sheet-title"
                className="text-15 font-extrabold text-slate-950 dark:text-white"
              >
                {getDateSheetMonthLabel(currentDateKey)}
              </span>
              <p id="prediction-mobile-date-sheet-description" className="sr-only">
                날짜를 선택하면 해당 날짜의 KBO 경기 일정으로 이동합니다.
              </p>
              <button
                type="button"
                aria-label="날짜 선택 닫기"
                data-testid="prediction-schedule-mobile-date-close"
                className="flex h-11 w-11 items-center justify-center rounded-full px-2 py-1 text-xl font-bold leading-none text-slate-400 hover:bg-slate-50 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-300 dark:text-white/60 dark:hover:bg-input/50 sm:h-9 sm:w-8"
                onClick={closeMobileDateSheet}
              >
                x
              </button>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-1">
              {mobileDateSheetItems.map((item) => (
                <button
                  key={item.date}
                  ref={item.isSelected ? mobileSelectedDateButtonRef : undefined}
                  type="button"
                  data-testid="prediction-schedule-mobile-date-button"
                  data-date={item.date}
                  aria-pressed={item.isSelected}
                  aria-label={`${item.date} 경기 일정 보기${item.isToday ? ', 오늘' : ''}${item.isSelected ? ', 선택됨' : ''}`}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 transition-colors ${
                    item.isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : item.isToday
                        ? 'border-border bg-white text-emerald-700'
                        : 'border-slate-100 bg-slate-50 text-slate-600'
                  } focus:outline-none focus:ring-2 focus:ring-emerald-300`}
                  onClick={() => handleMobileDateSelect(item.date)}
                >
                  <span className="text-11 font-bold">{item.weekday}</span>
                  <span className="mt-1 text-17 font-black leading-none">{item.day}</span>
                  <span className={`mt-1 text-9 font-black ${item.isSelected ? 'text-primary-foreground' : 'text-slate-400'}`}>
                    {item.isToday ? '오늘' : item.isSelected ? '선택' : ''}
                  </span>
                </button>
              ))}
            </div>
            <Button
              type="button"
              aria-label="오늘 경기 일정으로 이동"
              variant="brand"
              className="mt-4 min-h-11 w-full"
              onClick={() => handleMobileDateSelect(getPredictionScheduleTodayKey())}
            >
              오늘로 이동
            </Button>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
