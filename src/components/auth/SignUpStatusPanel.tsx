import { CheckCircleIcon, XCircleIcon } from '../icons/AuthFlowIcons';
import { AuthStatusPanel } from '../ui/auth-primitives';

interface SignUpStatusPanelProps {
  error?: string | null;
  isSuccess: boolean;
  /** 이메일 인증이 필요한 가입 직후에만 값이 있다. 있으면 자동 이동 대신 인증 안내를 보여 준다. */
  verificationEmail?: string | null;
}

export default function SignUpStatusPanel({ error, isSuccess, verificationEmail = null }: SignUpStatusPanelProps) {
  if (isSuccess && verificationEmail) {
    return (
      <AuthStatusPanel tone="success" role="status" data-testid="signup-verification-pending">
        <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">회원가입이 완료되었습니다. 이메일 인증이 필요합니다.</p>
          <p className="text-body break-words [overflow-wrap:anywhere]">
            {verificationEmail}(으)로 인증 메일을 보냈습니다. 메일의 링크를 열어 인증을 마친 뒤 로그인해주세요.
          </p>
        </div>
      </AuthStatusPanel>
    );
  }

  if (isSuccess) {
    return (
      <AuthStatusPanel tone="success" role="status">
        <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">회원가입 성공!</p>
          <p className="text-body">환영합니다! 잠시 후 로그인 화면으로 이동합니다...</p>
        </div>
      </AuthStatusPanel>
    );
  }

  if (!error) {
    return null;
  }

  return (
    <AuthStatusPanel tone="error" role="alert">
      <XCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="space-y-1">
        <p className="font-semibold">회원가입 실패</p>
        <p className="text-body">{error}</p>
      </div>
    </AuthStatusPanel>
  );
}
