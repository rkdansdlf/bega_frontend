import { createElement, Fragment } from 'react';
import {
  type ComponentStateAdapterContext,
  type ComponentStateAdapterResult,
  type ComponentStateAdapter,
  resolveDeclaredVariant,
  requireStateValue,
  requireStateValueFromMap,
  mobileViewportDirectSurface,
} from './shared';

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

const authLayoutCopy = {
  'long-korean': '모바일 화면에서도 인증 절차의 목적과 다음 행동을 분명히 이해할 수 있도록 충분히 길게 작성한 안내 문구입니다.',
  'maximum-supported': '계정 정보 확인, 보안 설정, 복구 수단 검토, 서비스 약관 확인을 모두 마친 뒤 다음 단계로 이동해 주세요.',
  single: '인증 흐름 콘텐츠',
  'unbroken-token': `AUTH-LAYOUT-${'X'.repeat(180)}`,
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

export const authStateAdapters: Record<string, ComponentStateAdapter> = {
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
};
