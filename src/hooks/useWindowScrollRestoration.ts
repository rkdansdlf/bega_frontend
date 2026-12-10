import { useEffect, useLayoutEffect } from 'react';

import {
  isReturningToHistoryEntry,
  readHistoryEntryIndex,
  readScrollPosition,
  saveScrollPosition,
} from '../utils/scrollRestoration';

// 언마운트 cleanup이 DOM 교체 전에 실행되어야 clamp되기 전의 scrollY를 저장할 수 있다.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const MAX_RESTORE_FRAMES = 40;
const STABLE_FRAMES_TO_FINISH = 5;
const POSITION_TOLERANCE_PX = 2;
const USER_INTERRUPT_EVENTS = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;

/**
 * history entry를 식별하는 키. replace 내비게이션(예: 검색 파라미터 동기화)으로
 * `location.key`가 바뀌어도 유지되도록 스택 인덱스와 경로를 사용한다.
 */
export const buildScrollEntryKey = (pathname: string): string => {
  return `${readHistoryEntryIndex() ?? 'x'}:${pathname}`;
};

/**
 * 목록 → 상세 → 뒤로가기 흐름에서 window 스크롤 위치를 복원한다.
 *
 * - `entryKey`는 `buildScrollEntryKey`로 만든다.
 * - 뒤로/앞으로 이동으로 도착한 entry에서만 복원한다. 메뉴 클릭 등 새 진입은 맨 위에서 시작한다.
 * - `ready`가 true가 되면(목록이 렌더링된 뒤) 한 번만 복원을 시도한다.
 * - 복원 중 사용자가 직접 스크롤하면 즉시 중단한다.
 */
export function useWindowScrollRestoration(entryKey: string, ready: boolean): void {
  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined' || !ready) {
      return undefined;
    }

    let isRestoring = true;
    let frameId = 0;
    let saveFrameId = 0;

    const stopRestoring = () => {
      isRestoring = false;
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
      USER_INTERRUPT_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, stopRestoring);
      });
    };

    const target = isReturningToHistoryEntry() ? readScrollPosition(entryKey) : null;
    if (target === null) {
      isRestoring = false;
    } else {
      USER_INTERRUPT_EVENTS.forEach((eventName) => {
        window.addEventListener(eventName, stopRestoring, { passive: true });
      });

      let frames = 0;
      let stableFrames = 0;
      const step = () => {
        frameId = 0;
        frames += 1;
        if (Math.abs(window.scrollY - target) > POSITION_TOLERANCE_PX) {
          stableFrames = 0;
          window.scrollTo({ top: target, left: 0, behavior: 'auto' });
        } else {
          stableFrames += 1;
        }
        if (stableFrames >= STABLE_FRAMES_TO_FINISH || frames >= MAX_RESTORE_FRAMES) {
          stopRestoring();
          return;
        }
        frameId = window.requestAnimationFrame(step);
      };
      frameId = window.requestAnimationFrame(step);
    }

    const handleScroll = () => {
      if (isRestoring || saveFrameId) {
        return;
      }
      saveFrameId = window.requestAnimationFrame(() => {
        saveFrameId = 0;
        saveScrollPosition(entryKey, window.scrollY);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (saveFrameId) {
        window.cancelAnimationFrame(saveFrameId);
      }
      // 복원 중이 아닐 때만 마지막 위치를 저장한다(라우트 전환 직전의 scrollY가 가장 정확하다).
      if (!isRestoring) {
        saveScrollPosition(entryKey, window.scrollY);
      }
      stopRestoring();
    };
  }, [entryKey, ready]);
}
