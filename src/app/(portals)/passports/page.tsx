"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Plane,
  Users,
  RefreshCw,
  Download,
  Building2,
  CheckCircle2,
  ArrowUpRight,
  Search,
  Compass,
  ShieldCheck,
  BarChart3,
  BookOpenCheck,
  FileText,
} from "lucide-react";
import { passportsService } from "@/lib/api/passportsService";
import { employeesService } from "@/lib/api/employeesService";
import { PassportsDirectorMetrics } from "@/types/passports";
import { Employee } from "@/types/admin";
import { useAuth } from "@/context/AuthContext";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function PassportsDirectorPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [metrics, setMetrics] = useState<PassportsDirectorMetrics | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [officerSearch, setOfficerSearch] = useState("");
  const [exportNotice, setExportNotice] = useState(false);
  const [chartMode, setChartMode] = useState<"ports" | "branches">("ports");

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
    loadData();
  }, [user?.branchId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const isSuperAdmin = !user || user.role === "SUPER_ADMIN" || !user.branchId;
      const [data, empRes] = await Promise.all([
        passportsService.getDirectorMetrics(isSuperAdmin ? undefined : user?.branchId),
        employeesService.getEmployees().catch(() => ({ employees: [] })),
      ]);

      setMetrics(data);
      setEmployees(empRes.employees || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!metrics) return;
    const reportDate = new Date().toISOString().slice(0, 10);
    const rows: [string, string | number][] = [
      ["المؤشر", "القيمة"],
      ["تاريخ التقرير", reportDate],
      ["الجوازات النشطة المسجلة", metrics.totalIssuedPassports ?? 0],
      ["الجوازات الصادرة اليوم", metrics.issuedTodayCount ?? 0],
      ["إجمالي حركات السفر بالمنافذ", metrics.todayBorderMovementsCount ?? 0],
      ["المنافذ البرية والجوية النشطة", metrics.activeBorderPortsCount ?? 0],
      ["الطلبات قيد المراجعة", metrics.pendingReviewCount ?? 0],
      ["التنبيهات الأمنية", metrics.watchlistInterceptsCount ?? 0],
      ["كادر وضباط الفرع", employees.length],
    ];
    if (metrics.portMovementsToday?.length) {
      rows.push(["---", "---"]);
      rows.push(["المنفذ", "إجمالي العبور (قدوم / مغادرة)"]);
      metrics.portMovementsToday.forEach((p) => {
        rows.push([p.portName, `${p.entryCount + p.exitCount} (${p.entryCount} / ${p.exitCount})`]);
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
    link.download = `passports-summary-${reportDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3000);
  };

  const filteredEmployees = employees.filter(
    (e) =>
      e.fullName.includes(officerSearch) ||
      e.employeeNumber.toLowerCase().includes(officerSearch.toLowerCase()) ||
      (e.branchName && e.branchName.includes(officerSearch))
  );

  const capsuleChartItems: CapsuleBarItem[] = useMemo(() => {
    if (chartMode === "ports" && metrics?.portMovementsToday?.length) {
      const totals = metrics.portMovementsToday.map((p) => ({
        label: p.portName.replace("مطار ", "").replace("منفذ ", ""),
        value: p.entryCount + p.exitCount,
        hint: `قدوم ${p.entryCount} • مغادرة ${p.exitCount}`,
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

    if (chartMode === "branches" && metrics?.branchPerformance?.length) {
      const branches = metrics.branchPerformance.map((b) => ({
        label: b.branchName.replace("فرع ", ""),
        value: b.monthlyIssuance,
        hint: `${b.governorate} • يومي ${b.dailyIssuance}`,
      }));
      const maxVal = Math.max(...branches.map((b) => b.value), 1);
      return branches.slice(0, 6).map((b, idx) => ({
        label: b.label,
        value: b.value,
        max: maxVal,
        accent: b.value === maxVal ? "coral" : idx % 2 === 0 ? "teal" : "mint",
        hint: b.hint,
      }));
    }

    const fallbackItems: CapsuleBarItem[] = [
      {
        label: "الجوازات",
        value: metrics?.totalIssuedPassports ?? 0,
        accent: "coral",
        hint: "إجمالي الصادر",
      },
      {
        label: "إصدار اليوم",
        value: metrics?.issuedTodayCount ?? 0,
        accent: "teal",
        hint: "وثائق اليوم",
      },
      {
        label: "حركات السفر",
        value: metrics?.todayBorderMovementsCount ?? 0,
        accent: "mint",
        hint: "قدوم ومغادرة",
      },
      {
        label: "المنافذ",
        value: metrics?.activeBorderPortsCount ?? 0,
        accent: "teal",
        hint: "منافذ نشطة",
      },
      {
        label: "الكادر",
        value: employees.length,
        accent: "mint",
        hint: "ضباط وموظفون",
      },
    ];
    return fallbackItems;
  }, [chartMode, metrics, employees.length]);

  return (
    <div className="max-w-7xl mx-auto space-y-7">
      <BentoCard variant="hero" className="rounded-xl p-6 sm:p-7 shadow-none">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-xs font-semibold text-[#BFE5DF] tabular-nums">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {user?.role !== "SUPER_ADMIN" && user?.branchName
                  ? `لوحة متابعة الفرع • ${user.branchName} • ${reportingPeriod}`
                  : `لوحة القيادة المركزية • فترة التقرير: ${reportingPeriod}`}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-snug">
              مصلحة الهجرة والجوازات - لوحة التحكم والمؤشرات
            </h1>

            <p className="text-xs sm:text-sm text-[#BFE5DF]/85 leading-relaxed">
              متابعة إصدار الجوازات الإلكترونية وحركة المسافرين عبر المنافذ البرية والجوية وكادر الفروع.
            </p>

            {user?.role !== "SUPER_ADMIN" && user?.branchName && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-300/30 text-emerald-100 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>المؤشرات والإحصائيات مخصصة لفرع: {user.branchName}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/passports/requests" className="hw-coral-btn">
              <FileText className="w-4 h-4" />
              <span>فحص ومعالجة الطلبات</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            <button
              onClick={handleExport}
              disabled={loading || !metrics}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md text-xs font-bold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 text-[#BFE5DF]" />
              <span>تصدير CSV</span>
            </button>

            <button
              onClick={loadData}
              disabled={loading}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md transition-all cursor-pointer disabled:opacity-50"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#BFE5DF]" : ""}`} />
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
            className="hw-mint-card p-3.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>تم تنزيل ملف الإحصائيات (CSV) بنجاح.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="p-5 md:p-6 rounded-xl border border-[#147A77]/30 dark:border-[#BFE5DF]/25 shadow-none h-full flex flex-col justify-between"
          >
            <div>
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
                الجوازات النشطة المسجلة
              </span>
              <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-white tabular-nums mt-2">
                <AnimatedCounter value={metrics?.totalIssuedPassports ?? 0} />
              </div>
            </div>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full w-fit tabular-nums">
              <span>+{metrics?.issuedTodayCount ?? 0} جواز اليوم</span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                حركات السفر بالمنافذ
              </span>
              <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-2">
                <AnimatedCounter value={metrics?.todayBorderMovementsCount ?? 0} />
              </div>
            </div>
            <div className="mt-3 text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70">
              حركات دخول ومغادرة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                المنافذ النشطة
              </span>
              <div className="text-2xl font-bold text-[#0C4A4E] dark:text-[#BFE5DF] tabular-nums mt-2">
                <AnimatedCounter value={metrics?.activeBorderPortsCount ?? 0} />
              </div>
            </div>
            <div className="mt-3 text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70">
              منافذ برية وجوية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none h-full flex flex-col justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                كادر وضباط الفرع
              </span>
              <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-2">
                <AnimatedCounter value={employees.length} />
              </div>
            </div>
            <div className="mt-3 text-[11px] font-medium text-[#6D898A] dark:text-[#BFE5DF]/70">
              موظفون مقيدون بالمنظومة
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <BentoCard className="lg:col-span-7 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                <span>المؤشر البياني لنشاط المنافذ والإصدار</span>
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                توزيع نشاط المنافذ وإصدار الفروع
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setChartMode("ports")}
                aria-pressed={chartMode === "ports"}
                className={`hw-pill-btn text-xs ${chartMode === "ports" ? "is-active" : ""}`}
              >
                المنافذ
              </button>
              <button
                type="button"
                onClick={() => setChartMode("branches")}
                aria-pressed={chartMode === "branches"}
                className={`hw-pill-btn text-xs ${chartMode === "branches" ? "is-active" : ""}`}
              >
                الفروع
              </button>
            </div>
          </div>

          <div className="pt-2">
            <CapsuleBarChart items={capsuleChartItems} height={195} />
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-5 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none flex flex-col justify-between gap-4">
          <div className="border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
            <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>مركز العمليات والوصول السريع</span>
            </h2>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              انتقال فوري إلى وحدات الجوازات والرقابة الحدودية
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <Link
              href="/passports/requests"
              className="hw-glass-subtle hw-interactive p-4 rounded-lg flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-[#147A77]/12 text-[#0C4A4E] dark:text-[#BFE5DF]">
                  <FileText className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6D898A] group-hover:text-[#147A77] dark:text-[#BFE5DF] transition-colors" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-white">طلبات الجوازات</div>
                <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/70 tabular-nums mt-0.5">
                  قيد المراجعة: {metrics?.pendingReviewCount ?? 0}
                </div>
              </div>
            </Link>

            <Link
              href="/passports/issued"
              className="hw-glass-subtle hw-interactive p-4 rounded-lg flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-[#0C4A4E]/12 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
                  <BookOpenCheck className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6D898A] group-hover:text-[#178A86] transition-colors" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-white">الجوازات الصادرة</div>
                <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                  إصدار وتجديد وQR
                </div>
              </div>
            </Link>

            <Link
              href="/passports/travel-records"
              className="hw-glass-subtle hw-interactive p-4 rounded-lg flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300">
                  <Plane className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6D898A] group-hover:text-sky-500 transition-colors" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-white">سجلات السفر</div>
                <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/70 tabular-nums mt-0.5">
                  ضبط أمني: {metrics?.watchlistInterceptsCount ?? 0} تنبيه
                </div>
              </div>
            </Link>

            <Link
              href="/passports/reports"
              className="hw-glass-subtle hw-interactive p-4 rounded-lg flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6D898A] group-hover:text-emerald-500 transition-colors" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#163D42] dark:text-white">التقارير والإحصاءات</div>
                <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                  تحليلات المنافذ والفئات
                </div>
              </div>
            </Link>
          </div>
        </BentoCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-7 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
              <div>
                <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                  <Plane className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                  <span>حركة المسافرين بالمنافذ البرية والجوية</span>
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                  توزيع حركة الدخول والخروج عبر المنافذ
                </p>
              </div>
              <Link
                href="/passports/travel-records"
                className="hw-pill-btn text-xs"
              >
                <span>سجلات السفر</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3.5">
              {!metrics?.portMovementsToday || metrics.portMovementsToday.length === 0 ? (
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/60 py-8 text-center">
                  لا توجد حركات مسجلة حالياً.
                </p>
              ) : (
                metrics.portMovementsToday.map((port, idx) => {
                  const total = port.entryCount + port.exitCount;
                  const entryPercent = total > 0 ? Math.round((port.entryCount / total) * 100) : 50;
                  const exitPercent = 100 - entryPercent;

                  return (
                    <div
                      key={idx}
                      className="hw-glass-subtle p-4 rounded-lg flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[#163D42] dark:text-white font-bold">{port.portName}</span>
                        <span className="text-[#456A6D] dark:text-[#BFE5DF]/80 tabular-nums">
                          إجمالي العبور: {total.toLocaleString("en-US")} مسافر
                        </span>
                      </div>

                      <div className="w-full bg-[#0C4A4E]/10 dark:bg-[#031F21]/80 rounded-full h-2.5 flex overflow-hidden">
                        <motion.div
                          initial={prefersReduced ? { width: `${entryPercent}%` } : { width: 0 }}
                          animate={{ width: `${entryPercent}%` }}
                          transition={{ duration: 0.65, ease: EASE_SMOOTH }}
                          className="bg-emerald-600 h-full"
                          title={`قدوم (دخول): ${port.entryCount}`}
                        />
                        <motion.div
                          initial={prefersReduced ? { width: `${exitPercent}%` } : { width: 0 }}
                          animate={{ width: `${exitPercent}%` }}
                          transition={{ duration: 0.65, ease: EASE_SMOOTH }}
                          className="bg-[#0C4A4E] h-full"
                          title={`مغادرة (خروج): ${port.exitCount}`}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/80 tabular-nums">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          قدوم: {port.entryCount.toLocaleString("en-US")} ({entryPercent}%)
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#0C4A4E]" />
                          مغادرة: {port.exitCount.toLocaleString("en-US")} ({exitPercent}%)
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-5 p-6 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
              <div>
                <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                  <span>فروع ومراكز إصدار الجوازات</span>
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                  إحصائيات الإصدار حسب الفرع
                </p>
              </div>
              <Link href="/passports/issued" className="hw-pill-btn text-xs">
                <span>السجل</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {!metrics?.branchPerformance || metrics.branchPerformance.length === 0 ? (
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/60 py-8 text-center">
                  لا توجد بيانات فروع حالياً.
                </p>
              ) : (
                metrics.branchPerformance.map((branch, idx) => (
                  <div
                    key={idx}
                    className="hw-glass-subtle hw-interactive p-3.5 rounded-lg flex items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-xs font-bold text-[#163D42] dark:text-white">
                        {branch.branchName}
                      </h3>
                      <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                        {branch.governorate}
                      </p>
                    </div>

                    <div className="text-left">
                      <div className="text-xs font-extrabold text-[#163D42] dark:text-white tabular-nums">
                        {branch.monthlyIssuance} جواز مُصدر
                      </div>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold inline-block mt-1 ${
                          branch.status === "Optimal"
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                            : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                        }`}
                      >
                        {branch.status === "Optimal"
                          ? "نشط"
                          : branch.status === "Crowded"
                          ? "مزدحم"
                          : "تأخير"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </BentoCard>
      </div>

      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none overflow-hidden">
        <div className="p-5 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>كادر وموظفو فرع الجوازات</span>
            </h2>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              بيانات الموظفين والضباط المعتمدين في الفرع
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A]" />
              <input
                type="text"
                placeholder="البحث باسم الموظف أو رقمه..."
                value={officerSearch}
                onChange={(e) => setOfficerSearch(e.target.value)}
                className="pl-4 pr-10 py-2 rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs w-full md:w-64 focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
              />
            </div>

            <Link href="/passports/employees" className="hw-pill-btn is-active text-xs">
              <span>إدارة الكادر</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="hw-table-wrap rounded-none border-0 shadow-none">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-5">اسم الموظف / الضابط</th>
                <th className="py-3.5 px-5">الرقم الوظيفي</th>
                <th className="py-3.5 px-5">الفرع والجهة</th>
                <th className="py-3.5 px-5">البريد الإلكتروني</th>
                <th className="py-3.5 px-5">رقم الهاتف</th>
                <th className="py-3.5 px-5 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6D898A] dark:text-[#BFE5DF]/60">
                    لا يوجد موظفون مقيدون في هذا الفرع حالياً.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-5 font-semibold text-[#163D42] dark:text-white">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0C4A4E] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                          {emp.fullName.slice(0, 2)}
                        </div>
                        <div>
                          <div className="font-bold">{emp.fullName}</div>
                          <div className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-normal">
                            {emp.roleLabel}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {emp.branchName || "فرع الجوازات"}
                    </td>
                    <td className="py-3.5 px-5 text-[#6D898A] dark:text-[#BFE5DF]/70 font-mono">
                      {emp.email || "—"}
                    </td>
                    <td className="py-3.5 px-5 text-[#6D898A] dark:text-[#BFE5DF]/70 font-mono tabular-nums">
                      {emp.phoneNumber || "—"}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          emp.isActive
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                            : "bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25"
                        }`}
                      >
                        {emp.isActive ? "نشط بالخدمة" : "موقوف"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </BentoCard>
    </div>
  );
}
