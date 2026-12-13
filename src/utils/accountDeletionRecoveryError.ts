const TERMINAL_RECOVERY_CODES = new Set([
  'INVALID_RECOVERY_LINK',
  'RECOVERY_LINK_ALREADY_USED',
  'RECOVERY_LINK_EXPIRED',
  'RECOVERABLE_DELETION_NOT_FOUND',
]);

export class AccountDeletionRecoveryRequestError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AccountDeletionRecoveryRequestError';
  }
}

export const isTerminalAccountDeletionRecoveryError = (error: unknown): boolean => (
  error instanceof Error
  && (error as Error & { code?: unknown; status?: unknown }).status === 400
  && typeof (error as Error & { code?: unknown }).code === 'string'
  && TERMINAL_RECOVERY_CODES.has((error as Error & { code: string }).code)
);

export async function classifyRecoveryErrorIfCurrent(
  error: unknown,
  isCurrent: () => boolean,
  classify: (error: unknown) => Promise<boolean>,
  onTerminal: () => void,
): Promise<boolean> {
  const terminal = await classify(error);
  if (!isCurrent()) return false;
  if (terminal) onTerminal();
  return true;
}
