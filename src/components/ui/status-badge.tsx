import React from "react";
import { cn } from "@/lib/utils";
import { STATUS_CONFIG } from "@/lib/constants/portal-config";

export interface StatusBadgeProps {
  status: string;
  className?: string;
  size?: "sm" | "md";
}

export function StatusBadge({
  status,
  className,
  size = "md",
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || {
    label: status,
    bg: "bg-slate-100 dark:bg-[#07383B]",
    text: "text-slate-700 dark:text-[#BFE5DF]",
    border: "border-slate-200 dark:border-[#BFE5DF]/20",
    dot: "bg-slate-400",
  };

  const sizeStyles = {
    sm: "text-xs px-2.5 py-0.5",
    md: "text-xs px-3 py-1 font-semibold",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border select-none backdrop-blur-xs transition-colors",
        config.bg,
        config.text,
        config.border,
        sizeStyles[size],
        className
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", config.dot)} />
      <span>{config.label}</span>
    </span>
  );
}
