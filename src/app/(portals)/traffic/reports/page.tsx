"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BarChart3,
  Users,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Clock,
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
  const [branchName, setBranchName] = useState(user.branchName || "مرور أمانة العاصمة");

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await employeesService.getEmployees();
      if (res.isSuccess) {
        setEmployees(res.employees);
        if (res.branchName) setBranchName(res.branchName);
      }
    } catch {
      // empty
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
      : 100;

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
      {/* Hero Page Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] backdrop-blur-md">
                <BarChart3 className="w-3.5 h-3.5 text-[#FF6B35]" />
                <span>التقارير الإحصائية والتشغيلية المعتمدة</span>
              </span>
              <span className="text-xs text-white/75">| {branchName}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              تقرير الجاهزية التشغيلية والقوة الميدانية
            </h1>
            <p className="text-[#BFE5DF]/85 text-sm md:text-base">
              إحصائيات كادر الفرع، نسب التفعيل، ومؤشرات التوزيع الميداني المعتمدة في الخادم
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-[#BFE5DF]/25 text-[#BFE5DF] transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
              title="تحديث التقارير"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link href="/traffic/employees" className="v22-coral-btn">
              <Users className="w-4 h-4" />
              <span>كادر الفرع</span>
            </Link>
          </div>
        </div>
      </BentoCard>

      {/* Backend Alignment Notice */}
      <BentoCard
        variant="subtle"
        className="rounded-2xl p-4 sm:p-5 border-amber-500/25 bg-amber-500/10 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 flex items-start gap-3"
      >
        <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <p className="font-bold text-amber-900 dark:text-amber-200 text-sm">
            ملاحظة إحصائية: تقارير مستخرجة من قاعدة البيانات الحية
          </p>
          <p className="text-[#456A6D] dark:text-[#BFE5DF]/85 leading-relaxed">
            تمت مطابقة هذا التقرير ليعتمد حصراً على سجلات الكادر الميداني المعتمدة في الخادم عبر{" "}
            <code className="font-mono bg-white/75 dark:bg-[#031F21]/80 px-1.5 py-0.5 rounded text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/10 dark:border-[#BFE5DF]/20">
              /api/v1/Employees
            </code>
            . تم استبعاد أي أرقام عشوائية أو غير مبنية على الخادم.
          </p>
        </div>
      </BentoCard>

      {/* Summary KPI Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                إجمالي الكادر المقيد بالفرع
              </span>
              <div className="p-2 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={employees.length} />}
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1">
              ضباط وموظفون مسجلون
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                القوة الميدانية النشطة
              </span>
              <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={activeOfficers.length} />}
            </div>
            <div className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-1">
              على رأس العمل
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                حسابات موقوفة / مجازة
              </span>
              <div className="p-2 rounded-xl bg-[#F97316]/12 text-[#EA580C] dark:text-[#FDBA74]">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#EA580C] dark:text-[#FDBA74] font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={inactiveOfficers.length} />}
            </div>
            <div className="text-xs text-[#B76648] dark:text-[#FDBA74]/80 mt-1">
              موقوفة مؤقتاً عن الرصد
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard variant="mint" interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                نسبة الجاهزية الميدانية
              </span>
              <div className="p-2 rounded-xl bg-white/60 dark:bg-[#052F31]/60 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={readinessRate} suffix="%" />}
            </div>
            <div className="text-xs text-[#147A77] dark:text-[#BFE5DF]/80 mt-1 font-medium">
              نسبة التشغيل الفعلي
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Bento Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="v22-coral-chip">التحليل البصري للكادر</span>
                <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                  محدث لحظياً
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#0C4A4E] dark:text-white">
                توزيع القوة التشغيلية وبيانات الاتصال
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                رسم إحصائي يقارن القوة النشطة والموقوفة واكتمال السجلات في فرع {branchName}
              </p>
            </div>
          </div>

          <CapsuleBarChart items={chartItems} height={195} />
        </BentoCard>

        <BentoCard className="lg:col-span-5 rounded-3xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0C4A4E] dark:text-white">
                مؤشرات الكفاءة والتوثيق
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                النسب المئوية المستخرجة من بيانات الفرع الفعلية
              </p>
            </div>
            <div className="p-2 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF]">
              <Activity className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-4">
            {/* Metric 1 */}
            <div className="v22-glass-subtle p-4 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F1F6F4] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                  جاهزية التفعيل الميداني
                </span>
                <span className="font-mono text-[#0C4A4E] dark:text-[#BFE5DF]">
                  {loading ? "..." : `${readinessRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E7EEEB] dark:bg-[#031F21] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0C4A4E] to-[#178A86] transition-all duration-500"
                  style={{ width: `${loading ? 0 : readinessRate}%` }}
                />
              </div>
            </div>

            {/* Metric 2 */}
            <div className="v22-glass-subtle p-4 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F1F6F4] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#F97316]" />
                  توثيق أرقام الهاتف المباشرة
                </span>
                <span className="font-mono text-[#EA580C] dark:text-[#FDBA74]">
                  {loading ? "..." : `${phoneRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E7EEEB] dark:bg-[#031F21] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#FF6B35] transition-all duration-500"
                  style={{ width: `${loading ? 0 : phoneRate}%` }}
                />
              </div>
            </div>

            {/* Metric 3 */}
            <div className="v22-glass-subtle p-4 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#163D42] dark:text-[#F1F6F4] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                  تغطية البريد الإلكتروني الرسمي
                </span>
                <span className="font-mono text-[#0C4A4E] dark:text-[#BFE5DF]">
                  {loading ? "..." : `${emailRate}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E7EEEB] dark:bg-[#031F21] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#147A77] to-[#45B0A8] transition-all duration-500"
                  style={{ width: `${loading ? 0 : emailRate}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12 flex items-center justify-between text-xs">
            <span className="text-[#6D898A] dark:text-[#93B4B1]">نطاق التقرير الحالي:</span>
            <span className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">{branchName}</span>
          </div>
        </BentoCard>
      </div>
    </div>
  );
}
