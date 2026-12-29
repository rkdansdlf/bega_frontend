import type { HTMLAttributes } from 'react';

import { getSectionAccent, getSectionColor } from './offseasonListUtils';

const joinClassNames = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

export function OffseasonPill({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={joinClassNames(
        'inline-flex min-w-0 max-w-full items-center justify-center whitespace-normal break-words rounded-md text-center [overflow-wrap:anywhere]',
        className,
      )}
      {...props}
    />
  );
}

export function OffseasonSectionPill({
  section,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { section: string }) {
  const accent = getSectionAccent(section);

  return (
    <OffseasonPill
      className={joinClassNames(
        'gap-1.5 border px-2 py-0.5 text-caption font-semibold tracking-tight',
        getSectionColor(section),
        className,
      )}
      {...props}
    >
      {accent ? <span aria-hidden="true" className={joinClassNames('h-1.5 w-1.5 shrink-0', accent)} /> : null}
      {section}
    </OffseasonPill>
  );
}
