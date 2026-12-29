import {
  createElement,
  Fragment,
  lazy,
  Suspense,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import type { CheerPost } from '../../api/cheerApi';
import { useConfirmDialog } from '../../components/contexts/confirmDialogCore';
import { useErrorModal } from '../../components/contexts/ErrorModalContext';
import type { ConfirmOptions } from '../../components/contexts/confirmDialogCore';
import type GlobalErrorDialogContentComponent from '../../components/common/GlobalErrorDialogContent';
import { FRANCHISE_TEAM_IDS } from '../../constants/teams';
import type { ErrorData } from '../../types/error';
import {
  emitVisualQaInteraction,
  VisualQaInteractionMarker,
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  validVisualQaImage,
  VisualQaThrowingState,
  brokenVisualQaImage,
} from './shared';

const VisualQaGlobalErrorDialogContent = lazy(() => import('../../components/common/GlobalErrorDialogContent'));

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

const CONFIRM_DIALOG_PROVIDER_INTERACTION_EVENT = 'visual-qa:confirm-dialog-provider-interaction';

const CONFIRM_DIALOG_RENDERER_INTERACTION_EVENT = 'visual-qa:confirm-dialog-renderer-interaction';

const ERROR_MODAL_PROVIDER_INTERACTION_EVENT = 'visual-qa:error-modal-provider-interaction';

const REPOST_MODAL_INTERACTION_EVENT = 'visual-qa:repost-modal-interaction';

const REPORT_MODAL_INTERACTION_EVENT = 'visual-qa:report-modal-interaction';

const SWIPE_TO_REVEAL_INTERACTION_EVENT = 'visual-qa:swipe-to-reveal-interaction';

const IMAGE_GRID_LOCAL_ASSETS = [
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%232d5f4f"/%3E%3Ccircle cx="320" cy="320" r="180" fill="%23d8b36a"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%2317355d"/%3E%3Cpath d="M0 520L240 260L400 420L640 100V640H0Z" fill="%23f1c27d"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%23c05640"/%3E%3Crect x="120" y="120" width="400" height="400" rx="40" fill="%23fff7ed" opacity=".88"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%237c3aed"/%3E%3Cpath d="M320 80L390 250L570 270L430 390L470 570L320 475L170 570L210 390L70 270L250 250Z" fill="%23fef08a"/%3E%3C/svg%3E',
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"%3E%3Crect width="640" height="640" fill="%230f766e"/%3E%3Ccircle cx="180" cy="180" r="110" fill="%23fef3c7"/%3E%3Ccircle cx="460" cy="460" r="150" fill="%2399f6e4" opacity=".8"/%3E%3C/svg%3E',
] as const;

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

export const commonStateAdapters: Record<string, ComponentStateAdapter> = {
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
  'team-recommendation.share-card': (context) => {
    if (context.componentId !== 'src/components/common/TeamRecommendationShareCard.tsx#TeamRecommendationShareCard') {
      throw new Error('team-recommendation.share-card only supports TeamRecommendationShareCard');
    }
    const status = resolveDeclaredVariant<'guest' | 'can-apply' | 'already-favorite'>(context, 'status', {
      guest: 'guest',
      'can-apply': 'can-apply',
      'already-favorite': 'already-favorite',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const harnessAuthState = status === 'guest'
      ? { user: null }
      : {
          user: {
            id: status === 'can-apply' ? 101 : 102,
            email: 'fan@bega.kr',
            name: '비주얼 QA',
            favoriteTeam: status === 'can-apply' ? '없음' : 'LG',
          },
        };
    return {
      props: {
        recommendedTeam: 'LG',
        recommendedTeamLabel: 'LG 트윈스',
        matchScore: 85,
        sortedTeamScores: [
          ['LG', 85],
          ['DB', 60],
        ],
      },
      harnessAuthState,
      captureSelector: '[data-testid="team-test-share-card"]',
      surfaceClassName: 'block w-full max-w-xl overflow-visible bg-transparent p-0',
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
};
