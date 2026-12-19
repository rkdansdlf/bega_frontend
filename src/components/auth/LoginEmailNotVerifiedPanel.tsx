import { ArrowLeftIcon, MailIcon, ShieldAlertIcon } from '../icons/AuthFlowIcons';
import {
  AuthActionGroup,
  AuthHeader,
  AuthStatusPanel,
} from '../ui/auth-primitives';
import { Button } from '../ui/button';

export type LoginResendState = 'idle' | 'sending' | 'sent' | 'error';

interface LoginEmailNotVerifiedPanelProps {
  email: string;
  message?: string | null;
  resendState: LoginResendState;
  resendMessage?: string | null;
  onResend: () => void;
  onReturnToLogin: () => void;
}

const GUIDE_STEPS = [
  '가입할 때 입력한 이메일의 받은 편지함을 열어주세요.',
  '메일이 보이지 않으면 스팸함·프로모션함도 확인해주세요.',
  '메일 속 인증 링크를 열면 바로 로그인할 수 있습니다.',
] as const;

/**
 * 로그인 응답이 403 EMAIL_NOT_VERIFIED 일 때 로그인 폼을 대신해 보여주는 안내 화면.
 * 비밀번호는 맞았지만 이메일 인증이 끝나지 않은 계정이므로, 재발송과 되돌아가기만 제공한다.
 */
export default function LoginEmailNotVerifiedPanel({
  email,
  message,
  resendState,
  resendMessage,
  onResend,
  onReturnToLogin,
}: LoginEmailNotVerifiedPanelProps) {
  const isSending = resendState === 'sending';
  const resendTone = resendState === 'error' ? 'error' : 'success';

  return (
    <div className="space-y-6" data-testid="login-email-not-verified-panel">
      <AuthHeader
        title="이메일 인증이 필요합니다"
        description="비밀번호는 확인되었지만 아직 이메일 인증이 끝나지 않은 계정입니다."
        data-testid="login-email-not-verified-header"
      />

      <AuthStatusPanel tone="warning" role="alert" data-testid="login-email-not-verified-notice">
        <ShieldAlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="text-body font-semibold">
            {message || '가입 시 받은 인증 메일의 링크를 열어주세요.'}
          </p>
          <p className="flex items-start gap-2 text-caption text-muted-foreground">
            <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="break-all" data-testid="login-email-not-verified-email">{email}</span>
          </p>
        </div>
      </AuthStatusPanel>

      <ol className="space-y-2 text-body text-muted-foreground" data-testid="login-email-not-verified-steps">
        {GUIDE_STEPS.map((step, index) => (
          <li key={step} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-caption font-semibold text-foreground"
            >
              {index + 1}
            </span>
            <span className="min-w-0 pt-0.5">{step}</span>
          </li>
        ))}
      </ol>

      <div aria-live="polite">
        {resendMessage ? (
          <AuthStatusPanel
            tone={resendTone}
            role={resendState === 'error' ? 'alert' : 'status'}
            data-testid="login-resend-status"
          >
            <p className="text-body font-semibold">{resendMessage}</p>
          </AuthStatusPanel>
        ) : null}
      </div>

      <AuthActionGroup>
        <Button
          type="button"
          variant="brand"
          size="touchLg"
          className="w-full"
          onClick={onResend}
          disabled={isSending}
          aria-busy={isSending}
          data-testid="login-resend-verification"
        >
          {isSending ? '재발송 중...' : '인증 메일 다시 보내기'}
        </Button>
        <Button
          type="button"
          variant="brandOutline"
          size="touchLg"
          className="w-full"
          onClick={onReturnToLogin}
          data-testid="login-email-not-verified-back"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          로그인 화면으로 돌아가기
        </Button>
        <p className="auth-note text-center">
          재발송 요청이 많으면 잠시 제한될 수 있습니다. 가장 최근에 받은 메일의 링크를 사용해주세요.
        </p>
      </AuthActionGroup>
    </div>
  );
}
