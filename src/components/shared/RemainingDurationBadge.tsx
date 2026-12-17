"use client";

import React from "react";
import { Clock } from "lucide-react";
import { cn, getDaysRemaining } from "@/lib/utils";

export interface RemainingDurationBadgeProps {
  expiryDate?: string | null;
  status?: string | null;
  className?: string;
}

const BADGE_VARIANTS = {
  expired:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40",
  valid:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40",
} as const;

/**
 * RTL-friendly badge displaying remaining days until document expiration.
 */
export function RemainingDurationBadge({
  expiryDate,
  status,
  className,
}: RemainingDurationBadgeProps) {
  const trimmed = expiryDate?.trim();
  const hasValidDate = Boolean(
    trimmed && !Number.isNaN(new Date(trimmed).getTime())
  );

  if (!hasValidDate) {
    return (
      <span
        className={cn(
          "text-xs text-[#6D898A] dark:text-[#BFE5DF]/65",
          className
        )}
      >
        —
      </span>
    );
  }

  const daysRemaining = getDaysRemaining(trimmed);
  const isExpired = daysRemaining <= 0 || status === "Expired";
  const variant = isExpired
    ? BADGE_VARIANTS.expired
    : daysRemaining <= 90
    ? BADGE_VARIANTS.warning
    : BADGE_VARIANTS.valid;
  const label = isExpired
    ? "منتهية الصلاحية"
    : `متبقي ${daysRemaining} يوماً`;

  return (
    <span
      className={cn(
        "px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 w-fit border whitespace-nowrap",
        variant,
        className
      )}
    >
      <Clock className="w-3 h-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
