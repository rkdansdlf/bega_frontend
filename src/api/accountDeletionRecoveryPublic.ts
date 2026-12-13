import type { AccountDeletionRecoveryInfo } from '../types/profile';
import { AccountDeletionRecoveryRequestError } from '../utils/accountDeletionRecoveryError';
import { PublicApiError, publicPost } from './publicClient';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
}

const getEnvelopeMessage = (fallback: string, error: unknown): string =>
  error instanceof Error && error.message
    ? error.message
    : fallback;

const toRecoveryRequestError = (fallback: string, error: unknown): AccountDeletionRecoveryRequestError => {
  if (error instanceof AccountDeletionRecoveryRequestError) {
    return error;
  }

  const message = getEnvelopeMessage(fallback, error);
  if (error instanceof PublicApiError) {
    return new AccountDeletionRecoveryRequestError(message, error.data?.code, error.status);
  }

  return new AccountDeletionRecoveryRequestError(message);
};

export async function getAccountDeletionRecoveryInfo(token: string): Promise<AccountDeletionRecoveryInfo> {
  try {
    const response = await publicPost<ApiEnvelope<AccountDeletionRecoveryInfo>, { token: string }>(
      '/auth/account/deletion/recovery/info',
      { token },
    );

    if (!response.success || !response.data) {
      throw new AccountDeletionRecoveryRequestError(
        response.message || '계정 복구 정보를 확인하지 못했습니다.',
        response.code,
        200,
      );
    }

    return response.data;
  } catch (error) {
    throw toRecoveryRequestError('계정 복구 정보 조회에 실패했습니다.', error);
  }
}

export async function requestAccountDeletionRecovery(token: string): Promise<void> {
  try {
    const response = await publicPost<ApiEnvelope<undefined>, { token: string }>(
      '/auth/account/deletion/recovery',
      { token },
    );

    if (!response.success) {
      throw new AccountDeletionRecoveryRequestError(
        response.message || '계정 복구에 실패했습니다.',
        response.code,
        200,
      );
    }
  } catch (error) {
    throw toRecoveryRequestError('계정 복구에 실패했습니다.', error);
  }
}
