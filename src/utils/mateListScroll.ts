// 목록 → 상세 → 뒤로 갔을 때 보던 위치로 돌아오기 위한 스크롤 위치 기억.
// 전역 ScrollToTop 이 경로가 바뀔 때마다 맨 위로 올리므로, 목록이 직접 위치를 저장·복원한다.
const MATE_LIST_SCROLL_STORAGE_KEY = 'mateListScrollPositions';
const MAX_SAVED_POSITIONS = 8;

type ScrollPositions = Record<string, number>;

const readPositions = (): ScrollPositions => {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(MATE_LIST_SCROLL_STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed as ScrollPositions : {};
  } catch {
    return {};
  }
};

const writePositions = (positions: ScrollPositions) => {
  try {
    window.sessionStorage.setItem(MATE_LIST_SCROLL_STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // 저장소를 쓸 수 없으면 위치 복원만 생략한다.
  }
};

export const saveMateListScroll = (listPath: string, scrollY: number): void => {
  if (typeof window === 'undefined' || !Number.isFinite(scrollY) || scrollY <= 0) {
    return;
  }

  const positions = readPositions();
  delete positions[listPath];
  positions[listPath] = Math.round(scrollY);
  const keys = Object.keys(positions);
  keys.slice(0, Math.max(0, keys.length - MAX_SAVED_POSITIONS)).forEach((key) => {
    delete positions[key];
  });
  writePositions(positions);
};

/** 저장된 위치를 한 번만 돌려주고 지운다. */
export const takeMateListScroll = (listPath: string): number | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const positions = readPositions();
  const saved = positions[listPath];
  if (typeof saved !== 'number' || !Number.isFinite(saved) || saved <= 0) {
    return null;
  }

  delete positions[listPath];
  writePositions(positions);
  return saved;
};

/** 목록 내용이 그려질 때까지 몇 프레임 기다리며 위치를 복원한다. 반환값은 취소 함수. */
export const restoreMateListScroll = (
  targetY: number,
  onDone?: () => void,
  maxFrames = 180,
): (() => void) => {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  let frame = 0;
  let rafId = 0;
  const attempt = () => {
    const maxScrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScrollable >= targetY || frame >= maxFrames) {
      // html 에 scroll-behavior: smooth 가 걸려 있어도 즉시 이동한다.
      window.scrollTo({ top: Math.min(targetY, Math.max(0, maxScrollable)), left: 0, behavior: 'instant' });
      onDone?.();
      return;
    }
    frame += 1;
    rafId = window.requestAnimationFrame(attempt);
  };
  rafId = window.requestAnimationFrame(attempt);

  return () => window.cancelAnimationFrame(rafId);
};
