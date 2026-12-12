"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  Sun,
  Moon,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { BentoCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { useSettings } from "@/context/SettingsContext";
import {
  verificationService,
  DocumentVerificationResultDto,
} from "@/lib/api/verificationService";
import { formatDate, formatDateTime } from "@/lib/utils";
import { translateBackendError } from "@/lib/utils/errorTranslator";

interface VerificationViewProps {
  initialPayload?: string;
}

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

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

  const tileClass = isValid
    ? "v22-glass-subtle !rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 min-w-0 bg-[#F4F8F7]/85 dark:bg-[#07383B]/65 border-[#DCEAE6] dark:border-[#BFE5DF]/14"
    : "v22-glass-subtle !rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 min-w-0 bg-white/75 dark:bg-[#07383B]/55 border-slate-200/80 dark:border-[#BFE5DF]/14";

  const iconTone = isValid
    ? "bg-white dark:bg-[#052F31] text-[#0C4A4E] dark:text-[#BFE5DF] border-[#DDE8E5] dark:border-[#BFE5DF]/20"
    : "bg-white dark:bg-[#052F31] text-slate-600 dark:text-[#BFE5DF]/80 border-slate-200 dark:border-[#BFE5DF]/18";

  return (
    <StaggerGrid className="w-full mt-6 space-y-3 text-right">
      {/* Holder Identity Banner */}
      {result.holderName && (
        <StaggerItem>
          <div
            className={`w-full rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 ${
              isValid
                ? "v22-mint-card !rounded-2xl dark:border-[#BFE5DF]/20"
                : "v22-glass-subtle !rounded-2xl bg-slate-50/90 dark:bg-[#07383B]/60 border-slate-200 dark:border-[#BFE5DF]/15"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                <User className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
                <span>صاحب الوثيقة</span>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isValid
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-[#126B58] dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/60"
                    : statusMeta.tone === "expired"
                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-700/60"
                    : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700/60"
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
            <p className="text-base sm:text-lg font-extrabold text-[#163D42] dark:text-[#F1F6F4] leading-snug break-words">
              {result.holderName}
            </p>
          </div>
        </StaggerItem>
      )}

      {/* Official Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        {/* Document Type */}
        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70 mb-0.5">
                نوع الوثيقة
              </span>
              <span className="block text-xs sm:text-sm font-bold text-[#163D42] dark:text-[#F1F6F4] break-words">
                {documentTypeLabel}
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Document Number */}
        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
            >
              <Hash className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70 mb-0.5">
                رقم الوثيقة
              </span>
              <span
                dir="ltr"
                className="inline-block text-xs sm:text-sm font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF] tracking-wide break-all"
              >
                {result.documentNumber || "—"}
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Issuing Branch */}
        <StaggerItem className="sm:col-span-2">
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
            >
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70 mb-0.5">
                جهة الإصدار
              </span>
              <span className="block text-xs sm:text-sm font-bold text-[#163D42] dark:text-[#F1F6F4] leading-relaxed break-words">
                {result.issuingBranchName || "غير محدد"}
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Issue Date */}
        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
            >
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70 mb-0.5">
                تاريخ الإصدار
              </span>
              <span
                dir="ltr"
                className="inline-block text-xs sm:text-sm font-mono font-bold text-[#163D42] dark:text-[#F1F6F4] tabular-nums"
              >
                {formattedIssueDate}
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Expiry Date */}
        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center shadow-2xs ${iconTone}`}
            >
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70 mb-0.5">
                تاريخ الانتهاء
              </span>
              {formattedExpiryDate && formattedExpiryDate !== "—" ? (
                <span
                  dir="ltr"
                  className={`inline-block text-xs sm:text-sm font-mono font-bold tabular-nums ${
                    !isValid && statusMeta.tone === "expired"
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-[#163D42] dark:text-[#F1F6F4]"
                  }`}
                >
                  {formattedExpiryDate}
                </span>
              ) : (
                <span className="block text-xs sm:text-sm font-bold text-[#147A77] dark:text-[#BFE5DF]">
                  دائمة / غير محدد
                </span>
              )}
            </div>
          </div>
        </StaggerItem>
      </div>

      {/* Verification Timestamp Strip */}
      {formattedTimestamp && formattedTimestamp !== "—" && (
        <StaggerItem>
          <div className="pt-3 mt-1 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/14 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/75 px-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
              <span>وقت التحقق الرقمي</span>
            </span>
            <span
              dir="ltr"
              className="font-mono font-semibold text-[#456A6D] dark:text-[#F1F6F4] tabular-nums"
            >
              {formattedTimestamp}
            </span>
          </div>
        </StaggerItem>
      )}
    </StaggerGrid>
  );
}

export default function VerificationView({ initialPayload }: VerificationViewProps) {
  const { theme, toggleTheme } = useSettings();
  const prefersReduced = useReducedMotion();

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
    <div className="v22-canvas min-h-screen w-full overflow-x-hidden flex flex-col justify-between px-3.5 py-5 sm:p-6 md:p-8 font-arabic">
      {/* Centered Sovereign Header */}
      <header className="max-w-3xl mx-auto w-full flex flex-col items-center justify-center text-center pb-5 border-b border-[#E7EEEB]/90 dark:border-[#BFE5DF]/14 relative">
        <div className="w-full flex items-center justify-between gap-2 sm:justify-center relative">
          <div className="inline-flex items-center gap-3 select-none">
            <HwyatiLogo size={46} showText={false} />
            <div className="flex flex-col text-right">
              <span className="font-bold text-xl text-[#163D42] dark:text-[#F1F6F4] tracking-tight leading-none mb-1 font-arabic">
                هويتي
              </span>
              <span className="text-xs text-[#147A77] dark:text-[#BFE5DF] font-semibold leading-tight font-latin">
                Hawiyati
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
            className="v22-pill-btn !p-2.5 sm:absolute sm:left-0 sm:top-1/2 sm:-translate-y-1/2"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 text-[#0C4A4E]" />
            )}
          </button>
        </div>

        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF] bg-white/80 dark:bg-[#052F31]/80 backdrop-blur-md border border-[#E7EEEB] dark:border-[#BFE5DF]/18 px-3.5 py-1 rounded-full shadow-2xs">
          <ShieldCheck className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
          <span>بوابة التحقق الرقمي للوثائق الرسمية</span>
        </p>
      </header>

      {/* Centered Main Content */}
      <main className="flex-1 flex items-center justify-center w-full py-6 sm:py-8">
        <div className="w-full max-w-lg">
          <AnimatePresence mode="wait">
            {/* Manual search form only when visiting /verify without a QR payload */}
            {showManualForm && (
              <motion.div
                key="manual-form"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: EASE_V22 }}
              >
                <BentoCard variant="glass" className="rounded-3xl overflow-hidden shadow-2xl">
                  {/* Deep Petrol Hero Header */}
                  <div className="v22-hero-card rounded-none p-6 sm:p-8 text-center">
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                      className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] mb-4 shadow-lg backdrop-blur-md"
                    >
                      <ShieldCheck className="w-8 h-8" />
                    </motion.div>
                    <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                      التحقق من الوثائق الرسمية
                    </h1>
                    <p className="text-xs sm:text-sm text-[#BFE5DF]/85 mt-2 leading-relaxed max-w-sm mx-auto">
                      امسح رمز الاستجابة السريعة (QR) على الوثيقة أو أدخل رمز التحقق للتحقق الفوري من اعتمادها وسريانها.
                    </p>
                  </div>

                  {/* Frosted Glass Input Body */}
                  <div className="p-5 sm:p-8">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleVerify();
                      }}
                      autoComplete="off"
                      className="space-y-3.5"
                    >
                      <div className="relative w-full">
                        <input
                          type="text"
                          value={payloadInput}
                          onChange={(e) => setPayloadInput(e.target.value)}
                          placeholder="أدخل رمز التحقق أو الصق الرابط..."
                          autoComplete="off"
                          className="w-full min-h-[48px] ps-4 pe-11 py-3 text-xs sm:text-sm bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-2xl text-[#163D42] dark:text-[#F1F6F4] placeholder-[#6D898A]/70 dark:placeholder-[#93B4B1]/65 focus:outline-none focus:border-[#147A77] focus:ring-2 focus:ring-[#178A86]/20 transition-all"
                        />
                        <QrCode className="w-5 h-5 text-[#6D898A] dark:text-[#BFE5DF]/70 absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <button
                        type="submit"
                        className="v22-coral-btn w-full min-h-[48px] !py-3.5 !text-xs sm:!text-sm"
                      >
                        <Search className="w-4 h-4" />
                        <span>التحقق من الوثيقة</span>
                      </button>
                    </form>
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {/* Loading State */}
            {loading && (
              <motion.div
                key="loading-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.22 }}
              >
                <BentoCard variant="glass" className="rounded-3xl overflow-hidden shadow-2xl">
                  <div className="h-1.5 w-full bg-gradient-to-l from-[#0C4A4E] via-[#178A86] to-[#F97316] animate-pulse" />
                  <div className="p-8 sm:p-11 flex flex-col items-center text-center">
                    <div className="relative w-22 h-22 flex items-center justify-center mb-5">
                      <span className="absolute inset-0 rounded-full border-4 border-[#E6F1EE] dark:border-[#BFE5DF]/15" />
                      <span className="absolute inset-2 rounded-full bg-[#178A86]/10 animate-ping" />
                      <Loader2 className="w-10 h-10 text-[#147A77] dark:text-[#BFE5DF] animate-spin relative z-10" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#163D42] dark:text-[#F1F6F4]">
                      جاري التحقق من الوثيقة...
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6D898A] dark:text-[#BFE5DF]/75 mt-1.5">
                      يتم مطابقة الاعتماد الرقمي مع السجل المركزي لمنظومة هويتي
                    </p>
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {/* Valid Official Document State */}
            {!loading && result && result.isValid && (
              <motion.div
                key="valid-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_V22 }}
              >
                <BentoCard
                  variant="glass"
                  className="rounded-3xl overflow-hidden shadow-2xl border-emerald-200/80 dark:border-emerald-500/30"
                >
                  {/* Deep Petrol Hero Header with Glowing Verified Seal */}
                  <div className="v22-hero-card rounded-none px-5 py-7 sm:p-8 flex flex-col items-center text-center relative">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(16,185,129,0.28),transparent_62%)]"
                    />

                    {/* Animated Checkmark Seal */}
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 280, damping: 20 }}
                      className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center mb-5 mt-1"
                    >
                      <span className="absolute inset-1 rounded-full bg-emerald-400/30 animate-verify-ring" />
                      <span className="absolute inset-0 rounded-full bg-emerald-400/15 animate-verify-pop" />
                      <div className="relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-[#126B58] shadow-xl shadow-emerald-950/50 flex items-center justify-center animate-verify-pop ring-4 ring-[#BFE5DF]/35">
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
                    </motion.div>

                    {/* Official Certification Title */}
                    <div className="relative animate-verify-fade-up space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-200 text-[11px] sm:text-xs font-bold backdrop-blur-sm">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>تحقق رقمي موثّق</span>
                      </span>

                      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        وثيقة رسمية معتمدة وموثقة
                      </h1>

                      <p className="text-xs sm:text-sm text-[#BFE5DF]/90 leading-relaxed max-w-sm mx-auto">
                        هذه الوثيقة أصلية وسارية المفعول ومعتمدة رسمياً في السجل المركزي لمنظومة هويتي.
                      </p>
                    </div>
                  </div>

                  {/* Frosted Glass Details Body */}
                  <div className="p-5 sm:p-7 md:p-8 flex flex-col items-center">
                    <div className="w-full -mt-4">
                      <DocumentDetailsGrid result={result} isValid={true} />
                    </div>

                    {/* Allow another manual check when not from direct QR link */}
                    {!initialPayload && (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setResult(null);
                          setPayloadInput("");
                        }}
                        className="v22-pill-btn mt-6 w-full sm:w-auto min-h-[42px] !px-6 !py-2.5 !text-xs font-bold"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>التحقق من وثيقة أخرى</span>
                      </button>
                    )}
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {/* Invalid / Expired / Canceled / Failed State */}
            {!loading && ((result && !result.isValid) || error) && (
              <motion.div
                key="invalid-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_V22 }}
              >
                <BentoCard
                  variant="glass"
                  className={`rounded-3xl overflow-hidden shadow-2xl border ${
                    isExpiredState
                      ? "border-amber-300/80 dark:border-amber-500/35"
                      : "border-rose-300/80 dark:border-rose-500/35"
                  }`}
                >
                  {/* Deep Petrol Hero Header with Glowing Warning / Error Seal */}
                  <div className="v22-hero-card rounded-none px-5 py-7 sm:p-8 flex flex-col items-center text-center relative">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 ${
                        isExpiredState
                          ? "bg-[radial-gradient(circle_at_50%_28%,rgba(245,158,11,0.28),transparent_62%)]"
                          : "bg-[radial-gradient(circle_at_50%_28%,rgba(244,63,94,0.28),transparent_62%)]"
                      }`}
                    />

                    {/* Status Seal */}
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 280, damping: 22 }}
                      className="relative w-24 h-24 flex items-center justify-center mb-5 mt-1"
                    >
                      <span
                        className={`absolute inset-1 rounded-full animate-verify-ring ${
                          isExpiredState ? "bg-amber-400/25" : "bg-rose-400/25"
                        }`}
                      />
                      <span
                        className={`absolute inset-0 rounded-full animate-verify-pop ${
                          isExpiredState ? "bg-amber-400/15" : "bg-rose-400/15"
                        }`}
                      />
                      <div
                        className={`relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full text-white shadow-xl flex items-center justify-center animate-verify-pop ring-4 ${
                          isExpiredState
                            ? "bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-950/40 ring-amber-200/35"
                            : "bg-gradient-to-br from-rose-500 to-rose-700 shadow-rose-950/40 ring-rose-200/35"
                        }`}
                      >
                        {isExpiredState ? (
                          <AlertTriangle className="w-9 h-9 sm:w-10 sm:h-10" />
                        ) : (
                          <XCircle className="w-9 h-9 sm:w-10 sm:h-10" />
                        )}
                      </div>
                    </motion.div>

                    {/* Invalid / Expired Title & Translated Message */}
                    <div className="relative animate-verify-fade-up space-y-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold border backdrop-blur-sm ${
                          isExpiredState
                            ? "bg-amber-500/20 border-amber-300/35 text-amber-200"
                            : "bg-rose-500/20 border-rose-300/35 text-rose-200"
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {invalidStatusMeta ? invalidStatusMeta.label : "فشل التحقق الرقمي"}
                        </span>
                      </span>

                      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        {invalidStatusMeta
                          ? invalidStatusMeta.title
                          : "وثيقة غير صالحة أو غير معتمدة"}
                      </h1>

                      <p
                        className={`text-xs sm:text-sm leading-relaxed max-w-sm mx-auto ${
                          isExpiredState ? "text-amber-100/90" : "text-rose-100/90"
                        }`}
                      >
                        {error
                          ? translateBackendError(error)
                          : invalidStatusMeta?.description ||
                            "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي."}
                      </p>
                    </div>
                  </div>

                  {/* Frosted Glass Body */}
                  <div className="p-5 sm:p-7 md:p-8 flex flex-col items-center text-center">
                    {/* Show document details when backend returned an expired/canceled document record */}
                    {result && !result.isValid && (
                      <div className="w-full -mt-4">
                        <DocumentDetailsGrid result={result} isValid={false} />
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 w-full">
                      {initialPayload && error && (
                        <button
                          type="button"
                          onClick={() => handleVerify(initialPayload)}
                          className="v22-coral-btn min-h-[42px] !px-6 !py-2.5 !text-xs"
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
                          className="v22-pill-btn min-h-[42px] !px-6 !py-2.5 !text-xs font-bold"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>فحص وثيقة أخرى</span>
                        </button>
                      )}
                    </div>
                  </div>
                </BentoCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-3xl mx-auto w-full text-center text-[11px] sm:text-xs text-[#6D898A] dark:text-[#93B4B1] pt-5 border-t border-[#E7EEEB]/90 dark:border-[#BFE5DF]/14">
        <p className="font-medium">منظومة هويتي الوطنية الموحدة • الجمهورية اليمنية</p>
      </footer>
    </div>
  );
}
