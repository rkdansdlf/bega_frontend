import { useEffect, useRef } from 'react';

import { CheckCircleIcon, XCircleIcon } from '../icons/AuthFlowIcons';
import { AuthStatusPanel } from '../ui/auth-primitives';

interface SignUpStatusPanelProps {
  error?: string | null;
  isSuccess: boolean;
}

export default function SignUpStatusPanel({ error, isSuccess }: SignUpStatusPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // 가입 단추는 양식 맨 아래, 결과는 맨 위에 있다. 결과가 보이도록 화면을 올린다.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'center' });
  }, [error, isSuccess]);

  if (isSuccess) {
    return (
      <div ref={panelRef}>
        <AuthStatusPanel tone="success" role="status">
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">회원가입이 완료되었습니다.</p>
            <p className="text-body">환영합니다! 잠시 후 로그인 화면으로 이동합니다...</p>
            <p className="text-caption">
              가입하신 이메일로 인증 메일을 발송했습니다. 메일함(스팸함 포함)의 인증 링크를 확인해주세요.
            </p>
          </div>
        </AuthStatusPanel>
      </div>
    );
  }

  if (!error) {
    return null;
  }

  return (
    <div ref={panelRef}>
      <AuthStatusPanel tone="error" role="alert">
        <XCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">회원가입 실패</p>
          <p className="text-body">{error}</p>
        </div>
      </AuthStatusPanel>
    </div>
  );
}
