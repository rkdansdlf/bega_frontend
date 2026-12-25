import type { ReactNode, Ref } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

import { HomeIcon } from '../icons/CheerShellIcons';
import { NavbarMenuIcon } from '../icons/NavbarIcons';
import { MOBILE_MENU_OPEN_EVENT } from './mobilePageActionRoutes';

export const mobilePageActionClass = 'relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-18 px-0.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 dark:text-white';
// The label counts as one line high, so a label that wraps at large text sizes grows downwards
// instead of lifting its icon off the row.
export const mobilePageActionLabelClass = 'mobile-chrome-label h-[1lh] max-w-full break-keep text-center text-11 font-bold leading-none';

type MobilePageActionsProps = {
  label: string;
  children: ReactNode;
  testId?: string;
  homeTestId?: string;
  elementRef?: Ref<HTMLElement>;
};

export default function MobilePageActions({ label, children, testId, homeTestId, elementRef }: MobilePageActionsProps) {
  const navigation = (
    <nav
      ref={elementRef}
      aria-label={label}
      data-mobile-page-actions
      data-vqa-content-overlay="allowed"
      data-testid={testId}
      className="fixed inset-x-3.5 z-40 lg:hidden"
      style={{ bottom: 'calc(var(--mobile-chrome-bottom-offset) + env(safe-area-inset-bottom))' }}
    >
      <div
        className="mobile-bottom-bar mx-auto grid max-w-3xl items-stretch gap-0.5 rounded-3xl border border-border bg-card p-1.5 shadow-sm"
        style={{
          gridTemplateColumns: 'minmax(0,1fr) minmax(0,2.5fr) minmax(0,1fr)',
          minHeight: 'var(--mobile-chrome-height)',
        }}
      >
        <Link to="/home" aria-label="홈" className={mobilePageActionClass} data-testid={homeTestId}>
          <HomeIcon aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className={mobilePageActionLabelClass}>홈</span>
        </Link>
        <div className="flex min-w-0 items-stretch gap-0.5 [&>*]:min-w-0 [&>*]:flex-1">
          {children}
        </div>
        <button
          type="button"
          onClick={(event) => {
            window.dispatchEvent(new CustomEvent(MOBILE_MENU_OPEN_EVENT, { detail: event.currentTarget }));
          }}
          aria-label="전체 메뉴"
          aria-haspopup="dialog"
          data-testid="mobile-page-actions-menu"
          className={mobilePageActionClass}
        >
          <NavbarMenuIcon aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className={mobilePageActionLabelClass}>전체 메뉴</span>
        </button>
      </div>
    </nav>
  );

  return typeof document === 'undefined' ? navigation : createPortal(navigation, document.body);
}
