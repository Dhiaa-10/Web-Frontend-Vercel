"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  XCircle,
  Search,
  QrCode,
  User,
  Loader2,
  Building2,
  CalendarCheck,
  CalendarClock,
  Clock,
  FileText,
  Hash,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import {
  verificationService,
  DocumentVerificationResultDto,
} from "@/lib/api/verificationService";
import { formatDate, formatDateTime } from "@/lib/utils";
import { translateBackendError } from "@/lib/utils/errorTranslator";

interface VerificationViewProps {
  initialPayload?: string;
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  nationalidcard: "بطاقة شخصية ذكية",
  passport: "جواز سفر إلكتروني",
  familycard: "بطاقة عائلية",
  birthcertificate: "شهادة ميلاد",
  deathcertificate: "شهادة وفاة",
  drivinglicense: "رخصة قيادة",
  vehicleregistration: "استمارة ملكية مركبة",
};

const DOCUMENT_STATUS_META: Record<
  string,
  { label: string; title: string; description: string; tone: "valid" | "expired" | "canceled" }
> = {
  active: {
    label: "سارية المفعول",
    title: "وثيقة رسمية معتمدة وموثقة",
    description:
      "هذه الوثيقة أصلية وسارية المفعول ومعتمدة رسمياً في السجل المركزي لمنظومة هويتي.",
    tone: "valid",
  },
  expired: {
    label: "منتهية الصلاحية",
    title: "وثيقة منتهية الصلاحية",
    description:
      "هذه الوثيقة مسجلة في السجل المركزي لمنظومة هويتي، ولكنها منتهية الصلاحية ولم تعد سارية المفعول.",
    tone: "expired",
  },
  canceled: {
    label: "ملغاة",
    title: "وثيقة ملغاة وغير معتمدة",
    description:
      "تم إلغاء هذه الوثيقة رسمياً في السجل المركزي ولم تعد صالحة للاستخدام.",
    tone: "canceled",
  },
  cancelled: {
    label: "ملغاة",
    title: "وثيقة ملغاة وغير معتمدة",
    description:
      "تم إلغاء هذه الوثيقة رسمياً في السجل المركزي ولم تعد صالحة للاستخدام.",
    tone: "canceled",
  },
};

function getDocumentTypeLabel(type?: string | null): string {
  if (!type) return "وثيقة رسمية";
  const key = type.trim().toLowerCase().replace(/[\s_-]+/g, "");
  return DOCUMENT_TYPE_LABELS[key] ?? type;
}

function getStatusMeta(status?: string | null) {
  if (!status) {
    return {
      label: "غير معتمدة",
      title: "وثيقة غير صالحة أو غير معتمدة",
      description:
        "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي لمنظومة هويتي.",
      tone: "canceled" as const,
    };
  }
  const key = status.trim().toLowerCase();
  return (
    DOCUMENT_STATUS_META[key] ?? {
      label: "غير سارية",
      title: "وثيقة غير صالحة أو غير معتمدة",
      description:
        "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي لمنظومة هويتي.",
      tone: "canceled" as const,
    }
  );
}

function formatVerificationError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  if (!raw) {
    return "تعذر التحقق من الوثيقة. يرجى التأكد من صحة الرمز والمحاولة مجدداً.";
  }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) {
    return "تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.";
  }
  return translateBackendError(raw);
}

interface DocumentDetailsGridProps {
  result: DocumentVerificationResultDto;
  isValid: boolean;
}

