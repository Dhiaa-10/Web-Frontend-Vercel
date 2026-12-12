"use client";

import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type CapsuleBarAccent = "teal" | "coral" | "mint";

export interface CapsuleBarItem {
  label: string;
  value: number;
  max?: number;
  accent?: CapsuleBarAccent;
  hint?: string;
}

export interface CapsuleBarChartProps {
  items: CapsuleBarItem[];
  height?: number;
  className?: string;
}

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

const ACCENT_STYLES: Record<
  CapsuleBarAccent,
  { fill: string; dot: string; glow: string; badge: string }
> = {
  teal: {
    fill: "bg-gradient-to-t from-[#052F31] via-[#0C4A4E] to-[#178A86] dark:from-[#0C4A4E] dark:via-[#147A77] dark:to-[#22A8A3]",
    dot: "bg-[#BFE5DF] ring-2 ring-[#0C4A4E]/40 dark:ring-[#052F31]",
    glow: "group-hover:shadow-[0_0_20px_-4px_rgba(20,122,119,0.55)]",
    badge: "text-[#0C4A4E] dark:text-[#BFE5DF]",
  },
  coral: {
    fill: "bg-gradient-to-t from-[#EA580C] via-[#F97316] to-[#FF6B35]",
    dot: "bg-[#FFF1E7] ring-2 ring-[#EA580C]/45",
    glow: "group-hover:shadow-[0_0_22px_-4px_rgba(249,115,22,0.65)]",
    badge: "text-[#EA580C] dark:text-[#FDBA74]",
  },
  mint: {
    fill: "bg-gradient-to-t from-[#147A77] via-[#45B0A8] to-[#BFE5DF]",
    dot: "bg-white ring-2 ring-[#147A77]/35",
    glow: "group-hover:shadow-[0_0_20px_-4px_rgba(191,229,223,0.75)]",
    badge: "text-[#147A77] dark:text-[#BFE5DF]",
  },
};

/**
 * Signature Dashboard V22 vertical pill/capsule bar chart with animated capsule fills,
 * circular indicator dots, and floating glass hover tooltips.
 */
export function CapsuleBarChart({
  items,
  height = 190,
  className,
}: CapsuleBarChartProps) {
  const prefersReduced = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const computedMax = Math.max(
    1,
    ...items.map((item) =>
      typeof item.max === "number" && item.max > 0 ? item.max : item.value
    )
  );

  return (
    <div
      className={cn("w-full select-none", className)}
      role="img"
      aria-label="رسم بياني عمودي للإحصائيات"
    >
      <div
        className="flex items-end justify-between gap-2 sm:gap-3.5 pt-8 pb-1 px-1"
      >
        {items.map((item, idx) => {
          const itemMax =
            typeof item.max === "number" && item.max > 0 ? item.max : computedMax;
          const rawRatio = itemMax > 0 ? item.value / itemMax : 0;
          const clampedRatio = Math.max(0, Math.min(1, rawRatio));
          const percent = item.value > 0 ? Math.max(12, Math.round(clampedRatio * 100)) : 4;
          const accent = item.accent ?? "teal";
          const styles = ACCENT_STYLES[accent];
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={`${item.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              tabIndex={0}
              className="group relative flex-1 min-w-0 flex flex-col items-center gap-2.5 focus:outline-none"
            >
              {/* Glass Tooltip */}
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.95 }}
                    transition={{ duration: 0.16, ease: EASE_V22 }}
                    className="pointer-events-none absolute -top-11 z-20 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold shadow-lg border border-[#E7EEEB] dark:border-[#BFE5DF]/20 bg-white/95 dark:bg-[#052F31]/95 text-[#163D42] dark:text-white backdrop-blur-md"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={cn("tabular-nums font-extrabold", styles.badge)}>
                        {item.value.toLocaleString("en-US")}
                      </span>
                      {item.hint && (
                        <span className="text-[10px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/75">
                          • {item.hint}
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Pill Track */}
              <div
                style={{ height }}
                className="relative w-full max-w-[44px] rounded-full p-1 bg-[#F1F6F4]/90 dark:bg-[#031F21]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/12 shadow-inner flex items-end justify-center overflow-hidden transition-colors group-hover:border-[#147A77]/35 dark:group-hover:border-[#BFE5DF]/30"
              >
                {/* Animated Capsule Fill */}
                <motion.div
                  initial={prefersReduced ? { height: `${percent}%` } : { height: "6%" }}
                  animate={{ height: `${percent}%` }}
                  transition={{
                    duration: prefersReduced ? 0.01 : 0.65,
                    delay: prefersReduced ? 0 : idx * 0.055,
                    ease: EASE_V22,
                  }}
                  className={cn(
                    "relative w-full rounded-full flex flex-col items-center justify-start pt-1.5 transition-shadow duration-200",
                    styles.fill,
                    styles.glow
                  )}
                >
                  {/* Signature V22 Indicator Dot */}
                  <span
                    className={cn(
                      "w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-200 group-hover:scale-115",
                      styles.dot
                    )}
                  />
                </motion.div>
              </div>

              {/* Numeric Value + Label */}
              <div className="w-full text-center space-y-0.5 px-0.5">
                <div className="text-[11px] font-extrabold tabular-nums text-[#163D42] dark:text-[#F1F6F4]">
                  {item.value.toLocaleString("en-US")}
                </div>
                <div
                  title={item.label}
                  className="text-[10px] sm:text-[11px] font-semibold text-[#6D898A] dark:text-[#BFE5DF]/75 truncate"
                >
                  {item.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
