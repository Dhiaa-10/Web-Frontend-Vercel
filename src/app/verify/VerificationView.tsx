"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  XCircle,
  Search,
  QrCode,
  User,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import {
  verificationService,
  DocumentVerificationResultDto,
} from "@/lib/api/verificationService";

interface VerificationViewProps {
  initialPayload?: string;
}

export default function VerificationView({ initialPayload }: VerificationViewProps) {
  const [payloadInput, setPayloadInput] = useState(initialPayload || "");
  const [loading, setLoading] = useState(Boolean(initialPayload));
  const [result, setResult] = useState<DocumentVerificationResultDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (tokenToVerify?: string) => {
    const raw = tokenToVerify ?? payloadInput;
    const token = verificationService.extractPayloadToken(raw);

    if (!token) {
      setError("يرجى إدخال رمز التحقق أو مسح الرمز من الوثيقة.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await verificationService.verifyDocument(token);
      setResult(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "تعذر التحقق من الوثيقة. يرجى التأكد من صحة الرمز.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPayload) {
      handleVerify(initialPayload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPayload]);

  const showManualForm = !initialPayload && !loading && !result && !error;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FBFBF8] via-[#F4F8F7] to-[#E9F1EF] text-[#163D42] flex flex-col justify-between p-4 md:p-8 font-arabic">
      {/* Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between pb-5 border-b border-[#E7EEEB]">
        <HwyatiLogo size={44} showText={true} />
        <Link
          href="/login"
          className="text-xs font-bold text-[#0C4A4E] hover:text-[#052F31] flex items-center gap-1.5 bg-white border border-[#E7EEEB] px-3.5 py-1.5 rounded-xl shadow-xs transition-colors"
        >
          <span>بوابة الموظفين</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </header>

      {/* Centered Main Content */}
      <main className="flex-1 flex items-center justify-center w-full py-8">
        <div className="w-full max-w-md">
          {/* Manual search form only when visiting /verify without a QR payload */}
          {showManualForm && (
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-xl shadow-[#0C4A4E]/5 border border-[#E7EEEB] text-center">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#E6F1EE] text-[#0C4A4E] mb-4 border border-[#BFE5DF]">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-black text-[#052F31]">
                التحقق من الوثائق الرسمية
              </h1>
              <p className="text-xs text-[#456A6D] mt-2 leading-relaxed">
                امسح رمز الاستجابة السريعة (QR) على الوثيقة أو أدخل رمز التحقق للتحقق من اعتمادها.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleVerify();
                }}
                className="mt-6 space-y-3"
              >
                <div className="relative w-full">
                  <input
                    type="text"
                    value={payloadInput}
                    onChange={(e) => setPayloadInput(e.target.value)}
                    placeholder="أدخل رمز التحقق أو الصق الرابط..."
                    className="w-full pl-4 pr-11 py-3 text-xs bg-[#F1F6F4] border border-[#E7EEEB] rounded-2xl focus:outline-none focus:border-[#147A77] focus:bg-white transition-all"
                  />
                  <QrCode className="w-5 h-5 text-[#6D898A] absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-[#0C4A4E] hover:bg-[#052F31] text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <Search className="w-4 h-4" />
                  <span>التحقق من الوثيقة</span>
                </button>
              </form>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="bg-white rounded-3xl p-10 shadow-xl shadow-[#0C4A4E]/5 border border-[#E7EEEB] flex flex-col items-center text-center">
              <div className="relative w-20 h-20 flex items-center justify-center mb-5">
                <div className="absolute inset-0 rounded-full border-4 border-[#E6F1EE]" />
                <Loader2 className="w-10 h-10 text-[#147A77] animate-spin" />
              </div>
              <h2 className="text-base font-bold text-[#052F31]">
                جاري التحقق من الوثيقة...
              </h2>
              <p className="text-xs text-[#6D898A] mt-1.5">
                يتم مطابقة الاعتماد الرقمي مع السجل المركزي
              </p>
            </div>
          )}

          {/* Valid Official Document State */}
          {!loading && result && result.isValid && (
            <div className="bg-white rounded-3xl p-8 md:p-10 shadow-2xl shadow-emerald-950/10 border border-emerald-200/80 flex flex-col items-center text-center">
              {/* Animated Checkmark Seal */}
              <div className="relative w-28 h-28 flex items-center justify-center mb-6">
                <span className="absolute inset-1 rounded-full bg-emerald-400/25 animate-verify-ring" />
                <span
                  className="absolute inset-0 rounded-full bg-emerald-100/80 animate-verify-pop"
                />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-[#126B58] shadow-lg shadow-emerald-600/30 flex items-center justify-center animate-verify-pop">
                  <svg
                    viewBox="0 0 36 36"
                    className="w-11 h-11 text-white"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path
                      d="M8.5 18.5L15 25L27.5 11.5"
                      className="animate-verify-check"
                    />
                  </svg>
                </div>
              </div>

              {/* Official Certification Title */}
              <div className="animate-verify-fade-up space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#126B58] text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>تحقق رقمي موثّق</span>
                </span>

                <h1 className="text-xl md:text-2xl font-black text-[#052F31]">
                  وثيقة رسمية معتمدة وموثقة
                </h1>

                <p className="text-xs text-[#456A6D] leading-relaxed max-w-xs mx-auto">
                  هذه الوثيقة أصلية وسارية المفعول ومعتمدة رسمياً في السجل المركزي لمنظومة هويتي.
                </p>
              </div>

              {/* Holder Name Only (as backup reference) */}
              {result.holderName && (
                <div className="mt-6 w-full rounded-2xl bg-[#F1F6F4] border border-[#E7EEEB] px-5 py-3.5 animate-verify-fade-up">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6D898A] mb-1">
                    <User className="w-3.5 h-3.5" />
                    <span>صاحب الوثيقة</span>
                  </div>
                  <p className="text-sm md:text-base font-extrabold text-[#052F31]">
                    {result.holderName}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Invalid / Expired / Failed State */}
          {!loading && ((result && !result.isValid) || error) && (
            <div className="bg-white rounded-3xl p-8 md:p-10 shadow-2xl shadow-rose-950/10 border border-rose-200 flex flex-col items-center text-center">
              <div className="relative w-24 h-24 flex items-center justify-center mb-6">
                <span className="absolute inset-0 rounded-full bg-rose-100 animate-verify-pop" />
                <div className="relative w-20 h-20 rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/25 flex items-center justify-center animate-verify-pop">
                  <XCircle className="w-10 h-10" />
                </div>
              </div>

              <div className="animate-verify-fade-up space-y-2">
                <h1 className="text-xl font-black text-rose-950">
                  وثيقة غير صالحة أو غير معتمدة
                </h1>
                <p className="text-xs text-rose-700 leading-relaxed max-w-xs mx-auto">
                  {error ||
                    "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي."}
                </p>
              </div>

              {!initialPayload && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setResult(null);
                  }}
                  className="mt-6 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  فحص وثيقة أخرى
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-[#6D898A] pt-5 border-t border-[#E7EEEB]">
        <p>منظومة هويتي الوطنية الموحدة • الجمهورية اليمنية</p>
      </footer>
    </div>
  );
}
