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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const VARIANT_CLASS: Record<BentoCardVariant, string> = {
  glass: "hw-glass-card",
  hero: "hw-hero-card",
  mint: "hw-mint-card",
  subtle: "hw-glass-subtle",
};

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
      transition={{ duration: 0.22, ease: EASE_SMOOTH }}
      className={cn(
        VARIANT_CLASS[variant],
        interactive && "hw-interactive cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}
