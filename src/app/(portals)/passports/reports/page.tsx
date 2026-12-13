"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Download,
  CheckCircle2,
  Plane,
  FileCheck2,
  RefreshCw,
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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function PassportsReportsPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [exportNotice, setExportNotice] = useState(false);
  const [loading, setLoading] = useState(true);

  const [passports, setPassports] = useState<PassportRecord[]>([]);
  const [travelRecords, setTravelRecords] = useState<TravelRecord[]>([]);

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
    loadReportsData();
  }, []);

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

  const totalPass = passports.length || 1;
  const regularCount = passports.filter((p) => p.passportType === "Regular").length;
  const diplomaticCount = passports.filter((p) => p.passportType === "Diplomatic").length;
  const specialCount = passports.filter((p) => p.passportType === "Special").length;

  const passportCategoryBreakdown = [
    {
      category: "جواز سفر عادي",
      count: regularCount,
      percentage: Math.round((regularCount / totalPass) * 100),
      color: "bg-[#0C4A4E]",
    },
    {
      category: "جواز سفر دبلوماسي",
      count: diplomaticCount,
      percentage: Math.round((diplomaticCount / totalPass) * 100),
      color: "bg-emerald-600",
    },
    {
      category: "جواز سفر خاص / مهمة",
      count: specialCount,
      percentage: Math.round((specialCount / totalPass) * 100),
      color: "bg-[#147A77]",
    },
  ];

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

  const uniqueCountries = new Set(
    travelRecords.map((t) => t.destinationOrOriginCountry).filter(Boolean)
  );

  const handleExport = () => {
    const reportDate = new Date().toISOString().slice(0, 10);
    const rows: [string, string | number][] = [
      ["المؤشر", "القيمة"],
      ["تاريخ التقرير", reportDate],
      ["الجوازات المعتمدة بالنظام", passports.length],
      ["جواز سفر عادي", regularCount],
      ["جواز سفر دبلوماسي", diplomaticCount],
      ["جواز سفر خاص / مهمة", specialCount],
      ["حركات العبور الموثقة", travelRecords.length],
      ["وجهات السفر المباشرة", uniqueCountries.size],
      ["المنافذ المسجلة", portMovementsData.length],
    ];
    if (portMovementsData.length > 0) {
      rows.push(["---", "---"]);
      rows.push(["المنفذ", "إجمالي الحركة (قدوم / مغادرة)"]);
      portMovementsData.forEach((p) => {
        rows.push([p.port, `${p.entry + p.exit} (${p.entry} / ${p.exit})`]);
      });
    }
    const csvContent =
      "\uFEFF" +
      rows
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `passports-report-${reportDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3000);
  };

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

    const maxCat = Math.max(regularCount, diplomaticCount, specialCount, 1);
    return [
      {
        label: "عادي",
        value: regularCount,
        max: maxCat,
        accent: regularCount === maxCat ? "coral" : "teal",
        hint: "جواز عادي",
      },
      {
        label: "دبلوماسي",
        value: diplomaticCount,
        max: maxCat,
        accent: diplomaticCount === maxCat ? "coral" : "mint",
        hint: "جواز دبلوماسي",
      },
      {
        label: "خاص / مهمة",
        value: specialCount,
        max: maxCat,
        accent: specialCount === maxCat ? "coral" : "teal",
        hint: "جواز خاص",
      },
    ];
  }, [portMovementsData, regularCount, diplomaticCount, specialCount]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard className="p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mb-2 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              تقارير ومؤشرات الفرع{user?.branchName ? ` • ${user.branchName}` : ""} • {reportingPeriod}
            </span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-white">
            تقارير إصدار الجوازات والرقابة بالمنافذ
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
            تحليلات حركة المسافرين عبر المنافذ الجوية والبرية وأداء إصدار الجوازات الإلكترونية المعتمدة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={loadReportsData}
            disabled={loading}
            className="hw-pill-btn p-2.5"
            title="تحديث التقارير"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#147A77] dark:text-[#BFE5DF]" : ""}`} />
          </button>

          <button
            onClick={handleExport}
            disabled={loading}
            className="hw-coral-btn text-xs disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>تصدير التقرير (CSV)</span>
          </button>
        </div>
      </BentoCard>

      <AnimatePresence>
        {exportNotice && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className="hw-mint-card p-3.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>تم تنزيل ملف التقرير (CSV) بنجاح.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="p-5 md:p-6 rounded-xl border border-[#147A77]/30 dark:border-[#BFE5DF]/25 shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
              الجوازات المعتمدة بالنظام
            </span>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-white tabular-nums mt-2">
              <AnimatedCounter value={passports.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
              جوازات إلكترونية سارية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              حركات العبور الموثقة
            </span>
            <div className="text-2xl font-bold text-sky-700 dark:text-sky-300 tabular-nums mt-2">
              <AnimatedCounter value={travelRecords.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
              سجلات قدوم ومغادرة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              وجهات السفر المباشرة
            </span>
            <div className="text-2xl font-bold text-[#0C4A4E] dark:text-[#BFE5DF] tabular-nums mt-2">
              <AnimatedCounter value={uniqueCountries.size} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
              دول وجهات عبور دولية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              المنافذ المسجلة
            </span>
            <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-2">
              <AnimatedCounter value={portMovementsData.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
              منافذ برية وجوية نشطة
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
          <div>
            <h3 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>
                {portMovementsData.length > 0
                  ? "حركة المنافذ"
                  : "فئات الجوازات الصادرة"}
              </span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              توزيع الحركة حسب المنفذ أو فئة الجواز
            </p>
          </div>
          <span className="hw-coral-chip w-fit">ملخص الإحصاءات</span>
        </div>

        <CapsuleBarChart items={capsuleItems} height={190} />
      </BentoCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-6 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none space-y-4">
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
              <div key={idx} className="hw-glass-subtle p-3.5 rounded-lg space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#163D42] dark:text-white">{item.category}</span>
                  <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                    {item.count} وثيقة ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-[#0C4A4E]/10 dark:bg-[#031F21]/80 rounded-full h-2.5 overflow-hidden">
                  <motion.div
                    initial={prefersReduced ? { width: `${item.percentage}%` } : { width: 0 }}
                    animate={{ width: `${item.percentage}%` }}
                    transition={{ duration: 0.65, delay: idx * 0.08, ease: EASE_SMOOTH }}
                    className={`h-full rounded-full ${item.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-6 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none space-y-4">
          <div className="border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
            <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <Plane className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>حركة القدوم والمغادرة بالمنافذ</span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              توزيع حركات الدخول والخروج حسب المنفذ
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
                  className="hw-glass-subtle hw-interactive p-3.5 rounded-lg flex items-center justify-between text-xs"
                >
                  <div>
                    <h4 className="font-bold text-[#163D42] dark:text-white">{p.port}</h4>
                    <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 flex items-center gap-2 mt-1 tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        قدوم: {p.entry}
                      </span>
                      <span>•</span>
                      <span className="text-[#0C4A4E] dark:text-[#BFE5DF] font-semibold">
                        مغادرة: {p.exit}
                      </span>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold tabular-nums bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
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
