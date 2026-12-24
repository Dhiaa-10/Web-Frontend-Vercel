import React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Category 2: UI & navigation controls (close X, chevrons, toolbar actions). */
export const HW_ICON_CONTROL = "text-[#2C2C2E] dark:text-white";

/** Category 3: Dynamic report/table/row icons (original dark tint in light, crisp white in dark). */
export const HW_ICON_ROW = "dark:text-white";

/** Category 4: Inactive navigation tabs and secondary muted glyphs. */
export const HW_ICON_NAV_INACTIVE = "text-[#8E8F90]";

export type DuotoneTone = "teal" | "gold" | "success" | "danger" | "info";

const TONE_ACCENT_COLOR: Record<DuotoneTone, string> = {
  teal: "var(--hw-icon-accent)",
  gold: "var(--gold-accent)",
  success: "var(--status-success)",
  danger: "var(--status-danger)",
  info: "var(--status-info)",
};

const SIZE_PX: Record<"sm" | "md" | "lg" | "xl", number> = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export interface DuotoneIconProps {
  /** Primary Lucide icon or custom icon component (rendered in structural frame color). */
  icon?: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Optional secondary accent icon overlaid on the structural frame. */
  accentIcon?: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Custom SVG elements; use `hw-duotone-accent` or `data-duotone="accent"` for the accent layer. */
  children?: React.ReactNode;
  /** Semantic/brand accent color for the duotone secondary layer (ignored when `disabled`). */
  tone?: DuotoneTone;
  /** Icon size in pixels or named preset (`sm`=16, `md`=20, `lg`=24, `xl`=32). */
  size?: number | "sm" | "md" | "lg" | "xl";
  /** Renders muted `#8E8F90` at 50% opacity without any accent color. */
  disabled?: boolean;
  strokeWidth?: number;
  className?: string;
  frameClassName?: string;
  accentClassName?: string;
}

/**
 * Category 1 Duotone Icon: pairs a neutral structural frame (`#2C2C2E` light / `#8E8F90` dark)
 * with a brand teal, subtle gold, or semantic accent layer. When `disabled`, drops the accent
 * and renders uniformly in muted `#8E8F90` at 50% opacity.
 */
export function DuotoneIcon({
  icon: Icon,
  accentIcon: AccentIcon,
  children,
  tone = "teal",
  size = "md",
  disabled = false,
  strokeWidth = 1.85,
  className,
  frameClassName,
  accentClassName,
}: DuotoneIconProps) {
  const px = typeof size === "number" ? size : SIZE_PX[size];
  const accentStyle = disabled
    ? undefined
    : ({ "--duotone-accent": TONE_ACCENT_COLOR[tone] } as React.CSSProperties);

  return (
    <span
      style={{ width: px, height: px, ...accentStyle }}
      data-duotone-disabled={disabled ? "true" : "false"}
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 select-none",
        disabled
          ? "text-[#8E8F90] opacity-50"
          : "text-[#2C2C2E] dark:text-[#8E8F90]",
        className
      )}
      aria-hidden="true"
    >
      {Icon ? (
        <Icon
          strokeWidth={strokeWidth}
          className={cn(
            "w-full h-full hw-duotone-svg",
            frameClassName
          )}
          data-disabled={disabled ? "true" : "false"}
        />
      ) : (
        <span
          className="inline-flex items-center justify-center w-full h-full hw-duotone-svg"
          data-disabled={disabled ? "true" : "false"}
        >
          {children}
        </span>
      )}

      {!disabled && AccentIcon && (
        <AccentIcon
          strokeWidth={strokeWidth}
          style={{ color: TONE_ACCENT_COLOR[tone] }}
          className={cn("absolute inset-0 w-full h-full pointer-events-none", accentClassName)}
        />
      )}
    </span>
  );
}

const TILE_TONE_CLASSES: Record<DuotoneTone, string> = {
  teal: "bg-[#F0F5F4] border-[#E2EAE7] dark:bg-[#212A2D] dark:border-white/[0.08]",
  gold: "bg-[var(--gold-soft)] border-[var(--gold-border)] dark:bg-[#D9B462]/12 dark:border-[#D9B462]/28",
  success: "bg-[#E5F7EE] border-[#A8E2C7] dark:bg-[#20C373]/12 dark:border-[#20C373]/28",
  danger: "bg-[#FCECEB] border-[#F5C2BF] dark:bg-[#FF5A52]/12 dark:border-[#FF5A52]/28",
  info: "bg-[#EAF4FB] border-[#C5DFEF] dark:bg-[#5BA8D6]/12 dark:border-[#5BA8D6]/28",
};

const TILE_SIZES: Record<"sm" | "md" | "lg", { box: string; icon: "sm" | "md" | "lg" }> = {
  sm: { box: "w-9 h-9 rounded-lg", icon: "sm" },
  md: { box: "w-11 h-11 rounded-xl", icon: "md" },
  lg: { box: "w-12 h-12 rounded-xl", icon: "lg" },
};

export interface ServiceIconTileProps {
  icon: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: DuotoneTone;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  className?: string;
}

/** Tonal tile container for Category 1 Duotone service/header/feature icons. */
export function ServiceIconTile({
  icon,
  tone = "teal",
  size = "md",
  disabled = false,
  className,
}: ServiceIconTileProps) {
  const sizing = TILE_SIZES[size];
  return (
    <div
      className={cn(
        "inline-flex items-center justify-center shrink-0 border transition-colors",
        sizing.box,
        disabled
          ? "bg-[#F0F5F4] border-[#E2EAE7] dark:bg-[#212A2D] dark:border-white/[0.06]"
          : TILE_TONE_CLASSES[tone],
        className
      )}
    >
      <DuotoneIcon icon={icon} tone={tone} size={sizing.icon} disabled={disabled} />
    </div>
  );
}
