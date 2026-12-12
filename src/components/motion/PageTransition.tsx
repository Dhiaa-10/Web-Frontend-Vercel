"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

/**
 * Smooth fade + subtle upward slide (y: 10 -> 0, 260ms) for portal page switches.
 */
export function PageTransition({ children, className }: PageTransitionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_V22 }}
      className={cn("w-full", className)}
    >
      {children}
    </motion.div>
  );
}
