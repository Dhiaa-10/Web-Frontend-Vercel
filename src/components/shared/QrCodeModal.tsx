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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md font-arabic"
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
            className="bg-white dark:bg-[#052F31] rounded-xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-[#E2EAE7] dark:border-[#BFE5DF]/18 space-y-4 sm:space-y-5"
          >
            <div className="flex justify-between items-center pb-3 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 shrink-0 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center border border-[#BFE5DF] dark:border-[#BFE5DF]/25">
                  <QrCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-[#052F31] dark:text-[#F1F6F4] text-sm truncate">
                    {title}
                  </h3>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                    رمز التحقق الرسمي
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="shrink-0 text-[#6D898A] hover:text-[#052F31] dark:hover:text-white cursor-pointer p-1.5 rounded-xl hover:bg-[#F1F6F4] dark:hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E2EAE7] dark:border-[#BFE5DF]/15 text-xs space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 shrink-0">صاحب الوثيقة:</span>
                <span className="font-bold text-[#052F31] dark:text-white text-left truncate">
                  {holderName}
                </span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 shrink-0">نوع الوثيقة:</span>
                <span className="font-semibold text-[#163D42] dark:text-[#E6F1EE] text-left truncate">
                  {documentType}
                </span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 shrink-0">رقم الوثيقة:</span>
                <span
                  dir="ltr"
                  className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#BFE5DF] tracking-wide"
                >
                  {documentNumber}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-4 sm:p-5 bg-[#F1F6F4] dark:bg-[#07383B] rounded-xl border border-[#E2EAE7] dark:border-[#BFE5DF]/15">
              <div className="p-3 bg-white rounded-xl border border-[#E2EAE7]">
                <QRCodeSVG
                  value={qrValue}
                  size={180}
                  level="M"
                  includeMargin={true}
                />
              </div>
              <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/75 mt-3 text-center leading-relaxed">
                رمز التحقق من صحة الوثيقة
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-[#6D898A] dark:text-[#BFE5DF]/75 px-1">
                رابط التحقق المباشر
              </span>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/15 text-[11px] text-[#456A6D] dark:text-[#BFE5DF]">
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
                      ? "bg-emerald-50 text-[#126B58] border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/40"
                      : "bg-white dark:bg-[#052F31] text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 hover:bg-[#E6F1EE] dark:hover:bg-[#0C4A4E]"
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
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12">
              <Link
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-4 bg-[#0C4A4E] hover:bg-[#052F31] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#BFE5DF] shrink-0" />
                <span>فتح صفحة التحقق</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-75 shrink-0" />
              </Link>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-[#F1F6F4] hover:bg-[#E6F1EE] dark:bg-[#07383B] dark:hover:bg-[#0C4A4E] text-[#163D42] dark:text-[#F1F6F4] rounded-xl font-bold text-xs transition-colors cursor-pointer"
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
