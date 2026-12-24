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
          icon: <ShieldAlert className="w-6 h-6 text-[#C8433E] dark:text-[#FF5A52]" />,
          badgeBg:
            "bg-[#FFF0E7] dark:bg-[#FF5A52]/12 border-[#C8433E]/20 dark:border-[#FF5A52]/25",
          confirmBtn:
            "bg-[#C8433E] hover:bg-[#B03530] active:bg-[#962B27] dark:bg-[#FF5A52] dark:hover:bg-[#FF6E67] text-white",
          defaultTitle: "تأكيد الإجراء",
          defaultConfirmText: "نعم، تأكيد",
        };
      case "warning":
        return {
          icon: <AlertTriangle className="w-6 h-6 text-[#C29B48] dark:text-[#D9B462]" />,
          badgeBg:
            "bg-[#FFF3D8]/75 dark:bg-[#D9B462]/12 border-[#C29B48]/25 dark:border-[#D9B462]/25",
          confirmBtn:
            "bg-[#C29B48] hover:bg-[#AA863A] active:bg-[#93722F] dark:bg-[#D9B462] dark:hover:bg-[#E2C27A] dark:text-[#121718] text-white",
          defaultTitle: "تنبيه",
          defaultConfirmText: "متابعة",
        };
      case "success":
        return {
          icon: <CheckCircle2 className="w-6 h-6 text-[#126B58] dark:text-[#20C373]" />,
          badgeBg:
            "bg-[#E5F7EE] dark:bg-[#20C373]/12 border-[#126B58]/20 dark:border-[#20C373]/25",
          confirmBtn:
            "bg-[#126B58] hover:bg-[#0C4A4E] active:bg-[#08383B] dark:bg-[#20C373] dark:hover:bg-[#26D480] dark:text-[#121718] text-white",
          defaultTitle: "تم بنجاح",
          defaultConfirmText: "حسناً",
        };
      case "info":
      default:
        return {
          icon: <Shield className="w-6 h-6 text-[#0C4A4E] dark:text-[#178A86]" />,
          badgeBg:
            "bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08]",
          confirmBtn:
            "bg-[#0C4A4E] hover:bg-[#093A3D] active:bg-[#072E31] text-white dark:bg-[#178A86] dark:hover:bg-[#147A77]",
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
          className="hw-dialog-scrim fixed inset-0 z-[9999] flex items-center justify-center p-4"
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
            className="hw-dialog-surface relative w-full max-w-md p-6 overflow-hidden z-10"
          >
            <div
              className={`absolute top-0 inset-x-0 h-1 ${
                type === "danger"
                  ? "bg-[#C8433E] dark:bg-[#FF5A52]"
                  : type === "warning"
                  ? "bg-[#C29B48] dark:bg-[#D9B462]"
                  : type === "success"
                  ? "bg-[#126B58] dark:bg-[#20C373]"
                  : "bg-[#0C4A4E] dark:bg-[#178A86]"
              }`}
            />

            <button
              onClick={onCancel}
              className="absolute top-4 left-4 p-1.5 text-[#2C2C2E] dark:text-white rounded-lg hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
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
                  className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7] leading-snug"
                >
                  {title}
                </h3>
                <div className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1.5 leading-relaxed font-normal">
                  {options.message}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12">
              {isConfirm && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="hw-dialog-cancel-btn px-4 py-2.5 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-white/[0.06] text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer"
                >
                  {cancelText}
                </button>
              )}

              <button
                ref={confirmBtnRef}
                type="button"
                onClick={onConfirm}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-[0.98] cursor-pointer ${styleConfig.confirmBtn}`}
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
