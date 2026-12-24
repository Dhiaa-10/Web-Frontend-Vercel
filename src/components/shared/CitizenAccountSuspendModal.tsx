"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Loader2, ShieldAlert, X } from "lucide-react";
import { ServiceIconTile } from "@/components/ui";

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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim font-arabic"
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
            className="hw-dialog-surface rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-none dark:border-white/[0.08] space-y-4"
          >
            {/* Header */}
            <div className="flex justify-between items-center pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <ServiceIconTile icon={ShieldAlert} tone="danger" size="sm" />
                <div className="min-w-0">
                  <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-sm truncate">
                    توقيف الحساب الرقمي للمواطن
                  </h3>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                    إجراء إداري لتعليق الوصول إلى تطبيق هويتي
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Citizen Info */}
            <div className="p-3.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">
                  اسم المواطن:
                </span>
                <strong className="text-[#163D42] dark:text-[#F4F7F7] font-bold">
                  {citizenName}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">
                  الرقم الوطني:
                </span>
                <strong className="font-mono text-[#0C4A4E] dark:text-[#F4F7F7]" dir="ltr">
                  {nationalNumber}
                </strong>
              </div>
            </div>

            {/* Digital Account Only Notice */}
            <div className="p-3.5 rounded-xl bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border border-[#C29B48]/30 dark:border-[#D9B462]/25 flex items-start gap-2.5 text-xs text-[#7D5E1F] dark:text-[#D9B462] leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-[#C29B48] dark:text-[#D9B462] shrink-0 mt-0.5" />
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
                    className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]"
                  >
                    سبب التوقيف (5 إلى 500 حرف) <span className="text-[#C8433E] dark:text-[#FF5A52]">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      isReasonValid
                        ? "text-[#126B58] dark:text-[#20C373]"
                        : "text-[#9A762D] dark:text-[#D9B462]"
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
                  className="w-full hw-filter-input rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] px-3.5 py-2.5 text-xs text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A] dark:placeholder:text-[#8E8F90] focus:outline-none focus:border-[#147A77] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="hw-dialog-cancel-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !isReasonValid}
                  className="px-5 py-2 rounded-xl bg-[#C8433E] hover:bg-[#AE3530] dark:bg-[#D9433C] dark:hover:bg-[#E6514A] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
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
