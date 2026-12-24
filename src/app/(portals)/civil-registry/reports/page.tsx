"use client";

import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Download,
  CheckCircle2,
  RefreshCw,
  Users,
  CreditCard,
  Baby,
  HeartCrack,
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
      color: "bg-[#0C4A4E] dark:bg-[#178A86]",
      icon: CreditCard,
      iconCls: "text-[#0C4A4E] dark:text-white",
    },
    {
      service: "القيود والسجلات العائلية",
      count: families.length,
      percentage: totalDocuments > 0 ? Math.round((families.length / totalDocuments) * 100) : 0,
      color: "bg-[#147A77] dark:bg-[#20C373]",
      icon: Users,
      iconCls: "text-[#147A77] dark:text-white",
    },
    {
      service: "شهادات الميلاد المسجلة",
      count: births.length,
      percentage: totalDocuments > 0 ? Math.round((births.length / totalDocuments) * 100) : 0,
      color: "bg-sky-600 dark:bg-sky-400",
      icon: Baby,
      iconCls: "text-sky-600 dark:text-white",
    },
    {
      service: "شهادات الوفاة المقيدة",
      count: deaths.length,
      percentage: totalDocuments > 0 ? Math.round((deaths.length / totalDocuments) * 100) : 0,
      color: "bg-[#C8433E] dark:bg-[#FF5A52]",
      icon: HeartCrack,
      iconCls: "text-[#C8433E] dark:text-white",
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
              <span className="hw-gold-dot" />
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
            className="p-3.5 bg-emerald-500/10 dark:bg-[#20C373]/12 border border-emerald-500/20 dark:border-[#20C373]/25 text-[#126B58] dark:text-[#20C373] rounded-xl text-xs flex items-center gap-2 font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>تم تصدير التقرير بصيغة CSV.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <StaggerItem className="lg:col-span-5">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between shadow-none hw-gold-accent-line dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-[#456A6D] dark:text-[#8E9B9D] font-bold flex items-center gap-2">
                <span className="hw-gold-dot" />
                <span>إجمالي الوثائق المسجلة</span>
              </span>
              <span className="hw-gold-badge">سجل موثق</span>
            </div>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-2 tabular-nums">
              {loading ? "..." : <AnimatedCounter value={totalDocuments} locale="en-US" />}
            </div>
          </BentoCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                البطاقات الشخصية
              </span>
              <div className="text-2xl font-extrabold text-[#126B58] dark:text-[#20C373] mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={cards.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                القيود العائلية
              </span>
              <div className="text-2xl font-extrabold text-purple-700 dark:text-purple-300 mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={families.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                كادر وموظفو الفرع
              </span>
              <div className="text-2xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] mt-2 tabular-nums">
                {loading ? "..." : <AnimatedCounter value={employees.length} locale="en-US" />}
              </div>
            </BentoCard>
          </StaggerItem>
        </div>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-6 p-6 rounded-xl flex flex-col justify-between gap-4 shadow-none dark:border-white/[0.08]">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                المؤشر البياني للوثائق الصادرة
              </h3>
              <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                توزيع البطاقات والقيود والوقائع الحيوية
              </p>
            </div>
          </div>

          <CapsuleBarChart items={chartItems} height={190} />
        </BentoCard>

        <BentoCard className="lg:col-span-6 p-6 rounded-xl space-y-5 shadow-none dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
            </div>
            <h3 className="text-sm font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
              توزيع الوثائق الصادرة حسب النوع
            </h3>
          </div>
          <div className="space-y-3">
            {serviceBreakdown.map((item, idx) => {
              const ItemIcon = item.icon;
              return (
                <div
                  key={idx}
                  className="hw-glass-subtle p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex justify-between items-center font-semibold text-[#163D42] dark:text-[#F4F7F7] pb-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                    <span className="flex items-center gap-2">
                      <ItemIcon className={`w-4 h-4 shrink-0 ${item.iconCls}`} />
                      <span>{item.service}</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold">
                      {item.count.toLocaleString("en-US")} وثيقة ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-[#E2EAE7] dark:bg-[#121718] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${item.color}`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </BentoCard>
      </div>

      <BentoCard className="p-6 rounded-xl space-y-4 shadow-none dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
          </div>
          <h3 className="text-sm font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
            كادر الفرع المسؤول عن معالجة المعاملات
          </h3>
        </div>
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
                  <td colSpan={5} className="py-8 text-center text-[#6D898A] dark:text-[#8E9B9D]">
                    لا يوجد موظفون مقيدون في هذا الفرع حالياً.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      {emp.fullName}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#7FD8D1]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                      {emp.roleLabel}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          emp.isActive
                            ? "bg-emerald-500/10 text-[#126B58] border-emerald-500/20 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25"
                            : "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25"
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
