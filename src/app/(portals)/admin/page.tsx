"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Building2,
  ShieldCheck,
  CheckCircle2,
  ArrowUpRight,
  Plane,
  Car,
  HeartPulse,
  UserCheck,
  BookOpenCheck,
  RefreshCw,
  Loader2,
  Server,
  AlertCircle,
  BarChart3,
  Sparkles,
  UserCog,
} from "lucide-react";
import { adminService } from "@/lib/api/adminService";
import { useAutoRefresh } from "@/context/SettingsContext";
import {
  AdminDashboardMetrics,
  Organization,
  OrganizationBranch,
  OrganizationAdmin,
} from "@/types/admin";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

export default function SuperAdminOverviewPage() {
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [branches, setBranches] = useState<OrganizationBranch[]>([]);
  const [admins, setAdmins] = useState<OrganizationAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, orgsRes, branchesRes, adminsRes] =
        await Promise.allSettled([
          adminService.getDashboardMetrics(),
          adminService.getOrganizations(),
          adminService.getBranches(),
          adminService.getAdmins(),
        ]);

      if (m.status === "fulfilled") setMetrics(m.value);
      if (orgsRes.status === "fulfilled") setOrganizations(orgsRes.value.items);
      if (branchesRes.status === "fulfilled") setBranches(branchesRes.value);
      if (adminsRes.status === "fulfilled") setAdmins(adminsRes.value);

      // Log any individual failures for debugging
      [m, orgsRes, branchesRes, adminsRes].forEach((r, i) => {
        if (r.status === "rejected") {
          console.warn(`Dashboard call [${i}] failed:`, r.reason);
        }
      });
    } catch (err) {
      console.error("Failed to load admin metrics:", err);
      setError("تعذّر الاتصال بالخادم. تأكد من تشغيل الـ API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  useAutoRefresh(loadDashboardData);

  const getSectorIcon = (name: string) => {
    if (name.includes("أحوال")) return Building2;
    if (name.includes("جوازات") || name.includes("هجرة")) return Plane;
    if (name.includes("مرور")) return Car;
    if (name.includes("مستشفيات") || name.includes("صحية")) return HeartPulse;
    return Building2;
  };

  const getSectorBadge = (name: string) => {
    if (name.includes("أحوال"))
      return {
        label: "سجل مدني",
        bg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
      };
    if (name.includes("جوازات") || name.includes("هجرة"))
      return {
        label: "أمني / وثائق سفر",
        bg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
      };
    if (name.includes("مرور"))
      return {
        label: "أمني / سير ومرور",
        bg: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
      };
    if (name.includes("مستشفيات"))
      return {
        label: "صحي / طبي",
        bg: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
      };
    return {
      label: "حكومي",
      bg: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
    };
  };

  const activeBranchesCount = useMemo(
    () => branches.filter((b) => b.isActive).length,
    [branches]
  );

  const activeAdminsCount = useMemo(
    () => admins.filter((a) => a.isActive).length,
    [admins]
  );

  const capsuleChartItems = useMemo<CapsuleBarItem[]>(() => {
    if (organizations.length > 0) {
      const counts = organizations.map((org) => {
        const orgBranches = branches.filter((b) => b.organizationId === org.id);
        const orgAdmins = admins.filter((a) => a.organizationName === org.name);
        return {
          org,
          branchCount: orgBranches.length,
          activeBranchCount: orgBranches.filter((b) => b.isActive).length,
          adminCount: orgAdmins.length,
        };
      });

      const maxCount = Math.max(0, ...counts.map((c) => c.branchCount));
      let coralAssigned = false;

      return counts.map((item, idx) => {
        let accent: "coral" | "teal" | "mint" = idx % 2 === 0 ? "teal" : "mint";
        if (!coralAssigned && (item.branchCount === maxCount || (maxCount === 0 && idx === 0))) {
          accent = "coral";
          coralAssigned = true;
        }
        return {
          label: item.org.name,
          value: item.branchCount,
          accent,
          hint: `${item.activeBranchCount} نشط • ${item.adminCount} مدير`,
        };
      });
    }

    if (metrics?.agencyDistribution?.length) {
      return metrics.agencyDistribution.map((d, idx) => ({
        label: d.name,
        value: d.count,
        accent: idx === 0 ? "coral" : idx % 2 === 0 ? "mint" : "teal",
        hint: `${d.percentage}%`,
      }));
    }

    return [];
  }, [organizations, branches, admins, metrics]);

  return (
    <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      {/* Top Hero Bento Card */}
      <BentoCard variant="hero" className="rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-bold text-[#BFE5DF] tracking-wide">
                الإشراف والحوكمة المركزية — وزارة الداخلية
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              لوحة القيادة المركزية والسيادية
            </h1>
            <p className="text-xs sm:text-sm text-[#BFE5DF]/85 leading-relaxed">
              إدارة البنية التحتية، الفروع الحكومية، وتكليف مدراء الهيئات عبر قاعدة البيانات الموحدة بمنظور حوكمة لحظي.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={loadDashboardData}
                disabled={loading}
                title="تحديث البيانات اللحظية"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md transition-all cursor-pointer disabled:opacity-55"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <Link
                href="/admin/admins"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white border border-[#BFE5DF]/25 backdrop-blur-md text-xs font-bold transition-all"
              >
                <UserCheck className="w-4 h-4 text-[#BFE5DF]" />
                <span>تكليف مدراء الفروع</span>
              </Link>

              <Link href="/admin/agencies" className="v22-coral-btn">
                <Building2 className="w-4 h-4" />
                <span>إدارة الهيئات والفروع</span>
              </Link>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#BFE5DF]/80 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-[#FF6B35]" />
              <span>
                {loading
                  ? "جاري مزامنة المؤشرات السيادية..."
                  : `${organizations.length || 4} قطاعات • ${activeBranchesCount} فرع نشط • ${activeAdminsCount} مدير مكلف`}
              </span>
            </div>
          </div>
        </div>
      </BentoCard>

      {/* Error Alert Banner */}
      {error && (
        <BentoCard variant="subtle" className="rounded-2xl p-4 border-rose-300/60 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboardData}
            className="v22-pill-btn text-xs py-1.5 px-3"
          >
            إعادة المحاولة
          </button>
        </BentoCard>
      )}

      {/* 4-Column KPI Bento Row — Real Data from SQL Server */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Citizens in Central Database */}
        <StaggerItem>
          <BentoCard interactive className="p-6 rounded-3xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-[#052F31]/10 dark:bg-[#BFE5DF]/12 border border-[#052F31]/10 dark:border-[#BFE5DF]/20 flex items-center justify-center text-[#052F31] dark:text-[#BFE5DF]">
                  <Users className="w-6 h-6" />
                </div>
                <Link
                  href="/admin/citizens"
                  className="v22-pill-btn py-1 px-2.5 text-[11px]"
                >
                  <span>السجل المركزي</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <h3 className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1.5 font-semibold">
                المواطنون المقيدون في السجل المدني
              </h3>
              <p className="text-3xl text-[#163D42] dark:text-[#F1F6F4] font-black tracking-tight">
                {loading && metrics === null ? (
                  <span className="font-mono text-2xl opacity-50">—</span>
                ) : (
                  <AnimatedCounter value={metrics?.totalCitizens ?? 0} />
                )}
              </p>
            </div>
            <p className="text-[11px] text-[#456A6D] dark:text-[#93B4B1] font-medium mt-3 pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
              {loading && metrics === null
                ? "جاري جلب البيانات الحية..."
                : `حسابات بانتظار التفعيل: ${metrics?.pendingVerifications ?? 0}`}
            </p>
          </BentoCard>
        </StaggerItem>

        {/* KPI 2: Government Sectors */}
        <StaggerItem>
          <BentoCard interactive className="p-6 rounded-3xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-[#147A77]/12 dark:bg-[#178A86]/20 border border-[#147A77]/15 dark:border-[#BFE5DF]/20 flex items-center justify-center text-[#0C4A4E] dark:text-[#BFE5DF]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                  ثابتة سيادياً
                </span>
              </div>
              <h3 className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1.5 font-semibold">
                القطاعات الحكومية المركزية
              </h3>
              <p className="text-3xl text-[#163D42] dark:text-[#F1F6F4] font-black tracking-tight">
                <AnimatedCounter value={organizations.length || 4} />
              </p>
            </div>
            <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-3 pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
              الأحوال، الجوازات، المرور، المستشفيات
            </p>
          </BentoCard>
        </StaggerItem>

        {/* KPI 3: Branches Created */}
        <StaggerItem>
          <BentoCard interactive className="p-6 rounded-3xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF1E7] dark:bg-[#F97316]/15 border border-[#F97316]/20 flex items-center justify-center text-[#EA580C] dark:text-[#FDBA74]">
                  <Building2 className="w-6 h-6" />
                </div>
                <Link
                  href="/admin/agencies"
                  className="v22-pill-btn py-1 px-2.5 text-[11px]"
                >
                  <span>إدارة</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <h3 className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1.5 font-semibold">
                فروع ومراكز الخدمة المسجلة
              </h3>
              <p className="text-3xl text-[#163D42] dark:text-[#F1F6F4] font-black tracking-tight">
                <AnimatedCounter value={branches.length} />
              </p>
            </div>
            <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-3 pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
              النشطة حالياً:{" "}
              <span className="font-bold text-emerald-600 dark:text-emerald-300">
                {activeBranchesCount} فرع
              </span>
            </p>
          </BentoCard>
        </StaggerItem>

        {/* KPI 4: Assigned Admins */}
        <StaggerItem>
          <BentoCard interactive className="p-6 rounded-3xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 dark:bg-purple-400/15 border border-purple-500/20 flex items-center justify-center text-purple-700 dark:text-purple-300">
                  <UserCheck className="w-6 h-6" />
                </div>
                <Link
                  href="/admin/admins"
                  className="v22-pill-btn py-1 px-2.5 text-[11px]"
                >
                  <span>إدارة المدراء</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <h3 className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1.5 font-semibold">
                مدراء الفروع المكلفون
              </h3>
              <p className="text-3xl text-[#163D42] dark:text-[#F1F6F4] font-black tracking-tight">
                <AnimatedCounter value={admins.length} />
              </p>
            </div>
            <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-3 pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
              المكلفون بنشاط:{" "}
              <span className="font-bold text-purple-700 dark:text-purple-300">
                {activeAdminsCount} مدير
              </span>
            </p>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Signature Bento Split Row: Capsule Bar Chart + Live System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Capsule Bar Chart Card */}
        <BentoCard className="lg:col-span-7 p-6 rounded-3xl flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                  توزيع الفروع على القطاعات السيادية
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#93B4B1]">
                  مقارنة حية لعدد الفروع المسجلة والمدراء عبر كل هيئة حكومية
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="v22-coral-chip">أعلى تغطية</span>
              <span className="text-[11px] font-bold text-[#456A6D] dark:text-[#BFE5DF] bg-[#F1F6F4] dark:bg-[#07383B] px-2.5 py-1 rounded-full border border-[#E7EEEB] dark:border-[#BFE5DF]/15 tabular-nums">
                {branches.length} إجمالي الفروع
              </span>
            </div>
          </div>

          <div className="pt-2">
            {loading && capsuleChartItems.length === 0 ? (
              <div className="h-[230px] flex flex-col items-center justify-center gap-2 text-xs text-[#6D898A] dark:text-[#93B4B1]">
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                <span>جاري تحليل توزيع القطاعات...</span>
              </div>
            ) : capsuleChartItems.length === 0 ? (
              <div className="h-[230px] flex items-center justify-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
                لا توجد بيانات قطاعات متاحة للعرض حالياً
              </div>
            ) : (
              <CapsuleBarChart items={capsuleChartItems} height={190} />
            )}
          </div>
        </BentoCard>

        {/* System & Database Health */}
        <BentoCard className="lg:col-span-5 p-6 rounded-3xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                    حالة الخادم وقاعدة البيانات الحية
                  </h3>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                    جاهزية البنية التحتية المركزية
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                متصل
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="v22-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#BFE5DF]/80">محرك قاعدة البيانات:</span>
                <span className="text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  SQL Server (HuwiyatiDB)
                </span>
              </div>
              <div className="v22-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#BFE5DF]/80">واجهة برمجة التطبيقات (API):</span>
                <span className="text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  ASP.NET Core Web API
                </span>
              </div>
              <div className="v22-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#BFE5DF]/80">التشفير ورموز الدخول:</span>
                <span className="text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  JWT Bearer 256-bit
                </span>
              </div>
              <div className="v22-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#BFE5DF]/80">زمن استجابة الاستعلام:</span>
                <span className="font-mono text-[#163D42] dark:text-[#F1F6F4] font-bold tabular-nums">
                  {metrics?.serverLatencyMs ? `${metrics.serverLatencyMs} ms` : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12">
            <Link
              href="/admin/citizens"
              className="v22-pill-btn w-full py-2.5 justify-center"
            >
              <span>عرض السجل المركزي للمواطنين</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </BentoCard>
      </div>

      {/* Sovereign Overview of the 4 Main Government Sectors — Strictly High-level Overview */}
      <BentoCard className="p-6 rounded-3xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12 pb-4">
          <div>
            <h2 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4] flex items-center gap-2">
              <span>القطاعات الحكومية الخاضعة للرقابة والربط المركزي</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </h2>
            <p className="text-xs text-[#456A6D] dark:text-[#93B4B1] mt-0.5">
              متابعة جاهزية الفروع وتكليفات الإدارات دون التدخل في الأعمال التنفيذية للكاونترات والموظفين
            </p>
          </div>
          <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF] bg-[#F1F6F4] dark:bg-[#07383B] px-3 py-1 rounded-full border border-[#E7EEEB] dark:border-[#BFE5DF]/15 self-start sm:self-auto">
            نطاق صلاحيات السوبر أدمن
          </span>
        </div>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {organizations.map((org) => {
            const Icon = getSectorIcon(org.name);
            const badge = getSectorBadge(org.name);
            const orgBranches = branches.filter((b) => b.organizationId === org.id);
            const orgAdmins = admins.filter((a) => a.organizationName === org.name);

            return (
              <StaggerItem key={org.id}>
                <BentoCard
                  variant="subtle"
                  interactive
                  className="p-5 rounded-2xl h-full flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${badge.bg}`}>
                        {badge.label}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4] mb-3">
                      {org.name}
                    </h3>

                    <div className="space-y-2 text-xs text-[#456A6D] dark:text-[#93B4B1]">
                      <div className="flex justify-between py-1.5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
                        <span>الفروع المسجلة:</span>
                        <span className="font-mono font-bold text-[#052F31] dark:text-[#F1F6F4]">
                          <AnimatedCounter value={orgBranches.length} />
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
                        <span>المدراء المكلفون:</span>
                        <span className="font-mono font-bold text-[#052F31] dark:text-[#F1F6F4]">
                          <AnimatedCounter value={orgAdmins.length} />
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span>حالة الربط المركزي:</span>
                        <span className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          متصل
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/10">
                    <Link
                      href={`/admin/agencies?orgId=${org.id}`}
                      className="v22-pill-btn w-full justify-center text-xs"
                    >
                      <span>استعراض فروع القطاع</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </BentoCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </BentoCard>

      {/* Administrative Governance Shortcuts */}
      <BentoCard className="p-6 rounded-3xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
              مهام الحوكمة والقرارات الإدارية السيادية
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#93B4B1] mt-0.5">
              تعتمد المنظومة على إسناد القرارات للهيكل الإداري الرسمي وفق الصلاحيات المعرفة في الباكند.
            </p>
          </div>
        </div>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StaggerItem>
            <Link href="/admin/admins" className="block h-full">
              <BentoCard
                variant="subtle"
                interactive
                className="p-4 rounded-2xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4] group-hover:text-[#147A77] dark:group-hover:text-[#BFE5DF] transition-colors">
                    تكليف مدراء الفروع
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1 leading-relaxed">
                    إسناد مسؤولية فرع معين لمواطن بالرقم الوطني ونقله أو إعفائه رسمياً.
                  </p>
                </div>
              </BentoCard>
            </Link>
          </StaggerItem>

          <StaggerItem>
            <Link href="/admin/agencies" className="block h-full">
              <BentoCard
                variant="subtle"
                interactive
                className="p-4 rounded-2xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#FFF1E7] dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#FDBA74] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4] group-hover:text-[#EA580C] dark:group-hover:text-[#FDBA74] transition-colors">
                    إنشاء وتحديث الفروع
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1 leading-relaxed">
                    افتتاح فروع ميدانية جديدة، ربطها بالمحافظة والمديرية، وضبط بيانات الاتصال.
                  </p>
                </div>
              </BentoCard>
            </Link>
          </StaggerItem>

          <StaggerItem>
            <Link href="/admin/citizens" className="block h-full">
              <BentoCard
                variant="subtle"
                interactive
                className="p-4 rounded-2xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4] group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                    السجل الموحد للمواطنين
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1 leading-relaxed">
                    استعراض قاعدة بيانات المواطنين ومطابقة الأرقام الوطنية الحقيقية.
                  </p>
                </div>
              </BentoCard>
            </Link>
          </StaggerItem>

          <StaggerItem>
            <Link href="/admin/users" className="block h-full">
              <BentoCard
                variant="subtle"
                interactive
                className="p-4 rounded-2xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <UserCog className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4] group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                    حسابات المستخدمين الرقمية
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1 leading-relaxed">
                    متابعة الحسابات المسجلة وتفعيل الحسابات المعلقة مباشرة عبر السجل.
                  </p>
                </div>
              </BentoCard>
            </Link>
          </StaggerItem>
        </StaggerGrid>
      </BentoCard>

      {/* Live Summary: Recent Branches & Admins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Branches List */}
        <BentoCard className="p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#052F31] dark:text-[#BFE5DF] flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                  الفروع المسجلة
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                  آخر الفروع المنشأة في النظام
                </p>
              </div>
            </div>
            <Link
              href="/admin/agencies"
              className="v22-pill-btn py-1.5 px-3 text-xs"
            >
              <span>عرض الكل</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {branches.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#6D898A] dark:text-[#93B4B1]">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#147A77]" />
              ) : (
                "لا توجد فروع مسجلة بعد"
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {branches.slice(0, 5).map((b) => (
                <div
                  key={b.id}
                  className="v22-glass-subtle px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#052F31] dark:text-[#F1F6F4] truncate">
                      {b.branchName}
                    </p>
                    <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] truncate">
                      {b.organizationName} — {b.governorate}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 ${
                      b.isActive
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                    }`}
                  >
                    {b.isActive ? "نشط" : "معطل"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </BentoCard>

        {/* Admins List */}
        <BentoCard className="p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 dark:bg-purple-400/15 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                  مدراء الفروع المكلّفون
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                  المدراء المعينون على الفروع
                </p>
              </div>
            </div>
            <Link
              href="/admin/admins"
              className="v22-pill-btn py-1.5 px-3 text-xs"
            >
              <span>عرض الكل</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {admins.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#6D898A] dark:text-[#93B4B1]">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#147A77]" />
              ) : (
                "لا يوجد مدراء مكلّفون بعد"
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {admins.slice(0, 5).map((a) => (
                <div
                  key={a.employeeId}
                  className="v22-glass-subtle px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#052F31] dark:text-[#F1F6F4] truncate">
                      {a.fullName}
                    </p>
                    <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] truncate">
                      {a.branchName} — {a.organizationName}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 ${
                      a.isActive
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                        : "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20"
                    }`}
                  >
                    {a.isActive ? "نشط" : "معطل"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </BentoCard>
      </div>
    </div>
  );
}
