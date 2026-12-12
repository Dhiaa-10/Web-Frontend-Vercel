import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "neutral";
  size?: "sm" | "md";
}

export function Badge({
  className,
  variant = "default",
  size = "md",
  children,
  ...props
}: BadgeProps) {
  const variantStyles = {
    default:
      "bg-[#E6F1EE]/90 text-[#0C4A4E] border-[#BFE5DF] dark:bg-[#0C4A4E]/60 dark:text-[#BFE5DF] dark:border-[#BFE5DF]/25",
    success:
      "bg-[#E5F7EE]/90 text-[#126B58] border-[#A8E2C7] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40",
    warning:
      "bg-[#FFF3D8]/90 text-[#9A762D] border-[#FCE1A8] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40",
    danger:
      "bg-[#FFF0E7]/90 text-[#B76648] border-[#FACDC0] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40",
    info:
      "bg-[#EAF4FB]/90 text-[#437CA4] border-[#BCE0F7] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-700/40",
    neutral:
      "bg-[#F1F6F4]/90 text-[#456A6D] border-[#E7EEEB] dark:bg-[#07383B]/70 dark:text-[#BFE5DF]/80 dark:border-[#BFE5DF]/15",
  };

  const sizeStyles = {
    sm: "text-xs px-2.5 py-0.5",
    md: "text-xs font-semibold px-3 py-1",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium select-none backdrop-blur-xs transition-colors",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
