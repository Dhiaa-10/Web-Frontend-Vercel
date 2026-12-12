"use client";

import React, { useState, useEffect } from "react";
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
  qrPayload?: string;
}

export function QrCodeModal({
  isOpen,
  onClose,
  title,
  documentType,
  documentNumber,
  holderName,
  qrPayload,
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);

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

  if (!isOpen) return null;

  const payload = qrPayload || documentNumber;
  const verifyPath = `/verify/${encodeURIComponent(payload)}`;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const verificationUrl = baseUrl ? `${baseUrl}${verifyPath}` : verifyPath;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-arabic animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-[#E7EEEB] space-y-4 sm:space-y-5"
      >
        {/* Modal Header */}
        <div className="flex justify-between items-center pb-3 border-b border-[#E7EEEB]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-[#E6F1EE] text-[#0C4A4E] flex items-center justify-center border border-[#BFE5DF]">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-[#052F31] text-sm truncate">
                {title}
              </h3>
              <p className="text-[11px] text-[#6D898A]">
                رمز الاستجابة السريعة المعتمد رسمياً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="shrink-0 text-[#6D898A] hover:text-[#052F31] cursor-pointer p-1.5 rounded-xl hover:bg-[#F1F6F4] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document Info Card */}
        <div className="p-3.5 rounded-2xl bg-[#F1F6F4] border border-[#E7EEEB] text-xs space-y-2">
          <div className="flex justify-between items-center gap-3">
            <span className="text-[#6D898A] shrink-0">صاحب الوثيقة:</span>
            <span className="font-bold text-[#052F31] text-left truncate">
              {holderName}
            </span>
          </div>
          <div className="flex justify-between items-center gap-3">
            <span className="text-[#6D898A] shrink-0">نوع الوثيقة:</span>
            <span className="font-semibold text-[#163D42] text-left truncate">
              {documentType}
            </span>
          </div>
          <div className="flex justify-between items-center gap-3">
            <span className="text-[#6D898A] shrink-0">رقم الوثيقة:</span>
            <span
              dir="ltr"
              className="font-mono font-bold text-[#0C4A4E] tracking-wide"
            >
              {documentNumber}
            </span>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center p-4 sm:p-5 bg-gradient-to-b from-[#F4F8F7] to-white rounded-2xl border border-[#E7EEEB] shadow-inner">
          <div className="p-3 bg-white rounded-2xl shadow-md border border-[#E7EEEB]">
            <QRCodeSVG
              value={verificationUrl}
              size={180}
              level="M"
              includeMargin={true}
            />
          </div>
          <p className="text-[11px] text-[#6D898A] mt-3 text-center leading-relaxed">
            امسح الرمز بكاميرا الهاتف للتحقق الفوري من صحة وسريان الوثيقة
          </p>
        </div>

        {/* Direct Verification Link Box */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold text-[#6D898A] px-1">
            رابط التحقق المباشر
          </span>
          <div className="flex items-center gap-2 p-2 rounded-xl bg-[#F1F6F4] border border-[#E7EEEB] text-[11px] text-[#456A6D]">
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
                  ? "bg-emerald-50 text-[#126B58] border border-emerald-200"
                  : "bg-white text-[#0C4A4E] border border-[#E7EEEB] hover:bg-[#E6F1EE]"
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

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-[#E7EEEB]">
          <Link
            href={verifyPath}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 px-4 bg-[#0C4A4E] hover:bg-[#052F31] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <ShieldCheck className="w-4 h-4 text-[#BFE5DF] shrink-0" />
            <span>فتح صفحة التحقق</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-[#F1F6F4] hover:bg-[#E6F1EE] text-[#163D42] rounded-xl font-bold text-xs transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
