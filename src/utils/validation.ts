// src/utils/validation.ts
import { VALIDATION_RULES, ERROR_MESSAGES } from '../constants/validation';
import { PasswordResetConfirmFormData } from '../types/auth';

const NON_ASCII_REGEX = /[^\x20-\x7E]/;
const NON_ASCII_REPLACE_REGEX = /[^\x20-\x7E]/g;

export const sanitizeLoginText = (value: string): string => value.replace(NON_ASCII_REPLACE_REGEX, '');
export const sanitizeLoginPasswordText = (value: string): string => sanitizeLoginText(value).replace(/\s/g, '');

export const hasNonAsciiCharacters = (value: string): boolean => NON_ASCII_REGEX.test(value);

export const validatePasswordResetField = (
  fieldName: keyof PasswordResetConfirmFormData,
  value: string,
  formData?: PasswordResetConfirmFormData
): string => {
  switch (fieldName) {
    case 'newPassword':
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
      if (/\s/.test(value) || hasNonAsciiCharacters(value)) {
        return ERROR_MESSAGES.ENCODE.INVALID;
      }
      if (formData && value !== formData.newPassword) {
        return ERROR_MESSAGES.CONFIRM_PASSWORD.NOT_MATCH;
      }
      return '';

    default:
      return '';
  }
};

export const validatePasswordResetForm = (formData: PasswordResetConfirmFormData) => {
  return {
    newPassword: validatePasswordResetField('newPassword', formData.newPassword),
    confirmPassword: validatePasswordResetField('confirmPassword', formData.confirmPassword, formData),
  };
};
