"use client";

import * as React from "react";

import { cn } from "../../lib/utils";
import { AuthHeaderActionContext } from "./authHeaderAction";

type Tone = "default" | "success" | "error" | "warning";

const statusToneClasses: Record<Tone, string> = {
  default: "auth-status-panel-default",
  success: "auth-status-panel-success",
  error: "auth-status-panel-error",
  warning: "auth-status-panel-warning",
};

// 로그인·가입 등 인증 화면은 공용 Layout(<main>) 밖에서 렌더링되므로 셸이 main 랜드마크를 맡는다.
function AuthShell({ className, ...props }: React.ComponentProps<"main">) {
  return <main data-slot="auth-shell" className={cn("auth-shell", className)} {...props} />;
}

function AuthStage({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="auth-stage" className={cn("auth-stage", className)} {...props} />;
}

function AuthHeroPanel({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="auth-hero-panel" className={cn("auth-hero-panel", className)} {...props} />;
}

function AuthFormPanel({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="auth-form-panel" className={cn("auth-form-panel", className)} {...props} />;
}

interface AuthHeaderProps extends Omit<React.ComponentProps<"header">, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
}

function AuthHeader({
  className,
  title,
  description,
  ...props
}: AuthHeaderProps) {
  const headerAction = React.useContext(AuthHeaderActionContext);
  const onHeaderPresenceChange = headerAction?.onHeaderPresenceChange;

  React.useLayoutEffect(() => {
    onHeaderPresenceChange?.(true);
    return () => onHeaderPresenceChange?.(false);
  }, [onHeaderPresenceChange]);

  return (
    <header data-slot="auth-header" className={cn("auth-header", className)} {...props}>
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="auth-title min-w-0">{title}</h1>
          {headerAction?.action}
        </div>
        {description ? <p className="auth-description">{description}</p> : null}
      </div>
    </header>
  );
}

function AuthFieldGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="auth-field-group" className={cn("auth-field-group", className)} {...props} />;
}

function AuthActionGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="auth-action-group" className={cn("auth-action-group", className)} {...props} />;
}

interface AuthStatusPanelProps extends React.ComponentProps<"div"> {
  tone?: Tone;
}

function AuthStatusPanel({
  className,
  tone = "default",
  ...props
}: AuthStatusPanelProps) {
  return (
    <div
      data-slot="auth-status-panel"
      className={cn("auth-status-panel", statusToneClasses[tone], className)}
      {...props}
    />
  );
}

export {
  AuthActionGroup,
  AuthFieldGroup,
  AuthFormPanel,
  AuthHeader,
  AuthHeroPanel,
  AuthShell,
  AuthStage,
  AuthStatusPanel,
};
