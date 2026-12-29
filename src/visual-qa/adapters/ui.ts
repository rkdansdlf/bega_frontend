import { createElement, type ComponentProps } from 'react';
import { AlertDescription, AlertTitle } from '../../components/ui/alert';
import {
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import skeletonUsageContract from '../../../contracts/visual-qa-skeleton-usages-v1.json';
import {
  type ComponentStateAdapterContext,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  type VisualQaToastTone,
  VisualQaToastSeed,
  retroAvatarDataUrl,
} from './shared';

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

export const uiStateAdapters: Record<string, ComponentStateAdapter> = {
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
};
