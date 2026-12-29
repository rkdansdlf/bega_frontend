// Fixed px widths of the desktop auth controls in PublicNavbarDesktopAuthControls. They live here, not
// in that (lazily loaded) module (../PublicNavbarDesktopAuthControls.tsx), so both navbars can read them without pulling it into their chunk.
// Keep them in step with the literal widths passed to the buttons there (ResponsiveTextScaleContract
// pins those literals).
export const COMPACT_AUTH_BUTTON_SIZE = 40;
export const PROFILE_LABEL_EXPANDED_EXTRA_WIDTH = 102;
export const ADMIN_BUTTON_EXPANDED_WIDTH = 98;
export const LOGOUT_BUTTON_EXPANDED_WIDTH = 124;
export const AUTH_PENDING_BUTTON_EXPANDED_WIDTH = 148;

type DesktopAuthControlsState = {
  isAuthBootstrapPending?: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
};

/**
 * Width the desktop auth controls give back when they switch to icon-only mode. Both widths are fixed
 * px, so a navbar can tell how wide the expanded controls would be even while they are compact.
 * The logged-out login button is always icon-only, so it gives back nothing.
 */
export const getDesktopAuthControlsCompactSavings = ({
  isAuthBootstrapPending = false,
  isLoggedIn,
  isAdmin,
}: DesktopAuthControlsState): number => {
  if (isAuthBootstrapPending) {
    return AUTH_PENDING_BUTTON_EXPANDED_WIDTH - COMPACT_AUTH_BUTTON_SIZE;
  }
  if (!isLoggedIn) {
    return 0;
  }
  return PROFILE_LABEL_EXPANDED_EXTRA_WIDTH
    + (isAdmin ? ADMIN_BUTTON_EXPANDED_WIDTH - COMPACT_AUTH_BUTTON_SIZE : 0)
    + (LOGOUT_BUTTON_EXPANDED_WIDTH - COMPACT_AUTH_BUTTON_SIZE);
};
