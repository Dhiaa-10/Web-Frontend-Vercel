"use client";

import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Download,
  CheckCircle2,
  RefreshCw,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { employeesService } from "@/lib/api/employeesService";
import {
  NationalIdCardDto,
  FamilySummaryDto,
  BirthCertificateDto,
  DeathCertificateDto,
} from "@/types/civilRegistry";
import { Employee } from "@/types/admin";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

export default function CivilRegistryReportsPage() {
  const { user } = useAuth();
  const [cards, setCards] = useState<NationalIdCardDto[]>([]);
  const [families, setFamilies] = useState<FamilySummaryDto[]>([]);
  const [births, setBirths] = useState<BirthCertificateDto[]>([]);
  const [deaths, setDeaths] = useState<DeathCertificateDto[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportNotice, setExportNotice] = useState(false);
  const exportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, fRes, bRes, dRes, empRes] = await Promise.allSettled([
        civilRegistryService.getNationalIdCards(),
        civilRegistryService.getFamilies(),
        civilRegistryService.getBirthCertificates(),
        civilRegistryService.getDeathCertificates(),
        employeesService.getEmployees(),
      ]);
      setCards(cRes.status === "fulfilled" ? cRes.value : []);
      setFamilies(fRes.status === "fulfilled" ? fRes.value : []);
      setBirths(bRes.status === "fulfilled" ? bRes.value : []);
      setDeaths(dRes.status === "fulfilled" ? dRes.value : []);
      setEmployees(empRes.status === "fulfilled" ? empRes.value.employees || [] : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    };
  }, []);

  const totalDocuments = cards.length + families.length + births.length + deaths.length;

  const serviceBreakdown = [
    {
      service: "البطاقات الشخصية المعتمدة",
      count: cards.length,
      percentage: totalDocuments > 0 ? Math.round((cards.length / totalDocuments) * 100) : 0,
      color: "bg-[#0C4A4E] dark:bg-[#147A77]",
    },
    {
      service: "القيود والسجلات العائلية",
      count: families.length,
      percentage: totalDocuments > 0 ? Math.round((families.length / totalDocuments) * 100) : 0,
      color: "bg-[#147A77] dark:bg-[#178A86]",
    },
    {
      service: "شهادات الميلاد المسجلة",
      count: births.length,
      percentage: totalDocuments > 0 ? Math.round((births.length / totalDocuments) * 100) : 0,
      color: "bg-[#45B0A8]",
    },
    {
      service: "شهادات الوفاة المقيدة",
      count: deaths.length,
      percentage: totalDocuments > 0 ? Math.round((deaths.length / totalDocuments) * 100) : 0,
      color: "bg-rose-600 dark:bg-rose-500",
    },
  ];

  const handleExport = () => {
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows: Array<Array<string | number>> = [
      ["التصنيف", "العدد", "النسبة"],
      ["إجمالي الوثائق المسجلة", totalDocuments, "100%"],
      ...serviceBreakdown.map((item) => [
        item.service,
        item.count,
        `${item.percentage}%`,
      ]),
      ["كادر وموظفو الفرع", employees.length, ""],
    ];

    const csv = "\uFEFF" + rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `civil-registry-report-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(true);
    if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    exportTimerRef.current = setTimeout(() => setExportNotice(false), 3000);
  };

  const chartItems: CapsuleBarItem[] = [
    {
      label: "البطاقات الشخصية",
      value: cards.length,
      accent: "coral",
      hint: `${serviceBreakdown[0].percentage}% من الإجمالي`,
    },
    {
      label: "القيود العائلية",
      value: families.length,
      accent: "teal",
      hint: `${serviceBreakdown[1].percentage}% من الإجمالي`,
    },
    {
      label: "شهادات الميلاد",
      value: births.length,
      accent: "mint",
      hint: `${serviceBreakdown[2].percentage}% من الإجمالي`,
    },
    {
      label: "شهادات الوفاة",
      value: deaths.length,
      accent: "teal",
      hint: `${serviceBreakdown[3].percentage}% من الإجمالي`,
    },
  ];

  const reportingPeriod = new Intl.DateTimeFormat("ar", {
    month: "long",
    year: "numeric",
    calendar: "gregory",
    numberingSystem: "latn",
  }).format(new Date());

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#147A77]" />
              <span>
                تقارير ومؤشرات السجل المدني • {user?.branchName || "الفرع المركزي"} • الفترة: {reportingPeriod}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              التقرير الإحصائي للوثائق والمعاملات
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              ملخص إحصائي للوثائق الصادرة وكادر الفرع.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="hw-coral-btn !px-5 !py-2.5"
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
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3.5 bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs flex items-center gap-2 font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>تم تصدير التقرير بصيغة CSV.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <StaggerItem className="lg:col-span-5">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between border-[#0C4A4E]/25 dark:border-[#BFE5DF]/25 shadow-none">
            <span className="text-sm text-[#456A6D] dark:text-[#BFE5DF]/85 font-bold">
              إجمالي الوثائق المسجلة
            </span>
            <div className="text-4xl font-black text-[#163D42] dark:text-white mt-2 tabular-nums">
              {loading ? "..." : <AnimatedCounter value={totalDocuments} locale="en-US" />}
            </div>
          </BentoCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                البطاقات الشخصية
              </span>
              <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={cards.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                القيود العائلية
              </span>
              <div className="text-2xl font-extrabold text-purple-700 dark:text-purple-300 mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={families.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none">
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                كادر وموظفو الفرع
              </span>
              <div className="text-2xl font-extrabold text-[#163D42] dark:text-white mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={employees.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>
        </div>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-6 p-6 rounded-xl flex flex-col justify-between gap-4 shadow-none">
          <div className="flex items-start gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#147A77] dark:text-[#BFE5DF] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold text-[#163D42] dark:text-white">
                المؤشر البياني للوثائق الصادرة
              </h3>
              <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
                توزيع البطاقات والقيود والوقائع الحيوية
              </p>
            </div>
          </div>

          <CapsuleBarChart items={chartItems} height={190} />
        </BentoCard>

        <BentoCard className="lg:col-span-6 p-6 rounded-xl space-y-5 shadow-none">
          <h3 className="text-sm font-extrabold text-[#163D42] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
            توزيع الوثائق الصادرة حسب النوع
          </h3>
          <div className="space-y-4">
            {serviceBreakdown.map((item, idx) => (
              <div key={idx} className="hw-glass-subtle p-3.5 space-y-2 text-xs">
                <div className="flex justify-between font-semibold text-[#163D42] dark:text-[#E6F1EE]">
                  <span>{item.service}</span>
                  <span className="font-mono tabular-nums font-bold">
                    {item.count.toLocaleString("en-US")} وثيقة ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#E7EEEB] dark:bg-[#031F21] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${item.color}`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>
      </div>

      <BentoCard className="p-6 rounded-xl space-y-4 shadow-none">
        <h3 className="text-sm font-extrabold text-[#163D42] dark:text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
          كادر الفرع المسؤول عن معالجة المعاملات
        </h3>
        <div className="hw-table-wrap">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-4">اسم الموظف</th>
                <th className="py-3.5 px-4">الرقم الوظيفي</th>
                <th className="py-3.5 px-4">الرقم الوطني</th>
                <th className="py-3.5 px-4">المسمى الوظيفي</th>
                <th className="py-3.5 px-4 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
                    لا يوجد موظفون مقيدون في هذا الفرع حالياً.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-white">
                      {emp.fullName}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#E6F1EE]">
                      {emp.roleLabel}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          emp.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                            : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40"
                        }`}
                      >
                        {emp.isActive ? "نشط" : "موقوف"}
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
