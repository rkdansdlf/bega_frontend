import type { ReactNode } from 'react';

import { cn } from '../../lib/utils';

type EmptyStateTone = 'neutral' | 'warning' | 'danger';

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  testId?: string;
  tone?: EmptyStateTone;
  className?: string;
  contentClassName?: string;
}

const iconToneClasses: Record<EmptyStateTone, string> = {
  neutral: 'text-muted-foreground',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
};

export default function EmptyState({
  title,
  description,
  icon,
  action,
  testId = 'empty-state',
  tone = 'neutral',
  className,
  contentClassName,
}: EmptyStateProps) {
  return (
    <div
      data-testid={testId}
      className={cn(
        'flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-border bg-card px-5 py-8 text-center text-card-foreground shadow-sm',
        className,
      )}
    >
      <div className={cn('flex w-full max-w-md min-w-0 flex-col items-center', contentClassName)}>
        {icon ? (
          <div className={cn('mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-border bg-muted/40', iconToneClasses[tone])}>
            {icon}
          </div>
        ) : null}
        <h3 className="text-18 font-bold leading-snug tracking-normal text-current break-all">
          {title}
        </h3>
        {description ? (
          <p className="mt-2 text-15 font-semibold leading-relaxed text-muted-foreground break-all">
            {description}
          </p>
        ) : null}
        {action ? (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {action}
          </div>
        ) : null}
      </div>
    </div>
  );
}
