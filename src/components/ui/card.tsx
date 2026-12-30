import * as React from "react";

import { cn } from "../../lib/utils";

const cardVariantClasses = {
  default: "bg-card border border-border dark:border-border/60",
  subtle: "bg-muted/70",
  flat: "bg-card",
} as const;

export type CardVariant = keyof typeof cardVariantClasses;

type CardProps = React.ComponentProps<"div"> & { variant?: CardVariant };

function Card({ className, variant = "default", ...props }: CardProps) {
  // An explicit base border color also takes precedence in dark mode.
  const variantClasses = variant === "default" && className
    && !cn("border-border", className).split(" ").includes("border-border")
    ? cardVariantClasses.default.replace(" dark:border-border/60", "")
    : cardVariantClasses[variant];

  return (
    <div
      data-slot="card"
      data-variant={variant}
      className={cn(
        "text-card-foreground flex flex-col min-w-0 gap-4 overflow-hidden rounded-xl sm:gap-6",
        variantClasses,
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid min-w-0 auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-4 pt-4 sm:px-6 sm:pt-6 has-[[data-slot=card-action]]:grid-cols-1 sm:has-[[data-slot=card-action]]:grid-cols-[minmax(0,1fr)_auto] [&.border-b]:pb-4 sm:[&.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <h4
      data-slot="card-title"
      className={cn(
        "min-w-0 break-words [overflow-wrap:anywhere] leading-tight sm:leading-none",
        className,
      )}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <p
      data-slot="card-description"
      className={cn(
        "text-muted-foreground min-w-0 break-words [overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-1 row-start-3 min-w-0 max-w-full break-words [overflow-wrap:anywhere] self-start justify-self-stretch sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn(
        "min-w-0 break-words [overflow-wrap:anywhere] px-4 sm:px-6 [&:last-child]:pb-4 sm:[&:last-child]:pb-6",
        className,
      )}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex flex-wrap items-center gap-2 min-w-0 break-words [overflow-wrap:anywhere] px-4 pb-4 sm:px-6 sm:pb-6 [&.border-t]:pt-4 sm:[&.border-t]:pt-6",
        className,
      )}
      {...props}
    />
  );
}

export {
  Card,
  cardVariantClasses,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
