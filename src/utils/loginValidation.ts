// src/utils/loginValidation.ts
// 이메일·로그인 입력 검증. 비밀번호 재설정 확인 번들에 섞이지 않도록 validation.ts와 분리한다.
import { VALIDATION_RULES, ERROR_MESSAGES } from '../constants/validation';
import { LoginFormData } from '../types/auth';
import { hasNonAsciiCharacters } from './validation';

// 🔥 로그인 검증 추가
export const validateLoginField = (
  fieldName: keyof LoginFormData,
  value: string
): string => {
  const asciiValue = value.trim();

  switch (fieldName) {
    case 'email':
      if (!value.trim()) {
        return ERROR_MESSAGES.EMAIL.REQUIRED;
      }
      if (hasNonAsciiCharacters(asciiValue)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (!VALIDATION_RULES.EMAIL.REGEX.test(value.trim())) {
        return ERROR_MESSAGES.EMAIL.INVALID;
      }
      return '';

    case 'password':
      if (!value) {
        return ERROR_MESSAGES.PASSWORD.REQUIRED;
      }
      if (/\s/.test(value)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (hasNonAsciiCharacters(value)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      return '';

    default:
      return '';
  }
};

export const validateLoginForm = (formData: LoginFormData) => {
  return {
    email: validateLoginField('email', formData.email),
    password: validateLoginField('password', formData.password),
  };
};
