import type { CSSProperties, ReactNode } from 'react';

import { cn } from '../../lib/utils';

export type StatusBadgeTone =
  | 'brand'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'violet'
  | 'neutral';

export type StatusBadgeMarker = 'dot' | 'check' | 'x' | 'arrow' | 'diamond' | 'dash';
export type StatusBadgeSize = 'xs' | 'sm' | 'md';
export type StatusBadgeVariant = 'quiet' | 'line' | 'filled';
export type StatusBadgeLiveMode = 'always' | 'hover';

interface StatusBadgeProps {
  label?: ReactNode;
  tone?: StatusBadgeTone;
  marker?: StatusBadgeMarker;
  live?: boolean;
  liveMode?: StatusBadgeLiveMode;
  size?: StatusBadgeSize;
  variant?: StatusBadgeVariant;
  /** Raw hex for the marker dot when variant="filled" (defaults to currentColor). */
  dotColor?: string;
  /** Raw hex for the label text when variant="filled" (defaults to white). */
  filledTextColor?: string;
  className?: string;
  style?: CSSProperties;
  title?: string;
  'data-testid'?: string;
}

/* Solid semantic ink for the quiet marker. The dot inherits it through bg-current. */
const markerToneClass: Record<StatusBadgeTone, string> = {
  brand: 'text-primary dark:text-emerald-400',
  success: 'text-emerald-600 dark:text-emerald-400',
  danger: 'text-rose-600 dark:text-rose-400',
  warning: 'text-amber-500 dark:text-amber-400',
  info: 'text-sky-600 dark:text-sky-400',
  violet: 'text-violet-600 dark:text-violet-400',
  neutral: 'text-slate-400 dark:text-slate-300',
};

const markerToneTextClass: Record<StatusBadgeTone, string> = {
  brand: 'text-primary dark:text-emerald-300',
  success: 'text-emerald-700 dark:text-emerald-300',
  danger: 'text-rose-700 dark:text-rose-300',
  warning: 'text-amber-700 dark:text-amber-300',
  info: 'text-sky-700 dark:text-sky-300',
  violet: 'text-violet-700 dark:text-violet-300',
  neutral: 'text-slate-500 dark:text-white',
};

const sizeClass: Record<StatusBadgeSize, string> = {
  xs: 'min-h-[22px] gap-1.5 px-1.5 py-0.5 text-11',
  sm: 'min-h-[26px] gap-1.5 px-2 py-[3px] text-12',
  md: 'min-h-8 gap-2 px-[min(0.625rem,3.125vw)] py-1 text-caption',
};

const lineSizeClass: Record<StatusBadgeSize, string> = {
  xs: 'min-h-[18px] gap-1 text-11',
  sm: 'min-h-[21px] gap-1.5 text-12',
  md: 'min-h-6 gap-2 text-caption',
};

const markerSizeClass: Record<StatusBadgeSize, string> = {
  xs: 'h-1.5 w-1.5',
  sm: 'h-1.5 w-1.5',
  md: 'h-[7px] w-[7px]',
};

const glyphSizeClass: Record<StatusBadgeSize, string> = {
  xs: 'h-2.5 w-2.5 text-11',
  sm: 'h-3 w-3 text-12',
  md: 'h-3.5 w-3.5 text-caption',
};

const markerGlyph: Record<Exclude<StatusBadgeMarker, 'dot'>, string> = {
  check: '✓',
  x: '×',
  arrow: '↗',
  diamond: '◆',
  dash: '-',
};

export function StatusBadge({
  label,
  tone = 'neutral',
  marker = 'dot',
  live = false,
  liveMode = 'always',
  size = 'sm',
  variant = 'quiet',
  dotColor,
  filledTextColor,
  className,
  style,
  title,
  'data-testid': testId,
}: StatusBadgeProps) {
  const lineVariant = variant === 'line';
  const filledVariant = variant === 'filled';
  const showDot = marker === 'dot' || lineVariant || filledVariant;
  const hasLabel = label !== null && label !== undefined && label !== false && label !== '';
  const resolvedTitle = title ?? (typeof label === 'string' ? label : undefined);

  return (
    <span
      title={resolvedTitle}
      data-testid={testId}
      data-live-mode={live ? liveMode : undefined}
      style={style}
      className={cn(
        'status-badge relative inline-flex min-w-0 max-w-full shrink items-center whitespace-nowrap rounded-md font-semibold leading-none tracking-normal',
        lineVariant
          ? cn('border border-transparent bg-transparent px-0 py-0 text-slate-600 shadow-none dark:text-white', lineSizeClass[size])
          : filledVariant
            ? cn('border border-transparent bg-primary-deep shadow-none', sizeClass[size])
            : cn(
              'border border-border bg-card text-foreground shadow-none',
              sizeClass[size],
            ),
        className,
      )}
    >
      <span
        aria-hidden="true"
        style={filledVariant ? { color: dotColor || 'currentColor' } : undefined}
        className={cn(
          'relative z-0 shrink-0 rounded-full',
          lineVariant
            ? cn('h-2 w-2 bg-current shadow-none', markerToneTextClass[tone])
            : filledVariant
              ? 'grid h-2 w-2 place-items-center shadow-none'
              : cn(
                'grid place-items-center shadow-none',
                showDot ? markerSizeClass[size] : glyphSizeClass[size],
                markerToneClass[tone],
              ),
        )}
      >
        {live ? (
          <span
            className="status-dot-live-ring pointer-events-none absolute -inset-1 -z-10 rounded-full border border-current opacity-60"
          />
        ) : null}
        {showDot ? (
          <span className={cn('rounded-full bg-current shadow-none', lineVariant || filledVariant ? 'h-2 w-2' : markerSizeClass[size])} />
        ) : (
          <span className={cn('font-black leading-none', marker === 'diamond' ? 'text-9' : null)}>
            {markerGlyph[marker]}
          </span>
        )}
      </span>
      {hasLabel
        ? (
          <span
            className={cn(
              'status-badge-label relative z-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap',
              lineVariant ? markerToneTextClass[tone] : null,
            )}
            style={filledVariant ? { color: filledTextColor || '#ffffff' } : undefined}
          >
            {label}
          </span>
        ) : null}
    </span>
  );
}
