"use client";

import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type CapsuleBarAccent = "teal" | "coral" | "mint" | "gold";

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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const ACCENT_STYLES: Record<
  CapsuleBarAccent,
  { fill: string; dot: string; badge: string }
> = {
  teal: {
    fill: "bg-[#0C4A4E] dark:bg-[#178A86]",
    dot: "bg-[#BFE5DF] ring-2 ring-[#0C4A4E]/40 dark:ring-[#121718]",
    badge: "text-[#0C4A4E] dark:text-[#F4F7F7]",
  },
  coral: {
    fill: "bg-[#147A77] dark:bg-[#178A86]",
    dot: "bg-[#C29B48] dark:bg-[#D9B462] ring-2 ring-[#0C4A4E]/35 dark:ring-[#121718]",
    badge: "text-[#C29B48] dark:text-[#D9B462]",
  },
  mint: {
    fill: "bg-[#178A86] dark:bg-[#147A77]",
    dot: "bg-white dark:bg-[#F4F7F7] ring-2 ring-[#147A77]/35 dark:ring-[#121718]",
    badge: "text-[#147A77] dark:text-[#8E9B9D]",
  },
  gold: {
    fill: "bg-[#0C4A4E] dark:bg-[#178A86] border-t-2 border-[#C29B48] dark:border-[#D9B462]",
    dot: "bg-[#C29B48] dark:bg-[#D9B462] ring-2 ring-[#0C4A4E]/35 dark:ring-[#121718]",
    badge: "text-[#C29B48] dark:text-[#D9B462]",
  },
};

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
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.95 }}
                    transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                    className="pointer-events-none absolute -top-11 z-20 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold shadow-none border border-[#E2EAE7] dark:border-white/[0.08] bg-white dark:bg-[#192022] text-[#163D42] dark:text-[#F4F7F7]"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={cn("tabular-nums font-extrabold", styles.badge)}>
                        {item.value.toLocaleString("en-US")}
                      </span>
                      {item.hint && (
                        <span className="text-[10px] font-medium text-[#6D898A] dark:text-[#8E9B9D]">
                          • {item.hint}
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                style={{ height }}
                className="relative w-full max-w-[40px] rounded-lg p-1 bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] flex items-end justify-center overflow-hidden transition-colors group-hover:border-[#147A77]/45 dark:group-hover:border-[#178A86]/50"
              >
                <motion.div
                  initial={prefersReduced ? { height: `${percent}%` } : { height: "6%" }}
                  animate={{ height: `${percent}%` }}
                  transition={{
                    duration: prefersReduced ? 0.01 : 0.65,
                    delay: prefersReduced ? 0 : idx * 0.055,
                    ease: EASE_SMOOTH,
                  }}
                  className={cn(
                    "relative w-full rounded-md flex flex-col items-center justify-start pt-1.5 transition-colors duration-200",
                    styles.fill
                  )}
                >
                  <span
                    className={cn(
                      "w-2.5 h-2.5 rounded-full shrink-0 transition-transform duration-200 group-hover:scale-115",
                      styles.dot
                    )}
                  />
                </motion.div>
              </div>

              <div className="w-full text-center space-y-0.5 px-0.5">
                <div className="text-[11px] font-extrabold tabular-nums text-[#163D42] dark:text-[#F4F7F7]">
                  {item.value.toLocaleString("en-US")}
                </div>
                <div
                  title={item.label}
                  className="text-[10px] sm:text-[11px] font-semibold text-[#6D898A] dark:text-[#8E9B9D] truncate"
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
