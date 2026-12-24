"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Calendar,
  FileSpreadsheet,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { HospitalDashboardMetrics } from "@/types/hospitals";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";
import { ServiceIconTile, HW_ICON_ROW } from "@/components/ui";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function HospitalReportsPage() {
  const [metrics, setMetrics] = useState<HospitalDashboardMetrics | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const reportingPeriod = useMemo(
    () =>
      new Intl.DateTimeFormat("ar-u-ca-gregory", {
        numberingSystem: "latn",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    []
  );

  useEffect(() => {
    async function load() {
      try {
        const data = await hospitalService.getDashboardMetrics();
        setMetrics(data);
      } catch (err) {
        if (err instanceof ServiceUnavailableError) {
          setIsUnavailable(true);
        } else {
          console.error("Error loading hospital metrics:", err);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleExport = (type: "pdf" | "excel") => {
    if (type === "pdf") {
      window.print();
      return;
    }
    if (!metrics) return;

    const reportDate = formatDate(new Date());
    const rows: [string, string | number][] = [
      ["المؤشر", "القيمة"],
      ["تاريخ التقرير", reportDate],
      ["الوقائع الحيوية المسجلة", metrics.registeredVitalEventsCount ?? 0],
      ["الكادر الطبي المصرح له", metrics.activeDoctorsCount ?? 0],
      ["إجمالي الكادر المصرح له", metrics.totalAuthorizedStaff ?? 0],
      ["المواليد الموثقون (شهري)", metrics.monthlyBirthsCount ?? 0],
      ["إخطارات الوفاة الرسمية (شهري)", metrics.monthlyDeathsCount ?? 0],
      ["المرضى المنومون حالياً", metrics.activeInpatients ?? 0],
      ["نسبة إشغال العناية المركزة (%)", metrics.icuOccupancyPercentage ?? 0],
      ["سجلات الوصول للسجل الطبي", metrics.accessLogsCount ?? 0],
    ];
    const csvContent =
      "\uFEFF" +
      rows
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hospital-report-${reportDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportFeedback(`تم تنزيل ملف التقرير (hospital-report-${reportDate}.csv).`);
    setTimeout(() => setExportFeedback(null), 4000);
  };

  const chartItems: CapsuleBarItem[] = useMemo(() => {
    return [
      {
        label: "الوقائع",
        value: metrics?.registeredVitalEventsCount ?? 0,
        accent: "teal",
        hint: "الأحداث المسجلة",
      },
      {
        label: "المواليد",
        value: metrics?.monthlyBirthsCount ?? 0,
        accent: "mint",
        hint: "مواليد الشهر",
      },
      {
        label: "الوفيات",
        value: metrics?.monthlyDeathsCount ?? 0,
        accent: "coral",
        hint: "إخطارات الوفاة",
      },
      {
        label: "الأطباء",
        value: metrics?.activeDoctorsCount ?? 0,
        accent: "teal",
        hint: "الكادر النشط",
      },
      {
        label: "المنومون",
        value: metrics?.activeInpatients ?? 0,
        accent: "mint",
        hint: "نسبة العناية",
      },
      {
        label: "التدقيق",
        value: metrics?.accessLogsCount ?? 0,
        accent: "teal",
        hint: "سجلات الوصول",
      },
    ];
  }, [metrics]);

  return (
    <div className="space-y-6 pb-4">
      <AnimatePresence>
        {exportFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className="p-4 rounded-xl bg-[#126B58] dark:bg-[#20C373]/18 text-white dark:text-[#20C373] border border-[#126B58]/40 dark:border-[#20C373]/30 text-xs flex items-center gap-2 font-bold"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 mb-2.5 text-[#E6F1EE] dark:text-[#F4F7F7] text-xs font-bold tabular-nums">
              <span className="hw-gold-dot" />
              <BarChart3 className="w-3.5 h-3.5 text-[#D9B462]" />
              <span>الإحصاء السريري والوقائع الحيوية • فترة التقرير: {reportingPeriod}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              التقارير والمؤشرات الصحية
            </h1>
            <p className="text-[#BFE5DF]/80 dark:text-[#8E9B9D] text-xs md:text-sm mt-1">
              إحصائيات السجلات الطبية ومعدلات المواليد والوفيات والكوادر والإشغال السريري
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
            <button
              onClick={() => handleExport("excel")}
              disabled={loading || isUnavailable || !metrics}
              className="px-4 py-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#BFE5DF]" />
              <span>تصدير CSV</span>
            </button>
            <button onClick={() => handleExport("pdf")} className="hw-coral-btn text-xs">
              <Printer className="w-4 h-4" />
              <span>طباعة التقرير</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <AnimatePresence>
        {isUnavailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl p-5 border-[var(--gold-border)] bg-[var(--gold-soft)] flex items-start gap-4">
              <ServiceIconTile icon={AlertCircle} tone="gold" size="md" />
              <div>
                <h3 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                  خدمة التقارير غير متاحة حالياً
                </h3>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1 leading-relaxed">
                  بيانات التقارير غير متاحة حالياً.
                </p>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="rounded-xl p-5 md:p-6 h-full flex flex-col justify-between overflow-hidden"
          >
            <div>
              <span className="hw-gold-accent-line mb-3" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold">
                  الوقائع الحيوية المسجلة
                </span>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>المؤشر الرئيسي</span>
                </span>
              </div>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] font-numbers tabular-nums mt-2">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.registeredVitalEventsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
              إجمالي الأحداث المسجلة رسمياً
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold">
              الكادر الطبي المصرح له
            </span>
            <div className="text-2xl font-bold text-[#126B58] dark:text-[#20C373] font-numbers tabular-nums mt-2">
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.activeDoctorsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
              أطباء وكوادر نشطة بالخدمة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold">
              المواليد الموثقون
            </span>
            <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] font-numbers tabular-nums mt-2">
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.monthlyBirthsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
              تم إصدار قيودهم إلكترونياً
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold">
              إخطارات الوفاة الرسمية
            </span>
            <div className="text-2xl font-bold text-[#C8433E] dark:text-[#FF5A52] font-numbers tabular-nums mt-2">
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.monthlyDeathsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
              مستكملة التقرير الطبي والشرعي
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="hw-coral-chip mb-2">
                  <BarChart3 className={`w-3 h-3 ${HW_ICON_ROW}`} />
                  ملخص المؤشرات
                </span>
                <h2 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                  توزيع الإحصائيات السريرية والوقائع الحيوية
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                  توزيع الوقائع الحيوية والكوادر والمنومين وسجلات التدقيق
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7] px-2.5 py-1 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08]">
                <Calendar className={`w-3.5 h-3.5 text-[#456A6D] ${HW_ICON_ROW}`} />
                <span dir="ltr">{formatDate(new Date())}</span>
              </span>
            </div>

            <div className="mt-4">
              {loading ? (
                <div className="h-[220px] flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                </div>
              ) : (
                <CapsuleBarChart items={chartItems} height={195} />
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex justify-between items-center text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
            <span>
              {isUnavailable
                ? "بيانات التقارير غير متاحة حالياً"
                : "تحديث تلقائي لمؤشرات المستشفى"}
            </span>
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-5 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
            <ServiceIconTile icon={BarChart3} tone="teal" size="sm" />
            <div>
              <h2 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7] mb-0.5">
                مؤشرات الجاهزية والرقابة الصحية
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                ملخص الإشغال السريري، الكوادر المصرح لها، وتدقيق الوصول
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="hw-glass-subtle p-4 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  نسبة إشغال العناية المركزة
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5">
                  المنومون حالياً:{" "}
                  <span className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    {isUnavailable ? "—" : metrics?.activeInpatients ?? 0}
                  </span>
                </div>
              </div>
              <div className="text-xl font-black font-mono tabular-nums text-[#C8433E] dark:text-[#FF5A52]">
                {loading || isUnavailable ? "—" : `${metrics?.icuOccupancyPercentage ?? 0}%`}
              </div>
            </div>

            <div className="hw-glass-subtle p-4 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  عمليات الوصول للسجل الطبي الموحد
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5">
                  تدقيق مركزي مسجل
                </div>
              </div>
              <div className="text-xl font-black font-numbers tabular-nums text-[#163D42] dark:text-[#F4F7F7]">
                {loading || isUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.accessLogsCount ?? 0} />
                )}
              </div>
            </div>

            <div className="hw-glass-subtle p-4 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  إجمالي الكادر المصرح له
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5">
                  أطباء وكوادر طبية مسجلة
                </div>
              </div>
              <div className="text-xl font-black font-numbers tabular-nums text-[#126B58] dark:text-[#20C373]">
                {loading || isUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.totalAuthorizedStaff ?? 0} />
                )}
              </div>
            </div>
          </div>
        </BentoCard>
      </div>
    </div>
  );
}
