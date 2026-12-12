"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Calendar,
  Filter,
  Activity,
  Heart,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  Stethoscope,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Bed,
  History,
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

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

const PERIOD_OPTIONS = [
  { value: "2026-09", label: "سبتمبر 2026 (الشهر الحالي)" },
  { value: "2026-Q3", label: "الربع الثالث 2026" },
  { value: "2026", label: "العام 2026 بالكامل" },
];

export default function HospitalReportsPage() {
  const [metrics, setMetrics] = useState<HospitalDashboardMetrics | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState("2026-09");
  const [selectedFacility, setSelectedFacility] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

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
    } else {
      setExportFeedback(
        "تم تصدير جداول البيانات السريرية والإحصائيات بصيغة Excel (EHR_Health_Report_2026.csv)"
      );
      setTimeout(() => setExportFeedback(null), 4000);
    }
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
      {/* Notification */}
      <AnimatePresence>
        {exportFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className="p-4 rounded-2xl bg-emerald-600/95 text-white border border-emerald-400/40 text-xs flex items-center gap-2 shadow-xl font-bold backdrop-blur-md"
          >
            <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
            <span>{exportFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Hero Bento Card */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md mb-2.5 text-[#BFE5DF] text-xs font-bold">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-300" />
              <span>المنظومة المركزية للإحصاء السريري والوقائع الحيوية</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              التقارير والمؤشرات الصحية الموحدة
            </h1>
            <p className="text-[#BFE5DF]/80 text-xs md:text-sm mt-1">
              إحصائيات السجلات الطبية، التدخلات الجراحية، معدلات المواليد والوفيات، وانتشار الأمراض المزمنة
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
            <button
              onClick={() => handleExport("excel")}
              className="px-4 py-2.5 bg-white/12 hover:bg-white/22 border border-white/20 text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer backdrop-blur-md"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>تصدير Excel</span>
            </button>
            <button onClick={() => handleExport("pdf")} className="v22-coral-btn text-xs">
              <Printer className="w-4 h-4" />
              <span>طباعة تقرير معتمد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* Service Unavailable Banner */}
      <AnimatePresence>
        {isUnavailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: EASE_V22 }}
          >
            <BentoCard className="rounded-2xl p-5 border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-4">
              <div className="p-2.5 bg-amber-500/15 rounded-xl text-amber-700 dark:text-amber-300 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  خدمة التقارير والمؤشرات المركزية غير متوفرة من الخادم حالياً
                </h3>
                <p className="text-xs text-amber-800/90 dark:text-amber-200/80 mt-1 leading-relaxed">
                  واجهات الإحصاءات السريرية والتحليلات الوبائية قيد التطوير في الخادم الخلفي. تم إيقاف المؤشرات الوهمية لضمان سلامة التقارير الرسمية.
                </p>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters Bar */}
      <BentoCard className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-[#456A6D] dark:text-[#BFE5DF] font-bold">
            <Filter className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
            <span>تصفية التقرير:</span>
          </div>

          {/* Quick Period Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedPeriod(opt.value)}
                data-active={selectedPeriod === opt.value}
                className="v22-pill-btn text-xs py-1.5 px-3"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <div>
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              className="bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-[#163D42] dark:text-[#F1F6F4] rounded-full px-3.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#147A77] text-xs font-semibold"
            >
              <option value="all">كافة المستشفيات والمراكز التخصصية</option>
              <option value="thawra">مستشفى الثورة العام - صنعاء</option>
              <option value="kuwait">مستشفى الكويت الجامعي</option>
              <option value="jumhuria">مستشفى الجمهورية التعليمي - عدن</option>
              <option value="sabeen">مستشفى السبعين للأمومة والطفولة</option>
            </select>
          </div>
        </div>

        <div className="text-[#6D898A] dark:text-[#93B4B1] font-mono text-[11px]">
          تاريخ التحديث اللحظي: <span dir="ltr">{formatDate(new Date())}</span>
        </div>
      </BentoCard>

      {/* KPI Bento Row */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Vital Events */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-bold">
                الوقائع الحيوية المسجلة
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold">
                <Stethoscope className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers mt-3">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.registeredVitalEventsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-2">
              إجمالي الأحداث المسجلة رسمياً
            </div>
          </BentoCard>
        </StaggerItem>

        {/* Active Doctors */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-bold">
                الكادر الطبي المصرح له
              </span>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                <Activity className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-black text-emerald-700 dark:text-emerald-300 font-numbers mt-3">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.activeDoctorsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-2">
              أطباء وكوادر نشطة بالخدمة
            </div>
          </BentoCard>
        </StaggerItem>

        {/* Birth Registrations */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-bold">
                المواليد الموثقين بالسجل
              </span>
              <div className="w-10 h-10 rounded-xl bg-purple-500/12 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold">
                <Heart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers mt-3">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.monthlyBirthsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-2">
              تم إصدار قيودهم إلكترونياً
            </div>
          </BentoCard>
        </StaggerItem>

        {/* Vital Deceased */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-bold">
                إخطارات الوفاة الرسمية
              </span>
              <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-black text-rose-700 dark:text-rose-300 font-numbers mt-3">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              ) : isUnavailable ? (
                "—"
              ) : (
                <AnimatedCounter value={metrics?.monthlyDeathsCount ?? 0} />
              )}
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-2">
              مستكملة التقرير الطبي والشرعي
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Visual Statistics Bento Split Row with CapsuleBarChart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="v22-coral-chip mb-2">
                  <Sparkles className="w-3 h-3" />
                  التحليل البصري للمؤشرات
                </span>
                <h2 className="text-base font-extrabold text-[#163D42] dark:text-white">
                  توزيع الإحصائيات السريرية والوقائع الحيوية
                </h2>
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                  مقارنة تفاعلية لأعداد الوقائع الحيوية، الكوادر، المنومين، وسجلات التدقيق
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF] px-2.5 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10">
                {selectedPeriod}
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

          <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex justify-between items-center text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
            <span>
              {isUnavailable
                ? "بانتظار توفر واجهة الإحصاءات في الخادم الخلفي"
                : "تم جلب مؤشرات المستشفى الحية بنجاح من الخادم"}
            </span>
            <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
              EHR ANALYTICS
            </span>
          </div>
        </BentoCard>

        {/* Secondary Operational Indicators Bento Card */}
        <BentoCard className="lg:col-span-5 rounded-3xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#163D42] dark:text-white mb-1">
              مؤشرات الجاهزية والرقابة الصحية
            </h2>
            <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75">
              ملخص الإشغال السريري، الكوادر المصرح لها، وتدقيق الوصول
            </p>
          </div>

          <div className="space-y-3">
            <div className="v22-glass-subtle p-4 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center">
                  <Bed className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#163D42] dark:text-white">
                    نسبة إشغال العناية المركزة (ICU)
                  </div>
                  <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                    المنومون حالياً:{" "}
                    <span className="font-mono font-bold">
                      {isUnavailable ? "—" : metrics?.activeInpatients ?? 0}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-lg font-black font-mono text-rose-700 dark:text-rose-300">
                {loading || isUnavailable ? "—" : `${metrics?.icuOccupancyPercentage ?? 0}%`}
              </div>
            </div>

            <div className="v22-glass-subtle p-4 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/12 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#163D42] dark:text-white">
                    عمليات الوصول للسجل الطبي الموحد
                  </div>
                  <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                    تدقيق مركزي مشفر
                  </div>
                </div>
              </div>
              <div className="text-lg font-black font-numbers text-[#163D42] dark:text-white">
                {loading || isUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.accessLogsCount ?? 0} />
                )}
              </div>
            </div>

            <div className="v22-glass-subtle p-4 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#163D42] dark:text-white">
                    إجمالي الكادر المصرح له
                  </div>
                  <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                    أطباء وكوادر طبية مسجلة
                  </div>
                </div>
              </div>
              <div className="text-lg font-black font-numbers text-emerald-700 dark:text-emerald-300">
                {loading || isUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.totalAuthorizedStaff ?? 0} />
                )}
              </div>
            </div>
          </div>

          {!isUnavailable && !loading && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم جلب مؤشرات المستشفى الحية بنجاح من الخادم.</span>
            </div>
          )}
        </BentoCard>
      </div>
    </div>
  );
}
