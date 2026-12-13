"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { cn } from "@/lib/utils";

export interface IntroSplashProps {
  message?: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export function IntroSplash({
  message = "جارٍ تهيئة بوابة هويتي الموحدة...",
  subtitle = "المنظومة الوطنية للهوية الرقمية والسجلات المعتمدة",
  compact = false,
  className,
}: IntroSplashProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      dir="rtl"
      className={cn(
        "relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden select-none px-6",
        "bg-[#052F31] text-white",
        className
      )}
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_SMOOTH }}
        className="relative z-10 flex flex-col items-center text-center max-w-md"
      >
        <div className="mb-6">
          <div className="p-3 rounded-xl bg-[#07383B] border border-[#BFE5DF]/20">
            <HwyatiLogo size={compact ? 52 : 64} showText={false} iconClassName="text-[#BFE5DF]" />
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white font-arabic">
          منظومة هويتي الوطنية
        </h1>
        <p className="text-xs sm:text-sm text-[#BFE5DF]/85 font-medium mt-1.5">
          {subtitle}
        </p>

        <div className="mt-7 flex flex-col items-center gap-3">
          <div className="w-44 h-1 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              initial={{ x: "100%" }}
              animate={prefersReduced ? { x: "0%" } : { x: ["-100%", "100%"] }}
              transition={
                prefersReduced
                  ? { duration: 0.2 }
                  : { duration: 1.25, repeat: Infinity, ease: "easeInOut" }
              }
              className="h-full w-1/2 rounded-full bg-[#178A86]"
            />
          </div>
          <span className="text-xs font-semibold text-[#BFE5DF]">{message}</span>
        </div>
      </motion.div>
    </div>
  );
}
