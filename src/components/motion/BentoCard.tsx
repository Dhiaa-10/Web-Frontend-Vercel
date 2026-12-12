"use client";

import React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

export type BentoCardVariant = "glass" | "hero" | "mint" | "subtle";

export interface BentoCardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  variant?: BentoCardVariant;
  interactive?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

const VARIANT_CLASS: Record<BentoCardVariant, string> = {
  glass: "v22-glass-card",
  hero: "v22-hero-card",
  mint: "v22-mint-card",
  subtle: "v22-glass-subtle",
};

/**
 * Dashboard V22 glassmorphic Bento surface with optional lift-and-glow hover physics.
 */
export function BentoCard({
  variant = "glass",
  interactive = false,
  className,
  children,
  ...props
}: BentoCardProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      whileHover={interactive && !prefersReduced ? { y: -5 } : undefined}
      whileTap={interactive && !prefersReduced ? { scale: 0.985 } : undefined}
      transition={{ duration: 0.22, ease: EASE_V22 }}
      className={cn(
        VARIANT_CLASS[variant],
        interactive && "v22-interactive cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}
