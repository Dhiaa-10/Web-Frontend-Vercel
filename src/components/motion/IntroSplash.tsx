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

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

/**
 * Deep dark petrol radial-glow splash screen (`#052F31` -> `#0C4A4E`) with
 * animated glowing `HwyatiLogo` and subtle Arabic tagline.
 */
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
        "bg-[#031F21] text-white",
        className
      )}
      style={{
        backgroundImage:
          "radial-gradient(68% 58% at 50% 42%, rgba(20, 122, 119, 0.34), transparent 70%), radial-gradient(45% 40% at 20% 15%, rgba(191, 229, 223, 0.12), transparent 65%), linear-gradient(160deg, #052F31 0%, #0C4A4E 48%, #031F21 100%)",
      }}
    >
      {/* Ambient Radial Aura Rings */}
      <motion.div
        aria-hidden="true"
        initial={prefersReduced ? { opacity: 0.3 } : { opacity: 0, scale: 0.85 }}
        animate={
          prefersReduced
            ? { opacity: 0.3 }
            : { opacity: [0.25, 0.45, 0.25], scale: [0.95, 1.06, 0.95] }
        }
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute w-[340px] h-[340px] rounded-full border border-[#BFE5DF]/15 bg-[#147A77]/15 blur-2xl"
      />

      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_V22 }}
        className="relative z-10 flex flex-col items-center text-center max-w-md"
      >
        {/* Glowing Logo Emblem */}
        <div className="relative mb-6">
          <div className="absolute -inset-3 rounded-3xl bg-[#BFE5DF]/20 blur-xl" />
          <div className="relative p-3 rounded-3xl bg-[#052F31]/80 border border-[#BFE5DF]/30 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            <HwyatiLogo size={compact ? 52 : 64} showText={false} />
          </div>
        </div>

        {/* Brand Title */}
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white font-arabic">
          منظومة هويتي الوطنية
        </h1>
        <p className="text-xs sm:text-sm text-[#BFE5DF]/85 font-medium mt-1.5">
          {subtitle}
        </p>

        {/* Progress Indicator */}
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
              className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#147A77] via-[#BFE5DF] to-[#F97316]"
            />
          </div>
          <span className="text-xs font-semibold text-[#BFE5DF]">{message}</span>
        </div>
      </motion.div>
    </div>
  );
}
