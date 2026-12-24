"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  X,
  QrCode,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";
import Link from "next/link";
import { ServiceIconTile } from "@/components/ui";

export interface QrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  documentType: string;
  documentNumber: string;
  holderName: string;
  qrPayload?: string | null;
  verificationUrl?: string | null;
}

function isAbsoluteHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function resolveVerificationLinks(
  verificationUrlProp?: string | null,
  qrPayload?: string | null,
  documentNumber?: string
): { qrValue: string; openHref: string; displayUrl: string } {
  const trimmedVerificationUrl = verificationUrlProp?.trim() || "";
  const trimmedPayload = qrPayload?.trim() || "";
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  if (trimmedVerificationUrl) {
    if (isAbsoluteHttpUrl(trimmedVerificationUrl)) {
      return {
        qrValue: trimmedVerificationUrl,
        openHref: trimmedVerificationUrl,
        displayUrl: trimmedVerificationUrl,
      };
    }

    const normalizedPath = trimmedVerificationUrl.startsWith("/")
      ? trimmedVerificationUrl
      : `/verify/${encodeURIComponent(trimmedVerificationUrl)}`;
    const fullUrl = baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
    return {
      qrValue: fullUrl,
      openHref: normalizedPath,
      displayUrl: fullUrl,
    };
  }

  if (trimmedPayload && isAbsoluteHttpUrl(trimmedPayload)) {
    return {
      qrValue: trimmedPayload,
      openHref: trimmedPayload,
      displayUrl: trimmedPayload,
    };
  }

  const fallbackPayload = trimmedPayload || documentNumber?.trim() || "";
  const verifyPath = fallbackPayload.startsWith("/verify/")
    ? fallbackPayload
    : `/verify/${encodeURIComponent(fallbackPayload)}`;
  const fallbackUrl = baseUrl ? `${baseUrl}${verifyPath}` : verifyPath;

  return {
    qrValue: fallbackUrl,
    openHref: verifyPath,
    displayUrl: fallbackUrl,
  };
}

export function QrCodeModal({
  isOpen,
  onClose,
  title,
  documentType,
  documentNumber,
  holderName,
  qrPayload,
  verificationUrl: verificationUrlProp,
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const {
    qrValue,
    openHref,
    displayUrl: verificationUrl,
  } = resolveVerificationLinks(verificationUrlProp, qrPayload, documentNumber);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(verificationUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = verificationUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim font-arabic"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 360, damping: 28, mass: 0.85 }
            }
            className="hw-dialog-surface rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-none dark:border-white/[0.08] space-y-4 sm:space-y-5"
          >
            <div className="flex justify-between items-center pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <ServiceIconTile icon={QrCode} tone="teal" size="sm" />
                  <span className="hw-gold-dot absolute -top-0.5 -right-0.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-sm truncate">
                    {title}
                  </h3>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                    رمز التحقق الرسمي
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="shrink-0 text-[#2C2C2E] dark:text-white cursor-pointer p-1.5 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] text-xs space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#456A6D] dark:text-[#8E9B9D] shrink-0">صاحب الوثيقة:</span>
                <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-left truncate">
                  {holderName}
                </span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#456A6D] dark:text-[#8E9B9D] shrink-0">نوع الوثيقة:</span>
                <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-left truncate">
                  {documentType}
                </span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#456A6D] dark:text-[#8E9B9D] shrink-0">رقم الوثيقة:</span>
                <span
                  dir="ltr"
                  className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7] tracking-wide"
                >
                  {documentNumber}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-4 sm:p-5 bg-[#F0F5F4] dark:bg-[#212A2D] rounded-xl border border-[#E2EAE7] dark:border-white/[0.06]">
              <div
                className="p-3 rounded-xl border border-[#E2EAE7]"
                style={{ backgroundColor: "#FFFFFF" }}
              >
                <QRCodeSVG
                  value={qrValue}
                  size={180}
                  level="M"
                  includeMargin={true}
                />
              </div>
              <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] mt-3 text-center leading-relaxed">
                رمز التحقق من صحة الوثيقة
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D] px-1">
                رابط التحقق المباشر
              </span>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                <span
                  className="truncate flex-1 font-mono select-all px-1"
                  dir="ltr"
                >
                  {verificationUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    copied
                      ? "bg-emerald-50 text-[#126B58] border border-emerald-200/80 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25"
                      : "bg-white dark:bg-[#192022] text-[#2C2C2E] dark:text-white border border-[#E2EAE7] dark:border-white/[0.08] hover:bg-[#E6F1EE] dark:hover:bg-[#283336]"
                  }`}
                  title="نسخ رابط التحقق"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
              <Link
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 hw-coral-btn !py-2.5 !px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-white shrink-0" />
                <span>فتح صفحة التحقق</span>
                <ExternalLink className="w-3.5 h-3.5 text-white/85 shrink-0" />
              </Link>

              <button
                type="button"
                onClick={onClose}
                className="hw-dialog-cancel-btn px-4 py-2.5 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
