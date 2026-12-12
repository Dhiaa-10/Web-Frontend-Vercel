"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AnimatedCounterProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  locale?: string;
  className?: string;
}

/**
 * Smooth tabular-nums count-up counter respecting `prefers-reduced-motion`.
 */
export function AnimatedCounter({
  value,
  duration = 0.85,
  prefix = "",
  suffix = "",
  decimals = 0,
  locale = "en-US",
  className,
}: AnimatedCounterProps) {
  const prefersReduced = useReducedMotion();
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReduced ? safeTarget : 0
  );
  const currentRef = useRef<number>(prefersReduced ? safeTarget : 0);

  useEffect(() => {
    if (prefersReduced || duration <= 0) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const startValue = currentRef.current;
    if (startValue === safeTarget) return;

    let rafId = 0;
    const durationMs = Math.max(120, duration * 1000);
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out matching V22 snappy settle
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (safeTarget - startValue) * eased;
      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, duration, prefersReduced]);

  const normalizedLocale = useMemo(() => {
    // Always force ASCII Latin digits (0-9) even if an Arabic locale is passed
    if (!locale || locale.toLowerCase().startsWith("ar")) return "en-US";
    return locale;
  }, [locale]);

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(normalizedLocale, {
        numberingSystem: "latn",
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    [normalizedLocale, decimals]
  );

  const roundedForDisplay =
    decimals === 0 ? Math.round(displayValue) : Number(displayValue.toFixed(decimals));

  return (
    <span className={cn("tabular-nums font-numbers", className)}>
      {prefix}
      {formatter.format(roundedForDisplay)}
      {suffix}
    </span>
  );
}