function DocumentDetailsGrid({ result, isValid }: DocumentDetailsGridProps) {
  const documentTypeLabel = getDocumentTypeLabel(result.documentType);
  const formattedIssueDate = result.issueDate ? formatDate(result.issueDate) : "—";
  const hasExpiryDate = Boolean(result.expiryDate);
  const formattedExpiryDate = hasExpiryDate ? formatDate(result.expiryDate) : null;
  const formattedTimestamp = result.verificationTimestamp
    ? formatDateTime(result.verificationTimestamp)
    : null;
  const statusMeta = getStatusMeta(result.status);

  const cardBg = isValid
    ? "bg-[#F4F8F7]/90 border-[#E2ECE9]"
    : "bg-slate-50/90 border-slate-200/80";

  const iconTone = isValid
    ? "bg-white text-[#0C4A4E] border-[#DDE8E5]"
    : "bg-white text-slate-600 border-slate-200";

  return (
    <div className="w-full mt-6 space-y-3 text-right animate-verify-fade-up">
      {/* Holder Identity Banner */}
      {result.holderName && (
        <div
          className={`w-full rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 ${
            isValid
              ? "bg-gradient-to-l from-[#E6F1EE]/90 via-[#F1F6F4] to-[#F4F8F7] border-[#BFE5DF]/80"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#456A6D]">
              <User className="w-3.5 h-3.5 text-[#147A77] shrink-0" />
              <span>صاحب الوثيقة</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isValid
                  ? "bg-emerald-50 text-[#126B58] border-emerald-200"
                  : statusMeta.tone === "expired"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isValid
                    ? "bg-emerald-500"
                    : statusMeta.tone === "expired"
                    ? "bg-amber-500"
                    : "bg-rose-500"
                }`}
              />
              <span>{statusMeta.label}</span>
            </span>
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#052F31] leading-snug break-words">
            {result.holderName}
          </p>
        </div>
      )}

      {/* Official Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        {/* Document Type */}
        <div className={`rounded-2xl border p-3.5 flex items-start gap-3 min-w-0 ${cardBg}`}>
          <div
            className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
          >
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-[#6D898A] mb-0.5">
              نوع الوثيقة
            </span>
            <span className="block text-xs sm:text-sm font-bold text-[#052F31] break-words">
              {documentTypeLabel}
            </span>
          </div>
        </div>

        {/* Document Number */}
        <div className={`rounded-2xl border p-3.5 flex items-start gap-3 min-w-0 ${cardBg}`}>
          <div
            className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
          >
            <Hash className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-[#6D898A] mb-0.5">
              رقم الوثيقة
            </span>
            <span
              dir="ltr"
              className="inline-block text-xs sm:text-sm font-mono font-bold text-[#0C4A4E] tracking-wide break-all"
            >
              {result.documentNumber || "—"}
            </span>
          </div>
        </div>

        {/* Issuing Branch */}
        <div
          className={`rounded-2xl border p-3.5 flex items-start gap-3 min-w-0 sm:col-span-2 ${cardBg}`}
        >
          <div
            className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
          >
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-[#6D898A] mb-0.5">
              جهة الإصدار
            </span>
            <span className="block text-xs sm:text-sm font-bold text-[#052F31] leading-relaxed break-words">
              {result.issuingBranchName || "غير محدد"}
            </span>
          </div>
        </div>

        {/* Issue Date */}
        <div className={`rounded-2xl border p-3.5 flex items-start gap-3 min-w-0 ${cardBg}`}>
          <div
            className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
          >
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-[#6D898A] mb-0.5">
              تاريخ الإصدار
            </span>
            <span
              dir="ltr"
              className="inline-block text-xs sm:text-sm font-mono font-bold text-[#052F31] tabular-nums"
            >
              {formattedIssueDate}
            </span>
          </div>
        </div>

        {/* Expiry Date */}
        <div className={`rounded-2xl border p-3.5 flex items-start gap-3 min-w-0 ${cardBg}`}>
          <div
            className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
          >
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-[#6D898A] mb-0.5">
              تاريخ الانتهاء
            </span>
            {formattedExpiryDate && formattedExpiryDate !== "—" ? (
              <span
                dir="ltr"
                className={`inline-block text-xs sm:text-sm font-mono font-bold tabular-nums ${
                  !isValid && statusMeta.tone === "expired"
                    ? "text-amber-700"
                    : "text-[#052F31]"
                }`}
              >
                {formattedExpiryDate}
              </span>
            ) : (
              <span className="block text-xs sm:text-sm font-bold text-[#147A77]">
                دائمة / غير محدد
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Verification Timestamp Strip */}
      {formattedTimestamp && formattedTimestamp !== "—" && (
        <div className="pt-3 mt-1 border-t border-[#E7EEEB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D898A] px-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="w-3.5 h-3.5 text-[#147A77] shrink-0" />
            <span>وقت التحقق الرقمي</span>
          </span>
          <span
            dir="ltr"
            className="font-mono font-semibold text-[#456A6D] tabular-nums"
          >
            {formattedTimestamp}
          </span>
        </div>
      )}
    </div>
  );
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
      setError(formatVerificationError(err));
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
  const invalidStatusMeta = result && !result.isValid ? getStatusMeta(result.status) : null;
  const isExpiredState = invalidStatusMeta?.tone === "expired";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-b from-[#FBFBF8] via-[#F4F8F7] to-[#E6F1EE] text-[#163D42] flex flex-col justify-between px-3.5 py-5 sm:p-6 md:p-8 font-arabic">
      {/* Centered Sovereign Header */}
      <header className="max-w-3xl mx-auto w-full flex flex-col items-center justify-center text-center pb-5 border-b border-[#E7EEEB]/90">
        <HwyatiLogo size={46} showText={true} />
        <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#456A6D] bg-white/80 border border-[#E7EEEB] px-3 py-1 rounded-full shadow-2xs">
          <ShieldCheck className="w-3.5 h-3.5 text-[#147A77] shrink-0" />
          <span>بوابة التحقق الرقمي للوثائق الرسمية</span>
        </p>
      </header>

      {/* Centered Main Content */}
      <main className="flex-1 flex items-center justify-center w-full py-6 sm:py-8">
        <div className="w-full max-w-lg">
          {/* Manual search form only when visiting /verify without a QR payload */}
          {showManualForm && (
            <div className="bg-white rounded-3xl overflow-hidden shadow-xl shadow-[#0C4A4E]/8 border border-[#E7EEEB]">
              <div className="h-1.5 w-full bg-gradient-to-l from-[#052F31] via-[#0C4A4E] to-[#147A77]" />
              <div className="p-5 sm:p-8 text-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#E6F1EE] text-[#0C4A4E] mb-4 border border-[#BFE5DF]">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <h1 className="text-lg sm:text-xl font-black text-[#052F31]">
                  التحقق من الوثائق الرسمية
                </h1>
                <p className="text-xs sm:text-sm text-[#456A6D] mt-2 leading-relaxed max-w-sm mx-auto">
                  امسح رمز الاستجابة السريعة (QR) على الوثيقة أو أدخل رمز التحقق للتحقق الفوري من اعتمادها وسريانها.
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleVerify();
                  }}
                  autoComplete="off"
                  className="mt-6 space-y-3"
                >
                  <div className="relative w-full">
                    <input
                      type="text"
                      value={payloadInput}
                      onChange={(e) => setPayloadInput(e.target.value)}
                      placeholder="أدخل رمز التحقق أو الصق الرابط..."
                      autoComplete="off"
                      className="w-full min-h-[46px] pl-4 pr-11 py-3 text-xs sm:text-sm bg-[#F1F6F4] border border-[#E7EEEB] rounded-2xl focus:outline-none focus:border-[#147A77] focus:bg-white transition-all"
                    />
                    <QrCode className="w-5 h-5 text-[#6D898A] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] py-3 bg-[#0C4A4E] hover:bg-[#052F31] text-white rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  >
                    <Search className="w-4 h-4" />
                    <span>التحقق من الوثيقة</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="bg-white rounded-3xl overflow-hidden shadow-xl shadow-[#0C4A4E]/8 border border-[#E7EEEB]">
              <div className="h-1.5 w-full bg-gradient-to-l from-[#0C4A4E] via-[#147A77] to-[#BFE5DF] animate-pulse" />
              <div className="p-8 sm:p-10 flex flex-col items-center text-center">
                <div className="relative w-20 h-20 flex items-center justify-center mb-5">
                  <div className="absolute inset-0 rounded-full border-4 border-[#E6F1EE]" />
                  <Loader2 className="w-10 h-10 text-[#147A77] animate-spin" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#052F31]">
                  جاري التحقق من الوثيقة...
                </h2>
                <p className="text-xs sm:text-sm text-[#6D898A] mt-1.5">
                  يتم مطابقة الاعتماد الرقمي مع السجل المركزي لمنظومة هويتي
                </p>
              </div>
            </div>
          )}

          {/* Valid Official Document State */}
          {!loading && result && result.isValid && (
            <div className="bg-white rounded-3xl overflow-hidden shadow-2xl shadow-[#052F31]/10 border border-emerald-200/90">
              {/* Top Official Sovereign Accent Bar */}
              <div className="h-2 w-full bg-gradient-to-l from-[#052F31] via-[#126B58] to-emerald-500" />

              <div className="relative p-5 sm:p-7 md:p-8 flex flex-col items-center text-center">
                {/* Subtle Radial Glow Behind Seal */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-44 bg-gradient-to-b from-emerald-50/70 via-[#E6F1EE]/30 to-transparent"
                />

                {/* Animated Checkmark Seal */}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center mb-5 mt-1">
                  <span className="absolute inset-1 rounded-full bg-emerald-400/25 animate-verify-ring" />
                  <span className="absolute inset-0 rounded-full bg-emerald-100/80 animate-verify-pop" />
                  <div className="relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-emerald-500 to-[#126B58] shadow-lg shadow-emerald-700/30 flex items-center justify-center animate-verify-pop ring-4 ring-white">
                    <svg
                      viewBox="0 0 36 36"
                      className="w-10 h-10 sm:w-11 sm:h-11 text-white"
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
                <div className="relative animate-verify-fade-up space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#126B58] text-[11px] sm:text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>تحقق رقمي موثّق</span>
                  </span>

                  <h1 className="text-xl sm:text-2xl font-black text-[#052F31] tracking-tight">
                    وثيقة رسمية معتمدة وموثقة
                  </h1>

                  <p className="text-xs sm:text-sm text-[#456A6D] leading-relaxed max-w-sm mx-auto">
                    هذه الوثيقة أصلية وسارية المفعول ومعتمدة رسمياً في السجل المركزي لمنظومة هويتي.
                  </p>
                </div>

                {/* Structured Official Details Grid */}
                <DocumentDetailsGrid result={result} isValid={true} />

                {/* Allow another manual check when not from direct QR link */}
                {!initialPayload && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setResult(null);
                      setPayloadInput("");
                    }}
                    className="mt-5 w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#F1F6F4] hover:bg-[#E6F1EE] text-[#0C4A4E] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>التحقق من وثيقة أخرى</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Invalid / Expired / Canceled / Failed State */}
          {!loading && ((result && !result.isValid) || error) && (
            <div
              className={`bg-white rounded-3xl overflow-hidden shadow-2xl border ${
                isExpiredState
                  ? "shadow-amber-950/10 border-amber-200"
                  : "shadow-rose-950/10 border-rose-200"
              }`}
            >
              {/* Top Warning / Error Accent Bar */}
              <div
                className={`h-2 w-full ${
                  isExpiredState
                    ? "bg-gradient-to-l from-amber-600 via-amber-500 to-orange-400"
                    : "bg-gradient-to-l from-rose-700 via-rose-600 to-rose-500"
                }`}
              />

              <div className="relative p-5 sm:p-7 md:p-8 flex flex-col items-center text-center">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 inset-x-0 h-40 bg-gradient-to-b to-transparent ${
                    isExpiredState ? "from-amber-50/70" : "from-rose-50/70"
                  }`}
                />

                {/* Status Seal */}
                <div className="relative w-24 h-24 flex items-center justify-center mb-5 mt-1">
                  <span
                    className={`absolute inset-0 rounded-full animate-verify-pop ${
                      isExpiredState ? "bg-amber-100" : "bg-rose-100"
                    }`}
                  />
                  <div
                    className={`relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full text-white shadow-lg flex items-center justify-center animate-verify-pop ring-4 ring-white ${
                      isExpiredState
                        ? "bg-gradient-to-br from-amber-500 to-amber-600 shadow-amber-600/25"
                        : "bg-gradient-to-br from-rose-500 to-rose-700 shadow-rose-600/25"
                    }`}
                  >
                    {isExpiredState ? (
                      <AlertTriangle className="w-9 h-9 sm:w-10 sm:h-10" />
                    ) : (
                      <XCircle className="w-9 h-9 sm:w-10 sm:h-10" />
                    )}
                  </div>
                </div>

                {/* Invalid / Expired Title & Translated Message */}
                <div className="relative animate-verify-fade-up space-y-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold border ${
                      isExpiredState
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-rose-50 border-rose-200 text-rose-700"
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {invalidStatusMeta ? invalidStatusMeta.label : "فشل التحقق الرقمي"}
                    </span>
                  </span>

                  <h1
                    className={`text-xl sm:text-2xl font-black tracking-tight ${
                      isExpiredState ? "text-amber-950" : "text-rose-950"
                    }`}
                  >
                    {invalidStatusMeta
                      ? invalidStatusMeta.title
                      : "وثيقة غير صالحة أو غير معتمدة"}
                  </h1>

                  <p
                    className={`text-xs sm:text-sm leading-relaxed max-w-sm mx-auto ${
                      isExpiredState ? "text-amber-800" : "text-rose-700"
                    }`}
                  >
                    {error
                      ? translateBackendError(error)
                      : invalidStatusMeta?.description ||
                        "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي."}
                  </p>
                </div>

                {/* Show document details when backend returned an expired/canceled document record */}
                {result && !result.isValid && (
                  <DocumentDetailsGrid result={result} isValid={false} />
                )}

                {/* Action Buttons */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 w-full">
                  {initialPayload && error && (
                    <button
                      type="button"
                      onClick={() => handleVerify(initialPayload)}
                      className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#0C4A4E] hover:bg-[#052F31] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة المحاولة</span>
                    </button>
                  )}

                  {!initialPayload && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setResult(null);
                      }}
                      className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#F1F6F4] hover:bg-[#E6F1EE] text-[#052F31] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>فحص وثيقة أخرى</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-3xl mx-auto w-full text-center text-[11px] sm:text-xs text-[#6D898A] pt-5 border-t border-[#E7EEEB]/90">
        <p className="font-medium">منظومة هويتي الوطنية الموحدة • الجمهورية اليمنية</p>
      </footer>
    </div>
  );
}
