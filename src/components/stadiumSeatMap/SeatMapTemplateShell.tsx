import { type ReactNode } from 'react';

import { XIcon } from '../icons/StadiumGuideIcons';
import { SEAT_MAP_BRAND_ACCENT, STADIUM_SEATMAP_DARK_COLORS, seatAccentInk } from './seatMapTheme';
import { getDarkModeAccentText, getLightModeAccentText } from '../../utils/teamColors';

interface SeatMapTemplateShellProps {
  mode: 'light' | 'dark';
  title: string;
  subtitle: string;
  titleAccentColor: string;
  seatMapTestId?: string;
  isMobile: boolean;
  isAuxiliaryGuideActive: boolean;
  filterBar?: ReactNode;
  mobileFilterBar?: ReactNode;
  desktopFilterBar?: ReactNode;
  mapContent: ReactNode;
  attribution: ReactNode;
  legend?: ReactNode;
  mobileSidePanel?: ReactNode;
  mobileSecondaryPanel?: ReactNode;
  mobileBottomSheet?: ReactNode;
  mobileHasSidePanel?: boolean;
  desktopSidePanel?: ReactNode;
  desktopSecondaryPanel?: ReactNode;
  toast?: string | null;
  isFullscreenOpen: boolean;
  fullscreenMapContent: ReactNode;
  onFullscreenClose: () => void;
  fullscreenDialogTestId?: string;
  fullscreenCloseTestId?: string;
  fullscreenTitle: string;
  fullscreenSubtitle: string;
}

