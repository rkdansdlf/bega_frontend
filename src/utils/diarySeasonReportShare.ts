export type ShareOutcome = 'shared' | 'cancelled' | 'unavailable';

type ShareTarget = { share?: (data: { title: string; text: string }) => Promise<void> };

export const shareSeasonReport = async (
  target: ShareTarget,
  data: { title: string; text: string },
): Promise<ShareOutcome> => {
  if (typeof target.share !== 'function') {
    return 'unavailable';
  }
  try {
    await target.share(data);
    return 'shared';
  } catch (error) {
    // 사용자가 공유 창을 닫은 경우에는 복사로 넘어가지 않는다.
    return (error as { name?: unknown } | null)?.name === 'AbortError' ? 'cancelled' : 'unavailable';
  }
};
