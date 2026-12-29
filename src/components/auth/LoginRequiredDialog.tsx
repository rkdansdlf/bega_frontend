// components/LoginRequiredDialog.tsx
import { useLocation, useNavigate } from 'react-router-dom';
import { buildLoginPath } from '../../utils/loginRedirect';
import { Button } from '../ui/button';
import PlainDialog from '../ui/plain-dialog';

interface LoginRequiredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancel?: () => void;
  redirectPath?: string | null;
}

// 취소 시 돌아갈 앱 내부 경로. 같이가요 하위 화면(/mate/:id 등)은 로그인 안내가 있는 목록으로 보낸다.
const resolveCancelFallbackPath = (pathname: string) =>
  pathname.startsWith('/mate/') ? '/mate' : '/home';

// react-router 가 기록한 history idx 가 0 이면 이 앱에서 쌓은 이전 화면이 없다(공유 링크 직접 진입 등).
const hasInAppPreviousEntry = () => {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' ? idx > 0 : window.history.length > 1;
};

export const LoginRequiredDialog = ({ 
  open, 
  onOpenChange,
  onCancel,
  redirectPath,
}: LoginRequiredDialogProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleGoToLogin = () => {
    onOpenChange(false);
    navigate(buildLoginPath(redirectPath));
  };

  const handleCancel = () => {
    onOpenChange(false);
    onCancel?.();

    if (hasInAppPreviousEntry()) {
      window.history.back();
      return;
    }

    navigate(resolveCancelFallbackPath(location.pathname), { replace: true });
  };

  return (
    <PlainDialog
      open={open}
      onClose={handleCancel}
      contentTestId="prediction-login-required-dialog"
      title="로그인 필요"
      hideCloseButton={true}
      className="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={handleCancel}>
            취소
          </Button>
          <Button
            onClick={handleGoToLogin}
            className="bg-primary-dark text-white hover:bg-primary"
          >
            로그인하러 가기
          </Button>
        </>
      }
    >
      <p className="break-keep text-base text-muted-foreground [overflow-wrap:anywhere]">
        로그인이 필요한 서비스입니다.
        <br />
        로그인 페이지로 이동하시겠습니까?
      </p>
    </PlainDialog>
  );
};
