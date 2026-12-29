import { createElement, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { SeatViewPhotosVisualQaStateOverride } from '../../hooks/useSeatViewPhotos';
import { StadiumSeatMapErrorFallback } from '../../components/stadium/StadiumSeatMapStates';
import type { SeatViewDirectUploadVisualQaStateOverride } from '../../components/stadiumSeatMap/SeatViewDirectUploadModal';
import type { SeatMapFilterGroup } from '../../components/stadiumSeatMap/seatMapCommonTypes';
import { CHANGWON_BLOCKS } from '../../data/changwonSeatData';
import type { ChangwonSeatMapStateOverride } from '../../components/stadiums/changwon/ChangwonSeatMap';
import { DAEGU_CANONICAL_BLOCKS } from '../../data/daeguCanonicalSeatMap';
import type { DaeguSeatMapStateOverride } from '../../components/stadiums/daegu/DaeguSeatMap';
import { DAEJEON_BLOCKS } from '../../data/daejeonSeatData';
import type { DaejeonSeatMapStateOverride } from '../../components/stadiums/daejeon/DaejeonSeatMap';
import { GWANGJU_BLOCKS } from '../../data/gwangjuSeatData';
import type { GwangjuSeatMapStateOverride } from '../../components/stadiums/gwangju/GwangjuSeatMap';
import { GOCHEOK_BLOCKS } from '../../data/gocheokSeatData';
import type { GocheokSeatMapStateOverride } from '../../components/stadiums/gocheok/GocheokSeatMap';
import { INCHEON_BLOCKS } from '../../data/incheonSeatData';
import type { IncheonSeatMapStateOverride } from '../../components/stadiums/incheon/IncheonSeatMap';
import { JAMSIL_BLOCKS } from '../../data/jamsilSeatData';
import type { JamsilSeatMapStateOverride } from '../../components/stadiums/jamsil/JamsilSeatMap';
import { SAJIK_CANONICAL_BLOCKS } from '../../data/sajikCanonicalSeatMap';
import { SUWON_BLOCKS } from '../../data/suwonSeatData';
import type { SuwonSeatMapStateOverride } from '../../components/stadiums/suwon/SuwonSeatMap';
import type { CategoryType, Stadium } from '../../types/stadium';
import type { Place as StadiumPlace } from '../../types/stadium';
import type { StadiumGuideRuntimeVisualQaStateOverride } from '../../components/stadium/StadiumGuideRuntime';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  stadiumNames,
  VisualQaThrowingState,
} from './shared';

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

const SEAT_MAP_FILTER_BAR_INTERACTION_EVENT = 'visual-qa:seat-map-filter-bar-interaction';

const GOCHEOK_FACILITY_INTERACTION_EVENT = 'visual-qa:gocheok-facility-interaction';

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

export const stadiumStateAdapters: Record<string, ComponentStateAdapter> = {
  'stadium.today-context-card': (context) => {
    const data = requireStateValueFromMap(context, 'data', {
      empty: 'empty',
      single: 'single',
      'long-korean': 'long-korean',
    });
    const theme = resolveDeclaredVariant<'light' | 'dark'>(context, 'theme', {
      light: 'light',
      dark: 'dark',
    });
    const isEmpty = data === 'empty';

    return {
      props: {
        stadiumId: 'JAMSIL',
        initialSummary: {
          stadiumId: 'JAMSIL',
          date: '2026-05-01',
          games: isEmpty
            ? []
            : [{ gameId: 'g1', homeTeam: 'LG', awayTeam: 'KT', startTime: '18:30:00' }],
          recruitingPartyCount: isEmpty ? 0 : 1,
          parties: isEmpty
            ? []
            : [{
              id: 1,
              homeTeam: 'LG',
              awayTeam: 'KT',
              gameTime: '18:30:00',
              section: data === 'long-korean'
                ? '모바일 화면에서도 자연스럽게 줄바꿈되어야 하는 매우 긴 1루 응원 지정석 구역 이름'
                : '1루 응원석',
              currentParticipants: 2,
              maxParticipants: 4,
            }],
        },
      },
      captureSelector: '[data-testid="stadium-today-context-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-sm overflow-visible bg-background p-2 shadow-none',
      theme,
    };
  },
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
  'seat-map-filter-bar': (context) => resolveSeatMapFilterBarAdapter(context),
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
};
