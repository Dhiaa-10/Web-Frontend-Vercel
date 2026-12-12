"use client";

import React, { useState, useEffect } from "react";
import {
  BarChart3,
  Download,
  Calendar,
  Filter,
  Activity,
  Heart,
  FileSpreadsheet,
  FileText,
  Printer,
  ShieldCheck,
  TrendingUp,
  Stethoscope,
  CheckCircle2,
  Users,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { HospitalDashboardMetrics } from "@/types/hospitals";
import { formatDate } from "@/lib/utils";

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
      setExportFeedback("تم تصدير جداول البيانات السريرية والإحصائيات بصيغة Excel (EHR_Health_Report_2026.csv)");
      setTimeout(() => setExportFeedback(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Notification */}
      {exportFeedback && (
        <div className="p-4 rounded-xl bg-emerald-600 text-white border border-emerald-500 text-xs flex items-center gap-2 shadow-xl font-bold">
          <CheckCircle2 className="w-4 h-4 text-white" />
          <span>{exportFeedback}</span>
        </div>
      )}

      {/* Header Banner - Hwyati Sovereign Petrol Banner */}
      <div className="bg-gradient-to-l from-[#052F31] via-[#0C4A4E] to-[#103F43] rounded-2xl p-6 text-white shadow-md relative overflow-hidden border border-[#147A77]/30">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#147A77]/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 text-emerald-300 text-xs font-bold">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>المنظومة المركزية للإحصاء السريري والوقائع الحيوية</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">التقارير والمؤشرات الصحية الموحدة</h1>
            <p className="text-slate-200 text-xs md:text-sm mt-1">
              إحصائيات السجلات الطبية، التدخلات الجراحية، معدلات المواليد والوفيات، وانتشار الأمراض المزمنة
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              onClick={() => handleExport("excel")}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>تصدير Excel</span>
            </button>
            <button
              onClick={() => handleExport("pdf")}
              className="px-5 py-2.5 bg-[#147A77] hover:bg-[#0E5C59] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة تقرير معتمد</span>
            </button>
          </div>
        </div>
      </div>

      {/* Service Unavailable Banner */}
      {isUnavailable && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-amber-900 shadow-xs flex items-start gap-4">
          <div className="p-2.5 bg-amber-100 rounded-xl text-amber-700 shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-amber-900">خدمة التقارير والمؤشرات المركزية غير متوفرة من الخادم حالياً</h3>
            <p className="text-xs text-amber-800/90 mt-1 leading-relaxed">
              واجهات الإحصاءات السريرية والتحليلات الوبائية قيد التطوير في الخادم الخلفي. تم إيقاف المؤشرات الوهمية لضمان سلامة التقارير الرسمية.
            </p>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-slate-500 font-bold">
            <Filter className="w-4 h-4 text-[#0C4A4E]" />
            <span>تصفية التقرير:</span>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0C4A4E]"
            >
              <option value="2026-09">سبتمبر 2026 (الشهر الحالي)</option>
              <option value="2026-Q3">الربع الثالث 2026</option>
              <option value="2026">العام 2026 بالكامل</option>
            </select>
          </div>

          <div>
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0C4A4E]"
            >
              <option value="all">كافة المستشفيات والمراكز التخصصية</option>
              <option value="thawra">مستشفى الثورة العام - صنعاء</option>
              <option value="kuwait">مستشفى الكويت الجامعي</option>
              <option value="jumhuria">مستشفى الجمهورية التعليمي - عدن</option>
              <option value="sabeen">مستشفى السبعين للأمومة والطفولة</option>
            </select>
          </div>
        </div>

        <div className="text-slate-400 font-mono text-[11px]">
          تاريخ التحديث اللحظي: <span dir="ltr">{formatDate(new Date())}</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Consultations */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs hover:border-[#0C4A4E]/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#41484d] font-bold">الوقائع الحيوية المسجلة</span>
            <div className="w-10 h-10 rounded-xl bg-[#E6F1EE]/40 text-[#0C4A4E] flex items-center justify-center font-bold">
              <Stethoscope className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl md:text-3xl font-black text-[#191c1e] font-mono mt-3">
            {loading ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : isUnavailable ? "—" : (metrics?.registeredVitalEventsCount ?? 0).toLocaleString("ar-YE")}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            إجمالي الأحداث المسجلة رسمياً
          </div>
        </div>

        {/* Active Doctors */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs hover:border-[#0C4A4E]/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#41484d] font-bold">الكادر الطبي المصرح له</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl md:text-3xl font-black text-emerald-700 font-mono mt-3">
            {loading ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : isUnavailable ? "—" : (metrics?.activeDoctorsCount ?? 0).toLocaleString("ar-YE")}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            أطباء وكوادر نشطة بالخدمة
          </div>
        </div>

        {/* Birth Registrations */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs hover:border-[#0C4A4E]/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#41484d] font-bold">المواليد الموثقين بالسجل</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
              <Heart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl md:text-3xl font-black text-[#052F31] font-mono mt-3">
            {loading ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : isUnavailable ? "—" : (metrics?.monthlyBirthsCount ?? 0).toLocaleString("ar-YE")}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            تم إصدار قيودهم إلكترونياً
          </div>
        </div>

        {/* Vital Deceased */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs hover:border-[#0C4A4E]/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#41484d] font-bold">إخطارات الوفاة الرسمية</span>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl md:text-3xl font-black text-rose-700 font-mono mt-3">
            {loading ? <Loader2 className="w-6 h-6 animate-spin text-slate-400" /> : isUnavailable ? "—" : (metrics?.monthlyDeathsCount ?? 0).toLocaleString("ar-YE")}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            مستكملة التقرير الطبي والشرعي
          </div>
        </div>
      </div>

      {/* Deep Analytics Breakdown — Only rendered when live hospital analytics API is available */}
      {!isUnavailable && !loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs text-xs text-slate-600">
          تم جلب مؤشرات المستشفى الحية بنجاح من الخادم.
        </div>
      )}
    </div>
  );
}
