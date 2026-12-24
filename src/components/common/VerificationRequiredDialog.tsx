import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
    VerificationDialogLockIcon as Lock,
    VerificationDialogShieldCheckIcon as ShieldCheck,
    VerificationDialogShieldIcon as Shield,
} from '../icons/VerificationDialogIcons';
import { Button } from "../ui/button";
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { setVerificationReturnPath } from '../../utils/verificationReturn';

interface VerificationRequiredDialogProps {
    isOpen: boolean;
    onClose: () => void;
    mode?: 'normal' | 'security';
    title?: string;
    description?: ReactNode;
    confirmLabel?: string;
    onConfirm?: () => void;
    /** 계정 연동을 마친 뒤 돌아올 화면 경로. 지정하면 계정 설정에서 되돌아가기 안내를 보여준다. */
    returnPath?: string | null;
}

const ACCOUNT_SETTINGS_PATH = '/mypage?view=accountSettings';
const SECURITY_DEFAULT_TITLE = '본인인증 필요';
const NORMAL_DEFAULT_DESCRIPTION = (
    <>
        안전하고 신뢰할 수 있는 메이트 문화를 위해<br />
        소셜 계정 연동이 필요합니다.<br />
        연동할 수 있는 계정은 다음 화면에서 확인할 수 있어요.
    </>
);
const SECURITY_DEFAULT_INSTRUCTION = (
    <>
        지금은 민감한 계정 작업 구간입니다.
        <br />
        본인 확인을 완료한 뒤 진행해 주세요.
    </>
);

export default function VerificationRequiredDialog({
    isOpen,
    onClose,
    mode = 'normal',
    title,
    description,
    confirmLabel,
    onConfirm,
    returnPath,
}: VerificationRequiredDialogProps) {
    const navigate = useNavigate();
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);

    useFocusTrap(dialogRef, { active: isOpen });

    const isSecurityMode = mode === 'security';
    const dialogTitle = title || (isSecurityMode ? SECURITY_DEFAULT_TITLE : '본인인증 필요');
    const dialogDescription =
        description
            || (isSecurityMode ? SECURITY_DEFAULT_INSTRUCTION : NORMAL_DEFAULT_DESCRIPTION);
    const actionLabel = confirmLabel || (isSecurityMode ? '안전하게 진행' : '계정 연동하러 가기');

    const handleAction = () => {
        onClose();
        if (onConfirm) {
            onConfirm();
            return;
        }

        setVerificationReturnPath(returnPath);
        navigate(ACCOUNT_SETTINGS_PATH);
    };

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen || typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div className="fixed inset-0 z-[80]">
            <div className="absolute inset-0 bg-black/50" aria-hidden="true" onClick={onClose} />
            <div className="absolute inset-0 overflow-y-auto p-4" onClick={onClose}>
                <div className="flex min-h-full items-center justify-center">
                  <div
                    ref={dialogRef}
                    data-testid="verification-required-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                    aria-describedby={descriptionId}
                    tabIndex={-1}
                    onClick={(event) => event.stopPropagation()}
                    className={`w-full max-w-[calc(100vw-2rem)] overflow-x-clip rounded-xl border p-6 shadow-dialog ring-1 ring-black/5 sm:max-w-md ${isSecurityMode
                        ? 'border-slate-700 bg-slate-950/95 text-white'
                        : 'bg-background'
                        }`}
                >
                    <div className="text-center">
                        <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-md ${isSecurityMode ? 'bg-amber-400/20' : 'border border-border bg-muted/40'}`}>
                            {isSecurityMode ? (
                                <div className="relative">
                                    <ShieldCheck className="h-7 w-7 text-amber-200" aria-hidden="true" />
                                    <Lock className="absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 rounded-full bg-amber-500/90 p-0.5 text-amber-100" aria-hidden="true" />
                                </div>
                            ) : (
                                <Shield className="h-6 w-6 text-red-600" aria-hidden="true" />
                            )}
                        </div>
                        <h2 id={titleId} className={`[overflow-wrap:anywhere] text-xl font-bold ${isSecurityMode ? 'text-white' : 'text-foreground'}`}>
                            {dialogTitle}
                        </h2>
                        <div id={descriptionId} className={`[overflow-wrap:anywhere] pt-2 text-body ${isSecurityMode ? 'text-slate-200' : 'text-muted-foreground'}`}>
                            {dialogDescription}
                        </div>
                    </div>
                    <div className={`my-4 rounded-lg p-4 text-body ${isSecurityMode ? 'border border-slate-700 bg-slate-900/60 text-slate-100' : 'bg-muted text-muted-foreground'}`}>
                        <p className={`mb-1 font-semibold ${isSecurityMode ? 'text-white' : 'text-foreground'}`}>
                            {isSecurityMode ? '보안 조치 안내' : '왜 필요한가요?'}
                        </p>
                        <ul className="list-disc space-y-1 pl-5">
                            {isSecurityMode ? (
                                <>
                                    <li>본인이 맞는지 한 번 더 확인합니다.</li>
                                    <li>확인을 마쳐야 계정 변경이 적용됩니다.</li>
                                </>
                            ) : (
                                <>
                                    <li>노쇼 방지 및 사용자 신원 확인</li>
                                    <li>허위 파티 생성 방지</li>
                                    <li>안전한 티켓 거래 보장</li>
                                </>
                            )}
                        </ul>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            variant="outline"
                            onClick={onClose}
                            className={`h-auto min-h-11 flex-1 !whitespace-normal [overflow-wrap:anywhere] sm:min-h-9 ${isSecurityMode ? 'border-slate-500 text-slate-200 hover:text-white' : ''}`}
                        >
                            나중에 하기
                        </Button>
                        <Button
                            onClick={handleAction}
                            className={`h-auto min-h-11 flex-1 !whitespace-normal [overflow-wrap:anywhere] sm:min-h-9 ${isSecurityMode ? 'bg-amber-500 text-black hover:bg-amber-500/90' : 'bg-primary text-white'}`}
                        >
                            {actionLabel}
                        </Button>
                    </div>
                  </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
