// hooks/usePasswordResetConfirm.ts
import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  sanitizeLoginPasswordText,
  validatePasswordResetField,
  validatePasswordResetForm,
} from '../utils/validation';
import {
  clearStagedPasswordResetToken,
  readStagedPasswordResetToken,
  stripPasswordResetTokenFromUrl,
} from '../utils/passwordResetToken';
import {
  getPasswordResetTokenFromLocation,
  removePasswordResetTokenFromLocation,
} from '../utils/passwordResetLink';
import { peekInitialRecoveryToken } from '../utils/accountRecoveryToken';
import {
  clearInitialRecoveryToken,
  recoveryTokenGeneration,
} from '../utils/accountRecoveryTokenStage';
import type { PasswordResetConfirmFormData, PasswordResetConfirmFieldErrors } from '../types/auth';

let authPublicModulePromise: Promise<typeof import('../api/authPublic')> | null = null;

const loadAuthPublicModule = () => {
  authPublicModulePromise ??= import('../api/authPublic');
  return authPublicModulePromise;
};

const useUrlCleanupEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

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
  const navigate = useNavigate();
  const [token] = useState(() => (
    readStagedPasswordResetToken()
    || getPasswordResetTokenFromLocation(
      location.search,
      location.hash,
      peekInitialRecoveryToken() ?? '',
    )
  ));
  const [formData, setFormData] = useState<PasswordResetConfirmFormData>(initialFormData);
  const [fieldErrors, setFieldErrors] = useState<PasswordResetConfirmFieldErrors>(initialFieldErrors);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useUrlCleanupEffect(() => {
    const stagedGeneration = recoveryTokenGeneration();
    if (stagedGeneration) {
      clearInitialRecoveryToken(stagedGeneration);
    }

    const safeLocation = removePasswordResetTokenFromLocation(location.search, location.hash);
    if (safeLocation.search === location.search && safeLocation.hash === location.hash) {
      return;
    }

    const safeUrl = `${location.pathname}${safeLocation.search}${safeLocation.hash}`;
    window.history.replaceState(window.history.state, '', safeUrl);
    navigate(safeUrl, { replace: true, state: location.state });
  }, [location.hash, location.pathname, location.search, location.state, navigate]);

  // 토큰 없으면 에러 설정
  useEffect(() => {
    clearStagedPasswordResetToken();
    if (!token) {
      setError('유효하지 않은 링크입니다. 비밀번호 재설정을 다시 요청해주세요.');
      return;
    }

    const browserWindow = globalThis.window;
    if (!browserWindow) return;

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
      setError('잘못된 링크입니다. 메일을 확인해주세요.');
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
