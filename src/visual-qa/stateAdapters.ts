import {
  createElement,
  Fragment,
  lazy,
  Suspense,
  useEffect,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from 'react';
import { toast, type ToastOptions } from 'sonner';
import type {
  CheerPost,
  EmbeddedPost,
} from '../api/cheerApi';
import type { SeatViewPhoto } from '../api/diary';
import type { SeatViewPhotosVisualQaStateOverride } from '../hooks/useSeatViewPhotos';
import type { CoachAnalyzeResponse, CoachRiskItem } from '../api/coach';
import { useConfirmDialog } from '../components/contexts/confirmDialogCore';
import { useErrorModal } from '../components/contexts/ErrorModalContext';
import type { ConfirmOptions } from '../components/contexts/confirmDialogCore';
import type { DmInboxRuntimeVisualQaStateOverride } from '../components/dm/DmInboxRuntime';
import type GlobalErrorDialogContentComponent from '../components/common/GlobalErrorDialogContent';
import { GameCardSkeleton } from '../components/home/GameCardSkeleton';
import { StadiumSeatMapErrorBoundary, StadiumSeatMapErrorFallback } from '../components/stadium/StadiumSeatMapStates';
import type { SeatViewDirectUploadVisualQaStateOverride } from '../components/stadiumSeatMap/SeatViewDirectUploadModal';
import type { SeatMapFilterGroup } from '../components/stadiumSeatMap/seatMapCommonTypes';
import { AlertDescription, AlertTitle } from '../components/ui/alert';
import {
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { FRANCHISE_TEAM_IDS } from '../constants/teams';
import { TEAM_DATA_BASE } from '../constants/teamIdentity';
import { CHANGWON_BLOCKS } from '../data/changwonSeatData';
import type { ChangwonSeatMapStateOverride } from '../components/stadiums/changwon/ChangwonSeatMap';
import { DAEGU_CANONICAL_BLOCKS } from '../data/daeguCanonicalSeatMap';
import type { DaeguSeatMapStateOverride } from '../components/stadiums/daegu/DaeguSeatMap';
import { DAEJEON_BLOCKS } from '../data/daejeonSeatData';
import type { DaejeonSeatMapStateOverride } from '../components/stadiums/daejeon/DaejeonSeatMap';
import { GWANGJU_BLOCKS } from '../data/gwangjuSeatData';
import type { GwangjuSeatMapStateOverride } from '../components/stadiums/gwangju/GwangjuSeatMap';
import { GOCHEOK_BLOCKS } from '../data/gocheokSeatData';
import type { GocheokSeatMapStateOverride } from '../components/stadiums/gocheok/GocheokSeatMap';
import { INCHEON_BLOCKS } from '../data/incheonSeatData';
import type { IncheonSeatMapStateOverride } from '../components/stadiums/incheon/IncheonSeatMap';
import { JAMSIL_BLOCKS } from '../data/jamsilSeatData';
import type { JamsilSeatMapStateOverride } from '../components/stadiums/jamsil/JamsilSeatMap';
import { SAJIK_CANONICAL_BLOCKS } from '../data/sajikCanonicalSeatMap';
import { SUWON_BLOCKS } from '../data/suwonSeatData';
import type { SuwonSeatMapStateOverride } from '../components/stadiums/suwon/SuwonSeatMap';
import type { CategoryType, Place as StadiumPlace, Stadium } from '../types/stadium';
import type { StadiumGuideRuntimeVisualQaStateOverride } from '../components/stadium/StadiumGuideRuntime';
import type { FeaturedMateCard, Game } from '../types/home';
import type { Party } from '../types/mate';
import type { BrowserNotificationPermission } from '../utils/browserNotificationPermission';
import type { Game as PredictionGame } from '../types/prediction';
import type { ErrorData } from '../types/error';
import type { DmInboxRoom } from '../types/dm';
import TestError from '../pages/TestError';
import type {
  ChatFavoriteItem,
  ChatQueueStatus,
  ChatSessionSummary,
  Message,
} from '../types/chatbot';
import { MANUAL_BASEBALL_DATA_REQUIRED_CODE } from '../utils/manualBaseballDataContract';
import skeletonUsageContract from '../../contracts/visual-qa-skeleton-usages-v1.json';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  resolvePredictionRuntimeBoundary,
  createHomeGameFixture,
  stadiumNames,
  validVisualQaImage,
  visualQaNotificationNow,
  visualQaNotificationData,
  retroFooterInventories,
} from './adapters/shared';
import { createMatePartyCardFixture, mateStateAdapters } from './adapters/mate';
import { adminStateAdapters } from './adapters/admin';
import { cheerStateAdapters } from './adapters/cheer';
import { mypageStateAdapters } from './adapters/mypage';
import { predictionStateAdapters } from './adapters/prediction';

export type {
  ComponentStateValues,
  ComponentVariantValues,
  ComponentStateAdapterContext,
  ComponentStateAdapterResult,
} from './adapters/shared';

const VisualQaGlobalErrorDialogContent = lazy(() => import('../components/common/GlobalErrorDialogContent'));

const renderVisualQaGlobalErrorLazyChild = (child: ReactNode) => createElement(
  Suspense,
  {
    fallback: createElement(
      'div',
      {
        'aria-busy': true,
        'aria-live': 'polite',
        role: 'status',
      },
      '오류 안내를 불러오는 중...',
    ),
  },
  child,
);

type VisualQaToastTone = 'default' | 'error' | 'info' | 'loading' | 'success' | 'warning';

type VisualQaToastSeedProps = {
  count: number;
  description?: string;
  duration: number;
  title: string;
  tone: VisualQaToastTone;
};

const pushVisualQaToast = (
  tone: VisualQaToastTone,
  title: string,
  options: ToastOptions,
) => {
  if (tone === 'default') return toast(title, options);
  return toast[tone](title, options);
};

function VisualQaToastSeed({
  count,
  description,
  duration,
  title,
  tone,
}: VisualQaToastSeedProps) {
  useEffect(() => {
    toast.dismiss();
    const ids = Array.from({ length: count }, (_, index) => pushVisualQaToast(
      tone,
      count === 1 ? title : `${title} ${index + 1}`,
      {
        description: count === 1 || description == null
          ? description
          : `${description} ${index + 1}`,
        duration,
        id: `visual-qa-toast-${index}`,
      },
    ));

    return () => {
      ids.forEach((id) => toast.dismiss(id));
    };
  }, [count, description, duration, title, tone]);

  return null;
}

const EMAIL_VERIFICATION_VISUAL_QA_STATES = {
  loading: { phase: 'confirming', errorMessage: null, canRetry: false },
  complete: { phase: 'verified', errorMessage: null, canRetry: false },
  'error-409': { phase: 'already-verified', errorMessage: null, canRetry: false },
  expired: { phase: 'expired', errorMessage: null, canRetry: false },
  'error-400': { phase: 'invalid', errorMessage: null, canRetry: false },
  missing: { phase: 'missing', errorMessage: null, canRetry: false },
  'error-503': {
    phase: 'error',
    errorMessage: '인증 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
    canRetry: true,
  },
  'long-korean': {
    phase: 'error',
    errorMessage: '모바일 화면에서도 이메일 인증 오류 안내와 다시 시도 버튼, 로그인 이동 버튼이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 안내입니다. 네트워크 상태를 확인한 뒤 다시 시도해주세요.',
    canRetry: true,
  },
  'unbroken-token': {
    phase: 'error',
    errorMessage: `EMAIL-VERIFICATION-${'UNBROKEN'.repeat(24)}`,
    canRetry: true,
  },
} as const;

const mobileViewportDirectSurface = 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none';

const buildEmailVerificationConfirmAdapter = (
  context: ComponentStateAdapterContext,
  kind: 'container' | 'view',
): ComponentStateAdapterResult => {
  const state = requireStateValueFromMap(context, 'data', EMAIL_VERIFICATION_VISUAL_QA_STATES);
  requireStateValue(context, 'permissions', 'anonymous');
  requireStateValue(context, 'interactions', 'default');
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const noop = () => {};
  const props = kind === 'container'
    ? { visualQaStateOverride: state }
    : {
      phase: state.phase,
      errorMessage: state.errorMessage,
      canRetry: state.canRetry,
      resend: { email: '', emailError: '', status: 'idle', message: '', error: null },
      onRetry: noop,
      onGoLogin: noop,
      onResendEmailChange: noop,
      onResendEmailBlur: noop,
      onResendSubmit: noop,
    };
  return {
    props,
    captureSelector: '[data-testid="auth-shell"]',
    expectedHash: '',
    expectedPathname: '/signup/verify-email',
    expectedSearch: '',
    initialPathname: '/signup/verify-email',
    surfaceClassName: mobileViewportDirectSurface,
    theme,
  };
};

const landingDirectSurface = 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none';

// Mate party fixtures shared by the MatePartyCard direct adapters. Only the copy and
// status vary; ids, dates, and participant counts stay fixed so captures are deterministic.
const resolveLandingTheme = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  })
);

const resolveLandingStatic = (
  context: ComponentStateAdapterContext,
  captureSelector: string,
  options: { fixedTheme?: boolean; surfaceClassName?: string } = {},
): ComponentStateAdapterResult => {
  requireStateValue(context, 'data', 'populated');
  return {
    props: {},
    captureSelector,
    surfaceClassName: options.surfaceClassName ?? landingDirectSurface,
    ...(options.fixedTheme ? {} : { theme: resolveLandingTheme(context) }),
  };
};


const seatMapRuntimeShellUnbroken = `SEATMAPRUNTIMESHELL${'X'.repeat(220)}`;
const seatMapRuntimeShellMaximum = `${'최대지원좌석도상태'.repeat(48)}${seatMapRuntimeShellUnbroken}`;
const seatMapRuntimeShellCopy = {
  empty: { badgeLabel: '', stadiumName: undefined, child: '' },
  populated: { badgeLabel: '합성 공식 좌석도', stadiumName: '합성 테스트 구장', child: '합성 좌석도 콘텐츠' },
  'null-optional': { badgeLabel: '합성 공식 좌석도', stadiumName: null, child: '선택한 구장 좌석도' },
  'long-korean': {
    badgeLabel: '모바일에서 여러 줄과 잘림 상태를 확인하는 합성 공식 좌석도 안내',
    stadiumName: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 매우 긴 합성 테스트 구장 이름',
    child: '모바일 화면에서 자식 좌석도 콘텐츠가 자연스럽게 여러 줄로 표시되는지 확인합니다.',
  },
  'unbroken-token': {
    badgeLabel: seatMapRuntimeShellUnbroken,
    stadiumName: seatMapRuntimeShellUnbroken,
    child: seatMapRuntimeShellUnbroken,
  },
  'maximum-supported': {
    badgeLabel: seatMapRuntimeShellMaximum,
    stadiumName: seatMapRuntimeShellMaximum,
    child: seatMapRuntimeShellMaximum,
  },
} as const;

type VisualQaSeatMapErrorBoundaryData = keyof typeof seatMapRuntimeShellCopy;
type VisualQaSeatMapErrorBoundarySystem = 'idle' | 'error-recoverable' | 'error-503';

function VisualQaSeatMapBoundaryResolvedState({ children }: { children: string }) {
  return createElement(
    'div',
    {
      className: 'min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 [overflow-wrap:anywhere] dark:border-slate-700 dark:bg-slate-900 dark:text-white',
      'data-testid': 'stadium-seatmap-boundary-resolved',
    },
    children,
  );
}

function VisualQaSeatMapBoundaryThrowingState({
  shouldThrow,
  message,
  children,
}: {
  shouldThrow: () => boolean;
  message: string;
  children: string;
}): never | ReactNode {
  if (shouldThrow()) throw new Error(message);
  return createElement(
    'div',
    {
      className: 'min-w-0 max-w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 [overflow-wrap:anywhere] dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100',
      'data-testid': 'stadium-seatmap-boundary-recovered',
    },
    children,
  );
}

type VisualQaSeatMapSectionFinderData =
  | 'empty'
  | 'single'
  | 'null-optional'
  | 'populated'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaSeatMapSectionBlock = {
  id: string;
  name: string;
  block: string;
  categoryId: string;
  level: string;
  officialBlocks: string[];
  side: string;
  fan: string;
  sourceLabel: string;
  sourceNote: string;
  seatViewSections: string[];
};

const seatMapSectionFinderUnbroken = `SEATMAPSECTIONFINDER${'X'.repeat(220)}`;
const seatMapSectionFinderMaximum = `${'최대지원합성좌석구역'.repeat(36)}${seatMapSectionFinderUnbroken}`;
const makeVisualQaSeatMapSectionBlock = (
  index: number,
  overrides: Partial<VisualQaSeatMapSectionBlock> = {},
): VisualQaSeatMapSectionBlock => ({
  id: `synthetic-${index}`,
  name: `합성 좌석 구역 ${index + 1}`,
  block: `S${index + 1}`,
  categoryId: index % 2 === 0 ? 'alpha' : 'beta',
  level: '합성 레벨',
  officialBlocks: [`SYNTHETIC-MATCH-${index}`],
  side: index % 2 === 0 ? '합성 1루 방향' : '합성 3루 방향',
  fan: '합성 응원 역할',
  sourceLabel: '비생산 합성 자료',
  sourceNote: 'Visual QA 전용 합성 설명',
  seatViewSections: [`SYNTHETIC-VIEW-${index}`],
  ...overrides,
});

const seatMapSectionFinderBlocks: Record<VisualQaSeatMapSectionFinderData, VisualQaSeatMapSectionBlock[]> = {
  empty: [],
  single: [makeVisualQaSeatMapSectionBlock(0)],
  'null-optional': [makeVisualQaSeatMapSectionBlock(0, { categoryId: 'missing', side: '', fan: '' })],
  populated: [
    makeVisualQaSeatMapSectionBlock(0),
    makeVisualQaSeatMapSectionBlock(1),
    makeVisualQaSeatMapSectionBlock(2),
  ],
  'long-korean': [
    makeVisualQaSeatMapSectionBlock(0, {
      name: '모바일 화면에서 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 합성 좌석 구역 이름',
      block: '모바일긴합성블록코드',
      side: '모바일에서도 내용이 잘리지 않아야 하는 매우 긴 합성 방향 설명',
      fan: '모바일에서 자연스럽게 표시되어야 하는 매우 긴 합성 응원 역할 설명',
    }),
    makeVisualQaSeatMapSectionBlock(1),
    makeVisualQaSeatMapSectionBlock(2),
  ],
  'unbroken-token': [
    makeVisualQaSeatMapSectionBlock(0, {
      name: seatMapSectionFinderUnbroken,
      block: seatMapSectionFinderUnbroken,
    }),
    makeVisualQaSeatMapSectionBlock(1),
  ],
  'maximum-supported': Array.from({ length: 24 }, (_, index) => makeVisualQaSeatMapSectionBlock(
    index,
    index === 0 ? { name: seatMapSectionFinderMaximum, block: seatMapSectionFinderMaximum } : {},
  )),
};

const seatMapSectionFinderLabels: Record<VisualQaSeatMapSectionFinderData, string> = {
  empty: '합성구장',
  single: '합성구장',
  'null-optional': '합성구장',
  populated: '합성구장',
  'long-korean': '모바일 화면에서 잘리지 않고 표시되어야 하는 매우 긴 합성 구장 벳지',
  'unbroken-token': seatMapSectionFinderUnbroken,
  'maximum-supported': seatMapSectionFinderMaximum,
};

const seatMapSectionFinderCategories = {
  alpha: { label: '합성 일반 구역', light: '#166534', dark: '#86efac' },
  beta: { label: '합성 응원 구역', light: '#9a3412', dark: '#fdba74' },
};

const seatMapSectionFinderAdapter = {
  getId: (block: VisualQaSeatMapSectionBlock) => block.id,
  getName: (block: VisualQaSeatMapSectionBlock) => block.name,
  getBlock: (block: VisualQaSeatMapSectionBlock) => block.block,
  getCategoryId: (block: VisualQaSeatMapSectionBlock) => block.categoryId,
  getLevel: (block: VisualQaSeatMapSectionBlock) => block.level,
  getOfficialBlocks: (block: VisualQaSeatMapSectionBlock) => block.officialBlocks,
  getSideLabel: (block: VisualQaSeatMapSectionBlock) => block.side,
  getFanRoleLabel: (block: VisualQaSeatMapSectionBlock) => block.fan,
  getSourceLabel: (block: VisualQaSeatMapSectionBlock) => block.sourceLabel,
  getSourceNote: (block: VisualQaSeatMapSectionBlock) => block.sourceNote,
  getSeatViewSections: (block: VisualQaSeatMapSectionBlock) => block.seatViewSections,
};

type VisualQaSeatMapTemplateComposition =
  | 'base'
  | 'optional-populated'
  | 'null-optional'
  | 'filter-fallback'
  | 'filter-override'
  | 'mobile-secondary'
  | 'mobile-legacy-side'
  | 'mobile-bottom-sheet'
  | 'mobile-side-reserve'
  | 'desktop-secondary'
  | 'desktop-side'
  | 'desktop-both'
  | 'auxiliary-guide'
  | 'toast'
  | 'fullscreen'
  | 'fullscreen-toast';

const seatMapTemplateShellUnbroken = `SEATMAPTEMPLATESHELL${'X'.repeat(220)}`;
const seatMapTemplateShellMaximum = `${'최대지원합성좌석도템플릿문구'.repeat(40)}${seatMapTemplateShellUnbroken}`;
const seatMapTemplateShellCopy = {
  default: {
    title: '합성 좌석도',
    subtitle: '비생산 자료',
    toast: '합성 알림',
    fullscreenTitle: '합성 전체화면 좌석도',
    fullscreenSubtitle: '비생산 합성 자료',
  },
  'long-korean': {
    title: '모바일 화면에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 합성 좌석도 제목',
    subtitle: '모바일에서 다른 요소를 가리지 않아야 하는 매우 긴 합성 부제목',
    toast: '모바일 화면에서 좌우 가장자리를 벗어나지 않고 자연스럽게 줄바꿈되어야 하는 매우 긴 합성 알림입니다',
    fullscreenTitle: '닫기 버튼을 가리지 않고 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 합성 전체화면 좌석도 제목',
    fullscreenSubtitle: '전체화면 헤더 안에서 잘리지 않아야 하는 매우 긴 합성 부제목',
  },
  'unbroken-token': {
    title: seatMapTemplateShellUnbroken,
    subtitle: seatMapTemplateShellUnbroken,
    toast: seatMapTemplateShellUnbroken,
    fullscreenTitle: seatMapTemplateShellUnbroken,
    fullscreenSubtitle: seatMapTemplateShellUnbroken,
  },
  'maximum-supported': {
    title: seatMapTemplateShellMaximum,
    subtitle: seatMapTemplateShellMaximum,
    toast: seatMapTemplateShellMaximum,
    fullscreenTitle: seatMapTemplateShellMaximum,
    fullscreenSubtitle: seatMapTemplateShellMaximum,
  },
} as const;

const visualQaSeatMapTemplateNode = (testId: string, label: string) => createElement(
  'div',
  {
    className: 'min-w-0 max-w-full break-words rounded-lg border border-slate-300 p-2 text-xs [overflow-wrap:anywhere] dark:border-slate-700',
    'data-testid': testId,
  },
  label,
);

type VisualQaSeatViewDirectUploadData = 'empty' | 'populated' | 'maximum-supported';
type VisualQaSeatViewDirectUploadSystem =
  | 'idle'
  | 'loading'
  | 'error-503';
type VisualQaSeatViewDirectUploadFeedback =
  | 'none'
  | 'file-required'
  | 'rating-required'
  | 'tag-limit';

const seatViewDirectUploadPreview = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180"%3E%3Crect width="320" height="180" fill="%232563eb"/%3E%3Ctext x="24" y="96" fill="white" font-size="20"%3EVisual QA synthetic seat view%3C/text%3E%3C/svg%3E';
const seatViewDirectUploadTags = [
  '탁 트임',
  '응원석 가까움',
  '그늘',
  '비/햇빛 가림',
  '통로 가까움',
] as const;
const seatViewDirectUploadUnbroken = `SEATVIEWDIRECTUPLOAD${'X'.repeat(220)}`;

const seatViewDirectUploadLocations = {
  missing: {
    stadium: 'SYNTHETIC',
    section: null,
    block: null,
  },
  short: {
    stadium: 'SYNTHETIC',
    section: '합성 좌석 구역',
    block: 'S-01',
  },
  'long-korean': {
    stadium: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 매우 긴 합성 테스트 야구장 이름',
    section: '여러 줄로 표시되어도 다른 요소를 가리지 않아야 하는 합성 좌석 구역 이름',
    block: '모바일긴합성블록코드',
  },
  'unbroken-token': {
    stadium: seatViewDirectUploadUnbroken,
    section: seatViewDirectUploadUnbroken,
    block: seatViewDirectUploadUnbroken,
  },
} as const;

const buildSeatViewDirectUploadVisualState = (
  data: VisualQaSeatViewDirectUploadData,
  system: VisualQaSeatViewDirectUploadSystem,
  feedback: VisualQaSeatViewDirectUploadFeedback,
): SeatViewDirectUploadVisualQaStateOverride => {
  const populated: SeatViewDirectUploadVisualQaStateOverride = {
    previewUrl: seatViewDirectUploadPreview,
    seatRow: '10열',
    seatNumber: '12번',
    rating: 4,
    comment: '비운영 합성 시야 설명',
    tags: ['탁 트임', '전광판 잘 보임'],
  };
  const maximum: SeatViewDirectUploadVisualQaStateOverride = {
    previewUrl: seatViewDirectUploadPreview,
    seatRow: 'R'.repeat(100),
    seatNumber: 'S'.repeat(100),
    rating: 5,
    comment: '합'.repeat(140),
    tags: [...seatViewDirectUploadTags],
  };
  const state = data === 'empty' ? {} : data === 'populated' ? populated : maximum;
  if (feedback === 'file-required') return { ...state, errorMessage: '사진 파일을 선택해주세요.' };
  if (feedback === 'rating-required') {
    return { ...state, rating: 0, errorMessage: '별점을 선택해주세요.' };
  }
  if (feedback === 'tag-limit') {
    return { ...state, errorMessage: '태그는 최대 5개까지 선택할 수 있습니다.' };
  }
  if (system === 'error-503') {
    return { ...state, errorMessage: '합성 시야뷰 업로드에 실패했습니다.' };
  }
  if (system === 'loading') return { ...state, submitting: true };
  return state;
};


const skeletonUsageClasses = Object.fromEntries(
  skeletonUsageContract.variants.map(({ id, className }) => [id, className]),
);

const skeletonSurfaceClassName = (className: string) => {
  if (/\b(?:order-|col-span-)/.test(className)) {
    return 'grid min-h-48 w-full grid-cols-2 content-center gap-2 p-4 lg:grid-cols-4';
  }
  if (/\b(?:flex-1|min-w-0|ml-auto)\b/.test(className)) {
    return 'flex min-h-48 w-full items-center justify-start gap-2 p-4';
  }
  if (/\bh-full\b/.test(className)) {
    return 'flex h-48 w-full items-stretch justify-stretch p-4';
  }
  return 'flex min-h-48 w-full items-center justify-center p-4';
};

const makeVisualQaNoticePost = (
  id: number,
  overrides: Partial<{
    author: string;
    content: string;
    timeAgo: string;
  }> = {},
) => ({
  id,
  teamId: 'LG',
  team: 'LG',
  postType: 'NOTICE' as const,
  author: overrides.author ?? 'BEGA 운영팀',
  authorHandle: '@bega_notice',
  content: overrides.content ?? `서비스 공지사항 ${id}`,
  timeAgo: overrides.timeAgo ?? `${id}분 전`,
  teamColor: '#c30452',
  likeCount: id,
  commentCount: id,
  bookmarkCount: 0,
  repostCount: 0,
  views: id * 10,
  isHot: false,
  createdAt: '2026-08-27T00:00:00Z',
  updatedAt: '2026-08-27T00:00:00Z',
  liked: false,
  bookmarked: false,
  isOwner: false,
  repostedByMe: false,
  imageUrls: [],
});

const visualQaNoticePosts = {
  empty: [],
  single: [makeVisualQaNoticePost(1, { content: '서비스 이용 안내' })],
  'long-korean': [makeVisualQaNoticePost(1, {
    author: '모바일 화면에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 운영자 이름',
    content: '공지사항 제목이 가장 좁은 모바일 화면에서도 카드 경계와 아이콘 영역을 침범하지 않고 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 안내입니다.',
    timeAgo: '아주 오래 전 업데이트된 공지사항',
  })],
  'unbroken-token': [makeVisualQaNoticePost(1, {
    author: `NOTICE-AUTHOR-${'UNBROKEN'.repeat(16)}`,
    content: `NOTICE-${'UNBROKEN'.repeat(24)}`,
    timeAgo: `NOTICE-TIME-${'UNBROKEN'.repeat(12)}`,
  })],
  'maximum-supported': Array.from({ length: 31 }, (_, index) => makeVisualQaNoticePost(
    index + 1,
    { content: `페이지 이동을 검증하는 공지사항 ${index + 1}` },
  )),
};

type VisualQaOffseasonMovement = {
  id: number;
  date: string;
  section: string;
  team: string;
  player: string;
  summary?: string | null;
  remarks: string;
  contractTerm?: string | null;
  contractValue?: string | null;
  optionDetails?: string | null;
  counterpartyTeam?: string | null;
  counterpartyDetails?: string | null;
  sourceLabel?: string | null;
  sourceUrl?: string | null;
  announcedAt?: string | null;
  isBigEvent: boolean;
  estimatedAmount: number;
  displayAmount?: string | null;
};

const makeVisualQaOffseasonMovement = (
  id: number,
  overrides: Partial<VisualQaOffseasonMovement> = {},
): VisualQaOffseasonMovement => ({
  id,
  date: `2026-01-${String(Math.min(id, 28)).padStart(2, '0')}`,
  section: id % 2 === 0 ? '트레이드' : 'FA',
  team: `VISUAL_QA_TEAM_${(id % 4) + 1}`,
  player: `VISUAL QA 테스트 선수 ${id}`,
  summary: `Visual QA 모바일 검증용 비생산 mock 요약 ${id}`,
  remarks: `Visual QA 모바일 검증용 비생산 mock 메모 ${id}`,
  contractTerm: 'Visual QA 계약 기간',
  contractValue: 'Visual QA 계약 규모',
  optionDetails: 'Visual QA 옵션',
  counterpartyTeam: 'VISUAL_QA_COUNTERPARTY',
  counterpartyDetails: 'Visual QA 반대급부',
  sourceLabel: 'Visual QA 내부 mock',
  sourceUrl: '',
  announcedAt: '2026-01-15T09:00:00Z',
  isBigEvent: id % 2 === 1,
  estimatedAmount: 0,
  displayAmount: '비생산 mock 금액',
  ...overrides,
});

const visualQaOffseasonMovements = {
  empty: [],
  single: [makeVisualQaOffseasonMovement(1)],
  populated: Array.from({ length: 4 }, (_, index) => makeVisualQaOffseasonMovement(index + 1)),
  'maximum-supported': Array.from({ length: 30 }, (_, index) => makeVisualQaOffseasonMovement(index + 1)),
  'long-korean': [makeVisualQaOffseasonMovement(1, {
    player: '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 테스트 선수 이름',
    team: '모바일 레이아웃 검증용 매우 긴 Visual QA 테스트 구단 코드',
    summary: '선수 이동의 계약 조건과 팀 변경 배경을 설명하는 긴 한국어 문장이 가장 좁은 화면에서도 카드 밖으로 나가지 않아야 합니다.',
    remarks: '선수 이동의 계약 조건과 팀 변경 배경을 설명하는 긴 한국어 원문 메모가 상세 패널 경계 안에서 자연스럽게 줄바꿈되어야 합니다.',
  })],
  'unbroken-token': [makeVisualQaOffseasonMovement(1, {
    player: `VISUAL-QA-${'UNBROKEN'.repeat(18)}`,
    team: `VISUAL-QA-TEAM-${'UNBROKEN'.repeat(14)}`,
    summary: `VISUAL-QA-SUMMARY-${'UNBROKEN'.repeat(24)}`,
    remarks: `VISUAL-QA-REMARKS-${'UNBROKEN'.repeat(28)}`,
    contractTerm: `VISUAL-QA-TERM-${'UNBROKEN'.repeat(12)}`,
    contractValue: `VISUAL-QA-VALUE-${'UNBROKEN'.repeat(12)}`,
    optionDetails: `VISUAL-QA-OPTION-${'UNBROKEN'.repeat(12)}`,
    counterpartyDetails: `VISUAL-QA-COUNTERPARTY-${'UNBROKEN'.repeat(12)}`,
    sourceLabel: `VISUAL-QA-SOURCE-${'UNBROKEN'.repeat(12)}`,
  })],
};

const makeVisualQaRanking = (rank: number, teamName = `VISUAL QA 테스트 구단 ${rank}`) => ({
  rank,
  teamId: `VISUAL_QA_TEAM_${rank}`,
  teamName,
  wins: rank,
  losses: 0,
  draws: 0,
  winRate: '1.000',
  games: rank,
});

const makeVisualQaAward = (index: number, pressure: 'default' | 'long-korean' | 'unbroken' = 'default') => ({
  award: pressure === 'long-korean'
    ? '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 시상 부문'
    : pressure === 'unbroken'
      ? `VISUAL-QA-AWARD-${'UNBROKEN'.repeat(12)}`
      : `Visual QA 시상 부문 ${index}`,
  playerName: pressure === 'long-korean'
    ? '모바일 화면에서 자연스럽게 줄바꿈되는 매우 긴 Visual QA 테스트 선수 이름'
    : pressure === 'unbroken'
      ? `VISUAL-QA-PLAYER-${'UNBROKEN'.repeat(14)}`
      : `Visual QA 테스트 선수 ${index}`,
  team: `VISUAL_QA_TEAM_${index}`,
  stats: pressure === 'long-korean'
    ? '가장 좁은 화면에서도 카드 너비를 침범하지 않고 읽을 수 있어야 하는 긴 한국어 Visual QA 기록 설명입니다.'
    : pressure === 'unbroken'
      ? `VISUAL-QA-STATS-${'UNBROKEN'.repeat(20)}`
      : `Visual QA 비생산 mock 기록 ${index}`,
});

const resolveVisualQaOffseasonMovements = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', visualQaOffseasonMovements)
);

const resolveVisualQaOffseasonTheme = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', { dark: 'dark', light: 'light' })
);

const resolveVisualQaOffseasonLayout = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant<boolean>(context, 'layout', { desktop: false, mobile: true })
);

const visualQaOffseasonHomeData = (context: ComponentStateAdapterContext) => {
  const data = context.states.data;
  if (data === 'loading') return { movements: [], awards: [], rankings: [] };
  const movements = resolveVisualQaOffseasonMovements(context);
  if (data === 'empty') return { movements, awards: [], rankings: [] };
  if (data === 'maximum-supported') {
    return {
      movements,
      awards: Array.from({ length: 4 }, (_, index) => makeVisualQaAward(index + 1)),
      rankings: Array.from({ length: 10 }, (_, index) => makeVisualQaRanking(index + 1)),
    };
  }
  if (data === 'long-korean') {
    return {
      movements,
      awards: [makeVisualQaAward(1, 'long-korean')],
      rankings: [makeVisualQaRanking(1, '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 테스트 구단 이름')],
    };
  }
  if (data === 'unbroken-token') {
    return {
      movements,
      awards: [makeVisualQaAward(1, 'unbroken')],
      rankings: [makeVisualQaRanking(1, `VISUAL-QA-TEAM-${'UNBROKEN'.repeat(14)}`)],
    };
  }
  return {
    movements,
    awards: [makeVisualQaAward(1)],
    rankings: [makeVisualQaRanking(1)],
  };
};

const offseasonMobileSurface = mobileViewportDirectSurface;

const requireOffseasonInteraction = (
  context: ComponentStateAdapterContext,
  allowedTargets: readonly string[],
  allowedInteractions: readonly string[] = ['default', 'hover', 'focus-visible', 'pressed'],
) => {
  const interaction = context.states.interactions;
  if (!interaction || !allowedInteractions.includes(interaction)) {
    throw new Error(`지원하지 않는 Visual QA offseason interaction: ${interaction ?? '<missing>'}`);
  }
  if (interaction !== 'default' && !allowedTargets.includes(context.interactionTargetId ?? '')) {
    throw new Error(`지원하지 않는 Visual QA offseason interaction target: ${context.interactionTargetId ?? '<missing>'}`);
  }
  return interaction;
};

const sajikGuideLongQuery = '모바일에서도 입력 영역과 결과 카드가 겹치지 않는 매우 긴 사직야구장 좌석 블록 검색어';
const sajikGuideMatches = (limit: number, reason: string) => SAJIK_CANONICAL_BLOCKS
  .slice(0, limit)
  .map((block) => ({ block, reasons: [reason] }));
const sajikGuideData = {
  empty: {
    matches: [],
    query: '등록되지않은구역',
  },
  'long-korean': {
    matches: sajikGuideMatches(3, '공식 좌석 블록 · 모바일 긴 문구 점검'),
    query: sajikGuideLongQuery,
  },
  'maximum-supported': {
    matches: sajikGuideMatches(SAJIK_CANONICAL_BLOCKS.length, '공식 좌석 블록'),
    query: '',
  },
  populated: {
    matches: sajikGuideMatches(10, '공식 좌석 블록'),
    query: '',
  },
  'unbroken-token': {
    matches: sajikGuideMatches(3, `SAJIK-REASON-${'X'.repeat(160)}`),
    query: `SAJIK-${'X'.repeat(160)}`,
  },
};

const sajikGuideInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  pressed: true,
};

const sajikSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
};

const changwonSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
};

const daeguSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
};

const gwangjuSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
};

const daejeonSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
};

const gocheokSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
  'tab-change': true,
};

const incheonSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
  'tab-change': true,
};

const jamsilSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
  'tab-change': true,
};

const suwonSeatMapInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  'keyboard-navigation': true,
  open: true,
  pressed: true,
  selected: true,
  'tab-change': true,
};

const sajikSeatMapSvgInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  'keyboard-navigation': true,
  pressed: true,
};

const gwangjuSeatMapSvgInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  pressed: true,
  selected: true,
  'keyboard-navigation': true,
};

const changwonSeatMapSvgInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  pressed: true,
  selected: true,
  'keyboard-navigation': true,
};

const gocheokSeatMapSvgInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  pressed: true,
  selected: true,
  'keyboard-navigation': true,
};

const daejeonSeatMapSvgInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  pressed: true,
  selected: true,
  'keyboard-navigation': true,
};

const daeguSeatMapSvgInteractions = daejeonSeatMapSvgInteractions;
const incheonSeatMapSvgInteractions = daejeonSeatMapSvgInteractions;
const jamsilSeatMapSvgInteractions = daejeonSeatMapSvgInteractions;
const suwonSeatMapSvgInteractions = daejeonSeatMapSvgInteractions;

const sajikSeatMapEditorInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  pressed: true,
  selected: true,
};

const gwangjuSeatMapEditorInteractions = {
  default: true,
  'focus-visible': true,
  hover: true,
  input: true,
  pressed: true,
  selected: true,
};

const sajikSvgReferenceBlock = SAJIK_CANONICAL_BLOCKS.find((block) => block.id === 'sajik-canonical-322')
  ?? SAJIK_CANONICAL_BLOCKS[0];

const gwangjuSvgReferenceBlock = GWANGJU_BLOCKS.find((block) => block.id === 'k7-121')
  ?? GWANGJU_BLOCKS[0];

const changwonSvgReferenceBlock = CHANGWON_BLOCKS.find((block) => block.id === 'changwon-block-121')
  ?? CHANGWON_BLOCKS[0];

const gocheokSvgReferenceBlock = GOCHEOK_BLOCKS.find((block) => block.id === 'gocheok-d07')
  ?? GOCHEOK_BLOCKS[0];

const daejeonSvgReferenceBlock = DAEJEON_BLOCKS.find((block) => block.category === 'TABLE')
  ?? DAEJEON_BLOCKS[0];

const daeguSvgReferenceBlock = DAEGU_CANONICAL_BLOCKS.find((block) => block.id === 'daegu-away-cheering-1-1')
  ?? DAEGU_CANONICAL_BLOCKS[0];

const incheonSvgReferenceBlock = INCHEON_BLOCKS.find((block) => block.id === 'incheon-114b')
  ?? INCHEON_BLOCKS[0];

const jamsilSvgReferenceBlock = JAMSIL_BLOCKS.find((block) => block.id === 'block-101')
  ?? JAMSIL_BLOCKS[0];

const suwonSvgReferenceBlock = SUWON_BLOCKS.find((block) => block.id === 'suwon-101')
  ?? SUWON_BLOCKS[0];

const retroPowerupCountValues = {
  0: 0,
  1: 1,
  max: Number.MAX_SAFE_INTEGER,
};

const retroPowerupActiveSets: Record<string, string[]> = {
  none: [],
  'magic-bat': ['MAGIC_BAT'],
  'golden-glove': ['GOLDEN_GLOVE'],
  scouter: ['SCOUTER'],
  'magic-bat-golden-glove': ['MAGIC_BAT', 'GOLDEN_GLOVE'],
  'magic-bat-scouter': ['MAGIC_BAT', 'SCOUTER'],
  'golden-glove-scouter': ['GOLDEN_GLOVE', 'SCOUTER'],
  all: ['MAGIC_BAT', 'GOLDEN_GLOVE', 'SCOUTER'],
};

const retroPowerupHandlers: Record<string, ((type: string) => Promise<void>) | undefined> = {
  missing: undefined,
  idle: async () => {},
  pending: () => new Promise<void>(() => {}),
  error: async () => { throw new Error('Visual QA power-up use failed'); },
  success: async () => {},
};

const retroUserStatsIdentities = {
  'normal-image': {
    profileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2300ffff"/%3E%3C/svg%3E',
    userName: '비주얼 QA',
  },
  'missing-image': {
    profileImageUrl: undefined,
    userName: '비주얼 QA',
  },
  'broken-image': {
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    userName: '비주얼 QA',
  },
  'long-korean': {
    profileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%23ff00ff"/%3E%3C/svg%3E',
    userName: '가장 긴 사용자 이름이 모바일 통계 패널 안에서도 안전하게 줄바꿈되는 상태',
  },
  'unbroken-token-broken-image': {
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    userName: `USER-${'X'.repeat(160)}`,
  },
};

const retroUserStatsMetrics = {
  'zero-null': {
    accuracy: undefined,
    maxStreak: 0,
    seasonScore: 0,
    totalScore: 0,
  },
  normal: {
    accuracy: 72.5,
    maxStreak: 2,
    seasonScore: 987,
    totalScore: 456,
  },
  compact: {
    accuracy: 100,
    maxStreak: 99,
    seasonScore: 1000,
    totalScore: 1000000,
  },
  'maximum-supported': {
    accuracy: 100,
    maxStreak: Number.MAX_SAFE_INTEGER,
    seasonScore: Number.MAX_SAFE_INTEGER,
    totalScore: Number.MAX_SAFE_INTEGER,
  },
};

const retroUserStatsRanks = {
  first: 1,
  second: 2,
  third: 3,
  'top-ten': 10,
  regular: 11,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const retroUserStatsStreaks = {
  none: 0,
  low: 1,
  combo: 3,
  hot: 5,
  fire: 7,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const retroUserStatsXp = {
  'rookie-start': {
    experiencePoints: 0,
    level: 1,
    nextLevelExp: 100,
  },
  'minor-partial': {
    experiencePoints: 11050,
    level: 11,
    nextLevelExp: 12100,
  },
  'major-complete': {
    experiencePoints: 96100,
    level: 31,
    nextLevelExp: 96100,
  },
  'hall-overflow': {
    experiencePoints: 999999,
    level: 61,
    nextLevelExp: 372100,
  },
  'maximum-supported': {
    experiencePoints: Number.MAX_SAFE_INTEGER,
    level: 999,
    nextLevelExp: Number.MAX_SAFE_INTEGER,
  },
};

const reviewDialogReviewees = {
  normal: {
    handle: 'visual-qa',
    name: '비주얼 QA',
  },
  'long-korean': {
    handle: 'visual-qa-long',
    name: '모바일 리뷰 대화상자에서 여러 줄로 표시되는 매우 긴 한국어 참여자 이름',
  },
  'unbroken-token': {
    handle: 'visual-qa-token',
    name: `REVIEWEE-${'X'.repeat(160)}`,
  },
};

const reviewDialogCommentPresets = {
  empty: true,
  short: true,
  'long-korean': true,
  'unbroken-200': true,
};

const reviewDialogInteractionStates = {
  default: true,
  hover: true,
  'focus-visible': true,
  pressed: true,
  selected: true,
  input: true,
  submitting: true,
  'keyboard-navigation': true,
};

const rollingNumberValues = {
  negative: -1,
  zero: 0,
  single: 7,
  'boundary-minimum': 99,
  'boundary-maximum': 100,
  'maximum-supported': Number.MAX_SAFE_INTEGER,
};

const offseasonHttpStatuses = new Map([
  ['error-400', 400],
  ['error-401', 401],
  ['error-403', 403],
  ['error-404', 404],
  ['error-409', 409],
  ['error-422', 422],
  ['error-429', 429],
  ['error-500', 500],
  ['error-503', 503],
]);

const resolveOffseasonError = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  if (state === 'long-korean') {
    return new Error('스토브리그 이동 정보를 불러오는 과정에서 문제가 발생했습니다. 잠시 후 필터 조건을 확인하고 다시 시도해 주세요.');
  }
  if (state === 'unbroken-token') return new Error('X'.repeat(180));
  const status = state ? offseasonHttpStatuses.get(state) : undefined;
  if (status === undefined) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return {
    code: 'ERR_BAD_RESPONSE',
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    name: 'AxiosError',
    response: { data: {}, status },
  };
};


const resolveAlertCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      title: '알림',
      description: '내용을 확인해 주세요.',
    },
    'long-korean': {
      title: '모바일 화면에서 확인해야 하는 중요한 알림입니다',
      description: '긴 한국어 안내 문구가 두 줄 이상으로 자연스럽게 줄바꿈되고 가로 스크롤이나 잘림 없이 표시되는지 확인해 주세요.',
    },
    'unbroken-token': {
      title: 'T'.repeat(120),
      description: 'D'.repeat(220),
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const resolveCardCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      action: '자세히 보기',
      content: '카드 본문 내용입니다.',
      description: '카드 설명',
      secondaryAction: '닫기',
      title: '카드 제목',
    },
    'long-korean': {
      action: '전체 경기 일정과 좌석 정보를 자세히 확인하기',
      content: '모바일 화면에서도 긴 카드 본문이 자연스럽게 여러 줄로 이어지고 카드 경계를 벗어나지 않는지 확인합니다.',
      description: '긴 한국어 설명과 작업 영역이 좁은 화면에서 서로 겹치지 않아야 합니다.',
      secondaryAction: '현재 화면에서 나중에 다시 확인하기',
      title: '모바일 화면에서 확인하는 긴 한국어 카드 제목입니다',
    },
    'unbroken-token': {
      action: `CARD-ACTION-${'A'.repeat(120)}`,
      content: `CARD-CONTENT-${'C'.repeat(220)}`,
      description: `CARD-DESCRIPTION-${'D'.repeat(180)}`,
      secondaryAction: `CARD-SECONDARY-${'S'.repeat(120)}`,
      title: `CARD-TITLE-${'T'.repeat(140)}`,
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const resolvePagePrimitiveCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      action: '시작하기',
      body: '페이지 섹션의 본문 내용입니다.',
      description: '페이지 섹션 설명입니다.',
      secondaryAction: '더 알아보기',
      title: '페이지 섹션 제목',
    },
    'long-korean': {
      action: '지금 바로 모든 기능과 경기 정보를 확인하기',
      body: '모바일 화면에서도 페이지 섹션의 긴 한국어 본문이 자연스럽게 여러 줄로 표시되고 인접한 레이아웃을 밀어내지 않는지 확인합니다.',
      description: '긴 설명 문구와 제목, 작업 버튼이 좁은 화면 안에서 서로 겹치지 않고 읽기 쉬운 간격을 유지해야 합니다.',
      secondaryAction: '서비스 이용 방법을 자세히 살펴보기',
      title: '모바일 화면을 위한 길고 구체적인 페이지 섹션 제목입니다',
    },
    'unbroken-token': {
      action: `PAGE-ACTION-${'A'.repeat(120)}`,
      body: `PAGE-BODY-${'B'.repeat(220)}`,
      description: `PAGE-DESCRIPTION-${'D'.repeat(180)}`,
      secondaryAction: `PAGE-SECONDARY-${'S'.repeat(120)}`,
      title: `PAGE-TITLE-${'T'.repeat(140)}`,
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const resolveTableCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      caption: '선수 명단',
      cell: '김선수',
      head: '선수',
    },
    'long-korean': {
      caption: '모바일 화면에서 긴 한국어 표 제목과 행 내용의 배치 상태를 확인합니다.',
      cell: '모바일에서도 중요한 선수 이동 정보와 상세 계약 내용을 빠짐없이 확인할 수 있어야 합니다.',
      head: '선수 이동과 계약의 상세 정보',
    },
    'unbroken-token': {
      caption: `TABLE-CAPTION-${'C'.repeat(180)}`,
      cell: `TABLE-CELL-${'D'.repeat(220)}`,
      head: `TABLE-HEAD-${'H'.repeat(140)}`,
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const resolveStatusBadgeLabel = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    'null-optional': undefined,
    single: '진행 중',
    'long-korean': '모바일 화면에서 아주 긴 경기 진행 상태와 운영 안내를 함께 표시하는 배지',
    'unbroken-token': `STATUS-BADGE-${'S'.repeat(180)}`,
  })
);

const resolveTextControlCopy = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    empty: '',
    single: '입력 내용',
    'long-korean': '모바일 화면에서 긴 한국어 입력 내용이 컨트롤의 너비와 높이 안에서 자연스럽게 표시되는지 확인합니다.',
    'unbroken-token': `FORM-CONTROL-${'X'.repeat(180)}`,
  })
);

const resolveButtonCopy = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    single: '확인',
    'long-korean': '모바일 화면에서 모든 경기 일정과 좌석 안내를 자세히 확인하기',
    'unbroken-token': `BUTTON-${'X'.repeat(180)}`,
  })
);

const resolveProfileAvatarData = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    single: {
      alt: '비주얼 QA 사용자',
      fallbackName: '비주얼 QA 사용자',
      src: retroAvatarDataUrl,
    },
    'broken-image': {
      alt: '이미지를 불러올 수 없는 사용자',
      fallbackName: '이미지 실패 사용자',
      src: 'data:image/png;base64,bm90LXZhbGlk',
    },
    'missing-image': {
      alt: '기본 프로필 사용자',
      fallbackName: '기본 프로필 사용자',
      src: null,
    },
    'long-korean': {
      alt: '모바일 화면에서 긴 한국어 대체 이름을 사용하는 프로필 이미지',
      fallbackName: '모바일 화면에서도 안전하게 표시되어야 하는 매우 긴 한국어 사용자 이름',
      src: null,
    },
    'unbroken-token': {
      alt: `AVATAR-ALT-${'A'.repeat(160)}`,
      fallbackName: `AVATAR-${'X'.repeat(180)}`,
      src: null,
    },
    'null-optional': {
      alt: '',
      fallbackName: undefined,
      src: undefined,
    },
  })
);

const profileAvatarDimensions = {
  'responsive-sm': { size: 'sm' },
  'responsive-md': { size: 'md' },
  'responsive-lg': { size: 'lg' },
  'square-24': { height: 24, width: 24 },
  'square-26': { height: 26, width: 26 },
  'square-30': { height: 30, width: 30 },
  'square-32': { height: 32, width: 32 },
  'square-40': { height: 40, width: 40 },
  'square-48': { height: 48, width: 48 },
  'square-56': { height: 56, width: 56 },
  'square-64': { height: 64, width: 64 },
  'square-80': { height: 80, width: 80 },
  'square-96': { height: 96, width: 96 },
  'width-only-40': { width: 40 },
  'height-only-40': { height: 40 },
  'landscape-96x24': { height: 24, width: 96 },
  'portrait-24x96': { height: 96, width: 24 },
} as const;

const resolvePlainDialogCopy = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    single: {
      body: ['대화상자 본문 내용입니다.'],
      description: '필요한 내용을 확인해 주세요.',
      primary: '확인',
      secondary: '취소',
      title: '안내',
    },
    'long-korean': {
      body: Array.from({ length: 18 }, (_, index) => (
        `모바일 화면에서 긴 대화상자 본문 ${index + 1}번째 문단이 헤더와 하단 작업 영역을 가리지 않고 내부에서 안전하게 스크롤되는지 확인합니다.`
      )),
      description: '긴 한국어 설명과 제목이 닫기 버튼을 침범하지 않고 화면 너비 안에서 자연스럽게 여러 줄로 표시되어야 합니다.',
      primary: '모든 변경 내용을 확인하고 안전하게 적용하기',
      secondary: '현재 입력 내용을 유지한 채 이전 화면으로 돌아가기',
      title: '모바일 화면에서 확인해야 하는 매우 길고 구체적인 대화상자 제목입니다',
    },
    'unbroken-token': {
      body: [`DIALOG-BODY-${'B'.repeat(520)}`],
      description: `DIALOG-DESCRIPTION-${'D'.repeat(220)}`,
      primary: `DIALOG-CONFIRM-${'C'.repeat(120)}`,
      secondary: `DIALOG-CANCEL-${'X'.repeat(120)}`,
      title: `DIALOG-TITLE-${'T'.repeat(180)}`,
    },
    'null-optional': {
      body: [],
      description: undefined,
      primary: '확인',
      secondary: '취소',
      title: undefined,
    },
  })
);

const plainDialogBody = (body: readonly string[]) => createElement(
  'div',
  { className: 'min-w-0 space-y-3 [overflow-wrap:anywhere]' },
  ...body.map((paragraph, index) => createElement('p', { key: index }, paragraph)),
);

const plainDialogFooter = (primary: string, secondary: string) => [
  createElement('button', {
    className: 'min-h-11 min-w-0 max-w-full rounded-lg border px-4 py-2 font-semibold [overflow-wrap:anywhere]',
    key: 'secondary',
    type: 'button',
  }, secondary),
  createElement('button', {
    className: 'min-h-11 min-w-0 max-w-full rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground [overflow-wrap:anywhere]',
    key: 'primary',
    type: 'button',
  }, primary),
];

const resolvePlainMenuCopy = (context: ComponentStateAdapterContext) => (
  requireStateValueFromMap(context, 'data', {
    single: '메뉴 항목',
    'long-korean': '모바일 화면에서도 긴 한국어 메뉴 항목이 패널 경계를 벗어나지 않고 자연스럽게 여러 줄로 표시되어야 합니다',
    'unbroken-token': `MENU-ITEM-${'M'.repeat(220)}`,
  })
);

const plainMenuItems = (copy: string, count: number, role: 'menu' | 'dialog') => createElement(
  'div',
  { className: 'w-64 max-w-full space-y-1 p-2' },
  ...Array.from({ length: count }, (_, index) => createElement(
    'button',
    {
      className: 'min-h-11 w-full min-w-0 rounded-lg px-3 py-2 text-left text-15 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring [overflow-wrap:anywhere]',
      key: index,
      role: role === 'menu' ? 'menuitem' : undefined,
      type: 'button',
    },
    `${copy} ${index + 1}`,
  )),
);

const buttonIcon = () => createElement(
  'svg',
  { 'aria-hidden': true, fill: 'none', key: 'icon', viewBox: '0 0 24 24' },
  createElement('path', {
    d: 'M5 12h14m-6-6 6 6-6 6',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeWidth: 2,
  }),
);

const resolveButtonChildren = (
  context: ComponentStateAdapterContext,
  content: string,
) => {
  const copy = resolveButtonCopy(context);
  if (content === 'icon-only') return buttonIcon();
  if (content === 'leading-icon') return [buttonIcon(), copy];
  if (content === 'trailing-icon') return [copy, buttonIcon()];
  return copy;
};

const resolveButtonState = (
  context: ComponentStateAdapterContext,
  {
    includeInvalid,
    sizes,
    testId,
    variants,
  }: {
    includeInvalid: boolean;
    sizes: Record<string, string>;
    testId: string;
    variants: Record<string, string>;
  },
) => {
  const availability = resolveDeclaredVariant(context, 'availability', {
    disabled: 'disabled',
    enabled: 'enabled',
  });
  const element = resolveDeclaredVariant(context, 'element', {
    'as-child-link': 'as-child-link',
    button: 'button',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    'focus-visible': 'focus-visible',
    hover: 'hover',
    pressed: 'pressed',
  });
  if (element === 'as-child-link' && availability === 'disabled') {
    throw new Error('지원하지 않는 Visual QA button 조합: anchor elements do not support disabled');
  }
  if (availability === 'disabled' && interaction !== 'default') {
    throw new Error(`지원하지 않는 Visual QA interaction state: interactions=${interaction}, availability=${availability}`);
  }
  if (interaction !== 'default' && context.interactionTargetId !== 'control') {
    throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
  }
  const content = resolveDeclaredVariant(context, 'content', {
    'icon-only': 'icon-only',
    'label-only': 'label-only',
    'leading-icon': 'leading-icon',
    'trailing-icon': 'trailing-icon',
  });
  const size = resolveDeclaredVariant(context, 'size', sizes);
  const iconSize = size === 'icon' || size === 'iconTouch';
  if ((content === 'icon-only') !== iconSize) {
    throw new Error(`지원하지 않는 Visual QA button content/size 조합: content=${content}, size=${size}`);
  }
  if (content === 'icon-only' && context.states.data !== 'single') {
    throw new Error(`지원하지 않는 Visual QA icon button data: ${context.states.data ?? '<missing>'}`);
  }
  const controlChildren = resolveButtonChildren(context, content);
  const asChild = element === 'as-child-link';
  return {
    props: {
      ...(includeInvalid ? {
        'aria-invalid': resolveDeclaredVariant(context, 'invalid', {
          false: false,
          true: true,
        }),
      } : {}),
      'aria-label': content === 'icon-only' ? '다음 화면으로 이동' : undefined,
      asChild,
      children: asChild
        ? createElement('a', { href: '#visual-qa-button' }, controlChildren)
        : controlChildren,
      'data-testid': testId,
      disabled: asChild ? undefined : availability === 'disabled',
      onClick: () => {},
      size,
      variant: resolveDeclaredVariant(context, 'variant', variants),
    },
    captureSelector: `[data-testid="${testId}"]`,
    surfaceClassName: 'flex min-h-28 w-full min-w-0 max-w-[320px] items-center justify-center overflow-visible bg-transparent p-4 shadow-none',
  };
};

const resolveLoadingSpinnerCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    loading: {
      message: '로딩 중...',
      subMessage: '잠시만 기다려주세요.',
    },
    empty: {
      message: '',
      subMessage: '',
    },
    'long-korean': {
      message: '모바일 화면에서 데이터를 안전하게 불러오고 있습니다.',
      subMessage: '긴 한국어 안내가 자연스럽게 줄바꿈되고 요소 밖으로 넘치지 않는지 확인합니다.',
    },
    'unbroken-token': {
      message: 'L'.repeat(160),
      subMessage: 'S'.repeat(220),
    },
    'null-optional': {},
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const verificationDialogLineBreak = (first: string, second: string) => (
  createElement(Fragment, null, first, createElement('br'), second)
);

const resolveVerificationRequiredDialogCopy = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const copyPreset = context.variants.copyPreset;
  const singleCopyPresets = {
    'advanced-security': {
      title: '고급 설정 진입',
      description: verificationDialogLineBreak(
        '탈퇴 예약과 같은 고급 설정은 본인 확인 후에만 열 수 있습니다.',
        '확인 후에만 고급 설정 내용을 볼 수 있습니다.',
      ),
      confirmLabel: '고급 설정 진입',
    },
    'password-change': {
      title: '비밀번호 변경',
      description: '비밀번호 변경은 민감한 작업입니다. 본인 확인을 위해 보안 모드로 이동합니다.',
      confirmLabel: '안전하게 진행',
    },
    unlink: {
      title: '연동 해제',
      description: verificationDialogLineBreak(
        '로그인 수단을 변경하기 전에 본인 확인이 필요합니다.',
        '계속 진행하면 연동이 해제됩니다.',
      ),
      confirmLabel: '연동 해제 진행',
    },
  } as const;
  if (state === 'single') {
    if (!copyPreset || !Object.prototype.hasOwnProperty.call(singleCopyPresets, copyPreset)) {
      throw new Error(`지원하지 않는 Visual QA variant: copyPreset=${copyPreset ?? '<missing>'}`);
    }
    return singleCopyPresets[copyPreset as keyof typeof singleCopyPresets];
  }
  if (copyPreset !== 'none') {
    throw new Error(`지원하지 않는 Visual QA state/variant 조합: data=${state ?? '<missing>'}, copyPreset=${copyPreset ?? '<missing>'}`);
  }
  const declared = {
    'null-optional': {},
    'long-korean': {
      title: '모바일 화면에서 민감한 계정 작업을 계속하기 전에 본인인증이 필요합니다',
      description: '긴 한국어 본인인증 안내 문구와 작업 설명이 여러 줄로 자연스럽게 줄바꿈되고 작은 화면에서도 모든 내용을 확인할 수 있는지 검증합니다.',
      confirmLabel: '본인인증을 완료하고 안전하게 다음 단계로 계속 진행하기',
    },
    'unbroken-token': {
      title: 'T'.repeat(120),
      description: 'D'.repeat(220),
      confirmLabel: 'C'.repeat(96),
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const viewportDeferredSlot = (
  tone: 'content' | 'fallback',
  title: string,
  description: string,
) => createElement(
  'div',
  {
    className: tone === 'content'
      ? 'w-full min-w-0 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 [overflow-wrap:anywhere]'
      : 'w-full min-w-0 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-slate-700 [overflow-wrap:anywhere]',
    'data-vqa-deferred-slot': tone,
  },
  createElement('p', { className: 'font-bold' }, title),
  createElement('p', { className: 'mt-2 text-sm leading-relaxed' }, description),
);

const resolveViewportDeferredSlots = (context: ComponentStateAdapterContext) => {
  const state = context.states.data;
  const declared = {
    single: {
      children: viewportDeferredSlot('content', '실제 콘텐츠', '화면 진입 후 표시되는 내용입니다.'),
      fallback: viewportDeferredSlot('fallback', '콘텐츠 준비 중', '화면 진입 전 자리 표시자입니다.'),
    },
    'long-korean': {
      children: viewportDeferredSlot(
        'content',
        '화면에 진입한 뒤 표시되는 지연된 실제 콘텐츠입니다',
        '긴 한국어 문구가 모바일 화면에서 자연스럽게 여러 줄로 표시되고 관찰 컨테이너의 너비를 벗어나지 않는지 확인합니다.',
      ),
      fallback: viewportDeferredSlot(
        'fallback',
        '화면에 가까워질 때까지 콘텐츠를 준비하고 있습니다',
        '지연 로딩 자리 표시자의 긴 안내 문구도 작은 화면에서 잘리거나 가로 스크롤을 만들지 않아야 합니다.',
      ),
    },
    'unbroken-token': {
      children: viewportDeferredSlot('content', 'C'.repeat(120), 'D'.repeat(220)),
      fallback: viewportDeferredSlot('fallback', 'F'.repeat(120), 'P'.repeat(220)),
    },
  } as const;
  if (!state || !Object.prototype.hasOwnProperty.call(declared, state)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${state ?? '<missing>'}`);
  }
  return declared[state as keyof typeof declared];
};

const alertLeadingIcon = () => createElement(
  'svg',
  {
    'aria-hidden': 'true',
    fill: 'none',
    viewBox: '0 0 24 24',
  },
  createElement('path', {
    d: 'M12 8v5m0 3h.01M10.3 3.8 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeWidth: 2,
  }),
);

const cardActionButton = (key: string, label: string, primary = false) => createElement(
  'button',
  {
    className: primary
      ? 'min-h-11 max-w-full rounded-md bg-slate-900 px-3 py-2 text-left text-sm text-white [overflow-wrap:anywhere]'
      : 'min-h-11 max-w-full rounded-md border px-3 py-2 text-left text-sm [overflow-wrap:anywhere]',
    key,
    type: 'button',
  },
  label,
);

const cardHeaderChildren = (
  copy: ReturnType<typeof resolveCardCopy>,
  includeAction: boolean,
) => [
  createElement(CardTitle, { key: 'title' }, copy.title),
  createElement(CardDescription, { key: 'description' }, copy.description),
  includeAction
    ? createElement(
      CardAction,
      { key: 'action' },
      cardActionButton('primary-action', copy.action, true),
    )
    : null,
].filter((child) => child !== null);

const cardFooterChildren = (copy: ReturnType<typeof resolveCardCopy>) => [
  cardActionButton('primary', copy.action, true),
  cardActionButton('secondary', copy.secondaryAction),
];

const cardPrimitiveSurface = 'block min-h-24 w-full max-w-[320px] overflow-hidden rounded-xl border bg-card p-0 text-card-foreground shadow-none';

const pagePrimitiveChildren = (copy: ReturnType<typeof resolvePagePrimitiveCopy>) => [
  createElement(
    'h3',
    { className: 'text-xl font-semibold [overflow-wrap:anywhere]', key: 'title' },
    copy.title,
  ),
  createElement(
    'p',
    { className: 'text-sm text-slate-600 [overflow-wrap:anywhere]', key: 'body' },
    copy.body,
  ),
];

const pageCtaChildren = (copy: ReturnType<typeof resolvePagePrimitiveCopy>) => [
  cardActionButton('primary', copy.action, true),
  cardActionButton('secondary', copy.secondaryAction),
];

const pagePrimitiveSurface = 'block min-h-24 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none';

const tablePrimitiveSurface = 'block min-h-0 w-full max-w-[320px] overflow-hidden rounded-xl border bg-card p-0 text-card-foreground shadow-none';
const statusBadgeSurface = 'status-badge-hover-scope flex min-h-24 w-full min-w-0 max-w-[320px] items-center justify-start overflow-visible bg-transparent p-4 shadow-none';
const formControlSurface = 'flex min-h-24 w-full min-w-0 max-w-[320px] items-center overflow-visible bg-transparent p-4 shadow-none';

const resolveTableColumnCount = (context: ComponentStateAdapterContext) => (
  resolveDeclaredVariant(context, 'columns', {
    compact: 2,
    wide: 5,
  })
);

const tableCheckbox = (label: string) => createElement('input', {
  'aria-label': label,
  className: 'h-5 w-5 accent-slate-900',
  readOnly: true,
  role: 'checkbox',
  type: 'checkbox',
});

const tableHeadCells = (
  copy: ReturnType<typeof resolveTableCopy>,
  count: number,
) => Array.from({ length: count }, (_, index) => createElement(
  TableHead,
  { key: `head-${index}` },
  `${copy.head} ${index + 1}`,
));

const tableBodyCells = (
  copy: ReturnType<typeof resolveTableCopy>,
  count: number,
  rowIndex = 0,
) => Array.from({ length: count }, (_, index) => createElement(
  TableCell,
  { key: `cell-${rowIndex}-${index}` },
  `${copy.cell} ${rowIndex + 1}-${index + 1}`,
));

const tableBodyRows = (
  copy: ReturnType<typeof resolveTableCopy>,
  columnCount: number,
  rowCount: number,
  selected: boolean,
) => Array.from({ length: rowCount }, (_, index) => createElement(
  TableRow,
  {
    'data-state': selected && index === 0 ? 'selected' : undefined,
    key: `row-${index}`,
  } as ComponentProps<typeof TableRow> & { 'data-state'?: string },
  ...tableBodyCells(copy, columnCount, index),
));

const leaderboardRuntimeDataStates = [
  'broken-image',
  'empty',
  'loading',
  'long-korean',
  'maximum-supported',
  'populated',
  'unbroken-token',
] as const;

const resolveLeaderboardRuntimeData = (context: ComponentStateAdapterContext) => {
  const dataState = context.states.data;
  if (!leaderboardRuntimeDataStates.some((state) => state === dataState)) {
    throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
  }

  const entryCount = dataState === 'maximum-supported'
    ? 10
    : dataState === 'empty' || dataState === 'loading'
      ? 0
      : 3;
  const leaderboard = Array.from({ length: entryCount }, (_, index) => {
    const rank = index + 1;
    const longCopy = dataState === 'long-korean';
    const tokenCopy = dataState === 'unbroken-token';
    return {
      rank,
      handle: index === 0
        ? 'visualqa-user'
        : tokenCopy
          ? `handle-${'X'.repeat(96)}-${rank}`
          : `visualqa-rival-${rank}`,
      userName: longCopy
        ? `대한민국프로야구모바일리더보드검증사용자${rank}`
        : tokenCopy
          ? `USER${'Y'.repeat(120)}${rank}`
          : `비주얼큐에이 ${rank}`,
      profileImageUrl: dataState === 'broken-image' && index === 0
        ? 'data:image/png;base64,bm90LXZhbGlk'
        : undefined,
      level: Math.min(99, 31 - index),
      rankTitle: longCopy
        ? '명예의전당에오른전설적인예측마스터'
        : tokenCopy
          ? `TIER${'Z'.repeat(80)}`
          : index === 0 ? 'HALL_OF_FAME' : 'MAJOR_LEAGUER',
      score: Math.max(1, 987654 - index * 43210),
      streak: Math.max(0, 12 - index),
      maxStreak: 25 - index,
      accuracy: 91.7 - index,
      rankChange: index % 3 - 1,
    };
  });
  const copy = dataState === 'long-korean'
    ? '긴 한국어 리더보드 소식이 작은 화면에서도 자연스럽게 흐르고 잘리지 않는지 확인합니다.'
    : dataState === 'unbroken-token'
      ? `NEWS-${'N'.repeat(180)}`
      : '비주얼 QA 사용자가 시즌 리더보드 1위에 올랐습니다.';

  return {
    hotStreaks: entryCount === 0 ? [] : [{
      handle: leaderboard[0]?.handle,
      userName: leaderboard[0]?.userName ?? '비주얼 QA',
      profileImageUrl: leaderboard[0]?.profileImageUrl,
      streak: 12,
      level: 31,
    }],
    isLoading: dataState === 'loading',
    leaderboard,
    tickerMessages: entryCount === 0 ? [] : [{
      id: `visual-qa-${dataState}`,
      text: copy,
      type: 'streak' as const,
      timestamp: 1,
    }],
  };
};

const resolveLeaderboardRuntimeAuth = (context: ComponentStateAdapterContext) => {
  const phase = resolveDeclaredVariant(context, 'authPhase', {
    'auth-loading': 'auth-loading',
    'authenticated-fallback': 'authenticated-fallback',
    'authenticated-resolved': 'authenticated-resolved',
    public: 'public',
  });
  const expectedPermission = phase === 'public' ? 'anonymous' : 'user';
  if (context.states.permissions !== expectedPermission) {
    throw new Error(
      `지원하지 않는 Visual QA state/variant 조합: permissions=${context.states.permissions ?? '<missing>'}, authPhase=${phase}`,
    );
  }
  return phase;
};

const retroLevelValues = {
  hall: {
    'boundary-maximum': 999,
    'boundary-minimum': 61,
  },
  major: {
    'boundary-maximum': 60,
    'boundary-minimum': 31,
  },
  minor: {
    'boundary-maximum': 30,
    'boundary-minimum': 11,
  },
  rookie: {
    'boundary-maximum': 10,
    'boundary-minimum': 1,
  },
};

const retroProgressValues = {
  complete: { max: 100, value: 100 },
  negative: { max: 100, value: -20 },
  overflow: { max: 100, value: 160 },
  partial: { max: 100, value: 37 },
  zero: { max: 100, value: 0 },
  'zero-maximum': { max: 0, value: 37 },
};

const retroAvatarDataUrl = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"%3E%3Crect width="32" height="32" fill="%2300ffff"/%3E%3Ccircle cx="16" cy="13" r="6" fill="%231a1a2e"/%3E%3Cpath d="M6 30c1-8 6-11 10-11s9 3 10 11" fill="%231a1a2e"/%3E%3C/svg%3E';

const retroLeaderboardRowData = {
  'broken-image': {
    level: 31,
    profileImageUrl: 'data:image/png;base64,bm90LXZhbGlk',
    score: 456_789,
    streak: 4,
    userName: '이미지 실패 사용자',
  },
  'long-korean': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 345_678,
    streak: 12,
    userName: '모바일 화면에서도 긴 한국어 사용자 이름이 안전하게 줄임표로 표시되는지 확인합니다',
  },
  'maximum-supported': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: Number.MAX_SAFE_INTEGER,
    streak: Number.MAX_SAFE_INTEGER,
    userName: '최대 점수',
  },
  'missing-image': {
    level: 31,
    score: 234_567,
    streak: 0,
    userName: '기본 아바타 사용자',
  },
  single: {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 123_456,
    streak: 7,
    userName: '비주얼 QA',
  },
  'unbroken-token': {
    level: 31,
    profileImageUrl: retroAvatarDataUrl,
    score: 567_890,
    streak: 21,
    userName: `USER-${'X'.repeat(160)}`,
  },
};

const retroComboStreaks = {
  amazing: {
    'boundary-minimum': 5,
    'maximum-supported': 6,
  },
  combo: {
    'boundary-minimum': 3,
    'maximum-supported': 4,
  },
  fire: {
    'boundary-minimum': 7,
    'maximum-supported': 9,
  },
  legendary: {
    'boundary-minimum': 10,
    'maximum-supported': Number.MAX_SAFE_INTEGER,
  },
  nice: {
    'boundary-minimum': 1,
    'maximum-supported': 2,
  },
};

const retroComboScores = {
  maximum: Number.MAX_SAFE_INTEGER,
  positive: 12_345,
  zero: 0,
};

const retroFlickerCopy = {
  'long-korean': '모바일 화면에서 깜빡임 효과가 적용된 긴 한국어 문구를 확인합니다',
  single: 'FLICKER',
  'unbroken-token': `FLICKER-${'X'.repeat(160)}`,
};

const retroGlitchCopy = {
  'long-korean': '모바일 화면에서 글리치 효과가 적용된 긴 한국어 문구를 확인합니다',
  single: 'GLITCH',
  'unbroken-token': `GLITCH-${'X'.repeat(160)}`,
};

const retroDotMatrixCopy = {
  'long-korean': '모바일 화면에서도 도트 매트릭스 안내 문구가 안전하게 줄바꿈되는지 확인합니다',
  single: '도트 매트릭스',
  'unbroken-token': `DOT-MATRIX-${'X'.repeat(160)}`,
};

const retroAnimatedCrownCopy = {
  'long-korean': '모바일 화면의 우승 왕관 장식',
  single: '👑',
  'unbroken-token': `CROWN-${'X'.repeat(160)}`,
};

const retroPixelCrownCopy = {
  'long-korean': '모바일 화면의 픽셀 왕관 장식',
  single: '♛',
  'unbroken-token': `PIXEL-CROWN-${'X'.repeat(160)}`,
};

const retroButtonCopy = {
  'long-korean': '모바일 화면에서도 안전하게 동작하는 긴 작업 버튼',
  single: '확인',
  'unbroken-token': `BUTTON-${'X'.repeat(160)}`,
};

const retroCardCopy = {
  'long-korean': '모바일 화면에서도 긴 한국어 카드 내용이 안전하게 줄바꿈되는지 확인합니다',
  single: '레트로 카드',
  'unbroken-token': `CARD-${'X'.repeat(160)}`,
};

const retroContainerCopy = {
  'long-korean': '모바일 화면에서도 긴 한국어 컨테이너 내용이 안전하게 줄바꿈되는지 확인합니다',
  single: '레트로 컨테이너',
  'unbroken-token': `CONTAINER-${'X'.repeat(160)}`,
};

const retroEmptyStateCopy = {
  'long-korean': '모바일 화면에서 표시할 기록이 아직 없습니다. 새로운 활동을 시작하면 이 영역에 내용이 표시됩니다.',
  single: '표시할 내용이 없습니다',
  'unbroken-token': `EMPTY-${'X'.repeat(160)}`,
};

const retroTickerCopy = {
  empty: null,
  'long-korean': '모바일 화면에서도 긴 실시간 알림 문구가 흐르는 동안 안전하게 표시되는지 확인합니다',
  single: '새로운 예측 결과가 집계되었습니다',
  'unbroken-token': `TICKER-${'X'.repeat(160)}`,
};

const retroFooterHotStreaks = {
  empty: [],
  'long-korean': [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 12,
    userName: '모바일 화면에서도 긴 한국어 사용자 이름과 연승 정보가 안전하게 표시되는지 확인합니다',
  }],
  'maximum-supported': [{
    level: 61,
    rank: 1,
    score: Number.MAX_SAFE_INTEGER,
    streak: Number.MAX_SAFE_INTEGER,
    userName: '최대 연승 사용자',
  }],
  single: [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 7,
    userName: '연승 사용자',
  }],
  'unbroken-token': [{
    level: 31,
    rank: 1,
    score: 123_456,
    streak: 21,
    userName: `HOT-STREAK-${'X'.repeat(160)}`,
  }],
};


const retroRankBadgeCopy = {
  'long-korean': '정규시즌 통합 순위 안내 문구',
  'maximum-supported': String(Number.MAX_SAFE_INTEGER),
  single: '1',
  'unbroken-token': `RANK-${'X'.repeat(160)}`,
};

const retroNumericCopy = {
  'long-korean': '시즌 누적 최고 점수 안내 문구',
  'maximum-supported': String(Number.MAX_SAFE_INTEGER),
  negative: '-12,345',
  single: '12,345',
  'unbroken-token': `SCORE-${'X'.repeat(160)}`,
  zero: '0',
};

const retroStreakValues = {
  combo: {
    'boundary-minimum': 3,
    'maximum-supported': 4,
  },
  fire: {
    'boundary-minimum': 7,
    'maximum-supported': Number.MAX_SAFE_INTEGER,
  },
  hot: {
    'boundary-minimum': 5,
    'maximum-supported': 6,
  },
  low: {
    'boundary-minimum': 0,
    'maximum-supported': 2,
  },
};

const authLayoutCopy = {
  'long-korean': '모바일 화면에서도 인증 절차의 목적과 다음 행동을 분명히 이해할 수 있도록 충분히 길게 작성한 안내 문구입니다.',
  'maximum-supported': '계정 정보 확인, 보안 설정, 복구 수단 검토, 서비스 약관 확인을 모두 마친 뒤 다음 단계로 이동해 주세요.',
  single: '인증 흐름 콘텐츠',
  'unbroken-token': `AUTH-LAYOUT-${'X'.repeat(180)}`,
};

const adSlotContent = {
  empty: undefined,
  'long-korean': createElement(
    'p',
    { className: 'min-w-0 break-words text-body text-foreground' },
    '모바일 광고 영역 안에서도 제휴 안내와 프로모션 설명이 자연스럽게 여러 줄로 표시되는지 확인하는 충분히 긴 한국어 문구입니다.',
  ),
  'maximum-supported': createElement(
    'div',
    { className: 'min-w-0 space-y-2 text-body text-foreground' },
    createElement('p', { key: 'title', className: 'font-semibold' }, '공식 파트너 프로모션'),
    createElement('p', { key: 'description' }, '최대 지원 콘텐츠 구성에서 제목과 설명, 보조 안내가 안전하게 쌓이는지 확인합니다.'),
    createElement('p', { key: 'caption', className: 'text-sm text-muted-foreground' }, '광고 · 제휴 콘텐츠'),
  ),
  single: createElement('p', { className: 'text-body text-foreground' }, '공식 파트너 안내'),
  'unbroken-token': createElement(
    'p',
    { className: 'min-w-0 break-all text-body text-foreground' },
    `AD-CONTENT-${'X'.repeat(200)}`,
  ),
};

const deferredMarkdownCopy = {
  empty: '',
  'long-korean': '# 모바일 안내\n\n좁은 화면에서도 제목과 본문이 자연스럽게 줄바꿈되고, 긴 한국어 설명이 카드 밖으로 넘치지 않아야 합니다.',
  single: '## 경기 안내\n\n오늘의 경기와 응원 정보를 확인하세요.',
  'unbroken-token': `VISUAL-QA-MARKDOWN-${'X'.repeat(180)}`,
} as const;

const swipeToRevealCopy = {
  'long-korean': '모바일 저장 목록에서 여러 줄로 표시되는 긴 응원글 제목과 보조 설명입니다.',
  single: '저장된 응원글',
  'unbroken-token': `SAVED-POST-${'X'.repeat(180)}`,
} as const;


const homeRecoveryManualRequest = {
  scope: 'home-bootstrap',
  missingItems: [
    { key: 'games', label: '오늘 경기' },
    { key: 'scheduled-games', label: '예정 경기' },
  ],
  operatorMessage: '운영자가 내부 기준 자료를 확인한 뒤 다시 제공해야 합니다.',
  blocking: true,
};

const ticketPreviewDataUrl = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"%3E%3Crect width="640" height="360" rx="24" fill="%23f1f5f9"/%3E%3Cpath d="M48 72h544v216H48z" fill="%23ffffff" stroke="%231f5c4a" stroke-width="8"/%3E%3Ctext x="320" y="180" text-anchor="middle" dominant-baseline="middle" font-size="42" font-family="sans-serif" fill="%231f5c4a"%3EVISUAL QA TICKET%3C/text%3E%3C/svg%3E';
const ticketResultData = {
  single: {
    awayTeam: '두산',
    date: '2026-08-23',
    homeTeam: 'LG',
    row: '3열',
    seat: '12번',
    section: '오렌지석',
    stadium: '잠실야구장',
  },
  'maximum-supported': {
    awayTeam: '원정팀 최대 지원 이름',
    date: '2099-12-31',
    homeTeam: '홈팀 최대 지원 이름',
    row: '999999열',
    seat: '999999번',
    section: '최대 지원 좌석 구역',
    stadium: '최대 지원 길이의 야구장 이름',
  },
  'long-korean': {
    awayTeam: '모바일에서도 안전하게 표시되어야 하는 긴 원정팀 이름',
    date: '2026년 8월 23일 일요일 저녁 경기',
    homeTeam: '모바일에서도 안전하게 표시되어야 하는 긴 홈팀 이름',
    row: '매우 긴 좌석 열 안내',
    seat: '매우 긴 좌석 번호 안내',
    section: '모바일 티켓 결과에서 여러 줄로 표시되는 매우 긴 좌석 구역',
    stadium: '서울특별시 종합운동장 야구장 공식 관람 구역',
  },
  'null-optional': {
    awayTeam: null,
    date: null,
    homeTeam: null,
    row: null,
    seat: null,
    section: null,
    stadium: null,
  },
  'unbroken-token': {
    awayTeam: `AWAY-${'A'.repeat(120)}`,
    date: `DATE-${'D'.repeat(120)}`,
    homeTeam: `HOME-${'H'.repeat(120)}`,
    row: `ROW-${'R'.repeat(120)}`,
    seat: `SEAT-${'S'.repeat(120)}`,
    section: `SECTION-${'X'.repeat(160)}`,
    stadium: `STADIUM-${'Y'.repeat(180)}`,
  },
};

const signUpStatusErrorCopy = {
  'long-korean': '모바일 화면에서도 회원가입 실패 원인과 다시 시도할 방법을 정확히 이해할 수 있도록 충분히 길게 작성한 오류 안내입니다.',
  single: '이미 사용 중인 이메일입니다.',
  'unbroken-token': `SIGN-UP-ERROR-${'X'.repeat(180)}`,
};

const oauthEmailChallengeId = 'oauth-challenge-visual-qa';
const oauthEmailSentData = {
  single: {
    expiresAt: '2099-08-23T12:00:00.000Z',
    maskedEmail: 'v***@example.com',
  },
  'long-korean': {
    expiresAt: '2099-08-23T12:00:00.000Z',
    maskedEmail: '모바일에서도 여러 줄로 안전하게 표시되어야 하는 매우 긴 이메일 안내 수신자@example.com',
  },
  'unbroken-token': {
    expiresAt: '2099-08-23T12:00:00.000Z',
    maskedEmail: `OAUTH-EMAIL-${'X'.repeat(180)}@example.com`,
  },
  'null-optional': {
    expiresAt: null,
    maskedEmail: null,
  },
};

const commonCopy = {
  empty: {
    description: '표시할 항목이 없습니다.',
    title: '아직 내용이 없습니다',
  },
  'long-korean': {
    description: '모바일 화면에서도 현재 상태와 다음에 수행할 수 있는 행동을 정확히 이해할 수 있도록 충분히 길게 작성한 공통 안내 문구입니다.',
    title: '요청한 내용을 아직 표시할 수 없어 잠시 후 다시 확인해 주세요',
  },
  'maximum-supported': {
    description: '첫 번째 안내 · 두 번째 안내 · 세 번째 안내 · 네 번째 안내',
    title: '지원하는 최대 공통 콘텐츠 구성',
  },
  single: {
    description: '다음 행동을 선택해 주세요.',
    title: '공통 상태',
  },
  'unbroken-token': {
    description: `EMPTY-DESCRIPTION-${'Y'.repeat(200)}`,
    title: `EMPTY-TITLE-${'X'.repeat(160)}`,
  },
};

const simpleMarkdownContent = {
  empty: '',
  'long-korean': `# 모바일 문서 읽기 검증

작은 화면에서도 긴 한국어 문장이 자연스럽게 여러 줄로 이어지고, 제목과 본문 및 [관련 안내 링크](https://example.com/docs)가 서로 겹치거나 화면 밖으로 밀려나지 않아야 합니다. 필요한 정보를 충분히 전달하면서도 문단 사이의 간격과 줄 높이가 안정적으로 유지되는지 확인합니다.`,
  'maximum-supported': `# 전체 마크다운 구성

도입 문단과 **강조 문구**, \`인라인 코드\`, [관련 안내 링크](https://example.com/docs)를 함께 확인합니다.

## 목록

- 첫 번째 항목
- 두 번째 항목

1. 순서가 있는 항목
2. 다음 순서 항목

> 중요한 안내 문구는 인용 블록으로 표시합니다.

\`\`\`typescript
const message = 'mobile-safe-markdown';
\`\`\`

| 구단 | 상태 |
| --- | --- |
| 비주얼 QA 테스트 팀 | 정상 |
| 모바일 장문 확인 팀 | 검토 완료 |`,
  single: `# 기본 문서

기본 문단과 [관련 안내 링크](https://example.com/docs)를 확인합니다.`,
  'unbroken-token': `# 긴 토큰 문서

MARKDOWN-${'X'.repeat(220)}

[관련 안내 링크](https://example.com/docs)`,
};

const brokenVisualQaImage = 'data:image/png;base64,bm90LXZhbGlk';
const featureCardMobileImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="390" height="844" viewBox="0 0 390 844"%3E%3Crect width="390" height="844" rx="32" fill="%230f766e"/%3E%3Crect x="32" y="80" width="326" height="184" rx="20" fill="%23ffffff" fill-opacity=".9"/%3E%3Crect x="32" y="296" width="326" height="468" rx="20" fill="%23ccfbf1"/%3E%3C/svg%3E';
const featureCardCopy = {
  empty: {
    description: '',
    guide: [] as string[],
    title: '',
  },
  'long-korean': {
    description: '모바일 화면에서도 서비스 기능을 충분히 이해할 수 있도록 상세한 설명이 여러 줄로 자연스럽게 이어지는지 확인합니다.',
    guide: [
      '첫 번째 사용 단계의 목적과 수행 방법을 작은 화면에서도 명확하게 읽을 수 있도록 충분히 길게 설명합니다.',
      '두 번째 단계에서는 다음 화면으로 이동하기 전에 확인해야 할 정보를 빠짐없이 안내합니다.',
      '마지막 단계에서는 저장된 결과를 다시 확인하고 필요한 후속 행동을 선택하는 방법을 설명합니다.',
    ],
    title: '경기 전부터 경기 후까지 이어지는 통합 야구 생활 기능',
  },
  'maximum-supported': {
    description: '제목, 설명, 이미지와 최대 지원 가이드 목록이 한 카드에 함께 표시되는 구성입니다.',
    guide: Array.from({ length: 8 }, (_, index) => `최대 지원 사용 가이드 ${index + 1}`),
    title: '최대 지원 기능 카드',
  },
  single: {
    description: '오늘 필요한 야구 정보를 확인합니다.',
    guide: ['오늘 경기 확인', '다음 행동 선택', '결과 저장'],
    title: '오늘 경기 보드',
  },
  'unbroken-token': {
    description: `FEATURE-DESCRIPTION-${'X'.repeat(180)}`,
    guide: [`FEATURE-GUIDE-${'X'.repeat(180)}`],
    title: `FEATURE-TITLE-${'X'.repeat(160)}`,
  },
};
const featureCardIcons = {
  cheer: 'megaphone',
  diary: 'book',
  home: 'home',
  mate: 'users',
  prediction: 'linechart',
  stadium: 'map',
} as const;
const laptopFeaturePresets = {
  cheer: { description: '마이팀 팬들의 반응과 경기 이야기를 모아봅니다.', iconKey: 'megaphone', title: '응원석' },
  diary: { description: '경기 후 관람 기록과 사진을 남깁니다.', iconKey: 'book', title: '다이어리' },
  home: { description: '오늘 볼 경기, 상태, 다음 동선을 먼저 확인합니다.', iconKey: 'home', title: '오늘 경기 보드' },
  mate: { description: '같이 볼 팬을 찾고 약속 상태를 관리합니다.', iconKey: 'users', title: '같이가요' },
  prediction: { description: '경기 전 예측과 시즌 흐름을 비교합니다.', iconKey: 'linechart', title: '전력분석실' },
  stadium: { description: '방문 전에 좌석, 먹거리, 이동 정보를 점검합니다.', iconKey: 'map', title: '구장 가이드' },
} as const;
const featureCardImages = {
  broken: { image: brokenVisualQaImage, mobileImage: brokenVisualQaImage },
  'image-only': { image: validVisualQaImage },
  'mobile-fallback': { image: validVisualQaImage, mobileImage: brokenVisualQaImage },
  'mobile-preferred': { image: validVisualQaImage, mobileImage: featureCardMobileImage },
};
const featureCardPresentations = {
  'active-collapsed': { isActive: true, isExpanded: false },
  'active-expanded': { isActive: true, isExpanded: true },
  'inactive-collapsed': { isActive: false, isExpanded: false },
};

const achievementBase = {
  code: 'FIRST_ATTENDANCE',
  description: '처음으로 직관 기록을 남겼습니다!',
  earned: true,
  earnedAt: '2026-08-23T00:00:00',
  iconUrl: null,
  id: 1,
  name: '첫 직관',
  pointsRequired: 0,
  rarity: 'COMMON',
  rarityColor: '#8a8a8a',
  rarityKo: '일반',
};
const achievementPresets = {
  'long-korean': {
    ...achievementBase,
    description: '모바일 화면에서도 새로 획득한 업적의 의미와 다음 행동을 충분히 이해할 수 있도록 상세한 설명이 여러 줄로 자연스럽게 이어집니다.',
    name: '야구장 방문과 응원 기록을 꾸준히 남긴 팬에게 주어지는 특별 업적',
  },
  'maximum-supported': {
    ...achievementBase,
    description: '설명'.repeat(250),
    name: '업적'.repeat(50),
  },
  'null-optional': { ...achievementBase, description: null },
  single: achievementBase,
  'unbroken-token': {
    ...achievementBase,
    description: `DESCRIPTION-${'Y'.repeat(500)}`,
    name: `ACHIEVEMENT-${'X'.repeat(100)}`,
  },
} as const;

const teamLogoPopulatedData: Record<string, { team?: string; teamId?: string }> = {
  'doosan': { team: 'DB' },
  'hanwha': { team: 'HH' },
  'kia': { team: 'KIA' },
  'kiwoom': { team: 'KH' },
  'kt': { team: 'KT' },
  'legacy-code': { team: 'OB' },
  'lg': { team: 'LG' },
  'lotte': { team: 'LT' },
  'nc': { team: 'NC' },
  'samsung': { team: 'SS' },
  'ssg': { team: 'SSG' },
  'team-id-precedence': { team: 'HH', teamId: 'LG' },
  'unknown-short': { team: '독립구단' },
};

const teamLogoStressData: Record<string, { team?: string }> = {
  'empty': { team: '' },
  'long-korean': { team: '모바일 화면에서 아주 길게 표시되는 미등록 독립 야구단 이름' },
  'null-optional': {},
  'unbroken-token': { team: `UNKNOWN-${'X'.repeat(180)}` },
};

const teamLogoSizes: Record<string, { className?: string; size?: number | 'sm' | 'md' | 'lg' | 'full' }> = {
  'custom-large': { size: 320 },
  'custom-min': { size: 16 },
  'default': {},
  'full-prediction': {
    className: 'h-6 w-6 shrink-0 sm:h-7 sm:w-7 lg:h-[34px] lg:w-[34px]',
    size: 'full',
  },
  'full-standalone': { className: 'h-24 w-24', size: 'full' },
  'lg': { size: 'lg' },
  'md': { size: 'md' },
  'sm': { size: 'sm' },
};

const teamRecommendationPresentations: Record<
  string,
  { questionIndex?: number; recommendedTeam?: string }
> = {
  'question-1': { questionIndex: 0 },
  'question-2': { questionIndex: 1 },
  'question-3': { questionIndex: 2 },
  'question-4': { questionIndex: 3 },
  'question-5': { questionIndex: 4 },
  'question-6': { questionIndex: 5 },
  'question-7': { questionIndex: 6 },
  'result-db': { recommendedTeam: 'DB' },
  'result-hh': { recommendedTeam: 'HH' },
  'result-kh': { recommendedTeam: 'KH' },
  'result-kia': { recommendedTeam: 'KIA' },
  'result-kt': { recommendedTeam: 'KT' },
  'result-lg': { recommendedTeam: 'LG' },
  'result-lt': { recommendedTeam: 'LT' },
  'result-nc': { recommendedTeam: 'NC' },
  'result-ss': { recommendedTeam: 'SS' },
  'result-ssg': { recommendedTeam: 'SSG' },
};


function VisualQaThrowingState({ message }: { message: string }): never {
  throw new Error(message);
}

const visualQaSeatMapRuntimePending = new Promise<never>(() => {});

function VisualQaSeatMapRuntimePendingState(): never {
  throw visualQaSeatMapRuntimePending;
}

function VisualQaSeatMapRuntimeResolvedState({ children }: { children: string }) {
  return createElement(
    'div',
    {
      className: 'min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 [overflow-wrap:anywhere] dark:border-slate-700 dark:bg-slate-900 dark:text-white',
      'data-testid': 'seat-map-runtime-resolved',
    },
    children,
  );
}

function VisualQaAuthenticatedLayoutNullRuntime() {
  return null;
}

function VisualQaAuthenticatedLayoutChatBot({ autoOpen }: { autoOpen?: boolean }) {
  return createElement(
    'div',
    {
      className: 'fixed inset-0 z-[9999] flex min-h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-border bg-background text-foreground',
      'data-testid': 'authenticated-layout-chatbot-stub',
      role: 'dialog',
      'aria-label': '인증 레이아웃 챗봇 상태',
    },
    createElement(
      'header',
      { className: 'flex min-w-0 items-center justify-between gap-3 bg-primary p-4 text-white' },
      createElement(
        'div',
        { className: 'min-w-0' },
        createElement('p', { className: 'truncate text-base font-bold' }, '야구 가이드 BEGA'),
        createElement('p', { className: 'text-sm text-white/80' }, '인증 레이아웃에서 자동으로 열림'),
      ),
      createElement(
        'span',
        { className: 'inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/30 px-3 text-sm font-semibold' },
        'Beta',
      ),
    ),
    createElement(
      'div',
      { className: 'flex min-h-0 flex-1 items-center justify-center p-4' },
      createElement(
        'div',
        { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
        autoOpen
          ? '챗봇 요청 상태가 열림으로 전달되어 모바일 전체 화면 패널을 준비했습니다.'
          : '챗봇 요청 상태가 닫힘입니다.',
      ),
    ),
  );
}

function VisualQaAuthenticatedLayoutLauncher({
  className,
  onClick,
  testId,
}: {
  className?: string;
  onClick: () => void;
  testId?: string;
}) {
  return createElement(
    'button',
    {
      'aria-label': '챗봇 열기',
      className: `fixed z-[9999] h-12 w-12 rounded-full bg-green-900 text-white ${className ?? ''}`,
      'data-testid': testId,
      onClick,
      type: 'button',
    },
    'BEGA',
  );
}

function VisualQaLayoutPublicNavbar() {
  return createElement(
    'header',
    {
      className: 'relative z-[60] px-3 py-2',
      'data-testid': 'visual-qa-layout-public-navbar',
    },
    createElement(
      'div',
      { className: 'flex h-12 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3 shadow-sm' },
      createElement(
        'span',
        { className: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-white' },
        'B',
      ),
      createElement('strong', { className: 'min-w-0 flex-1 truncate text-primary' }, 'BEGA'),
      createElement('span', { className: 'shrink-0 text-xs text-muted-foreground' }, '공개'),
    ),
  );
}

function VisualQaLayoutNavbar() {
  return createElement(
    'header',
    {
      className: 'relative z-[60] px-3 py-2',
      'data-testid': 'visual-qa-layout-navbar',
    },
    createElement(
      'div',
      { className: 'flex h-12 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3 shadow-sm' },
      createElement(
        'span',
        { className: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-white' },
        'B',
      ),
      createElement('strong', { className: 'min-w-0 flex-1 truncate text-primary' }, 'BEGA'),
      createElement('span', { className: 'shrink-0 text-xs text-muted-foreground' }, '로그인'),
    ),
  );
}

function VisualQaLayoutChrome() {
  return createElement(
    'span',
    {
      className: 'sr-only',
      'data-testid': 'visual-qa-layout-chat-chrome',
    },
    '인증 레이아웃 크롬 마운트',
  );
}

type VisualQaGlobalErrorData =
  | 'empty'
  | 'populated'
  | 'null-optional'
  | 'boundary-minimum'
  | 'boundary-maximum'
  | 'long-korean'
  | 'unbroken-token'
  | 'maximum-supported';

type VisualQaGlobalErrorPreset =
  | 'idle'
  | 'idle-no-event'
  | 'content-loading-fallback'
  | 'closed'
  | 'status-null'
  | 'status-404'
  | 'status-409'
  | 'status-500'
  | 'source-runtime'
  | 'source-unhandled-rejection'
  | 'retry-missing'
  | 'ignored-invalid-author'
  | 'ignored-cancelled-request'
  | 'ignored-home-endpoint'
  | 'cypress-suppressed'
  | 'latest-event-wins';

const visualQaGlobalErrorData = new Set<VisualQaGlobalErrorData>([
  'empty',
  'populated',
  'null-optional',
  'boundary-minimum',
  'boundary-maximum',
  'long-korean',
  'unbroken-token',
  'maximum-supported',
]);

const visualQaGlobalErrorRootPresets = new Set<VisualQaGlobalErrorPreset>([
  'idle',
  'idle-no-event',
  'content-loading-fallback',
  'status-null',
  'status-404',
  'status-409',
  'status-500',
  'source-runtime',
  'source-unhandled-rejection',
  'retry-missing',
  'ignored-invalid-author',
  'ignored-cancelled-request',
  'ignored-home-endpoint',
  'cypress-suppressed',
  'latest-event-wins',
]);

const visualQaGlobalErrorContentPresets = new Set<VisualQaGlobalErrorPreset>([
  'idle',
  'closed',
  'status-null',
  'status-404',
  'status-409',
  'status-500',
  'source-runtime',
  'source-unhandled-rejection',
  'retry-missing',
]);

const visualQaGlobalErrorLongKorean =
  'MOCK 비생산 전역 오류 안내가 가장 좁은 모바일 화면에서도 제목과 본문, 오류 식별자, 피드백 조작 영역을 침범하지 않고 자연스럽게 여러 줄로 표시되는지 확인하는 긴 한국어 문구입니다. '.repeat(5);
const visualQaGlobalErrorUnbroken = `MOCK_GLOBAL_ERROR_${'UNBROKEN'.repeat(70)}`;

const resolveVisualQaGlobalErrorCopy = (data: VisualQaGlobalErrorData) => {
  switch (data) {
    case 'empty':
      return { errorId: '', message: '' };
    case 'populated':
      return { errorId: 'MOCK-ERROR-POPULATED', message: 'MOCK 비생산 요청을 처리하지 못했습니다.' };
    case 'null-optional':
      return { errorId: null, message: 'MOCK 비생산 선택 오류 식별자 없음' };
    case 'boundary-minimum':
      return { errorId: 'M', message: 'M' };
    case 'boundary-maximum':
      return {
        errorId: `MOCK-MAX-${'E'.repeat(180)}`,
        message: `MOCK 경계 최대 ${'오류 설명'.repeat(90)}`,
      };
    case 'long-korean':
      return { errorId: 'MOCK-LONG-KOREAN', message: visualQaGlobalErrorLongKorean };
    case 'unbroken-token':
      return { errorId: visualQaGlobalErrorUnbroken, message: visualQaGlobalErrorUnbroken };
    case 'maximum-supported':
      return {
        errorId: `MOCK-MAXIMUM-${'ID'.repeat(90)}`,
        message: `${visualQaGlobalErrorLongKorean}${visualQaGlobalErrorUnbroken}`,
      };
  }
};

const buildVisualQaGlobalErrorProps = (
  data: VisualQaGlobalErrorData,
  preset: VisualQaGlobalErrorPreset,
  system: string,
) => {
  const copy = resolveVisualQaGlobalErrorCopy(data);
  const closed = preset === 'closed'
    || preset === 'idle-no-event'
    || preset === 'ignored-invalid-author'
    || preset === 'ignored-cancelled-request'
    || preset === 'ignored-home-endpoint'
    || preset === 'cypress-suppressed';
  const statusCode = preset === 'status-null'
    ? null
    : preset === 'status-404'
      ? 404
      : preset === 'status-409'
        ? 409
        : preset === 'status-500'
          ? 500
          : 400;
  const source = preset === 'source-runtime'
    ? 'runtime' as const
    : preset === 'source-unhandled-rejection'
      ? 'unhandled_rejection' as const
      : 'api' as const;
  let retryCount = 0;
  const onRetry = preset === 'retry-missing'
    ? null
    : async () => {
      retryCount += 1;
      if (retryCount !== 1) throw new Error('Global error Visual QA retry callback repeated');
      if (system === 'timeout') await new Promise<void>(() => {});
    };
  let feedbackCount = 0;
  const visualQaSubmitFeedback = async () => {
    feedbackCount += 1;
    if (feedbackCount !== 1) throw new Error('Global error Visual QA feedback submission repeated');
    if (system === 'timeout') return new Promise<boolean>(() => {});
    return system !== 'offline';
  };
  const prefixText = statusCode === 404 || statusCode === 409
    ? '⚠️ 오류 발생'
    : statusCode !== null && statusCode >= 500
      ? '🚨 시스템 오류'
      : '⛔ 요청 실패';

  return {
    closeErrorModal: () => {},
    errorId: copy.errorId,
    isOpen: !closed,
    message: preset === 'latest-event-wins' ? 'MOCK event B latest' : copy.message,
    onRetry,
    prefixText,
    source,
    statusCode,
    visualQaSubmitFeedback,
  };
};

const HOME_GAME_CARD_COMPONENT_ID = 'src/components/home/HomeGameCard.tsx#HomeGameCard';
const HOME_MATCH_PANEL_COMPONENT_ID = 'src/components/home/HomeMatchPanel.tsx#HomeMatchPanel';
const HOME_SECONDARY_PANELS_COMPONENT_ID = 'src/components/home/HomeSecondaryPanels.tsx#HomeSecondaryPanels';
const HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID = 'src/components/home/HomeSecondaryPanelsContainer.tsx#HomeSecondaryPanelsContainer';
const HOME_RUNTIME_COMPONENT_ID = 'src/components/home/HomeRuntime.tsx#HomeRuntime';
const HOME_WRAPPER_COMPONENT_ID = 'src/components/home/Home.tsx#Home';
const DM_PAGE_COMPONENT_ID = 'src/pages/DirectMessagePage.tsx#DirectMessagePage';
const DIRECT_MESSAGE_RUNTIME_COMPONENT_ID = 'src/components/dm/DirectMessageRuntime.tsx#DirectMessageRuntime';
const DM_INBOX_PAGE_COMPONENT_ID = 'src/pages/DmInboxPage.tsx#DmInboxPage';
const DM_INBOX_RUNTIME_COMPONENT_ID = 'src/components/dm/DmInboxRuntime.tsx#DmInboxRuntime';
const COACH_BRIEFING_COMPONENT_ID = 'src/components/chatbot/CoachBriefing.tsx#CoachBriefing';
const RANKING_SHARE_PAGE_COMPONENT_ID = 'src/pages/RankingPredictionSharePage.tsx#RankingPredictionSharePage';
const USER_PROFILE_PAGE_COMPONENT_ID = 'src/components/profile/UserProfilePage.tsx#UserProfilePage';
const MATE_PARTY_CARD_COMPONENT_ID = 'src/components/mate/MatePartyCard.tsx#$default';
const HOME_DEFERRED_SURFACES_COMPONENT_ID = 'src/components/home/HomeDeferredSurfaces.tsx#HomeDeferredSurfaces';
const HOME_GAME_CARD_INTERACTION_EVENT = 'visual-qa:home-game-card-interaction';
const HOME_MATCH_PANEL_INTERACTION_EVENT = 'visual-qa:home-match-panel-interaction';
const HOME_SECONDARY_PANELS_INTERACTION_EVENT = 'visual-qa:home-secondary-panels-interaction';
const HOME_PULL_TO_REFRESH_INTERACTION_EVENT = 'visual-qa:home-pull-to-refresh-interaction';
const COACH_ANALYSIS_DIALOG_INTERACTION_EVENT = 'visual-qa:coach-analysis-dialog-interaction';
const COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT = 'visual-qa:coach-analysis-result-runtime-interaction';
const CONFIRM_DIALOG_PROVIDER_INTERACTION_EVENT = 'visual-qa:confirm-dialog-provider-interaction';
const CONFIRM_DIALOG_RENDERER_INTERACTION_EVENT = 'visual-qa:confirm-dialog-renderer-interaction';
const ERROR_MODAL_PROVIDER_INTERACTION_EVENT = 'visual-qa:error-modal-provider-interaction';
const DM_INBOX_RUNTIME_INTERACTION_EVENT = 'visual-qa:dm-inbox-runtime-interaction';
const MATE_MANAGE_INTERACTION_EVENT = 'visual-qa:mate-manage-interaction';
const MATE_PARTY_CARD_INTERACTION_EVENT = 'visual-qa:mate-party-card-interaction';
const EMBEDDED_POST_INTERACTION_EVENT = 'visual-qa:embedded-post-interaction';
const REPOST_MODAL_INTERACTION_EVENT = 'visual-qa:repost-modal-interaction';
const REPORT_MODAL_INTERACTION_EVENT = 'visual-qa:report-modal-interaction';
const QUOTE_REPOST_EDITOR_INTERACTION_EVENT = 'visual-qa:quote-repost-editor-interaction';
const CHATBOT_SESSION_INTERACTION_EVENT = 'visual-qa:chatbot-session-interaction';
const SEAT_MAP_FILTER_BAR_INTERACTION_EVENT = 'visual-qa:seat-map-filter-bar-interaction';
const SEAT_VIEW_GALLERY_INTERACTION_EVENT = 'visual-qa:seat-view-gallery-interaction';
const GOCHEOK_FACILITY_INTERACTION_EVENT = 'visual-qa:gocheok-facility-interaction';
const SWIPE_TO_REVEAL_INTERACTION_EVENT = 'visual-qa:swipe-to-reveal-interaction';


const IMAGE_GRID_LOCAL_ASSETS = [
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%232d5f4f"/%3E%3Ccircle cx="320" cy="320" r="180" fill="%23d8b36a"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%2317355d"/%3E%3Cpath d="M0 520L240 260L400 420L640 100V640H0Z" fill="%23f1c27d"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%23c05640"/%3E%3Crect x="120" y="120" width="400" height="400" rx="40" fill="%23fff7ed" opacity=".88"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%237c3aed"/%3E%3Cpath d="M320 80L390 250L570 270L430 390L470 570L320 475L170 570L210 390L70 270L250 250Z" fill="%23fef08a"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%230f766e"/%3E%3Ccircle cx="180" cy="180" r="110" fill="%23fef3c7"/%3E%3Ccircle cx="460" cy="460" r="150" fill="%2399f6e4" opacity=".8"/%3E%3C/svg%3E',
] as const;

const HOME_RUNTIME_DATA_DATES = {
  normal: '2026-09-10',
  empty: '2026-09-12',
  'date-a': '2026-09-10',
  'date-b': '2026-09-11',
  'long-korean': '2026-09-13',
  manual: '2026-09-14',
} as const;


const createHomeMatchPanelFixtures = (data: string) => {
  const primaryGame = createHomeGameFixture(data === 'empty' ? 'single' : data);
  const secondaryGame: Game = {
    ...createHomeGameFixture('missing-image'),
    gameId: `visual-home-secondary-${data}`,
    sourceDate: '2026-09-10',
    gameDate: '2026-09-10',
  };
  const standardGames = data === 'empty' ? [] : [primaryGame];
  const scheduledPrimaryGames = data === 'empty' ? [] : [primaryGame];
  const scheduledSecondaryGames = data === 'populated' || data === 'long-korean'
    ? [secondaryGame]
    : [];
  const groupBySourceDate = (games: Game[]): Array<[string, Game[]]> => {
    const grouped = new Map<string, Game[]>();
    games.forEach((game) => {
      const sourceDate = game.sourceDate || game.gameDate || '2026-09-09';
      const existing = grouped.get(sourceDate);
      if (existing) existing.push(game);
      else grouped.set(sourceDate, [game]);
    });
    return [...grouped.entries()];
  };

  return {
    activeStandardGames: standardGames,
    liveOrFinishedScheduledGames: [],
    scheduledPrimaryGames,
    scheduledPrimaryGamesBySourceDate: groupBySourceDate(scheduledPrimaryGames),
    scheduledSecondaryGames,
    scheduledSecondaryGamesBySourceDate: groupBySourceDate(scheduledSecondaryGames),
  };
};


const resolveMatePartyCardAdapter = (
  context: ComponentStateAdapterContext,
  componentId: string,
  density: 'card' | 'compact' | 'row',
): ComponentStateAdapterResult => {
  const failClosed = (): never => {
    throw new Error(
      `지원하지 않는 MatePartyCard ${density} state: ${JSON.stringify({
        componentId: context.componentId,
        states: context.states,
        variants: context.variants,
        target: context.interactionTargetId,
      })}`,
    );
  };

  if (
    context.componentId !== componentId
    || Object.keys(context.states).sort().join(',') !== 'data,interactions'
    || Object.keys(context.variants).sort().join(',') !== 'favorite,status,theme'
  ) {
    return failClosed();
  }

  const data = requireStateValueFromMap(context, 'data', {
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const status = resolveDeclaredVariant<Party['status']>(context, 'status', {
    recruiting: 'PENDING',
    matched: 'MATCHED',
    selling: 'SELLING',
    completed: 'COMPLETED',
  });
  const favorited = resolveDeclaredVariant<boolean>(context, 'favorite', {
    idle: false,
    active: true,
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && status === 'PENDING'
    && !favorited
    && theme === 'light';
  if (interaction === 'default' && target !== undefined) return failClosed();
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['party', 'favorite']).has(target ?? ''))) {
    return failClosed();
  }

  const party = createMatePartyCardFixture(data, status, favorited);
  const emitPartyInteraction = (value: string) => emitVisualQaInteraction(
    MATE_PARTY_CARD_INTERACTION_EVENT,
    { value },
  );
  return {
    props: {
      party,
      todayKey: '2099-04-30',
      onClick: (selected: Party) => emitPartyInteraction(`party:${selected.id}`),
      onFavoriteToggle: (selected: Party) => emitPartyInteraction(`favorite:${selected.id}`),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: MATE_PARTY_CARD_INTERACTION_EVENT,
      testId: 'visual-qa-mate-party-card-interaction',
    }),
    captureSelector: density === 'card'
      ? '[data-testid="mate-party-card"]'
      : `[data-testid="mate-party-${density}"]`,
    surfaceClassName: 'block min-h-0 w-[calc(100%_+_3rem)] max-w-[720px] -mx-6 min-[768px]:mx-auto overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveSeatMapFilterBarAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const layout = resolveDeclaredVariant<'flat' | 'dimensional'>(context, 'layout', {
    flat: 'flat',
    dimensional: 'dimensional',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single'
    && layout === 'dimensional'
    && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 SeatMapFilterBar state: ${data}:${layout}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || target !== 'secondary-toggle')) {
    throw new Error(`지원하지 않는 SeatMapFilterBar state: ${data}:${layout}:${theme}:${target ?? '<none>'}`);
  }

  const makeGroup = (
    id: string,
    label: string,
    filterDimension?: SeatMapFilterGroup['filterDimension'],
  ): SeatMapFilterGroup => ({
    id,
    label,
    cats: null,
    ...(filterDimension ? { filterDimension } : {}),
  });
  const longLabel = '모바일에서도 주변 필터를 밀어내지 않고 자연스럽게 줄바꿈되어야 하는 긴 좌석 구역 이름';
  const unbrokenLabel = `FILTER_${'UNBROKEN'.repeat(18)}`;
  const dimensionalGroups: SeatMapFilterGroup[] = data === 'empty'
    ? []
    : [
      makeGroup('level-1', data === 'long-korean' ? longLabel : data === 'unbroken-token' ? unbrokenLabel : '1층', 'level'),
      makeGroup('level-2', '2층', 'level'),
      makeGroup('grade-premium', data === 'maximum-supported' ? '프리미엄 최대 지원 구역' : '프리미엄', 'grade'),
      makeGroup('grade-family', '가족석', 'grade'),
      makeGroup('position-home', '홈 응원석', 'position'),
      ...(data === 'maximum-supported'
        ? [
          makeGroup('level-3', '3층', 'level'),
          makeGroup('grade-table', '테이블석', 'grade'),
          makeGroup('position-away', '원정 응원석', 'position'),
        ]
        : []),
    ];
  const flatGroups: SeatMapFilterGroup[] = data === 'empty'
    ? []
    : [
      makeGroup('all', '전체'),
      makeGroup('infield', data === 'long-korean' ? longLabel : data === 'unbroken-token' ? unbrokenLabel : '내야'),
      makeGroup('outfield', '외야'),
      ...(data === 'maximum-supported'
        ? [makeGroup('premium', '프리미엄 최대 지원 구역'), makeGroup('family', '가족석')]
        : []),
    ];
  const groups = layout === 'dimensional' ? dimensionalGroups : flatGroups;
  const selectedId = groups[0]?.id ?? '';

  return {
    props: {
      groups,
      selectedId,
      mode: theme,
      accentColor: theme === 'dark' ? '#7ed3b3' : '#0f766e',
      testIdPrefix: 'visual-qa-seat-map',
      onChange: (value: string) => emitVisualQaInteraction(
        SEAT_MAP_FILTER_BAR_INTERACTION_EVENT,
        { value },
      ),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: SEAT_MAP_FILTER_BAR_INTERACTION_EVENT,
      testId: 'visual-qa-seat-map-filter-bar-interaction',
    }),
    captureSelector: '[data-vqa-harness-surface]',
    surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveHomePullToRefreshAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    drag: 'drag',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 HomePullToRefresh state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'drag' && (!canonicalInteraction || target !== 'refresh')) {
    throw new Error(`지원하지 않는 HomePullToRefresh state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const content = data === 'long-korean'
    ? '모바일 홈 피드에서 마지막 갱신 안내와 콘텐츠가 안전하게 여러 줄로 표시되어야 하는 긴 한국어 콘텐츠입니다.'.repeat(3)
    : data === 'unbroken-token'
      ? `HOME_FEED_${'UNBROKEN'.repeat(30)}`
      : data === 'maximum-supported'
        ? `${'최대 지원 홈 피드 항목 '.repeat(18)}${'X'.repeat(160)}`
        : data === 'empty'
          ? '새 경기 콘텐츠가 없습니다.'
          : '오늘의 경기와 응원 피드를 확인해보세요.';
  const lastRefreshedLabel = data === 'empty'
    ? null
    : data === 'long-korean'
      ? '오후 6:42 마지막 동기화 완료 안내'
      : data === 'unbroken-token'
        ? `UPDATED_${'U'.repeat(80)}`
        : '오후 6:42';

  return {
    props: {
      lastRefreshedLabel,
      contentClassName: 'min-h-24 w-full rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900',
      onRefresh: () => emitVisualQaInteraction(HOME_PULL_TO_REFRESH_INTERACTION_EVENT, { value: 'refresh' }),
      children: createElement('p', {
        className: 'text-sm leading-relaxed [overflow-wrap:anywhere]',
        'data-testid': 'visual-qa-home-pull-content',
      }, content),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: HOME_PULL_TO_REFRESH_INTERACTION_EVENT,
      testId: 'visual-qa-home-pull-to-refresh-interaction',
    }),
    captureSelector: '[data-testid="home-pull-to-refresh"]',
    surfaceClassName: 'block min-h-24 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveCoachAnalysisDialogAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const isDirectRuntime = context.componentId === 'src/components/chatbot/CoachAnalysisDialogRuntime.tsx#CoachAnalysisDialogRuntime';
  if (!isDirectRuntime && context.componentId !== 'src/components/chatbot/CoachAnalysisDialog.tsx#CoachAnalysisDialog') {
    throw new Error('coach-analysis.dialog only supports CoachAnalysisDialog and CoachAnalysisDialogRuntime');
  }
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 CoachAnalysisDialog state: ${data}:${theme}:${target}`);
  }
  const expectedClickTarget = isDirectRuntime ? 'close' : 'trigger';
  if (interaction === 'click' && (!canonicalInteraction || target !== expectedClickTarget)) {
    throw new Error(`지원하지 않는 CoachAnalysisDialog state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const fixture = {
    ...(isDirectRuntime
      ? {
        isOpen: true,
        onRequestClose: () => emitVisualQaInteraction(COACH_ANALYSIS_DIALOG_INTERACTION_EVENT, { value: 'close' }),
      }
      : {
        defaultOpen: interaction === 'default',
      }),
    gameStatusBucket: 'CANCELLED',
    initialTeam: data === 'empty'
      ? undefined
      : data === 'long-korean'
        ? '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 구단 이름'
        : data === 'unbroken-token'
          ? `TEAM_${'UNBROKEN'.repeat(18)}`
          : 'LG',
    homeTeamId: data === 'maximum-supported' ? 'LG' : undefined,
    awayTeamId: data === 'maximum-supported' ? 'KT' : undefined,
    homeScore: data === 'maximum-supported' ? 999999999 : null,
    awayScore: data === 'maximum-supported' ? 888888888 : null,
    gameId: data === 'unbroken-token' ? `GAME_${'X'.repeat(180)}` : `visual-qa-coach-${data}`,
    initialHomeRank: data === 'maximum-supported' ? 999 : null,
    initialAwayRank: data === 'maximum-supported' ? 888 : null,
    initialWinProbabilityHome: data === 'maximum-supported' ? 99 : null,
    initialSupportedFactCount: data === 'maximum-supported' ? 999999999 : 0,
    initialUsedEvidence: data === 'long-korean'
      ? ['모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 근거 문장'.repeat(3)]
      : undefined,
    initialFreshnessLabel: data === 'unbroken-token'
      ? `FRESH_${'U'.repeat(80)}`
      : data === 'empty'
        ? null
        : '방금 갱신',
    ...(isDirectRuntime
      ? {}
      : {
        trigger: createElement('button', {
          type: 'button',
          'data-testid': 'visual-qa-coach-analysis-trigger',
          onClick: () => emitVisualQaInteraction(COACH_ANALYSIS_DIALOG_INTERACTION_EVENT, { value: 'trigger' }),
          className: 'rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold text-white',
        }, 'AI 코치 상세 분석'),
      }),
  };

  return {
    props: fixture,
    companion: createElement(VisualQaInteractionMarker, {
      eventName: COACH_ANALYSIS_DIALOG_INTERACTION_EVENT,
      testId: 'visual-qa-coach-analysis-dialog-interaction',
    }),
    captureSelector: '[data-testid="coach-analysis-dialog"]',
    surfaceClassName: 'block min-h-[720px] w-full max-w-[1080px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const resolveCoachAnalysisResultRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    loading: 'loading',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
    'error-503': 'error-503',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    retry: 'retry',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalRetry = data === 'error-503' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 CoachAnalysisDialogResultRuntime state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'retry' && (!canonicalRetry || target !== 'retry')) {
    throw new Error(`지원하지 않는 CoachAnalysisDialogResultRuntime state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const longCopy = data === 'long-korean'
    ? '모바일 화면에서도 근거와 승부처 설명이 자연스럽게 여러 줄로 표시되어야 하는 긴 코치 분석 결과입니다.'.repeat(4)
    : data === 'unbroken-token'
      ? `ANALYSIS_${'UNBROKEN'.repeat(28)}`
      : '확인된 경기 정보 안에서 홈팀 기준의 승부처를 정리했습니다.';
  const metricValue = data === 'maximum-supported' ? '999999999.999' : '0.842';
  const result: CoachAnalyzeResponse | null = data === 'loading'
    ? null
    : data === 'error-503'
      ? { error: '분석 결과를 불러오지 못했습니다.', game_status_bucket: 'COMPLETED' }
      : {
        data: {
          dashboard: {
            headline: data === 'long-korean' ? longCopy : '홈팀 승부처 리포트',
            context: longCopy,
            sentiment: data === 'unbroken-token' ? 'neutral' : 'positive',
            stats: [
              { label: '최근 흐름', value: metricValue, status: 'good', trend: 'up', is_critical: false },
              { label: '불펜 운영', value: data === 'maximum-supported' ? '888888888.888' : '0.618', status: 'warning', trend: 'neutral', is_critical: true },
            ],
          },
          metrics: [
            {
              category: '흐름',
              name: '최근 흐름',
              value: metricValue,
              description: longCopy,
              risk_level: data === 'maximum-supported' ? 0 : 2,
              trend: 'up',
            },
            {
              category: '불펜',
              name: '불펜 운영',
              value: data === 'maximum-supported' ? '888888888.888' : '0.618',
              description: '후반 운영 여력을 확인하는 지표입니다.',
              risk_level: 1,
              trend: 'neutral',
            },
          ],
          detailed_analysis: longCopy,
          coach_note: '초반 선발 매치업과 후반 불펜 운영을 함께 확인하세요.',
          analysis_summary: longCopy,
          verdict: '홈팀 기준으로 초반 흐름을 지키는 운영이 중요합니다.',
          strengths: ['최근 흐름이 안정적입니다.', longCopy],
          weaknesses: ['후반 운영 변동성을 확인해야 합니다.'],
          risks: [{
            area: '불펜',
            level: 1,
            description: '후반 이닝의 운영 여력이 승부에 영향을 줄 수 있습니다.',
            inning_label: '7회 이후',
            inning_start: 7,
            inning_end: 9,
            impact: '후반 리드 유지',
            impact_to: 'home',
          } satisfies CoachRiskItem],
          why_it_matters: ['확인된 수치를 경기 운영 의미로 연결합니다.'],
          swing_factors: ['선발 투수의 초반 제구'],
          watch_points: ['7회 이후 불펜 교체 타이밍'],
          uncertainty: data === 'long-korean' ? [longCopy] : ['라인업 확정 여부'],
          game_status_bucket: 'COMPLETED',
        },
        request_mode: 'manual_detail',
        analysis_type: 'game_review',
        generation_mode: 'deterministic_review',
        data_quality: data === 'long-korean' ? 'partial' : 'grounded',
        supported_fact_count: data === 'maximum-supported' ? 999999999 : 8,
        used_evidence: ['내부 경기 요약', '내부 팀 지표'],
        grounding_warnings: data === 'long-korean' ? ['일부 근거가 부족해 보수적으로 해석합니다.'] : [],
        grounding_reasons: data === 'long-korean' ? ['missing_summary'] : [],
        game_status_bucket: 'COMPLETED',
        win_probability_home: data === 'maximum-supported' ? 99.9 : 62.5,
      };

  return {
    props: {
      loading: data === 'loading',
      analysisStep: data === 'loading' ? '로컬 fixture 결과를 준비하는 중입니다.' : '',
      result,
      isPastGame: data !== 'loading',
      isFutureGame: false,
      gameStatusBucket: 'COMPLETED',
      errorAction: null,
      onLoginAction: () => {},
      onRetry: () => emitVisualQaInteraction(COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT, { value: 'retry' }),
      loadingFallbackMessage: '분석 결과를 준비하는 중입니다.',
      homeTeamId: 'LG',
      awayTeamId: 'KT',
      homeScore: data === 'maximum-supported' ? 999999999 : 4,
      awayScore: data === 'maximum-supported' ? 888888888 : 2,
      initialHomeRank: data === 'maximum-supported' ? 999 : 2,
      initialAwayRank: data === 'maximum-supported' ? 888 : 5,
      initialWinProbabilityHome: data === 'maximum-supported' ? 99.9 : 62.5,
      initialDataQuality: data === 'long-korean' ? 'partial' : 'grounded',
      initialSupportedFactCount: data === 'maximum-supported' ? 999999999 : 8,
      initialUsedEvidence: ['내부 경기 요약', '내부 팀 지표'],
      initialGroundingWarnings: data === 'long-korean' ? ['일부 근거가 부족해 보수적으로 해석합니다.'] : [],
      initialGroundingReasons: data === 'long-korean' ? ['missing_summary'] : [],
      initialFreshnessLabel: data === 'unbroken-token' ? `FRESH_${'U'.repeat(80)}` : '방금 갱신',
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: COACH_ANALYSIS_RESULT_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-coach-analysis-result-runtime-interaction',
    }),
    captureSelector: '[data-testid^="coach-analysis-result-"]',
    surfaceClassName: 'block min-h-[420px] w-full max-w-[1080px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

type VisualQaConfirmDialogProviderChildProps = {
  options: ConfirmOptions;
};

function VisualQaConfirmDialogProviderChild({
  options,
}: VisualQaConfirmDialogProviderChildProps) {
  const { confirm } = useConfirmDialog();
  const [result, setResult] = useState('대기 중');

  const handleOpen = () => {
    setResult('확인 대기 중');
    void confirm(options).then((confirmed) => {
      setResult(confirmed ? '확인됨' : '취소됨');
      emitVisualQaInteraction(CONFIRM_DIALOG_PROVIDER_INTERACTION_EVENT, {
        value: confirmed ? 'confirm' : 'cancel',
      });
    });
  };

  return createElement(
    'div',
    {
      'data-testid': 'confirm-dialog-provider-surface',
      className: 'flex w-full max-w-md flex-col gap-3',
    },
    createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'confirm-dialog-provider-trigger',
        className: 'rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold',
        onClick: handleOpen,
      },
      '확인 dialog 열기',
    ),
    createElement(
      'output',
      {
        'aria-live': 'polite',
        'data-testid': 'confirm-dialog-provider-result',
        className: 'text-sm text-slate-600',
      },
      result,
    ),
  );
}

const resolveConfirmDialogProviderAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 ConfirmDialogProvider state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['confirm', 'cancel']).has(target ?? ''))) {
    throw new Error(`지원하지 않는 ConfirmDialogProvider state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const copy = data === 'long-korean'
    ? {
      title: '모바일에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 확인 dialog 제목입니다.'.repeat(2),
      description: '확인과 취소의 의미가 좁은 화면에서도 분명하게 전달되도록 긴 설명 문장을 줄바꿈과 함께 확인합니다.'.repeat(3),
    }
    : data === 'unbroken-token'
      ? {
        title: `CONFIRM_${'UNBROKEN'.repeat(18)}`,
        description: `DESCRIPTION_${'TOKEN'.repeat(36)}`,
      }
      : data === 'maximum-supported'
        ? {
          title: `최대 지원 확인 항목 ${'X'.repeat(160)}`,
          description: `MAX_${'VALUE'.repeat(80)}`,
        }
        : data === 'empty'
          ? { title: '삭제할까요?' }
          : { title: '응원 게시글을 삭제할까요?', description: '삭제한 게시글은 다시 복구할 수 없습니다.' };
  const options: ConfirmOptions = {
    title: copy.title,
    description: copy.description,
    confirmLabel: data === 'long-korean' ? '긴 확인 문구' : '확인',
    cancelLabel: data === 'unbroken-token' ? `취소_${'C'.repeat(20)}` : '취소',
    variant: data === 'maximum-supported' ? 'destructive' : 'default',
  };

  return {
    props: {
      children: createElement(VisualQaConfirmDialogProviderChild, { options }),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: CONFIRM_DIALOG_PROVIDER_INTERACTION_EVENT,
      testId: 'visual-qa-confirm-dialog-provider-interaction',
    }),
    captureSelector: '[data-testid="confirm-dialog-provider-surface"]',
    surfaceClassName: 'block min-h-[360px] w-full max-w-[560px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

type VisualQaErrorModalProviderChildProps = {
  errorData: ErrorData;
};

function VisualQaErrorModalProviderChild({
  errorData,
}: VisualQaErrorModalProviderChildProps) {
  const {
    closeErrorModal,
    errorId,
    isOpen,
    message,
    onRetry,
    openErrorModal,
    source,
    statusCode,
  } = useErrorModal();
  const [lastAction, setLastAction] = useState('대기 중');

  const emitAction = (value: string) => {
    setLastAction(value);
    emitVisualQaInteraction(ERROR_MODAL_PROVIDER_INTERACTION_EVENT, { value });
  };

  const handleOpen = () => {
    openErrorModal(errorData);
    emitAction('open');
  };

  const handleGlobalEvent = () => {
    window.dispatchEvent(new CustomEvent('global-api-error', { detail: errorData }));
    emitAction('global-event');
  };

  const handleIgnoredEvent = () => {
    window.dispatchEvent(new CustomEvent('global-api-error', {
      detail: { ...errorData, responseCode: 'INVALID_AUTHOR' },
    }));
    emitAction('ignored-event');
  };

  const handleRetry = async () => {
    await onRetry?.();
    emitAction('retry');
  };

  return createElement(
    'div',
    {
      'data-testid': 'error-modal-provider-surface',
      className: 'flex w-full max-w-xl flex-col gap-3',
      'data-open': isOpen,
    },
    createElement(
      'div',
      {
        'data-testid': 'error-modal-provider-state',
        className: 'rounded-lg border border-slate-200 p-4 text-sm',
        role: 'status',
      },
      `${isOpen ? 'open' : 'closed'} · ${statusCode ?? 'none'} · ${source} · ${errorId ?? 'no-id'} · ${message}`,
    ),
    createElement(
      'div',
      { className: 'flex flex-wrap gap-2' },
      createElement('button', {
        type: 'button',
        'data-testid': 'error-modal-provider-open',
        className: 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold',
        onClick: handleOpen,
      }, '직접 열기'),
      createElement('button', {
        type: 'button',
        'data-testid': 'error-modal-provider-global-event',
        className: 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold',
        onClick: handleGlobalEvent,
      }, '전역 오류 보내기'),
      createElement('button', {
        type: 'button',
        'data-testid': 'error-modal-provider-ignored-event',
        className: 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold',
        onClick: handleIgnoredEvent,
      }, '무시되는 오류 보내기'),
      createElement('button', {
        type: 'button',
        'data-testid': 'error-modal-provider-close',
        className: 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold',
        onClick: () => {
          closeErrorModal();
          emitAction('close');
        },
      }, '닫기'),
      createElement('button', {
        type: 'button',
        'data-testid': 'error-modal-provider-retry',
        className: 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold',
        onClick: () => { void handleRetry(); },
      }, '다시 시도'),
    ),
    createElement('output', {
      'aria-live': 'polite',
      'data-testid': 'error-modal-provider-action',
      className: 'text-sm text-slate-600',
    }, lastAction),
  );
}

const resolveErrorModalProviderAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  const validTargets = new Set(['open', 'global-event', 'ignored-event', 'close', 'retry']);
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 ErrorModalProvider state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !validTargets.has(target ?? ''))) {
    throw new Error(`지원하지 않는 ErrorModalProvider state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const copy = data === 'long-korean'
    ? {
      errorId: 'VISUAL-QA-LONG-KOREAN',
      message: '모바일 화면에서 긴 한국어 전역 오류 안내가 줄바꿈되며 context 상태와 조작 영역을 침범하지 않아야 합니다.'.repeat(3),
    }
    : data === 'unbroken-token'
      ? {
        errorId: `VISUAL_QA_${'ERROR'.repeat(32)}`,
        message: `MESSAGE_${'UNBROKEN'.repeat(70)}`,
      }
      : data === 'maximum-supported'
        ? {
          errorId: `VISUAL-QA-MAX-${'E'.repeat(180)}`,
          message: `최대 지원 전역 오류 메시지 ${'오류 설명 '.repeat(90)}`,
        }
        : data === 'empty'
          ? { errorId: null, message: '' }
          : { errorId: 'VISUAL-QA-SINGLE', message: '로컬 전역 오류 상태입니다.' };
  const errorData: ErrorData = {
    errorId: copy.errorId,
    message: copy.message,
    onRetry: () => {},
    source: data === 'maximum-supported' ? 'runtime' : 'api',
    statusCode: data === 'empty' ? null : data === 'maximum-supported' ? 500 : 400,
  };

  return {
    props: {
      children: createElement(VisualQaErrorModalProviderChild, { errorData }),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: ERROR_MODAL_PROVIDER_INTERACTION_EVENT,
      testId: 'visual-qa-error-modal-provider-interaction',
    }),
    captureSelector: '[data-testid="error-modal-provider-surface"]',
    surfaceClassName: 'block min-h-[360px] w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

const createVisualQaDmInboxRooms = (data: string): DmInboxRoom[] => {
  const createRoom = (roomId: number, overrides: Partial<DmInboxRoom> = {}): DmInboxRoom => ({
    roomId,
    targetUser: {
      id: roomId + 9000,
      name: `비주얼 QA 상대 ${roomId}`,
      handle: `visual-qa-target-${roomId}`,
      favoriteTeam: 'LG',
      profileImageUrl: null,
    },
    lastMessage: {
      content: '로컬 inbox fixture 메시지입니다.',
      createdAt: '2026-09-20T10:00:00+09:00',
      senderId: roomId + 9000,
    },
    hasUnread: false,
    ...overrides,
  });

  if (data === 'empty') return [];
  if (data === 'single') return [createRoom(1)];
  if (data === 'long-korean') {
    return [createRoom(2, {
      targetUser: {
        id: 9002,
        name: '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 긴 한국어 상대 이름',
        handle: 'visual-qa-long-korean-target',
        favoriteTeam: 'LG',
        profileImageUrl: null,
      },
      lastMessage: {
        content: '모바일 inbox 카드 안에서 긴 한국어 최근 메시지가 영역 밖으로 넘치지 않고 자연스럽게 줄바꿈되는지 확인하는 로컬 fixture입니다.',
        createdAt: '2026-09-19T10:00:00+09:00',
        senderId: 9002,
      },
      hasUnread: true,
    })];
  }
  if (data === 'unbroken-token') {
    return [createRoom(3, {
      targetUser: {
        id: 9003,
        name: `USER_${'UNBROKEN'.repeat(18)}`,
        handle: `target_${'TOKEN'.repeat(18)}`,
        favoriteTeam: 'LG',
        profileImageUrl: null,
      },
      lastMessage: {
        content: `MESSAGE_${'UNBROKEN'.repeat(70)}`,
        createdAt: '2026-09-19T09:00:00+09:00',
        senderId: 9003,
      },
      hasUnread: true,
    })];
  }
  if (data === 'maximum-supported') {
    return Array.from({ length: 8 }, (_, index) => createRoom(index + 10, {
      hasUnread: index % 2 === 0,
      lastMessage: {
        content: index === 0
          ? `최대 지원 inbox 메시지 ${'내용 '.repeat(80)}`
          : `room-${index + 10} 최근 메시지`,
        createdAt: `2026-09-${String(20 - index).padStart(2, '0')}T10:00:00+09:00`,
        senderId: index + 9010,
      },
    }));
  }
  return [createRoom(4), createRoom(5, { hasUnread: true })];
};


const resolveDmInboxRuntimeAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  if (context.componentId !== DM_INBOX_RUNTIME_COMPONENT_ID) {
    throw new Error('dm.inbox-runtime only supports DmInboxRuntime');
  }
  if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
    throw new Error('dm.inbox-runtime only supports data, permissions, interactions, and system state axes');
  }
  if (Object.keys(context.variants).some((key) => key !== 'theme')) {
    throw new Error('dm.inbox-runtime only supports the theme variant');
  }

  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    populated: 'populated',
    'long-korean': 'long-korean',
    'maximum-supported': 'maximum-supported',
    'unbroken-token': 'unbroken-token',
  });
  const permission = requireStateValueFromMap(context, 'permissions', {
    anonymous: 'anonymous',
    user: 'user',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const system = requireStateValueFromMap(context, 'system', {
    idle: 'idle',
    loading: 'loading',
  });
  const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
    light: 'light',
    dark: 'dark',
  });
  const target = context.interactionTargetId;
  const hasRooms = data !== 'empty' && permission === 'user';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`dm.inbox-runtime default state does not accept an interaction target: ${target}`);
  }
  if (interaction === 'click' && (system !== 'idle' || !hasRooms || target !== 'room')) {
    throw new Error(`dm.inbox-runtime click requires an idle user room state and room target, received ${permission}:${data}:${system}:${target ?? '<none>'}`);
  }

  const rooms = permission === 'user' ? createVisualQaDmInboxRooms(data) : [];
  const visualQaStateOverride: DmInboxRuntimeVisualQaStateOverride = {
    rooms,
    isLoading: system === 'loading',
    onRoomClick: (room) => emitVisualQaInteraction(DM_INBOX_RUNTIME_INTERACTION_EVENT, {
      roomId: room.roomId,
      value: 'room',
    }),
  };

  return {
    props: { visualQaStateOverride },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: DM_INBOX_RUNTIME_INTERACTION_EVENT,
      testId: 'visual-qa-dm-inbox-runtime-interaction',
    }),
    captureSelector: '[data-testid="dm-inbox-runtime"]',
    expectedPathname: '/messages',
    harnessAuthState: {
      user: permission === 'user'
        ? {
            id: 900020,
            email: 'visual-qa-dm-inbox@example.com',
            name: '비주얼 QA 사용자',
            handle: 'visual-qa-dm-inbox',
            favoriteTeam: 'LG',
            favoriteTeamColor: '#2b8a6e',
            role: 'ROLE_USER',
            profileImageUrl: null,
            provider: 'LOCAL',
            bio: 'Visual QA deterministic DM inbox fixture',
            cheerPoints: 100,
            hasPassword: true,
          }
        : null,
    },
    initialPathname: '/messages',
    surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    theme,
  };
};

const resolveConfirmDialogRendererAdapter = (
  context: ComponentStateAdapterContext,
): ComponentStateAdapterResult => {
  const data = requireStateValueFromMap(context, 'data', {
    empty: 'empty',
    single: 'single',
    'maximum-supported': 'maximum-supported',
    'long-korean': 'long-korean',
    'unbroken-token': 'unbroken-token',
  });
  const interaction = requireStateValueFromMap(context, 'interactions', {
    default: 'default',
    click: 'click',
  });
  const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
    dark: 'dark',
    light: 'light',
  });
  const target = context.interactionTargetId;
  const canonicalInteraction = data === 'single' && theme === 'light';
  if (interaction === 'default' && target !== undefined) {
    throw new Error(`지원하지 않는 ConfirmDialogRenderer state: ${data}:${theme}:${target}`);
  }
  if (interaction === 'click' && (!canonicalInteraction || !new Set(['confirm', 'cancel']).has(target ?? ''))) {
    throw new Error(`지원하지 않는 ConfirmDialogRenderer state: ${data}:${theme}:${target ?? '<none>'}`);
  }

  const copy = data === 'long-korean'
    ? {
      title: '모바일에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 확인 dialog 제목입니다.'.repeat(2),
      description: '확인과 취소의 의미가 좁은 화면에서도 분명하게 전달되도록 긴 설명 문장을 줄바꿈과 함께 확인합니다.'.repeat(3),
    }
    : data === 'unbroken-token'
      ? {
        title: `CONFIRM_${'UNBROKEN'.repeat(18)}`,
        description: `DESCRIPTION_${'TOKEN'.repeat(36)}`,
      }
      : data === 'maximum-supported'
        ? {
          title: `최대 지원 확인 항목 ${'X'.repeat(160)}`,
          description: `MAX_${'VALUE'.repeat(80)}`,
        }
        : data === 'empty'
          ? { title: '삭제할까요?' }
          : { title: '응원 게시글을 삭제할까요?', description: '삭제한 게시글은 다시 복구할 수 없습니다.' };
  const options: ConfirmOptions = {
    title: copy.title,
    description: copy.description,
    confirmLabel: data === 'long-korean' ? '긴 확인 문구' : '확인',
    cancelLabel: data === 'unbroken-token' ? `취소_${'C'.repeat(20)}` : '취소',
    variant: data === 'maximum-supported' ? 'destructive' : 'default',
  };

  return {
    props: {
      open: true,
      options,
      onResult: (result: boolean) => emitVisualQaInteraction(CONFIRM_DIALOG_RENDERER_INTERACTION_EVENT, {
        value: result ? 'confirm' : 'cancel',
      }),
    },
    companion: createElement(VisualQaInteractionMarker, {
      eventName: CONFIRM_DIALOG_RENDERER_INTERACTION_EVENT,
      testId: 'visual-qa-confirm-dialog-renderer-interaction',
    }),
    captureSelector: '[data-testid="confirm-dialog"]',
    surfaceClassName: 'block min-h-[360px] w-full max-w-[560px] overflow-visible bg-background p-3 shadow-none',
    theme,
  };
};

  const visualQaStadiumGuidePlaces = (data: string): StadiumPlace[] => {
    const basePlace = (id: number, overrides: Partial<StadiumPlace> = {}): StadiumPlace => ({
      id,
      stadiumName: '합성 구장',
      category: 'food',
      name: `합성 장소 ${id}`,
      description: '모바일 목록에서 줄바꿈과 상세 확장을 확인하는 합성 장소 설명입니다.',
      lat: 37.5001,
      lng: 127.0001,
      address: '합성 주소 101',
      phone: '02-0000-0000',
      rating: 4.2,
      openTime: '10:00',
      closeTime: '22:00',
      ...overrides,
    });

    if (data === 'empty') return [];
    if (data === 'single') return [basePlace(1, { name: '합성 단일 장소' })];
    if (data === 'long-korean') {
      return [basePlace(2, {
        name: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 합성 장소 이름',
        description: '작은 화면에서 주소와 운영 시간이 함께 표시될 때도 카드 밖으로 넘치지 않아야 하는 긴 한국어 설명입니다.',
      })];
    }
    if (data === 'unbroken-token') {
      return [basePlace(3, {
        name: `PLACE_${'UNBROKEN'.repeat(18)}`,
        description: `DESCRIPTION_${'TOKEN'.repeat(36)}`,
        address: `ADDRESS_${'X'.repeat(80)}`,
      })];
    }
    if (data === 'maximum-supported') {
      return Array.from({ length: 10 }, (_, index) => basePlace(100 + index, {
        name: `최대 지원 합성 장소 ${index + 1}`,
        rating: 3.1 + (index % 8) / 10,
      }));
    }
    return [
      basePlace(10, { name: '합성 식당 A', rating: 4.8 }),
      basePlace(11, { name: '합성 식당 B', rating: 4.5, category: 'store' }),
      basePlace(12, { name: '합성 식당 C', rating: 4.1, category: 'parking' }),
    ];
  };

  const adapters: Record<string, ComponentStateAdapter> = {
  ...mateStateAdapters,
  ...adminStateAdapters,
  ...cheerStateAdapters,
  ...mypageStateAdapters,
  ...predictionStateAdapters,
  'stadium-guide-places': (context) => {
    if (context.componentId !== 'src/components/stadium/StadiumGuidePlacesRuntime.tsx#StadiumGuidePlacesRuntime') {
      throw new Error('stadium-guide-places only supports StadiumGuidePlacesRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('stadium-guide-places only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('stadium-guide-places only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      populated: 'populated',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      input: 'input',
      change: 'change',
      selected: 'selected',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const places = visualQaStadiumGuidePlaces(data);
    const selectedPlace = places.length > 0 && data !== 'empty' ? places[0] : null;
    const interactionSelectors = {
      hover: 'route',
      'focus-visible': 'route',
      pressed: 'route',
      input: 'search',
      change: 'sort',
      selected: 'card',
      retry: 'retry',
    } as const;
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('stadium-guide-places default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== interactionSelectors[interaction as keyof typeof interactionSelectors]) {
      throw new Error(`stadium-guide-places expected ${interactionSelectors[interaction as keyof typeof interactionSelectors]} target, received ${target ?? '<missing>'}`);
    }
    if (system === 'loading' && interaction !== 'default') {
      throw new Error('stadium-guide-places loading state only supports the default interaction');
    }
    if (system === 'error-503' && !['default', 'retry'].includes(interaction)) {
      throw new Error('stadium-guide-places error state only supports default and retry interactions');
    }
    if (data === 'empty' && system === 'idle' && !['default', 'input', 'change'].includes(interaction)) {
      throw new Error('stadium-guide-places empty state only supports default, search, and sort interactions');
    }

    const listStatus = system === 'loading'
      ? 'loading'
      : system === 'error-503'
        ? 'error'
        : data === 'empty' ? 'empty' : 'success';
    return {
      props: {
        selectedStadiumId: 'visual-qa-stadium',
        selectedStadiumName: '합성 구장',
        selectedCategory: 'food' as CategoryType,
        places,
        selectedPlace,
        listStatus,
        listError: system === 'error-503' ? '합성 장소 목록을 불러오지 못했습니다.' : null,
        retryPlaces: () => {},
        handlePlaceClick: () => {},
        listControlsDisabled: false,
        isDark: theme === 'dark',
        isNearbyCategory: false,
        testId: 'visual-qa-stadium-guide-places',
      },
      captureSelector: '[data-testid="visual-qa-stadium-guide-places"]',
      surfaceClassName: 'block min-h-[360px] w-full max-w-[640px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'stadium-guide-runtime': (context) => {
    if (context.componentId !== 'src/components/stadium/StadiumGuideRuntime.tsx#StadiumGuideRuntime') {
      throw new Error('stadium-guide-runtime only supports StadiumGuideRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('stadium-guide-runtime only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('stadium-guide-runtime only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const places = visualQaStadiumGuidePlaces(data);
    const stadium: Stadium = {
      stadiumId: 'visual-qa-stadium',
      stadiumName: data === 'long-korean'
        ? '모바일에서 자연스럽게 줄바꿈되어야 하는 합성 구장 이름'
        : data === 'unbroken-token'
          ? `STADIUM_${'UNBROKEN'.repeat(18)}`
          : '합성 구장',
      team: '합성 운영팀',
      lat: 37.5001,
      lng: 127.0001,
      address: data === 'maximum-supported' ? `합성 주소 ${'X'.repeat(80)}` : '합성 구장 주소',
      phone: '02-0000-0000',
    };
    const secondStadium: Stadium = {
      ...stadium,
      stadiumId: 'visual-qa-stadium-2',
      stadiumName: '합성 두 번째 구장',
    };
    const selectedStadium = ['loading', 'error-503'].includes(system) ? null : stadium;
    const target = context.interactionTargetId;
    const expectedTarget = interaction === 'retry'
      ? system === 'error-503' ? 'stadiums-retry' : 'map-retry'
      : interaction === 'default' ? undefined : 'category';
    if (target !== expectedTarget) {
      throw new Error(`stadium-guide-runtime expected ${expectedTarget ?? '<none>'} target, received ${target ?? '<missing>'}`);
    }
    if (system === 'loading' && interaction !== 'default') {
      throw new Error('stadium-guide-runtime loading state only supports the default interaction');
    }
    if (system === 'error-503' && !['default', 'retry'].includes(interaction)) {
      throw new Error('stadium-guide-runtime error state only supports default and retry interactions');
    }

    const stateOverride: StadiumGuideRuntimeVisualQaStateOverride = {
      stadiums: selectedStadium ? [stadium, secondStadium] : [],
      selectedStadium,
      selectedCategory: 'food',
      setSelectedCategory: () => {},
      places,
      selectedPlace: places[0] ?? null,
      isMapReady: false,
      handleStadiumChange: () => {},
      handlePlaceClick: () => {},
      stadiumsStatus: system === 'loading' ? 'loading' : system === 'error-503' ? 'error' : 'success',
      placesStatus: selectedStadium ? (data === 'empty' ? 'empty' : 'success') : 'idle',
      nearbyStatus: 'idle',
      mapStatus: selectedStadium ? 'error' : 'idle',
      stadiumsError: system === 'error-503' ? '구장 정보를 불러오지 못했습니다. 합성 오류 상태입니다.' : null,
      placesError: null,
      nearbyError: null,
      mapError: selectedStadium ? '합성 지도 오류 상태입니다.' : null,
      retryStadiums: () => {},
      retryPlaces: () => {},
      retryMap: () => {},
    };
    return {
      props: { visualQaStateOverride: stateOverride },
      captureSelector: '[data-testid="stadium-guide-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'stadium-seat-map-error-boundary': (context) => {
    if (context.componentId !== 'src/components/stadium/StadiumSeatMapStates.tsx#StadiumSeatMapErrorBoundary') {
      throw new Error('stadium-seat-map-error-boundary only supports StadiumSeatMapErrorBoundary');
    }
    if (Object.keys(context.states).some((key) => !['data', 'system', 'interactions'].includes(key))) {
      throw new Error('stadium-seat-map-error-boundary only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('stadium-seat-map-error-boundary only supports theme variants');
    }
    const data = requireStateValueFromMap<VisualQaSeatMapErrorBoundaryData>(context, 'data', {
      empty: 'empty',
      populated: 'populated',
      'null-optional': 'null-optional',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const system = requireStateValueFromMap<VisualQaSeatMapErrorBoundarySystem>(context, 'system', {
      idle: 'idle',
      'error-recoverable': 'error-recoverable',
      'error-503': 'error-503',
    });
    const interaction = requireStateValueFromMap<'default' | 'retry'>(context, 'interactions', {
      default: 'default',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const copy = seatMapRuntimeShellCopy[data];
    const recoveryReady = { value: false };
    const shouldThrow = () => system !== 'idle' && !recoveryReady.value;
    const children = system === 'idle'
      ? createElement(VisualQaSeatMapBoundaryResolvedState, { children: copy.child })
      : createElement(VisualQaSeatMapBoundaryThrowingState, {
        shouldThrow,
        message: `Synthetic StadiumSeatMapErrorBoundary ${system} render failure`,
        children: copy.child,
      });
    const fallback = (onRetry: () => void) => createElement(StadiumSeatMapErrorFallback, {
      stadiumName: copy.stadiumName,
      onRetry: () => {
        if (system === 'error-recoverable') recoveryReady.value = true;
        onRetry();
      },
    });
    const expectedRetryTarget = system === 'error-recoverable' ? 'retry-recoverable' : 'retry-persistent';
    if (interaction === 'retry' && context.interactionTargetId !== expectedRetryTarget) {
      throw new Error(`stadium-seat-map-error-boundary expected ${expectedRetryTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('stadium-seat-map-error-boundary default state does not accept interaction targets');
    }
    return {
      props: {
        children,
        fallback,
        resetKey: `visual-qa:stadium-seat-map-boundary:${data}:${system}`,
      },
      captureSelector: system === 'idle'
        ? '[data-testid="stadium-seatmap-boundary-resolved"]'
        : '[data-testid="stadium-seatmap-error"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-2 shadow-none',
      theme,
    };
  },
  'stadium.guide': (context) => {
    if (context.componentId !== 'src/components/stadium/StadiumGuide.tsx#StadiumGuide') {
      throw new Error('stadium.guide only supports StadiumGuide');
    }
    if (Object.keys(context.states).length > 0) {
      throw new Error('stadium.guide does not support state axes');
    }
    if (Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('stadium.guide only supports phase and theme variants');
    }
    if (context.interactionTargetId !== undefined) {
      throw new Error('stadium.guide does not support interaction targets');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      runtime: 'runtime',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    return {
      props: {
        visualQaPhase: phase,
        visualQaRuntimeOverride: phase === 'runtime'
          ? createElement(
            'main',
            {
              className: 'min-h-screen min-w-0 bg-background p-4 text-foreground',
              'data-testid': 'stadium-guide-runtime-resolved',
            },
            createElement(
              'div',
              { className: 'mx-auto min-w-0 max-w-3xl break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
              '잠실 야구장 구장 가이드',
            ),
          )
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="stadium-guide-route-fallback"]'
        : '[data-testid="stadium-guide-runtime-resolved"]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'seat-map-runtime-shell': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapRuntimeShell.tsx#SeatMapRuntimeShell') {
      throw new Error('seat-map-runtime-shell only supports SeatMapRuntimeShell');
    }
    if (Object.keys(context.states).some((key) => key !== 'data' && key !== 'system')) {
      throw new Error('seat-map-runtime-shell only supports data and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'geometry' && key !== 'theme')) {
      throw new Error('seat-map-runtime-shell only supports geometry and theme variants');
    }
    if (context.interactionTargetId !== undefined) {
      throw new Error('seat-map-runtime-shell does not support interaction targets');
    }
    const copy = requireStateValueFromMap(context, 'data', seatMapRuntimeShellCopy);
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
    });
    const geometry = resolveDeclaredVariant(context, 'geometry', {
      coordinate: true,
      'non-coordinate': false,
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const children = system === 'loading'
      ? createElement(VisualQaSeatMapRuntimePendingState)
      : system === 'error-503'
        ? createElement(VisualQaThrowingState, { message: 'Synthetic SeatMapRuntimeShell render failure' })
        : createElement(VisualQaSeatMapRuntimeResolvedState, { children: copy.child });
    return {
      props: {
        template: 'standard',
        usesCoordinateGeometry: geometry,
        badgeLabel: copy.badgeLabel,
        stadiumName: copy.stadiumName,
        resetKey: `visual-qa:${context.states.data}:${system}:${context.variants.geometry}`,
        children,
      },
      captureSelector: system === 'loading'
        ? '[data-testid="stadium-seatmap-loading"]'
        : system === 'error-503'
          ? '[data-testid="stadium-seatmap-error"]'
          : '[data-testid="seat-map-runtime-resolved"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-2 shadow-none',
      theme,
    };
  },
  'seat-map-bottom-sheet': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapBottomSheet.tsx#SeatMapBottomSheet') {
      throw new Error('seat-map-bottom-sheet only supports SeatMapBottomSheet');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('seat-map-bottom-sheet only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('seat-map-bottom-sheet only supports the theme variant');
    }
    if (context.interactionTargetId !== undefined) {
      throw new Error('seat-map-bottom-sheet does not support interaction targets');
    }

    const data = requireStateValueFromMap<Exclude<VisualQaSeatMapSectionFinderData, 'empty' | 'null-optional'>>(
      context,
      'data',
      {
        single: 'single',
        populated: 'populated',
        'long-korean': 'long-korean',
        'unbroken-token': 'unbroken-token',
        'maximum-supported': 'maximum-supported',
      },
    );
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const section = seatMapSectionFinderBlocks[data][0];
    if (!section) throw new Error(`seat-map-bottom-sheet requires a section fixture for ${data}`);

    return {
      props: {
        section,
        mode: theme,
        categories: seatMapSectionFinderCategories,
        adapter: seatMapSectionFinderAdapter,
        stadiumKey: 'VISUAL_QA',
        onClose: () => {},
        onUpload: () => {},
        testId: 'visual-qa-seat-map-bottom-sheet',
        copy: {
          blockLabel: data === 'unbroken-token' ? `BLOCK-${'X'.repeat(120)}` : '블록',
          galleryTitle: data === 'long-korean' ? '모바일 화면에서 자연스럽게 줄바꿈되는 실제 시야 사진 안내' : '실제 시야 사진',
          officialBlocksTitle: data === 'maximum-supported' ? `공식 블록 묶음 ${'최대지원'.repeat(20)}` : '공식 블록 묶음',
          uploadLabel: '시야 사진 올리기',
        },
        visualQaStateOverride: { photos: [], isLoading: false } as SeatViewPhotosVisualQaStateOverride,
      },
      captureSelector: '[data-testid="visual-qa-seat-map-bottom-sheet"]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[420px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'seat-map-detail-panel': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapDetailPanel.tsx#SeatMapDetailPanel') {
      throw new Error('seat-map-detail-panel only supports SeatMapDetailPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('seat-map-detail-panel only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('seat-map-detail-panel only supports the theme variant');
    }
    if (context.interactionTargetId !== undefined) {
      throw new Error('seat-map-detail-panel does not support interaction targets');
    }

    const data = requireStateValueFromMap<VisualQaSeatMapSectionFinderData>(context, 'data', {
      empty: 'empty',
      single: 'single',
      populated: 'populated',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const section = data === 'empty' ? null : seatMapSectionFinderBlocks[data][0] ?? null;
    if (!section && context.states.interactions !== 'default') {
      throw new Error('seat-map-detail-panel empty state only supports the default interaction');
    }

    return {
      props: {
        section,
        mode: theme,
        categories: seatMapSectionFinderCategories,
        adapter: seatMapSectionFinderAdapter,
        stadiumKey: 'VISUAL_QA',
        onClose: () => {},
        onUpload: () => {},
        testId: 'visual-qa-seat-map-detail-panel',
        copy: {
          emptyTitle: data === 'empty' ? '모바일에서도 자연스럽게 표시되는 구역 선택 안내' : undefined,
          emptyDescription: data === 'empty'
            ? '좌석 배치도에서 원하는 합성 구역을 선택하면 블록 정보와 실제 시야 사진이 표시됩니다.'
            : undefined,
          blockLabel: data === 'unbroken-token' ? `BLOCK-${'X'.repeat(120)}` : '블록',
          galleryTitle: data === 'long-korean' ? '모바일 화면에서 자연스럽게 줄바꿈되는 실제 시야 사진 안내' : '실제 시야 사진',
          officialBlocksTitle: data === 'maximum-supported' ? `공식 블록 묶음 ${'최대지원'.repeat(20)}` : '공식 블록 묶음',
          uploadLabel: '이 구역 시야 사진 올리기',
        },
        searchAction: {
          label: '구역 검색',
          ariaLabel: '합성 구역 검색 열기',
          onClick: () => {},
          testId: 'visual-qa-seat-map-detail-panel-search',
        },
        visualQaStateOverride: { photos: [], isLoading: false } as SeatViewPhotosVisualQaStateOverride,
      },
      captureSelector: '[data-testid="visual-qa-seat-map-detail-panel"]',
      surfaceClassName: 'block min-h-[420px] w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'seat-map-section-finder': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapSectionFinder.tsx#SeatMapSectionFinder') {
      throw new Error('seat-map-section-finder only supports SeatMapSectionFinder');
    }
    if (Object.keys(context.states).some((key) => key !== 'data' && key !== 'interactions')) {
      throw new Error('seat-map-section-finder only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'filter' && key !== 'theme')) {
      throw new Error('seat-map-section-finder only supports filter and theme variants');
    }
    const data = requireStateValueFromMap<VisualQaSeatMapSectionFinderData>(context, 'data', {
      empty: 'empty',
      single: 'single',
      'null-optional': 'null-optional',
      populated: 'populated',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      all: 'all',
      restricted: 'restricted',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const hasItems = data !== 'empty';
    const allowedTargets: Record<typeof interaction, Array<string | undefined>> = {
      default: [undefined],
      input: hasItems ? ['match-query', 'no-result-query'] : ['no-result-query'],
      'focus-visible': hasItems ? ['search', 'item'] : ['search'],
      hover: hasItems ? ['item'] : [],
      selected: hasItems ? ['item'] : [],
      'keyboard-navigation': hasItems ? ['enter', 'space'] : [],
    };
    if (!allowedTargets[interaction].includes(context.interactionTargetId)) {
      throw new Error(
        `seat-map-section-finder unsupported interaction target: ${interaction}/${context.interactionTargetId ?? '<missing>'}/${data}`,
      );
    }
    const blocks = seatMapSectionFinderBlocks[data];
    let selectCount = 0;
    const onSelect = (block: VisualQaSeatMapSectionBlock) => {
      if ((interaction === 'selected' || interaction === 'keyboard-navigation') && block.id === blocks[0]?.id) {
        selectCount += 1;
        if (selectCount > 1) throw new Error('SeatMapSectionFinder Visual QA selection callback repeated');
        if (typeof document !== 'undefined') {
          document
            .querySelector('[data-testid="visual-qa-section-finder-section-finder"]')
            ?.setAttribute('data-visual-qa-selected-id', block.id);
        }
      }
    };
    let hoverCount = 0;
    const onHoverChange = (value: string | null) => {
      if (interaction === 'hover' && value !== null) {
        hoverCount += 1;
        if (value !== blocks[0]?.id) throw new Error(`SeatMapSectionFinder Visual QA unexpected hover: ${value}`);
        if (hoverCount > 1) throw new Error('SeatMapSectionFinder Visual QA hover callback repeated');
      }
    };
    return {
      props: {
        blocks,
        adapter: seatMapSectionFinderAdapter,
        categories: seatMapSectionFinderCategories,
        filterCats: filter === 'restricted' ? ['alpha', 'missing'] : null,
        selected: interaction === 'selected' ? blocks[0] ?? null : null,
        onSelect,
        onHoverChange,
        mode: theme,
        testIdPrefix: 'visual-qa-section-finder',
        accentColor: '#2563eb',
        stadiumShortLabel: seatMapSectionFinderLabels[data],
        autoFocusInput: false,
      },
      captureSelector: '[data-testid="visual-qa-section-finder-section-finder"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-2 shadow-none',
      theme,
    };
  },
  'seat-map-template-shell': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapTemplateShell.tsx#SeatMapTemplateShell') {
      throw new Error('seat-map-template-shell only supports SeatMapTemplateShell');
    }
    if (Object.keys(context.states).some((key) => key !== 'data' && key !== 'interactions')) {
      throw new Error('seat-map-template-shell only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['composition', 'layout', 'pressure', 'theme'].includes(key))) {
      throw new Error('seat-map-template-shell only supports composition, layout, pressure, and theme variants');
    }
    requireStateValue(context, 'data', 'populated');
    const composition = resolveDeclaredVariant<VisualQaSeatMapTemplateComposition>(context, 'composition', {
      base: 'base',
      'optional-populated': 'optional-populated',
      'null-optional': 'null-optional',
      'filter-fallback': 'filter-fallback',
      'filter-override': 'filter-override',
      'mobile-secondary': 'mobile-secondary',
      'mobile-legacy-side': 'mobile-legacy-side',
      'mobile-bottom-sheet': 'mobile-bottom-sheet',
      'mobile-side-reserve': 'mobile-side-reserve',
      'desktop-secondary': 'desktop-secondary',
      'desktop-side': 'desktop-side',
      'desktop-both': 'desktop-both',
      'auxiliary-guide': 'auxiliary-guide',
      toast: 'toast',
      fullscreen: 'fullscreen',
      'fullscreen-toast': 'fullscreen-toast',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      selected: 'selected',
    });
    const isMobile = resolveDeclaredVariant(context, 'layout', {
      mobile: true,
      desktop: false,
    });
    const copy = resolveDeclaredVariant(context, 'pressure', seatMapTemplateShellCopy);
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const mobileOnly = new Set<VisualQaSeatMapTemplateComposition>([
      'mobile-secondary',
      'mobile-legacy-side',
      'mobile-bottom-sheet',
      'mobile-side-reserve',
    ]);
    const desktopOnly = new Set<VisualQaSeatMapTemplateComposition>([
      'desktop-secondary',
      'desktop-side',
      'desktop-both',
    ]);
    if ((mobileOnly.has(composition) && !isMobile) || (desktopOnly.has(composition) && isMobile)) {
      throw new Error(`seat-map-template-shell unsupported layout: ${composition}/${context.variants.layout}`);
    }
    const isFullscreenComposition = composition === 'fullscreen' || composition === 'fullscreen-toast';
    const expectedTarget = interaction === 'default' ? undefined : 'close';
    if ((!isFullscreenComposition && interaction !== 'default') || context.interactionTargetId !== expectedTarget) {
      throw new Error(
        `seat-map-template-shell unsupported interaction target: ${composition}/${interaction}/${context.interactionTargetId ?? '<missing>'}`,
      );
    }

    const sharedFilter = visualQaSeatMapTemplateNode('visual-qa-template-shared-filter', '공통 합성 필터');
    const mobileFilter = visualQaSeatMapTemplateNode('visual-qa-template-mobile-filter', '모바일 합성 필터');
    const desktopFilter = visualQaSeatMapTemplateNode('visual-qa-template-desktop-filter', '데스크톱 합성 필터');
    const optionalProps: Record<string, unknown> = {};
    if (composition === 'null-optional') {
      Object.assign(optionalProps, {
        filterBar: null,
        mobileFilterBar: null,
        desktopFilterBar: null,
        legend: null,
        mobileSidePanel: null,
        mobileSecondaryPanel: null,
        mobileBottomSheet: null,
        desktopSidePanel: null,
        desktopSecondaryPanel: null,
      });
    }
    if (composition === 'optional-populated') {
      Object.assign(optionalProps, {
        filterBar: sharedFilter,
        legend: visualQaSeatMapTemplateNode('visual-qa-template-legend', '합성 범례'),
        mobileSecondaryPanel: visualQaSeatMapTemplateNode('visual-qa-template-mobile-secondary', '모바일 보조 패널'),
        desktopSecondaryPanel: visualQaSeatMapTemplateNode('visual-qa-template-desktop-secondary', '데스크톱 보조 패널'),
      });
    }
    if (composition === 'filter-fallback') optionalProps.filterBar = sharedFilter;
    if (composition === 'filter-override') {
      Object.assign(optionalProps, {
        filterBar: sharedFilter,
        mobileFilterBar: mobileFilter,
        desktopFilterBar: desktopFilter,
      });
    }
    if (composition === 'mobile-secondary') {
      optionalProps.mobileSecondaryPanel = visualQaSeatMapTemplateNode(
        'visual-qa-template-mobile-secondary',
        '모바일 보조 패널',
      );
    }
    if (composition === 'mobile-legacy-side') {
      optionalProps.mobileSidePanel = visualQaSeatMapTemplateNode(
        'visual-qa-template-mobile-legacy-side',
        '모바일 레거시 패널',
      );
    }
    if (composition === 'mobile-bottom-sheet') {
      optionalProps.mobileBottomSheet = visualQaSeatMapTemplateNode(
        'visual-qa-template-mobile-bottom-sheet',
        '모바일 하단 시트',
      );
    }
    if (composition === 'mobile-side-reserve') optionalProps.mobileHasSidePanel = true;
    if (composition === 'desktop-secondary' || composition === 'desktop-both') {
      optionalProps.desktopSecondaryPanel = visualQaSeatMapTemplateNode(
        'visual-qa-template-desktop-secondary',
        '데스크톱 보조 패널',
      );
    }
    if (composition === 'desktop-side' || composition === 'desktop-both') {
      optionalProps.desktopSidePanel = visualQaSeatMapTemplateNode(
        'visual-qa-template-desktop-side',
        '데스크톱 사이드 패널',
      );
    }
    if (composition === 'auxiliary-guide') {
      Object.assign(optionalProps, {
        filterBar: sharedFilter,
        mobileSecondaryPanel: visualQaSeatMapTemplateNode(
          'visual-qa-template-mobile-secondary',
          '모바일 보조 패널',
        ),
        mobileBottomSheet: visualQaSeatMapTemplateNode(
          'visual-qa-template-mobile-bottom-sheet',
          '모바일 하단 시트',
        ),
        desktopSecondaryPanel: visualQaSeatMapTemplateNode(
          'visual-qa-template-desktop-secondary',
          '데스크톱 보조 패널',
        ),
        desktopSidePanel: visualQaSeatMapTemplateNode(
          'visual-qa-template-desktop-side',
          '데스크톱 사이드 패널',
        ),
      });
    }

    let closeCount = 0;
    const onFullscreenClose = () => {
      closeCount += 1;
      if (closeCount > 1) throw new Error('SeatMapTemplateShell Visual QA close callback repeated');
      if (typeof document === 'undefined') return;
      document
        .querySelector('[data-testid="visual-qa-seat-map-template-shell-map"]')
        ?.setAttribute('data-visual-qa-close-count', String(closeCount));
      const dialog = document.querySelector<HTMLElement>('[data-testid="visual-qa-seat-map-template-shell-fullscreen"]');
      if (dialog) dialog.hidden = true;
    };
    const isAuxiliaryGuideActive = composition === 'auxiliary-guide';
    return {
      props: {
        mode: theme,
        title: copy.title,
        subtitle: copy.subtitle,
        titleAccentColor: theme === 'dark' ? '#86efac' : '#166534',
        seatMapTestId: 'visual-qa-seat-map-template-shell-map',
        isMobile,
        isAuxiliaryGuideActive,
        mapContent: visualQaSeatMapTemplateNode('visual-qa-template-map-content', '합성 좌석도 본문'),
        attribution: visualQaSeatMapTemplateNode('visual-qa-template-attribution', '비생산 합성 자료'),
        toast: composition === 'toast' || composition === 'fullscreen-toast' ? copy.toast : null,
        isFullscreenOpen: isFullscreenComposition || isAuxiliaryGuideActive,
        fullscreenMapContent: visualQaSeatMapTemplateNode(
          'visual-qa-template-fullscreen-map-content',
          '합성 전체화면 좌석도 본문',
        ),
        onFullscreenClose,
        fullscreenDialogTestId: 'visual-qa-seat-map-template-shell-fullscreen',
        fullscreenCloseTestId: 'visual-qa-seat-map-template-shell-fullscreen-close',
        fullscreenTitle: copy.fullscreenTitle,
        fullscreenSubtitle: copy.fullscreenSubtitle,
        ...optionalProps,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-2 shadow-none',
      theme,
    };
  },
  'seat-view-direct-upload-modal': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatViewDirectUploadModal.tsx#SeatViewDirectUploadModal') {
      throw new Error('seat-view-direct-upload-modal only supports SeatViewDirectUploadModal');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('seat-view-direct-upload-modal only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['feedback', 'location', 'theme'].includes(key))) {
      throw new Error('seat-view-direct-upload-modal only supports feedback, location, and theme variants');
    }
    const data = requireStateValueFromMap<VisualQaSeatViewDirectUploadData>(context, 'data', {
      empty: 'empty',
      populated: 'populated',
      'maximum-supported': 'maximum-supported',
    });
    const system = requireStateValueFromMap<VisualQaSeatViewDirectUploadSystem>(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      input: 'input',
    });
    const feedback = resolveDeclaredVariant<VisualQaSeatViewDirectUploadFeedback>(context, 'feedback', {
      none: 'none',
      'file-required': 'file-required',
      'rating-required': 'rating-required',
      'tag-limit': 'tag-limit',
    });
    const location = resolveDeclaredVariant(context, 'location', seatViewDirectUploadLocations);
    const locationName = context.variants.location;
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const validStates = new Set([
      'empty:idle:none',
      'empty:idle:file-required',
      'populated:idle:none',
      'populated:idle:rating-required',
      'maximum-supported:idle:none',
      'maximum-supported:idle:tag-limit',
      'maximum-supported:loading:none',
      'maximum-supported:error-503:none',
    ]);
    if (!validStates.has(`${data}:${system}:${feedback}`)) {
      throw new Error(`seat-view-direct-upload-modal unsupported data/system/feedback: ${data}/${system}/${feedback}`);
    }
    if (
      interaction !== 'default'
      && (data !== 'populated' || system !== 'idle' || feedback !== 'none' || locationName !== 'short')
    ) {
      throw new Error(
        `seat-view-direct-upload-modal interactive scenarios require populated/idle/none/short: ${data}/${system}/${feedback}/${locationName}`,
      );
    }
    const allowedTargets: Record<typeof interaction, Array<string | undefined>> = {
      default: [undefined],
      hover: ['close', 'file', 'rating', 'tag', 'cancel', 'submit'],
      'focus-visible': ['close', 'file', 'row', 'seat', 'rating', 'tag', 'comment', 'cancel', 'submit'],
      pressed: ['close', 'file', 'rating', 'tag', 'cancel', 'submit'],
      selected: ['rating', 'tag'],
      input: ['row', 'seat', 'comment'],
    };
    if (!allowedTargets[interaction].includes(context.interactionTargetId)) {
      throw new Error(
        `seat-view-direct-upload-modal unsupported interaction target: ${interaction}/${context.interactionTargetId ?? '<missing>'}`,
      );
    }

    return {
      props: {
        ...location,
        accentColor: theme === 'dark' ? '#93c5fd' : '#2563eb',
        onClose: () => {},
        onSubmitted: () => {},
        submitUpload: async () => {
          throw new Error('Visual QA must not submit a seat-view upload');
        },
        visualQaStateOverride: buildSeatViewDirectUploadVisualState(data, system, feedback),
      },
      captureSelector: '[data-testid="seat-view-direct-upload-modal"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'seat-map-legend': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapLegend.tsx#SeatMapLegend') {
      throw new Error('seat-map-legend only supports SeatMapLegend');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('seat-map-legend only supports the data state axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('seat-map-legend only supports the theme variant');
    }
    if (context.interactionTargetId !== undefined) {
      throw new Error('seat-map-legend does not support interaction targets');
    }
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', { dark: 'dark', light: 'light' });
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'null-optional': 'null-optional',
      populated: 'populated',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
      'maximum-supported': 'maximum-supported',
    });
    const categories = {
      alpha: { label: '합성 일반석', light: '#16a34a', dark: '#86efac' },
      beta: { label: '합성 응원석', light: '#ea580c', dark: '#fdba74' },
      gamma: { label: '합성 테이블석', light: '#7c3aed', dark: '#c4b5fd' },
      delta: { label: '합성 가족석', light: '#be123c', dark: '#fda4af' },
      long: { label: '합성 모바일 긴 이름 좌석 구역 안내', light: '#2563eb', dark: '#93c5fd' },
      token: { label: 'SEATMAPLEGENDUNBROKENTOKEN0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', light: '#0f766e', dark: '#5eead4' },
      epsilon: { label: '합성 외야 지정석', light: '#ca8a04', dark: '#fde047' },
      zeta: { label: '합성 스카이박스', light: '#0369a1', dark: '#7dd3fc' },
    };
    const categoryIds = {
      empty: [],
      single: ['alpha'],
      'null-optional': ['missing', 'beta'],
      populated: ['alpha', 'beta', 'gamma'],
      'long-korean': ['long', 'beta', 'gamma'],
      'unbroken-token': ['token', 'alpha'],
      'maximum-supported': ['alpha', 'beta', 'gamma', 'delta', 'long', 'token', 'epsilon', 'zeta'],
    }[data];
    return {
      props: { categoryIds, categories, mode: theme },
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'seat-map-hover-preview': (context) => {
    if (context.componentId !== 'src/components/stadium/SeatMapHoverPreview.tsx#SeatMapHoverPreview') {
      throw new Error('지원하지 않는 SeatMapHoverPreview component');
    }
    if (Object.keys(context.states).some((axis) => axis !== 'data')
      || Object.keys(context.variants).some((variant) => variant !== 'theme')
      || context.interactionTargetId !== undefined) {
      throw new Error('지원하지 않는 SeatMapHoverPreview axis');
    }
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', { dark: 'dark', light: 'light' });
    const data = requireStateValueFromMap(context, 'data', {
      empty: { visible: false, title: '숨김 구역', subtitle: '숨김 보조 정보', description: '숨김 설명', badgeLabel: '숨김 배지' },
      single: { visible: true, title: '중앙 내야 구역' },
      partial: { visible: true, subtitle: '모바일 좌석 안내' },
      'null-optional': { visible: true, description: '관람 위치와 이동 경로를 확인하세요.' },
      'boundary-minimum': { visible: true, badgeLabel: '잔여 좌석' },
      populated: { visible: true, title: '중앙 내야 구역', subtitle: '1루 응원석', description: '가까운 출입구를 이용하세요.', badgeLabel: '잔여 12석' },
      'long-korean': { visible: true, title: '모바일 화면에서 긴 한국어 좌석 구역 제목이 자연스럽게 잘리는지 확인합니다', subtitle: '긴 한국어 보조 안내 문구도 작은 화면의 너비를 넘지 않아야 합니다', description: '긴 한국어 설명 문구가 배지와 함께 표시될 때도 카드의 가로 스크롤을 만들지 않는지 검증합니다.', badgeLabel: '긴 한국어 배지 안내 문구' },
      'unbroken-token': { visible: true, title: 'SEATMAPUNBROKENTITLE0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', subtitle: 'SEATMAPUNBROKENSUBTITLE0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', description: 'SEATMAPUNBROKENDESCRIPTION0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', badgeLabel: 'SEATMAPUNBROKENBADGE0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
      'maximum-supported': { visible: true, title: '보라색 강조 구역', subtitle: '특별 좌석', description: '지정 강조색을 사용합니다.', badgeLabel: '특별', accentColor: '#7c3aed' },
    });
    return {
      props: data,
      captureSelector: '[data-testid="seat-map-hover-preview"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'global-error.root': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 GlobalErrorDialog state: ${JSON.stringify({ states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    const stateNames = Object.keys(context.states).sort();
    const variantNames = Object.keys(context.variants).sort();
    const data = context.states.data as VisualQaGlobalErrorData | undefined;
    const preset = context.variants.preset as VisualQaGlobalErrorPreset | undefined;
    if (
      stateNames.length !== 1
      || stateNames[0] !== 'data'
      || variantNames.length !== 1
      || variantNames[0] !== 'preset'
      || !data
      || !visualQaGlobalErrorData.has(data)
      || !preset
      || !visualQaGlobalErrorRootPresets.has(preset)
      || context.interactionTargetId !== undefined
      || (preset !== 'idle' && data !== 'populated')
    ) failClosed();

    const contentProps = buildVisualQaGlobalErrorProps(
      data as VisualQaGlobalErrorData,
      preset as VisualQaGlobalErrorPreset,
      'online',
    );
    let closeCount = 0;
    return {
      props: {
        visualQaRenderers: {
          content: (props: ComponentProps<typeof GlobalErrorDialogContentComponent>) => (
            renderVisualQaGlobalErrorLazyChild(createElement(VisualQaGlobalErrorDialogContent, {
              ...props,
              visualQaSubmitFeedback: contentProps.visualQaSubmitFeedback,
            }))
          ),
        },
        visualQaStateOverride: {
          active: true,
          onClose: () => {
            closeCount += 1;
            if (closeCount !== 1) throw new Error('Global error Visual QA close callback repeated');
          },
          phase: preset === 'content-loading-fallback' ? 'fallback' : 'resolved',
          state: {
            errorId: contentProps.errorId,
            isOpen: contentProps.isOpen,
            message: contentProps.message,
            onRetry: contentProps.onRetry,
            source: contentProps.source,
            statusCode: contentProps.statusCode,
          },
        },
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
    };
  },
  'global-error.content': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 GlobalErrorDialogContent state: ${JSON.stringify({ states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    const stateNames = Object.keys(context.states).sort();
    const variantNames = Object.keys(context.variants).sort();
    const data = context.states.data as VisualQaGlobalErrorData | undefined;
    const interaction = context.states.interactions;
    const system = context.states.system;
    const preset = context.variants.preset as VisualQaGlobalErrorPreset | undefined;
    const target = context.interactionTargetId;
    const onlineTargets = {
      hover: new Set(['close', 'confirm', 'retry', 'feedback-submit']),
      'focus-visible': new Set(['close', 'textarea', 'retry', 'feedback-submit', 'confirm']),
      pressed: new Set(['close', 'confirm', 'retry', 'feedback-submit']),
      input: new Set(['textarea']),
      'keyboard-navigation': new Set(['confirm-to-close']),
    } as const;
    const defaultValid = interaction === 'default'
      && system === 'online'
      && target === undefined
      && (preset === 'idle' || data === 'populated');
    const onlineInteractionTargets = onlineTargets[interaction as keyof typeof onlineTargets];
    const onlineInteractionValid = data === 'maximum-supported'
      && preset === 'idle'
      && system === 'online'
      && onlineInteractionTargets?.has(target ?? '') === true;
    const selectedValid = data === 'maximum-supported'
      && preset === 'idle'
      && interaction === 'selected'
      && ((system === 'online' && target === 'feedback-success')
        || (system === 'offline' && target === 'feedback-failure'));
    const submittingValid = data === 'maximum-supported'
      && preset === 'idle'
      && interaction === 'submitting'
      && system === 'timeout'
      && (target === 'retry-timeout' || target === 'feedback-timeout');
    if (
      stateNames.join(',') !== 'data,interactions,system'
      || variantNames.length !== 1
      || variantNames[0] !== 'preset'
      || !data
      || !visualQaGlobalErrorData.has(data)
      || !preset
      || !visualQaGlobalErrorContentPresets.has(preset)
      || (!defaultValid && !onlineInteractionValid && !selectedValid && !submittingValid)
    ) failClosed();

    const props = buildVisualQaGlobalErrorProps(
      data as VisualQaGlobalErrorData,
      preset as VisualQaGlobalErrorPreset,
      system ?? 'online',
    );
    return {
      props,
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
    };
  },
  'achievement.celebration-overlay': (context) => {
    const achievement = requireStateValueFromMap(context, 'data', achievementPresets);
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== undefined
      && context.interactionTargetId !== 'confirm'
    ) {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { achievement, onClose: () => {} },
      captureSelector: '[data-testid="achievement-celebration-overlay"]',
      surfaceClassName: 'block min-h-11 w-full max-w-[320px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.floating-button': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const className = resolveDeclaredVariant(context, 'placement', {
      'mate-raised': 'right-4 bottom-[calc(var(--mobile-content-safe-bottom)+2.25rem)]',
      regular: 'right-4 bottom-[var(--mobile-content-safe-bottom)]',
    });
    const compactOnMobile = resolveDeclaredVariant(context, 'size', {
      compact: true,
      large: false,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        ariaLabel: '챗봇 열기',
        className,
        compactOnMobile,
        onClick: () => {},
        testId: 'visual-qa-chatbot-floating-button',
      },
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.conversation-panel': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotConversationPanel.tsx#ChatBotConversationPanel') {
      throw new Error('chatbot.conversation-panel only supports ChatBotConversationPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.conversation-panel only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.conversation-panel only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      submitting: 'submitting',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTarget = {
      input: 'input',
      submitting: 'cancel',
      retry: 'rate-limit-retry',
    }[interaction];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.conversation-panel default state does not accept interaction targets');
    }
    if (interaction !== 'default' && context.interactionTargetId !== expectedTarget) {
      throw new Error(`chatbot.conversation-panel expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage = {
      id: 'visual-qa-chat-user',
      text: data === 'long-korean'
        ? '모바일 화면에서도 입력 문장이 컨트롤 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user' as const,
      timestamp,
    };
    const botMessage = {
      id: 'visual-qa-chat-bot',
      serverId: 1,
      text: data === 'long-korean'
        ? '모바일 화면에서도 긴 한국어 답변과 도구 상태가 말풍선과 패널 경계를 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 이 문장은 실제 전송 없이 레이아웃만 검증하기 위한 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot' as const,
      status: 'COMPLETED' as const,
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: data === 'populated',
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const isProcessing = interaction === 'submitting';
    const rateLimitActive = data === 'error-429' || interaction === 'retry';
    const queueStatus = data === 'request-pending'
      ? {
          state: 'queued' as const,
          queuePosition: 2,
          estimatedWaitTime: 8,
          rpmLimit: 10,
        }
      : null;

    return {
      props: {
        messages,
        isLoadingMessages: data === 'loading',
        isTyping: data === 'request-pending' || isProcessing,
        typingText: '답변을 준비하고 있습니다',
        typingLiveText: '답변을 준비하고 있습니다.',
        expandedToolCalls: new Set<number>(),
        copiedIndex: null,
        messagesEndRef: { current: null },
        messagesContainerRef: { current: null },
        inputRef: { current: null },
        inputMessage: interaction === 'input' || isProcessing ? '추가로 확인해줘' : '',
        isProcessing,
        isSendDisabled: isProcessing || rateLimitActive,
        rateLimitActive,
        rateLimitCountdown: 0,
        queueStatus,
        pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
        rateLimitCopy: rateLimitActive
          ? {
              main: '잠시 후 다시 시도해주세요.',
              guide: '입력한 메시지는 안전하게 보관됩니다.',
              buttonBase: '재시도',
            }
          : null,
        setInputMessage: () => {},
        onConversationSubmit: () => {},
        onInputKeyDown: () => {},
        onCopyMessage: () => {},
        onToggleToolCalls: () => {},
        onFavoriteToggle: () => {},
        onCancelStream: () => {},
        onRetrySend: () => {},
        onRestorePendingMessage: () => {},
        onNavigateToPrediction: () => {},
      },
      captureSelector: '[role="log"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.conversation-runtime': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotConversationRuntime.tsx#ChatBotConversationRuntime') {
      throw new Error('chatbot.conversation-runtime only supports ChatBotConversationRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.conversation-runtime only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.conversation-runtime only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      input: 'input',
      submitting: 'submitting',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTarget = {
      input: 'input',
      submitting: 'cancel',
      retry: 'rate-limit-retry',
    }[interaction];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.conversation-runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && context.interactionTargetId !== expectedTarget) {
      throw new Error(`chatbot.conversation-runtime expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage: Message = {
      id: 'visual-qa-runtime-user',
      text: data === 'long-korean'
        ? '모바일 화면에서도 입력 문장이 컨트롤 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user',
      timestamp,
    };
    const botMessage: Message = {
      id: 'visual-qa-runtime-bot',
      serverId: 2,
      text: data === 'long-korean'
        ? '모바일 화면에서도 긴 한국어 답변이 말풍선과 패널 경계를 벗어나지 않아야 합니다. 실제 전송 없이 런타임 연결만 검증하기 위한 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot',
      status: 'COMPLETED',
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: true,
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const isProcessing = interaction === 'submitting';
    const rateLimitActive = data === 'error-429' || interaction === 'retry';
    const queueStatus: ChatQueueStatus | null = data === 'request-pending'
      ? {
          state: 'queued',
          queuePosition: 2,
          estimatedWaitTime: 8,
          rpmLimit: 10,
        }
      : null;

    return {
      props: {
        isPanelOpen: true,
        messages,
        isLoadingMessages: data === 'loading',
        isTyping: data === 'request-pending' || isProcessing,
        isProcessing,
        rateLimitActive,
        rateLimitCountdown: 0,
        rateLimitStage: 1,
        queueStatus,
        pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
        inputMessage: interaction === 'input' || isProcessing ? '추가로 확인해줘' : rateLimitActive ? '다시 확인해줘' : '',
        setInputMessage: () => {},
        messagesEndRef: { current: null },
        messagesContainerRef: { current: null },
        handleSendMessage: async () => {},
        handleRetrySend: async () => {},
        handleRestorePendingMessage: () => {},
        handleCancelStream: () => {},
        handleToggleFavorite: async () => {},
        onRequestClose: () => {},
      },
      captureSelector: '[role="log"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.session': (context) => {
    if (![
      'src/components/chatbot/ChatBotSessionRuntime.tsx#ChatBotSessionRuntime',
      'src/components/chatbot/ChatBotSessionStateRuntime.tsx#ChatBotSessionStateRuntime',
      'src/components/chatbot/ChatBotAuthenticatedPanel.tsx#ChatBotAuthenticatedPanel',
    ].includes(context.componentId)) {
      throw new Error('chatbot.session only supports ChatBotAuthenticatedPanel, ChatBotSessionRuntime, and ChatBotSessionStateRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('chatbot.session only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['tab', 'theme'].includes(key))) {
      throw new Error('chatbot.session only supports tab and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
      'error-429': 'error-429',
      'request-pending': 'request-pending',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    requireStateValue(context, 'permissions', 'user');
    requireStateValue(context, 'system', 'online');
    const tab = resolveDeclaredVariant<'conversation' | 'favorites' | 'history'>(context, 'tab', {
      conversation: 'conversation',
      favorites: 'favorites',
      history: 'history',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const hasSavedItems = data === 'populated' || data === 'long-korean';
    const targetIds = new Set<string>(['close', 'tab-conversation', 'tab-history', 'tab-favorites']);
    if (tab === 'conversation') {
      targetIds.add('conversation-input');
      if (data === 'request-pending') targetIds.add('cancel');
      if (data === 'error-429') targetIds.add('retry');
      if (['populated', 'long-korean'].includes(data)) targetIds.add('send');
    }
    if (tab === 'history') {
      targetIds.add('new-session');
      if (hasSavedItems) {
        targetIds.add('history-session-open');
        targetIds.add('history-session-delete');
      }
    }
    if (tab === 'favorites' && hasSavedItems) {
      targetIds.add('favorite-copy');
      targetIds.add('favorite-reask');
      targetIds.add('favorite-open-session');
    }

    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.session default state does not accept interaction targets');
    }
    if (interaction === 'input' && tab !== 'conversation') {
      throw new Error('chatbot.session input state requires the conversation tab');
    }
    if (interaction !== 'default' && !targetIds.has(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.session expected one of ${Array.from(targetIds).join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const timestamp = new Date('2026-09-19T12:00:00+09:00');
    const userMessage: Message = {
      id: 'visual-qa-session-user',
      text: data === 'long-korean'
        ? '모바일 챗봇 세션에서 긴 한국어 입력이 화면 너비를 넘지 않고 자연스럽게 줄바꿈되는지 확인합니다.'
        : '오늘 경기 흐름 알려줘',
      sender: 'user',
      timestamp,
    };
    const botMessage: Message = {
      id: 'visual-qa-session-bot',
      serverId: 41,
      text: data === 'long-korean'
        ? '모바일 챗봇 세션의 긴 한국어 응답과 탭 전환 상태가 패널 경계를 넘지 않고 자연스럽게 표시되는지 확인하는 로컬 응답입니다.'
        : '최근 경기 흐름을 정리했습니다.',
      sender: 'bot',
      status: 'COMPLETED',
      timestamp: new Date(timestamp.getTime() + 60_000),
      favorite: true,
    };
    const messages = data === 'loading' || data === 'empty'
      ? []
      : data === 'error-429'
        ? [userMessage]
        : [userMessage, botMessage];
    const session: ChatSessionSummary = {
      sessionId: 21,
      title: data === 'long-korean' ? '모바일 화면에서도 길게 표시되는 대화 세션 제목' : '오늘 경기 흐름 정리',
      messageCount: 4,
      latestMessagePreview: data === 'long-korean'
        ? '모바일 화면에서 긴 최근 메시지 미리보기가 카드 안에서 자연스럽게 줄바꿈되는지 확인합니다.'
        : '최근 경기 흐름을 정리했습니다.',
      createdAt: '2026-09-19T10:00:00+09:00',
      updatedAt: '2026-09-19T11:20:00+09:00',
      lastMessageAt: '2026-09-19T11:20:00+09:00',
    };
    const favorite: ChatFavoriteItem = {
      messageId: 301,
      sessionId: session.sessionId,
      sessionTitle: session.title,
      content: botMessage.text,
      prompt: '오늘 경기 흐름 알려줘',
      favoritedAt: '2026-09-19T11:30:00+09:00',
      messageCreatedAt: '2026-09-19T11:20:00+09:00',
    };
    const sessions = hasSavedItems ? [session] : [];
    const favorites = hasSavedItems ? [favorite] : [];
    const isProcessing = data === 'request-pending';
    const rateLimitActive = data === 'error-429';
    const queueStatus: ChatQueueStatus | null = isProcessing
      ? { state: 'queued', queuePosition: 2, estimatedWaitTime: 8, rpmLimit: 10 }
      : null;
    const inputValue = data === 'error-429'
      ? '다시 확인해줘'
      : data === 'request-pending'
        ? '응답을 기다리는 중'
        : data === 'empty'
          ? ''
          : '오늘 경기 흐름 알려줘';
    const eventValue = context.interactionTargetId ?? 'interaction';

    return {
      props: {
        isOpen: true,
        isClosing: false,
        isMobile: false,
        onRequestClose: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'close' }),
        visualQaStateOverride: {
          activeTab: tab,
          currentSessionId: hasSavedItems ? session.sessionId : null,
          currentSessionTitle: hasSavedItems ? session.title : '새 대화',
          messages,
          inputMessage: inputValue,
          isTyping: isProcessing,
          isProcessing,
          rateLimitActive,
          rateLimitCountdown: 0,
          rateLimitStage: 1,
          queueStatus,
          pendingMessage: rateLimitActive ? '다시 확인해줘' : '',
          isLoadingMessages: data === 'loading',
          sessionListVersion: 1,
          favoritesVersion: 1,
          hasOpenedHistoryTab: tab === 'history',
          hasOpenedFavoritesTab: tab === 'favorites',
          handleSendMessage: (event: FormEvent) => {
            event.preventDefault();
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: eventValue });
          },
          handleRetrySend: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'retry' }),
          handleRestorePendingMessage: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'restore-pending' }),
          handleCancelStream: () => emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'cancel' }),
          handleCreateNewSession: () => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'new-session' });
            return session;
          },
          handleSelectSession: (sessionId: number) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'open-session', sessionId });
          },
          handleDeleteSession: (sessionId: number) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'delete-session', sessionId });
            return true;
          },
          handleToggleFavorite: async () => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'favorite-toggle' });
          },
          handleUseFavoritePrompt: (selectedFavorite: ChatFavoriteItem) => {
            emitVisualQaInteraction(CHATBOT_SESSION_INTERACTION_EVENT, { value: 'favorite-reask', messageId: selectedFavorite.messageId });
          },
          historyStateOverride: {
            sessions,
            isLoadingSessions: data === 'loading',
          },
          favoritesStateOverride: {
            favorites,
            isLoadingFavorites: data === 'loading',
          },
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: CHATBOT_SESSION_INTERACTION_EVENT,
        testId: 'visual-qa-chatbot-session-interaction',
      }),
      captureSelector: '[data-testid="chatbot-session-state"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-chatbot-session@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'chatbot.wrapper': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBot.tsx#ChatBot') {
      throw new Error('chatbot.wrapper only supports ChatBot');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.wrapper only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'visibility'].includes(key))) {
      throw new Error('chatbot.wrapper only supports theme and visibility variants');
    }
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValue(context, 'permissions', 'anonymous');
    requireStateValue(context, 'interactions', 'default');
    const visibility = resolveDeclaredVariant<'closed' | 'open'>(context, 'visibility', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        autoOpen: visibility === 'open',
        onClosed: () => {},
      },
      captureSelector: visibility === 'open'
        ? '[data-testid="chatbot-panel"]'
        : '[data-testid="chatbot-launcher"]',
      initialPathname: '/home',
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'coach-analysis.dialog': (context) => resolveCoachAnalysisDialogAdapter(context),
  'coach-analysis.result-runtime': (context) => resolveCoachAnalysisResultRuntimeAdapter(context),
  'coach-briefing': (context) => {
    if (context.componentId !== COACH_BRIEFING_COMPONENT_ID) {
      throw new Error('coach-briefing only supports CoachBriefing');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('coach-briefing only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('coach-briefing only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    requireStateValue(context, 'interactions', 'default');
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });

    const game = data === 'empty'
      ? null
      : {
        gameId: `visual-qa-coach-briefing-${data}`,
        gameDate: '2099-05-01',
        homeTeam: 'LG',
        awayTeam: 'KT',
        stadium: data === 'long-korean'
          ? '서울특별시 종합운동장 야구장 공식 경기 브리핑 문구 줄바꿈 확인용 긴 구장 이름'
          : data === 'unbroken-token'
            ? `STADIUM_${'UNBROKEN'.repeat(24)}`
            : '잠실야구장',
        startTime: '18:30',
        homeScore: data === 'maximum-supported' ? 999999999 : null,
        awayScore: data === 'maximum-supported' ? 888888888 : null,
        gameStatus: 'SCHEDULED',
        seasonId: 2099,
        leagueType: 'REGULAR',
        winProbability: data === 'maximum-supported' ? { home: 99, away: 1 } : undefined,
      } satisfies PredictionGame;

    return {
      props: {
        game,
        gameDetail: game
          ? {
            gameId: game.gameId,
            gameDate: game.gameDate,
            homeTeam: game.homeTeam,
            awayTeam: game.awayTeam,
            homeScore: game.homeScore,
            awayScore: game.awayScore,
            gameStatus: game.gameStatus,
          }
          : null,
        seasonContext: game
          ? {
            home: { rank: 1, gamesBehind: 0, remainingGames: 12 },
            away: { rank: 4, gamesBehind: 3.5, remainingGames: 12 },
            canCallAI: false,
          }
          : undefined,
        isPastGame: false,
        isFutureGame: true,
        isLoggedIn: permission === 'user',
        isAuthLoading: system === 'loading',
        autoEnabled: false,
        requestMode: 'manual_detail',
        analysisType: 'game_preview',
        forceManual: true,
      },
      captureSelector: '[data-testid="coach-briefing-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
  'common.confirm-dialog-provider': (context) => resolveConfirmDialogProviderAdapter(context),
  'common.confirm-dialog-renderer': (context) => resolveConfirmDialogRendererAdapter(context),
  'common.error-modal-provider': (context) => resolveErrorModalProviderAdapter(context),
  'repost.modal': (context) => {
    if (context.componentId !== 'src/components/common/RepostModal.tsx#RepostModal') {
      throw new Error('repost.modal only supports RepostModal');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('repost.modal only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'theme'].includes(key))) {
      throw new Error('repost.modal only supports mode and theme variants');
    }

    requireStateValue(context, 'data', 'single');
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const mode = resolveDeclaredVariant<'available' | 'blocked-repost' | 'owned-repost' | 'reposted' | 'self-post'>(
      context,
      'mode',
      {
        available: 'available',
        'blocked-repost': 'blocked-repost',
        'owned-repost': 'owned-repost',
        reposted: 'reposted',
        'self-post': 'self-post',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetIds = mode === 'available' || mode === 'reposted'
      ? ['close', 'quote', 'simple']
      : mode === 'owned-repost'
        ? ['cancel-repost', 'close']
        : ['close'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('repost.modal default state does not accept interaction targets');
    }
    if (interaction === 'click' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`repost.modal expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const isRepostTarget = mode === 'blocked-repost' || mode === 'owned-repost';
    const isOwner = mode === 'owned-repost' || mode === 'self-post';
    const authorHandle = mode === 'self-post' ? '@visual-qa-user' : '@visual-qa-fan';
    const post: CheerPost = {
      id: 904,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: mode === 'self-post' ? '비주얼 QA 사용자' : '응원석 사용자',
      authorId: mode === 'self-post' ? 900020 : 902,
      authorHandle,
      authorTeamId: 'lg',
      content: '리포스트 정책과 모바일 조작 영역을 검증하는 로컬 fixture입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 12,
      commentCount: 3,
      bookmarkCount: 2,
      repostCount: 1,
      views: 42,
      isHot: false,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner,
      repostedByMe: mode === 'reposted',
      imageUrls: [],
      repostOfId: isRepostTarget ? 903 : undefined,
      repostType: isRepostTarget ? 'SIMPLE' : undefined,
      originalPost: isRepostTarget
        ? {
            id: 903,
            teamId: 'lg',
            teamColor: '#2b8a6e',
            postType: 'NORMAL',
            content: '원문 리포스트 대상입니다.',
            author: '원문 작성자',
            authorHandle: '@visual-qa-original',
            createdAt: '2026-09-19T02:50:00.000Z',
            imageUrls: [],
            deleted: false,
          }
        : undefined,
    };

    return {
      props: {
        isOpen: true,
        isOwner,
        isRepostedByMe: mode === 'reposted',
        onCancelRepost: mode === 'owned-repost'
          ? () => emitVisualQaInteraction(REPOST_MODAL_INTERACTION_EVENT, { value: 'cancel-repost' })
          : undefined,
        onClose: () => emitVisualQaInteraction(REPOST_MODAL_INTERACTION_EVENT, { value: 'close' }),
        onQuoteRepost: () => emitVisualQaInteraction(REPOST_MODAL_INTERACTION_EVENT, { value: 'quote' }),
        onSimpleRepost: () => emitVisualQaInteraction(REPOST_MODAL_INTERACTION_EVENT, { value: 'simple' }),
        post,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: REPOST_MODAL_INTERACTION_EVENT,
        testId: 'visual-qa-repost-modal-interaction',
      }),
      captureSelector: '[data-testid="repost-modal-content"]',
      harnessAuthState: permission === 'user'
        ? {
            user: {
              email: 'visual-qa-repost@example.com',
              handle: '@visual-qa-user',
              id: 900020,
              name: '비주얼 QA 사용자',
              role: 'ROLE_USER',
            },
          }
        : undefined,
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'report.modal': (context) => {
    if (context.componentId !== 'src/components/common/ReportModal.tsx#ReportModal') {
      throw new Error('report.modal only supports ReportModal');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('report.modal only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['reason', 'theme'].includes(key))) {
      throw new Error('report.modal only supports reason and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: {
        description: '',
        evidenceUrl: '',
        license: '',
        ownerContact: '',
        requestedAction: '',
        sourceUrl: '',
      },
      'long-korean': {
        description: '모바일 화면에서 신고 사유와 권리 정보를 확인할 수 있도록 긴 한국어 설명이 안전하게 줄바꿈되는지 확인합니다.'.repeat(3),
        evidenceUrl: 'https://example.com/evidence/visual-qa-long-korean',
        license: 'CC BY 4.0 및 권리자 확인이 필요한 긴 라이선스 설명입니다.',
        ownerContact: 'visual-qa-owner@example.com',
        requestedAction: 'TAKE_DOWN 및 원문 출처 확인 요청',
        sourceUrl: 'https://example.com/source/visual-qa-long-korean',
      },
      single: {
        description: '모바일 신고 폼의 선택 입력을 확인합니다.',
        evidenceUrl: 'https://example.com/evidence/visual-qa',
        license: 'CC BY 4.0',
        ownerContact: 'visual-qa@example.com',
        requestedAction: 'TAKE_DOWN',
        sourceUrl: 'https://example.com/source/visual-qa',
      },
      'unbroken-token': {
        description: `REPORT-DESCRIPTION-${'X'.repeat(260)}`,
        evidenceUrl: `https://example.com/${'E'.repeat(180)}`,
        license: `LICENSE-${'L'.repeat(180)}`,
        ownerContact: `OWNER-${'O'.repeat(180)}`,
        requestedAction: `ACTION-${'A'.repeat(180)}`,
        sourceUrl: `https://example.com/${'S'.repeat(180)}`,
      },
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
      submitting: 'submitting',
    });
    const reason = resolveDeclaredVariant<'ADVERTISEMENT' | 'COPYRIGHT_INFRINGEMENT' | 'OTHER' | 'SPAM'>(
      context,
      'reason',
      {
        advertisement: 'ADVERTISEMENT',
        copyright: 'COPYRIGHT_INFRINGEMENT',
        other: 'OTHER',
        spam: 'SPAM',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetIds = interaction === 'input'
      ? ['description', 'evidence-url', 'license', 'owner-contact', 'requested-action', 'source-url']
      : interaction === 'focus-visible'
        ? ['cancel', 'description', 'submit']
        : ['cancel', 'reason-copyright', 'right-evidence', 'submit'];
    if (interaction === 'default' || interaction === 'submitting') {
      if (context.interactionTargetId !== undefined) {
        throw new Error(`report.modal ${interaction} state does not accept interaction targets`);
      }
    } else if (!targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`report.modal expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    return {
      props: {
        isOpen: true,
        onClose: () => emitVisualQaInteraction(REPORT_MODAL_INTERACTION_EVENT, { value: 'close' }),
        postId: 904,
        visualQaStateOverride: {
          ...data,
          hasRightEvidence: false,
          onSubmit: interaction === 'click' && context.interactionTargetId === 'submit'
            ? () => emitVisualQaInteraction(REPORT_MODAL_INTERACTION_EVENT, { value: 'submit' })
            : undefined,
          reason,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: REPORT_MODAL_INTERACTION_EVENT,
        testId: 'visual-qa-report-modal-interaction',
      }),
      captureSelector: '[data-testid="report-modal"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-report@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[425px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'quote-repost.editor': (context) => {
    if (context.componentId !== 'src/components/cheer/QuoteRepostEditor.tsx#QuoteRepostEditor') {
      throw new Error('quote-repost.editor only supports QuoteRepostEditor');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('quote-repost.editor only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'transport'].includes(key))) {
      throw new Error('quote-repost.editor only supports theme and transport variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      empty: '',
      'long-korean': '모바일 인용 리포스트 입력 영역에서 긴 한국어 의견이 자연스럽게 줄바꿈되고 원문 카드와 겹치지 않는지 확인합니다.'.repeat(3),
      'maximum-supported': 'Q'.repeat(500),
      single: '인용 리포스트 의견을 확인합니다.',
      'unbroken-token': `QUOTE-${'X'.repeat(520)}`,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    requireStateValue(context, 'permissions', 'user');
    requireStateValue(context, 'system', 'online');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const transport = resolveDeclaredVariant<'pending' | 'ready'>(context, 'transport', {
      pending: 'pending',
      ready: 'ready',
    });

    if (transport === 'pending' && interaction !== 'default') {
      throw new Error(`quote-repost.editor pending state only supports default interaction, received ${interaction}`);
    }
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('quote-repost.editor default state does not accept interaction targets');
    }
    if (interaction === 'input' && data !== '') {
      throw new Error('quote-repost.editor input state requires empty data');
    }
    const targetIds = interaction === 'input'
      ? ['content']
      : interaction === 'focus-visible'
        ? data === '' ? ['cancel', 'content'] : ['cancel', 'content', 'submit']
        : data === '' ? ['cancel'] : ['cancel', 'submit'];
    if (interaction !== 'default' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`quote-repost.editor expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const post: CheerPost = {
      id: 905,
      teamId: 'lg',
      team: 'LG 트윈스',
      postType: 'NORMAL',
      author: '응원석 사용자',
      authorId: 902,
      authorHandle: '@visual-qa-original',
      authorTeamId: 'lg',
      content: '인용 리포스트 원문 카드의 모바일 줄바꿈과 여백을 확인하는 로컬 fixture입니다.',
      timeAgo: '방금 전',
      teamColor: '#2b8a6e',
      likeCount: 12,
      commentCount: 3,
      bookmarkCount: 2,
      repostCount: 1,
      views: 42,
      isHot: false,
      createdAt: '2026-09-19T03:00:00.000Z',
      updatedAt: '2026-09-19T03:00:00.000Z',
      liked: false,
      bookmarked: false,
      isOwner: false,
      repostedByMe: false,
      imageUrls: [],
    };

    return {
      props: {
        isOpen: true,
        onClose: () => emitVisualQaInteraction(QUOTE_REPOST_EDITOR_INTERACTION_EVENT, { value: 'close' }),
        post,
        visualQaStateOverride: {
          content: data,
          isSubmitting: transport === 'pending',
          onConfirmClose: interaction === 'click' && context.interactionTargetId === 'cancel'
            ? () => true
            : undefined,
          onSubmit: interaction === 'click' && context.interactionTargetId === 'submit'
            ? () => emitVisualQaInteraction(QUOTE_REPOST_EDITOR_INTERACTION_EVENT, { value: 'submit' })
            : undefined,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: QUOTE_REPOST_EDITOR_INTERACTION_EVENT,
        testId: 'visual-qa-quote-repost-editor-interaction',
      }),
      captureSelector: '[data-testid="quote-repost-editor"]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-quote@example.com',
          handle: '@visual-qa-user',
          id: 900020,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'seat-view.gallery': (context) => {
    if (context.componentId !== 'src/components/diary/SeatViewGallery.tsx#SeatViewGallery') {
      throw new Error('seat-view.gallery only supports SeatViewGallery');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'permissions', 'system'].includes(key))) {
      throw new Error('seat-view.gallery only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['compact', 'presentation', 'theme'].includes(key))) {
      throw new Error('seat-view.gallery only supports compact, presentation, and theme variants');
    }

    const data = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'long-korean': 'long-korean',
      loading: 'loading',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      click: 'click',
      default: 'default',
      'focus-visible': 'focus-visible',
    });
    requireStateValue(context, 'permissions', 'anonymous');
    requireStateValue(context, 'system', 'online');
    const compact = resolveDeclaredVariant<'compact' | 'expanded'>(context, 'compact', {
      compact: 'compact',
      expanded: 'expanded',
    });
    const presentation = resolveDeclaredVariant<'gallery' | 'lightbox'>(context, 'presentation', {
      gallery: 'gallery',
      lightbox: 'lightbox',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const hasPhotos = data !== 'empty' && data !== 'loading';
    if (!hasPhotos && presentation === 'lightbox') {
      throw new Error(`seat-view.gallery does not support presentation=lightbox for data=${data}`);
    }
    if (data === 'loading' && interaction !== 'default') {
      throw new Error(`seat-view.gallery loading state only supports default interaction, received ${interaction}`);
    }

    const photos: SeatViewPhoto[] = data === 'loading' || data === 'empty'
      ? []
      : Array.from({ length: data === 'single' || data === 'broken-image' ? 1 : data === 'long-korean' ? 3 : 9 }, (_, index) => ({
          block: data === 'unbroken-token' ? `BLOCK-${'X'.repeat(80)}` : `${index + 1}구역`,
          diaryDate: `2026-09-${String(10 + index).padStart(2, '0')}`,
          photoUrl: data === 'broken-image'
            ? 'data:image/png;base64,bm90LXZhbGlk'
            : `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480'%3E%3Crect width='640' height='480' fill='%232b5f4f'/%3E%3Ccircle cx='${160 + index * 32}' cy='240' r='90' fill='%23d8b36a'/%3C/svg%3E`,
          section: data === 'long-korean'
            ? '모바일 화면에서 자연스럽게 줄바꿈되는 매우 긴 시야 구역 이름'
            : data === 'unbroken-token'
              ? `SECTION-${'S'.repeat(120)}`
              : `시야 ${index + 1}`,
          stadium: 'JAMSIL',
        }));
    const initialLightboxPhoto = presentation === 'lightbox' ? photos[0] ?? null : null;
    const targetIds = data === 'empty'
      ? ['share']
      : presentation === 'lightbox'
        ? ['close']
        : ['photo-0'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('seat-view.gallery default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !targetIds.includes(context.interactionTargetId ?? '')) {
      throw new Error(`seat-view.gallery expected one of ${targetIds.join(', ')}, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    return {
      props: {
        compact: compact === 'compact',
        section: '시야 1',
        sectionAliases: ['시야 1'],
        stadium: 'JAMSIL',
        visualQaStateOverride: {
          isLoading: data === 'loading',
          lightboxPhoto: initialLightboxPhoto,
          photos,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: SEAT_VIEW_GALLERY_INTERACTION_EVENT,
        testId: 'visual-qa-seat-view-gallery-interaction',
      }),
      captureSelector: '[data-testid="seat-view-gallery"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'embedded-post': (context) => {
    if (context.componentId !== 'src/components/cheer/EmbeddedPost.tsx#EmbeddedPost') {
      throw new Error('embedded-post only supports EmbeddedPost');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('embedded-post only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['post', 'variant', 'theme'].includes(key))) {
      throw new Error('embedded-post only supports post, variant, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const postState = resolveDeclaredVariant<'active' | 'deleted'>(context, 'post', {
      active: 'active',
      deleted: 'deleted',
    });
    const linkedContentVariant = resolveDeclaredVariant<'compact' | 'detail'>(context, 'variant', {
      compact: 'compact',
      detail: 'detail',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('embedded-post default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'embedded-post') {
      throw new Error(`embedded-post expected embedded-post target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && postState === 'deleted') {
      throw new Error('embedded-post click target requires an active post');
    }
    const content = data === 'empty'
      ? ''
      : data === 'long-korean'
        ? '모바일 상세 화면에서도 인용된 원문의 긴 한국어 문장이 카드와 작성자 영역을 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
        : data === 'maximum-supported'
          ? '최대 지원 길이의 임베디드 게시글 미리보기 '.repeat(24)
          : data === 'unbroken-token'
            ? `EMBEDDED-POST-${'UNBROKEN'.repeat(24)}`
            : '인용된 원문을 상세 화면에서 확인합니다.';
    const postType: EmbeddedPost['postType'] = data === 'long-korean'
      ? 'CHECKIN'
      : data === 'unbroken-token'
        ? 'RECRUITMENT'
        : data === 'maximum-supported'
          ? 'NOTICE'
          : 'NORMAL';
    const post: EmbeddedPost = {
      id: 902,
      teamId: 'LG',
      teamColor: '#2d5f4f',
      postType,
      content,
      author: data === 'long-korean' ? '모바일 정합성 검증 응원단' : '응원석 사용자',
      authorHandle: '@visual-qa-fan',
      createdAt: '2026-09-19T03:00:00.000Z',
      imageUrls: [],
      deleted: postState === 'deleted',
      likeCount: 12,
      commentCount: 3,
      repostCount: 2,
    };
    const interactive = interaction === 'click' && postState === 'active';
    return {
      props: {
        linkedContentVariant,
        onClick: interactive
          ? () => emitVisualQaInteraction(EMBEDDED_POST_INTERACTION_EVENT, { value: 'embedded-post-clicked' })
          : undefined,
        post,
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: EMBEDDED_POST_INTERACTION_EVENT,
        testId: 'visual-qa-embedded-post-interaction',
      }),
      captureSelector: postState === 'active' ? '[data-testid="cheer-embedded-post"]' : undefined,
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'chatbot.favorites-tab': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotFavoritesTab.tsx#ChatBotFavoritesTab') {
      throw new Error('chatbot.favorites-tab only supports ChatBotFavoritesTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.favorites-tab only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.favorites-tab only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.favorites-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && !['copy', 'reask', 'open-session'].includes(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.favorites-tab expected a favorite action target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const favorite: ChatFavoriteItem = {
      messageId: 301,
      sessionId: 21,
      sessionTitle: data === 'long-korean' ? '모바일 화면에서 길게 표시되는 저장 대화 제목' : '오늘 경기 흐름 정리',
      content: data === 'long-korean'
        ? '모바일 화면에서도 저장한 답변의 긴 한국어 문장이 카드와 버튼 영역을 벗어나지 않고 자연스럽게 줄바꿈되어야 합니다. 실제 API를 호출하지 않는 로컬 Visual QA fixture입니다.'
        : '최근 경기 흐름을 정리한 로컬 즐겨찾기 답변입니다.',
      prompt: data === 'long-korean' ? '모바일 화면에서 저장 답변을 안전하게 확인하는 방법' : '오늘 경기 흐름 알려줘',
      favoritedAt: '2026-09-19T11:30:00+09:00',
      messageCreatedAt: '2026-09-19T11:20:00+09:00',
    };
    const favorites = data === 'populated' || data === 'long-korean' ? [favorite] : [];
    return {
      props: {
        refreshKey: 1,
        onCopyMessage: () => {},
        onReaskFavorite: () => {},
        onOpenFavoriteSession: () => {},
        visualQaStateOverride: {
          favorites,
          isLoadingFavorites: data === 'loading',
        },
      },
      captureSelector: '[data-testid="chatbot-favorites-tab"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'chatbot.history-tab': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotHistoryTab.tsx#ChatBotHistoryTab') {
      throw new Error('chatbot.history-tab only supports ChatBotHistoryTab');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.history-tab only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('chatbot.history-tab only supports the theme variant');
    }

    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      empty: 'empty',
      populated: 'populated',
      'long-korean': 'long-korean',
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.history-tab default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'new-session') {
      throw new Error(`chatbot.history-tab expected new-session target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    const session: ChatSessionSummary = {
      sessionId: 21,
      title: data === 'long-korean' ? '모바일 화면에서도 길게 표시되는 대화 세션 제목' : '오늘 경기 흐름 정리',
      messageCount: 4,
      latestMessagePreview: data === 'long-korean'
        ? '모바일 화면에서 긴 최근 메시지 미리보기가 카드 안에서 자연스럽게 줄바꿈되는지 확인합니다.'
        : '최근 경기 흐름을 정리했습니다.',
      createdAt: '2026-09-19T10:00:00+09:00',
      updatedAt: '2026-09-19T11:20:00+09:00',
      lastMessageAt: '2026-09-19T11:20:00+09:00',
    };
    const sessions = data === 'populated' || data === 'long-korean' ? [session] : [];
    return {
      props: {
        currentSessionId: data === 'populated' ? session.sessionId : null,
        refreshKey: 1,
        onCreateNewSession: async () => null,
        onOpenSession: () => {},
        onDeleteSession: () => false,
        visualQaStateOverride: {
          sessions,
          isLoadingSessions: data === 'loading',
        },
      },
      captureSelector: '[data-testid="chatbot-history-tab"]',
      surfaceClassName: 'flex min-h-[844px] w-full max-w-[720px] overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'chatbot.runtime': (context) => {
    if (context.componentId !== 'src/components/chatbot/ChatBotRuntime.tsx#ChatBotRuntime') {
      throw new Error('chatbot.runtime only supports ChatBotRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('chatbot.runtime only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['theme', 'visibility'].includes(key))) {
      throw new Error('chatbot.runtime only supports theme and visibility variants');
    }

    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      cta: 'cta',
    });
    const visibility = resolveDeclaredVariant<'closed' | 'open'>(context, 'visibility', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const expectedTargets = interaction === 'cta'
      ? [visibility === 'open' ? 'login-cta' : 'launcher']
      : [visibility === 'open' ? 'close' : 'launcher'];
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('chatbot.runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && !expectedTargets.includes(context.interactionTargetId ?? '')) {
      throw new Error(`chatbot.runtime expected ${expectedTargets.join(' or ')} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }

    return {
      props: {
        autoOpen: visibility === 'open',
        onClosed: () => {},
      },
      captureSelector: visibility === 'open'
        ? '[data-testid="chatbot-panel"]'
        : '[data-testid="chatbot-launcher"]',
      initialPathname: '/home',
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'navbar.notification-controls': (context) => {
    const unreadCountOverride = requireStateValueFromMap(context, 'data', {
      negative: -1,
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== undefined
      && context.interactionTargetId !== 'trigger'
    ) {
      throw new Error(`지원하지 않는 Visual QA notification trigger target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const openOverride = resolveDeclaredVariant(context, 'disclosure', {
      closed: false,
      open: true,
    });
    const panelProps = resolveDeclaredVariant(context, 'panel', {
      'resolved-empty': {
        notificationPanelPropsOverride: {
          browserPermissionOverride: 'granted',
          isLoggedInOverride: true,
          notificationsOverride: visualQaNotificationData.empty,
          nowOverride: visualQaNotificationNow,
        },
      },
      'resolved-long-korean': {
        notificationPanelPropsOverride: {
          browserPermissionOverride: 'default',
          isLoggedInOverride: true,
          notificationsOverride: visualQaNotificationData['long-korean'],
          nowOverride: visualQaNotificationNow,
        },
      },
      loading: {
        panelContentOverride: createElement(
          'div',
          {
            className: 'flex min-h-[300px] items-center justify-center px-4 text-center text-body text-muted-foreground',
            'data-testid': 'navbar-notification-panel-fallback',
          },
          '알림을 불러오는 중...',
        ),
      },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        buttonClassName: 'rounded-full bg-muted text-foreground',
        onOpenChangeOverride: () => {},
        openOverride,
        ...panelProps,
        unreadCountOverride,
      },
      captureSelector: openOverride
        ? '[data-testid="navbar-notification-popover"]'
        : '[data-testid="navbar-notification-trigger"]',
      surfaceClassName: 'relative flex min-h-[720px] w-[320px] max-w-none items-start justify-end overflow-hidden bg-background p-4 shadow-none',
      theme,
    };
  },
  'navbar.shell': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '모바일 내비게이션 계정 카드에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `NAVBAR-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-navbar-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: { isLoggedIn: false, userRole: undefined },
      user: { isLoggedIn: true, userRole: 'ROLE_USER' },
      admin: { isLoggedIn: true, userRole: 'ROLE_ADMIN' },
      'super-admin': { isLoggedIn: true, userRole: 'ROLE_SUPER_ADMIN' },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const shell = resolveDeclaredVariant(context, 'shell', {
      authenticated: 'authenticated',
      public: 'public',
    });
    const menu = resolveDeclaredVariant(context, 'menu', {
      closed: 'closed',
      entering: 'entering',
      exiting: 'exiting',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': 'cheer-deferred',
      mate: 'mate',
      prediction: 'prediction',
      regular: 'regular',
      stadium: 'stadium',
    });
    const unreadValues = {
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    };
    const chatUnreadCount = resolveDeclaredVariant(context, 'chat-unread', unreadValues);
    const dmUnreadCount = resolveDeclaredVariant(context, 'dm-unread', unreadValues);
    const scroll = resolveDeclaredVariant(context, 'scroll', {
      scrolled: { compactProgress: 1, fastCompactProgress: 1, shrinkProgress: 1 },
      top: { compactProgress: 0, fastCompactProgress: 0, shrinkProgress: 0 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const menuState = {
      closed: {
        isMenuOpen: false,
        isMobileMenuMounted: false,
        isMobileMenuVisible: false,
      },
      entering: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      exiting: {
        isMenuOpen: false,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      open: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: true,
      },
    }[menu];
    const isTransition = menu === 'entering' || menu === 'exiting';
    const dataIsVisible = permission.isLoggedIn && menu === 'open';
    const chatUnreadIsVisible = shell === 'authenticated'
      && permission.isLoggedIn
      && (menu === 'open' || (menu === 'closed' && route !== 'cheer-deferred'));
    const dmUnreadIsVisible = shell === 'authenticated'
      && permission.isLoggedIn
      && menu === 'closed';
    const interactionIsCanonical = interaction === 'default' || (
      context.states.data === 'single'
      && chatUnreadCount === 0
      && dmUnreadCount === 0
      && !isTransition
      && context.variants.scroll === 'top'
    );
    const transitionIsCanonical = !isTransition || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && shell === 'authenticated'
      && route === 'regular'
      && chatUnreadCount === 0
      && dmUnreadCount === 0
      && context.variants.scroll === 'top'
    );
    if (
      (!dataIsVisible && context.states.data !== 'single')
      || (!chatUnreadIsVisible && chatUnreadCount !== 0)
      || (!dmUnreadIsVisible && dmUnreadCount !== 0)
      || !interactionIsCanonical
      || !transitionIsCanonical
    ) {
      throw new Error(
        `지원하지 않는 Visual QA navbar state: ${context.states.data}:${context.states.permissions}:${interaction}:${shell}:${menu}:${route}:${context.variants['chat-unread']}:${context.variants['dm-unread']}:${context.variants.scroll}`,
      );
    }
    const pathname = route === 'cheer-deferred'
      ? '/cheer'
      : route === 'mate'
        ? '/mate'
        : route === 'prediction'
          ? '/prediction'
          : route === 'stadium'
            ? '/stadium'
            : '/mypage';
    return {
      props: {
        authenticatedShell: shell === 'authenticated',
        visualQaStateOverride: {
          chatUnreadCount,
          compactProgress: scroll.compactProgress,
          dmUnreadCount,
          fastCompactProgress: scroll.fastCompactProgress,
          isDesktop: false,
          isLoggedIn: permission.isLoggedIn,
          ...menuState,
          notificationUnreadCount: shell === 'authenticated' ? 100 : 0,
          shrinkProgress: scroll.shrinkProgress,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
          viewportFitProgress: 1,
        },
      },
      initialPathname: pathname,
      surfaceClassName: 'fixed inset-0 z-[100] block h-[844px] min-h-[844px] w-[320px] max-w-none overflow-hidden rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.shell': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 모바일 내비게이션 계정 카드에서도 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-NAVBAR-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-navbar-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: {
        isLoggedIn: false,
        userRole: undefined,
      },
      user: {
        isLoggedIn: true,
        userRole: 'ROLE_USER',
      },
      admin: {
        isLoggedIn: true,
        userRole: 'ROLE_ADMIN',
      },
      'super-admin': {
        isLoggedIn: true,
        userRole: 'ROLE_SUPER_ADMIN',
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const menu = resolveDeclaredVariant(context, 'menu', {
      closed: 'closed',
      entering: 'entering',
      exiting: 'exiting',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': 'cheer-deferred',
      home: 'home',
      mate: 'mate',
      prediction: 'prediction',
      'public-standard': 'public-standard',
      stadium: 'stadium',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const unreadValues = {
      zero: 0,
      single: 1,
      'boundary-maximum': 99,
      overflow: 100,
      'maximum-supported': Number.MAX_SAFE_INTEGER,
    };
    const dmUnreadCount = resolveDeclaredVariant(context, 'dm-unread', unreadValues);
    const notificationUnreadCount = resolveDeclaredVariant(
      context,
      'notification-unread',
      unreadValues,
    );
    const scroll = resolveDeclaredVariant(context, 'scroll', {
      scrolled: { compactProgress: 1, fastCompactProgress: 1, shrinkProgress: 1 },
      top: { compactProgress: 0, fastCompactProgress: 0, shrinkProgress: 0 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const menuState = {
      closed: {
        isMenuOpen: false,
        isMobileMenuMounted: false,
        isMobileMenuVisible: false,
      },
      entering: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      exiting: {
        isMenuOpen: false,
        isMobileMenuMounted: true,
        isMobileMenuVisible: false,
      },
      open: {
        isMenuOpen: true,
        isMobileMenuMounted: true,
        isMobileMenuVisible: true,
      },
    }[menu];
    const isTransition = menu === 'entering' || menu === 'exiting';
    const isLoggedInPermission = permission.isLoggedIn;
    const dataIsVisible = isLoggedInPermission && menu === 'open';
    const unreadIsVisible = isLoggedInPermission && menu === 'closed';
    const interactionIsCanonical = interaction === 'default' || (
      context.states.data === 'single'
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
      && !isTransition
      && context.variants.scroll === 'top'
    );
    const transitionIsCanonical = !isTransition || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && route === 'home'
      && !isAuthBootstrapPending
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
      && context.variants.scroll === 'top'
    );
    const scrolledIsCanonical = context.variants.scroll !== 'scrolled' || (
      context.states.data === 'single'
      && context.states.permissions === 'anonymous'
      && interaction === 'default'
      && menu === 'closed'
      && route === 'home'
      && !isAuthBootstrapPending
      && dmUnreadCount === 0
      && notificationUnreadCount === 0
    );
    if (
      (!dataIsVisible && context.states.data !== 'single')
      || (!unreadIsVisible && dmUnreadCount !== 0)
      || (!unreadIsVisible && notificationUnreadCount !== 0)
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || !interactionIsCanonical
      || !transitionIsCanonical
      || !scrolledIsCanonical
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public navbar state: ${context.states.data}:${context.states.permissions}:${interaction}:${menu}:${route}:${context.variants.auth}:${context.variants['notification-unread']}:${context.variants['dm-unread']}:${context.variants.scroll}`,
      );
    }
    const pathname = route === 'cheer-deferred'
      ? '/cheer'
      : route === 'home'
        ? '/home'
        : route === 'mate'
          ? '/mate'
          : route === 'prediction'
            ? '/prediction'
            : route === 'stadium'
              ? '/stadium'
              : '/terms';
    return {
      props: {
        visualQaStateOverride: {
          compactProgress: scroll.compactProgress,
          dmUnreadCount,
          fastCompactProgress: scroll.fastCompactProgress,
          isAuthBootstrapPending,
          isDesktop: false,
          isLoggedIn: permission.isLoggedIn,
          ...menuState,
          notificationUnreadCount,
          shrinkProgress: scroll.shrinkProgress,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
          viewportFitProgress: 1,
        },
      },
      captureSelector: menu === 'closed' ? undefined : '.mobile-menu-layer',
      initialPathname: pathname,
      surfaceClassName: 'fixed inset-0 z-[100] block h-[844px] min-h-[844px] w-[320px] max-w-none overflow-hidden rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.desktop-auth-controls': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 데스크톱 인증 컨트롤에서 말줄임되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-DESKTOP-AUTH-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-desktop-auth-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: { isLoggedIn: false, userRole: undefined },
      user: { isLoggedIn: true, userRole: 'ROLE_USER' },
      admin: { isLoggedIn: true, userRole: 'ROLE_ADMIN' },
      'super-admin': { isLoggedIn: true, userRole: 'ROLE_SUPER_ADMIN' },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const compactProgress = resolveDeclaredVariant(context, 'compact', {
      expanded: 0,
      compact: 1,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const allowedTargets = permission.isLoggedIn
      ? new Set([
          'profile',
          ...(permission.userRole === 'ROLE_USER' ? [] : ['admin']),
          'logout',
        ])
      : new Set(isAuthBootstrapPending ? [] : ['login']);
    if (
      (!permission.isLoggedIn && context.states.data !== 'single')
      || (interaction !== 'default' && context.states.data !== 'single')
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || (isAuthBootstrapPending && interaction !== 'default')
      || (!permission.isLoggedIn
        && !isAuthBootstrapPending
        && context.variants.compact !== 'expanded')
      || (interaction !== 'default' && !allowedTargets.has(context.interactionTargetId ?? ''))
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public desktop auth controls state: ${context.states.data}:${context.states.permissions}:${interaction}:${context.variants.auth}:${context.variants.compact}`,
      );
    }
    return {
      props: {
        compactProgress,
        isAuthBootstrapPending,
        visualQaStateOverride: {
          isLoggedIn: permission.isLoggedIn,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
        },
      },
      surfaceClassName: 'flex min-h-24 w-[320px] max-w-none flex-wrap items-center justify-center gap-2 overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'notification.panel': (context) => {
    const notificationsOverride = requireStateValueFromMap(
      context,
      'data',
      visualQaNotificationData,
    );
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const supportedTargets = new Set([
      'active-tab-all',
      'active-tab-mate',
      'active-tab-cheer',
      'browser-permission',
      'first-delete',
      'first-item',
      'mark-all-read',
    ]);
    if (
      interaction !== 'default'
      && !supportedTargets.has(context.interactionTargetId ?? '')
    ) {
      throw new Error(`지원하지 않는 Visual QA notification panel target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const browserPermissionOverride = resolveDeclaredVariant<BrowserNotificationPermission>(context, 'browser-permission', {
      default: 'default',
      denied: 'denied',
      granted: 'granted',
      unsupported: 'unsupported',
    });
    const initialActiveTabOverride = resolveDeclaredVariant<'ALL' | 'CHEER' | 'MATE'>(
      context,
      'tab',
      {
        all: 'ALL',
        cheer: 'CHEER',
        mate: 'MATE',
      },
    );
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        browserPermissionOverride,
        initialActiveTabOverride,
        isLoggedInOverride: true,
        notificationsOverride,
        nowOverride: visualQaNotificationNow,
        runtimeOverride: {
          deleteNotification: async () => {},
          markAllAsRead: async () => ({
            notificationIds: notificationsOverride.filter((notification) => !notification.isRead).map((notification) => notification.id),
          }),
          markAsRead: async () => {},
          navigate: () => {},
          requestBrowserNotificationPermission: async () => 'granted',
        },
      },
      captureSelector: '[data-testid="notification-panel"]',
      surfaceClassName: 'block min-h-[720px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
      theme,
    };
  },
  'home.recovery-banner': (context) => {
    if (context.componentId !== 'src/components/home/HomeRecoveryBanner.tsx#HomeRecoveryBanner') {
      throw new Error('home.recovery-banner only supports HomeRecoveryBanner');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.recovery-banner only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.recovery-banner only supports its theme variant');
    }
    const data = requireStateValueFromMap<'long-korean' | 'manual-required' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.recovery-banner default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'retry') {
      throw new Error(`home.recovery-banner expected retry target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const isManualRequired = data !== 'single';
    const manualDataRequest = isManualRequired
      ? data === 'unbroken-token'
        ? {
          ...homeRecoveryManualRequest,
          operatorMessage: `MANUAL-DATA-${'X'.repeat(180)}`,
          missingItems: [{ key: 'unbroken', label: `MISSING-${'X'.repeat(120)}` }],
        }
        : data === 'long-korean'
          ? {
            ...homeRecoveryManualRequest,
            operatorMessage: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 운영자 안내 문구입니다.',
          }
          : homeRecoveryManualRequest
      : null;
    return {
      props: {
        loadFailureReason: isManualRequired ? 'manual-data-required' : 'request-failed',
        manualDataRequest,
        onRetry: () => undefined,
      },
      captureSelector: '[data-testid="home-global-recovery"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.game-card': (context) => {
    if (context.componentId !== HOME_GAME_CARD_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))
      || Object.keys(context.variants).some((key) => !['logo', 'theme'].includes(key))) {
      throw new Error('home.game-card only supports its declared data, interaction, logo, and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'missing-image': 'missing-image',
      'populated': 'populated',
      'single': 'single',
      'unknown-team': 'unknown-team',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'keyboard-navigation': 'keyboard-navigation',
      selected: 'selected',
    });
    const logo = resolveDeclaredVariant(context, 'logo', {
      'address-missing': 'address-missing',
      'load-fallback': 'load-fallback',
      normal: 'normal',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.game-card default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== 'prediction-card') {
      throw new Error(`home.game-card expected prediction-card target, received ${target ?? '<missing>'}`);
    }
    const game = createHomeGameFixture(data);
    const resolvedGame = logo === 'load-fallback'
      ? { ...game, homeTeam: 'ZZ', homeTeamFull: '미등록 홈 팀', awayTeam: 'YY', awayTeamFull: '미등록 원정 팀' }
      : game;
    const isInteractive = interaction !== 'default';
    return {
      props: {
        game: resolvedGame,
        onSelectPrediction: isInteractive
          ? () => emitVisualQaInteraction(HOME_GAME_CARD_INTERACTION_EVENT, {
            gameId: resolvedGame.gameId,
            value: `선택됨: ${resolvedGame.gameId}`,
          })
          : undefined,
        shouldMountTeamLogo: logo !== 'address-missing',
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_GAME_CARD_INTERACTION_EVENT,
        testId: 'visual-qa-home-game-selection',
      }),
      captureSelector: '[data-vqa-harness-surface] > .group',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.match-panel': (context) => {
    if (context.componentId !== HOME_MATCH_PANEL_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['tab', 'theme'].includes(key))) {
      throw new Error('home.match-panel only supports its declared data, interaction, system, tab, and theme axes');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'default' | 'open' | 'retry' | 'selected'>(context, 'interactions', {
      default: 'default',
      open: 'open',
      retry: 'retry',
      selected: 'selected',
    });
    const system = requireStateValueFromMap(context, 'system', {
      idle: 'idle',
      loading: 'loading',
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const activeLeagueTab = resolveDeclaredVariant<'regular' | 'scheduled'>(context, 'tab', {
      regular: 'regular',
      scheduled: 'scheduled',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const isError = system === 'error-503' || system === 'manual-required';
    const isLoading = system === 'loading';
    const fixtures = createHomeMatchPanelFixtures(data);
    const selectedGame = fixtures.activeStandardGames[0] ?? fixtures.scheduledPrimaryGames[0];
    const targetByInteraction = {
      open: 'secondary-toggle',
      retry: 'retry',
      selected: 'game-card',
    } as const;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.match-panel default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== targetByInteraction[interaction]) {
      throw new Error(`home.match-panel expected ${targetByInteraction[interaction]} target, received ${target ?? '<missing>'}`);
    }
    if (interaction === 'selected' && (isError || isLoading || selectedGame === undefined)) {
      throw new Error('home.match-panel selected state requires an idle game card');
    }
    if (interaction === 'retry' && !isError) {
      throw new Error('home.match-panel retry state requires an error state');
    }
    if (interaction === 'open' && (activeLeagueTab !== 'scheduled' || fixtures.scheduledSecondaryGames.length === 0 || system !== 'idle')) {
      throw new Error('home.match-panel open state requires idle scheduled secondary games');
    }
    const isScheduledTab = activeLeagueTab === 'scheduled';
    return {
      props: {
        activeLeagueTab,
        isLoading: isLoading && !isScheduledTab,
        isGamesError: isError && !isScheduledTab,
        loadFailureReason: system === 'manual-required' ? 'manual-data-required' : isError ? 'request-failed' : null,
        isScheduledLoading: isLoading && isScheduledTab,
        isScheduledError: isError && isScheduledTab,
        suppressRecoveryActions: false,
        isSecondarySectionExpanded: interaction === 'open',
        loadingMatchCardCount: 2,
        matchSectionMinHeightStyle: { minHeight: '360px' },
        ...fixtures,
        shouldMountTeamLogos: true,
        LoadingCardComponent: GameCardSkeleton,
        onRetry: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '다시 시도됨',
        }),
        onSelectPrediction: (game: Game) => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          gameId: game.gameId,
          value: `선택됨: ${game.gameId}`,
        }),
        onToggleSecondarySection: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '보조 일정 토글됨',
        }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_MATCH_PANEL_INTERACTION_EVENT,
        testId: 'visual-qa-home-match-panel-interaction',
      }),
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.scheduled-match-panel': (context) => {
    if (context.componentId !== 'src/components/home/HomeScheduledMatchPanel.tsx#HomeScheduledMatchPanel') {
      throw new Error('home.scheduled-match-panel only supports HomeScheduledMatchPanel');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.scheduled-match-panel only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.scheduled-match-panel only supports its theme variant');
    }
    const data = requireStateValueFromMap<'empty' | 'error-503' | 'loading' | 'long-korean' | 'manual-required' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'manual-required': 'manual-required',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'default' | 'open' | 'retry'>(context, 'interactions', {
      default: 'default',
      open: 'open',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const isLoading = data === 'loading';
    const isError = data === 'error-503' || data === 'manual-required';
    const hasSecondaryGames = data === 'long-korean';
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.scheduled-match-panel default state does not accept interaction targets');
    }
    if (interaction === 'open' && (target !== 'secondary-toggle' || !hasSecondaryGames)) {
      throw new Error(`home.scheduled-match-panel open state requires secondary-toggle, data=${data}`);
    }
    if (interaction === 'retry' && (target !== 'retry' || !isError)) {
      throw new Error(`home.scheduled-match-panel retry state requires retry, data=${data}`);
    }
    const fixtures = createHomeMatchPanelFixtures(data === 'loading' ? 'single' : data);
    return {
      props: {
        isScheduledLoading: isLoading,
        isScheduledError: isError,
        loadFailureReason: data === 'manual-required' ? 'manual-data-required' : isError ? 'request-failed' : null,
        suppressRecoveryActions: false,
        isSecondarySectionExpanded: interaction === 'open',
        loadingMatchCardCount: 2,
        matchSectionMinHeightStyle: { minHeight: '360px' },
        scheduledPrimaryGames: fixtures.scheduledPrimaryGames,
        scheduledSecondaryGames: fixtures.scheduledSecondaryGames,
        liveOrFinishedScheduledGames: fixtures.liveOrFinishedScheduledGames,
        scheduledPrimaryGamesBySourceDate: fixtures.scheduledPrimaryGamesBySourceDate,
        scheduledSecondaryGamesBySourceDate: fixtures.scheduledSecondaryGamesBySourceDate,
        shouldMountTeamLogos: true,
        onRetry: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '예정 경기 다시 시도됨',
        }),
        onSelectPrediction: (game: Game) => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          gameId: game.gameId,
          value: `예정 경기 선택됨: ${game.gameId}`,
        }),
        onToggleSecondarySection: () => emitVisualQaInteraction(HOME_MATCH_PANEL_INTERACTION_EVENT, {
          value: '예정 경기 보조 일정 토글됨',
        }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_MATCH_PANEL_INTERACTION_EVENT,
        testId: 'visual-qa-home-scheduled-panel-interaction',
      }),
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.pull-to-refresh': (context) => resolveHomePullToRefreshAdapter(context),
  'home.match-error-state': (context) => {
    if (context.componentId !== 'src/components/home/HomeMatchPanelErrorState.tsx#HomeMatchPanelErrorState') {
      throw new Error('home.match-error-state only supports HomeMatchPanelErrorState');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))) {
      throw new Error('home.match-error-state only supports data, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => !['compact', 'recovery', 'theme'].includes(key))) {
      throw new Error('home.match-error-state only supports compact, recovery, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const system = requireStateValueFromMap(context, 'system', {
      'error-503': 'error-503',
      'manual-required': 'manual-required',
    });
    const compact = resolveDeclaredVariant(context, 'compact', {
      compact: true,
      regular: false,
    });
    const recovery = resolveDeclaredVariant(context, 'recovery', {
      enabled: false,
      suppressed: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.match-error-state default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'retry') {
      throw new Error(`home.match-error-state expected retry target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'click' && recovery) {
      throw new Error('home.match-error-state retry target requires enabled recovery actions');
    }
    return {
      props: {
        style: { minHeight: compact ? '188px' : '360px' },
        title: system === 'manual-required' ? '오늘 경기 데이터를 준비하지 못했습니다.' : '오늘 경기 정보를 불러오지 못했습니다.',
        description: data === 'long-korean'
          ? '모바일 화면에서도 경기 오류 안내와 복구 버튼이 영역 밖으로 밀리지 않고 자연스럽게 줄바꿈되어야 합니다.'
          : '잠시 후 다시 시도해 주세요.',
        suppressRecoveryActions: recovery,
        compact,
        onRetry: () => {},
      },
      captureSelector: '[data-testid="home-match-priority-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.runtime': (context) => {
    if (context.componentId !== HOME_RUNTIME_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.runtime only supports its declared data, system, interaction, and theme axes');
    }
    const data = requireStateValueFromMap<'normal' | 'empty' | 'date-a' | 'date-b' | 'long-korean' | 'manual'>(context, 'data', {
      normal: 'normal',
      empty: 'empty',
      'date-a': 'date-a',
      'date-b': 'date-b',
      'long-korean': 'long-korean',
      manual: 'manual',
    });
    const system = requireStateValueFromMap(context, 'system', {
      loading: 'loading',
      ready: 'ready',
      empty: 'empty',
      'request-failed': 'request-failed',
      'manual-data-required': 'manual-data-required',
    });
    const interaction = requireStateValueFromMap<'default' | 'retry' | 'next-date' | 'cta'>(context, 'interactions', {
      default: 'default',
      retry: 'retry',
      'next-date': 'next-date',
      cta: 'cta',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (system === 'empty' && data !== 'empty') {
      throw new Error(`home.runtime empty system requires the empty data fixture, received data=${data}`);
    }
    if (system === 'manual-data-required' && data !== 'manual') {
      throw new Error(`home.runtime manual-data-required requires the manual fixture, received data=${data}`);
    }
    if (system === 'request-failed' && data !== 'manual' && data !== 'empty') {
      throw new Error(`home.runtime request-failed requires an error-capable fixture, received data=${data}`);
    }
    if (system === 'loading' && interaction !== 'default') {
      throw new Error(`home.runtime loading does not expose ${interaction} interaction`);
    }
    const targetByInteraction = {
      retry: 'recovery-retry',
      'next-date': 'date-next',
      cta: 'primary-cta',
    } as const;
    const target = context.interactionTargetId;
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.runtime default state does not accept interaction targets');
    }
    if (interaction !== 'default' && target !== targetByInteraction[interaction]) {
      throw new Error(`home.runtime expected ${targetByInteraction[interaction]} target, received ${target ?? '<missing>'}`);
    }
    if (interaction === 'retry' && !['request-failed', 'manual-data-required'].includes(system)) {
      throw new Error(`home.runtime retry requires a recoverable failure, received system=${system}`);
    }
    if (interaction === 'next-date' && (data !== 'date-a' || system !== 'ready')) {
      throw new Error('home.runtime next-date requires the ready date-a fixture');
    }
    if (interaction === 'cta' && system !== 'ready') {
      throw new Error(`home.runtime cta requires ready content, received system=${system}`);
    }
    return {
      props: {},
      captureSelector: '[data-vqa-harness-surface]',
      initialPathname: `/home?date=${HOME_RUNTIME_DATA_DATES[data]}`,
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.deferred-surfaces': (context) => {
    if (context.componentId !== HOME_DEFERRED_SURFACES_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['calendar', 'theme'].includes(key))) {
      throw new Error('home.deferred-surfaces only supports its declared data, permissions, interaction, system, calendar, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const permission = requireStateValueFromMap<'anonymous' | 'user'>(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'default'>(context, 'interactions', {
      default: 'default',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const calendar = resolveDeclaredVariant<'closed' | 'open'>(context, 'calendar', {
      closed: 'closed',
      open: 'open',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction !== 'default' || context.interactionTargetId !== undefined) {
      throw new Error('home.deferred-surfaces only exposes its default interaction state');
    }
    const containerFixture = resolveComponentStateAdapter('home.secondary-panels-container', {
      componentId: HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID,
      states: { data, system },
      variants: { theme },
    });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        selectedDateKey: '2026-09-10',
        showCalendar: calendar === 'open',
        loggedIn: permission === 'user',
        userId: permission === 'user' ? 'visual-qa-home-deferred-user' : null,
        suppressRecoveryActions: false,
        onAuthSnapshotChange: () => {},
        onCloseCalendar: () => {},
        onSelectCalendarDate: () => {},
        visualQaStateOverride: containerFixture.props.visualQaStateOverride,
        visualQaDisableAdSlot: true,
        visualQaDisableAuthBridge: true,
        visualQaWelcomeGuideOverride: false,
      },
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: permission === 'user'
          ? {
              id: 9405,
              email: 'visual-qa-home-deferred@example.com',
              name: '홈 deferred 시각 QA 사용자',
              handle: 'visual-qa-home-deferred',
              favoriteTeam: 'LG',
              favoriteTeamColor: '#c30452',
              role: 'ROLE_USER',
              profileImageUrl: null,
              provider: 'LOCAL',
              bio: 'Visual QA deterministic deferred home fixture',
              cheerPoints: 100,
              hasPassword: true,
            }
          : null,
      },
      initialPathname: '/home',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.secondary-panels': (context) => {
    if (context.componentId !== HOME_SECONDARY_PANELS_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => !['calendar', 'recovery', 'theme'].includes(key))) {
      throw new Error('home.secondary-panels only supports its declared data, interaction, system, calendar, recovery, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const calendar = resolveDeclaredVariant<'closed' | 'open'>(context, 'calendar', {
      closed: 'closed',
      open: 'open',
    });
    const recovery = resolveDeclaredVariant<'enabled' | 'suppressed'>(context, 'recovery', {
      enabled: 'enabled',
      suppressed: 'suppressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const target = context.interactionTargetId;
    const canonicalInteractiveState = data === 'populated'
      && system === 'idle'
      && recovery === 'enabled'
      && theme === 'light';
    const allowedTargets = calendar === 'open'
      ? new Set(['calendar-close'])
      : new Set(['cheer-more', 'mate-more', 'hot-post', 'featured-mate', 'ranking-previous', 'ranking-next']);
    if (interaction === 'default' && target !== undefined) {
      throw new Error('home.secondary-panels default state does not accept an interaction target');
    }
    if (interaction === 'click' && (!canonicalInteractiveState || !allowedTargets.has(target ?? ''))) {
      throw new Error(`home.secondary-panels click requires a canonical target, received ${target ?? '<missing>'}`);
    }

    const isLoading = system === 'loading';
    const isError = system === 'error-503' || system === 'manual-required';
    const pressureCopy = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 여러 줄로 표시되어야 하는 매우 긴 홈 보조 패널 안내 문구입니다.'
      : data === 'unbroken-token'
        ? `HOME_SECONDARY_${'UNBROKEN'.repeat(18)}`
        : '홈 보조 패널 정합성 fixture';
    const hotCheerPosts: CheerPost[] = data === 'empty'
      ? []
      : [
          makeVisualQaNoticePost(9201, {
            author: data === 'long-korean' ? pressureCopy : '시각 QA 응원단장',
            content: data === 'long-korean' ? pressureCopy : data === 'unbroken-token' ? pressureCopy : '오늘도 끝까지 함께 응원해요.',
          }),
          makeVisualQaNoticePost(9202, { content: '홈 보조 패널의 두 번째 인기 응원글입니다.' }),
        ];
    const featuredMates: FeaturedMateCard[] = data === 'empty'
      ? []
      : [
          {
            id: 9301,
            hostId: 9302,
            hostHandle: '@visual-mate',
            teamId: 'LG',
            cheeringSide: 'HOME',
            stadium: data === 'long-korean' ? pressureCopy : '잠실야구장',
            gameDate: '2026-09-11',
            gameTime: '18:30',
            section: data === 'unbroken-token' ? pressureCopy : '1루 응원석',
            currentParticipants: 2,
            maxParticipants: data === 'unbroken-token' ? 999 : 4,
            status: 'PENDING',
            description: pressureCopy,
            homeTeam: 'LG',
            awayTeam: 'KT',
            ticketPrice: data === 'unbroken-token' ? 9999999 : 15000,
          },
        ];
    const displayedRankings = data === 'empty'
      ? []
      : [
          {
            rank: 1,
            teamId: 'LG',
            displayName: 'LG 트윈스',
            winRate: '0.625',
            wins: 25,
            draws: 1,
            losses: 14,
            recentForm: ['W', 'D', 'L', 'W', 'W'] as Array<'W' | 'D' | 'L'>,
          },
          {
            rank: 2,
            teamId: 'KT',
            displayName: data === 'long-korean' ? pressureCopy : 'KT 위즈',
            winRate: '0.590',
            wins: 23,
            draws: 1,
            losses: 16,
          },
        ];
    const emit = (value: string) => emitVisualQaInteraction(HOME_SECONDARY_PANELS_INTERACTION_EVENT, { value });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        calendarMonth: new Date('2026-09-01T12:00:00'),
        showCalendar: calendar === 'open',
        shouldMountWelcomeGuide: false,
        calendarDialogTitleId: 'visual-qa-home-calendar-title',
        loggedIn: true,
        userId: 'visual-qa-home-user',
        suppressRecoveryActions: recovery === 'suppressed',
        currentYear: 2026,
        todayKey: '2026-09-09',
        isHotCheerLoading: isLoading,
        hotCheerError: isError ? '홈 인기 응원글을 불러오지 못했습니다.' : null,
        hotCheerPosts,
        isFeaturedMatesLoading: isLoading,
        featuredMatesError: isError ? '홈 메이트 목록을 불러오지 못했습니다.' : null,
        featuredMates,
        rankingSeasonYear: 2025,
        isRankingsLoading: isLoading,
        rankingsError: isError,
        displayedRankings,
        rankingDataVisibilityMessage: pressureCopy,
        rankingStatusHintMessage: '이번 시즌 팀 순위가 아직 없습니다.',
        rankingPlaceholderRows: Math.max(0, 10 - displayedRankings.length),
        homeDashboardCardHeightClass: 'min-h-[238px] lg:h-[650px]',
        teamRankingCardHeightClass: 'min-h-[320px] lg:h-[650px]',
        homeDashboardRankingRowClass: 'xl:h-[65px] xl:min-h-[65px]',
        onRetryWidgets: () => emit('widgets-retry'),
        onRetryRanking: () => emit('ranking-retry'),
        onLoadPreviousRankingSeason: () => emit('ranking-previous'),
        onLoadNextRankingSeason: () => emit('ranking-next'),
        onNavigateToCheer: () => emit('cheer-more'),
        onNavigateToMate: () => emit('mate-more'),
        onNavigateToCheerPost: (postId: number) => emit(`hot-post:${postId}`),
        onSelectFeaturedMate: (mate: { id: number }) => emit(`featured-mate:${mate.id}`),
        onCloseCalendar: () => emit('calendar-close'),
        onCalendarMonthChange: () => emit('calendar-month-change'),
        onSelectCalendarDate: () => emit('calendar-date-select'),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_SECONDARY_PANELS_INTERACTION_EVENT,
        testId: 'visual-qa-home-secondary-panels-interaction',
      }),
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: {
          id: 9303,
          email: 'visual-qa-home-secondary@example.com',
          name: '홈 시각 QA 사용자',
          handle: 'visual-qa-home-secondary',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#c30452',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic home secondary panels fixture',
          cheerPoints: 100,
          hasPassword: true,
        },
      },
      surfaceClassName: 'block min-h-0 w-[calc(100%_+_3rem)] max-w-[960px] -mx-6 min-[1008px]:mx-auto overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.secondary-panels-container': (context) => {
    if (context.componentId !== HOME_SECONDARY_PANELS_CONTAINER_COMPONENT_ID
      || Object.keys(context.states).some((key) => !['data', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('home.secondary-panels-container only supports its declared data, system, and theme axes');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'populated' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap<'error-503' | 'idle' | 'loading' | 'manual-required'>(context, 'system', {
      'error-503': 'error-503',
      idle: 'idle',
      loading: 'loading',
      'manual-required': 'manual-required',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const pressureCopy = data === 'long-korean'
      ? '모바일 화면에서 자연스럽게 여러 줄로 표시되어야 하는 홈 위젯 query 결과 압력 문구입니다.'
      : data === 'unbroken-token'
        ? `HOME_QUERY_${'UNBROKEN'.repeat(18)}`
        : '홈 query fixture';
    const widgetsData = data === 'empty'
      ? {
          hotCheerPosts: [],
          featuredMates: [],
          rankingSnapshot: {
            rankingSeasonYear: 2025,
            rankingSourceMessage: '표시할 순위 데이터가 없습니다.',
            isOffSeason: false,
            rankings: [],
          },
        }
      : {
          hotCheerPosts: [makeVisualQaNoticePost(9401, {
            author: data === 'long-korean' ? pressureCopy : '홈 query 응원단장',
            content: data === 'unbroken-token' ? pressureCopy : 'query provider를 거친 인기 응원글 fixture입니다.',
          })],
          featuredMates: [{
            id: 9402,
            hostId: 9403,
            hostHandle: '@visual-query-mate',
            teamId: 'LG',
            cheeringSide: 'HOME',
            stadium: data === 'long-korean' ? pressureCopy : '잠실야구장',
            gameDate: '2026-09-11',
            gameTime: '18:30',
            section: data === 'unbroken-token' ? pressureCopy : '1루 응원석',
            currentParticipants: 2,
            maxParticipants: 4,
            status: 'PENDING',
            description: pressureCopy,
            homeTeam: 'LG',
            awayTeam: 'KT',
            ticketPrice: 15000,
          }],
          rankingSnapshot: {
            rankingSeasonYear: 2025,
            rankingSourceMessage: '',
            isOffSeason: false,
            rankings: [
              {
                rank: 1,
                teamId: 'LG',
                teamName: 'LG 트윈스',
                shortName: 'LG',
                wins: 25,
                draws: 1,
                losses: 14,
                games: 40,
                winRate: '0.625',
                gamesBehind: 0,
                recentForm: ['W', 'D', 'L', 'W', 'W'],
              },
            ],
          },
        };
    const emitRetry = () => emitVisualQaInteraction(HOME_SECONDARY_PANELS_INTERACTION_EVENT, { value: 'query-retry' });
    return {
      props: {
        selectedDate: new Date('2026-09-10T12:00:00'),
        selectedDateKey: '2026-09-10',
        calendarMonth: new Date('2026-09-01T12:00:00'),
        showCalendar: false,
        shouldMountWelcomeGuide: false,
        calendarDialogTitleId: 'visual-qa-home-query-calendar-title',
        loggedIn: true,
        userId: 'visual-qa-home-query-user',
        suppressRecoveryActions: false,
        onNavigateToCheer: () => {},
        onNavigateToMate: () => {},
        onNavigateToCheerPost: () => {},
        onSelectFeaturedMate: () => {},
        onCloseCalendar: () => {},
        onCalendarMonthChange: () => {},
        onSelectCalendarDate: () => {},
        visualQaStateOverride: {
          status: system === 'loading' ? 'loading' : system === 'idle' ? 'success' : 'error',
          data: system === 'loading' || system === 'error-503' || system === 'manual-required'
            ? undefined
            : widgetsData,
          onRetry: emitRetry,
        },
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: HOME_SECONDARY_PANELS_INTERACTION_EVENT,
        testId: 'visual-qa-home-secondary-panels-container-interaction',
      }),
      captureSelector: '[data-testid="home-secondary-panels"]',
      harnessAuthState: {
        user: {
          id: 9404,
          email: 'visual-qa-home-query@example.com',
          name: '홈 query 시각 QA 사용자',
          handle: 'visual-qa-home-query',
          favoriteTeam: 'LG',
          favoriteTeamColor: '#c30452',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic home query fixture',
          cheerPoints: 100,
          hasPassword: true,
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'home.team-rank-row': (context) => {
    if (context.componentId !== 'src/components/home/TeamRankRow.tsx#TeamRankRow') {
      throw new Error('home.team-rank-row only supports TeamRankRow');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('home.team-rank-row only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['row', 'sparkline', 'theme'].includes(key))) {
      throw new Error('home.team-rank-row only supports row, sparkline, and theme variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      zero: 'zero',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    const row = resolveDeclaredVariant<'compact' | 'rich'>(context, 'row', {
      compact: 'compact',
      rich: 'rich',
    });
    const sparkline = resolveDeclaredVariant<undefined | Array<'W' | 'D' | 'L'>>(context, 'sparkline', {
      none: undefined,
      recent: ['W', 'D', 'L', 'W', 'W'],
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('home.team-rank-row default state does not accept interaction targets');
    }
    if (interaction === 'hover' && context.interactionTargetId !== 'row') {
      throw new Error(`home.team-rank-row expected row target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const team = data === 'zero'
      ? {
          rank: 8,
          teamId: 'LG',
          displayName: 'LG 트윈스',
          winRate: '0.000',
          wins: 0,
          draws: 0,
          losses: 0,
        }
      : data === 'long-korean'
        ? {
            rank: 2,
            teamId: 'LG',
            displayName: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 매우 긴 LG 트윈스 구단명',
            winRate: '0.678',
            wins: 40,
            draws: 2,
            losses: 17,
            gamesBehind: 1.5,
          }
        : data === 'maximum-supported'
          ? {
              rank: 4,
              teamId: 'LG',
              displayName: 'LG 트윈스',
              winRate: '0.990',
              wins: 99,
              draws: 1,
              losses: 0,
              gamesBehind: 10,
            }
          : {
              rank: 1,
              teamId: 'LG',
              displayName: 'LG 트윈스',
              winRate: '0.625',
              wins: 25,
              draws: 1,
              losses: 14,
              gamesBehind: 0,
            };
    return {
      props: {
        sparkline,
        team,
        variant: row,
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[520px] overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'home.wrapper': (context) => {
    if (context.componentId !== HOME_WRAPPER_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('home.wrapper only supports its declared phase variant');
    }
    const phase = resolveDeclaredVariant<'fallback' | 'resolved'>(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="home-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'home-wrapper-runtime-probe',
          },
          'HomeRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="home-wrapper-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'dm.page': (context) => {
    if (context.componentId !== DM_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('dm.page only supports its declared phase variant');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="dm-route-loading"]',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'dm-page-runtime-probe',
          },
          'DirectMessageRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="dm-page-runtime-probe"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'dm.inbox-page': (context) => {
    if (context.componentId !== DM_INBOX_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => key !== 'phase')) {
      throw new Error('dm.inbox-page only supports its declared phase variant');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="dm-inbox-route-loading"]',
        initialPathname: '/messages',
        surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'dm-inbox-page-runtime-probe',
          },
          'DmInboxRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="dm-inbox-page-runtime-probe"]',
      initialPathname: '/messages',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'coach.briefing-content-card-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/chatbot/CoachBriefingContentCardRuntime.tsx#CoachBriefingContentCardRuntime',
    'coach.briefing-content-card-runtime',
    'coach-briefing-content-card-runtime-fallback',
    'coach-briefing-content-card-runtime-probe',
    '코치 브리핑을 준비하고 있습니다.',
    'CoachBriefingContentCardRuntime 위임 경계가 준비되었습니다.',
  ),
  'coach.briefing-content-runtime': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/chatbot/CoachBriefingContentRuntime.tsx#CoachBriefingContentRuntime',
    'coach.briefing-content-runtime',
    'coach-briefing-content-runtime-fallback',
    'coach-briefing-content-runtime-probe',
    '코치 브리핑 화면을 준비하고 있습니다.',
    'CoachBriefingContentRuntime 위임 경계가 준비되었습니다.',
  ),
  'module-federation.design-system-probe': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/moduleFederation/ModuleFederationDesignSystemProbe.tsx#ModuleFederationDesignSystemProbe',
    'module-federation.design-system-probe',
    'module-federation-design-system-probe-fallback',
    'module-federation-design-system-probe-probe',
    '디자인 시스템 원격 모듈을 준비하고 있습니다.',
    'ModuleFederationDesignSystemProbe 위임 경계가 준비되었습니다.',
  ),
  'module-federation.theme-provider': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/moduleFederation/fallback/ThemeProvider.tsx#ThemeProvider',
    'module-federation.theme-provider',
    'module-federation-theme-provider-fallback',
    'module-federation-theme-provider-probe',
    '디자인 시스템 테마를 준비하고 있습니다.',
    'ThemeProvider 위임 경계가 준비되었습니다.',
  ),
  'profile.page': (context) => {
    if (context.componentId !== USER_PROFILE_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('profile.page only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const surfaceClassName = 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none';

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="user-profile-route-loading"]',
        initialPathname: '/profile/@visual-qa-profile',
        surfaceClassName,
        theme,
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'user-profile-page-runtime-probe',
          },
          'UserProfileRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="user-profile-page-runtime-probe"]',
      initialPathname: '/profile/@visual-qa-profile',
      surfaceClassName,
      theme,
    };
  },
  'profile.user-list-modal': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserListModal.tsx#UserListModal',
    'profile.user-list-modal',
    'user-list-modal-fallback',
    'user-list-modal-probe',
    '팔로워 목록을 불러오는 중입니다.',
    'UserListModal 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile-modal': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfileModal.tsx#UserProfileModal',
    'profile.user-profile-modal',
    'user-profile-modal-fallback',
    'user-profile-modal-probe',
    '사용자 프로필을 불러오는 중입니다.',
    'UserProfileModal 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfile.tsx#UserProfile',
    'profile.user-profile',
    'user-profile-fallback',
    'user-profile-probe',
    '사용자 프로필을 불러오는 중입니다.',
    'UserProfile 위임 경계가 준비되었습니다.',
  ),
  'profile.user-profile-posts-section': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/profile/UserProfilePostsSection.tsx#UserProfilePostsSection',
    'profile.user-profile-posts-section',
    'user-profile-posts-section-fallback',
    'user-profile-posts-section-probe',
    '게시글을 불러오는 중입니다.',
    'UserProfilePostsSection 위임 경계가 준비되었습니다.',
  ),
  'dm.inbox-runtime': (context) => resolveDmInboxRuntimeAdapter(context),
  'dm.runtime': (context) => {
    if (context.componentId !== DIRECT_MESSAGE_RUNTIME_COMPONENT_ID) {
      throw new Error('dm.runtime only supports DirectMessageRuntime');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions', 'system'].includes(key))) {
      throw new Error('dm.runtime only supports data, permissions, interactions, and system state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('dm.runtime only supports the theme variant');
    }

    requireStateValueFromMap<'populated'>(context, 'data', {
      populated: 'populated',
    });
    requireStateValueFromMap<'user'>(context, 'permissions', {
      user: 'user',
    });
    const interaction = requireStateValueFromMap<'default' | 'input' | 'submitting' | 'retry'>(
      context,
      'interactions',
      {
        default: 'default',
        input: 'input',
        submitting: 'submitting',
        retry: 'retry',
      },
    );
    const system = requireStateValueFromMap<'online' | 'request-failed'>(context, 'system', {
      online: 'online',
      'request-failed': 'request-failed',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });

    const expectedTargetByInteraction = {
      default: undefined,
      input: 'composer',
      submitting: 'send',
      retry: 'retry',
    } as const;
    const expectedTarget = expectedTargetByInteraction[interaction];
    if (expectedTarget === undefined && context.interactionTargetId !== undefined) {
      throw new Error('dm.runtime default state does not accept an interaction target');
    }
    if (expectedTarget !== undefined && context.interactionTargetId !== expectedTarget) {
      throw new Error(`dm.runtime expected ${expectedTarget} target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (interaction === 'retry' && system !== 'request-failed') {
      throw new Error('dm.runtime retry requires the request-failed system state');
    }
    if (interaction !== 'retry' && system !== 'online') {
      throw new Error(`dm.runtime ${interaction} requires the online system state`);
    }

    return {
      props: {},
      captureSelector: '[data-vqa-harness-surface]',
      expectedHash: '',
      expectedPathname: '/messages/otheruser',
      expectedSearch: '',
      harnessAuthState: {
        user: {
          id: 900002,
          email: 'visual-qa-dm@example.com',
          name: '비주얼 QA 사용자',
          handle: 'visual-qa-dm',
          favoriteTeam: '한화',
          favoriteTeamColor: '#f15a24',
          role: 'ROLE_USER',
          profileImageUrl: null,
          provider: 'LOCAL',
          bio: 'Visual QA deterministic direct-message fixture',
          cheerPoints: 120,
          hasPassword: true,
        },
      },
      initialPathname: '/messages/otheruser',
      semanticHost: 'protected-route',
      surfaceClassName: 'block min-h-[844px] w-full max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'app.browser-shell': (context) => {
    requireStateValue(context, 'data', 'single');
    const theme = resolveDeclaredVariant(context, 'theme', {
      dark: 'dark' as const,
      light: 'light' as const,
    });
    return {
      props: {
        routerOverride: (children: ReactNode) => children,
        runtimeOverride: createElement(
          'div',
          {
            className: 'flex min-h-[844px] w-[320px] min-w-0 items-center justify-center bg-background p-4 text-foreground',
            'data-testid': 'app-browser-shell-runtime',
          },
          createElement(
            'div',
            { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
            '테마·라우터·문서 헤드 공급자 안에서 앱 브라우저 셸이 준비되었습니다.',
          ),
        ),
      },
      captureSelector: '[data-testid="app-browser-shell-runtime"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'app.layout': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '레이아웃 본문 콘텐츠입니다.',
      'long-korean': '공개·인증 레이아웃의 긴 한국어 본문이 모바일 내비게이션과 푸터 사이에서 잘리거나 화면 너비를 밀어내지 않고 자연스럽게 여러 줄로 표시되는지 확인합니다.',
      'unbroken-token': `LAYOUT-${'UNBROKEN'.repeat(36)}`,
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'authenticated-mate': 'authenticated-mate',
      'authenticated-regular': 'authenticated-regular',
      'public-home': 'public-home',
      'public-standard': 'public-standard',
    });
    const chromeStage = resolveDeclaredVariant(context, 'chrome-stage', {
      complete: 'complete',
      initial: 'initial',
      navigation: 'navigation',
    });
    const navbar = resolveDeclaredVariant(context, 'navbar', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const footer = resolveDeclaredVariant(context, 'footer', {
      hidden: 'hidden',
      loading: 'loading',
      resolved: 'resolved',
    });
    const chatChrome = resolveDeclaredVariant(context, 'chat-chrome', {
      absent: 'absent',
      loading: 'loading',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const authenticated = route === 'authenticated-regular' || route === 'authenticated-mate';
    const isPublicHome = route === 'public-home';
    const expectedPermission = authenticated ? 'user' : 'anonymous';
    const stageValue = chromeStage === 'initial' ? 0 : chromeStage === 'navigation' ? 1 : 2;
    const shouldMountChatChrome = authenticated || (isPublicHome && stageValue === 2);
    const chatChromeIsValid = shouldMountChatChrome
      ? chatChrome !== 'absent'
      : chatChrome === 'absent';
    const stageIsValid = isPublicHome || chromeStage === 'complete';
    const navbarIsValid = !isPublicHome || chromeStage !== 'initial' || navbar === 'fallback';
    if (
      permission !== expectedPermission
      || !stageIsValid
      || !navbarIsValid
      || !chatChromeIsValid
    ) {
      throw new Error(
        `지원하지 않는 Visual QA layout state: ${permission}:${route}:${chromeStage}:${navbar}:${footer}:${chatChrome}`,
      );
    }
    const isFooterRequested = footer !== 'hidden';
    const navbarRuntimePhase = navbar === 'fallback' ? 'loading' : 'resolved';
    const footerRuntimePhase = footer === 'loading' ? 'loading' : 'resolved';
    const chatChromeRuntimePhase = chatChrome === 'loading' ? 'loading' : 'resolved';
    const pathname = route === 'public-home'
      ? '/home'
      : route === 'public-standard'
        ? '/terms'
        : route === 'authenticated-mate'
          ? '/mate/visual-qa/apply'
          : '/mypage';
    const statusCopy = [
      permission === 'user' ? '권한: 로그인 사용자' : '권한: 익명 사용자',
      `경로: ${route}`,
      `공개 홈 크롬 단계: ${chromeStage}`,
      `내비게이션: ${navbar}`,
      `푸터: ${footer}`,
      `챗 크롬: ${chatChrome}`,
    ];
    return {
      props: {
        authenticated,
        visualQaOutletOverride: createElement(
          'section',
          {
            className: 'mx-4 mt-4 min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm [overflow-wrap:anywhere]',
            'data-testid': 'visual-qa-layout-outlet',
          },
          createElement('p', { className: 'font-bold' }, data),
          createElement(
            'div',
            { className: 'mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground' },
            ...statusCopy.map((copy) => createElement('p', { key: copy }, copy)),
          ),
        ),
        visualQaRuntimeOverrides: {
          authenticatedLayoutChrome: VisualQaLayoutChrome,
          navbar: VisualQaLayoutNavbar,
          publicNavbar: VisualQaLayoutPublicNavbar,
        },
        visualQaRuntimePhases: {
          authenticatedLayoutChrome: chatChromeRuntimePhase,
          footer: footerRuntimePhase,
          navbar: navbarRuntimePhase,
          publicNavbar: navbarRuntimePhase,
        },
        visualQaStateOverride: {
          isFooterRequested,
          publicHomeChromeReadyStage: stageValue,
        },
      },
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'app.query-provider': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '앱 쿼리 공급자 안의 콘텐츠입니다.',
      'long-korean': '앱 쿼리 공급자 안에 표시되는 긴 한국어 콘텐츠가 모바일 화면의 경계를 밀어내지 않고 자연스럽게 여러 줄로 이어지는지 확인합니다.',
      'unbroken-token': `APP-QUERY-PROVIDER-${'UNBROKEN'.repeat(30)}`,
    });
    const content = resolveDeclaredVariant(context, 'content', {
      outlet: 'outlet',
      provided: 'provided',
    });
    if (content === 'outlet' && context.states.data !== 'single') {
      throw new Error(
        `지원하지 않는 Visual QA app-query-provider state: ${context.states.data}:${content}`,
      );
    }
    if (content === 'outlet') {
      return {
        props: { children: undefined },
        captureSelector: '[data-testid="app-query-provider-outlet"]',
        expectedHash: '',
        expectedPathname: '/__visual-qa__',
        expectedSearch: '',
        initialPathname: '/__visual-qa__',
        semanticHost: 'outlet-route',
        surfaceClassName: 'flex min-h-[844px] w-[320px] max-w-none items-center overflow-visible bg-background p-4 shadow-none',
      };
    }
    return {
      props: {
        children: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'app-query-provider-content',
          },
          data,
        ),
      },
      captureSelector: '[data-testid="app-query-provider-content"]',
      initialPathname: '/__visual-qa__',
      surfaceClassName: 'flex min-h-[844px] w-[320px] max-w-none items-center overflow-visible bg-background p-4 shadow-none',
    };
  },
  'app.routes': (context) => {
    requireStateValue(context, 'data', 'single');
    const pathname = resolveDeclaredVariant(context, 'route', {
      'not-found': '/__visual-qa__/missing-route',
      mypage: '/mypage',
      home: '/home',
      'account-recovery': '/account/deletion/recovery',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isMyPageRoute = context.variants.route === 'mypage';
    const isHomeRoute = context.variants.route === 'home';
    const isAccountRecoveryRoute = context.variants.route === 'account-recovery';
    return {
      props: {},
      captureSelector: isMyPageRoute
        ? '[data-testid="mypage-prototype-shell"]'
        : isHomeRoute
          ? '[data-vqa-harness-surface]'
          : isAccountRecoveryRoute
            ? '[data-testid="auth-shell"]'
            : '[data-testid="not-found-page"]',
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      ...(isMyPageRoute ? {
        harnessAuthState: {
          user: {
            id: 900001,
            email: 'visual-qa-mypage@example.com',
            name: '비주얼 QA 사용자',
            handle: 'visual-qa-mypage',
            favoriteTeam: '한화',
            favoriteTeamColor: '#f15a24',
            role: 'ROLE_USER',
            profileImageUrl: null,
            provider: 'LOCAL',
            bio: 'Visual QA deterministic route fixture',
            cheerPoints: 120,
            hasPassword: true,
          },
        },
      } : {}),
      semanticHost: 'suspense',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'app.shell-runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '앱 라우트와 세션 경계가 준비되었습니다.',
      'long-korean': '앱 라우트와 인증 세션 경계의 긴 운영 안내 문구가 모바일 화면에서도 카드 바깥으로 넘치지 않고 자연스럽게 여러 줄로 표시됩니다.',
      'unbroken-token': `APP-SHELL-${'UNBROKEN'.repeat(32)}`,
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant(context, 'theme', {
      dark: 'dark' as const,
      light: 'light' as const,
    });
    if (phase === 'fallback' && context.states.data !== 'single') {
      throw new Error(`지원하지 않는 Visual QA app-shell state: ${context.states.data}:${phase}`);
    }
    if (phase === 'fallback') {
      return {
        props: { phaseOverride: 'fallback' },
        captureSelector: '[data-vqa-harness-surface] main',
        surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
        theme,
      };
    }
    return {
      props: {
        phaseOverride: 'resolved',
        runtimeOverride: createElement(
          'main',
          {
            className: 'flex min-h-[844px] w-[320px] min-w-0 items-center justify-center bg-background p-4 text-foreground',
            'data-testid': 'app-shell-resolved',
          },
          createElement(
            'div',
            { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
            data,
          ),
        ),
      },
      captureSelector: '[data-testid="app-shell-resolved"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'ads.slot': (context) => {
    const data = requireStateValueFromMap(context, 'data', adSlotContent);
    const creativeType = resolveDeclaredVariant(context, 'creative', {
      banner: 'banner',
      'native-card': 'native_card',
      'sponsor-card': 'sponsor_card',
    });
    const minHeight = resolveDeclaredVariant(context, 'height', {
      compact: 96,
      default: undefined,
      maximum: 320,
      string: '12rem',
    });
    return {
      props: {
        children: data,
        className: 'w-full min-w-0',
        creativeType,
        minHeight,
        pageType: 'visual_qa',
        runtime: {
          adClient: 'ca-pub-visual-qa',
          adSlotUnit: 'visual-qa-unit',
          enabled: true,
          loadScript: () => new Promise<void>(() => {}),
          requestFill: () => true,
          testMode: true,
          trackEvent: () => {},
          variant: 'ads_wave1',
        },
        slotId: context.states.data === 'unbroken-token'
          ? `AD-SLOT-${'X'.repeat(180)}`
          : 'visual_qa_slot',
      },
      captureSelector: '[data-ad-variant][data-ad-slot]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'privacy-policy.page': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.dm-unread-badge': (context) => {
    const props = requireStateValueFromMap(context, 'data', {
      'boundary-maximum': { unreadCountOverride: 99 },
      empty: { unreadCountOverride: 0 },
      'error-503': { stateOverride: 'error' },
      loading: { stateOverride: 'loading' },
      overflow: { unreadCountOverride: 100 },
      single: { unreadCountOverride: 1 },
    });
    requireStateValue(context, 'permissions', 'user');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props,
      surfaceClassName: 'relative block h-11 w-11 overflow-visible rounded-full bg-muted p-0 shadow-none',
      theme,
    };
  },
  'public-navbar.menu-panel': (context) => {
    const profile = requireStateValueFromMap(context, 'data', {
      single: {
        userName: '비주얼 QA',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%2316a34a"/%3E%3C/svg%3E',
      },
      'long-korean': {
        userName: '공개 모바일 메뉴 계정 카드에서도 자연스럽게 두 줄 안에 표시되어야 하는 매우 긴 한국어 사용자 이름',
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%230ea5e9"/%3E%3C/svg%3E',
      },
      'unbroken-token': {
        userName: `PUBLIC-MENU-${'UNBROKEN'.repeat(28)}`,
        userProfileImageUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%237c3aed"/%3E%3C/svg%3E',
      },
      'missing-image': {
        userName: '프로필 이미지 없음',
        userProfileImageUrl: null,
      },
      'broken-image': {
        userName: '프로필 이미지 오류',
        userProfileImageUrl: '/__visual-qa__/missing-public-navbar-menu-profile.png',
      },
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: {
        isLoggedIn: false,
        userRole: undefined,
      },
      user: {
        isLoggedIn: true,
        userRole: 'ROLE_USER',
      },
      admin: {
        isLoggedIn: true,
        userRole: 'ROLE_ADMIN',
      },
      'super-admin': {
        isLoggedIn: true,
        userRole: 'ROLE_SUPER_ADMIN',
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const isAuthBootstrapPending = resolveDeclaredVariant(context, 'auth', {
      'bootstrap-pending': true,
      settled: false,
    });
    const pathname = resolveDeclaredVariant(context, 'route', {
      'cheer-deferred': '/cheer',
      home: '/home',
      mate: '/mate',
      prediction: '/prediction',
      stadium: '/stadium',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (
      (!permission.isLoggedIn && context.states.data !== 'single')
      || (permission.isLoggedIn && isAuthBootstrapPending)
      || (interaction !== 'default' && context.states.data !== 'single')
    ) {
      throw new Error(
        `지원하지 않는 Visual QA public navbar menu panel state: ${context.states.data}:${context.states.permissions}:${interaction}:${context.variants.auth}`,
      );
    }
    return {
      props: {
        isAuthBootstrapPending,
        onClose: () => undefined,
        prefetchPredictionPage: () => undefined,
        visualQaStateOverride: {
          isLoggedIn: permission.isLoggedIn,
          userName: permission.isLoggedIn ? profile.userName : undefined,
          userProfileImageUrl: permission.isLoggedIn ? profile.userProfileImageUrl : undefined,
          userRole: permission.userRole,
        },
      },
      initialPathname: pathname,
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'seat-map-filter-bar': (context) => resolveSeatMapFilterBarAdapter(context),
  'mf-fallback.button': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 fallback Button state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/moduleFederation/fallback/Button.tsx#FallbackDesignSystemButton'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'presentation,theme'
    ) {
      return failClosed();
    }
    const data = {
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    }[context.states.data ?? ''];
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const presentations = {
      'default-default': { disabled: false, size: 'default', variant: 'default' },
      'destructive-default': { disabled: false, size: 'default', variant: 'destructive' },
      'outline-default': { disabled: false, size: 'default', variant: 'outline' },
      'secondary-default': { disabled: false, size: 'default', variant: 'secondary' },
      'ghost-default': { disabled: false, size: 'default', variant: 'ghost' },
      'link-default': { disabled: false, size: 'default', variant: 'link' },
      'brand-default': { disabled: false, size: 'default', variant: 'brand' },
      'brandOutline-default': { disabled: false, size: 'default', variant: 'brandOutline' },
      'brand-sm': { disabled: false, size: 'sm', variant: 'brand' },
      'brand-lg': { disabled: false, size: 'lg', variant: 'brand' },
      'brand-icon': { disabled: false, size: 'icon', variant: 'brand' },
      'brand-iconTouch': { disabled: false, size: 'iconTouch', variant: 'brand' },
      'brand-touch': { disabled: false, size: 'touch', variant: 'brand' },
      'brand-touchLg': { disabled: false, size: 'touchLg', variant: 'brand' },
      'disabled-default': { disabled: true, size: 'default', variant: 'default' },
    } as const;
    const presentation = context.variants.presentation ?? '';
    const presentationProps = presentations[presentation as keyof typeof presentations];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !presentationProps || !theme) return failClosed();
    const target = context.interactionTargetId;
    const hoverPresentations: Record<string, string> = {
      default: 'default-default',
      destructive: 'destructive-default',
      outline: 'outline-default',
      secondary: 'secondary-default',
      ghost: 'ghost-default',
      link: 'link-default',
      brand: 'brand-default',
      brandOutline: 'brandOutline-default',
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
        && (data === 'single' || presentation === 'default-default')
      : data === 'single'
        && theme === 'light'
        && (
          (interaction === 'hover' && hoverPresentations[target ?? ''] === presentation)
          || (interaction === 'focus-visible'
            && hoverPresentations[target ?? ''] === presentation
            && (target === 'default' || target === 'destructive'))
          || (interaction === 'pressed' && target === 'brand-touch' && presentation === 'brand-touch')
          || (interaction === 'selected' && target === 'pointer' && presentation === 'default-default')
          || (interaction === 'keyboard-navigation'
            && presentation === 'default-default'
            && (target === 'enter' || target === 'space'))
        );
    if (!validInteraction) return failClosed();
    return {
      props: {
        data,
        disabled: presentationProps.disabled,
        presentation,
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${presentation}:${theme}`,
        size: presentationProps.size,
        variant: presentationProps.variant,
      },
      captureSelector: '[data-testid="mf-fallback-button"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'mf-fallback.modal': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 fallback Modal state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/moduleFederation/fallback/Modal.tsx#FallbackDesignSystemModal'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
    ) {
      return failClosed();
    }
    const data = {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    }[context.states.data ?? ''];
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const phase = context.variants.phase === 'open' || context.variants.phase === 'closed'
      ? context.variants.phase
      : undefined;
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const selectedModes: Record<string, 'both' | 'open-change' | 'close' | 'none'> = {
      'close-both': 'both',
      'backdrop-both': 'both',
      'close-open-change': 'open-change',
      'close-on-close': 'close',
      'close-none': 'none',
    };
    const callbackMode = interaction === 'selected'
      ? selectedModes[target ?? '']
      : 'both';
    const validInteraction = interaction === 'default'
      ? target === undefined && (phase === 'open' || data === 'single')
      : data === 'single'
        && phase === 'open'
        && theme === 'light'
        && (
          ((interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
            && target === 'close')
          || (interaction === 'selected' && callbackMode !== undefined)
          || (interaction === 'keyboard-navigation'
            && (target === 'escape-close' || target === 'tab-loop' || target === 'shift-tab-loop'))
        );
    if (!validInteraction || !callbackMode) return failClosed();
    return {
      props: {
        callbackMode,
        data,
        initialOpen: phase === 'open',
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'image.lightbox': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 ImageLightbox state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/common/ImageLightbox.tsx#ImageLightbox'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'index,theme'
    ) {
      return failClosed();
    }
    const data = {
      single: 'single',
      populated: 'multiple-three',
      'maximum-supported': 'maximum-supported',
      'broken-image': 'broken-image',
    }[context.states.data ?? ''];
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const index = {
      only: 'only',
      first: 'first',
      middle: 'middle',
      last: 'last',
    }[context.variants.index ?? ''];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !index || !theme) return failClosed();

    const legalIndexes: Record<string, ReadonlySet<string>> = {
      single: new Set(['only']),
      'multiple-three': new Set(['first', 'middle', 'last']),
      'maximum-supported': new Set(['last']),
      'broken-image': new Set(['only']),
    };
    const pointerTargets = new Set(['close', 'prev', 'next']);
    const selectedTargetIndexes: Record<string, string> = {
      close: 'middle',
      backdrop: 'middle',
      'prev-first-to-last': 'first',
      'prev-middle-to-first': 'middle',
      'next-middle-to-last': 'middle',
      'next-last-to-first': 'last',
    };
    const keyboardTargetIndexes: Record<string, string> = {
      escape: 'middle',
      'arrow-left-first-to-last': 'first',
      'arrow-left-middle-to-first': 'middle',
      'arrow-right-middle-to-last': 'middle',
      'arrow-right-last-to-first': 'last',
      'tab-close-to-prev': 'middle',
      'tab-prev-to-next': 'middle',
      'tab-next-to-close': 'middle',
      'shift-tab-close-to-next': 'middle',
      'enter-close': 'middle',
      'enter-prev': 'middle',
      'enter-next': 'middle',
      'space-close': 'middle',
      'space-prev': 'middle',
      'space-next': 'middle',
    };
    const target = context.interactionTargetId;
    const validInteraction = interaction === 'default'
      ? target === undefined && legalIndexes[data].has(index)
      : data === 'multiple-three'
        && theme === 'light'
        && (
          ((interaction === 'hover' || interaction === 'focus-visible' || interaction === 'pressed')
            && index === 'middle'
            && pointerTargets.has(target ?? ''))
          || (interaction === 'selected' && selectedTargetIndexes[target ?? ''] === index)
          || (interaction === 'keyboard-navigation' && keyboardTargetIndexes[target ?? ''] === index)
        );
    if (!validInteraction) return failClosed();

    const initialIndexes: Record<string, Record<string, number>> = {
      single: { only: 0 },
      'multiple-three': { first: 0, middle: 1, last: 2 },
      'maximum-supported': { last: 9 },
      'broken-image': { only: 0 },
    };
    return {
      props: {
        data,
        initialIndex: initialIndexes[data][index],
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${index}:${theme}`,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'image.grid': (context) => {
    if (context.componentId !== 'src/components/common/ImageGrid.tsx#ImageGrid') {
      throw new Error('image.grid only supports ImageGrid');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('image.grid only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('image.grid only supports the theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      single: 'single',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      click: 'click',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('image.grid default state does not accept interaction targets');
    }
    if (interaction === 'click' && context.interactionTargetId !== 'image') {
      throw new Error(`image.grid expected image target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const images = data === 'empty'
      ? []
      : data === 'single'
        ? [IMAGE_GRID_LOCAL_ASSETS[0]]
        : data === 'populated'
          ? IMAGE_GRID_LOCAL_ASSETS.slice(0, 3)
          : data === 'maximum-supported'
            ? [...IMAGE_GRID_LOCAL_ASSETS, IMAGE_GRID_LOCAL_ASSETS[0]]
            : ['/__visual-qa__/image-grid-missing.svg'];
    return {
      props: { images },
      captureSelector: images.length > 0 ? '[data-skip-cheer-card-nav]' : undefined,
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-3 shadow-none',
      theme,
    };
  },
  'ranking.prediction': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/RankingPrediction.tsx#RankingPrediction',
    'ranking.prediction',
    'ranking-prediction-fallback',
    'ranking-prediction-probe',
    '순위 예측을 불러오는 중입니다.',
    'RankingPrediction 위임 경계가 준비되었습니다.',
  ),
  'ranking.share': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/prediction/RankingPredictionShare.tsx#RankingPredictionShare',
    'ranking.share',
    'ranking-prediction-share-fallback',
    'ranking-prediction-share-probe',
    '공유된 순위 예측을 불러오는 중입니다.',
    'RankingPredictionShare 위임 경계가 준비되었습니다.',
  ),
  'retro.authenticated-leaderboard': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/retro/AuthenticatedRetroLeaderboard.tsx#AuthenticatedRetroLeaderboard',
    'retro.authenticated-leaderboard',
    'authenticated-retro-leaderboard-fallback',
    'authenticated-retro-leaderboard-probe',
    '개인 랭킹을 불러오는 중입니다.',
    'AuthenticatedRetroLeaderboard 위임 경계가 준비되었습니다.',
  ),
  'retro.powerup-game-selector': (context) => {
    if (context.componentId !== 'src/components/retro/PowerupGameSelector.tsx#PowerupGameSelector'
      || Object.keys(context.variants).length > 0) {
      throw new Error('retro.powerup-game-selector only supports its declared data and interaction states');
    }
    requireStateValue(context, 'data', 'manual-required');
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    requireStateValue(context, 'system', 'online');
    return {
      props: {
        onSelectGame: () => {},
        selectedGameId: '',
      },
      captureSelector: '[data-testid="retro-powerup-game-selector"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme: 'dark',
    };
  },
  'retro.leaderboard': (context) => resolvePredictionRuntimeBoundary(
    context,
    'src/components/retro/RetroLeaderboard.tsx#RetroLeaderboard',
    'retro.leaderboard',
    'retro-leaderboard-fallback',
    'retro-leaderboard-probe',
    '레트로 랭킹을 불러오는 중입니다.',
    'RetroLeaderboard 위임 경계가 준비되었습니다.',
  ),
  'ranking.share-page': (context) => {
    if (context.componentId !== RANKING_SHARE_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('ranking.share-page only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const surfaceClassName = 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none';

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="ranking-share-route-loading"]',
        initialPathname: '/predictions/ranking/share/visual-qa-share/2026',
        surfaceClassName,
        theme,
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'ranking-share-page-runtime-probe',
          },
          'RankingPredictionShareRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="ranking-share-page-runtime-probe"]',
      initialPathname: '/predictions/ranking/share/visual-qa-share/2026',
      surfaceClassName,
      theme,
    };
  },
  'ranking.save-dialog': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 RankingPredictionSaveDialog state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/prediction/RankingPredictionSaveDialog.tsx#RankingPredictionSaveDialog'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
      || context.states.data !== 'single'
    ) {
      return failClosed();
    }
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const phase = {
      closed: 'closed',
      idle: 'idle',
      saving: 'saving',
    }[context.variants.phase ?? ''];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const pointerTargets: Record<string, ReadonlySet<string>> = {
      hover: new Set(['close', 'cancel', 'confirm']),
      'focus-visible': new Set(['close', 'cancel', 'confirm']),
      pressed: new Set(['close', 'cancel', 'confirm']),
      selected: new Set(['close', 'cancel', 'confirm', 'backdrop']),
      'keyboard-navigation': new Set([
        'escape',
        'tab-close-to-cancel',
        'tab-cancel-to-confirm',
        'shift-tab-close-to-confirm',
        'enter-confirm',
        'space-cancel',
      ]),
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : phase === 'idle'
        && theme === 'light'
        && pointerTargets[interaction]?.has(target ?? '') === true;
    if (!validInteraction) return failClosed();
    return {
      props: {
        initialOpen: phase !== 'closed',
        initialSaving: phase === 'saving',
        scenarioKey: `single:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: 'body',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-0 shadow-none',
      theme,
    };
  },
  'ranking.completion-panel': (context) => {
    const failClosed = (): never => {
      throw new Error(
        `지원하지 않는 RankingPredictionCompletionPanel state: ${JSON.stringify({ componentId: context.componentId, states: context.states, variants: context.variants, target: context.interactionTargetId })}`,
      );
    };
    if (
      context.componentId !== 'src/components/prediction/RankingPredictionCompletionPanel.tsx#RankingPredictionCompletionPanel'
      || Object.keys(context.states).sort().join(',') !== 'data,interactions'
      || Object.keys(context.variants).sort().join(',') !== 'phase,theme'
    ) {
      return failClosed();
    }
    const data = {
      'null-optional': 'null-optional',
      single: 'single',
      'long-korean': 'long-korean',
      'unbroken-token': 'unbroken-token',
    }[context.states.data ?? ''];
    const interaction = {
      default: 'default',
      hover: 'hover',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
      selected: 'selected',
      'keyboard-navigation': 'keyboard-navigation',
    }[context.states.interactions ?? ''];
    const phase = {
      complete: 'complete',
      'ready-to-save': 'ready-to-save',
      saved: 'saved',
    }[context.variants.phase ?? ''];
    const theme = context.variants.theme === 'light' || context.variants.theme === 'dark'
      ? context.variants.theme
      : undefined;
    if (!data || !interaction || !phase || !theme) return failClosed();
    const target = context.interactionTargetId;
    const targetPhases: Record<string, string> = {
      'complete-hover': 'complete',
      'save-hover': 'ready-to-save',
      'share-hover': 'saved',
      'complete-focus': 'complete',
      'save-focus': 'ready-to-save',
      'share-focus': 'saved',
      'complete-pressed': 'complete',
      'save-pressed': 'ready-to-save',
      'share-pressed': 'saved',
      'complete-click': 'complete',
      'save-click': 'ready-to-save',
      'share-click': 'saved',
      'complete-enter': 'complete',
      'complete-space': 'complete',
      'save-enter': 'ready-to-save',
      'save-space': 'ready-to-save',
      'share-enter': 'saved',
      'share-space': 'saved',
      'tab-save-share': 'ready-to-save',
      'shift-tab-share-save': 'ready-to-save',
    };
    const validInteraction = interaction === 'default'
      ? target === undefined
      : data === 'single'
        && theme === 'light'
        && targetPhases[target ?? ''] === phase;
    if (!validInteraction) return failClosed();
    return {
      props: {
        data,
        initialPhase: phase,
        scenarioKey: `${data}:${interaction}:${target ?? 'none'}:${phase}:${theme}`,
      },
      captureSelector: '[data-testid="ranking-completion-panel"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible rounded-none border-0 bg-background p-4 shadow-none',
      theme,
    };
  },
  'stadium.favorite-toggle': (context) => {
    const props = requireStateValueFromMap(context, 'data', {
      'error-503': { stateOverride: 'error' },
      loading: { stateOverride: 'loading' },
      empty: { favoriteIdsOverride: [] },
      single: { favoriteIdsOverride: ['visual-qa-stadium'] },
    });
    requireStateValue(context, 'permissions', 'user');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      submitting: 'submitting',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        ...props,
        onToggleOverride: interaction === 'submitting'
          ? () => new Promise<never>(() => {})
          : () => {},
        stadiumId: 'visual-qa-stadium',
        testId: 'visual-qa-stadium-favorite-toggle',
      },
      surfaceClassName: 'flex min-h-20 w-full max-w-[160px] items-center justify-center overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'route.not-found': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (
      interaction !== 'default'
      && context.interactionTargetId !== 'home'
      && context.interactionTargetId !== 'back'
    ) {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'simple-markdown.content': (context) => {
    const content = requireStateValueFromMap(context, 'data', simpleMarkdownContent);
    const omitFirstHeading = resolveDeclaredVariant(context, 'heading', {
      'keep-first': false,
      'omit-first': true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { content, omitFirstHeading },
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-card p-4 text-card-foreground shadow-none',
      theme,
    };
  },
  'common.end-of-feed': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-background p-0 text-foreground shadow-none',
      theme,
    };
  },
  'landing.footer': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      captureSelector: '[data-testid="landing-footer"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'common.deferred-markdown': (context) => {
    if (context.componentId !== 'src/components/common/DeferredMarkdown.tsx#DeferredMarkdown') {
      throw new Error('common.deferred-markdown only supports DeferredMarkdown');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('common.deferred-markdown only supports its data axis');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('common.deferred-markdown only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { content: deferredMarkdownCopy[data as keyof typeof deferredMarkdownCopy] },
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-background p-4 text-foreground shadow-none',
      theme,
    };
  },
  'gocheok.facility-guide': (context) => {
    if (context.componentId !== 'src/components/stadiums/gocheok/GocheokFacilityGuide.tsx#GocheokFacilityGuide') {
      throw new Error('gocheok.facility-guide only supports GocheokFacilityGuide');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('gocheok.facility-guide only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('gocheok.facility-guide only supports its theme variant');
    }
    const activeTab = requireStateValueFromMap<'entrances' | 'floors' | 'operations' | 'overview'>(context, 'data', {
      entrances: 'entrances',
      floors: 'floors',
      operations: 'operations',
      overview: 'overview',
    });
    const interaction = requireStateValueFromMap<'default' | 'tab-change'>(context, 'interactions', {
      default: 'default',
      'tab-change': 'tab-change',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('gocheok.facility-guide default state does not accept interaction targets');
    }
    if (interaction === 'tab-change' && context.interactionTargetId !== 'operations-tab') {
      throw new Error(`gocheok.facility-guide expected operations-tab target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        defaultTab: activeTab,
        mode: theme,
        onTabChange: (tab: string) => emitVisualQaInteraction(GOCHEOK_FACILITY_INTERACTION_EVENT, {
          value: `tab:${tab}`,
        }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: GOCHEOK_FACILITY_INTERACTION_EVENT,
        testId: 'visual-qa-gocheok-facility-interaction',
      }),
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'jamsil.baseball-field': (context) => {
    if (context.componentId !== 'src/components/stadiums/jamsil/JamsilBaseballField.tsx#JamsilBaseballField') {
      throw new Error('jamsil.baseball-field only supports JamsilBaseballField');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('jamsil.baseball-field only supports its data axis');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'scale'].includes(key))) {
      throw new Error('jamsil.baseball-field only supports mode and scale variants');
    }
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const mode = resolveDeclaredVariant<'dark' | 'light'>(context, 'mode', {
      dark: 'dark',
      light: 'light',
    });
    const scale = resolveDeclaredVariant(context, 'scale', {
      compact: 0.82,
      regular: 1,
    });
    return {
      props: { cx: 160, cy: 160, mode, scale },
      semanticHost: 'svg',
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-4 shadow-none',
      theme: mode,
    };
  },
  'jamsil.sun-overlay': (context) => {
    if (context.componentId !== 'src/components/stadiums/jamsil/JamsilSunOverlay.tsx#JamsilSunOverlay') {
      throw new Error('jamsil.sun-overlay only supports JamsilSunOverlay');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('jamsil.sun-overlay only supports its data axis');
    }
    if (Object.keys(context.variants).some((key) => !['mode', 'radius'].includes(key))) {
      throw new Error('jamsil.sun-overlay only supports mode and radius variants');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'boundary-angle': 'boundary-angle',
      single: 'single',
    });
    const mode = resolveDeclaredVariant<'dark' | 'light'>(context, 'mode', {
      dark: 'dark',
      light: 'light',
    });
    const radius = resolveDeclaredVariant(context, 'radius', {
      compact: 92,
      regular: 120,
    });
    return {
      props: {
        cx: 160,
        cy: 160,
        mode,
        radius,
        sunAngle: data === 'boundary-angle' ? 180 : 42,
      },
      semanticHost: 'svg',
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-background p-4 shadow-none',
      theme: mode,
    };
  },
  'seat-map-attribution': (context) => {
    if (context.componentId !== 'src/components/stadiumSeatMap/SeatMapAttribution.tsx#SeatMapAttribution') {
      throw new Error('seat-map-attribution only supports SeatMapAttribution');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('seat-map-attribution only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('seat-map-attribution only supports its theme variant');
    }
    const data = requireStateValueFromMap<'long-korean' | 'secondary-source' | 'single'>(context, 'data', {
      'long-korean': 'long-korean',
      'secondary-source': 'secondary-source',
      single: 'single',
    });
    const interaction = requireStateValueFromMap<'default' | 'focus-visible' | 'pressed'>(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('seat-map-attribution default state does not accept interaction targets');
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'source-link') {
      throw new Error(`seat-map-attribution expected source-link target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const sourceLabel = data === 'long-korean'
      ? '모바일에서도 여러 줄로 안전하게 표시되어야 하는 공식 좌석 배치 기준 자료'
      : 'Visual QA 공식 좌석 배치 기준 자료';
    const source = {
      prefixLabel: '좌석 배치 기준:',
      sourceLabel,
      sourceUrl: '#visual-qa-source',
    };
    return {
      props: {
        children: createElement('span', { className: 'ml-2 text-10' }, '시각 검증용 표면'),
        secondarySources: data === 'secondary-source' ? [{
          prefixLabel: '보조 참고:',
          sourceLabel: 'Visual QA 보조 자료',
          sourceUrl: '#visual-qa-secondary-source',
        }] : [],
        source,
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-background p-4 shadow-none',
      theme,
    };
  },
  'common.swipe-to-reveal-row': (context) => {
    if (context.componentId !== 'src/components/common/SwipeToRevealRow.tsx#SwipeToRevealRow') {
      throw new Error('common.swipe-to-reveal-row only supports SwipeToRevealRow');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('common.swipe-to-reveal-row only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('common.swipe-to-reveal-row only supports its theme variant');
    }
    const data = requireStateValueFromMap(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'default' | 'delete'>(context, 'interactions', {
      default: 'default',
      delete: 'delete',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('common.swipe-to-reveal-row default state does not accept interaction targets');
    }
    if (interaction === 'delete' && context.interactionTargetId !== 'delete') {
      throw new Error(`common.swipe-to-reveal-row expected delete target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        children: createElement(
          'div',
          { className: 'min-w-0 break-words px-4 py-4 text-sm font-semibold text-foreground [overflow-wrap:anywhere]' },
          swipeToRevealCopy[data as keyof typeof swipeToRevealCopy],
        ),
        onDelete: () => emitVisualQaInteraction(SWIPE_TO_REVEAL_INTERACTION_EVENT, { value: 'deleted' }),
      },
      companion: createElement(VisualQaInteractionMarker, {
        eventName: SWIPE_TO_REVEAL_INTERACTION_EVENT,
        testId: 'visual-qa-swipe-to-reveal-interaction',
      }),
      surfaceClassName: theme === 'dark'
        ? 'block min-h-0 w-full max-w-[640px] overflow-visible bg-background p-4 shadow-none [--cheer-card-bg:#0f172a]'
        : 'block min-h-0 w-full max-w-[640px] overflow-visible bg-background p-4 shadow-none [--cheer-card-bg:#ffffff]',
      theme,
    };
  },
  'coach-analysis.launcher': (context) => {
    if (context.componentId !== 'src/components/chatbot/CoachAnalysisDialogLauncher.tsx#CoachAnalysisDialogLauncher') {
      throw new Error('coach-analysis.launcher only supports CoachAnalysisDialogLauncher');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('coach-analysis.launcher only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('coach-analysis.launcher only supports its theme variant');
    }
    const data = requireStateValueFromMap<'empty' | 'long-korean' | 'maximum-supported' | 'single' | 'unbroken-token'>(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const targetId = context.interactionTargetId;
    if (interaction === 'default' && targetId !== undefined) {
      throw new Error('coach-analysis.launcher default state does not accept interaction targets');
    }
    if (interaction === 'click' && targetId !== 'open') {
      throw new Error(`coach-analysis.launcher expected open target, received ${targetId ?? '<missing>'}`);
    }
    const longCopy = data === 'long-korean'
      ? '모바일 화면에서도 AI 코치 상세 분석 버튼과 경기 메타데이터가 자연스럽게 줄바꿈되어야 합니다.'
      : data === 'unbroken-token'
        ? `COACH-${'X'.repeat(180)}`
        : null;
    return {
      props: {
        buttonLabel: longCopy || (data === 'maximum-supported' ? '경기 상세 분석 결과 확인하기' : 'AI 코치 분석 보기'),
        initialTeam: 'LG',
        homeTeamId: data === 'unbroken-token' ? `HOME-${'Y'.repeat(40)}` : 'LG',
        awayTeamId: data === 'unbroken-token' ? `AWAY-${'Z'.repeat(40)}` : 'KT',
        homeScore: data === 'maximum-supported' ? 999 : 3,
        awayScore: data === 'maximum-supported' ? 888 : 2,
        gameId: 'visual-qa-coach-analysis-game',
        gameDate: '2026-09-19',
        seasonId: 2026,
        leagueType: 'REGULAR',
        round: longCopy,
        gameNo: 1,
        homePitcher: data === 'unbroken-token' ? `PITCHER-${'H'.repeat(64)}` : '홍길동',
        awayPitcher: data === 'unbroken-token' ? `PITCHER-${'A'.repeat(64)}` : '김철수',
        isPastGame: data === 'single',
        isFutureGame: data === 'maximum-supported',
        gameStatusBucket: data === 'single' ? 'completed' : 'scheduled',
        initialHomeRank: data === 'maximum-supported' ? 999 : 2,
        initialAwayRank: data === 'maximum-supported' ? 888 : 5,
        initialWinProbabilityHome: data === 'maximum-supported' ? 99.9 : 54.2,
        initialDataQuality: data === 'empty' ? 'MANUAL_BASEBALL_DATA_REQUIRED' : 'complete',
        initialSupportedFactCount: data === 'maximum-supported' ? 999 : 12,
        initialUsedEvidence: data === 'empty' ? [] : ['local-visual-qa-fixture'],
        initialGroundingWarnings: data === 'empty' ? [MANUAL_BASEBALL_DATA_REQUIRED_CODE] : [],
        initialGroundingReasons: data === 'empty' ? ['operator-provided-data-required'] : [],
        initialFreshnessLabel: data === 'empty' ? null : '로컬 Visual QA fixture',
        fullWidth: data === 'long-korean' || data === 'unbroken-token',
      },
      captureSelector: '[data-testid="coach-analysis-open"], [data-testid="coach-analysis-dialog-loading"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'test-error.page': (context) => {
    if (context.componentId !== 'src/pages/TestError.tsx#TestError') {
      throw new Error('test-error.page only supports TestError');
    }
    if (Object.keys(context.states).some((key) => key !== 'interactions')) {
      throw new Error('test-error.page only supports its interactions state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('test-error.page only supports its theme variant');
    }
    const interaction = requireStateValueFromMap<'click' | 'default'>(context, 'interactions', {
      click: 'click',
      default: 'default',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('test-error.page default state does not accept interaction targets');
    }
    if (interaction === 'click' && ![
      'bad-request',
      'forbidden',
      'not-found',
      'server-error',
      'unauthorized',
    ].includes(context.interactionTargetId ?? '')) {
      throw new Error(`test-error.page received unsupported target ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[960px] overflow-visible bg-background p-4 text-foreground shadow-none',
      theme,
    };
  },
  'landing.static-leaf': (context) => {
    const selectors: Record<string, string> = {
      'src/components/landing/LandingStadiumSection.tsx#LandingStadiumSection': '[data-testid="landing-feature-05"]',
      'src/components/landing/phone/LandingPhoneBoardScreen.tsx#LandingPhoneBoardScreen': '.landing-phone-board-screen',
      'src/components/landing/phone/LandingPhoneHomeScreen.tsx#LandingPhoneHomeScreen': '.landing-phone-home-screen',
      'src/components/landing/phone/LandingPhoneMateScreen.tsx#LandingPhoneMateScreen': '.landing-phone-mate-screen',
    };
    if (selectors[context.componentId] === undefined) {
      throw new Error(`landing.static-leaf does not support ${context.componentId}`);
    }
    return resolveLandingStatic(context, selectors[context.componentId]);
  },
  'landing.page': (context) => {
    requireStateValue(context, 'data', 'populated');
    requireStateValue(context, 'interactions', 'default');
    return {
      props: {},
      captureSelector: '[data-testid="landing-page"]',
      initialPathname: '/',
      surfaceClassName: landingDirectSurface,
      theme: resolveLandingTheme(context),
    };
  },
  'landing.app-preview': (context) => resolveLandingStatic(
    context,
    '[data-testid="landing-app-preview"]',
    { fixedTheme: true },
  ),
  'landing.closing': (context) => resolveLandingStatic(
    context,
    '[data-testid="landing-closing"]',
    { fixedTheme: true },
  ),
  'landing.feature-section': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      populated: {
        description: '9개 KBO 구장의 좌석 뷰와 교통 정보를 한눈에 확인하세요.',
        title: '처음 가는 구장도\n단골처럼',
        visual: '공개 랜딩 기능 미리보기',
      },
      'long-korean': {
        description: '가장 좁은 모바일 화면에서도 기능 설명과 보조 정보가 서로 겹치지 않고 자연스럽게 여러 줄로 표시되어야 하는 긴 한국어 안내입니다.',
        title: '처음 방문하는 야구장에서도 좌석과 교통과 먹거리 정보를 놓치지 않는 아주 긴 기능 제목',
        visual: '모바일 화면에서 여러 줄로 표시되는 긴 한국어 시각 예시 카드',
      },
      'unbroken-token': {
        description: `LANDING-DESCRIPTION-${'UNBROKEN'.repeat(18)}`,
        title: `LANDING-TITLE-${'UNBROKEN'.repeat(18)}`,
        visual: `LANDING-VISUAL-${'UNBROKEN'.repeat(18)}`,
      },
    });
    const number = resolveDeclaredVariant(context, 'number', {
      '01': '01',
      '02': '02',
      '03': '03',
      '04': '04',
      '05': '05',
      '06': '06',
    } as const);
    const visualFirst = resolveDeclaredVariant(context, 'order', {
      'copy-first': false,
      'visual-first': true,
    });
    const tone = resolveDeclaredVariant(context, 'tone', {
      muted: 'muted',
      plain: 'plain',
    } as const);
    const supplement = resolveDeclaredVariant(context, 'supplement', {
      absent: undefined,
      present: createElement(
        'p',
        { className: 'landing-feature-description', 'data-testid': 'landing-copy-supplement' },
        copy.visual,
      ),
    });
    return {
      props: {
        copySupplement: supplement,
        description: copy.description,
        number,
        title: copy.title,
        tone,
        visual: createElement(
          'article',
          { className: 'landing-vignette-card p-5', 'data-testid': 'landing-visual-fixture' },
          copy.visual,
        ),
        visualFirst,
      },
      captureSelector: `[data-testid="landing-feature-${number}"]`,
      surfaceClassName: landingDirectSurface,
      theme: resolveLandingTheme(context),
    };
  },
  'landing.hero': (context) => {
    requireStateValue(context, 'data', 'populated');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      open: 'open',
      pressed: 'pressed',
    });
    if (interaction !== 'default' && context.interactionTargetId !== 'home') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {},
      captureSelector: '[data-testid="landing-hero"]',
      initialPathname: '/',
      surfaceClassName: landingDirectSurface,
      theme: resolveLandingTheme(context),
    };
  },
  'landing.offseason': (context) => resolveLandingStatic(
    context,
    '[data-testid="landing-offseason"]',
  ),
  'landing.phone-preview': (context) => resolveLandingStatic(
    context,
    '.landing-phone-frame',
    {
      fixedTheme: true,
      surfaceClassName: 'landing-phone-frame block min-h-0 w-full max-w-[320px] overflow-hidden p-0 shadow-none',
    },
  ),
  'landing.start-guide': (context) => resolveLandingStatic(
    context,
    '[data-testid="landing-start-guide"]',
  ),
  'landing.ticker': (context) => {
    requireStateValue(context, 'data', 'populated');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    if (interaction !== 'default' && context.interactionTargetId !== 'toggle') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {},
      captureSelector: '[data-testid="landing-score-ticker"]',
      surfaceClassName: landingDirectSurface,
    };
  },
  'landing.cheer-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-cheer-vignette',
  ),
  'landing.diary-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-diary-vignette',
  ),
  'landing.game-data-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-game-vignette',
  ),
  'landing.mate-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-mate-vignette',
  ),
  'landing.prediction-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-prediction-vignette',
  ),
  'landing.stadium-chips': (context) => resolveLandingStatic(
    context,
    '.landing-stadium-chips',
  ),
  'landing.stadium-vignette': (context) => resolveLandingStatic(
    context,
    '.landing-stadium-card',
  ),
  'layout.footer': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'terms-of-service.page': (context) => {
    requireStateValueFromMap(context, 'data', { single: 'single' });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'team.logo': (context) => {
    const dataState = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const teamVariant = resolveDeclaredVariant(context, 'team', teamLogoPopulatedData);
    if (dataState !== 'populated' && context.variants.team !== 'hanwha') {
      throw new Error(`지원하지 않는 TeamLogo 비정상 데이터 조합: data=${dataState}, team=${context.variants.team}`);
    }
    const data = dataState === 'populated' ? teamVariant : teamLogoStressData[dataState];
    const size = resolveDeclaredVariant(context, 'size', teamLogoSizes);
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { ...data, ...size },
      surfaceClassName: theme === 'dark'
        ? 'flex min-h-[320px] w-full max-w-sm items-center justify-center overflow-hidden bg-slate-950 p-4'
        : 'flex min-h-[320px] w-full max-w-sm items-center justify-center overflow-hidden bg-slate-100 p-4',
      theme,
    };
  },
  'team-recommendation.test': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'maximum-supported': 'maximum-supported',
      single: 'single',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    const presentation = resolveDeclaredVariant(context, 'presentation', teamRecommendationPresentations);
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const isResult = presentation.recommendedTeam !== undefined;
    if ((isResult && data !== 'maximum-supported') || (!isResult && data !== 'single')) {
      throw new Error(`지원하지 않는 팀 추천 화면 데이터 조합: data=${data}, presentation=${context.variants.presentation}`);
    }
    if (isResult && interaction === 'selected') {
      throw new Error(`지원하지 않는 팀 추천 선택 상태: presentation=${context.variants.presentation}`);
    }

    const initialState = isResult
      ? {
          questionTeamScores: Array.from({ length: 7 }, (_, index) => (
            index === 0
              ? Object.fromEntries(FRANCHISE_TEAM_IDS.map((teamId, teamIndex) => [
                  teamId,
                  teamId === presentation.recommendedTeam ? 100 : 80 - teamIndex,
                ]))
              : null
          )),
          recommendedTeam: presentation.recommendedTeam,
          showResult: true,
        }
      : {
          currentQuestion: presentation.questionIndex,
          selectedAnswer: interaction === 'selected' ? 0 : null,
        };

    return {
      props: {
        initialState,
        isOpen: true,
        onClose: () => {},
        onSelectTeam: () => {},
      },
      captureSelector: '[role="dialog"]',
      surfaceClassName: 'block min-h-0 w-full max-w-none overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'theme-toggle.button': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      selected: 'selected',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const usage = resolveDeclaredVariant<'default' | 'menu-panel' | 'private-navbar' | 'public-navbar'>(context, 'usage', {
      default: 'default',
      'menu-panel': 'menu-panel',
      'private-navbar': 'private-navbar',
      'public-navbar': 'public-navbar',
    });
    if (
      interaction !== 'default'
      && interaction !== 'selected'
      && context.interactionTargetId !== 'toggle'
    ) {
      throw new Error(`지원하지 않는 Visual QA theme toggle target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (
      interaction === 'selected'
      && context.interactionTargetId !== (theme === 'light' ? 'to-dark' : 'to-light')
    ) {
      throw new Error(`지원하지 않는 Visual QA theme toggle transition: ${context.interactionTargetId ?? '<missing>'}`);
    }

    const usageProps = {
      default: {},
      'menu-panel': {
        className: 'relative h-11 w-11 p-2.5 rounded-full transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50 text-gray-600 hover:text-gray-900 dark:text-white dark:hover:text-white hover:bg-gray-100 dark:hover:bg-input/50',
        iconClassName: 'h-6 w-6',
      },
      'private-navbar': {
        className: 'relative inline-flex h-10 w-10 shrink-0 transform-gpu items-center justify-center rounded-full p-2 transition-all duration-[220ms] ease-out motion-safe:hover:-translate-y-0.5 motion-safe:focus-visible:-translate-y-0.5 motion-reduce:transform-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 text-gray-500 hover:text-gray-900 dark:text-white dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8',
        iconClassName: 'h-5 w-5',
      },
      'public-navbar': {
        className: 'relative inline-flex h-10 w-10 items-center justify-center rounded-full p-2 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50 text-gray-500 hover:text-gray-900 dark:text-white dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8',
        iconClassName: 'h-5 w-5',
      },
    }[usage];

    return {
      props: usageProps,
      captureSelector: 'button[aria-label]',
      surfaceClassName: 'flex min-h-32 w-full max-w-[160px] items-center justify-center overflow-visible bg-white dark:bg-slate-950 p-8 shadow-none',
      theme,
    };
  },
  'ticket.upload-modal': (context) => {
    const dataState = requireStateValueFromMap(context, 'data', {
      'broken-image': 'broken-image',
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      'null-optional': 'null-optional',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      input: true,
      selected: true,
    });
    const gameId = resolveDeclaredVariant(context, 'gameMatch', {
      missing: null,
      present: 2026082301,
    });
    const result = dataState === 'single'
      || dataState === 'maximum-supported'
      || dataState === 'long-korean'
      || dataState === 'unbroken-token'
      || dataState === 'null-optional'
      ? ticketResultData[dataState]
      : null;
    const ticketData = result ? {
      ...result,
      gameId,
      peopleCount: dataState === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 1,
      price: dataState === 'maximum-supported' ? Number.MAX_SAFE_INTEGER : 25000,
      reservationNumber: dataState === 'null-optional' ? null : 'VISUAL-QA-RESERVATION',
      time: dataState === 'null-optional' ? null : '18:30',
      verificationToken: dataState === 'null-optional' ? null : 'visual-qa-token',
    } : null;
    const previewUrl = dataState === 'empty'
      ? null
      : dataState === 'broken-image'
        ? brokenVisualQaImage
        : ticketPreviewDataUrl;
    const analyzeTicketFile = async () => {
      if (system === 'offline') {
        throw new Error('네트워크 연결이 끊어졌습니다. 연결을 확인하고 다시 시도해주세요.');
      }
      if (system === 'timeout') return new Promise<never>(() => {});
      return ticketData ?? {
        ...ticketResultData.single,
        gameId: null,
        peopleCount: 1,
        price: 25000,
        reservationNumber: 'VISUAL-QA-RESERVATION',
        time: '18:30',
        verificationToken: 'visual-qa-token',
      };
    };
    return {
      props: {
        analyzeTicketFile,
        initialState: {
          analysisError: dataState === 'error-503'
            ? '티켓 분석 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.'
            : null,
          isLoading: dataState === 'loading',
          previewUrl,
          ticketData,
        },
        onConfirm: () => {},
        onOpenChange: () => {},
        onTicketAnalyzed: () => {},
        open: true,
        trigger: null,
      },
      captureSelector: '[data-testid="ticket-upload-dialog"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'auth.account-deletion-recovery': (context) => {
    const initialStateOverride = requireStateValueFromMap(context, 'data', {
      loading: {
        canRecover: false,
        error: '',
        isLoading: true,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '',
      },
      single: {
        canRecover: true,
        error: '',
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '2026-08-31T18:30:00+09:00',
      },
      'null-optional': {
        canRecover: true,
        error: '',
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '',
      },
      'long-latin': {
        canRecover: true,
        error: '',
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: `ACCOUNT-RECOVERY-SCHEDULE-${'2026-08-31T18:30:00+09:00'.repeat(10)}`,
      },
      'error-400': {
        canRecover: false,
        error: '유효하지 않거나 만료된 복구 링크입니다.',
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '',
      },
      'long-korean': {
        canRecover: false,
        error: '계정 복구 정보를 확인하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요. 같은 문제가 계속되면 로그인 화면으로 돌아가 새 복구 링크를 요청해 주세요.',
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '',
      },
      'unbroken-token': {
        canRecover: false,
        error: `ACCOUNT-RECOVERY-ERROR-${'UNBROKEN'.repeat(28)}`,
        isLoading: false,
        isRecovered: false,
        isRecovering: false,
        scheduledFor: '',
      },
      complete: {
        canRecover: true,
        error: '',
        isLoading: false,
        isRecovered: true,
        isRecovering: false,
        scheduledFor: '2026-08-31T18:30:00+09:00',
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      submitting: 'submitting',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    if (interaction !== 'default') {
      const staticTargets = new Set(['back', 'login', 'submit']);
      const expectedClickTarget = `submit-${system}`;
      const validTarget = interaction === 'submitting'
        ? context.interactionTargetId === expectedClickTarget
        : staticTargets.has(context.interactionTargetId ?? '');
      if (!validTarget) {
        throw new Error(`지원하지 않는 Visual QA account recovery target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    }
    const pending = () => new Promise<never>(() => {});
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        initialStateOverride,
        redirectPathOverride: '/mypage?view=accountSettings',
        runtimeOverride: {
          getRecoveryInfo: async () => ({ scheduledFor: '2026-08-31T18:30:00+09:00' }),
          navigate: () => {},
          requestRecovery: async () => {
            if (system === 'offline') {
              throw new Error('네트워크 연결이 끊어졌습니다. 연결을 확인하고 다시 시도해 주세요.');
            }
            if (system === 'timeout') await pending();
          },
        },
        tokenOverride: 'visual-qa-token',
      },
      captureSelector: '[data-testid="auth-shell"]',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.password-reset': (context) => {
    const visualQaStateOverride = requireStateValueFromMap(context, 'data', {
      empty: {
        email: '',
        emailError: '',
        isSubmitted: false,
        isLoading: false,
        error: null,
        successMessage: '',
      },
      single: {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: false,
        isLoading: false,
        error: null,
        successMessage: '',
      },
      loading: {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: false,
        isLoading: true,
        error: null,
        successMessage: '',
      },
      'error-422': {
        email: 'invalid-email',
        emailError: '올바른 이메일 형식으로 입력해주세요.',
        isSubmitted: false,
        isLoading: false,
        error: null,
        successMessage: '',
      },
      'error-503': {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: false,
        isLoading: false,
        error: '비밀번호 재설정 요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.',
        successMessage: '',
      },
      'long-korean': {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: false,
        isLoading: false,
        error: '모바일 화면에서도 오류 안내와 입력 영역, 재설정 버튼이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 비밀번호 재설정 안내입니다. 네트워크 상태를 확인한 뒤 잠시 후 다시 시도해주세요.',
        successMessage: '',
      },
      'unbroken-token': {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: false,
        isLoading: false,
        error: `PASSWORD-RESET-${'UNBROKEN'.repeat(28)}`,
        successMessage: '',
      },
      complete: {
        email: 'mobile@example.com',
        emailError: '',
        isSubmitted: true,
        isLoading: false,
        error: null,
        successMessage: '입력한 이메일 주소로 비밀번호 재설정 링크를 전송했습니다.',
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (interaction !== 'default') {
      const targets = new Set(['back', 'email', 'return-login', 'submit']);
      if (!targets.has(context.interactionTargetId ?? '')) {
        throw new Error(`지원하지 않는 Visual QA password-reset target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/password/reset',
      expectedSearch: '?redirect=%2Fmate',
      initialPathname: '/password/reset?redirect=%2Fmate',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.login': (context) => {
    const dataState = requireStateValueFromMap(context, 'data', {
      empty: {
        formData: { email: '', password: '' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: null,
      },
      single: {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: null,
      },
      loading: {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: true,
        error: null,
      },
      'error-401': {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: '이메일 또는 비밀번호가 올바르지 않습니다.',
      },
      'error-422': {
        formData: { email: 'invalid-email', password: 'short' },
        fieldErrors: {
          email: '올바른 이메일 형식으로 입력해주세요.',
          password: '비밀번호를 입력해주세요.',
        },
        isLoading: false,
        error: null,
      },
      'error-503': {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: '로그인 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
      },
      'long-korean': {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: '모바일 화면에서도 로그인 오류 안내와 입력 영역, 저장 옵션, 비밀번호 보기 버튼, 소셜 로그인 버튼이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 안내입니다. 계정 정보를 확인한 뒤 다시 시도해주세요.',
      },
      'unbroken-token': {
        formData: { email: 'mobile@example.com', password: 'VisualQa1!' },
        fieldErrors: { email: '', password: '' },
        isLoading: false,
        error: `LOGIN-${'UNBROKEN'.repeat(28)}`,
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (context.states.data === 'loading' && interaction !== 'default') {
      throw new Error(`지원하지 않는 Visual QA login interaction: data=loading, interactions=${interaction}`);
    }
    if (interaction !== 'default') {
      const targets = new Set([
        'email',
        'google',
        'home',
        'kakao',
        'naver',
        'password',
        'password-reset',
        'password-visibility',
        'remember-email',
        'signup',
        'submit',
      ]);
      if (!targets.has(context.interactionTargetId ?? '')) {
        throw new Error(`지원하지 않는 Visual QA login target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    }
    const rememberEmail = resolveDeclaredVariant(context, 'remember-email', {
      checked: true,
      unchecked: false,
    });
    const showPassword = resolveDeclaredVariant(context, 'visibility', {
      hidden: false,
      visible: true,
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        visualQaStateOverride: {
          ...dataState,
          showPassword,
          rememberEmail,
        },
      },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/login',
      expectedSearch: '?redirect=%2Fmate',
      initialPathname: '/login?redirect=%2Fmate',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.oauth-callback': (context) => {
    const visualQaStateOverride = requireStateValueFromMap(context, 'data', {
      loading: {
        phase: 'loading',
      },
      'error-400': {
        phase: 'error',
        errorCode: 'invalid_oauth2_request',
        title: '로그인 요청을 확인할 수 없습니다.',
        description: '로그인 페이지로 돌아가 소셜 로그인을 다시 시작해주세요.',
      },
      'error-401': {
        phase: 'error',
        errorCode: 'oauth2_auth_failed',
        title: '소셜 로그인 인증에 실패했습니다.',
        description: '소셜 계정 상태를 확인한 뒤 다시 시도해주세요.',
      },
      'error-503': {
        phase: 'error',
        errorCode: 'auth_session_not_established',
        title: '로그인 세션을 시작하지 못했습니다.',
        description: '잠시 후 로그인 페이지에서 다시 시도해주세요.',
      },
      'long-korean': {
        phase: 'error',
        errorCode: 'oauth2_auth_failed',
        title: '모바일 화면에서도 소셜 로그인 실패 제목과 안내 문구가 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 로그인 처리 실패 안내입니다.',
        description: '로그인 페이지로 돌아가는 버튼과 오류 안내 카드가 작은 화면에서도 분리되어 유지되는지 확인한 뒤 소셜 로그인을 다시 시도해주세요.',
      },
      'unbroken-token': {
        phase: 'error',
        errorCode: 'oauth2_auth_failed',
        title: `OAUTH-CALLBACK-${'UNBROKEN'.repeat(24)}`,
        description: `OAUTH-CALLBACK-DESCRIPTION-${'UNBROKEN'.repeat(20)}`,
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const data = context.states.data ?? '';
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA oauth-callback system state: data=${data}, system=${system}`);
    }
    if (data === 'loading' && interaction !== 'default') {
      throw new Error(`지원하지 않는 Visual QA oauth-callback interaction: data=${data}, interactions=${interaction}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'return-login') {
      throw new Error(`지원하지 않는 Visual QA oauth-callback target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/oauth/callback',
      expectedSearch: '?state=visual-qa-state',
      initialPathname: '/oauth/callback?state=visual-qa-state',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.signup': (context) => {
    const completeFormData = {
      name: '잠실직관러',
      handle: '@visual_qa',
      email: 'mobile@example.com',
      password: 'VisualQa1!abcd',
      confirmPassword: 'VisualQa1!abcd',
      favoriteTeam: 'LG 트윈스',
    };
    const emptyFieldErrors = {
      name: '',
      handle: '',
      email: '',
      password: '',
      confirmPassword: '',
      favoriteTeam: '',
    };
    const availableHandle = {
      state: 'available',
      message: '사용 가능한 핸들입니다.',
      normalized: '@visual_qa',
    };
    const idleEmail = { state: 'idle', message: '' };
    const dataState = requireStateValueFromMap(context, 'data', {
      empty: {
        formData: {
          name: '',
          handle: '@',
          email: '',
          password: '',
          confirmPassword: '',
          favoriteTeam: '',
        },
        fieldErrors: emptyFieldErrors,
        handleAvailability: { state: 'idle', message: '' },
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: null,
      },
      single: {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: false,
        isSuccess: false,
        error: null,
      },
      loading: {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: true,
        isSubmitDisabled: true,
        isSuccess: false,
        error: null,
      },
      'handle-checking': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: {
          state: 'checking',
          message: '핸들 사용 가능 여부를 확인하고 있습니다...',
          normalized: '@visual_qa',
        },
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: null,
      },
      'handle-taken': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: {
          state: 'taken',
          message: '이미 사용 중인 핸들입니다.',
          normalized: '@visual_qa',
        },
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: '이미 사용 중인 핸들입니다.',
      },
      'handle-error': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: {
          state: 'error',
          message: '핸들 중복 확인에 실패했습니다. 잠시 후 다시 시도해주세요.',
          normalized: '@visual_qa',
        },
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: null,
      },
      'email-taken': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: {
          state: 'taken',
          message: '이미 사용 중인 이메일입니다.',
          normalized: 'mobile@example.com',
        },
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: '이미 사용 중인 이메일입니다.',
      },
      'error-422': {
        formData: {
          name: '',
          handle: '@INVALID!',
          email: 'invalid-email',
          password: 'short',
          confirmPassword: 'different',
          favoriteTeam: '',
        },
        fieldErrors: {
          name: '닉네임을 입력해주세요.',
          handle: '핸들은 영문 소문자, 숫자, 밑줄만 사용할 수 있습니다.',
          email: '올바른 이메일 형식으로 입력해주세요.',
          password: '비밀번호는 12자 이상이며 대문자, 소문자, 숫자, 특수문자를 포함해야 합니다.',
          confirmPassword: '비밀번호가 일치하지 않습니다.',
          favoriteTeam: '응원팀을 선택해주세요.',
        },
        handleAvailability: { state: 'idle', message: '' },
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: false,
        error: null,
      },
      'error-503': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: false,
        isSuccess: false,
        error: '회원가입 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
      },
      'long-korean': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: false,
        isSuccess: false,
        error: '모바일 화면에서도 회원가입 오류 안내와 여섯 입력 영역, 중복 확인 안내, 비밀번호 보기 버튼, 응원팀 선택과 하단 작업이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 안내입니다. 입력 내용을 확인한 뒤 다시 시도해주세요.',
      },
      'unbroken-token': {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: false,
        isSuccess: false,
        error: `SIGNUP-${'UNBROKEN'.repeat(28)}`,
      },
      'no-team': {
        formData: { ...completeFormData, favoriteTeam: '없음' },
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: false,
        isSuccess: false,
        error: null,
      },
      complete: {
        formData: completeFormData,
        fieldErrors: emptyFieldErrors,
        handleAvailability: availableHandle,
        emailAvailability: idleEmail,
        isLoading: false,
        isSubmitDisabled: true,
        isSuccess: true,
        error: null,
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const dataName = context.states.data ?? '';
    if ((dataName === 'loading' || dataName === 'complete') && interaction !== 'default') {
      throw new Error(`지원하지 않는 Visual QA signup interaction: data=${dataName}, interactions=${interaction}`);
    }
    if (interaction !== 'default') {
      const target = context.interactionTargetId ?? '';
      const targets = new Set([
        'confirm-password',
        'confirm-password-visibility',
        'email',
        'favorite-team',
        'handle',
        'login',
        'name',
        'password',
        'password-visibility',
        'submit',
        'team-test',
      ]);
      if (!targets.has(target)) {
        throw new Error(`지원하지 않는 Visual QA signup target: ${target || '<missing>'}`);
      }
      const submitEnabledStates = new Set([
        'error-503',
        'long-korean',
        'no-team',
        'single',
        'unbroken-token',
      ]);
      if (target === 'submit' && !submitEnabledStates.has(dataName)) {
        throw new Error(`지원하지 않는 Visual QA signup submit interaction: data=${dataName}`);
      }
    }
    const visibility = resolveDeclaredVariant(context, 'visibility', {
      hidden: { showPassword: false, showConfirmPassword: false },
      'password-visible': { showPassword: true, showConfirmPassword: false },
      'confirm-visible': { showPassword: false, showConfirmPassword: true },
      'both-visible': { showPassword: true, showConfirmPassword: true },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        visualQaStateOverride: {
          ...dataState,
          ...visibility,
        },
      },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/signup',
      expectedSearch: '?redirect=%2Fmate',
      initialPathname: '/signup?redirect=%2Fmate',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.password-reset-confirm': (context) => {
    const dataState = requireStateValueFromMap(context, 'data', {
      empty: {
        token: 'visual-qa-token',
        formData: { newPassword: '', confirmPassword: '' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: null,
      },
      single: {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: null,
      },
      loading: {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: true,
        error: null,
      },
      'error-400': {
        token: '',
        formData: { newPassword: '', confirmPassword: '' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: '유효하지 않거나 만료된 비밀번호 재설정 링크입니다.',
      },
      'error-422': {
        token: 'visual-qa-token',
        formData: { newPassword: 'short', confirmPassword: 'different' },
        fieldErrors: {
          newPassword: '비밀번호는 12자 이상이며 대문자, 소문자, 숫자, 특수문자를 포함해야 합니다.',
          confirmPassword: '비밀번호가 일치하지 않습니다.',
        },
        isCompleted: false,
        isLoading: false,
        error: null,
      },
      'error-503': {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: '비밀번호 변경 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
      },
      'long-korean': {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: '모바일 화면에서도 비밀번호 변경 오류 안내와 두 입력 영역, 보기 버튼, 조건 목록이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 안내입니다. 링크를 다시 확인한 뒤 잠시 후 재시도해주세요.',
      },
      'unbroken-token': {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: false,
        isLoading: false,
        error: `PASSWORD-RESET-CONFIRM-${'UNBROKEN'.repeat(28)}`,
      },
      complete: {
        token: 'visual-qa-token',
        formData: { newPassword: 'VisualQa1!', confirmPassword: 'VisualQa1!' },
        fieldErrors: { newPassword: '', confirmPassword: '' },
        isCompleted: true,
        isLoading: false,
        error: null,
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (interaction !== 'default') {
      const targets = new Set([
        'back',
        'confirm-password',
        'confirm-visibility',
        'login',
        'new-password',
        'new-visibility',
        'submit',
      ]);
      if (!targets.has(context.interactionTargetId ?? '')) {
        throw new Error(`지원하지 않는 Visual QA password-reset-confirm target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    }
    const visibility = resolveDeclaredVariant(context, 'visibility', {
      hidden: { showNewPassword: false, showConfirmPassword: false },
      'new-visible': { showNewPassword: true, showConfirmPassword: false },
      'confirm-visible': { showNewPassword: false, showConfirmPassword: true },
      'both-visible': { showNewPassword: true, showConfirmPassword: true },
    });
    const isStaticVisibilityState = context.states.data === 'error-400'
      || context.states.data === 'complete';
    if (isStaticVisibilityState && context.variants.visibility !== 'hidden') {
      throw new Error(
        `지원하지 않는 Visual QA password-reset-confirm state: data=${context.states.data}, visibility=${context.variants.visibility}`,
      );
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {
        visualQaStateOverride: {
          ...dataState,
          ...visibility,
        },
      },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/password/reset/confirm',
      expectedSearch: '?token=visual-qa-token&redirect=%2Fmate',
      initialPathname: '/password/reset/confirm?token=visual-qa-token&redirect=%2Fmate',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.bootstrap-gate': (context) => {
    requireStateValue(context, 'permissions', 'anonymous');
    const bootstrap = resolveDeclaredVariant(context, 'bootstrap-state', {
      'defer-persisted': {
        description: '저장된 세션 힌트를 확인하기 위해 공개 화면 인증 초기화를 예약했습니다.',
        pathname: '/home',
        shouldMount: true,
      },
      'immediate-protected': {
        description: '보호된 화면의 인증 상태를 즉시 초기화합니다.',
        pathname: '/messages/@bega',
        shouldMount: true,
      },
      'injected-profile': {
        description: '테스트 인증 프로필을 적용하기 위해 인증 초기화를 마운트했습니다.',
        pathname: '/home',
        shouldMount: true,
      },
      'skip-backoff': {
        description: '최근 인증 실패의 backoff 계약에 따라 자동 초기화를 건너뜁니다.',
        pathname: '/messages/@bega',
        shouldMount: false,
      },
      'skip-public': {
        description: '저장된 인증 신호가 없는 공개 화면에서는 자동 초기화를 건너뜁니다.',
        pathname: '/home',
        shouldMount: false,
      },
    });
    return {
      props: {
        runtimeOverride: createElement(Fragment),
        shouldMountOverride: bootstrap.shouldMount,
      },
      captureSelector: '[data-testid="auth-bootstrap-gate-outcome"]',
      companion: createElement(
        'div',
        {
          className: 'min-w-0 max-w-full break-words rounded-xl border border-border bg-card p-4 text-center text-sm text-foreground [overflow-wrap:anywhere]',
          'data-testid': 'auth-bootstrap-gate-outcome',
          role: 'status',
        },
        bootstrap.description,
      ),
      expectedHash: '',
      expectedPathname: bootstrap.pathname,
      expectedSearch: '',
      initialPathname: bootstrap.pathname,
      surfaceClassName: 'flex min-h-48 w-[320px] max-w-none items-center overflow-visible bg-background p-4 shadow-none',
    };
  },
  'auth.layout': (context) => {
    const copy = requireStateValueFromMap(context, 'data', authLayoutCopy);
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      selected: true,
    });
    const showHomeButton = resolveDeclaredVariant(context, 'homeButton', {
      hidden: false,
      shown: true,
    });
    return {
      props: {
        children: createElement(
          'p',
          { className: 'min-w-0 break-words text-body text-foreground' },
          copy,
        ),
        showHomeButton,
      },
      captureSelector: '[data-testid="auth-shell"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'auth.oauth-email-challenge-panel': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'null-optional': 'null-optional',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const presentation = resolveDeclaredVariant(context, 'presentation', {
      expired: 'EXPIRED',
      'email-required': 'EMAIL_REQUIRED',
      'email-sent': 'EMAIL_SENT',
      verified: 'VERIFIED',
    });
    const reason = resolveDeclaredVariant(context, 'reason', {
      'email-required': 'oauth2_email_required',
      'verification-required': 'oauth2_email_verification_required',
    });
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      input: true,
      selected: true,
      submitting: true,
    });

    const sentData = data === 'single'
      || data === 'long-korean'
      || data === 'unbroken-token'
      || data === 'null-optional'
      ? oauthEmailSentData[data]
      : oauthEmailSentData.single;
    let currentChallenge = {
      challengeId: oauthEmailChallengeId,
      status: presentation,
      maskedEmail: presentation === 'EMAIL_SENT' ? sentData.maskedEmail : null,
      expiresAt: presentation === 'EMAIL_SENT' ? sentData.expiresAt : null,
    };
    const pending = () => new Promise<never>(() => {});
    const mutate = async () => {
      if (system === 'offline') {
        throw new Error('네트워크 연결이 끊어졌습니다. 연결을 확인하고 다시 시도해주세요.');
      }
      if (system === 'timeout') return pending();
      currentChallenge = {
        challengeId: oauthEmailChallengeId,
        status: 'EMAIL_SENT',
        maskedEmail: oauthEmailSentData.single.maskedEmail,
        expiresAt: oauthEmailSentData.single.expiresAt,
      };
      return { challengeId: oauthEmailChallengeId, status: 'EMAIL_SENT' };
    };
    const challengeClient = {
      getOAuthEmailChallenge: async () => {
        if (data === 'loading') return pending();
        if (data === 'error-503') {
          throw new Error('503: 이메일 확인 상태 서비스를 사용할 수 없습니다.');
        }
        return currentChallenge;
      },
      resendOAuthEmailChallenge: mutate,
      submitOAuthEmailChallengeEmail: mutate,
    };

    return {
      props: {
        challengeClient,
        challengeId: oauthEmailChallengeId,
        onReturnToLogin: () => {},
        reason,
      },
      captureSelector: '[data-testid="oauth-email-challenge-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'auth.oauth-email-confirm': (context) => {
    const visualQaStateOverride = requireStateValueFromMap(context, 'data', {
      loading: { phase: 'confirming', error: null },
      complete: { phase: 'verified', error: null },
      expired: { phase: 'expired', error: null },
      'error-503': {
        phase: 'error',
        error: '이메일 확인 서비스를 현재 사용할 수 없습니다. 잠시 후 다시 시도해주세요.',
      },
      'long-korean': {
        phase: 'error',
        error: '모바일 화면에서도 이메일 확인 오류 안내와 로그인으로 돌아가기 버튼이 서로 겹치지 않고 자연스럽게 줄바꿈되는지 확인하는 매우 긴 한국어 안내입니다. 링크와 네트워크 상태를 확인한 뒤 다시 시도해주세요.',
      },
      'unbroken-token': {
        phase: 'error',
        error: `OAUTH-EMAIL-CONFIRM-${'UNBROKEN'.repeat(24)}`,
      },
    });
    requireStateValue(context, 'permissions', 'anonymous');
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const data = context.states.data ?? '';
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA oauth-email-confirm system state: data=${data}, system=${system}`);
    }
    if (data === 'loading' && interaction !== 'default') {
      throw new Error(`지원하지 않는 Visual QA oauth-email-confirm interaction: data=${data}, interactions=${interaction}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'return-login') {
      throw new Error(`지원하지 않는 Visual QA oauth-email-confirm target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="auth-shell"]',
      expectedHash: '',
      expectedPathname: '/oauth/email/confirm',
      expectedSearch: '?token=visual-qa-token',
      initialPathname: '/oauth/email/confirm?token=visual-qa-token',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'auth.email-verification-confirm': (context) => buildEmailVerificationConfirmAdapter(context, 'container'),
  'auth.email-verification-confirm-view': (context) => buildEmailVerificationConfirmAdapter(context, 'view'),
  'auth.protected-route': (context) => {
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const authState = resolveDeclaredVariant(context, 'auth-state', {
      'auth-loading': 'auth-loading',
      'bootstrap-pending': 'bootstrap-pending',
      ready: 'ready',
    });
    const declaredStates: Record<string, {
      isAuthLoading: boolean;
      isLoggedIn: boolean;
      shouldAttemptBootstrap: boolean;
    }> = {
      'anonymous:auth-loading': {
        isAuthLoading: true,
        isLoggedIn: false,
        shouldAttemptBootstrap: false,
      },
      'anonymous:bootstrap-pending': {
        isAuthLoading: false,
        isLoggedIn: false,
        shouldAttemptBootstrap: true,
      },
      'anonymous:ready': {
        isAuthLoading: false,
        isLoggedIn: false,
        shouldAttemptBootstrap: false,
      },
      'user:auth-loading': {
        isAuthLoading: true,
        isLoggedIn: true,
        shouldAttemptBootstrap: false,
      },
      'user:ready': {
        isAuthLoading: false,
        isLoggedIn: true,
        shouldAttemptBootstrap: false,
      },
    };
    const stateOverride = declaredStates[`${permission}:${authState}`];
    if (stateOverride === undefined) {
      throw new Error(`지원하지 않는 Visual QA route-guard state: ${permission}:${authState}`);
    }
    const isLoading = !stateOverride.isLoggedIn
      && (stateOverride.isAuthLoading || stateOverride.shouldAttemptBootstrap);
    const isLoginRequired = !stateOverride.isLoggedIn && !isLoading;
    const outletOverride = stateOverride.isLoggedIn
      ? createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-emerald-200 [overflow-wrap:anywhere]',
          'data-testid': 'protected-route-outlet',
          role: 'status',
        },
        stateOverride.isAuthLoading
          ? '인증된 사용자는 백그라운드 인증 확인 중에도 보호된 화면을 유지합니다.'
          : '인증된 사용자에게 보호된 화면이 표시됩니다.',
      )
      : undefined;
    return {
      props: {
        outletOverride,
        spinnerMinDurationMs: 0,
        stateOverride,
      },
      captureSelector: isLoading
        ? '[role="status"]'
        : isLoginRequired
          ? '[data-testid="protected-route-login-required"]'
          : '[data-testid="protected-route-outlet"]',
      expectedHash: '#thread',
      expectedPathname: '/messages/@bega',
      expectedSearch: '?from=protected',
      initialPathname: '/messages/@bega?from=protected#thread',
      semanticHost: 'protected-route',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-slate-950 p-0 shadow-none',
      theme: 'dark',
    };
  },
  'auth.public-only-route': (context) => {
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const authState = resolveDeclaredVariant(context, 'auth-state', {
      'auth-loading': 'auth-loading',
      'login-error': 'login-error',
      ready: 'ready',
      'redirect-fallback': 'redirect-fallback',
      'redirect-pending': 'redirect-pending',
      'redirect-query': 'redirect-query',
    });
    const validStates = new Set([
      'anonymous:auth-loading',
      'anonymous:login-error',
      'anonymous:ready',
      'user:auth-loading',
      'user:login-error',
      'user:redirect-fallback',
      'user:redirect-pending',
      'user:redirect-query',
    ]);
    const stateKey = `${permission}:${authState}`;
    if (!validStates.has(stateKey)) {
      throw new Error(`지원하지 않는 Visual QA route-guard state: ${stateKey}`);
    }
    const isLoggedIn = permission === 'user';
    const isLoading = authState === 'auth-loading';
    const isErrorBypass = authState === 'login-error';
    const isRedirect = authState.startsWith('redirect-');
    const initialPathname = authState === 'redirect-query'
      ? '/login?redirect=%2Fmessages%2F%40bega%3Ffrom%3Dlogin%23thread'
      : isErrorBypass
        ? '/login?error=oauth2_auth_failed'
        : '/login';
    const redirectDestination = authState === 'redirect-query'
      ? { hash: '#thread', pathname: '/messages/@bega', search: '?from=login' }
      : authState === 'redirect-pending'
        ? { hash: '#sessions', pathname: '/mypage', search: '?tab=security' }
        : { hash: '', pathname: '/home', search: '' };
    const authStateOverride = {
      authBootstrapMode: 'immediate',
      isAuthLoading: isLoading,
      isLoggedIn,
      pendingLoginRedirect: authState === 'redirect-pending'
        ? '/mypage?tab=security#sessions'
        : null,
    };
    const outletOverride = !isLoading && !isRedirect
      ? createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-center text-sky-200 [overflow-wrap:anywhere]',
          'data-testid': 'public-only-route-outlet',
          role: 'status',
        },
        isErrorBypass && isLoggedIn
          ? '로그인 오류를 확인할 수 있도록 인증된 세션에서도 로그인 화면을 유지합니다.'
          : isErrorBypass
            ? '로그인 오류가 포함된 공개 인증 화면을 표시합니다.'
            : '로그인하지 않은 사용자에게 공개 인증 화면을 표시합니다.',
      )
      : undefined;
    const companion = isRedirect
      ? createElement(
        'div',
        {
          className: 'min-w-0 break-words rounded-xl border border-slate-700 bg-slate-900 p-4 text-center text-slate-200 [overflow-wrap:anywhere]',
          'data-testid': 'public-only-route-redirect-outcome',
          role: 'status',
        },
        authState === 'redirect-query'
          ? '요청한 로그인 후 경로로 이동했습니다.'
          : authState === 'redirect-pending'
            ? '저장된 로그인 후 경로로 이동했습니다.'
            : '기본 로그인 후 화면으로 이동했습니다.',
      )
      : undefined;
    return {
      props: {
        authStateOverride,
        outletOverride,
        spinnerMinDurationMs: 0,
      },
      captureSelector: isLoading
        ? '[role="status"]'
        : isRedirect
          ? '[data-testid="public-only-route-redirect-outcome"]'
          : '[data-testid="public-only-route-outlet"]',
      companion,
      expectedHash: isRedirect ? redirectDestination.hash : '',
      expectedPathname: isRedirect ? redirectDestination.pathname : '/login',
      expectedSearch: isRedirect
        ? redirectDestination.search
        : isErrorBypass
          ? '?error=oauth2_auth_failed'
          : '',
      initialPathname,
      semanticHost: 'public-only-auth-route',
      surfaceClassName: 'flex min-h-[844px] w-[320px] max-w-none items-center overflow-visible bg-slate-950 p-4 shadow-none',
      theme: 'dark',
    };
  },
  'auth.session-boundary': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      single: '인증 세션 경계 안의 앱 콘텐츠입니다.',
      'long-korean': '인증 세션 경계 안에 있는 매우 긴 앱 콘텐츠 안내 문구도 모바일 화면의 가로 폭을 밀어내지 않고 자연스럽게 여러 줄로 표시되어야 합니다.',
      'unbroken-token': `AUTH-SESSION-CHILD-${'UNBROKEN'.repeat(30)}`,
    });
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const dialog = resolveDeclaredVariant(context, 'dialog', {
      closed: 'closed',
      open: 'open',
    });
    if ((permission === 'user' && dialog === 'open')
      || (dialog === 'open' && context.states.data !== 'single')) {
      throw new Error(
        `지원하지 않는 Visual QA auth-session state: ${permission}:${context.states.data}:${dialog}`,
      );
    }
    const isOpen = dialog === 'open';
    return {
      props: {
        children: createElement(
          'main',
          {
            className: 'flex min-h-[844px] w-[320px] min-w-0 items-center justify-center bg-background p-4 text-foreground',
            'data-testid': 'auth-session-boundary-child',
          },
          createElement(
            'div',
            { className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center [overflow-wrap:anywhere]' },
            data,
          ),
        ),
        stateOverride: {
          pendingLoginRedirect: isOpen ? '/messages/@bega?from=session#thread' : null,
          showLoginRequiredDialog: isOpen,
        },
      },
      captureSelector: isOpen
        ? '[data-testid="prediction-login-required-dialog"]'
        : '[data-testid="auth-session-boundary-child"]',
      initialPathname: '/messages/@bega?from=session#thread',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
    };
  },
  'auth.sign-up-status-panel': (context) => {
    const outcome = resolveDeclaredVariant(context, 'outcome', {
      error: 'error',
      idle: 'idle',
      success: 'success',
    });
    if (outcome === 'error') {
      return {
        props: {
          error: requireStateValueFromMap(context, 'data', signUpStatusErrorCopy),
          isSuccess: false,
        },
        captureSelector: '[data-slot="auth-status-panel"]',
        surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
      };
    }
    requireStateValue(context, 'data', 'single');
    return {
      props: {
        error: null,
        isSuccess: outcome === 'success',
      },
      captureSelector: outcome === 'idle'
        ? '[data-vqa-harness-surface]'
        : '[data-slot="auth-status-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'common.coach-markdown': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: '',
      'long-korean': '## 경기 운영 안내\n\n모바일 화면에서도 문단과 목록이 자연스럽게 이어지는지 확인하기 위한 충분히 긴 한국어 설명입니다.\n\n- 첫 번째 확인 항목\n- 두 번째 확인 항목',
      'maximum-supported': '## 종합 안내\n\n| 구분 | 값 |\n| --- | --- |\n| 상태 | 정상 |\n| 다음 행동 | 계속 진행 |\n\n> 중요한 안내입니다.\n\n1. 첫 번째\n2. 두 번째\n\n[도움말](https://example.invalid/help)과 `inline code`를 함께 표시합니다.',
      single: '간단한 **공통 안내**입니다.',
      'unbroken-token': `MARKDOWN-${'X'.repeat(240)}`,
    });
    const format = resolveDeclaredVariant(context, 'format', {
      paragraph: 'paragraph',
      'rich-gfm': 'rich-gfm',
    });
    return {
      props: {
        children: format === 'paragraph' && data
          ? data.replace(/^##?\s+/gm, '').replace(/^[-\d.]+\s+/gm, '')
          : data,
        className: 'vqa-coach-markdown min-w-0 break-words',
      },
      captureSelector: data ? '.vqa-coach-markdown' : '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-4 shadow-none',
    };
  },
  'common.empty-state': (context) => {
    const copy = requireStateValueFromMap(context, 'data', commonCopy);
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      selected: true,
    });
    return {
      props: {
        action: resolveDeclaredVariant(context, 'action', {
          missing: undefined,
          present: createElement(
            'button',
            {
              className: 'min-h-11 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'data-testid': 'common-empty-state-action',
              onClick: () => {},
              type: 'button',
            },
            '다시 확인',
          ),
        }),
        description: resolveDeclaredVariant(context, 'description', {
          missing: undefined,
          present: copy.description,
        }),
        icon: resolveDeclaredVariant(context, 'icon', {
          missing: undefined,
          present: createElement('span', { 'aria-hidden': true, className: 'text-2xl font-black' }, '!'),
        }),
        testId: 'common-empty-state',
        title: copy.title,
        tone: resolveDeclaredVariant(context, 'tone', {
          danger: 'danger',
          neutral: 'neutral',
          warning: 'warning',
        }),
      },
      captureSelector: '[data-testid="common-empty-state"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'common.error-boundary': (context) => {
    const message = requireStateValueFromMap(context, 'data', {
      'long-korean': '모바일 화면에서 오류 경계의 긴 진단 문구와 복구 표면을 확인하기 위한 테스트 오류입니다.',
      single: 'Visual QA boundary error',
      'unbroken-token': `BOUNDARY-${'X'.repeat(180)}`,
    });
    const outcome = resolveDeclaredVariant(context, 'outcome', {
      content: 'content',
      'custom-fallback': 'custom-fallback',
      'default-fallback': 'default-fallback',
    });
    if (outcome === 'content') {
      return {
        props: {
          children: createElement('p', { 'data-testid': 'error-boundary-content' }, message),
        },
        captureSelector: '[data-testid="error-boundary-content"]',
      };
    }
    return {
      props: {
        children: createElement(VisualQaThrowingState, { message }),
        fallback: outcome === 'custom-fallback'
          ? createElement(
            'div',
            {
              className: 'max-w-sm rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800',
              'data-testid': 'error-boundary-custom-fallback',
            },
            '사용자 지정 오류 화면',
          )
          : undefined,
      },
      captureSelector: outcome === 'custom-fallback'
        ? '[data-testid="error-boundary-custom-fallback"]'
        : '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'common.error-boundary-fallback': (context) => ({
    props: {
      errorId: requireStateValueFromMap(context, 'data', {
        'long-korean': '오류-식별자-모바일-장문-상태-2026-08-23',
        'null-optional': undefined,
        single: 'error-1234',
        'unbroken-token': `ERROR-ID-${'X'.repeat(180)}`,
      }),
      onRetry: () => {},
    },
    captureSelector: '[data-vqa-harness-surface]',
    surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
  }),
  'common.error-feedback-panel': (context) => ({
    props: {
      errorId: requireStateValueFromMap(context, 'data', {
        'long-korean': '오류-식별자-모바일-장문-상태-2026-08-23',
        'null-optional': undefined,
        single: 'error-1234',
        'unbroken-token': `ERROR-FEEDBACK-${'X'.repeat(180)}`,
      }),
      onReload: resolveDeclaredVariant(context, 'reloadAction', {
        missing: null,
        present: () => {},
      }),
      onRetry: resolveDeclaredVariant(context, 'retryAction', {
        missing: undefined,
        present: () => {},
      }),
      source: resolveDeclaredVariant(context, 'source', {
        api: 'api',
        runtime: 'runtime',
        'unhandled-rejection': 'unhandled_rejection',
      }),
      submitFeedback: requireStateValueFromMap(context, 'system', {
        offline: async (): Promise<boolean> => false,
        online: async (): Promise<boolean> => true,
        timeout: (): Promise<boolean> => new Promise<boolean>(() => {}),
      }),
    },
    captureSelector: '[data-testid="error-feedback"]',
    surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
  }),
  'common.lazy-emoji-picker': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      populated: 'populated',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const group = resolveDeclaredVariant(context, 'group', {
      baseball: 'baseball',
      faces: 'faces',
      fun: 'fun',
      reactions: 'reactions',
      recent: 'recent',
    });
    const size = resolveDeclaredVariant(context, 'size', {
      default: { height: 400, width: 300 },
      'minimum-input': { height: 40, width: 40 },
      'oversized-input': { height: 4096, width: 4096 },
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      input: 'input',
      pressed: 'pressed',
      selected: 'selected',
    });

    const isSearchState = ['empty', 'long-korean', 'single', 'unbroken-token'].includes(data);
    if (
      (data === 'maximum-supported' && group !== 'recent')
      || (data === 'populated' && group === 'recent')
      || (isSearchState && group !== 'baseball')
    ) {
      throw new Error(`지원하지 않는 Visual QA variant combination: data=${data}, group=${group}`);
    }

    const recentEmojis = [
      '⚾', '🏟️', '📣', '🔥', '👏', '🙌', '💪', '🏆', '🎯',
      '🚀', '⭐', '🥎', '🎉', '🎊', '🥇', '📢', '😀', '😆',
    ];
    const query = {
      empty: '검색결과없음',
      'long-korean': '이 검색어는 결과 없이 매우 길게 이어져도 모바일 검색 입력 안에서 안전하게 유지됩니다',
      'maximum-supported': '',
      populated: '',
      single: 'baseball',
      'unbroken-token': `EMOJI-SEARCH-${'UNBROKEN'.repeat(18)}`,
    }[data];
    const availableGroups = data === 'maximum-supported'
      ? ['recent', 'baseball', 'faces', 'reactions', 'fun']
      : ['baseball', 'faces', 'reactions', 'fun'];
    const emojiCount = data === 'maximum-supported' ? 18 : data === 'populated' ? 16 : data === 'single' ? 1 : 0;
    const targetId = context.interactionTargetId;
    const groupTarget = targetId?.match(/^group-(recent|baseball|faces|reactions|fun)$/)?.[1];
    const emojiTargetIndex = Number(targetId?.match(/^emoji-(\d+)$/)?.[1]);
    const targetIsValid = interaction === 'default'
      ? targetId === undefined
      : interaction === 'input'
        ? targetId === 'search'
        : targetId === 'search'
          ? ['focus-visible', 'hover'].includes(interaction)
          : groupTarget
            ? availableGroups.includes(groupTarget)
            : Number.isInteger(emojiTargetIndex) && emojiTargetIndex >= 0 && emojiTargetIndex < emojiCount;
    if (!targetIsValid) {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${targetId ?? '<missing>'}`);
    }

    return {
      props: {
        height: size.height,
        isDarkMode: theme === 'dark',
        onEmojiSelect: () => {},
        visualQaStateOverride: {
          activeGroupId: group,
          query,
          recentEmojis: data === 'maximum-supported' ? recentEmojis : [],
        },
        width: size.width,
      },
      captureSelector: '[data-testid="lazy-emoji-picker"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
  'common.optimized-image': (context) => {
    const src = requireStateValueFromMap(context, 'data', {
      'broken-image': brokenVisualQaImage,
      populated: validVisualQaImage,
    });
    const dimensions = resolveDeclaredVariant(context, 'dimensions', {
      landscape: { height: 180, width: 320 },
      square: { height: 256, width: 256 },
    });
    const webp = resolveDeclaredVariant(context, 'webp', {
      missing: undefined,
      present: src,
    });
    return {
      props: {
        alt: 'Visual QA image',
        className: 'vqa-optimized-image max-w-full rounded-xl',
        priority: resolveDeclaredVariant(context, 'priority', {
          eager: true,
          lazy: false,
        }),
        src,
        webpSrc: webp,
        ...dimensions,
      },
      captureSelector: '.vqa-optimized-image',
    };
  },
  'common.profile-image': (context) => ({
    props: {
      ...requireStateValueFromMap(context, 'data', {
        'broken-image': { src: brokenVisualQaImage, username: '베가' },
        'missing-image': { src: undefined, username: '베가' },
        'null-optional': { src: null, username: undefined },
        populated: { src: validVisualQaImage, username: '베가' },
      }),
      alt: '베가 프로필',
      className: 'vqa-profile-image ring-1 ring-border',
      size: resolveDeclaredVariant(context, 'size', {
        lg: 'lg',
        md: 'md',
        sm: 'sm',
        xl: 'xl',
        xs: 'xs',
      }),
    },
    captureSelector: '.vqa-profile-image',
  }),
  'profile.block-button': (context) => {
    if (context.componentId !== 'src/components/profile/BlockButton.tsx#BlockButton') {
      throw new Error('profile.block-button only supports BlockButton');
    }
    const relation = resolveDeclaredVariant(context, 'relation', {
      blocked: 'blocked',
      unblocked: 'unblocked',
    });
    const size = resolveDeclaredVariant<'sm' | 'default' | 'lg'>(context, 'size', {
      default: 'default',
      lg: 'lg',
      sm: 'sm',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = context.states.interactions ?? 'default';
    if (!['default', 'selected'].includes(interaction)) {
      throw new Error(`지원하지 않는 Visual QA profile.block-button interaction: ${interaction}`);
    }

    return {
      props: {
        handle: 'visualqa-target',
        initialBlocked: relation === 'blocked',
        onBlockChange: () => {},
        size,
        userName: '비주얼 QA 대상',
        variant: 'ghost',
        visualQaToggleBlock: async () => ({
          blocked: relation !== 'blocked',
          blockedCount: relation === 'blocked' ? 0 : 1,
        }),
      },
      captureSelector: '[data-vqa-harness-surface]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-profile@example.com',
          handle: 'visualqa-viewer',
          id: 900010,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
  'profile.follow-button': (context) => {
    if (context.componentId !== 'src/components/profile/FollowButton.tsx#FollowButton') {
      throw new Error('profile.follow-button only supports FollowButton');
    }
    const relation = resolveDeclaredVariant(context, 'relation', {
      available: 'available',
      following: 'following',
      'following-static': 'following-static',
    });
    const size = resolveDeclaredVariant<'sm' | 'default' | 'lg'>(context, 'size', {
      default: 'default',
      lg: 'lg',
      sm: 'sm',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const interaction = context.states.interactions ?? 'default';
    if (!['default', 'selected'].includes(interaction)) {
      throw new Error(`지원하지 않는 Visual QA profile.follow-button interaction: ${interaction}`);
    }
    const initialFollowing = relation !== 'available';
    const initialNotify = relation === 'following';

    return {
      props: {
        handle: 'visualqa-target',
        initialFollowing,
        initialNotify,
        onFollowChange: () => {},
        showNotifyOption: relation !== 'following-static',
        size,
        visualQaFollowToggle: async () => ({
          followerCount: initialFollowing ? 124 : 125,
          following: !initialFollowing,
          followingCount: 37,
          notifyNewPosts: false,
        }),
        visualQaNotifyToggle: async () => ({
          followerCount: 125,
          following: true,
          followingCount: 37,
          notifyNewPosts: !initialNotify,
        }),
      },
      captureSelector: '[data-vqa-harness-surface]',
      harnessAuthState: {
        user: {
          email: 'visual-qa-profile@example.com',
          handle: 'visualqa-viewer',
          id: 900010,
          name: '비주얼 QA 사용자',
          role: 'ROLE_USER',
        },
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible bg-transparent p-4 shadow-none',
      theme,
    };
  },
  'common.qr-code': (context) => ({
    props: {
      ...resolveDeclaredVariant(context, 'palette', {
        brand: { bgColor: '#ecfdf5', fgColor: '#1f5c4a' },
        default: { bgColor: '#ffffff', fgColor: '#000000' },
        inverse: { bgColor: '#111827', fgColor: '#ffffff' },
      }),
      className: 'vqa-qr-code max-w-full',
      level: resolveDeclaredVariant(context, 'level', {
        H: 'H',
        L: 'L',
        M: 'M',
        Q: 'Q',
      }),
      size: resolveDeclaredVariant(context, 'size', {
        large: 320,
        small: 96,
        touch: 256,
      }),
      value: requireStateValueFromMap(context, 'data', {
        'long-latin': `https://begabaseball.example/visual-qa/${'segment-'.repeat(16)}`,
        'maximum-supported': `MAX-${'M'.repeat(900)}`,
        single: 'BEGA',
        'unbroken-token': `QR-${'X'.repeat(180)}`,
      }),
    },
    captureSelector: '.vqa-qr-code',
  }),
  'figma.image-with-fallback': (context) => ({
    props: {
      alt: resolveDeclaredVariant(context, 'alt', {
        empty: '',
        'long-korean': '모바일 화면에서도 이미지의 목적을 충분히 설명하는 긴 한국어 대체 문구',
        single: 'Visual QA image',
      }),
      className: 'vqa-figma-image max-w-full rounded-xl',
      src: requireStateValueFromMap(context, 'data', {
        'broken-image': brokenVisualQaImage,
        populated: validVisualQaImage,
      }),
      style: resolveDeclaredVariant(context, 'dimensions', {
        landscape: { height: 180, width: 320 },
        square: { height: 256, width: 256 },
      }),
    },
    captureSelector: '.vqa-figma-image',
  }),
  'leaderboard-page': (context) => {
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    return {
      props: {
        runtimeLoader: phase === 'fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
      },
      captureSelector: phase === 'fallback'
        ? '[data-testid="leaderboard-page-loading-fallback"]'
        : '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'leaderboard-page-runtime': (context) => {
    const authPhase = resolveLeaderboardRuntimeAuth(context);
    return {
      props: {
        authStateOverride: {
          currentUserHandle: authPhase === 'public' ? undefined : 'visualqa-user',
          isAuthLoading: authPhase === 'auth-loading',
          isLoggedIn: authPhase !== 'public',
        },
        deferFooter: false,
        authenticatedRuntimeLoader: authPhase === 'authenticated-fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
        authenticatedStateOverride: {
          activePowerups: ['MAGIC_BAT'],
          onUsePowerup: async () => {},
          powerups: {
            GOLDEN_GLOVE: 1,
            MAGIC_BAT: 2,
            SCOUTER: 0,
          },
          stats: {
            accuracy: 91.7,
            correctPredictions: 110,
            currentStreak: 12,
            experiencePoints: 8700,
            handle: 'visualqa-user',
            level: 31,
            maxStreak: 25,
            monthlyScore: 543210,
            nextLevelExp: 10000,
            profileImageUrl: context.states.data === 'broken-image'
              ? 'data:image/png;base64,bm90LXZhbGlk'
              : undefined,
            rank: 1,
            rankTitle: 'HALL_OF_FAME',
            seasonScore: 987654,
            totalPredictions: 120,
            totalScore: 987654,
            userName: '비주얼 QA',
            weeklyScore: 123456,
          },
        },
        leaderboardStateOverride: resolveLeaderboardRuntimeData(context),
      },
      captureSelector: '[data-testid="leaderboard-page-runtime"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'stadium.map-fallback': (context) => {
    if (context.componentId !== 'src/components/stadium/StadiumMapFallback.tsx#StadiumMapFallback'
      || Object.keys(context.states).some((key) => !['data', 'interactions', 'system'].includes(key))
      || Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('stadium.map-fallback only supports its declared data, interaction, system, and theme axes');
    }
    const data = requireStateValueFromMap<'long-korean' | 'null-optional' | 'populated' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      'null-optional': 'null-optional',
      populated: 'populated',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap<'error-recoverable' | 'missing' | 'offline'>(context, 'system', {
      'error-recoverable': 'error-recoverable',
      missing: 'missing',
      offline: 'offline',
    });
    const interaction = requireStateValueFromMap<'default' | 'retry'>(context, 'interactions', {
      default: 'default',
      retry: 'retry',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const canRetry = system !== 'missing';
    if (interaction === 'default' && context.interactionTargetId !== undefined) {
      throw new Error('stadium.map-fallback default state does not accept interaction targets');
    }
    if (interaction === 'retry' && (!canRetry || context.interactionTargetId !== 'retry')) {
      throw new Error(`stadium.map-fallback retry requires a retryable reason and the retry target, received ${context.interactionTargetId ?? '<missing>'}`);
    }
    const hasCoordinates = data !== 'null-optional';
    return {
      props: {
        reason: system === 'offline' ? 'offline' : system === 'error-recoverable' ? 'unavailable' : 'missing-key',
        stadiumName: data === 'long-korean'
          ? '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 합성 구장 이름'
          : data === 'unbroken-token'
            ? `STADIUM_${'UNBROKEN'.repeat(18)}`
            : '합성 구장',
        lat: hasCoordinates ? 37.5001 : null,
        lng: hasCoordinates ? 127.0001 : null,
        onRetry: () => undefined,
        isRetrying: false,
      },
      captureSelector: '[data-testid="stadium-map-fallback"]',
      surfaceClassName: 'block min-h-0 w-full max-w-2xl overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'loading.no-props': () => ({ props: {} }),
  'loading.spinner': (context) => ({
    props: {
      ...resolveLoadingSpinnerCopy(context),
      size: resolveDeclaredVariant(context, 'size', {
        sm: 'sm',
        md: 'md',
        lg: 'lg',
      }),
      variant: resolveDeclaredVariant(context, 'variant', {
        app: 'app',
        auth: 'auth',
        inline: 'inline',
      }),
      fullScreen: resolveDeclaredVariant(context, 'fullScreen', {
        false: false,
        true: true,
      }),
      minDurationMs: resolveDeclaredVariant(context, 'delay', {
        delayed: 60,
        immediate: 0,
      }),
      showTagline: resolveDeclaredVariant(context, 'showTagline', {
        false: false,
        true: true,
      }),
      className: resolveDeclaredVariant(context, 'hostClass', {
        default: '',
        transition: 'transition-colors duration-200',
      }),
    },
    surfaceClassName: 'block min-h-0 w-full overflow-visible p-0',
  }),
  'login-required.dialog': (context) => {
    requireStateValue(context, 'permissions', 'anonymous');
    return {
      props: {
        open: true,
        onOpenChange: () => {},
        onCancel: () => {},
        redirectPath: '/prediction',
      },
      captureSelector: '[data-testid="prediction-login-required-dialog"]',
    };
  },
  'notice.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const visualQaStateOverride = data === 'loading'
      ? { phase: 'fallback' as const }
      : {
        phase: 'runtime' as const,
        runtime: {
          phase: 'resolved' as const,
          posts: visualQaNoticePosts.single,
          userRole: undefined,
        },
      };
    return {
      props: { visualQaStateOverride },
      captureSelector: data === 'loading'
        ? '[data-testid="notice-page-fallback"]'
        : '[data-testid="notice-page-runtime"]',
      expectedHash: '',
      expectedPathname: '/notice',
      expectedSearch: '',
      initialPathname: '/notice',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'notice.runtime': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const userRole = requireStateValueFromMap(context, 'permissions', {
      admin: 'ROLE_ADMIN',
      anonymous: undefined,
      'super-admin': 'ROLE_SUPER_ADMIN',
      user: 'ROLE_USER',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA notice system state: data=${data}, system=${system}`);
    }

    const resolvedData = new Set([
      'empty',
      'long-korean',
      'maximum-supported',
      'single',
      'unbroken-token',
    ]).has(data);
    const postData = new Set([
      'long-korean',
      'maximum-supported',
      'single',
      'unbroken-token',
    ]).has(data);
    const isPrivileged = userRole === 'ROLE_ADMIN' || userRole === 'ROLE_SUPER_ADMIN';
    const allowedTargets = new Set<string>();
    if (data !== 'loading') allowedTargets.add('refresh');
    if (isPrivileged) allowedTargets.add('write');
    if (data === 'maximum-supported') {
      allowedTargets.add('post-page-2-first');
    } else if (postData) {
      allowedTargets.add('post-first');
    }
    if (data === 'maximum-supported') {
      ['previous', 'page-1', 'page-2', 'page-3', 'next'].forEach((target) => allowedTargets.add(target));
    }
    if (interaction === 'selected') {
      if (data !== 'maximum-supported' || context.interactionTargetId !== 'select-page-3') {
        throw new Error(`지원하지 않는 Visual QA notice selected target: ${context.interactionTargetId ?? '<missing>'}`);
      }
    } else if (interaction !== 'default' && !allowedTargets.has(context.interactionTargetId ?? '')) {
      throw new Error(`지원하지 않는 Visual QA notice interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }

    const visualQaStateOverride = data === 'loading'
      ? { phase: 'loading' as const, userRole }
      : data === 'error-503'
        ? { phase: 'error' as const, userRole }
        : {
          currentPage: data === 'maximum-supported' ? 2 : 1,
          phase: 'resolved' as const,
          posts: visualQaNoticePosts[data as keyof typeof visualQaNoticePosts],
          userRole,
        };
    if (resolvedData && visualQaStateOverride.phase !== 'resolved') {
      throw new Error(`Visual QA notice resolved fixture is missing: ${data}`);
    }
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="notice-page-runtime"]',
      expectedHash: '',
      expectedPathname: '/notice',
      expectedSearch: '',
      initialPathname: '/notice',
      surfaceClassName: 'block min-h-[844px] w-[320px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'offseason.home.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveVisualQaOffseasonTheme(context);
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? { phase: 'fallback' as const }
          : {
            phase: 'runtime' as const,
            runtime: {
              currentTime: '2026-02-26T00:00:00.000Z',
              data: {
                movements: visualQaOffseasonMovements.single,
                awards: [makeVisualQaAward(1)],
                rankings: [makeVisualQaRanking(1)],
              },
              isLargeScreen: false,
              phase: 'resolved' as const,
            },
          },
      },
      captureSelector: data === 'loading'
        ? '[data-testid="offseason-home-page-fallback"]'
        : '[data-testid="offseason-home-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason',
      expectedSearch: '',
      initialPathname: '/offseason',
      surfaceClassName: offseasonMobileSurface,
      theme,
    };
  },
  'offseason.home': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const validSystem = data === 'loading'
      ? system === 'timeout'
      : data === 'empty'
        ? system === 'online' || system === 'offline'
        : system === 'online';
    if (!validSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason home system state: data=${data}, system=${system}`);
    }
    requireOffseasonInteraction(context, ['home-back', 'list-link']);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const currentTime = resolveDeclaredVariant(context, 'openingState', {
      started: '2026-08-27T00:00:00.000Z',
      upcoming: '2026-02-26T00:00:00.000Z',
    });
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? {
            currentTime,
            isLargeScreen: !isMobile,
            phase: 'loading' as const,
          }
          : {
            currentTime,
            data: visualQaOffseasonHomeData(context),
            isLargeScreen: !isMobile,
            phase: 'resolved' as const,
          },
      },
      captureSelector: '[data-testid="offseason-home-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason',
      expectedSearch: '',
      initialPathname: '/offseason',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.primary': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    requireOffseasonInteraction(context, ['home-back', 'list-link']);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const openingState = resolveDeclaredVariant(context, 'openingState', {
      started: 'started',
      upcoming: 'upcoming',
    });
    const homeData = visualQaOffseasonHomeData(context);
    return {
      props: {
        awards: homeData.awards,
        bigEvents: homeData.movements.filter((movement) => movement.isBigEvent).slice(0, 4),
        daysUntilOpening: openingState === 'started' ? -152 : 30,
        formatRemarks: (value: string) => value,
        getTeamName: (value: string) => value,
        isLargeScreen: !isMobile,
        isLoading: data === 'loading',
        movementsCount: homeData.movements.length,
        onNavigateHome: () => {},
        onNavigateList: () => {},
        rankings: homeData.rankings,
        statusDateLabel: data === 'unbroken-token'
          ? `VISUAL-QA-DATE-${'UNBROKEN'.repeat(14)}`
          : '2026. 8. 27.',
      },
      captureSelector: '[data-testid="offseason-home-primary-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.news': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    requireOffseasonInteraction(context, ['list-link']);
    const movements = data === 'loading' ? [] : resolveVisualQaOffseasonMovements(context);
    return {
      props: {
        bigEvents: movements.filter((movement) => movement.isBigEvent).slice(0, 4),
        formatRemarks: (value: string) => value,
        getTeamName: (value: string) => value,
        isLoading: data === 'loading',
        movementsCount: movements.length,
        onNavigateList: () => {},
      },
      captureSelector: '[data-testid="offseason-home-news-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.home.highlights': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const homeData = visualQaOffseasonHomeData(context);
    const isMobile = resolveVisualQaOffseasonLayout(context);
    return {
      props: {
        awards: homeData.awards,
        // The static postseason bracket only renders for this season.
        completedSeasonYear: 2025,
        isLargeScreen: !isMobile,
        rankings: homeData.rankings,
      },
      captureSelector: '[data-testid="offseason-home-highlights-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.page': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      loading: 'loading',
      single: 'single',
    });
    const theme = resolveVisualQaOffseasonTheme(context);
    return {
      props: {
        visualQaStateOverride: data === 'loading'
          ? { phase: 'fallback' as const }
          : {
            phase: 'runtime' as const,
            runtime: {
              isFetching: false,
              isMobile: true,
              movements: visualQaOffseasonMovements.single,
              phase: 'resolved' as const,
            },
          },
      },
      captureSelector: data === 'loading'
        ? '[data-testid="offseason-list-page-fallback"]'
        : '[data-testid="offseason-list-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason/list',
      expectedSearch: '',
      initialPathname: '/offseason/list',
      surfaceClassName: offseasonMobileSurface,
      theme,
    };
  },
  'offseason.list': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason list system state: data=${data}, system=${system}`);
    }
    requireOffseasonInteraction(
      context,
      [
        'back',
        'search',
        'team-filter',
        'sort-latest',
        'sort-amount',
        'sort-headline',
        'section-all',
        'section-fa',
        'section-trade',
        'section-foreign',
        'section-release',
        'section-military',
        'big-only',
        'reset',
      ],
      ['default', 'hover', 'focus-visible', 'pressed', 'input', 'selected'],
    );
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const baseOverride = {
      isFetching: false,
      isMobile,
    };
    const visualQaStateOverride = data === 'loading'
      ? { ...baseOverride, phase: 'loading' as const }
      : data === 'error-503'
        ? { ...baseOverride, error: resolveOffseasonError(context), phase: 'error' as const }
        : {
          ...baseOverride,
          movements: resolveVisualQaOffseasonMovements(context),
          phase: 'resolved' as const,
        };
    return {
      props: { visualQaStateOverride },
      captureSelector: '[data-testid="offseason-list-runtime"]',
      expectedHash: '',
      expectedPathname: '/offseason/list',
      expectedSearch: '',
      initialPathname: '/offseason/list',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.content': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      'error-503': 'error-503',
      loading: 'loading',
      'long-korean': 'long-korean',
      'maximum-supported': 'maximum-supported',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const system = requireStateValueFromMap(context, 'system', {
      offline: 'offline',
      online: 'online',
      timeout: 'timeout',
    });
    const expectedSystem = data === 'loading'
      ? 'timeout'
      : data === 'error-503'
        ? 'offline'
        : 'online';
    if (system !== expectedSystem) {
      throw new Error(`지원하지 않는 Visual QA offseason list content system state: data=${data}, system=${system}`);
    }
    const hasActiveFilters = resolveDeclaredVariant(context, 'activeFilters', {
      absent: false,
      present: true,
    });
    const isMobile = resolveVisualQaOffseasonLayout(context);
    const interactionTargets = data === 'error-503'
      ? ['retry']
      : data === 'empty' && hasActiveFilters
        ? ['reset']
        : ['movement-first'];
    requireOffseasonInteraction(context, interactionTargets, ['default', 'hover', 'focus-visible', 'pressed', 'open']);
    return {
      props: {
        bigOnly: hasActiveFilters,
        error: data === 'error-503' ? resolveOffseasonError(context) : undefined,
        filteredList: new Set(['loading', 'error-503', 'empty']).has(data)
          ? []
          : resolveVisualQaOffseasonMovements(context),
        hasActiveFilters,
        hasSearchTerm: hasActiveFilters,
        isError: data === 'error-503',
        isLoading: data === 'loading',
        isMobile,
        onReset: () => {},
        onRetry: () => {},
        onSortChange: () => {},
        sortOrder: 'latest',
      },
      captureSelector: '[data-testid="offseason-list-content-runtime"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.desktop-table': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    const sortOrder = resolveDeclaredVariant(context, 'sortOrder', {
      amount: 'amount',
      headline: 'headline',
      latest: 'latest',
    });
    requireOffseasonInteraction(context, ['movement-first', 'sort-amount', 'sort-latest'], ['default', 'hover', 'focus-visible', 'pressed', 'selected']);
    return {
      props: {
        movements,
        onSelect: () => {},
        onSortChange: () => {},
        sortOrder,
      },
      captureSelector: '[data-testid="offseason-desktop-table"]',
      surfaceClassName: 'block min-h-[640px] w-[1024px] max-w-none overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.mobile-cards': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    requireOffseasonInteraction(context, ['movement-first'], ['default', 'hover', 'focus-visible', 'pressed', 'open']);
    return {
      props: { movements, onSelect: () => {} },
      captureSelector: '[data-testid="offseason-mobile-cards"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.insights': (context) => {
    const movements = resolveVisualQaOffseasonMovements(context);
    requireOffseasonInteraction(context, movements.length > 0 ? ['headline-first'] : []);
    return {
      props: { movements, onSelect: () => {} },
      captureSelector: '[data-testid="offseason-insights-panel"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.list.detail': (context) => {
    const movement = resolveVisualQaOffseasonMovements(context)[0];
    requireOffseasonInteraction(context, ['close', 'source-link']);
    const details = resolveDeclaredVariant(context, 'details', {
      complete: movement,
      minimal: {
        ...movement,
        announcedAt: null,
        contractTerm: null,
        contractValue: null,
        counterpartyDetails: null,
        counterpartyTeam: null,
        optionDetails: null,
        sourceLabel: null,
        sourceUrl: null,
      },
    });
    return {
      props: {
        isMobile: resolveVisualQaOffseasonLayout(context),
        movement: details,
        onOpenChange: () => {},
        open: true,
      },
      captureSelector: '[data-testid="offseason-movement-detail"]',
      surfaceClassName: offseasonMobileSurface,
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.pill': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', {
        'long-korean': '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 Visual QA 배지 문구',
        single: 'Visual QA 배지',
        'unbroken-token': `VISUAL-QA-${'UNBROKEN'.repeat(20)}`,
      }),
      className: 'border border-primary/20 bg-primary/10 px-3 py-1 text-caption font-bold text-primary',
    },
    surfaceClassName: 'flex min-h-24 w-[320px] items-center justify-center overflow-visible bg-transparent p-4',
    theme: resolveVisualQaOffseasonTheme(context),
  }),
  'offseason.section-pill': (context) => {
    requireStateValue(context, 'data', 'single');
    return {
      props: {
        section: resolveDeclaredVariant(context, 'section', {
          fa: 'FA',
          foreign: '외국인',
          military: '군 관련',
          other: '기타',
          release: '방출/웨이버',
          trade: '트레이드',
        }),
      },
      surfaceClassName: 'flex min-h-24 w-[320px] items-center justify-center overflow-visible bg-transparent p-4',
      theme: resolveVisualQaOffseasonTheme(context),
    };
  },
  'offseason.empty': (context) => {
    requireStateValue(context, 'data', 'empty');
    return {
      props: {
        hasSearchTerm: resolveDeclaredVariant(context, 'hasSearchTerm', {
          false: false,
          true: true,
        }),
        hasActiveFilters: resolveDeclaredVariant(context, 'hasActiveFilters', {
          false: false,
          true: true,
        }),
        onReset: () => {},
      },
    };
  },
  'offseason.error': (context) => ({
    props: {
      error: resolveOffseasonError(context),
      onRetry: () => {},
    },
  }),
  'ranking.item': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      hover: true,
      pressed: true,
    });
    const team = requireStateValueFromMap(context, 'data', {
      empty: null,
      'long-korean': {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: '모바일 화면에서도 팀명과 순위 조작 버튼이 겹치지 않아야 하는 매우 긴 한국어 구단 이름',
        shortName: TEAM_DATA_BASE.SS.name,
      },
      single: {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: TEAM_DATA_BASE.SS.fullName,
        shortName: TEAM_DATA_BASE.SS.name,
      },
      'unbroken-token': {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: `RANKING-ITEM-${'X'.repeat(180)}`,
        shortName: TEAM_DATA_BASE.SS.name,
      },
    });
    const alreadySaved = resolveDeclaredVariant(context, 'mode', {
      editable: false,
      'read-only': true,
    });
    const movement = resolveDeclaredVariant(context, 'movement', {
      dragging: 'dragging',
      idle: 'idle',
      'recently-moved': 'recently-moved',
    });
    const teamId = team?.id ?? null;
    return {
      props: {
        alreadySaved,
        draggedTeamId: movement === 'dragging' ? teamId : null,
        index: resolveDeclaredVariant(context, 'rank', {
          divider: 5,
          first: 0,
          last: 9,
          'playoff-last': 4,
        }),
        lastMovedTeamId: movement === 'recently-moved' ? teamId : null,
        onDragTeamChange: () => {},
        onMoveTeamByStep: () => {},
        onMoveTeamToIndex: () => {},
        onRemove: () => {},
        team,
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'ranking.result-panel': (context) => {
    const dataState = context.states.data;
    const baseDetails = dataState === 'maximum-supported'
      ? FRANCHISE_TEAM_IDS.map((teamId) => ({
        teamId,
        teamName: TEAM_DATA_BASE[teamId]?.fullName ?? teamId,
      }))
      : dataState === 'single'
        ? [{ teamId: 'LG', teamName: TEAM_DATA_BASE.LG.fullName }]
        : dataState === 'long-korean'
          ? [{
            teamId: 'SS',
            teamName: '모바일 화면에서도 안전하게 말줄임되는 매우 긴 한국어 구단 표시 이름',
          }]
          : dataState === 'unbroken-token'
            ? [{ teamId: 'KIA', teamName: `RANKING-TEAM-${'X'.repeat(180)}` }]
            : dataState === 'empty' || dataState === 'null-optional'
              ? []
              : (() => {
                throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
              })();
    const accuracy = resolveDeclaredVariant(context, 'accuracy', {
      exact: 'exact',
      'missing-rank': 'missing-rank',
      mismatch: 'mismatch',
    });
    const teamDetails = baseDetails.map((detail, index) => ({
      ...detail,
      currentRank: accuracy === 'exact'
        ? index + 1
        : accuracy === 'missing-rank'
          ? null
          : ((index + 1) % Math.max(baseDetails.length, 2)) + 1,
      lastSeasonRank: index + 1,
    }));
    return {
      props: {
        result: {
          createdAt: '2026-08-23T00:00:00Z',
          exactMatchCount: accuracy === 'exact' ? teamDetails.length : 0,
          id: 1,
          seasonYear: resolveDeclaredVariant(context, 'season', {
            'boundary-maximum': 9999,
            current: 2026,
          }),
          settledAt: '2026-08-23T00:00:00Z',
          shareId: 'visual-qa-ranking',
          teamDetails: dataState === 'null-optional' ? undefined : teamDetails,
          teamIdsInOrder: teamDetails.map(({ teamId }) => teamId),
        },
      },
      captureSelector: '[data-testid="ranking-result-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'retro.animated-crown': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroAnimatedCrownCopy),
      'data-testid': 'retro-animated-crown',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-animated-crown"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ffd700]',
  }),
  'retro.combo-animation': (context) => {
    const streakValues = resolveDeclaredVariant(context, 'streakTier', retroComboStreaks);
    return {
      props: {
        autoHideMs: null,
        containerTestId: 'retro-combo-animation',
        onComplete: () => {},
        particleRandom: () => 0.25,
        score: resolveDeclaredVariant(context, 'score', retroComboScores),
        show: true,
        streak: requireStateValueFromMap(context, 'data', streakValues),
      },
      captureSelector: '[data-testid="retro-combo-animation"]',
      surfaceClassName: 'relative block h-[568px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
    };
  },
  'retro.dot-matrix-text': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroDotMatrixCopy),
      'data-testid': 'retro-dot-matrix-text',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-dot-matrix-text"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ff80ff]',
  }),
  'retro.flicker-text': (context) => ({
    props: {
      $active: resolveDeclaredVariant(context, 'active', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroFlickerCopy),
      'data-testid': 'retro-flicker-text',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-flicker-text"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#00ffff]',
  }),
  'retro.glitch-wrapper': (context) => ({
    props: {
      $active: resolveDeclaredVariant(context, 'active', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroGlitchCopy),
      'data-testid': 'retro-glitch-wrapper',
      style: {
        animationPlayState: 'paused',
        background: '#10102a',
        border: '2px solid #ff00ff',
        color: '#00ffff',
        padding: '12px',
      },
    },
    captureSelector: '[data-testid="retro-glitch-wrapper"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.leaderboard-decorations': () => ({
    props: {},
    captureSelector: '[data-testid="retro-leaderboard-decorations"]',
    surfaceClassName: 'relative block h-[568px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.leaderboard-footer-panels': (context) => ({
    props: {
      ...resolveDeclaredVariant(context, 'inventory', retroFooterInventories),
      containerTestId: 'retro-leaderboard-footer-panels',
      hotStreaks: requireStateValueFromMap(context, 'data', retroFooterHotStreaks),
      onUsePowerup: resolveDeclaredVariant(context, 'handler', {
        missing: undefined,
        present: async () => {},
      }),
    },
    captureSelector: '[data-testid="retro-leaderboard-footer-panels"]',
    surfaceClassName: 'block w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.leaderboard-row': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      hover: true,
    });
    const rank = resolveDeclaredVariant(context, 'rankTier', {
      first: 1,
      other: 42,
      second: 2,
      third: 3,
    });
    return {
      props: {
        containerTestId: 'retro-leaderboard-row',
        entry: {
          ...requireStateValueFromMap(context, 'data', retroLeaderboardRowData),
          rank,
          rankChange: resolveDeclaredVariant(context, 'rankChange', {
            down: -3,
            steady: undefined,
            up: 3,
          }),
        },
        isCurrentUser: resolveDeclaredVariant(context, 'currentUser', {
          false: false,
          true: true,
        }),
        rank,
      },
      captureSelector: '[data-testid="retro-leaderboard-row"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'retro.leaderboard-rules-overlay': () => ({
    props: { onClose: () => {} },
    captureSelector: '[data-testid="retro-leaderboard-rules-overlay"]',
    surfaceClassName: 'relative block h-[620px] w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-0',
  }),
  'retro.level-badge': (context) => {
    const tierValues = resolveDeclaredVariant(context, 'tier', retroLevelValues);
    return {
      props: {
        className: undefined,
        compact: resolveDeclaredVariant(context, 'compact', {
          false: false,
          true: true,
        }),
        containerTestId: 'retro-level-badge',
        level: requireStateValueFromMap(context, 'data', tierValues),
        showTitle: resolveDeclaredVariant(context, 'showTitle', {
          false: false,
          true: true,
        }),
      },
      captureSelector: '[data-testid="retro-level-badge"]',
      surfaceClassName: 'flex min-h-24 w-full items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
    };
  },
  'retro.news-ticker': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      hover: true,
    });
    const text = requireStateValueFromMap(context, 'data', retroTickerCopy);
    const type = resolveDeclaredVariant(context, 'type', {
      fire: 'fire',
      levelup: 'levelup',
      normal: 'normal',
      perfect: 'perfect',
      streak: 'streak',
      upset: 'upset',
    });
    return {
      props: {
        containerTestId: 'retro-news-ticker',
        messages: text === null ? [] : [{ id: 'visual-qa-ticker', text, type }],
        speed: resolveDeclaredVariant(context, 'speed', {
          default: 50,
          fast: 200,
          slow: 10,
        }),
      },
      captureSelector: '[data-testid="retro-news-ticker"]',
      surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-0',
    };
  },
  'retro.pixel-crown': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroPixelCrownCopy),
      'data-testid': 'retro-pixel-crown',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-pixel-crown"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#ffd700]',
  }),
  'retro.pixel-empty-state': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroEmptyStateCopy),
      'data-testid': 'retro-pixel-empty-state',
      style: { color: '#d4d4e8', fontFamily: "'Galmuri11', 'Galmuri9', sans-serif" },
    },
    captureSelector: '[data-testid="retro-pixel-empty-state"]',
    surfaceClassName: 'block w-full max-w-[320px] overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.pixel-progress-bar': (context) => {
    const progress = requireStateValueFromMap(context, 'data', retroProgressValues);
    const label = resolveDeclaredVariant(context, 'label', {
      default: { label: undefined, showLabel: true },
      hidden: { label: undefined, showLabel: false },
      'long-korean': {
        label: '다음 레벨까지 필요한 경험치 진행 상황을 확인합니다',
        showLabel: true,
      },
      'unbroken-token': {
        label: `PROGRESS-${'X'.repeat(120)}`,
        showLabel: true,
      },
    });
    return {
      props: {
        ...progress,
        ...label,
        color: resolveDeclaredVariant(context, 'color', {
          custom: '#ff00ff',
          default: undefined,
        }),
        containerTestId: 'retro-pixel-progress-bar',
        size: resolveDeclaredVariant(context, 'size', {
          lg: 'lg',
          md: 'md',
          sm: 'sm',
        }),
      },
      captureSelector: '[data-testid="retro-pixel-progress-bar"]',
      surfaceClassName: 'block min-h-20 w-full max-w-[288px] overflow-visible bg-[#1a1a2e] p-4',
    };
  },
  'retro.power-up-inventory': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      open: 'open',
      pressed: 'pressed',
      selected: 'selected',
    });
    const handlerName = context.variants.handler;
    const onUsePowerup = resolveDeclaredVariant(context, 'handler', retroPowerupHandlers);
    if (interaction !== 'default') {
      const expectedSuffix = interaction === 'selected' ? handlerName : interaction;
      const targetPattern = new RegExp(`^(magic-bat|golden-glove|scouter)-${expectedSuffix}$`);
      if (!context.interactionTargetId || !targetPattern.test(context.interactionTargetId)) {
        throw new Error(
          `지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`,
        );
      }
    }
    const modalCapture = interaction === 'open'
      || (interaction === 'selected' && handlerName !== 'success');
    return {
      props: {
        activePowerups: resolveDeclaredVariant(context, 'activeSet', retroPowerupActiveSets),
        containerTestId: 'retro-powerup-inventory',
        disabled: resolveDeclaredVariant(context, 'disabled', {
          false: false,
          true: true,
        }),
        onUsePowerup,
        powerups: {
          MAGIC_BAT: resolveDeclaredVariant(context, 'magicBatCount', retroPowerupCountValues),
          GOLDEN_GLOVE: resolveDeclaredVariant(context, 'goldenGloveCount', retroPowerupCountValues),
          SCOUTER: resolveDeclaredVariant(context, 'scouterCount', retroPowerupCountValues),
        },
      },
      captureSelector: modalCapture
        ? '[data-testid="retro-powerup-modal-content"]'
        : '[data-testid="retro-powerup-inventory"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'retro.user-stats-panel': (context) => {
    requireStateValue(context, 'data', 'populated');
    return {
      props: {
        containerTestId: 'retro-user-stats-panel',
        stats: {
          userId: 1,
          ...resolveDeclaredVariant(context, 'identity', retroUserStatsIdentities),
          ...resolveDeclaredVariant(context, 'metrics', retroUserStatsMetrics),
          rank: resolveDeclaredVariant(context, 'rank', retroUserStatsRanks),
          currentStreak: resolveDeclaredVariant(context, 'streak', retroUserStatsStreaks),
          ...resolveDeclaredVariant(context, 'xp', retroUserStatsXp),
        },
      },
      captureSelector: '[data-testid="retro-user-stats-panel"]',
      surfaceClassName: 'block w-full max-w-[320px] overflow-visible bg-[#1a1a2e] p-0',
    };
  },
  'review.dialog': (context) => {
    requireStateValue(context, 'data', 'single');
    requireStateValue(context, 'permissions', 'user');
    requireStateValueFromMap(
      context,
      'interactions',
      reviewDialogInteractionStates,
    );
    resolveDeclaredVariant(context, 'comment', reviewDialogCommentPresets);
    const reviewee = resolveDeclaredVariant(context, 'reviewee', reviewDialogReviewees);
    return {
      props: {
        isOpen: true,
        onClose: () => {},
        onSuccess: () => {},
        partyId: 1,
        reviewee,
        submitReview: context.states.interactions === 'submitting'
          ? () => new Promise(() => {})
          : undefined,
      },
      captureSelector: '[data-testid="review-dialog"]',
    };
  },
  'rolling.number': (context) => {
    const value = requireStateValueFromMap(context, 'data', rollingNumberValues);
    const phase = resolveDeclaredVariant(context, 'phase', {
      stable: 'stable',
      increase: 'increase',
      decrease: 'decrease',
    });
    if (value === Number.MAX_SAFE_INTEGER && phase === 'decrease') {
      throw new Error('지원하지 않는 Visual QA state/variant 조합: maximum-supported/decrease');
    }
    return {
      props: {
        value,
        transitionPreview: phase === 'stable'
          ? undefined
          : {
            from: phase === 'increase' ? value - 1 : value + 1,
            progress: 0.5,
          },
      },
      captureSelector: '[data-testid="rolling-number"]',
      surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-hidden p-4',
    };
  },
  'root-entry-route': (context) => {
    const routeMode = resolveDeclaredVariant(context, 'routeMode', {
      'cold-start': 'cold-start',
      'persisted-auth': 'persisted-auth',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const shouldUseAuthAwareRoute = routeMode === 'persisted-auth';
    const shouldSuspend = phase === 'fallback';
    return {
      props: {
        shouldUseAuthAwareRouteOverride: shouldUseAuthAwareRoute,
        landingLoader: !shouldUseAuthAwareRoute && shouldSuspend
          ? () => new Promise<never>(() => {})
          : undefined,
        authAwareRouteLoader: shouldUseAuthAwareRoute && shouldSuspend
          ? () => new Promise<never>(() => {})
          : undefined,
        authAwareStateOverride: shouldUseAuthAwareRoute && !shouldSuspend
          ? {
            isAuthBootstrapPending: true,
            isAuthLoading: false,
            isLoggedIn: false,
          }
          : undefined,
        spinnerMinDurationMs: shouldUseAuthAwareRoute && !shouldSuspend ? 0 : undefined,
      },
      captureSelector: shouldSuspend
        ? '[data-testid="root-entry-route-loading-fallback"]'
        : shouldUseAuthAwareRoute
          ? '[data-testid="root-entry-auth-loading"]'
          : '[data-testid="landing-page"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'root-entry-route-auth-aware': (context) => {
    const permissions = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const authState = resolveDeclaredVariant(context, 'authState', {
      'auth-loading': 'auth-loading',
      'bootstrap-pending': 'bootstrap-pending',
      ready: 'ready',
    });
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const invalidCombination = (
      (permissions === 'user' && (authState !== 'ready' || phase !== 'resolved'))
      || (permissions === 'anonymous' && authState !== 'ready' && phase !== 'resolved')
    );
    if (invalidCombination) {
      throw new Error(
        `지원하지 않는 Visual QA state/variant 조합: permissions=${permissions}, authState=${authState}, phase=${phase}`,
      );
    }
    const isReady = authState === 'ready';
    const isLoggedIn = permissions === 'user';
    return {
      props: {
        authStateOverride: {
          isAuthBootstrapPending: authState === 'bootstrap-pending',
          isAuthLoading: authState === 'auth-loading',
          isLoggedIn,
        },
        landingLoader: !isLoggedIn && isReady && phase === 'fallback'
          ? () => new Promise<never>(() => {})
          : undefined,
        spinnerMinDurationMs: 0,
      },
      captureSelector: isLoggedIn
        ? '[data-vqa-harness-surface]'
        : !isReady
          ? '[data-testid="root-entry-auth-loading"]'
          : phase === 'fallback'
            ? '[data-testid="root-entry-landing-loading"]'
            : '[data-testid="landing-page"]',
      expectedPathname: isLoggedIn ? '/home' : undefined,
      surfaceClassName: isLoggedIn
        ? 'block min-h-48 w-full overflow-visible bg-transparent p-0 shadow-none'
        : 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'retro.pixel-number': (context) => ({
    props: {
      $color: resolveDeclaredVariant(context, 'color', {
        custom: '#00ffff',
        default: undefined,
      }),
      children: requireStateValueFromMap(context, 'data', retroNumericCopy),
      'data-testid': 'retro-pixel-number',
    },
    captureSelector: '[data-testid="retro-pixel-number"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.rank-badge': (context) => ({
    props: {
      $rank: resolveDeclaredVariant(context, 'rankTier', {
        first: 1,
        other: 4,
        second: 2,
        third: 3,
      }),
      children: requireStateValueFromMap(context, 'data', retroRankBadgeCopy),
      'data-testid': 'retro-rank-badge',
    },
    captureSelector: '[data-testid="retro-rank-badge"]',
    surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.retro-button': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      hover: true,
      pressed: true,
    });
    return {
      props: {
        $variant: resolveDeclaredVariant(context, 'tone', {
          danger: 'danger',
          primary: 'primary',
          secondary: 'secondary',
        }),
        children: requireStateValueFromMap(context, 'data', retroButtonCopy),
        'data-testid': 'retro-button',
        disabled: resolveDeclaredVariant(context, 'disabled', {
          false: false,
          true: true,
        }),
        onClick: () => {},
        type: 'button',
      },
      surfaceClassName: 'flex min-h-28 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
    };
  },
  'retro.retro-card': (context) => ({
    props: {
      ...resolveDeclaredVariant(context, 'glow', {
        custom: { $glow: true, $glowColor: '#ff66ff' },
        default: { $glow: true, $glowColor: undefined },
        off: { $glow: false, $glowColor: undefined },
      }),
      children: requireStateValueFromMap(context, 'data', retroCardCopy),
      'data-testid': 'retro-card',
      style: { animationPlayState: 'paused' },
    },
    captureSelector: '[data-testid="retro-card"]',
    surfaceClassName: 'flex min-h-36 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4 text-[#d4d4e8]',
  }),
  'retro.retro-container': (context) => ({
    props: {
      children: requireStateValueFromMap(context, 'data', retroContainerCopy),
      'data-testid': 'retro-container',
      style: {
        color: '#d4d4e8',
        fontFamily: "'Galmuri11', 'Galmuri9', sans-serif",
        padding: '16px',
        width: '100%',
      },
    },
    captureSelector: '[data-testid="retro-container"]',
    surfaceClassName: 'flex min-h-32 w-full max-w-[320px] items-center justify-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.retro-divider': () => ({
    props: { 'data-testid': 'retro-divider' },
    captureSelector: '[data-testid="retro-divider"]',
    surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center overflow-hidden bg-[#1a1a2e] p-4',
  }),
  'retro.score-display': (context) => ({
    props: {
      $animate: resolveDeclaredVariant(context, 'animate', {
        false: false,
        true: true,
      }),
      children: requireStateValueFromMap(context, 'data', retroNumericCopy),
      'data-testid': 'retro-score-display',
    },
    captureSelector: '[data-testid="retro-score-display"]',
    surfaceClassName: 'flex min-h-24 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
  }),
  'retro.streak-counter': (context) => {
    const streakValues = resolveDeclaredVariant(context, 'streakTier', retroStreakValues);
    const streak = requireStateValueFromMap(context, 'data', streakValues);
    return {
      props: {
        $streak: streak,
        children: resolveDeclaredVariant(context, 'label', {
          default: `${streak}연승`,
          'long-korean': '현재 이어지고 있는 연승 기록을 확인합니다',
          'unbroken-token': `STREAK-${'X'.repeat(160)}`,
        }),
        'data-testid': 'retro-streak-counter',
        style: { animationPlayState: 'paused' },
      },
      captureSelector: '[data-testid="retro-streak-counter"]',
      surfaceClassName: 'flex min-h-20 w-full max-w-[320px] items-center justify-center overflow-visible bg-[#1a1a2e] p-4',
    };
  },
  'sajik.first-visit-guide': (context) => {
    requireStateValueFromMap(context, 'interactions', sajikGuideInteractions);
    const data = requireStateValueFromMap(context, 'data', sajikGuideData);
    return {
      props: {
        intent: resolveDeclaredVariant(context, 'intent', {
          accessible: 'accessible',
          all: 'all',
          away_third: 'away_third',
          center_table: 'center_table',
          home_cheer: 'home_cheer',
          outfield: 'outfield',
        }),
        matches: data.matches,
        mode: resolveDeclaredVariant(context, 'mode', {
          dark: 'dark',
          light: 'light',
        }),
        onIntentChange: () => {},
        onQueryChange: () => {},
        onSelectBlock: () => {},
        query: data.query,
      },
      captureSelector: '[data-testid="sajik-first-visit-guide"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'sajik.missing-official-seat-map': (context) => {
    requireStateValue(context, 'data', 'manual-required');
    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', {
          dark: 'dark',
          light: 'light',
        }),
      },
      captureSelector: '[data-testid="sajik-official-seatmap-required"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'sajik.path-validation': (context) => {
    const issueCount = requireStateValueFromMap(context, 'data', {
      'error-422': 2,
      complete: 0,
    });
    return {
      props: {
        issues: Array.from({ length: issueCount }, () => ({ code: 'VISUAL_QA_FIXTURE' })),
        label: resolveDeclaredVariant(context, 'label', {
          hitPath: 'hitPath',
          'long-korean': '모바일 화면에서 검증 결과가 길어지는 좌석 경로',
          'unbroken-token': `PATH-${'X'.repeat(120)}`,
          visualPath: 'visualPath',
        }),
      },
      surfaceClassName: 'block min-h-0 w-full max-w-[360px] overflow-visible p-4',
    };
  },
  'sajik.seat-map': (context) => {
    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', sajikSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });
    return {
      props: {
        stateOverride: { isLoggedIn },
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'changwon.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/changwon/ChangwonSeatMap.tsx#ChangwonSeatMap') {
      throw new Error('changwon.seat-map only supports ChangwonSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('changwon.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('changwon.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', changwonSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as ChangwonSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'daegu.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/daegu/DaeguSeatMap.tsx#DaeguSeatMap') {
      throw new Error('daegu.seat-map only supports DaeguSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('daegu.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('daegu.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', daeguSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as DaeguSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'gwangju.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/gwangju/GwangjuSeatMap.tsx#GwangjuSeatMap') {
      throw new Error('gwangju.seat-map only supports GwangjuSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('gwangju.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('gwangju.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', gwangjuSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as GwangjuSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'daejeon.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/daejeon/DaejeonSeatMap.tsx#DaejeonSeatMap') {
      throw new Error('daejeon.seat-map only supports DaejeonSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('daejeon.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('daejeon.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', daejeonSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as DaejeonSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'gocheok.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/gocheok/GocheokSeatMap.tsx#GocheokSeatMap') {
      throw new Error('gocheok.seat-map only supports GocheokSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('gocheok.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('gocheok.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', gocheokSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as GocheokSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'incheon.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/incheon/IncheonSeatMap.tsx#IncheonSeatMap') {
      throw new Error('incheon.seat-map only supports IncheonSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('incheon.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('incheon.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', incheonSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as IncheonSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'jamsil.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/jamsil/JamsilSeatMap.tsx#JamsilSeatMap') {
      throw new Error('jamsil.seat-map only supports JamsilSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('jamsil.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('jamsil.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', jamsilSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as JamsilSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'suwon.seat-map': (context) => {
    if (context.componentId !== 'src/components/stadiums/suwon/SuwonSeatMap.tsx#SuwonSeatMap') {
      throw new Error('suwon.seat-map only supports SuwonSeatMap');
    }
    if (Object.keys(context.states).some((key) => !['data', 'permissions', 'interactions'].includes(key))) {
      throw new Error('suwon.seat-map only supports data, permissions, and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'mode')) {
      throw new Error('suwon.seat-map only supports the mode variant');
    }

    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', suwonSeatMapInteractions);
    const isLoggedIn = requireStateValueFromMap(context, 'permissions', {
      anonymous: false,
      user: true,
    });

    return {
      props: { stateOverride: { isLoggedIn } as SuwonSeatMapStateOverride },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1440px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'sajik.seat-map-editor': (context) => {
    requireStateValueFromMap(context, 'interactions', sajikSeatMapEditorInteractions);
    const dataState = requireStateValueFromMap(context, 'data', {
      'error-422': 'invalid-hitpath',
      partial: 'dirty-pass',
      single: 'clean',
    });
    const copyStatus = resolveDeclaredVariant(context, 'copyStatus', {
      blocked: 'blocked',
      copied: 'copied',
      failed: 'failed',
      idle: 'idle',
    });
    return {
      props: {
        stateOverride: {
          dataState,
          copyStatus,
          editingTarget: resolveDeclaredVariant(context, 'editingTarget', {
            hitPath: 'hitPath',
            labelPoint: 'labelPoint',
            visualPath: 'visualPath',
          }),
          query: resolveDeclaredVariant(context, 'query', {
            empty: '',
            'long-korean': '접근 가능한 사직야구장 좌석 경로 편집 구역',
            'no-results': '등록되지않은구역',
            'unbroken-token': `SAJIK-${'X'.repeat(160)}`,
          }),
          selectedSectionId: resolveDeclaredVariant(context, 'section', {
            accessibility: '323',
            alias: '011',
            default: '112',
          }),
        },
      },
      captureSelector: '[data-testid="sajik-seatmap-editor"]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1680px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'changwon.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/changwon/ChangwonSeatMapSvg.tsx#ChangwonSeatMapSvg') {
      throw new Error('changwon.seat-map-svg only supports ChangwonSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('changwon.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('changwon.seat-map-svg only supports filter, fullscreen, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', changwonSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['TABLE'], filterLevels: null, filterSides: null, filterGroup: null },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null, filterGroup: null },
      none: { filterCats: null, filterLevels: null, filterSides: null, filterGroup: null },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', {
      maximum: 3,
      minimum: 1,
    });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? changwonSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? changwonSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 3,
        zoomStep: 0.25,
        enableAutoCenter: false,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="changwon-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'daegu.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/daegu/DaeguSeatMapSvg.tsx#DaeguSeatMapSvg') {
      throw new Error('daegu.seat-map-svg only supports DaeguSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('daegu.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('daegu.seat-map-svg only supports filter, fullscreen, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', daeguSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['AWAY'], filterLevels: null, filterSides: null },
      'level-filtered': { filterCats: null, filterLevels: ['3F'], filterSides: null },
      none: { filterCats: null, filterLevels: null, filterSides: null },
      'side-filtered': { filterCats: null, filterLevels: null, filterSides: ['FIRST_BASE'] },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', { maximum: 3, minimum: 1 });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        blocks: DAEGU_CANONICAL_BLOCKS,
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? daeguSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? daeguSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 3,
        zoomStep: 0.25,
        focusBlockId: null,
        focusRequestId: 0,
        enableAutoCenter: false,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="daegu-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'daejeon.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/daejeon/DaejeonSeatMapSvg.tsx#DaejeonSeatMapSvg') {
      throw new Error('daejeon.seat-map-svg only supports DaejeonSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('daejeon.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('daejeon.seat-map-svg only supports filter, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', daejeonSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['TABLE'], filterLevels: null, filterSides: null },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null },
      none: { filterCats: null, filterLevels: null, filterSides: null },
      'side-filtered': { filterCats: null, filterLevels: null, filterSides: ['FIRST_BASE'] },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', {
      maximum: 2.5,
      minimum: 0.9,
    });
    const visibleBlockIds = DAEJEON_BLOCKS
      .filter((block) => (
        (filter.filterCats == null || filter.filterCats.includes(block.category))
        && (filter.filterLevels == null || filter.filterLevels.includes(block.level))
        && (filter.filterSides == null || filter.filterSides.includes(block.side))
      ))
      .map((block) => block.id);

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? daejeonSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? daejeonSvgReferenceBlock.id : null,
        setHover: () => {},
        visibleBlockIds,
        ...filter,
        zoom,
        pan: zoom <= 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 0.9,
        maxZoom: 2.5,
        focusBlockId: null,
        focusRequestId: 0,
      },
      captureSelector: '[data-testid="daejeon-seatmap-transform-layer"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'incheon.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/incheon/IncheonSeatMapSvg.tsx#IncheonSeatMapSvg') {
      throw new Error('incheon.seat-map-svg only supports IncheonSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('incheon.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('incheon.seat-map-svg only supports filter, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', incheonSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['OUTFIELD_FIELD'], filterLevels: null, filterSides: null },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null },
      none: { filterCats: null, filterLevels: null, filterSides: null },
      'side-filtered': { filterCats: null, filterLevels: null, filterSides: ['FIRST_BASE'] },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', { maximum: 2.5, minimum: 1 });

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? incheonSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? incheonSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        comparisonIds: [incheonSvgReferenceBlock.id],
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 2.5,
        zoomStep: 0.25,
        enableAutoCenter: false,
      },
      captureSelector: '[data-testid="incheon-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'incheon.operator-visit-guide': (context) => {
    if (context.componentId !== 'src/components/stadiums/incheon/IncheonSeatMap.tsx#IncheonOperatorVisitGuidePanel') {
      throw new Error('incheon.operator-visit-guide only supports IncheonOperatorVisitGuidePanel');
    }
    if (Object.keys(context.states).some((key) => key !== 'data')) {
      throw new Error('incheon.operator-visit-guide only supports its data state');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('incheon.operator-visit-guide only supports its theme variant');
    }

    const data = requireStateValueFromMap<'long-korean' | 'single' | 'unbroken-token'>(context, 'data', {
      'long-korean': 'long-korean',
      single: 'single',
      'unbroken-token': 'unbroken-token',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const sourceBlock = INCHEON_BLOCKS.find((block) => block.block === '101B') ?? INCHEON_BLOCKS[0];
    const section = data === 'long-korean'
      ? {
        ...sourceBlock,
        name: '모바일 화면에서 여러 줄로 표시되어야 하는 매우 긴 인천 좌석 구역 이름',
        sourceNote: '모바일 화면에서 자연스럽게 줄바꿈되어야 하는 긴 좌석 안내 근거 문구',
      }
      : data === 'unbroken-token'
        ? {
          ...sourceBlock,
          name: `INCHEON-OPERATOR-${'X'.repeat(180)}`,
          sourceNote: `SOURCE-${'X'.repeat(180)}`,
        }
        : sourceBlock;

    return {
      props: {
        accent: theme === 'dark' ? '#78B9BE' : '#315783',
        section,
      },
      captureSelector: '[data-testid="incheon-operator-visit-guide"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'jamsil.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/jamsil/JamsilSeatMapSvg.tsx#JamsilSeatMapSvg') {
      throw new Error('jamsil.seat-map-svg only supports JamsilSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('jamsil.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'granularity', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('jamsil.seat-map-svg only supports filter, fullscreen, granularity, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', jamsilSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filterId = resolveDeclaredVariant(context, 'filter', {
      category: 'premium',
      level: 'lv-1f',
      none: 'all',
      side: 'pos-first',
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', { maximum: 2.5, minimum: 1 });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        granularity: resolveDeclaredVariant(context, 'granularity', { high: 'high', low: 'low' }),
        officialSource: 'LG',
        onOfficialSourceChange: () => {},
        selected: selection === 'selected' ? jamsilSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? jamsilSvgReferenceBlock.id : null,
        setHover: () => {},
        filterId,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 2.5,
        zoomStep: 0.25,
        enableAutoCenter: false,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="jamsil-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'suwon.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/suwon/SuwonSeatMapSvg.tsx#SuwonSeatMapSvg') {
      throw new Error('suwon.seat-map-svg only supports SuwonSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('suwon.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'selection', 'zoom'].includes(key))) {
      throw new Error('suwon.seat-map-svg only supports filter, fullscreen, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', suwonSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filterCats = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': ['INFIELD_RED'],
      none: null,
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', { maximum: 2.5, minimum: 1 });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        selectedId: selection === 'selected' ? suwonSvgReferenceBlock.id : null,
        hoveredId: selection === 'hovered' ? suwonSvgReferenceBlock.id : null,
        comparisonIds: [suwonSvgReferenceBlock.id],
        filterCats,
        onSelect: () => {},
        onHover: () => {},
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 2.5,
        zoomStep: 0.25,
        enableAutoCenter: false,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="suwon-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'gocheok.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/gocheok/GocheokSeatMapSvg.tsx#GocheokSeatMapSvg') {
      throw new Error('gocheok.seat-map-svg only supports GocheokSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('gocheok.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('gocheok.seat-map-svg only supports filter, fullscreen, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', gocheokSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['TABLE'], filterLevels: null, filterSides: null },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null },
      none: { filterCats: null, filterLevels: null, filterSides: null },
      'side-filtered': { filterCats: null, filterLevels: null, filterSides: ['FIRST_BASE'] },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', {
      maximum: 2.5,
      minimum: 1,
    });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? gocheokSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? gocheokSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 2.5,
        zoomStep: 0.25,
        enableAutoCenter: false,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="gocheok-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'gwangju.seat-map-editor': (context) => {
    if (context.componentId !== 'src/components/stadiums/gwangju/GwangjuSeatMapEditor.tsx#GwangjuSeatMapEditor') {
      throw new Error('gwangju.seat-map-editor only supports GwangjuSeatMapEditor');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('gwangju.seat-map-editor only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => key !== 'theme')) {
      throw new Error('gwangju.seat-map-editor only supports the theme variant');
    }

    requireStateValueFromMap(context, 'data', { single: 'single' });
    requireStateValueFromMap(context, 'interactions', gwangjuSeatMapEditorInteractions);
    const theme = resolveDeclaredVariant<'dark'>(context, 'theme', { dark: 'dark' });

    return {
      props: {},
      captureSelector: '[data-testid="gwangju-seatmap-editor"]',
      surfaceClassName: 'block min-h-[844px] w-full max-w-[1680px] overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'gwangju.seat-map-svg': (context) => {
    if (context.componentId !== 'src/components/stadiums/gwangju/GwangjuSeatMapSvg.tsx#GwangjuSeatMapSvg') {
      throw new Error('gwangju.seat-map-svg only supports GwangjuSeatMapSvg');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('gwangju.seat-map-svg only supports data and interactions state axes');
    }
    if (Object.keys(context.variants).some((key) => !['filter', 'fullscreen', 'mode', 'selection', 'zoom'].includes(key))) {
      throw new Error('gwangju.seat-map-svg only supports filter, fullscreen, mode, selection, and zoom variants');
    }

    requireStateValueFromMap(context, 'data', { populated: 'loaded' });
    requireStateValueFromMap(context, 'interactions', gwangjuSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['K7'], filterLevels: null, filterSides: null, filterFanRoles: null, activeFilterId: 'k7' },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null, filterFanRoles: null, activeFilterId: 'lv-1f' },
      none: { filterCats: null, filterLevels: null, filterSides: null, filterFanRoles: null, activeFilterId: 'all' },
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', {
      maximum: 3,
      minimum: 1,
    });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });

    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
        selected: selection === 'selected' ? gwangjuSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? gwangjuSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 3,
        zoomStep: 0.25,
        onFullscreen: fullscreen,
      },
      captureSelector: '[data-testid="gwangju-seatmap-viewport"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
      theme: resolveDeclaredVariant(context, 'mode', { dark: 'dark', light: 'light' }),
    };
  },
  'sajik.seat-map-svg': (context) => {
    requireStateValueFromMap(context, 'interactions', sajikSeatMapSvgInteractions);
    const selection = resolveDeclaredVariant(context, 'selection', {
      hovered: 'hovered',
      none: 'none',
      selected: 'selected',
    });
    const filter = resolveDeclaredVariant(context, 'filter', {
      'category-filtered': { filterCats: ['CENTRAL_TABLE'], filterLevels: null, filterSides: null },
      'level-filtered': { filterCats: null, filterLevels: ['1F'], filterSides: null },
      none: { filterCats: null, filterLevels: null, filterSides: null },
      'side-filtered': { filterCats: null, filterLevels: null, filterSides: ['FIRST_BASE'] },
    });
    const guideMatched = resolveDeclaredVariant(context, 'guide', {
      inactive: false,
      matched: true,
    });
    const zoom = resolveDeclaredVariant(context, 'zoom', {
      maximum: 2.5,
      middle: 1.75,
      minimum: 1,
    });
    const fullscreen = resolveDeclaredVariant(context, 'fullscreen', {
      absent: undefined,
      present: () => {},
    });
    const imageState = requireStateValueFromMap(context, 'data', {
      'broken-image': 'error',
      loading: 'loading',
      populated: 'loaded',
    });
    return {
      props: {
        mode: resolveDeclaredVariant(context, 'mode', {
          dark: 'dark',
          light: 'light',
        }),
        selected: selection === 'selected' ? sajikSvgReferenceBlock : null,
        setSelected: () => {},
        hover: selection === 'hovered' ? sajikSvgReferenceBlock.id : null,
        setHover: () => {},
        ...filter,
        zoom,
        pan: zoom === 1 ? { x: 0, y: 0 } : { x: 24, y: -18 },
        onPanChange: () => {},
        onZoom: () => {},
        minZoom: 1,
        maxZoom: 2.5,
        zoomStep: 0.25,
        onFullscreen: fullscreen,
        guideMatchedBlockIds: guideMatched ? [sajikSvgReferenceBlock.id] : [],
        guideActive: guideMatched,
        stateOverride: { imageState },
      },
      captureSelector: imageState === 'error'
        ? '[data-testid="sajik-official-seatmap-required"]'
        : '[data-testid="sajik-seatmap-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[720px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'stadium-seatmap.error': (context) => {
    requireStateValue(context, 'data', 'error-503');
    return {
      props: {
        stadiumName: resolveDeclaredVariant(context, 'stadiumName', stadiumNames),
        onRetry: () => {},
      },
    };
  },
  'stadium-seatmap.loading': (context) => ({
    props: {
      stadiumName: resolveDeclaredVariant(context, 'stadiumName', stadiumNames),
      label: resolveDeclaredVariant(context, 'label', {
        missing: undefined,
        short: '공식 좌석도',
        'long-korean': '공식 좌석 구역과 선택 가능 블록 정보를 불러오고 있습니다.',
      }),
    },
  }),
  'stadium-seatmap.manual-required': (context) => ({
    props: {
      stadiumName: resolveDeclaredVariant(context, 'stadiumName', stadiumNames),
    },
  }),
  'ui.alert': (context) => {
    const copy = resolveAlertCopy(context);
    const content = resolveDeclaredVariant(context, 'content', {
      both: ['title', 'description'],
      'description-only': ['description'],
      'title-only': ['title'],
    });
    const children = [
      resolveDeclaredVariant(context, 'leadingIcon', {
        missing: null,
        present: alertLeadingIcon(),
      }),
      content.includes('title') ? createElement(AlertTitle, null, copy.title) : null,
      content.includes('description')
        ? createElement(AlertDescription, null, copy.description)
        : null,
    ].filter((child) => child !== null);
    return {
      props: {
        variant: resolveDeclaredVariant(context, 'tone', {
          default: 'default',
          destructive: 'destructive',
        }),
        children,
      },
    };
  },
  'ui.alert-description': (context) => {
    const copy = resolveAlertCopy(context);
    return {
      props: {
        children: resolveDeclaredVariant(context, 'structure', {
          paragraph: createElement('p', null, copy.description),
          text: copy.description,
        }),
      },
    };
  },
  'ui.alert-title': (context) => ({
    props: { children: resolveAlertCopy(context).title },
  }),
  'ui.auth-primitive': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      'long-korean': {
        count: 1,
        description: '모바일 화면에서도 계정 확인 절차와 다음 행동을 오해하지 않도록 충분히 길게 작성한 인증 안내 문구입니다.',
        title: '안전하게 계정을 확인하고 계속 진행해 주세요',
      },
      'maximum-supported': {
        count: 4,
        description: '인증 화면에서 지원하는 최대 구성 요소와 안내 문구를 함께 배치한 상태입니다.',
        title: '계정 보안 및 인증 설정',
      },
      single: {
        count: 1,
        description: '계속하려면 정보를 확인해 주세요.',
        title: '로그인',
      },
      'unbroken-token': {
        count: 1,
        description: `AUTH-DESCRIPTION-${'X'.repeat(160)}`,
        title: `AUTH-TITLE-${'Y'.repeat(120)}`,
      },
    });
    const componentName = context.componentId.slice(context.componentId.indexOf('#') + 1);
    const contentCard = (minimumHeight = '') => createElement(
      'div',
      {
        className: `min-w-0 ${minimumHeight} rounded-xl border border-border bg-card p-4 text-card-foreground`,
      },
      createElement('strong', { className: 'block break-words text-lg' }, copy.title),
      createElement('p', { className: 'mt-2 break-words text-sm text-muted-foreground' }, copy.description),
    );
    const captureSelector = `[data-slot="${componentName
      .replace(/^Auth/, 'auth')
      .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}"]`;
    const surfaceClassName = 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none';

    if (componentName === 'AuthHeader') {
      return {
        props: {
          title: copy.title,
          description: resolveDeclaredVariant(context, 'description', {
            missing: undefined,
            present: copy.description,
          }),
        },
        captureSelector,
        surfaceClassName,
      };
    }
    if (componentName === 'AuthStatusPanel') {
      const leadingIcon = resolveDeclaredVariant(context, 'leadingIcon', {
        missing: null,
        present: createElement('span', {
          'aria-hidden': true,
          className: 'flex size-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold',
        }, '!'),
      });
      return {
        props: {
          tone: resolveDeclaredVariant(context, 'tone', {
            default: 'default',
            error: 'error',
            success: 'success',
            warning: 'warning',
          }),
          children: [
            leadingIcon,
            createElement(
              'div',
              { className: 'min-w-0', key: 'copy' },
              createElement('strong', { className: 'block' }, copy.title),
              createElement('p', { className: 'mt-1 text-sm' }, copy.description),
            ),
          ].filter((child) => child !== null),
        },
        captureSelector,
        surfaceClassName,
      };
    }
    if (componentName === 'AuthFieldGroup') {
      return {
        props: {
          children: Array.from({ length: copy.count }, (_, index) => createElement(
            'label',
            { className: 'grid min-w-0 gap-2 text-sm font-medium', key: `field-${index}` },
            createElement('span', null, `${copy.title} ${index + 1}`),
            createElement('input', {
              'aria-label': `${copy.title} ${index + 1}`,
              className: 'auth-input w-full px-3',
              defaultValue: index === 0 ? copy.description : '',
            }),
          )),
        },
        captureSelector,
        surfaceClassName,
      };
    }
    if (componentName === 'AuthActionGroup') {
      return {
        props: {
          children: Array.from({ length: copy.count }, (_, index) => createElement(
            'button',
            {
              className: 'min-h-11 w-full rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground',
              key: `action-${index}`,
              type: 'button',
            },
            `${copy.title} ${index + 1}`,
          )),
        },
        captureSelector,
        surfaceClassName,
      };
    }
    if (componentName === 'AuthHeroPanel') {
      return {
        props: {
          children: createElement(
            'div',
            { className: 'relative z-10 min-w-0 text-center' },
            createElement('strong', { className: 'block break-words text-3xl' }, copy.title),
            createElement('p', { className: 'mt-3 break-words text-sm text-white/85' }, copy.description),
          ),
        },
        captureSelector,
        surfaceClassName,
      };
    }
    if (componentName === 'AuthShell') {
      const minimumHeight = resolveDeclaredVariant(context, 'contentHeight', {
        compact: 'min-h-48',
        tall: 'min-h-[900px]',
      });
      return {
        props: { children: contentCard(minimumHeight) },
        captureSelector,
        surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
      };
    }
    if (componentName === 'AuthFormPanel' || componentName === 'AuthStage') {
      return {
        props: { children: contentCard() },
        captureSelector,
        surfaceClassName,
      };
    }
    throw new Error(`지원하지 않는 Visual QA auth primitive: ${componentName}`);
  },
  'ui.calendar': (context) => {
    const availability = resolveDeclaredVariant<'all-disabled' | 'enabled' | 'partial'>(
      context,
      'availability',
      {
        'all-disabled': 'all-disabled',
        enabled: 'enabled',
        partial: 'partial',
      },
    );
    const baseDate = resolveDeclaredVariant(context, 'monthLayout', {
      'four-weeks': new Date(2026, 1, 15),
      'five-weeks': new Date(2026, 5, 15),
      'six-weeks': new Date(2026, 7, 15),
    });
    const dayState = resolveDeclaredVariant<'none' | 'selected' | 'selected-today' | 'today'>(
      context,
      'dayState',
      {
        none: 'none',
        selected: 'selected',
        'selected-today': 'selected-today',
        today: 'today',
      },
    );
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      'keyboard-navigation': 'keyboard-navigation',
      pressed: 'pressed',
    });
    if (
      availability === 'all-disabled'
      && (interaction === 'keyboard-navigation' || context.interactionTargetId === 'day')
    ) {
      throw new Error('지원하지 않는 Visual QA calendar interaction for all-disabled dates');
    }

    const selected = dayState === 'selected' || dayState === 'selected-today'
      ? baseDate
      : undefined;
    const today = dayState === 'today' || dayState === 'selected-today'
      ? baseDate
      : new Date(2030, 0, 15);
    const disabled = availability === 'all-disabled'
      ? () => true
      : availability === 'partial'
        ? (date: Date) => date.getDate() > 20
        : undefined;

    return {
      props: {
        ariaLabel: 'Visual QA 달력',
        className: 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card',
        defaultMonth: baseDate,
        disabled,
        onMonthChange: () => {},
        onSelect: () => {},
        selected,
        showOutsideDays: resolveDeclaredVariant(context, 'outsideDays', {
          hidden: false,
          shown: true,
        }),
        today,
      },
      captureSelector: '[aria-label="Visual QA 달력"]',
      surfaceClassName: 'flex min-h-[480px] w-full max-w-[340px] items-start justify-center overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'ui.toaster': (context) => {
    const copy = requireStateValueFromMap(context, 'data', {
      'long-korean': {
        count: 1,
        description: '모바일 화면에서도 처리 결과와 다음 행동을 정확히 이해할 수 있도록 충분히 길게 작성한 알림 설명입니다.',
        title: '요청한 작업이 안전하게 처리되었습니다',
      },
      'maximum-supported': {
        count: 4,
        description: '동시에 표시할 수 있는 최대 알림 묶음입니다.',
        title: '연속 알림',
      },
      single: {
        count: 1,
        description: undefined,
        title: '저장되었습니다',
      },
      'unbroken-token': {
        count: 1,
        description: `TOAST-DESCRIPTION-${'X'.repeat(180)}`,
        title: `TOAST-TITLE-${'Y'.repeat(140)}`,
      },
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
    });
    const expectedInteractionTarget = interaction === 'selected'
      ? (copy.count === 1 ? 'close-single' : 'close-stack')
      : 'close-button';
    if (interaction !== 'default' && context.interactionTargetId !== expectedInteractionTarget) {
      throw new Error(`지원하지 않는 Visual QA toaster interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const position = resolveDeclaredVariant(context, 'position', {
      'bottom-center': 'bottom-center',
      'bottom-left': 'bottom-left',
      'bottom-right': 'bottom-right',
      'top-center': 'top-center',
      'top-left': 'top-left',
      'top-right': 'top-right',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const tone = resolveDeclaredVariant<VisualQaToastTone>(context, 'tone', {
      default: 'default',
      error: 'error',
      info: 'info',
      loading: 'loading',
      success: 'success',
      warning: 'warning',
    });
    const duration = resolveDeclaredVariant(context, 'duration', {
      persistent: 0,
      timed: 60_000,
    });

    return {
      props: {
        className: 'toaster group vqa-toaster',
        position,
        theme,
      },
      captureSelector: '.vqa-toaster',
      companion: createElement(VisualQaToastSeed, {
        count: copy.count,
        description: copy.description,
        duration,
        title: copy.title,
        tone,
      }),
      surfaceClassName: 'block min-h-[560px] w-full overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'authenticated-layout.chrome': (context) => {
    const permission = requireStateValueFromMap(context, 'permissions', {
      anonymous: 'anonymous',
      user: 'user',
    });
    const chatbot = resolveDeclaredVariant(context, 'chatbot', {
      launcher: 'launcher',
      open: 'open',
    });
    const route = resolveDeclaredVariant(context, 'route', {
      'mate-action': 'mate-action',
      regular: 'regular',
    });
    if (chatbot === 'open' && route === 'mate-action') {
      throw new Error(`지원하지 않는 Visual QA authenticated-layout state: ${chatbot}:${route}`);
    }
    const enableAuthenticatedServices = permission === 'user';
    const isChatBotRequestedOverride = chatbot === 'open';
    const pathname = route === 'mate-action' ? '/mate/visual-qa/apply' : '/home';
    const toasterMounted = enableAuthenticatedServices || isChatBotRequestedOverride;
    const statusCopy = [
      permission === 'user' ? '인증 서비스: 사용' : '인증 서비스: 사용 안 함',
      toasterMounted ? '전역 알림: 마운트' : '전역 알림: 미마운트',
      enableAuthenticatedServices ? '실시간 알림: 마운트' : '실시간 알림: 미마운트',
      chatbot === 'open' ? '챗봇: 열림' : '모바일 런처: 숨김',
      route === 'mate-action' ? 'Mate 하단 액션 간격 적용' : '기본 안전 영역 간격 적용',
    ];
    return {
      props: {
        enableAuthenticatedServices,
        isChatBotRequestedOverride,
        runtimeOverrides: {
          authenticatedLayoutToaster: VisualQaAuthenticatedLayoutNullRuntime,
          authenticatedNotificationSocketBridge: VisualQaAuthenticatedLayoutNullRuntime,
          chatBot: VisualQaAuthenticatedLayoutChatBot,
          chatBotFloatingButton: VisualQaAuthenticatedLayoutLauncher,
        },
      },
      captureSelector: chatbot === 'open'
        ? '[data-testid="authenticated-layout-chatbot-stub"]'
        : '[data-testid="authenticated-layout-chrome-state"]',
      companion: createElement(
        'div',
        {
          className: 'mx-4 mt-4 min-w-0 max-w-[272px] break-words rounded-2xl border border-border bg-card p-4 text-sm text-foreground shadow-sm [overflow-wrap:anywhere]',
          'data-testid': 'authenticated-layout-chrome-state',
          role: 'status',
        },
        ...statusCopy.map((copy) => createElement('p', { className: 'mt-1 first:mt-0', key: copy }, copy)),
      ),
      expectedHash: '',
      expectedPathname: pathname,
      expectedSearch: '',
      initialPathname: pathname,
      surfaceClassName: 'relative block min-h-[844px] w-[320px] max-w-none overflow-hidden bg-background p-0 shadow-none',
    };
  },
  'authenticated-layout.toaster': (context) => {
    requireStateValue(context, 'data', 'single');
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    return {
      props: {},
      captureSelector: '.toaster',
      companion: createElement(VisualQaToastSeed, {
        count: 1,
        description: '인증 레이아웃 전역 알림 경계가 모바일 안전 영역 안에서 동작합니다.',
        duration: 0,
        title: '알림 연결 완료',
        tone: 'success',
      }),
      surfaceClassName: 'block min-h-[560px] w-[320px] max-w-none overflow-visible bg-background p-0 shadow-none',
      theme,
    };
  },
  'ui.ui-kit-preview': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
      selected: 'selected',
      open: 'open',
      input: 'input',
      'keyboard-navigation': 'keyboard-navigation',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    if (
      interaction !== 'default'
      && interaction !== 'selected'
      && interaction !== 'open'
      && interaction !== 'input'
      && interaction !== 'keyboard-navigation'
      && !['theme-toggle', 'regular-button', 'plain-button', 'input', 'textarea', 'dialog-open'].includes(context.interactionTargetId ?? '')
    ) {
      throw new Error(`지원하지 않는 Visual QA UI kit interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    if (
      interaction === 'selected'
      && context.interactionTargetId !== (theme === 'light' ? 'to-dark' : 'to-light')
      && context.interactionTargetId !== 'dialog-confirm'
    ) {
      throw new Error(`지원하지 않는 Visual QA UI kit theme transition: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const specimenTarget = { open: 'dialog-open', input: 'form-input', 'keyboard-navigation': 'dialog-escape' };
    if (interaction in specimenTarget && context.interactionTargetId !== specimenTarget[interaction as keyof typeof specimenTarget]) {
      throw new Error(`지원하지 않는 Visual QA UI kit specimen target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {},
      captureSelector: '[data-testid="ui-kit-preview"]',
      surfaceClassName: 'block min-h-0 w-[calc(100%_+_3rem)] max-w-[1024px] -mx-6 min-[1072px]:mx-auto overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'ui.card': (context) => {
    const copy = resolveCardCopy(context);
    const composition = resolveDeclaredVariant(context, 'composition', {
      'content-only': 'content-only',
      full: 'full',
      'with-action': 'with-action',
    });
    const children = composition === 'content-only'
      ? [createElement(CardContent, { key: 'content' }, copy.content)]
      : [
        createElement(
          CardHeader,
          { key: 'header' },
          ...cardHeaderChildren(copy, composition === 'with-action'),
        ),
        createElement(CardContent, { key: 'content' }, copy.content),
        createElement(CardFooter, { key: 'footer' }, ...cardFooterChildren(copy)),
      ];
    return {
      props: { children },
      surfaceClassName: 'block min-h-0 w-full max-w-[320px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'ui.card-action': (context) => ({
    props: { children: resolveCardCopy(context).action },
    surfaceClassName: cardPrimitiveSurface,
  }),
  'ui.card-content': (context) => ({
    props: { children: resolveCardCopy(context).content },
    surfaceClassName: cardPrimitiveSurface,
  }),
  'ui.card-description': (context) => ({
    props: { children: resolveCardCopy(context).description },
    surfaceClassName: cardPrimitiveSurface,
  }),
  'ui.card-footer': (context) => {
    const copy = resolveCardCopy(context);
    return {
      props: {
        children: cardFooterChildren(copy),
        className: resolveDeclaredVariant(context, 'divider', {
          absent: '',
          present: 'border-t',
        }),
      },
      surfaceClassName: cardPrimitiveSurface,
    };
  },
  'ui.card-header': (context) => {
    const copy = resolveCardCopy(context);
    const includeAction = resolveDeclaredVariant(context, 'action', {
      missing: false,
      present: true,
    });
    return {
      props: {
        children: cardHeaderChildren(copy, includeAction),
        className: resolveDeclaredVariant(context, 'divider', {
          absent: '',
          present: 'border-b',
        }),
      },
      surfaceClassName: cardPrimitiveSurface,
    };
  },
  'ui.card-title': (context) => ({
    props: { children: resolveCardCopy(context).title },
    surfaceClassName: cardPrimitiveSurface,
  }),
  'ui.status-badge': (context) => {
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    const live = resolveDeclaredVariant(context, 'live', {
      always: { live: true, liveMode: 'always' },
      hover: { live: true, liveMode: 'hover' },
      off: { live: false, liveMode: 'always' },
    });
    if (interaction === 'hover' && context.variants.live !== 'hover') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=${interaction}, live=${context.variants.live ?? '<missing>'}`);
    }
    if (interaction === 'hover' && context.interactionTargetId !== 'hover-scope') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const customColors = resolveDeclaredVariant(context, 'customColors', {
      custom: { dotColor: '#facc15', filledTextColor: '#f8fafc' },
      default: { dotColor: undefined, filledTextColor: undefined },
    });
    return {
      props: {
        ...customColors,
        'data-testid': 'visual-qa-status-badge',
        label: resolveStatusBadgeLabel(context),
        live: live.live,
        liveMode: live.liveMode,
        marker: resolveDeclaredVariant(context, 'marker', {
          arrow: 'arrow',
          check: 'check',
          dash: 'dash',
          diamond: 'diamond',
          dot: 'dot',
          x: 'x',
        }),
        size: resolveDeclaredVariant(context, 'size', {
          md: 'md',
          sm: 'sm',
          xs: 'xs',
        }),
        tone: resolveDeclaredVariant(context, 'tone', {
          brand: 'brand',
          danger: 'danger',
          info: 'info',
          neutral: 'neutral',
          success: 'success',
          violet: 'violet',
          warning: 'warning',
        }),
        variant: resolveDeclaredVariant(context, 'visualVariant', {
          filled: 'filled',
          line: 'line',
          quiet: 'quiet',
        }),
      },
      captureSelector: '[data-testid="visual-qa-status-badge"]',
      surfaceClassName: statusBadgeSurface,
    };
  },
  'ui.input': (context) => {
    const availability = resolveDeclaredVariant(context, 'availability', {
      disabled: 'disabled',
      enabled: 'enabled',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
    });
    if (interaction !== 'default' && availability === 'disabled') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=${interaction}, availability=${availability}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'field') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const type = resolveDeclaredVariant(context, 'type', {
      date: 'date',
      'datetime-local': 'datetime-local',
      email: 'email',
      file: 'file',
      number: 'number',
      password: 'password',
      text: 'text',
      time: 'time',
    });
    const data = context.states.data;
    const constrainedDataTypes = new Set(['date', 'datetime-local', 'number', 'time']);
    if ((type === 'file' && data !== 'empty')
      || (constrainedDataTypes.has(type) && data !== 'empty' && data !== 'single')) {
      throw new Error(`지원하지 않는 Visual QA input data/type 조합: data=${data ?? '<missing>'}, type=${type}`);
    }
    const stressCopy = resolveTextControlCopy(context);
    const singleValues: Record<string, string | number> = {
      date: '2026-08-23',
      'datetime-local': '2026-08-23T18:30',
      email: 'qa@example.com',
      number: 42,
      password: 'Example123!',
      text: '입력 내용',
      time: '18:30',
    };
    const defaultValue = type === 'file'
      ? undefined
      : data === 'single'
        ? singleValues[type]
        : stressCopy;
    return {
      props: {
        'aria-invalid': resolveDeclaredVariant(context, 'invalid', {
          false: false,
          true: true,
        }),
        'aria-label': 'Visual QA 입력 필드',
        'data-testid': 'visual-qa-input',
        defaultValue,
        disabled: availability === 'disabled',
        placeholder: data === 'empty' && type !== 'file' ? '입력해 주세요' : undefined,
        type,
      },
      captureSelector: '[data-testid="visual-qa-input"]',
      surfaceClassName: formControlSurface,
    };
  },
  'ui.textarea': (context) => {
    const availability = resolveDeclaredVariant(context, 'availability', {
      disabled: 'disabled',
      enabled: 'enabled',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    if (interaction !== 'default' && availability === 'disabled') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=${interaction}, availability=${availability}`);
    }
    if (interaction === 'input' && context.states.data !== 'empty') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=input, data=${context.states.data ?? '<missing>'}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'field') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        'aria-invalid': resolveDeclaredVariant(context, 'invalid', {
          false: false,
          true: true,
        }),
        'aria-label': 'Visual QA 여러 줄 입력 필드',
        'data-testid': 'visual-qa-textarea',
        defaultValue: resolveTextControlCopy(context),
        disabled: availability === 'disabled',
        placeholder: resolveDeclaredVariant(context, 'placeholder', {
          missing: undefined,
          present: '여러 줄 내용을 입력해 주세요',
        }),
      },
      captureSelector: '[data-testid="visual-qa-textarea"]',
      surfaceClassName: formControlSurface,
    };
  },
  'ui.autosize-textarea': (context) => {
    const availability = resolveDeclaredVariant(context, 'availability', {
      disabled: 'disabled',
      enabled: 'enabled',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      input: 'input',
    });
    if (interaction !== 'default' && availability === 'disabled') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=${interaction}, availability=${availability}`);
    }
    if (interaction === 'input' && context.states.data !== 'empty') {
      throw new Error(`지원하지 않는 Visual QA interaction state: interactions=input, data=${context.states.data ?? '<missing>'}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'field') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const usage = resolveDeclaredVariant(context, 'usage', {
      'comment-modal': {
        className: 'w-full resize-none border-none bg-transparent text-19 leading-relaxed text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-0 min-h-[120px]',
        maxRows: 10,
        minRows: 3,
      },
      composer: {
        className: 'w-full resize-none border-none bg-transparent text-base sm:text-body leading-relaxed text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-0',
        maxRows: 10,
        minRows: 2,
      },
      'write-modal': {
        className: 'w-full resize-none border-none bg-transparent text-base sm:text-19 lg:text-20 leading-relaxed text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-0 min-h-[150px] sm:min-h-[200px] lg:min-h-[300px]',
        maxRows: 15,
        minRows: 8,
      },
    });
    return {
      props: {
        'aria-label': 'Visual QA 자동 높이 입력 필드',
        'data-testid': 'visual-qa-autosize-textarea',
        className: usage.className,
        defaultValue: resolveTextControlCopy(context),
        disabled: availability === 'disabled',
        maxRows: usage.maxRows,
        minRows: usage.minRows,
        placeholder: context.states.data === 'empty' ? '응원 메시지를 입력해 주세요' : undefined,
      },
      captureSelector: '[data-testid="visual-qa-autosize-textarea"]',
      surfaceClassName: formControlSurface,
    };
  },
  'ui.button': (context) => resolveButtonState(context, {
    includeInvalid: true,
    sizes: {
      default: 'default',
      icon: 'icon',
      iconTouch: 'iconTouch',
      lg: 'lg',
      sm: 'sm',
      touch: 'touch',
      touchLg: 'touchLg',
    },
    testId: 'visual-qa-button',
    variants: {
      brand: 'brand',
      brandOutline: 'brandOutline',
      default: 'default',
      destructive: 'destructive',
      ghost: 'ghost',
      link: 'link',
      outline: 'outline',
      secondary: 'secondary',
    },
  }),
  'ui.plain-dialog': (context) => {
    const copy = resolvePlainDialogCopy(context);
    const header = resolveDeclaredVariant(context, 'header', {
      full: { description: copy.description, hideHeader: false, title: copy.title },
      'title-only': { description: undefined, hideHeader: false, title: copy.title },
      'description-only': { description: copy.description, hideHeader: false, title: undefined },
      empty: { description: undefined, hideHeader: false, title: undefined },
      hidden: { description: copy.description, hideHeader: true, title: copy.title },
    });
    const close = resolveDeclaredVariant(context, 'close', {
      hidden: true,
      visible: false,
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (interaction !== 'default' && (close || header.hideHeader)) {
      throw new Error(`지원하지 않는 Visual QA plain dialog interaction: interactions=${interaction}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'close') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        ariaLabel: 'Visual QA 대화상자',
        children: plainDialogBody(copy.body),
        contentTestId: 'visual-qa-plain-dialog',
        description: header.description,
        footer: resolveDeclaredVariant(context, 'footer', {
          actions: plainDialogFooter(copy.primary, copy.secondary),
          none: undefined,
        }),
        hideCloseButton: close,
        hideHeader: header.hideHeader,
        onClose: () => {},
        open: true,
        placement: resolveDeclaredVariant(context, 'placement', {
          bottom: 'bottom',
          center: 'center',
          right: 'right',
        }),
        title: header.title,
      },
      captureSelector: '[data-testid="visual-qa-plain-dialog"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'ui.plain-menu': (context) => {
    const align = resolveDeclaredVariant(context, 'align', {
      end: 'end',
      start: 'start',
    });
    const count = resolveDeclaredVariant(context, 'density', {
      maximum: 12,
      one: 1,
    });
    const open = resolveDeclaredVariant(context, 'open', {
      closed: false,
      open: true,
    });
    const role = resolveDeclaredVariant<'dialog' | 'menu'>(context, 'role', {
      dialog: 'dialog',
      menu: 'menu',
    });
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      'focus-visible': 'focus-visible',
      hover: 'hover',
      pressed: 'pressed',
    });
    if (!open && (align !== 'start' || count !== 1 || role !== 'menu')) {
      throw new Error('지원하지 않는 Visual QA closed plain menu variant combination');
    }
    if (!open && context.states.data !== 'single') {
      throw new Error(`지원하지 않는 Visual QA closed plain menu data: ${context.states.data ?? '<missing>'}`);
    }
    if (interaction !== 'default' && context.interactionTargetId !== 'trigger') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    return {
      props: {
        align,
        ariaLabel: role === 'dialog' ? 'Visual QA 메뉴 대화상자' : 'Visual QA 작업 메뉴',
        children: plainMenuItems(resolvePlainMenuCopy(context), count, role),
        onOpenChange: () => {},
        open,
        role,
        trigger: createElement('button', {
          'aria-expanded': open,
          'aria-haspopup': role,
          className: 'min-h-11 max-w-full rounded-lg border bg-white px-4 py-2 font-semibold focus-visible:outline-none focus-visible:ring',
          'data-testid': 'visual-qa-plain-menu-trigger',
          type: 'button',
        }, '메뉴 열기'),
      },
      captureSelector: open
        ? '[data-vqa-harness-surface]'
        : '[data-testid="visual-qa-plain-menu-trigger"]',
      surfaceClassName: `flex ${open ? 'min-h-[620px]' : 'min-h-28'} w-full max-w-[320px] items-start ${align === 'start' ? 'justify-start' : 'justify-end'} overflow-visible bg-transparent p-4 shadow-none`,
    };
  },
  'ui.plain-button': (context) => resolveButtonState(context, {
    includeInvalid: false,
    sizes: {
      default: 'default',
      icon: 'icon',
      iconTouch: 'iconTouch',
      sm: 'sm',
      touch: 'touch',
    },
    testId: 'visual-qa-plain-button',
    variants: {
      default: 'default',
      destructive: 'destructive',
      ghost: 'ghost',
      link: 'link',
      outline: 'outline',
      secondary: 'secondary',
    },
  }),
  'ui.profile-avatar': (context) => {
    const ring = resolveDeclaredVariant(context, 'ring', {
      none: { showRing: false },
      default: { ringVariant: 'default', showRing: true },
      cheer: { ringVariant: 'cheer', showRing: true },
      cheerFeed: { ringVariant: 'cheerFeed', showRing: true },
      custom: { ringClassName: 'p-1 bg-amber-300 dark:bg-amber-600', showRing: true },
    });
    return {
      props: {
        ...resolveProfileAvatarData(context),
        ...resolveDeclaredVariant(context, 'dimensions', profileAvatarDimensions),
        ...ring,
        sizes: '(max-width: 640px) 96px, 96px',
        srcSet: `${retroAvatarDataUrl} 1x, ${retroAvatarDataUrl} 2x`,
      },
      captureSelector: ring.showRing
        ? '[data-testid="profile-avatar-frame"]'
        : '[data-testid="profile-avatar-image"], [data-testid="profile-avatar-fallback"]',
      surfaceClassName: 'flex min-h-32 w-full max-w-xs items-center justify-center overflow-visible bg-transparent p-4 shadow-none',
    };
  },
  'ui.table': (context) => {
    const copy = resolveTableCopy(context);
    const columnCount = resolveTableColumnCount(context);
    const rowCount = resolveDeclaredVariant(context, 'rows', {
      maximum: 8,
      one: 1,
    });
    const caption = resolveDeclaredVariant(context, 'caption', {
      missing: null,
      present: createElement(TableCaption, { key: 'caption' }, copy.caption),
    });
    return {
      props: {
        children: [
          caption,
          createElement(
            TableHeader,
            { key: 'header' },
            createElement(TableRow, null, ...tableHeadCells(copy, columnCount)),
          ),
          createElement(
            TableBody,
            { key: 'body' },
            ...tableBodyRows(copy, columnCount, rowCount, false),
          ),
        ].filter((child) => child !== null),
      },
      captureSelector: '[data-slot="table-container"]',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-body': (context) => {
    const copy = resolveTableCopy(context);
    const columnCount = resolveTableColumnCount(context);
    const rowCount = resolveDeclaredVariant(context, 'rows', {
      maximum: 8,
      one: 1,
    });
    const selected = resolveDeclaredVariant(context, 'selected', {
      false: false,
      true: true,
    });
    return {
      props: { children: tableBodyRows(copy, columnCount, rowCount, selected) },
      captureSelector: '[data-slot="table-body"]',
      semanticHost: 'table',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-caption': (context) => ({
    props: { children: resolveTableCopy(context).caption },
    captureSelector: '[data-slot="table-caption"]',
    semanticHost: 'table',
    surfaceClassName: tablePrimitiveSurface,
  }),
  'ui.table-cell': (context) => {
    const copy = resolveTableCopy(context);
    return {
      props: {
        children: resolveDeclaredVariant(context, 'content', {
          checkbox: tableCheckbox('행 선택'),
          text: copy.cell,
        }),
      },
      captureSelector: '[data-slot="table-cell"]',
      semanticHost: 'table-body-row',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-footer': (context) => {
    const copy = resolveTableCopy(context);
    const columnCount = resolveTableColumnCount(context);
    return {
      props: {
        children: createElement(
          TableRow,
          null,
          ...tableBodyCells(copy, columnCount),
        ),
      },
      captureSelector: '[data-slot="table-footer"]',
      semanticHost: 'table',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-head': (context) => {
    const copy = resolveTableCopy(context);
    return {
      props: {
        children: resolveDeclaredVariant(context, 'content', {
          checkbox: tableCheckbox('전체 행 선택'),
          text: copy.head,
        }),
      },
      captureSelector: '[data-slot="table-head"]',
      semanticHost: 'table-header-row',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-header': (context) => {
    const copy = resolveTableCopy(context);
    return {
      props: {
        children: createElement(
          TableRow,
          null,
          ...tableHeadCells(copy, resolveTableColumnCount(context)),
        ),
      },
      captureSelector: '[data-slot="table-header"]',
      semanticHost: 'table',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.table-row': (context) => {
    const copy = resolveTableCopy(context);
    const interaction = requireStateValueFromMap(context, 'interactions', {
      default: 'default',
      hover: 'hover',
    });
    if (interaction === 'hover' && context.interactionTargetId !== 'row') {
      throw new Error(`지원하지 않는 Visual QA interaction target: ${context.interactionTargetId ?? '<missing>'}`);
    }
    const selected = resolveDeclaredVariant(context, 'selected', {
      false: undefined,
      true: 'selected',
    });
    return {
      props: {
        children: tableBodyCells(copy, resolveTableColumnCount(context)),
        'data-state': selected,
        'data-testid': 'visual-qa-table-row',
      },
      captureSelector: '[data-slot="table-row"]',
      semanticHost: 'table-body',
      surfaceClassName: tablePrimitiveSurface,
    };
  },
  'ui.skeleton.loading': (context) => {
    requireStateValue(context, 'data', 'loading');
    const className = resolveDeclaredVariant(context, 'usage', skeletonUsageClasses);
    return {
      props: {
        className,
        'aria-label': '콘텐츠를 불러오는 중',
      },
      surfaceClassName: skeletonSurfaceClassName(className),
    };
  },
  'verification-required.dialog': (context) => {
    const mode = resolveDeclaredVariant(context, 'mode', {
      normal: 'normal',
      security: 'security',
    });
    requireStateValue(
      context,
      'permissions',
      mode === 'security' ? 'user' : 'user-unverified',
    );
    if (mode === 'normal' && context.variants.copyPreset !== 'none') {
      throw new Error(`지원하지 않는 Visual QA state/variant 조합: copyPreset=${context.variants.copyPreset}, mode=${mode}`);
    }
    return {
      props: {
        ...resolveVerificationRequiredDialogCopy(context),
        isOpen: true,
        mode,
        onClose: () => {},
        onConfirm: () => {},
      },
      captureSelector: '[data-testid="verification-required-dialog"]',
    };
  },
  'viewport-deferred': (context) => {
    const phase = resolveDeclaredVariant(context, 'phase', {
      content: 'content',
      fallback: 'fallback',
    });
    return {
      props: {
        ...resolveViewportDeferredSlots(context),
        className: 'w-full min-w-0 overflow-x-clip',
        containerTestId: 'visual-qa-viewport-deferred',
      },
      captureSelector: `[data-testid="visual-qa-viewport-deferred"] [data-vqa-deferred-slot="${phase}"]`,
      surfaceClassName: 'block min-h-0 w-full overflow-visible p-0',
    };
  },
  'welcome-guide': (context) => {
    const dataState = context.states.data;
    if (dataState !== 'populated' && dataState !== 'broken-image') {
      throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
    }
    return {
      props: {
        logoSrc: dataState === 'broken-image'
          ? 'data:image/png;base64,bm90LXZhbGlk'
          : undefined,
      },
      captureSelector: '[data-testid="home-onboarding-inline"]',
      surfaceClassName: 'block min-h-0 w-full overflow-visible bg-transparent p-0 shadow-none',
    };
  },
};

export const KNOWN_COMPONENT_STATE_ADAPTER_IDS = Object.freeze(Object.keys(adapters).sort());

export const resolveComponentStateAdapter = (
  adapterId: string,
  context: ComponentStateAdapterContext,
) => {
  const adapter = adapters[adapterId];
  if (!adapter) throw new Error(`등록되지 않은 Visual QA state adapter: ${adapterId}`);
  return adapter(context);
};
