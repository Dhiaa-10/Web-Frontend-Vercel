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
    "bg-rose-50 text-[#C8433E] border-rose-200/80 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25",
  warning:
    "bg-[#C29B48]/10 text-[#9A762D] border-[#C29B48]/30 dark:bg-[#D9B462]/12 dark:text-[#D9B462] dark:border-[#D9B462]/25",
  valid:
    "bg-emerald-50 text-[#126B58] border-emerald-200/80 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25",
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
          "text-xs text-[#6D898A] dark:text-[#8E8F90]",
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