export function SeatMapTemplateShell({
  mode,
  title,
  subtitle,
  titleAccentColor,
  seatMapTestId = 'stadium-seat-map',
  isMobile,
  isAuxiliaryGuideActive,
  filterBar,
  mobileFilterBar,
  desktopFilterBar,
  mapContent,
  attribution,
  legend,
  mobileSidePanel,
  mobileSecondaryPanel,
  mobileBottomSheet,
  mobileHasSidePanel = false,
  desktopSidePanel,
  desktopSecondaryPanel,
  toast,
  isFullscreenOpen,
  fullscreenMapContent,
  onFullscreenClose,
  fullscreenDialogTestId = 'jamsil-seatmap-fullscreen',
  fullscreenCloseTestId = 'jamsil-seatmap-fullscreen-close',
  fullscreenTitle,
  fullscreenSubtitle,
}: SeatMapTemplateShellProps) {
  const isDark = mode === 'dark';
  // Team colours are brand hues, not text colours: Jamsil green was 2.29:1 on the dark panel and
  // Daejeon orange 2.88:1 on white. Keep the hue, but reach 4.5:1 against the panel in each theme.
  const subtitleColor = titleAccentColor === SEAT_MAP_BRAND_ACCENT
    ? seatAccentInk(titleAccentColor, mode)
    : isDark
      ? getDarkModeAccentText(titleAccentColor, '#0D1A14')
      : getLightModeAccentText(titleAccentColor, '#FFFFFF');
  const resolvedMobileSecondaryPanel = mobileSecondaryPanel ?? mobileSidePanel;
  const resolvedDesktopPanel = (desktopSecondaryPanel || desktopSidePanel) ? (
    <div className="space-y-3">
      {desktopSecondaryPanel}
      {desktopSidePanel}
    </div>
  ) : null;
  const hasDesktopPanel = !isAuxiliaryGuideActive && Boolean(resolvedDesktopPanel);
  const hasMobileSecondaryPanel = !isAuxiliaryGuideActive && Boolean(resolvedMobileSecondaryPanel);
  const hasMobileBottomReserve = !isAuxiliaryGuideActive && (Boolean(mobileBottomSheet) || mobileHasSidePanel);
  const mobileBottomPaddingClass = hasMobileBottomReserve
    ? 'pb-[calc(20rem+var(--mobile-content-safe-bottom))]'
    : hasMobileSecondaryPanel
      ? 'pb-[var(--mobile-footer-safe-bottom)]'
      : 'pb-[var(--mobile-content-safe-bottom)]';
  const mapSection = (
    <div
      className="relative"
    >
      {mapContent}
    </div>
  );

  const mapFrame = (
    <div
      data-testid={seatMapTestId}
      className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${isMobile ? 'p-2' : 'p-3.5'}`}
      style={{
        backgroundColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.raised : undefined,
        borderColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.borderStrong : undefined,
        color: isDark ? STADIUM_SEATMAP_DARK_COLORS.text : undefined,
        boxShadow: isDark ? '0 20px 56px -42px rgba(0, 0, 0, 0.95)' : undefined,
      }}
    >
      <div
        className="flex min-w-0 justify-between flex-wrap items-center gap-x-2 gap-y-1 mb-2.5 px-1 text-[length:min(0.875rem,6.5vw)] font-black text-slate-800 dark:text-white"
        style={{ color: isDark ? STADIUM_SEATMAP_DARK_COLORS.text : undefined }}
      >
        <span
          className="min-w-0 flex-auto line-clamp-3 break-words [overflow-wrap:anywhere]"
          title={title}
        >
          {title}
        </span>
        <span
          className="min-w-0 max-w-full line-clamp-3 break-words text-right [overflow-wrap:anywhere] text-11 font-semibold"
          style={{ color: subtitleColor }}
          title={subtitle}
        >
          {subtitle}
        </span>
      </div>
      {mapSection}
      {attribution}
      {legend}
    </div>
  );

  return (
    <>
      {isMobile ? (
        <div className={mobileBottomPaddingClass}>
          {!isAuxiliaryGuideActive && (mobileFilterBar ?? filterBar)}

          {mapFrame}
          {!isAuxiliaryGuideActive && resolvedMobileSecondaryPanel && (
            <div className="mt-3">
              {resolvedMobileSecondaryPanel}
            </div>
          )}
          {!isAuxiliaryGuideActive && mobileBottomSheet}
        </div>
      ) : (
        <>
          {!isAuxiliaryGuideActive && (
            <div className="flex items-center gap-2.5 flex-wrap mb-3">
              <div className="flex-1 min-w-0">
                {desktopFilterBar ?? filterBar}
              </div>
            </div>
          )}

          <div
            className="grid gap-4"
            style={{
              gridTemplateColumns: hasDesktopPanel
                ? 'minmax(0, 1fr) minmax(0, min(380px, 45%))'
                : 'minmax(0, 1fr)',
              alignItems: 'start',
            }}
          >
            {mapFrame}
            {hasDesktopPanel && resolvedDesktopPanel}
          </div>
        </>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] max-w-full line-clamp-3 break-words px-4 py-2.5 rounded-xl text-center text-sm font-bold shadow-floating [overflow-wrap:anywhere]"
          style={{
            background: isDark ? STADIUM_SEATMAP_DARK_COLORS.accent : '#0f172a',
            color: isDark ? '#03100b' : '#f8fafc',
            maxWidth: 'calc(100vw - 2rem)',
          }}
          title={toast}
        >
          {toast}
        </div>
      )}

      {isFullscreenOpen && !isAuxiliaryGuideActive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${fullscreenTitle} 전체화면`}
          data-testid={fullscreenDialogTestId}
          className="fixed inset-0 z-[220] bg-slate-950/95 p-3 text-white sm:p-5"
          style={{ backgroundColor: isDark ? 'rgba(2, 4, 3, 0.97)' : undefined }}
        >
          <div
            className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-950 shadow-dialog"
            style={{
              backgroundColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.raised : undefined,
              borderColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.borderStrong : undefined,
            }}
          >
            <div
              className="flex min-w-0 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-3 py-3 sm:px-5"
              style={{ borderColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.border : undefined }}
            >
              <div className="min-w-0 flex-1">
                <div
                  className="max-w-full line-clamp-3 break-words text-sm font-black text-white [overflow-wrap:anywhere]"
                  title={fullscreenTitle}
                >
                  {fullscreenTitle}
                </div>
                <div
                  className="max-w-full line-clamp-3 break-words text-11 font-semibold text-slate-400 [overflow-wrap:anywhere]"
                  style={{ color: isDark ? STADIUM_SEATMAP_DARK_COLORS.muted : undefined }}
                  title={fullscreenSubtitle}
                >
                  {fullscreenSubtitle}
                </div>
              </div>
              <button
                type="button"
                data-testid={fullscreenCloseTestId}
                aria-label={`${fullscreenTitle} 전체화면 닫기`}
                onClick={onFullscreenClose}
                className="shrink-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-700 text-slate-200 transition-colors hover:bg-slate-800 sm:h-8 sm:w-8"
                style={{
                  borderColor: isDark ? STADIUM_SEATMAP_DARK_COLORS.borderStrong : undefined,
                  color: isDark ? STADIUM_SEATMAP_DARK_COLORS.text : undefined,
                }}
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="min-w-0 min-h-0 flex-1 overflow-hidden px-2 py-3 sm:px-4 sm:py-4">
              <div className="mx-auto flex h-full w-full min-w-0 max-w-[calc(100vh-120px)] items-center justify-center">
                <div className="w-full min-w-0">
                  {fullscreenMapContent}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
