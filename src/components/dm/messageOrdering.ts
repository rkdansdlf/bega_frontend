import type { DirectMessage } from '../../types/dm';

const normalizeNumericId = (id: DirectMessage['id']): string | null => {
  const value = String(id);
  if (!/^\d+$/.test(value)) {
    return null;
  }
  return value.replace(/^0+(?=\d)/, '');
};

const compareMessageIds = (left: DirectMessage['id'], right: DirectMessage['id']): number => {
  const leftNumericId = normalizeNumericId(left);
  const rightNumericId = normalizeNumericId(right);

  if (leftNumericId !== null && rightNumericId !== null) {
    if (leftNumericId.length !== rightNumericId.length) {
      return leftNumericId.length - rightNumericId.length;
    }
    return leftNumericId.localeCompare(rightNumericId);
  }

  const leftIsPending = typeof left === 'string' && left.startsWith('pending-');
  const rightIsPending = typeof right === 'string' && right.startsWith('pending-');
  if (leftIsPending !== rightIsPending) {
    return leftIsPending ? 1 : -1;
  }

  return String(left).localeCompare(String(right));
};

export const sortDirectMessages = (messages: DirectMessage[]): DirectMessage[] => (
  [...messages].sort((left, right) => {
    const leftTimestamp = Date.parse(left.createdAt);
    const rightTimestamp = Date.parse(right.createdAt);
    if (!Number.isFinite(leftTimestamp) || !Number.isFinite(rightTimestamp)) {
      return 0;
    }
    if (leftTimestamp !== rightTimestamp) {
      return leftTimestamp - rightTimestamp;
    }
    return compareMessageIds(left.id, right.id);
  })
);
