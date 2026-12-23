import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PlainMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  ariaLabel?: string;
  className?: string;
  panelClassName?: string;
  role?: 'menu' | 'dialog';
  viewportBounded?: boolean;
  viewportBottomBoundarySelector?: string;
  /** With `viewportBounded`, opens above the trigger when the panel does not fit below and there is more room above. */
  flipToFit?: boolean;
}

export default function PlainMenu({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'end',
  ariaLabel,
  className,
  panelClassName,
  role = 'menu',
  viewportBounded = false,
  viewportBottomBoundarySelector,
  flipToFit = false,
}: PlainMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const clickedTrigger = containerRef.current?.contains(target) ?? false;
      const clickedPanel = panelRef.current?.contains(target) ?? false;
      if (!clickedTrigger && !clickedPanel) {
        onOpenChange(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  useLayoutEffect(() => {
    if (!open || !viewportBounded) return;

    const updatePosition = () => {
      const container = containerRef.current;
      const panel = panelRef.current;
      if (!container || !panel) return;

      const triggerBounds = container.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const gutter = 16;
      const belowTop = Math.min(
        Math.max(gutter, triggerBounds.bottom + 8),
        Math.max(gutter, viewportHeight - gutter),
      );
      const bottomBoundary = viewportBottomBoundarySelector
        ? document.querySelector<HTMLElement>(viewportBottomBoundarySelector)
        : null;
      const bottomBoundaryBounds = bottomBoundary?.getBoundingClientRect();
      const bottomBoundaryVisible = Boolean(
        bottomBoundary &&
        bottomBoundaryBounds &&
        window.getComputedStyle(bottomBoundary).display !== 'none' &&
        bottomBoundaryBounds.top < viewportHeight &&
        bottomBoundaryBounds.bottom > 0,
      );
      const viewportBottom = bottomBoundaryVisible && bottomBoundaryBounds
        ? Math.min(viewportHeight, bottomBoundaryBounds.top)
        : viewportHeight;

      panel.style.maxWidth = `${Math.max(0, viewportWidth - gutter * 2)}px`;

      let panelTop = belowTop;
      let availableHeight = viewportBottom - belowTop - gutter;
      if (flipToFit) {
        // Drop the previous inline limit so the panel reports the height it wants.
        panel.style.maxHeight = '';
        const desiredHeight = panel.getBoundingClientRect().height;
        const aboveBottom = Math.min(triggerBounds.top - 8, viewportBottom - gutter);
        const availableAbove = aboveBottom - gutter;
        if (desiredHeight > availableHeight && availableAbove > availableHeight) {
          availableHeight = availableAbove;
          panelTop = aboveBottom - Math.min(desiredHeight, viewportHeight * 0.7, availableAbove);
        }
      }
      panel.style.maxHeight = `${Math.max(0, Math.min(viewportHeight * 0.7, availableHeight))}px`;
      panel.style.right = 'auto';
      panel.style.top = '0px';
      panel.style.left = '0px';

      // A transformed ancestor can make fixed offsets relative to that ancestor instead of the viewport.
      const origin = panel.getBoundingClientRect();
      panel.style.left = '100px';
      const horizontalScale = (panel.getBoundingClientRect().left - origin.left) / 100;
      panel.style.left = '0px';
      panel.style.top = '100px';
      const verticalScale = (panel.getBoundingClientRect().top - origin.top) / 100;
      panel.style.top = '0px';

      const panelWidth = panel.getBoundingClientRect().width;
      const preferredLeft = align === 'start'
        ? triggerBounds.left
        : triggerBounds.right - panelWidth;
      const maxLeft = Math.max(gutter, viewportWidth - panelWidth - gutter);
      const left = Math.min(maxLeft, Math.max(gutter, preferredLeft));
      panel.style.left = `${horizontalScale ? (left - origin.left) / horizontalScale : left}px`;
      panel.style.top = `${verticalScale ? (panelTop - origin.top) / verticalScale : panelTop}px`;
    };

    const handleAncestorTransitionEnd = (event: TransitionEvent) => {
      const target = event.target;
      const container = containerRef.current;
      if (target instanceof Element && container && target.contains(container)) {
        updatePosition();
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('transitionend', handleAncestorTransitionEnd, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('transitionend', handleAncestorTransitionEnd, true);
    };
  }, [align, flipToFit, open, viewportBottomBoundarySelector, viewportBounded]);

  const panel = open ? (
    <div
      ref={panelRef}
      role={role}
      aria-label={ariaLabel}
      className={cn(
        viewportBounded
          ? 'fixed z-[95] max-h-[min(70dvh,32rem)] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5 [overflow-wrap:anywhere] dark:border-border dark:bg-card'
          : 'absolute top-full z-[95] mt-2 max-h-[min(70dvh,32rem)] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5 [overflow-wrap:anywhere] dark:border-border dark:bg-card',
        !viewportBounded && (align === 'start' ? 'left-0' : 'right-0'),
        panelClassName,
      )}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  ) : null;

  return (
    <div ref={containerRef} className={cn('relative min-w-0 max-w-full', className)}>
      {trigger}
      {panel}
    </div>
  );
}
