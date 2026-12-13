"use client";

import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Shield,
  X,
} from "lucide-react";

export type DialogType = "danger" | "warning" | "info" | "success";

export interface DialogOptions {
  title?: string;
  message: string | React.ReactNode;
  type?: DialogType;
  icon?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  isConfirm?: boolean; // if false, it acts as an alert (single OK button)
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface UnifiedDialogProps {
  isOpen: boolean;
  options: DialogOptions | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function UnifiedDialog({
  isOpen,
  options,
  onConfirm,
  onCancel,
}: UnifiedDialogProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, onCancel]);

  const type = options?.type || (options?.isConfirm ? "warning" : "info");
  const isConfirm = options?.isConfirm ?? true;

  const renderIconAndStyles = () => {
    switch (type) {
      case "danger":
        return {
          icon: <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
          badgeBg: "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50",
          confirmBtn:
            "bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white",
          defaultTitle: "تأكيد الإجراء",
          defaultConfirmText: "نعم، تأكيد",
        };
      case "warning":
        return {
          icon: <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />,
          badgeBg: "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50",
          confirmBtn:
            "bg-[#9A762D] hover:bg-[#836324] active:bg-[#6c511d] text-white",
          defaultTitle: "تنبيه",
          defaultConfirmText: "متابعة",
        };
      case "success":
        return {
          icon: <CheckCircle2 className="w-6 h-6 text-[#126B58] dark:text-[#A8E2C7]" />,
          badgeBg: "bg-[#E5F7EE] dark:bg-[#126B58]/30 border-[#A8E2C7] dark:border-[#126B58]",
          confirmBtn:
            "bg-[#126B58] hover:bg-[#0C4A4E] active:bg-[#052F31] text-white",
          defaultTitle: "تم بنجاح",
          defaultConfirmText: "حسناً",
        };
      case "info":
      default:
        return {
          icon: <Shield className="w-6 h-6 text-[#0C4A4E] dark:text-[#BFE5DF]" />,
          badgeBg: "bg-[#E6F1EE] dark:bg-[#07383B] border-[#BFE5DF] dark:border-[#147A77]/40",
          confirmBtn:
            "bg-[#0C4A4E] hover:bg-[#052F31] active:bg-[#031F21] text-white dark:bg-[#178A86] dark:hover:bg-[#147A77]",
          defaultTitle: "تنبيه",
          defaultConfirmText: isConfirm ? "تأكيد" : "حسناً",
        };
    }
  };

  const styleConfig = renderIconAndStyles();
  const title = options?.title || styleConfig.defaultTitle;
  const confirmText = options?.confirmText || styleConfig.defaultConfirmText;
  const cancelText = options?.cancelText || "إلغاء";

  return (
    <AnimatePresence>
      {isOpen && options && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unified-dialog-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#031F21]/55 backdrop-blur-md"
          dir="rtl"
        >
          <div className="absolute inset-0" onClick={onCancel} />

          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 360, damping: 28, mass: 0.85 }
            }
            className="relative w-full max-w-md bg-white dark:bg-[#052F31] rounded-xl shadow-2xl border border-[#E2EAE7] dark:border-[#BFE5DF]/18 p-6 overflow-hidden z-10"
          >
            <div
              className={`absolute top-0 inset-x-0 h-1 ${
                type === "danger"
                  ? "bg-rose-500"
                  : type === "warning"
                  ? "bg-amber-500"
                  : type === "success"
                  ? "bg-[#126B58]"
                  : "bg-[#0C4A4E] dark:bg-[#178A86]"
              }`}
            />

            <button
              onClick={onCancel}
              className="absolute top-4 left-4 p-1.5 text-[#6D898A] hover:text-[#163D42] dark:hover:text-white rounded-lg hover:bg-[#F1F6F4] dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="إغلاق"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-4 pt-1">
              <div
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${styleConfig.badgeBg}`}
              >
                {options.icon || styleConfig.icon}
              </div>

              <div className="flex-1 min-w-0 pr-1">
                <h3
                  id="unified-dialog-title"
                  className="text-base font-bold text-[#163D42] dark:text-[#F1F6F4] leading-snug"
                >
                  {title}
                </h3>
                <div className="text-xs sm:text-sm text-[#456A6D] dark:text-[#BFE5DF]/80 mt-1.5 leading-relaxed font-normal">
                  {options.message}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12">
              {isConfirm && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/18 text-[#456A6D] dark:text-[#BFE5DF]/85 hover:bg-[#F1F6F4] dark:hover:bg-[#07383B] text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer"
                >
                  {cancelText}
                </button>
              )}

              <button
                ref={confirmBtnRef}
                type="button"
                onClick={onConfirm}
                className={`px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors active:scale-[0.98] cursor-pointer ${styleConfig.confirmBtn}`}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
