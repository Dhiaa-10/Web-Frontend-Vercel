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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  nationalidcard: "بطاقة شخصية",
  nationalid: "بطاقة شخصية",
  passport: "جواز سفر إلكتروني",
  familycard: "بطاقة عائلية",
  familyrecord: "بطاقة عائلية",
  family: "بطاقة عائلية",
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
    title: "وثيقة رسمية سارية",
    description:
      "الوثيقة معتمدة وسارية المفعول في السجل المركزي لمنظومة هويتي.",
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
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    setPhotoError(false);
  }, [result.holderPhotoUrl]);

  const documentTypeLabel = getDocumentTypeLabel(result.documentType);
  const formattedIssueDate = result.issueDate ? formatDate(result.issueDate) : "—";
  const hasExpiryDate = Boolean(result.expiryDate);
  const formattedExpiryDate = hasExpiryDate ? formatDate(result.expiryDate) : null;
  const formattedTimestamp = result.verificationTimestamp
    ? formatDateTime(result.verificationTimestamp)
    : null;
  const statusMeta = getStatusMeta(result.status);
  const showPhoto = Boolean(result.holderPhotoUrl) && !photoError;

  const tileClass =
    "hw-glass-subtle !rounded-xl p-3.5 sm:p-4 flex items-start gap-3 min-w-0 bg-[#F0F5F4]/60 dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08]";

  const iconTone = isValid
    ? "bg-white dark:bg-[#283336] text-[#0C4A4E] dark:text-white border-[#E2EAE7] dark:border-white/[0.08]"
    : "bg-white dark:bg-[#283336] text-[#456A6D] dark:text-white border-[#E2EAE7] dark:border-white/[0.08]";

  return (
    <StaggerGrid className="w-full mt-6 space-y-3 text-right">
      {(result.holderName || result.holderPhotoUrl) && (
        <StaggerItem>
          <div
            className={`w-full rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 ${
              isValid
                ? "hw-mint-card !rounded-xl"
                : "hw-glass-subtle !rounded-xl bg-[#F0F5F4]/60 dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08]"
            }`}
          >
            <div className="flex items-center gap-3.5 sm:gap-4">
              {showPhoto ? (
                <img
                  src={result.holderPhotoUrl!}
                  alt={result.holderName || "صورة صاحب الوثيقة"}
                  onError={() => setPhotoError(true)}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border border-[#E2EAE7] dark:border-white/[0.08] shrink-0 bg-white dark:bg-[#192022]"
                />
              ) : (
                <div
                  aria-label="صورة صاحب الوثيقة غير متوفرة"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl border border-[#E2EAE7] dark:border-white/[0.08] shrink-0 bg-white dark:bg-[#192022] flex items-center justify-center text-[#147A77] dark:text-white"
                >
                  <User className="w-9 h-9 sm:w-10 sm:h-10 opacity-80" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                    <User className="w-3.5 h-3.5 text-[#147A77] dark:text-white shrink-0" />
                    <span>صاحب الوثيقة</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      isValid
                        ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25"
                        : statusMeta.tone === "expired"
                        ? "bg-[#FFF3D8]/75 dark:bg-[#D9B462]/12 text-[#9A762D] dark:text-[#D9B462] border-[#C29B48]/25 dark:border-[#D9B462]/25"
                        : "bg-[#FFF0E7] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/20 dark:border-[#FF5A52]/25"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isValid
                          ? "bg-[#126B58] dark:bg-[#20C373]"
                          : statusMeta.tone === "expired"
                          ? "bg-[#C29B48] dark:bg-[#D9B462]"
                          : "bg-[#C8433E] dark:bg-[#FF5A52]"
                      }`}
                    />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>
                <p className="text-base sm:text-lg font-extrabold text-[#163D42] dark:text-[#F4F7F7] leading-snug break-words">
                  {result.holderName || "غير محدد"}
                </p>
              </div>
            </div>
          </div>
        </StaggerItem>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${iconTone}`}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] mb-0.5">
                نوع الوثيقة
              </span>
              <span className="block text-xs sm:text-sm font-bold text-[#163D42] dark:text-[#F4F7F7] break-words">
                {documentTypeLabel}
              </span>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${iconTone}`}
            >
              <Hash className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] mb-0.5">
                رقم الوثيقة
              </span>
              <span
                dir="ltr"
                className="inline-block text-xs sm:text-sm font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7] tracking-wide break-all"
              >
                {result.documentNumber || "—"}
              </span>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem className="sm:col-span-2">
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${iconTone}`}
            >
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] mb-0.5">
                جهة الإصدار
              </span>
              <span className="block text-xs sm:text-sm font-bold text-[#163D42] dark:text-[#F4F7F7] leading-relaxed break-words">
                {result.issuingBranchName || "غير محدد"}
              </span>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${iconTone}`}
            >
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] mb-0.5">
                تاريخ الإصدار
              </span>
              <span
                dir="ltr"
                className="inline-block text-xs sm:text-sm font-mono font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums"
              >
                {formattedIssueDate}
              </span>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className={tileClass}>
            <div
              className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${iconTone}`}
            >
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] mb-0.5">
                تاريخ الانتهاء
              </span>
              {formattedExpiryDate && formattedExpiryDate !== "—" ? (
                <span
                  dir="ltr"
                  className={`inline-block text-xs sm:text-sm font-mono font-bold tabular-nums ${
                    !isValid && statusMeta.tone === "expired"
                      ? "text-[#9A762D] dark:text-[#D9B462]"
                      : "text-[#163D42] dark:text-[#F4F7F7]"
                  }`}
                >
                  {formattedExpiryDate}
                </span>
              ) : (
                <span className="block text-xs sm:text-sm font-bold text-[#147A77] dark:text-[#20C373]">
                  دائمة / غير محدد
                </span>
              )}
            </div>
          </div>
        </StaggerItem>
      </div>

      {formattedTimestamp && formattedTimestamp !== "—" && (
        <StaggerItem>
          <div className="pt-3 mt-1 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D898A] dark:text-[#8E9B9D] px-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#147A77] dark:text-white shrink-0" />
              <span>وقت التحقق الرقمي</span>
            </span>
            <span
              dir="ltr"
              className="font-mono font-semibold text-[#456A6D] dark:text-[#F4F7F7] tabular-nums"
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
      setLoading(false);
      setResult(null);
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
      setPayloadInput(initialPayload);
      handleVerify(initialPayload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPayload]);

  const showManualForm = !initialPayload && !loading && !result && !error;
  const invalidStatusMeta = result && !result.isValid ? getStatusMeta(result.status) : null;
  const isExpiredState = invalidStatusMeta?.tone === "expired";

  return (
    <div className="hw-canvas min-h-screen w-full overflow-x-hidden flex flex-col justify-between px-3.5 py-5 sm:p-6 md:p-8 font-arabic">
      <header className="max-w-3xl mx-auto w-full flex flex-col items-center justify-center text-center pb-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 relative">
        <div className="w-full flex items-center justify-between gap-2 sm:justify-center relative">
          <div className="inline-flex items-center gap-3 select-none">
            <HwyatiLogo size={46} showText={false} />
            <div className="flex flex-col text-right">
              <span className="font-bold text-xl text-[#163D42] dark:text-[#F4F7F7] tracking-tight leading-none mb-1 font-arabic">
                هويتي
              </span>
              <span className="text-xs text-[#147A77] dark:text-[#8E9B9D] font-semibold leading-tight font-latin">
                Hawiyati
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
            className="hw-pill-btn !p-2.5 sm:absolute sm:left-0 sm:top-1/2 sm:-translate-y-1/2"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-[#D9B462]" />
            ) : (
              <Moon className="w-4 h-4 text-[#2C2C2E]" />
            )}
          </button>
        </div>

        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D] bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] px-3.5 py-1 rounded-lg">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
          <span>بوابة التحقق الرقمي للوثائق الرسمية</span>
        </p>
      </header>

      <main className="flex-1 flex items-center justify-center w-full py-6 sm:py-8">
        <div className="w-full max-w-lg">
          <AnimatePresence mode="wait">
            {showManualForm && (
              <motion.div
                key="manual-form"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: EASE_SMOOTH }}
              >
                <BentoCard variant="glass" goldAccent className="rounded-xl overflow-hidden">
                  <div className="hw-hero-card rounded-none p-6 sm:p-8 text-center">
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                      className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-white/10 dark:bg-[#212A2D] border border-white/15 dark:border-[#D9B462]/30 text-[#BFE5DF] dark:text-[#D9B462] mb-4"
                    >
                      <ShieldCheck className="w-7 h-7" />
                    </motion.div>
                    <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                      التحقق من الوثائق الرسمية
                    </h1>
                    <p className="text-xs sm:text-sm text-[#BFE5DF]/85 dark:text-[#8E9B9D] mt-2 leading-relaxed max-w-sm mx-auto">
                      أدخل رمز التحقق المطبوع على الوثيقة للتحقق من صحتها.
                    </p>
                  </div>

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
                          placeholder="رمز التحقق أو رابط الوثيقة"
                          autoComplete="off"
                          className="hw-filter-input min-h-[48px] !ps-4 !pe-11 !py-3 text-xs sm:text-sm"
                        />
                        <QrCode className="w-5 h-5 text-[#2C2C2E]/70 dark:text-white/75 absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <button
                        type="submit"
                        className="hw-coral-btn w-full min-h-[48px] !py-3.5 !text-xs sm:!text-sm"
                      >
                        <Search className="w-4 h-4" />
                        <span>التحقق من الوثيقة</span>
                      </button>
                    </form>
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {loading && (
              <motion.div
                key="loading-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.22 }}
              >
                <BentoCard variant="glass" className="rounded-xl overflow-hidden">
                  <div className="h-1 w-full bg-[#147A77] dark:bg-[#178A86] animate-pulse" />
                  <div className="p-8 sm:p-11 flex flex-col items-center text-center">
                    <div className="relative w-22 h-22 flex items-center justify-center mb-5">
                      <span className="absolute inset-0 rounded-full border-4 border-[#F0F5F4] dark:border-[#212A2D]" />
                      <span className="absolute inset-2 rounded-full bg-[#178A86]/10 animate-ping" />
                      <Loader2 className="w-10 h-10 text-[#147A77] dark:text-[#178A86] animate-spin relative z-10" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      جاري التحقق من الوثيقة...
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6D898A] dark:text-[#8E9B9D] mt-1.5">
                      جارٍ مطابقة بيانات الوثيقة مع السجل المركزي
                    </p>
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {!loading && result && result.isValid && (
              <motion.div
                key="valid-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_SMOOTH }}
              >
                <BentoCard
                  variant="glass"
                  goldAccent
                  className="rounded-xl overflow-hidden border-[#126B58]/25 dark:border-[#20C373]/25"
                >
                  <div className="hw-hero-card rounded-none px-5 py-7 sm:p-8 flex flex-col items-center text-center relative">
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 280, damping: 20 }}
                      className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center mb-5 mt-1"
                    >
                      <span className="absolute inset-1 rounded-full bg-[#20C373]/25 animate-verify-ring" />
                      <span className="absolute inset-0 rounded-full bg-[#20C373]/15 animate-verify-pop" />
                      <div className="relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full bg-[#126B58] dark:bg-[#20C373] flex items-center justify-center animate-verify-pop ring-4 ring-[#20C373]/25">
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

                    <div className="relative animate-verify-fade-up space-y-2">
                      <span className="hw-gold-badge !px-3.5 !py-1 !text-[11px] sm:!text-xs">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>تحقق رقمي موثّق</span>
                      </span>

                      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        {DOCUMENT_STATUS_META.active.title}
                      </h1>

                      <p className="text-xs sm:text-sm text-[#BFE5DF]/90 dark:text-[#8E9B9D] leading-relaxed max-w-sm mx-auto">
                        {DOCUMENT_STATUS_META.active.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 sm:p-7 md:p-8 flex flex-col items-center">
                    <div className="w-full -mt-4">
                      <DocumentDetailsGrid result={result} isValid={true} />
                    </div>

                    {!initialPayload && (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setResult(null);
                          setPayloadInput("");
                        }}
                        className="hw-pill-btn mt-6 w-full sm:w-auto min-h-[42px] !px-6 !py-2.5 !text-xs font-bold"
                      >
                        <Search className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                        <span>التحقق من وثيقة أخرى</span>
                      </button>
                    )}
                  </div>
                </BentoCard>
              </motion.div>
            )}

            {!loading && ((result && !result.isValid) || error) && (
              <motion.div
                key="invalid-state"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_SMOOTH }}
              >
                <BentoCard
                  variant="glass"
                  className={`rounded-xl overflow-hidden border ${
                    isExpiredState
                      ? "border-[#C29B48]/40 dark:border-[#D9B462]/35"
                      : "border-[#C8433E]/35 dark:border-[#FF5A52]/30"
                  }`}
                >
                  <div className="hw-hero-card rounded-none px-5 py-7 sm:p-8 flex flex-col items-center text-center relative">
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 280, damping: 22 }}
                      className="relative w-24 h-24 flex items-center justify-center mb-5 mt-1"
                    >
                      <span
                        className={`absolute inset-1 rounded-full animate-verify-ring ${
                          isExpiredState ? "bg-[#D9B462]/25" : "bg-[#FF5A52]/25"
                        }`}
                      />
                      <span
                        className={`absolute inset-0 rounded-full animate-verify-pop ${
                          isExpiredState ? "bg-[#D9B462]/15" : "bg-[#FF5A52]/15"
                        }`}
                      />
                      <div
                        className={`relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full text-white flex items-center justify-center animate-verify-pop ring-4 ${
                          isExpiredState
                            ? "bg-[#C29B48] dark:bg-[#D9B462] dark:text-[#121718] ring-[#D9B462]/30"
                            : "bg-[#C8433E] dark:bg-[#FF5A52] ring-[#FF5A52]/30"
                        }`}
                      >
                        {isExpiredState ? (
                          <AlertTriangle className="w-9 h-9 sm:w-10 sm:h-10" />
                        ) : (
                          <XCircle className="w-9 h-9 sm:w-10 sm:h-10" />
                        )}
                      </div>
                    </motion.div>

                    <div className="relative animate-verify-fade-up space-y-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold border ${
                          isExpiredState
                            ? "bg-[#D9B462]/15 border-[#D9B462]/35 text-[#D9B462]"
                            : "bg-[#FF5A52]/15 border-[#FF5A52]/35 text-[#FF5A52]"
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
                          isExpiredState ? "text-[#FBE88F]/90 dark:text-[#D9B462]" : "text-white/80 dark:text-[#8E9B9D]"
                        }`}
                      >
                        {error
                          ? translateBackendError(error)
                          : invalidStatusMeta?.description ||
                            "هذه الوثيقة منتهية الصلاحية أو غير نشطة في السجل الرسمي."}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 sm:p-7 md:p-8 flex flex-col items-center text-center">
                    {result && !result.isValid && (
                      <div className="w-full -mt-4">
                        <DocumentDetailsGrid result={result} isValid={false} />
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 w-full">
                      {initialPayload && error && (
                        <button
                          type="button"
                          onClick={() => handleVerify(initialPayload)}
                          className="hw-coral-btn min-h-[42px] !px-6 !py-2.5 !text-xs"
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
                          className="hw-pill-btn min-h-[42px] !px-6 !py-2.5 !text-xs font-bold"
                        >
                          <Search className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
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

      <footer className="max-w-3xl mx-auto w-full text-center text-[11px] sm:text-xs text-[#6D898A] dark:text-[#8E9B9D] pt-5 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
        <p className="font-medium">منظومة هويتي الوطنية الموحدة • الجمهورية اليمنية</p>
      </footer>
    </div>
  );
}
