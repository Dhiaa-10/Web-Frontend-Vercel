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
import { ServiceIconTile, HW_ICON_ROW } from "@/components/ui";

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
      color: "bg-[#0C4A4E] dark:bg-[#147A77]",
    },
    {
      category: "جواز سفر دبلوماسي",
      count: diplomaticCount,
      percentage: Math.round((diplomaticCount / totalPass) * 100),
      color: "bg-[#C29B48] dark:bg-[#D9B462]",
    },
    {
      category: "جواز سفر خاص / مهمة",
      count: specialCount,
      percentage: Math.round((specialCount / totalPass) * 100),
      color: "bg-[#147A77] dark:bg-[#178A86]",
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
      <BentoCard variant="hero" className="p-6 md:p-7 rounded-xl shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#E6F1EE] dark:text-[#F4F7F7] mb-2.5 tabular-nums">
              <span className="hw-gold-dot" />
              <BarChart3 className="w-3.5 h-3.5 text-[#D9B462]" />
              <span>
                تقارير ومؤشرات الفرع{user?.branchName ? ` • ${user.branchName}` : ""} • {reportingPeriod}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white">
              تقارير إصدار الجوازات والرقابة بالمنافذ
            </h1>
            <p className="text-xs md:text-sm text-[#BFE5DF]/80 dark:text-[#8E9B9D] mt-1">
              تحليلات حركة المسافرين عبر المنافذ الجوية والبرية وأداء إصدار الجوازات الإلكترونية المعتمدة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={loadReportsData}
              disabled={loading}
              className="px-3.5 py-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              title="تحديث التقارير"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#BFE5DF]" : ""}`} />
              <span>تحديث</span>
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
        </div>
      </BentoCard>

      <AnimatePresence>
        {exportNotice && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className="hw-mint-card p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-[#126B58] dark:text-[#20C373] shrink-0" />
            <span>تم تنزيل ملف التقرير (CSV) بنجاح.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="p-5 md:p-6 rounded-xl h-full flex flex-col justify-between overflow-hidden"
          >
            <div>
              <span className="hw-gold-accent-line mb-3" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                  الجوازات المعتمدة بالنظام
                </span>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>المؤشر الرئيسي</span>
                </span>
              </div>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-2">
              <AnimatedCounter value={passports.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#126B58] dark:text-[#20C373] font-semibold">
              جوازات إلكترونية سارية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              حركات العبور الموثقة
            </span>
            <div className="text-2xl font-bold text-[#437CA4] dark:text-[#5BA8D6] tabular-nums mt-2">
              <AnimatedCounter value={travelRecords.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
              سجلات قدوم ومغادرة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              وجهات السفر المباشرة
            </span>
            <div className="text-2xl font-bold text-[#0C4A4E] dark:text-[#F4F7F7] tabular-nums mt-2">
              <AnimatedCounter value={uniqueCountries.size} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
              دول وجهات عبور دولية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              المنافذ المسجلة
            </span>
            <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-2">
              <AnimatedCounter value={portMovementsData.length} />
            </div>
            <div className="mt-2.5 text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
              منافذ برية وجوية نشطة
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-6 rounded-xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5">
          <div className="flex items-center gap-3">
            <ServiceIconTile icon={BarChart3} tone="teal" size="sm" />
            <div>
              <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                {portMovementsData.length > 0
                  ? "حركة المنافذ"
                  : "فئات الجوازات الصادرة"}
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                توزيع الحركة حسب المنفذ أو فئة الجواز
              </p>
            </div>
          </div>
          <span className="hw-coral-chip w-fit">ملخص الإحصاءات</span>
        </div>

        <CapsuleBarChart items={capsuleItems} height={190} />
      </BentoCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-6 p-6 rounded-xl space-y-4">
          <div className="border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5 flex items-center gap-3">
            <ServiceIconTile icon={FileCheck2} tone="gold" size="sm" />
            <div>
              <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                تصنيف الجوازات المعتمدة حسب الفئة
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                نسبة الإصدارات العادية والدبلوماسية والخاصة
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {passportCategoryBreakdown.map((item, idx) => (
              <div key={idx} className="hw-glass-subtle p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{item.category}</span>
                  <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#F4F7F7] font-bold">
                    {item.count} وثيقة ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-[#E2EAE7] dark:bg-[#121718] rounded-full h-2.5 overflow-hidden">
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

        <BentoCard className="lg:col-span-6 p-6 rounded-xl space-y-4">
          <div className="border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5 flex items-center gap-3">
            <ServiceIconTile icon={Plane} tone="teal" size="sm" />
            <div>
              <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                حركة القدوم والمغادرة بالمنافذ
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                توزيع حركات الدخول والخروج حسب المنفذ
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {portMovementsData.length === 0 ? (
              <p className="text-xs text-[#6D898A] dark:text-[#8E8F90] py-8 text-center">
                لا توجد حركات منافذ مسجلة حتى الآن.
              </p>
            ) : (
              portMovementsData.map((p, idx) => (
                <div
                  key={idx}
                  className="hw-glass-subtle hw-interactive p-3.5 rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Plane className={`w-4 h-4 text-[#147A77] shrink-0 ${HW_ICON_ROW}`} />
                    <div>
                      <h4 className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{p.port}</h4>
                      <div className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-2 mt-1 tabular-nums">
                        <span className="text-[#126B58] dark:text-[#20C373] font-semibold">
                          قدوم: {p.entry}
                        </span>
                        <span>•</span>
                        <span className="text-[#0C4A4E] dark:text-[#F4F7F7] font-semibold">
                          مغادرة: {p.exit}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold tabular-nums bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#A8E2C7] dark:border-[#20C373]/28">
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
