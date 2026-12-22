import { type RefObject, useEffect, useRef, useState } from 'react';

type NavbarNavCrowdingOptions = {
  /** Whether the desktop capsule (brand, nav segment, right controls) is rendered. */
  enabled: boolean;
  /** Width the auth controls give back in icon-only mode; 0 when they have nothing to give. */
  authControlsCompactSavings: number;
  /** Whether the auth controls are compact for another reason (scroll, viewport width). */
  isAuthControlsCompactElsewhere: boolean;
  capsuleRef: RefObject<HTMLElement | null>;
  brandRef: RefObject<HTMLElement | null>;
  navSegmentRef: RefObject<HTMLElement | null>;
  rightControlsRef: RefObject<HTMLElement | null>;
};

/**
 * The desktop capsule has a fixed px width, but the logo and icon buttons can grow with the root font
 * size and the nav labels with the font. When the nav segment no longer fits between the brand and the
 * right controls, it overflows its `minmax(0, 1fr)` column into them. This reports that case so the
 * navbar can switch its auth controls to icon-only mode first.
 *
 * The check uses the width the right controls would have with expanded labels, whichever state they are
 * in, so it does not flip back and forth as they compact.
 */
export function useNavbarNavCrowding({
  enabled,
  authControlsCompactSavings,
  isAuthControlsCompactElsewhere,
  capsuleRef,
  brandRef,
  navSegmentRef,
  rightControlsRef,
}: NavbarNavCrowdingOptions): boolean {
  const [isCrowded, setIsCrowded] = useState(false);
  const isAuthControlsCompactRef = useRef(false);
  isAuthControlsCompactRef.current = isAuthControlsCompactElsewhere || isCrowded;

  useEffect(() => {
    if (!enabled || authControlsCompactSavings <= 0) {
      setIsCrowded(false);
      return;
    }

    const capsule = capsuleRef.current;
    const brand = brandRef.current;
    const segment = navSegmentRef.current;
    const rightControls = rightControlsRef.current;
    if (!capsule || !brand || !segment || !rightControls) {
      return;
    }

    let frameId = 0;
    const updateCrowding = () => {
      const capsuleStyles = getComputedStyle(capsule);
      const contentWidth = capsule.clientWidth
        - parseFloat(capsuleStyles.paddingLeft)
        - parseFloat(capsuleStyles.paddingRight);
      const columnGap = parseFloat(capsuleStyles.columnGap) || 0;
      const rightControlsExpandedWidth = rightControls.getBoundingClientRect().width
        + (isAuthControlsCompactRef.current ? authControlsCompactSavings : 0);
      const requiredWidth = brand.getBoundingClientRect().width
        + segment.scrollWidth
        + rightControlsExpandedWidth
        + (columnGap * 2);

      setIsCrowded(requiredWidth > contentWidth + 0.5);
    };
    const scheduleUpdate = () => {
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(updateCrowding);
    };

    updateCrowding();
    window.addEventListener('resize', scheduleUpdate);
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleUpdate);
    [capsule, brand, segment, rightControls].forEach((element) => resizeObserver?.observe(element));

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', scheduleUpdate);
      resizeObserver?.disconnect();
    };
  }, [authControlsCompactSavings, brandRef, capsuleRef, enabled, navSegmentRef, rightControlsRef]);

  return enabled && isCrowded;
}
