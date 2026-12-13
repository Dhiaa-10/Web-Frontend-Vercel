"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Car,
  Users,
  Eye,
  Activity,
  UserCheck,
  RefreshCw,
  AlertCircle,
  Phone,
  Mail,
  BarChart3,
  AlertTriangle,
  CreditCard,
  ArrowUpLeft,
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

export default function TrafficDashboardPage() {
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

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await employeesService.getEmployees();
      if (res.isSuccess) {
        setEmployees(res.employees);
        if (res.branchName) setBranchName(res.branchName);
      } else {
        setLoadError(res.message || "تعذر تحميل بيانات كادر الفرع.");
      }
    } catch {
      setLoadError("تعذر الاتصال بالخادم لتحميل بيانات الفرع.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeOfficers = employees.filter((e) => e.isActive);
  const inactiveOfficers = employees.filter((e) => !e.isActive);
  const readinessRate =
    employees.length > 0
      ? Math.round((activeOfficers.length / employees.length) * 100)
      : 0;

  const emailVerifiedCount = employees.filter((e) => Boolean(e.email)).length;
  const phoneVerifiedCount = employees.filter((e) => Boolean(e.phoneNumber)).length;
  const chartMax = Math.max(employees.length, 1);

  const chartItems: CapsuleBarItem[] = [
    {
      label: "إجمالي الكادر",
      value: loading ? 0 : employees.length,
      max: chartMax,
      accent: "teal",
      hint: "ضابط وفاحص",
    },
    {
      label: "على رأس العمل",
      value: loading ? 0 : activeOfficers.length,
      max: chartMax,
      accent: "coral",
      hint: "نشط ميدانياً",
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
      value: loading ? 0 : phoneVerifiedCount,
      max: chartMax,
      accent: "teal",
      hint: "تواصل مباشر",
    },
    {
      label: "بريد موثق",
      value: loading ? 0 : emailVerifiedCount,
      max: chartMax,
      accent: "mint",
      hint: "بريد رسمي",
    },
  ];

  const quickModules = [
    {
      title: "إدارة ضباط ودوريات المرور",
      subtitle: "تكليف، تنشيط وإيقاف الصلاحيات الميدانية",
      href: "/traffic/employees",
      icon: Users,
      live: true,
    },
    {
      title: "تقارير الجاهزية والإحصاء",
      subtitle: "مؤشرات الكادر الميداني ونسب التشغيل",
      href: "/traffic/reports",
      icon: BarChart3,
      live: true,
    },
    {
      title: "سجل وضبط المخالفات",
      subtitle: "الاستعلام عن الإشعارات واللوحات",
      href: "/traffic/violations",
      icon: AlertTriangle,
      live: false,
    },
    {
      title: "رخص القيادة",
      subtitle: "التحقق من سريان الرخص بالرقم الوطني",
      href: "/traffic/licenses",
      icon: CreditCard,
      live: false,
    },
    {
      title: "سجل المركبات والملكيات",
      subtitle: "الاستعلام برقم اللوحة والفحص الدوري",
      href: "/traffic/vehicles",
      icon: Car,
      live: false,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] backdrop-blur-md">
                <Activity className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] animate-pulse" />
                <span>الرقابة المرورية وكادر السير الميداني</span>
              </span>
              {reportPeriod && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/8 border border-white/15 text-[#BFE5DF]/90 tabular-nums">
                  فترة التقرير: {reportPeriod}
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight font-headline-lg">
              إدارة المرور - {branchName}
            </h1>
            <p className="text-[#BFE5DF]/85 text-sm md:text-base leading-relaxed">
              إدارة كادر وضباط المرور، التكليف الإداري المعتمد، ومتابعة الجاهزية التشغيلية للفرع.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-[#BFE5DF]/25 text-[#BFE5DF] transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/traffic/reports"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-semibold transition-all backdrop-blur-md"
            >
              <BarChart3 className="w-4 h-4 text-[#BFE5DF]" />
              <span>التقارير التشغيلية</span>
            </Link>
            <Link href="/traffic/employees" className="hw-coral-btn">
              <Users className="w-4 h-4" />
              <span>إدارة كادر الفرع</span>
            </Link>
          </div>
        </div>
      </BentoCard>

      {loadError && (
        <BentoCard
          variant="subtle"
          className="rounded-xl p-4 border-rose-300/60 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="hw-pill-btn text-xs py-1.5 px-3"
          >
            إعادة المحاولة
          </button>
        </BentoCard>
      )}

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard variant="mint" interactive className="rounded-xl p-6 h-full flex flex-col justify-between border-[#0C4A4E]/25 dark:border-[#BFE5DF]/25">
            <span className="text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mb-2 block">
              نسبة الجاهزية التشغيلية
            </span>
            <div>
              <div className="text-4xl sm:text-5xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg tabular-nums">
                {loading ? (
                  <span className="text-2xl opacity-60">...</span>
                ) : (
                  <AnimatedCounter value={readinessRate} suffix="%" />
                )}
              </div>
              <div className="text-xs text-[#147A77] dark:text-[#BFE5DF]/80 mt-2 font-medium">
                من القوة الميدانية المعتمدة
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2 block">
              إجمالي قوة وكادر الفرع
            </span>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg tabular-nums">
                {loading ? (
                  <span className="text-xl text-[#6D898A]">...</span>
                ) : (
                  <AnimatedCounter value={employees.length} />
                )}
              </div>
              <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1">
                ضابط وفاحص مسجل بالفرع
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2 block">
              ضباط على رأس العمل (نشط)
            </span>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 font-headline-lg tabular-nums">
                {loading ? (
                  <span className="text-xl text-[#6D898A]">...</span>
                ) : (
                  <AnimatedCounter value={activeOfficers.length} />
                )}
              </div>
              <div className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-1">
                صلاحيات ميدانية ورصد معتمدة
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2 block">
              حسابات موقوفة أو مجازة
            </span>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#0C4A4E] dark:text-[#BFE5DF] font-headline-lg tabular-nums">
                {loading ? (
                  <span className="text-xl text-[#6D898A]">...</span>
                ) : (
                  <AnimatedCounter value={inactiveOfficers.length} />
                )}
              </div>
              <div className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 mt-1">
                معطل مؤقتاً لأسباب إدارية
              </div>
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="hw-coral-chip">مؤشر الجاهزية</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#0C4A4E] dark:text-white">
                توزيع الجاهزية واكتمال بيانات الكادر
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                مقارنة القوة المسجلة مقابل الضباط النشطين واكتمال قنوات التواصل المعتمدة
              </p>
            </div>
            <Link
              href="/traffic/reports"
              className="hw-pill-btn text-xs py-1.5 px-3"
            >
              <span>التفاصيل</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <CapsuleBarChart items={chartItems} height={195} />
        </BentoCard>

        <BentoCard className="lg:col-span-5 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0C4A4E] dark:text-white">
                وحدات بوابة المرور
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                انتقال سريع للأنظمة التشغيلية والاستعلام
              </p>
            </div>
            <div className="p-2 rounded-lg bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF]">
              <Car className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-2.5">
            {quickModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="hw-glass-subtle hw-interactive flex items-center justify-between gap-3 p-3 rounded-xl group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#163D42] dark:text-[#F1F6F4] truncate">
                        {mod.title}
                      </div>
                      <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] truncate">
                        {mod.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={
                        mod.live
                          ? "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                          : "px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/12 text-amber-800 dark:text-amber-200 border border-amber-500/20"
                      }
                    >
                      {mod.live ? "مفعل" : "غير مفعّل"}
                    </span>
                    <ArrowUpLeft className="w-3.5 h-3.5 text-[#6D898A] dark:text-[#BFE5DF]/70 group-hover:text-[#0C4A4E] dark:group-hover:text-white transition-colors" />
                  </div>
                </Link>
              );
            })}
          </div>
        </BentoCard>
      </div>

      <BentoCard className="rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0C4A4E] dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>كادر وضباط الفرع المعتمدون</span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
              بيانات الكادر الميداني المسجل في الفرع
            </p>
          </div>
          <Link
            href="/traffic/employees"
            className="hw-pill-btn text-xs py-1.5 px-3.5 tabular-nums"
          >
            <span>عرض كافة الموظفين ({employees.length})</span>
            <Eye className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="hw-table-wrap rounded-xl">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-4">اسم الضابط</th>
                <th className="py-3.5 px-4">الرقم العسكري / الوظيفي</th>
                <th className="py-3.5 px-4">الرقم الوطني الموحد</th>
                <th className="py-3.5 px-4">الدور والمسمى الوظيفي</th>
                <th className="py-3.5 px-4">بيانات الاتصال</th>
                <th className="py-3.5 px-4 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#456A6D] dark:text-[#BFE5DF]/75">
                    <RefreshCw className="w-4 h-4 animate-spin inline-block ml-2 text-[#147A77] dark:text-[#BFE5DF]" />
                    جاري تحميل كادر الفرع...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#456A6D] dark:text-[#BFE5DF]/75">
                    لا يوجد موظفون مسجلون في هذا الفرع حالياً.
                  </td>
                </tr>
              ) : (
                employees.slice(0, 6).map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-[#F1F6F4]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold text-xs shrink-0">
                          {emp.fullName.slice(0, 1)}
                        </div>
                        <div>
                          <div>{emp.fullName}</div>
                          <div className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-normal font-mono">
                            {emp.branchName || branchName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-4 font-semibold">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/15 text-[11px]">
                        <Car className="w-3 h-3" />
                        {emp.roleLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#BFE5DF]/80 space-y-0.5">
                      <div className="flex items-center gap-1 font-mono tabular-nums text-[10px]">
                        <Phone className="w-2.5 h-2.5 opacity-60" />
                        <span>{emp.phoneNumber || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1 font-mono text-[10px]">
                        <Mail className="w-2.5 h-2.5 opacity-60" />
                        <span className="truncate max-w-[140px]">{emp.email || "—"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          emp.isActive
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-[#147A77]/12 text-[#0C4A4E] dark:text-[#BFE5DF] border-[#147A77]/25"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            emp.isActive ? "bg-emerald-500" : "bg-[#147A77]"
                          }`}
                        />
                        {emp.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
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
