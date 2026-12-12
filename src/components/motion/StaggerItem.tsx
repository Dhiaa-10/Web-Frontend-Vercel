"use client";

import React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
}

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

/**
 * Child item inside a `StaggerGrid` with smooth fade + vertical glide.
 */
export function StaggerItem({ children, className }: StaggerItemProps) {
  const prefersReduced = useReducedMotion();

  const variants: Variants = {
    hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.28, ease: EASE_V22 },
    },
  };

  return (
    <motion.div variants={variants} className={cn(className)}>
      {children}
    </motion.div>
  );
}
