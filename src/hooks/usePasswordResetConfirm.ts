// hooks/usePasswordResetConfirm.ts
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  sanitizeLoginPasswordText,
  validatePasswordResetField,
  validatePasswordResetForm,
} from '../utils/validation';
import { readPasswordResetToken, stripPasswordResetTokenFromUrl } from '../utils/passwordResetToken';
import type { PasswordResetConfirmFormData, PasswordResetConfirmFieldErrors } from '../types/auth';

let authPublicModulePromise: Promise<typeof import('../api/authPublic')> | null = null;

const loadAuthPublicModule = () => {
  authPublicModulePromise ??= import('../api/authPublic');
  return authPublicModulePromise;
};

const initialFormData: PasswordResetConfirmFormData = {
  newPassword: '',
  confirmPassword: '',
};

const initialFieldErrors: PasswordResetConfirmFieldErrors = {
  newPassword: '',
  confirmPassword: '',
};

export const usePasswordResetConfirm = () => {
  const location = useLocation();
  const [token] = useState(() => {
    const browserWindow = globalThis.window;
    const stagedToken = browserWindow?.__begaPasswordResetToken;
    return stagedToken ?? readPasswordResetToken(location.search, location.hash);
  });
  
  const [formData, setFormData] = useState<PasswordResetConfirmFormData>(initialFormData);
  const [fieldErrors, setFieldErrors] = useState<PasswordResetConfirmFieldErrors>(initialFieldErrors);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 토큰 없으면 에러 설정
  useEffect(() => {
    if (!token) {
      setError('유효하지 않은 링크입니다. 비밀번호 재설정을 다시 요청해주세요.');
      return;
    }

    const browserWindow = globalThis.window;
    if (!browserWindow) return;

    if (browserWindow.__begaPasswordResetToken === token) delete browserWindow.__begaPasswordResetToken;
    const sanitizedUrl = stripPasswordResetTokenFromUrl(browserWindow.location.href);
    const currentUrl = `${browserWindow.location.pathname}${browserWindow.location.search}${browserWindow.location.hash}`;
    if (sanitizedUrl !== currentUrl) {
      browserWindow.history.replaceState(browserWindow.history.state, '', sanitizedUrl);
    }
  }, [token]);

  const handleFieldChange = (fieldName: keyof PasswordResetConfirmFormData, value: string) => {
    const nextValue = sanitizeLoginPasswordText(value);
    setFormData({ ...formData, [fieldName]: nextValue });
    
    // 에러 초기화
    if (fieldErrors[fieldName]) {
      setFieldErrors({ ...fieldErrors, [fieldName]: '' });
    }
    if (error) {
      setError(null);
    }
  };

  const handleFieldBlur = (fieldName: keyof PasswordResetConfirmFormData) => {
    const value = formData[fieldName];
    const errorMessage = validatePasswordResetField(fieldName, value, formData);
    setFieldErrors({ ...fieldErrors, [fieldName]: errorMessage });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('유효하지 않은 토큰입니다.');
      return;
    }

    // 검증
    const errors = validatePasswordResetForm(formData);
    setFieldErrors(errors);

    if (Object.values(errors).some(error => error !== '')) {
      return;
    }

    setIsLoading(true);

    try {
      const { confirmPasswordReset } = await loadAuthPublicModule();
      const data = await confirmPasswordReset(token, formData.newPassword, formData.confirmPassword);
      
      if (data.success) {
        setIsCompleted(true);
      } else {
        setError(data.message || '비밀번호 변경에 실패했습니다.');
      }
    } catch (err) {
      console.error('Password reset confirm error:', err);
      setError((err as Error).message || '서버와 통신 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleNewPasswordVisibility = () => {
    setShowNewPassword(!showNewPassword);
  };

  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  return {
    token,
    formData,
    fieldErrors,
    showNewPassword,
    showConfirmPassword,
    isCompleted,
    isLoading,
    error,
    handleFieldChange,
    handleFieldBlur,
    handleSubmit,
    toggleNewPasswordVisibility,
    toggleConfirmPasswordVisibility,
  };
};
