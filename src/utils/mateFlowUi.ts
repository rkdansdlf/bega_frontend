import type { BadgeType, PartyStatus } from '../types/mate';
import { getMateStatusBadgeMeta } from './statusBadgeMeta';

export const matePageShellClass =
  'relative min-h-screen overflow-x-clip bg-gray-50 dark:bg-background transition-colors duration-200';

export const mateHeroCardClass =
  'overflow-hidden rounded-xl border border-gray-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-white/15 dark:bg-card dark:shadow-[0_10px_28px_rgba(0,0,0,0.35)]';

export const mateSectionCardClass =
  'border border-gray-200/90 bg-white dark:border-white/15 dark:bg-card';

export const mateInsetPanelClass =
  'rounded-xl border border-gray-200/80 bg-gray-50/90 dark:border-white/10 dark:bg-secondary/70';

export const mateMetaLabelClass =
  'text-13 font-semibold leading-snug text-gray-500 dark:text-white/70';

export const mateSummaryGridClass =
  'grid gap-3 sm:grid-cols-2';

export const mateSubtlePanelClass =
  'rounded-xl border border-dashed border-gray-200 bg-white/80 dark:border-border/70 dark:bg-card/70';

// 모바일 하단 탭바(Navbar) 바로 위에 도킹한다. 화면 높이가 낮을 때(가로 모드 등)는 도킹을 풀어 콘텐츠를 가리지 않게 한다.
export const mateMobileBarClass =
  'mate-dock z-20 mt-4 min-h-[74px] rounded-xl border border-gray-200/90 bg-white px-4 pb-3 pt-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)] dark:border-border dark:bg-card';

// 상세 화면 전용: sticky 대신 화면 기준 fixed 도킹. 스타일은 mateMobileBarClass와 같고 도킹 토큰만 다르다.
export const mateFixedDockBarClass = mateMobileBarClass.replace('mate-dock ', 'mate-dock-fixed ');

export const getPartyStatusMeta = (status: PartyStatus): { label: string; className: string } => {
  const meta = getMateStatusBadgeMeta(status);

  return {
    label: meta.label,
    className:
      'border-[rgba(31,49,43,.105)] bg-white/90 text-slate-800 dark:border-white/10 dark:bg-slate-900/70 dark:text-white',
  };
};

export const getBadgeMeta = (badge?: BadgeType): { label: string; className: string } | null => {
  if (!badge) {
    return null;
  }

  switch (badge) {
    case 'VERIFIED':
      return {
        label: '인증 호스트',
        className:
          'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-300',
      };
    case 'TRUSTED':
      return {
        label: '신뢰 배지',
        className:
          'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-300',
      };
    case 'NEW':
    default:
      return {
        label: '신규 호스트',
        className:
          'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-white',
      };
  }
};

export const getPartyFlowLabel = (status: PartyStatus): string => {
  if (status === 'SELLING') {
    return '판매 티켓 직거래';
  }

  return '직거래 베타';
};
