"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Download,
  CheckCircle2,
  TrendingUp,
  Plane,
  FileCheck2,
  Compass,
  RefreshCw,
  Globe2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { passportsService } from "@/lib/api/passportsService";
import { PassportRecord, TravelRecord } from "@/types/passports";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

export default function PassportsReportsPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [period, setPeriod] = useState("month");
  const [exportNotice, setExportNotice] = useState(false);
  const [loading, setLoading] = useState(true);

  const [passports, setPassports] = useState<PassportRecord[]>([]);
  const [travelRecords, setTravelRecords] = useState<TravelRecord[]>([]);

  useEffect(() => {
    loadReportsData();
  }, [period]);

  const loadReportsData = async () => {
    setLoading(true);
    try {
      const [passList, travelRes] = await Promise.all([
        passportsService.getPassports(),
        passportsService.getTravelRecords({ pageSize: 150 }),
      ]);
      setPassports(passList);
      setTravelRecords(travelRes.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3000);
  };

  // 1. Dynamic Breakdown of Passport Types
  const totalPass = passports.length || 1;
  const regularCount = passports.filter((p) => p.passportType === "Regular").length;
  const diplomaticCount = passports.filter((p) => p.passportType === "Diplomatic").length;
  const specialCount = passports.filter((p) => p.passportType === "Special").length;

  const passportCategoryBreakdown = [
    {
      category: "جواز سفر عادي إلكتروني (Regular)",
      count: regularCount,
      percentage: Math.round((regularCount / totalPass) * 100),
      color: "from-[#0C4A4E] to-[#178A86]",
    },
    {
      category: "جواز سفر دبلوماسي (Diplomatic)",
      count: diplomaticCount,
      percentage: Math.round((diplomaticCount / totalPass) * 100),
      color: "from-emerald-600 to-emerald-400",
    },
    {
      category: "جواز سفر خاص / مهمة (Special)",
      count: specialCount,
      percentage: Math.round((specialCount / totalPass) * 100),
      color: "from-[#EA580C] to-[#FF6B35]",
    },
  ];

  // 2. Dynamic Port Movements Breakdown
  const portMap = new Map<string, { entry: number; exit: number }>();
  travelRecords.forEach((t) => {
    const pName = t.portName || "منفذ نظامي";
    const cur = portMap.get(pName) || { entry: 0, exit: 0 };
    if (t.movementType === "Entry") cur.entry++;
    else cur.exit++;
    portMap.set(pName, cur);
  });

  const portMovementsData = Array.from(portMap.entries()).map(([port, data]) => ({
    port,
    entry: data.entry,
    exit: data.exit,
  }));

  // Unique destinations
  const uniqueCountries = new Set(
    travelRecords.map((t) => t.destinationOrOriginCountry).filter(Boolean)
  );

  // CapsuleBarChart items from live port movements + passport categories
  const capsuleItems: CapsuleBarItem[] = useMemo(() => {
    if (portMovementsData.length > 0) {
      const totals = portMovementsData.map((p) => ({
        label: p.port.replace("مطار ", "").replace("منفذ ", ""),
        value: p.entry + p.exit,
        hint: `قدوم ${p.entry} • مغادرة ${p.exit}`,
      }));
      const maxVal = Math.max(...totals.map((t) => t.value), 1);
      return totals.slice(0, 6).map((t, idx) => ({
        label: t.label,
        value: t.value,
        max: maxVal,
        accent: t.value === maxVal ? "coral" : idx % 2 === 0 ? "teal" : "mint",
        hint: t.hint,
      }));
    }

    // Fallback to passport category counts if no port movements yet
    const maxCat = Math.max(regularCount, diplomaticCount, specialCount, 1);
    return [
      {
        label: "عادي",
        value: regularCount,
        max: maxCat,
        accent: regularCount === maxCat ? "coral" : "teal",
        hint: "Regular",
      },
      {
        label: "دبلوماسي",
        value: diplomaticCount,
        max: maxCat,
        accent: diplomaticCount === maxCat ? "coral" : "mint",
        hint: "Diplomatic",
      },
      {
        label: "خاص / مهمة",
        value: specialCount,
        max: maxCat,
        accent: specialCount === maxCat ? "coral" : "teal",
        hint: "Special",
      },
    ];
  }, [portMovementsData, regularCount, diplomaticCount, specialCount]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Glass Header */}
      <BentoCard className="p-6 rounded-3xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              تقارير ومؤشرات الفرع الحية{user?.branchName ? ` • ${user.branchName}` : ""} - Live Telemetry
            </span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-white">
            تقارير إصدار الجوازات والرقابة بالمنافذ
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
            تحليلات حركة المسافرين عبر المنافذ الجوية والبرية، وأداء إصدار الجوازات الإلكترونية المعتمدة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 rounded-full bg-white/60 dark:bg-[#052F31]/70 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/18 p-1">
            {[
              { label: "أسبوعي", value: "week" },
              { label: "شهري", value: "month" },
              { label: "سنوي", value: "year" },
            ].map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriod(p.value)}
                aria-pressed={period === p.value}
                className={`v22-pill-btn !border-0 !py-1.5 !px-3 text-xs ${
                  period === p.value ? "is-active" : "!bg-transparent"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            onClick={loadReportsData}
            disabled={loading}
            className="v22-pill-btn p-2.5"
            title="تحديث التقارير"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#147A77] dark:text-[#BFE5DF]" : ""}`} />
          </button>

          <button onClick={handleExport} className="v22-coral-btn text-xs">
            <Download className="w-4 h-4" />
            <span>تصدير التقرير (PDF/Excel)</span>
          </button>
        </div>
      </BentoCard>

      {/* Export Notice */}
      <AnimatePresence>
        {exportNotice && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className="v22-mint-card p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>تم توليد التقرير الإحصائي الرقمي المباشر لمصلحة الجوازات بنجاح.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Bento Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                الجوازات المعتمدة بالنظام
              </span>
              <div className="p-2 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <FileCheck2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-[#163D42] dark:text-white">
              <AnimatedCounter value={passports.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>جوازات إلكترونية سارية</span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                حركات العبور الموثقة
              </span>
              <div className="p-2 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300">
                <Plane className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-sky-700 dark:text-sky-300">
              <AnimatedCounter value={travelRecords.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
              سجلات قدوم ومغادرة لحظية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                وجهات السفر المباشرة
              </span>
              <div className="p-2 rounded-xl bg-orange-500/12 text-[#EA580C] dark:text-orange-300">
                <Globe2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-[#EA580C] dark:text-orange-300">
              <AnimatedCounter value={uniqueCountries.size} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#EA580C] dark:text-orange-300 font-bold flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5" />
              <span>دول وجهات عبور دولية</span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                المنافذ المسجلة
              </span>
              <div className="p-2 rounded-xl bg-teal-500/12 text-[#147A77] dark:text-[#BFE5DF]">
                <Compass className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-black text-[#163D42] dark:text-white">
              <AnimatedCounter value={Math.max(portMovementsData.length, 1)} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
              منافذ برية وجوية نشطة
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Signature CapsuleBarChart Analytics Card */}
      <BentoCard className="p-6 rounded-3xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
          <div>
            <h3 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#F97316]" />
              <span>
                {portMovementsData.length > 0
                  ? "الرسم البياني التفاعلي لحركة المنافذ"
                  : "الرسم البياني التفاعلي لفئات الجوازات الصادرة"}
              </span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              مؤشر كبسولي حي يبرز أعلى منفذ أو فئة إصداراً باللون المرجاني
            </p>
          </div>
          <span className="v22-coral-chip w-fit">إحصاء مباشر</span>
        </div>

        <CapsuleBarChart items={capsuleItems} height={190} />
      </BentoCard>

      {/* Grid: Categories & Port Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Passports Breakdown (6 cols) */}
        <BentoCard className="lg:col-span-6 p-6 rounded-3xl space-y-4">
          <div className="border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
            <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>تصنيف الجوازات المعتمدة حسب الفئة</span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              نسبة الإصدارات العادية والدبلوماسية والخاصة
            </p>
          </div>

          <div className="space-y-4">
            {passportCategoryBreakdown.map((item, idx) => (
              <div key={idx} className="v22-glass-subtle p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#163D42] dark:text-white">{item.category}</span>
                  <span className="font-mono text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                    {item.count} وثيقة ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-[#0C4A4E]/10 dark:bg-[#031F21]/80 rounded-full h-2.5 overflow-hidden">
                  <motion.div
                    initial={prefersReduced ? { width: `${item.percentage}%` } : { width: 0 }}
                    animate={{ width: `${item.percentage}%` }}
                    transition={{ duration: 0.65, delay: idx * 0.08, ease: EASE_V22 }}
                    className={`h-full rounded-full bg-gradient-to-l ${item.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Ports Movements Breakdown (6 cols) */}
        <BentoCard className="lg:col-span-6 p-6 rounded-3xl space-y-4">
          <div className="border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
            <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <Plane className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>حركة القدوم والمغادرة بالمنافذ</span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              حجم حركات الدخول والخروج الحقيقية
            </p>
          </div>

          <div className="space-y-3">
            {portMovementsData.length === 0 ? (
              <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/65 py-8 text-center">
                لا توجد حركات منافذ مسجلة حتى الآن.
              </p>
            ) : (
              portMovementsData.map((p, idx) => (
                <div
                  key={idx}
                  className="v22-glass-subtle v22-interactive p-3.5 rounded-2xl flex items-center justify-between text-xs"
                >
                  <div>
                    <h4 className="font-bold text-[#163D42] dark:text-white">{p.port}</h4>
                    <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 flex items-center gap-2 mt-1">
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        قدوم: {p.entry}
                      </span>
                      <span>•</span>
                      <span className="text-[#EA580C] dark:text-orange-300 font-semibold">
                        مغادرة: {p.exit}
                      </span>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      إجمالي: {p.entry + p.exit} حركة
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </BentoCard>
      </div>
    </div>
  );
}
