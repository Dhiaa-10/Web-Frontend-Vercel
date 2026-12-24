"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BarChart3,
  Users,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Activity,
  Phone,
  Mail,
} from "lucide-react";
import { employeesService } from "@/lib/api/employeesService";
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

export default function TrafficReportsPage() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [branchName, setBranchName] = useState(user.branchName || "فرع المرور");
  const [reportPeriod, setReportPeriod] = useState("");

  useEffect(() => {
    setReportPeriod(
      new Intl.DateTimeFormat("ar-EG", {
        calendar: "gregory",
        numberingSystem: "latn",
        month: "long",
        year: "numeric",
      }).format(new Date())
    );
  }, []);

  const loadReports = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await employeesService.getEmployees();
      if (res.isSuccess) {
        setEmployees(res.employees);
        if (res.branchName) setBranchName(res.branchName);
      } else {
        setLoadError(res.message || "تعذر تحميل بيانات التقارير.");
      }
    } catch {
      setLoadError("تعذر الاتصال بالخادم لتحميل بيانات التقارير.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const activeOfficers = employees.filter((e) => e.isActive);
  const inactiveOfficers = employees.filter((e) => !e.isActive);
  const readinessRate =
    employees.length > 0
      ? Math.round((activeOfficers.length / employees.length) * 100)
      : 0;

  const phoneVerified = employees.filter((e) => Boolean(e.phoneNumber)).length;
  const emailVerified = employees.filter((e) => Boolean(e.email)).length;
  const phoneRate =
    employees.length > 0 ? Math.round((phoneVerified / employees.length) * 100) : 0;
  const emailRate =
    employees.length > 0 ? Math.round((emailVerified / employees.length) * 100) : 0;

  const chartMax = Math.max(employees.length, 1);

  const chartItems: CapsuleBarItem[] = [
    {
      label: "إجمالي الكادر",
      value: loading ? 0 : employees.length,
      max: chartMax,
      accent: "teal",
      hint: "المقيد بالفرع",
    },
    {
      label: "على رأس العمل",
      value: loading ? 0 : activeOfficers.length,
      max: chartMax,
      accent: "coral",
      hint: "القوة النشطة",
    },
    {
      label: "موقوف / مجاز",
      value: loading ? 0 : inactiveOfficers.length,
      max: chartMax,
      accent: "mint",
      hint: "معلق مؤقتاً",
    },
    {
      label: "هاتف موثق",
      value: loading ? 0 : phoneVerified,
      max: chartMax,
      accent: "teal",
      hint: "اتصال مباشر",
    },
    {
      label: "بريد موثق",
      value: loading ? 0 : emailVerified,
      max: chartMax,
      accent: "mint",
      hint: "بريد إلكتروني",
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-[#E2EAE7] backdrop-blur-md">
                <BarChart3 className="w-3.5 h-3.5 text-[#D9B462]" />
                <span>التقارير الإحصائية والتشغيلية</span>
              </span>
              <span className="text-xs text-white/75">| {branchName}</span>
              {reportPeriod && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/8 border border-white/15 text-white/80 tabular-nums">
                  فترة التقرير: {reportPeriod}
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              تقرير الجاهزية التشغيلية والقوة الميدانية
            </h1>
            <p className="text-white/75 text-sm md:text-base">
              إحصائيات كادر الفرع، نسب التفعيل، ومؤشرات الجاهزية الميدانية.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
              title="تحديث التقارير"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link href="/traffic/employees" className="hw-coral-btn">
              <Users className="w-4 h-4" />
              <span>كادر الفرع</span>
            </Link>
          </div>
        </div>
      </BentoCard>

      {loadError && (
        <BentoCard
          variant="subtle"
          className="rounded-xl p-4 border-[#C8433E]/30 dark:border-[#FF5A52]/30 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#C8433E] dark:text-[#FF5A52]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadReports}
            className="hw-pill-btn text-xs py-1.5 px-3"
          >
            إعادة المحاولة
          </button>
        </BentoCard>
      )}

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard variant="mint" interactive className="hw-gold-accent-line rounded-xl p-6 h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
            <span className="text-xs font-bold text-[#0C4A4E] dark:text-[#F4F7F7] mb-2 flex items-center gap-2">
              <span className="hw-gold-dot" />
              <span>نسبة الجاهزية الميدانية</span>
            </span>
            <div className="text-4xl sm:text-5xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={readinessRate} suffix="%" />}
            </div>
            <div className="text-xs text-[#147A77] dark:text-[#8E9B9D] mt-2 font-medium">
              نسبة التشغيل
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              إجمالي الكادر المقيد بالفرع
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={employees.length} />}
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] mt-1">
              ضباط وموظفون مسجلون
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              القوة الميدانية النشطة
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#126B58] dark:text-[#20C373] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={activeOfficers.length} />}
            </div>
            <div className="text-xs text-[#126B58]/80 dark:text-[#20C373]/80 mt-1">
              على رأس العمل
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              حسابات موقوفة / مجازة
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={inactiveOfficers.length} />}
            </div>
            <div className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
              موقوفة مؤقتاً عن الرصد
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="hw-coral-chip">توزيع الكادر</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#163D42] dark:text-[#F4F7F7]">
                توزيع القوة التشغيلية وبيانات الاتصال
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                مقارنة القوة النشطة والموقوفة واكتمال السجلات في {branchName}
              </p>
            </div>
          </div>

          <CapsuleBarChart items={chartItems} height={195} />
        </BentoCard>

        <BentoCard className="lg:col-span-5 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#163D42] dark:text-[#F4F7F7]">
                مؤشرات الكفاءة والتوثيق
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                النسب المئوية لبيانات الفرع
              </p>
            </div>
            <div className="p-2 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90]">
              <Activity className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
            </div>
          </div>

          <div className="space-y-4">
            <div className="hw-glass-subtle p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#147A77] dark:text-white" />
                  جاهزية التفعيل الميداني
                </span>
                <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#F4F7F7]">
                  {loading ? "..." : `${readinessRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E2EAE7] dark:bg-[#121718] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0C4A4E] dark:bg-[#178A86] transition-all duration-500"
                  style={{ width: `${loading ? 0 : readinessRate}%` }}
                />
              </div>
            </div>

            <div className="hw-glass-subtle p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#147A77] dark:text-white" />
                  توثيق أرقام الهاتف المباشرة
                </span>
                <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#F4F7F7]">
                  {loading ? "..." : `${phoneRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E2EAE7] dark:bg-[#121718] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#147A77] dark:bg-[#178A86] transition-all duration-500"
                  style={{ width: `${loading ? 0 : phoneRate}%` }}
                />
              </div>
            </div>

            <div className="hw-glass-subtle p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#147A77] dark:text-white" />
                  تغطية البريد الإلكتروني الرسمي
                </span>
                <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#F4F7F7]">
                  {loading ? "..." : `${emailRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E2EAE7] dark:bg-[#121718] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#178A86] transition-all duration-500"
                  style={{ width: `${loading ? 0 : emailRate}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between text-xs">
            <span className="text-[#6D898A] dark:text-[#8E9B9D]">نطاق التقرير الحالي:</span>
            <span className="font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">{branchName}</span>
          </div>
        </BentoCard>
      </div>
    </div>
  );
}
