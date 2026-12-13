import { parseError } from './errorUtils';
import { consumeOAuth2State } from '../api/authPublic';
import { resolveOAuthErrorCode } from './authFlow';

export type OAuthStateConsumeResult =
  | { kind: 'success'; data: Awaited<ReturnType<typeof consumeOAuth2State>> }
  | { kind: 'retryable'; errorCode: string }
  | { kind: 'failed'; errorCode: string };

export const isRetryableOAuthStateConsumeError = (error: unknown): boolean => {
  const parsed = parseError(error);
  if (parsed.responseCode === 'OAUTH2_STATE_NOT_FOUND') {
    return false;
  }

  if (
    parsed.type === 'NETWORK'
    || parsed.statusCode === 408
    || parsed.statusCode === 429
    || (parsed.statusCode !== null && parsed.statusCode >= 500)
  ) {
    return true;
  }

  return error instanceof TypeError && /failed to fetch/i.test(error.message);
};

export const consumeOAuthStateForCallback = async (
  stateId: string,
): Promise<OAuthStateConsumeResult> => {
  try {
    return { kind: 'success', data: await consumeOAuth2State(stateId) };
  } catch (error) {
    const responseCode = parseError(error).responseCode;
    const errorCode = resolveOAuthErrorCode(responseCode);
    return isRetryableOAuthStateConsumeError(error)
      ? { kind: 'retryable', errorCode }
      : { kind: 'failed', errorCode };
  }
};
