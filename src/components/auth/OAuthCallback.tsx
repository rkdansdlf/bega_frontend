import { lazy, Suspense } from 'react';

import type { OAuthCallbackProps } from './OAuthCallbackContent';

export type { OAuthCallbackProps, OAuthCallbackVisualQaStateOverride } from './OAuthCallbackContent';

const OAuthCallbackContent = lazy(() => import('./OAuthCallbackContent'));

export default function OAuthCallback(props: OAuthCallbackProps) {
  return (
    <Suspense
      fallback={(
        <div role="status" aria-live="polite" data-testid="oauth-callback-loading">
          로그인 처리 중입니다...
        </div>
      )}
    >
      <OAuthCallbackContent {...props} />
    </Suspense>
  );
}
