"use client";

import React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

export interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}

/**
 * Stagger container for Bento grids and KPI card rows (0.045s step by default).
 */
export function StaggerGrid({
  children,
  className,
  stagger = 0.045,
  delay = 0.02,
}: StaggerGridProps) {
  const prefersReduced = useReducedMotion();

  const variants: Variants = {
    hidden: { opacity: prefersReduced ? 1 : 0 },
    visible: {
      opacity: 1,
      transition: prefersReduced
        ? { duration: 0.01 }
        : {
            staggerChildren: stagger,
            delayChildren: delay,
          },
    },
  };

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      animate="visible"
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
