import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

export interface PopoverBox {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PopoverPlacement {
  /** Open above the anchor instead of below it. */
  above: boolean;
  /** Horizontal shift (px, <= 0) that keeps a left-aligned popup inside its bounds. */
  offsetX: number;
  /** Widest the popup may be (px) to fit between the bounds' side gaps. Known once it has been placed. */
  maxWidth?: number;
}

export const POPOVER_GAP = 8;

/**
 * Where to open a popup of `size` next to `anchor` so it stays inside `bounds`, the part of the
 * screen the anchor's clipping and scrolling ancestors leave visible. Below by default; above when
 * only above has room, or when neither has and above has more. Left-aligned, shifted left when it
 * would run past the right edge (never past the left edge).
 */
export function computePopoverPlacement(
  anchor: PopoverBox,
  bounds: PopoverBox,
  size: { width: number; height: number },
  gap = POPOVER_GAP,
): PopoverPlacement {
  const spaceBelow = bounds.bottom - anchor.bottom - gap;
  const spaceAbove = anchor.top - bounds.top - gap;
  const above = spaceBelow < size.height && spaceAbove > spaceBelow;
  const overflowRight = anchor.left + size.width - (bounds.right - gap);
  const roomLeft = Math.max(0, anchor.left - bounds.left - gap);
  const offsetX = overflowRight > 0 ? -Math.min(overflowRight, roomLeft) : 0;
  return { above, offsetX };
}

const clips = (value: string) => value !== 'visible';

/** The visible part of the screen for `el`: the viewport cut by every ancestor that clips or scrolls. */
export function visibleBoundsOf(el: Element): PopoverBox {
  const box: PopoverBox = { top: 0, bottom: window.innerHeight, left: 0, right: document.documentElement.clientWidth };
  for (let node = el.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    if (clips(style.overflowX)) {
      // clientWidth leaves out the vertical scrollbar, which would otherwise hide the popup's edge.
      const left = rect.left + node.clientLeft;
      box.left = Math.max(box.left, left);
      box.right = Math.min(box.right, left + node.clientWidth);
    }
    if (clips(style.overflowY)) { box.top = Math.max(box.top, rect.top); box.bottom = Math.min(box.bottom, rect.bottom); }
    if (style.position === 'fixed') break;
  }
  return box;
}

/** Scroll the nearest scrolling ancestor just enough to show `el` whole (no-op when it already fits). */
function revealInScroller(el: HTMLElement) {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY !== 'auto' && overflowY !== 'scroll') continue;
    const view = node.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if (rect.bottom > view.bottom) node.scrollTop += Math.min(rect.bottom - view.bottom, rect.top - view.top);
    else if (rect.top < view.top) node.scrollTop -= view.top - rect.top;
    return;
  }
}

/**
 * Places a popup anchored to `anchorRef` (a `relative` wrapper) when it opens, so it does not open
 * below the fold of a dialog's scrolling body or past the dialog's edge. If neither side has room,
 * the popup goes on the roomier side and its scroller is scrolled to show it.
 */
export function useAnchoredPopoverPlacement(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  popupRef: RefObject<HTMLElement | null>,
  size: { width: number; height: number },
): PopoverPlacement {
  const [placement, setPlacement] = useState<PopoverPlacement>({ above: false, offsetX: 0 });
  const { width, height } = size;

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !anchor) return;
    const bounds = visibleBoundsOf(anchor);
    setPlacement({
      ...computePopoverPlacement(anchor.getBoundingClientRect(), bounds, { width, height }),
      maxWidth: Math.max(0, bounds.right - bounds.left - POPOVER_GAP * 2),
    });
  }, [open, anchorRef, width, height]);

  useEffect(() => {
    if (open && popupRef.current) revealInScroller(popupRef.current);
  }, [open, placement, popupRef]);

  return placement;
}
