import { createElement } from 'react';
import {
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
} from './shared';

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

export const landingStateAdapters: Record<string, ComponentStateAdapter> = {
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
};
