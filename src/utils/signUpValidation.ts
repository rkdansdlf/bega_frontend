// src/utils/signUpValidation.ts
// 가입 화면만 쓰는 검증. 로그인·비밀번호 재설정 번들에 섞이지 않도록 validation.ts와 분리한다.
import { VALIDATION_RULES, ERROR_MESSAGES } from '../constants/validation';
import {
  SignUpFieldAvailability,
  SignUpFieldAvailabilityState,
  SignUpFormData,
} from '../types/auth';
import { hasNonAsciiCharacters, sanitizeLoginText } from './validation';

type SignUpAvailabilityField = 'handle' | 'email';

const SIGNUP_AVAILABILITY_MESSAGES: Record<SignUpAvailabilityField, Record<Exclude<SignUpFieldAvailabilityState, 'idle'>, string>> = {
  handle: {
    checking: '핸들 중복 확인 중...',
    available: '사용 가능한 핸들입니다.',
    taken: '이미 사용 중인 핸들입니다.',
    error: '핸들 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  },
  email: {
    checking: '이메일 중복 확인 중...',
    available: '사용 가능한 이메일입니다.',
    taken: '이미 사용 중인 이메일입니다.',
    error: '이메일 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  },
};

export const SIGNUP_AVAILABILITY_DEBOUNCE_MS = 450;

export const createSignUpAvailabilityState = (
  field: SignUpAvailabilityField,
  state: SignUpFieldAvailabilityState,
  normalized?: string,
  message?: string,
): SignUpFieldAvailability => ({
  state,
  message: state === 'idle' ? '' : message || SIGNUP_AVAILABILITY_MESSAGES[field][state],
  normalized,
});

export const normalizeSignUpHandleInput = (value: string): string => {
  const lowercased = sanitizeLoginText(value.toLowerCase());
  if (lowercased === '' || lowercased === '@') {
    return '@';
  }
  return lowercased.startsWith('@') ? lowercased : `@${lowercased}`;
};

export const normalizeSignUpHandleValue = (value: string): string => {
  const normalized = sanitizeLoginText(value.trim().toLowerCase());
  if (!normalized || normalized === '@') {
    return '@';
  }
  return normalized.startsWith('@') ? normalized : `@${normalized}`;
};

export const normalizeSignUpEmailValue = (value: string): string => value.trim().toLowerCase();

// ========== 회원가입 검증 (기존) ==========
export const validateField = (
  fieldName: keyof SignUpFormData,
  value: string,
  formData?: SignUpFormData
): string => {
  const trimmedValue = value.trim();
  switch (fieldName) {
    case 'name':
      if (!trimmedValue) {
        return '닉네임을 입력해주세요';
      }
      return '';

    case 'handle':
      if (!trimmedValue) {
        return '핸들을 입력해주세요.';
      }
      if (hasNonAsciiCharacters(trimmedValue)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (!/^@[a-z0-9_]{1,14}$/.test(value)) {
        return '핸들은 @로 시작하고 15자 이내의 영문 소문자, 숫자, 언더바(_)만 가능합니다.';
      }
      return '';

    case 'email':
      if (!trimmedValue) {
        return ERROR_MESSAGES.EMAIL.REQUIRED;
      }
      if (hasNonAsciiCharacters(trimmedValue)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (!VALIDATION_RULES.EMAIL.REGEX.test(trimmedValue)) {
        return ERROR_MESSAGES.EMAIL.INVALID;
      }
      return '';

    case 'password':
      if (!value) {
        return ERROR_MESSAGES.PASSWORD.REQUIRED;
      }
      if (/\s/.test(value) || hasNonAsciiCharacters(value)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (value.length < VALIDATION_RULES.PASSWORD.MIN_LENGTH) {
        return ERROR_MESSAGES.PASSWORD.MIN_LENGTH;
      }
      if (!VALIDATION_RULES.PASSWORD.REGEX.test(value)) {
        return ERROR_MESSAGES.PASSWORD.INVALID;
      }
      return '';

    case 'confirmPassword':
      if (!value) {
        return ERROR_MESSAGES.CONFIRM_PASSWORD.REQUIRED;
      }
      if (formData && value !== formData.password) {
        return ERROR_MESSAGES.CONFIRM_PASSWORD.NOT_MATCH;
      }
      return '';

    case 'favoriteTeam':
      if (!value) {
        return '응원팀을 선택해주세요';
      }
      return '';

    default:
      return '';
  }
};

export const validateAllFields = (formData: SignUpFormData) => {
  return {
    name: validateField('name', formData.name),
    handle: validateField('handle', formData.handle),
    email: validateField('email', formData.email),
    password: validateField('password', formData.password),
    confirmPassword: validateField('confirmPassword', formData.confirmPassword, formData),
    favoriteTeam: validateField('favoriteTeam', formData.favoriteTeam),
  };
};
