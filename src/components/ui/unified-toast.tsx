"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface UnifiedToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function UnifiedToastContainer({ toasts, onDismiss }: UnifiedToastContainerProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      dir="rtl"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[100000] flex flex-col items-center gap-3 w-full max-w-xl px-4 pointer-events-none select-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const renderConfig = () => {
            switch (toast.type) {
              case "success":
                return {
                  title: "تمت العملية بنجاح",
                  icon: (
                    <CheckCircle2 className="w-5 h-5 text-[#126B58] dark:text-[#20C373] shrink-0" />
                  ),
                  badge:
                    "bg-[#E5F7EE] dark:bg-[#20C373]/12 border-[#126B58]/15 dark:border-[#20C373]/25",
                  titleColor: "text-[#126B58] dark:text-[#20C373]",
                  borderAccent: "border-r-4 border-r-[#126B58] dark:border-r-[#20C373]",
                  cardBg: "bg-white dark:bg-[#192022] border-[#E2EAE7] dark:border-white/[0.08]",
                };
              case "error":
                return {
                  title: "تعذر إتمام الإجراء",
                  icon: (
                    <AlertCircle className="w-5 h-5 text-[#C8433E] dark:text-[#FF5A52] shrink-0" />
                  ),
                  badge:
                    "bg-[#FFF0E7] dark:bg-[#FF5A52]/12 border-[#C8433E]/15 dark:border-[#FF5A52]/25",
                  titleColor: "text-[#C8433E] dark:text-[#FF5A52]",
                  borderAccent: "border-r-4 border-r-[#C8433E] dark:border-r-[#FF5A52]",
                  cardBg: "bg-white dark:bg-[#192022] border-[#E2EAE7] dark:border-white/[0.08]",
                };
              case "warning":
                return {
                  title: "تنبيه",
                  icon: (
                    <AlertTriangle className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
                  ),
                  badge:
                    "bg-[#FFF3D8]/75 dark:bg-[#D9B462]/12 border-[#C29B48]/20 dark:border-[#D9B462]/25",
                  titleColor: "text-[#9A762D] dark:text-[#D9B462]",
                  borderAccent: "border-r-4 border-r-[#C29B48] dark:border-r-[#D9B462]",
                  cardBg: "bg-white dark:bg-[#192022] border-[#E2EAE7] dark:border-white/[0.08]",
                };
              case "info":
              default:
                return {
                  title: "إشعار",
                  icon: (
                    <Info className="w-5 h-5 text-[#0C4A4E] dark:text-[#178A86] shrink-0" />
                  ),
                  badge:
                    "bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08]",
                  titleColor: "text-[#0C4A4E] dark:text-[#F4F7F7]",
                  borderAccent: "border-r-4 border-r-[#147A77] dark:border-r-[#178A86]",
                  cardBg: "bg-white dark:bg-[#192022] border-[#E2EAE7] dark:border-white/[0.08]",
                };
            }
          };

          const config = renderConfig();

          return (
            <motion.div
              key={toast.id}
              layout
              role="alert"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.95 }}
              transition={
                prefersReduced
                  ? { duration: 0.15 }
                  : { type: "spring", stiffness: 380, damping: 28, mass: 0.8 }
              }
              className={`pointer-events-auto w-full flex items-start justify-between gap-3.5 p-4 rounded-2xl shadow-none border ${config.cardBg} ${config.borderAccent}`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className={`p-2 rounded-xl border flex items-center justify-center shrink-0 ${config.badge}`}>
                  {config.icon}
                </div>

                <div className="flex-1 min-w-0 pt-0.5">
                  <h4 className={`text-xs font-bold uppercase tracking-wider mb-1 ${config.titleColor}`}>
                    {config.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] font-medium leading-relaxed break-words whitespace-pre-line">
                    {toast.message}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onDismiss(toast.id)}
                className="p-1.5 text-[#2C2C2E] dark:text-white rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors shrink-0 cursor-pointer"
                title="إغلاق التنبيه"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
