"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Loader2, ShieldAlert, X } from "lucide-react";

export interface CitizenAccountSuspendModalProps {
  isOpen: boolean;
  onClose: () => void;
  citizenName: string;
  nationalNumber: string;
  submitting?: boolean;
  onConfirm: (reason?: string) => Promise<void> | void;
}

/**
 * Confirmation modal for suspending a citizen's digital account in Huwiyati.
 * Strictly affects the digital account only (never National ID card validity).
 */
export function CitizenAccountSuspendModal({
  isOpen,
  onClose,
  citizenName,
  nationalNumber,
  submitting = false,
  onConfirm,
}: CitizenAccountSuspendModalProps) {
  const [reason, setReason] = useState("");
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) {
      setReason("");
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, submitting, onClose]);

  const trimmedReason = reason.trim();
  const isReasonValid = trimmedReason.length >= 5 && trimmedReason.length <= 500;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !isReasonValid) return;
    await onConfirm(trimmedReason);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="توقيف الحساب الرقمي للمواطن"
          onClick={() => {
            if (!submitting) onClose();
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md font-arabic"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 360, damping: 28, mass: 0.85 }
            }
            className="bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-2xl rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/18 space-y-4"
          >
            {/* Header */}
            <div className="flex justify-between items-center pb-3 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 shrink-0 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 flex items-center justify-center border border-rose-200 dark:border-rose-700/40">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-[#052F31] dark:text-[#F1F6F4] text-sm truncate">
                    توقيف الحساب الرقمي للمواطن
                  </h3>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                    إجراء إداري لتعليق الوصول إلى تطبيق هويتي
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6D898A] hover:text-[#052F31] dark:text-[#BFE5DF]/70 dark:hover:text-white hover:bg-[#F1F6F4] dark:hover:bg-[#0C4A4E]/60 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Citizen Info */}
            <div className="hw-glass-subtle p-3.5 rounded-2xl space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6D898A] dark:text-[#BFE5DF]/70">
                  اسم المواطن:
                </span>
                <strong className="text-[#052F31] dark:text-white font-bold">
                  {citizenName}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6D898A] dark:text-[#BFE5DF]/70">
                  الرقم الوطني:
                </span>
                <strong className="font-mono text-[#0C4A4E] dark:text-[#BFE5DF]" dir="ltr">
                  {nationalNumber}
                </strong>
              </div>
            </div>

            {/* Digital Account Only Notice */}
            <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="font-bold">
                سيتم توقيف الحساب الرقمي للمواطن في تطبيق هويتي فقط، ولن تتأثر صلاحية البطاقة الشخصية.
              </p>
            </div>

            {/* Reason Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="suspend-reason-input"
                    className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]"
                  >
                    سبب التوقيف (5 إلى 500 حرف) <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      isReasonValid
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {trimmedReason.length}/500
                  </span>
                </div>
                <textarea
                  id="suspend-reason-input"
                  rows={3}
                  maxLength={500}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={submitting}
                  placeholder="أدخل سبب التوقيف الإداري للحساب الرقمي (5 أحرف على الأقل)..."
                  className="w-full hw-glass-subtle rounded-2xl px-3.5 py-2.5 text-xs text-[#163D42] dark:text-white placeholder:text-[#6D898A] dark:placeholder:text-[#BFE5DF]/50 focus:outline-none focus:border-[#147A77] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="hw-pill-btn !px-4 !py-2 text-xs disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !isReasonValid}
                  className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>تأكيد توقيف الحساب</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
