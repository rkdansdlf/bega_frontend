export const isRetryableOAuthEmailChallengeError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const value = error as {
    status?: unknown;
    code?: unknown;
    message?: unknown;
    response?: { status?: unknown };
  };
  const status = typeof value.status === 'number'
    ? value.status
    : typeof value.response?.status === 'number' ? value.response.status : null;

  if (
    status === null && (
      value.code === 'ERR_NETWORK'
      || value.code === 'ECONNABORTED'
      || value.message === 'Network Error'
      || (error instanceof TypeError && /failed to fetch/i.test(error.message))
      || (error instanceof Error && /^Request timed out after \d+ms$/i.test(error.message))
    )
  ) {
    return true;
  }

  return status === 408 || status === 429 || (status !== null && status >= 500);
};
