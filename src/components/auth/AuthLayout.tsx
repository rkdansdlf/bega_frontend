import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import begaCharacter from '../../assets/27f7b8ac0aacea2470847e809062c7bbf0e4163f.webp';
import grassDecor from '../../assets/3aa01761d11828a81213baa8e622fec91540199d.webp';
import './auth-layout.css';
import '../common/autofill-input.css';
import { HomeIcon } from '../icons/AuthFlowIcons';
import { Button } from '../ui/button';
import {
  AuthFormPanel,
  AuthHeroPanel,
  AuthShell,
  AuthStage,
} from '../ui/auth-primitives';
import { AuthHeaderActionContext } from '../ui/authHeaderAction';

interface AuthLayoutProps {
  children: ReactNode;
  showHomeButton?: boolean;
}

export default function AuthLayout({ children, showHomeButton = false }: AuthLayoutProps) {
  const navigate = useNavigate();
  const [hasHeader, setHasHeader] = useState(false);
  const homeButton = useMemo(() => (showHomeButton ? (
    <Button
      type="button"
      variant="brandOutline"
      size="touch"
      onClick={() => navigate('/home')}
      className="auth-home-button px-3"
      data-testid="auth-home-button"
      aria-label="홈으로 이동"
    >
      <HomeIcon className="h-5 w-5" />
      <span className="sr-only">홈으로 이동</span>
    </Button>
  ) : null), [navigate, showHomeButton]);
  // 홈 버튼은 AuthHeader의 제목 줄에 들어가고, 헤더가 없는 화면에서는 폼 위에 따로 놓인다.
  const headerAction = useMemo(() => ({
    action: hasHeader ? homeButton : null,
    onHeaderPresenceChange: setHasHeader,
  }), [hasHeader, homeButton]);

  return (
    <AuthShell data-testid="auth-shell">
      <img
        src={grassDecor}
        alt=""
        className="auth-ground"
        width={2000}
        height={2000}
        loading="lazy"
        decoding="async"
        fetchpriority="low"
      />

      <AuthStage data-testid="auth-stage">
        <div className="auth-stage-grid">
          <AuthHeroPanel data-testid="auth-hero-panel">
            <div className="flex w-full items-center gap-4 lg:block lg:text-center">
              <img
                src={begaCharacter}
                alt="BEGA Character"
                className="h-auto w-1/5 shrink-0 sm:w-20 lg:mx-auto lg:mb-8 lg:w-72"
                width={4776}
                height={5000}
                loading="eager"
                decoding="sync"
                fetchpriority="high"
                sizes="(max-width: 640px) 20vw, (max-width: 1024px) 80px, 288px"
              />
              <div className="min-w-0 space-y-1 lg:space-y-2">
                <h2 className="text-2xl font-bold tracking-tight text-white lg:text-6xl lg:tracking-[-0.08em]">
                  BEGA
                </h2>
                <p className="break-keep text-13 leading-normal text-primary-foreground sm:text-body lg:mx-auto lg:max-w-sm lg:text-base">
                  KBO 경기 일정과 승부 예측, 응원, 직관 기록을 한곳에서
                </p>
              </div>
            </div>
          </AuthHeroPanel>

          <AuthFormPanel data-testid="auth-form-panel">
            <div className="auth-form-flow">
              <AuthHeaderActionContext.Provider value={headerAction}>
                {homeButton && !hasHeader ? <div className="flex justify-end">{homeButton}</div> : null}
                {children}
              </AuthHeaderActionContext.Provider>
            </div>
          </AuthFormPanel>
        </div>
      </AuthStage>
    </AuthShell>
  );
}
