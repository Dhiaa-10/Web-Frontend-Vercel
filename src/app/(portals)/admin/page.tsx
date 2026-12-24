"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Building2,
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

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        adminService.getDashboardMetrics(),
        adminService.getOrganizations(),
        adminService.getBranches(),
        adminService.getAdmins(),
      ]);
      const [m, orgsRes, branchesRes, adminsRes] = results;

      if (m.status === "fulfilled") setMetrics(m.value);
      if (orgsRes.status === "fulfilled") setOrganizations(orgsRes.value.items);
      if (branchesRes.status === "fulfilled") setBranches(branchesRes.value);
      if (adminsRes.status === "fulfilled") setAdmins(adminsRes.value);

      if (results.every((r) => r.status === "rejected")) {
        setError("تعذّر الاتصال بالخادم. يرجى المحاولة لاحقاً.");
      }
    } catch (err) {
      console.error("Failed to load admin metrics:", err);
      setError("تعذّر الاتصال بالخادم. يرجى المحاولة لاحقاً.");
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
        bg: "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25",
      };
    if (name.includes("جوازات") || name.includes("هجرة"))
      return {
        label: "أمني / وثائق سفر",
        bg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
      };
    if (name.includes("مرور"))
      return {
        label: "أمني / سير ومرور",
        bg: "bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#9A762D] dark:text-[#D9B462] border-[#C29B48]/25 dark:border-[#D9B462]/25",
      };
    if (name.includes("مستشفيات"))
      return {
        label: "صحي / طبي",
        bg: "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/20 dark:border-[#FF5A52]/25",
      };
    return {
      label: "حكومي",
      bg: "bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border-[#E2EAE7] dark:border-white/[0.08]",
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
      <BentoCard variant="hero" className="rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
                <span className="hw-gold-dot animate-pulse" />
                <span className="text-[11px] font-bold text-[#E2EAE7] tracking-wide">
                  الإشراف المركزي - وزارة الداخلية
                </span>
              </div>
              {reportPeriod && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/8 border border-white/15 text-[11px] font-medium text-white/80 tabular-nums">
                  فترة التقرير: {reportPeriod}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              لوحة القيادة المركزية
            </h1>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              إدارة القطاعات الحكومية والفروع وتكليف مدراء الهيئات عبر النظام الموحد.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={loadDashboardData}
                disabled={loading}
                title="تحديث البيانات"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md transition-all cursor-pointer disabled:opacity-55"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <Link
                href="/admin/admins"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md text-xs font-bold transition-all"
              >
                <UserCheck className="w-4 h-4 text-white/90" />
                <span>تكليف مدراء الفروع</span>
              </Link>

              <Link href="/admin/agencies" className="hw-coral-btn">
                <Building2 className="w-4 h-4" />
                <span>إدارة الهيئات والفروع</span>
              </Link>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-white/80 font-medium tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#20C373]" />
              <span>
                {loading
                  ? "جاري تحديث المؤشرات..."
                  : `${organizations.length} قطاعات • ${activeBranchesCount} فرع نشط • ${activeAdminsCount} مدير مكلف`}
              </span>
            </div>
          </div>
        </div>
      </BentoCard>

      {error && (
        <BentoCard variant="subtle" className="rounded-xl p-4 border-[#C8433E]/30 dark:border-[#FF5A52]/30 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#C8433E] dark:text-[#FF5A52]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboardData}
            className="hw-pill-btn text-xs py-1.5 px-3"
          >
            إعادة المحاولة
          </button>
        </BentoCard>
      )}

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard interactive className="hw-gold-accent-line p-6 rounded-xl h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
            <div>
              <div className="flex justify-between items-center gap-2 mb-3">
                <h3 className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold flex items-center gap-2">
                  <span className="hw-gold-dot" />
                  <span>المواطنون المقيدون في السجل المدني</span>
                </h3>
                <Link
                  href="/admin/citizens"
                  className="hw-pill-btn py-1 px-2.5 text-[11px]"
                >
                  <span>السجل المركزي</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                </Link>
              </div>
              <p className="text-4xl sm:text-5xl text-[#163D42] dark:text-[#F4F7F7] font-black tracking-tight tabular-nums">
                {loading && metrics === null ? (
                  <span className="font-mono text-3xl opacity-50">—</span>
                ) : (
                  <AnimatedCounter value={metrics?.totalCitizens ?? 0} />
                )}
              </p>
            </div>
            <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] font-medium mt-4 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center gap-1.5 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#147A77] dark:bg-[#178A86]" />
              {loading && metrics === null
                ? "جاري تحميل البيانات..."
                : `حسابات بانتظار التفعيل: ${metrics?.pendingVerifications ?? 0}`}
            </p>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center gap-2 mb-2">
                <h3 className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  القطاعات الحكومية
                </h3>
                <span className="text-[10px] font-bold text-[#126B58] dark:text-[#20C373] bg-[#126B58]/10 dark:bg-[#20C373]/12 px-2 py-0.5 rounded-full border border-[#126B58]/20 dark:border-[#20C373]/25">
                  معتمدة
                </span>
              </div>
              <p className="text-2xl sm:text-3xl text-[#163D42] dark:text-[#F4F7F7] font-black tracking-tight tabular-nums">
                {loading && organizations.length === 0 ? (
                  <span className="font-mono text-2xl opacity-50">—</span>
                ) : (
                  <AnimatedCounter value={organizations.length} />
                )}
              </p>
            </div>
            <p
              className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-3 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 truncate"
              title={organizations.map((o) => o.name).join("، ")}
            >
              {organizations.length > 0
                ? organizations.map((o) => o.name).join("، ")
                : loading
                  ? "جاري التحميل..."
                  : "لا توجد قطاعات مسجلة"}
            </p>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center gap-2 mb-2">
                <h3 className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  الفروع المسجلة
                </h3>
                <Link
                  href="/admin/agencies"
                  className="hw-pill-btn py-0.5 px-2 text-[10px]"
                >
                  <span>إدارة</span>
                  <ArrowUpRight className="w-3 h-3 text-[#2C2C2E] dark:text-white" />
                </Link>
              </div>
              <p className="text-2xl sm:text-3xl text-[#163D42] dark:text-[#F4F7F7] font-black tracking-tight tabular-nums">
                <AnimatedCounter value={branches.length} />
              </p>
            </div>
            <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-3 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 tabular-nums">
              النشطة حالياً:{" "}
              <span className="font-bold text-[#126B58] dark:text-[#20C373]">
                {activeBranchesCount} فرع
              </span>
            </p>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center gap-2 mb-2">
                <h3 className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  مدراء الفروع
                </h3>
                <Link
                  href="/admin/admins"
                  className="hw-pill-btn py-0.5 px-2 text-[10px]"
                >
                  <span>المدراء</span>
                  <ArrowUpRight className="w-3 h-3 text-[#2C2C2E] dark:text-white" />
                </Link>
              </div>
              <p className="text-2xl sm:text-3xl text-[#163D42] dark:text-[#F4F7F7] font-black tracking-tight tabular-nums">
                <AnimatedCounter value={admins.length} />
              </p>
            </div>
            <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-3 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 tabular-nums">
              المكلفون بنشاط:{" "}
              <span className="font-bold text-[#147A77] dark:text-[#178A86]">
                {activeAdminsCount} مدير
              </span>
            </p>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-7 p-6 rounded-xl flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  توزيع الفروع على القطاعات
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                  عدد الفروع المسجلة والمدراء لكل هيئة حكومية
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hw-coral-chip">أعلى تغطية</span>
              <span className="text-[11px] font-bold text-[#456A6D] dark:text-[#8E9B9D] bg-[#F0F5F4] dark:bg-[#212A2D] px-2.5 py-1 rounded-full border border-[#E2EAE7] dark:border-white/[0.08] tabular-nums">
                {branches.length} إجمالي الفروع
              </span>
            </div>
          </div>

          <div className="pt-2">
            {loading && capsuleChartItems.length === 0 ? (
              <div className="h-[230px] flex flex-col items-center justify-center gap-2 text-xs text-[#6D898A] dark:text-[#8E8F90]">
                <Loader2 className="w-6 h-6 animate-spin text-[#147A77] dark:text-[#178A86]" />
                <span>جاري تحميل توزيع القطاعات...</span>
              </div>
            ) : capsuleChartItems.length === 0 ? (
              <div className="h-[230px] flex items-center justify-center text-xs text-[#6D898A] dark:text-[#8E8F90]">
                لا توجد بيانات قطاعات متاحة للعرض حالياً
              </div>
            ) : (
              <CapsuleBarChart items={capsuleChartItems} height={190} />
            )}
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-5 p-6 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5 text-[#126B58] dark:text-[#20C373]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    ملخص الحالة التشغيلية
                  </h3>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
                    مؤشرات الاتصال والتشغيل
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  error
                    ? "text-[#C8433E] dark:text-[#FF5A52] bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border-[#C8433E]/20 dark:border-[#FF5A52]/25"
                    : loading
                      ? "text-[#9A762D] dark:text-[#D9B462] bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border-[#C29B48]/25 dark:border-[#D9B462]/25"
                      : "text-[#126B58] dark:text-[#20C373] bg-[#126B58]/10 dark:bg-[#20C373]/12 border-[#126B58]/20 dark:border-[#20C373]/25"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    error
                      ? "bg-[#C8433E] dark:bg-[#FF5A52]"
                      : loading
                        ? "bg-[#C29B48] dark:bg-[#D9B462] animate-pulse"
                        : "bg-[#126B58] dark:bg-[#20C373] animate-pulse"
                  }`}
                />
                {error ? "غير متصل" : loading ? "جاري التحديث" : "متصل"}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="hw-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">نسبة الفروع النشطة:</span>
                <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] font-bold tabular-nums">
                  {branches.length > 0
                    ? `${Math.round((activeBranchesCount / branches.length) * 100)}% (${activeBranchesCount}/${branches.length})`
                    : "—"}
                </span>
              </div>
              <div className="hw-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">المدراء النشطون:</span>
                <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] font-bold tabular-nums">
                  {admins.length > 0 ? `${activeAdminsCount} / ${admins.length}` : "—"}
                </span>
              </div>
              <div className="hw-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">حسابات بانتظار التفعيل:</span>
                <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] font-bold tabular-nums">
                  {metrics ? metrics.pendingVerifications : "—"}
                </span>
              </div>
              <div className="hw-glass-subtle px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-[#456A6D] dark:text-[#8E9B9D]">زمن استجابة الخادم:</span>
                <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] font-bold tabular-nums">
                  {metrics?.serverLatencyMs ? `${metrics.serverLatencyMs} ms` : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
            <Link
              href="/admin/citizens"
              className="hw-pill-btn w-full py-2.5 justify-center"
            >
              <span>عرض السجل المركزي للمواطنين</span>
              <ArrowUpRight className="w-4 h-4 text-[#2C2C2E] dark:text-white" />
            </Link>
          </div>
        </BentoCard>
      </div>

      <BentoCard className="p-6 rounded-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-4">
          <div>
            <h2 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-2">
              <span>القطاعات الحكومية الخاضعة للرقابة والربط المركزي</span>
              <span className="w-2 h-2 rounded-full bg-[#126B58] dark:bg-[#20C373]" />
            </h2>
            <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
              متابعة جاهزية الفروع وتكليفات المدراء على مستوى القطاعات.
            </p>
          </div>
          <span className="hw-gold-badge self-start sm:self-auto">
            <span className="hw-gold-dot" />
            <span>صلاحيات المشرف العام</span>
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
                  className="p-5 rounded-xl h-full flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center">
                        <Icon className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${badge.bg}`}>
                        {badge.label}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] mb-3">
                      {org.name}
                    </h3>

                    <div className="space-y-2 text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                      <div className="flex justify-between py-1.5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                        <span>الفروع المسجلة:</span>
                        <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
                          <AnimatedCounter value={orgBranches.length} />
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                        <span>المدراء المكلفون:</span>
                        <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
                          <AnimatedCounter value={orgAdmins.length} />
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span>حالة الربط المركزي:</span>
                        <span className="text-[#126B58] dark:text-[#20C373] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          متصل
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                    <Link
                      href={`/admin/agencies?orgId=${org.id}`}
                      className="hw-pill-btn w-full justify-center text-xs"
                    >
                      <span>استعراض فروع القطاع</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                    </Link>
                  </div>
                </BentoCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </BentoCard>

      <BentoCard className="p-6 rounded-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
              المهام الإدارية السريعة
            </h3>
          </div>
        </div>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StaggerItem>
            <Link href="/admin/admins" className="block h-full">
              <BentoCard
                variant="subtle"
                interactive
                className="p-4 rounded-xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] group-hover:text-[#147A77] dark:group-hover:text-[#178A86] transition-colors">
                    تكليف مدراء الفروع
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-1 leading-relaxed">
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
                className="p-4 rounded-xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] group-hover:text-[#147A77] dark:group-hover:text-[#178A86] transition-colors">
                    إنشاء وتحديث الفروع
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-1 leading-relaxed">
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
                className="p-4 rounded-xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-5 h-5 text-[#126B58] dark:text-[#20C373]" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] group-hover:text-[#126B58] dark:group-hover:text-[#20C373] transition-colors">
                    السجل الموحد للمواطنين
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-1 leading-relaxed">
                    استعراض بيانات المواطنين والتحقق من الأرقام الوطنية.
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
                className="p-4 rounded-xl h-full flex items-start gap-3 group"
              >
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                  <UserCog className="w-5 h-5 text-sky-700 dark:text-sky-400" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                    حسابات المستخدمين الرقمية
                  </h4>
                  <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-1 leading-relaxed">
                    متابعة الحسابات المسجلة وتفعيل الحسابات المعلقة مباشرة عبر السجل.
                  </p>
                </div>
              </BentoCard>
            </Link>
          </StaggerItem>
        </StaggerGrid>
      </BentoCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BentoCard className="p-6 rounded-xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center">
                <Building2 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  الفروع المسجلة
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                  آخر الفروع المنشأة في النظام
                </p>
              </div>
            </div>
            <Link
              href="/admin/agencies"
              className="hw-pill-btn py-1.5 px-3 text-xs"
            >
              <span>عرض الكل</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
            </Link>
          </div>

          {branches.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#6D898A] dark:text-[#8E8F90]">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#147A77] dark:text-[#178A86]" />
              ) : (
                "لا توجد فروع مسجلة بعد"
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {branches.slice(0, 5).map((b) => (
                <div
                  key={b.id}
                  className="hw-glass-subtle px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] truncate">
                      {b.branchName}
                    </p>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] truncate">
                      {b.organizationName} - {b.governorate}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 ${
                      b.isActive
                        ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25"
                        : "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/20 dark:border-[#FF5A52]/25"
                    }`}
                  >
                    {b.isActive ? "نشط" : "معطل"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </BentoCard>

        <BentoCard className="p-6 rounded-xl">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-[#C29B48] dark:text-[#D9B462]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  مدراء الفروع المكلّفون
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                  المدراء المعينون على الفروع
                </p>
              </div>
            </div>
            <Link
              href="/admin/admins"
              className="hw-pill-btn py-1.5 px-3 text-xs"
            >
              <span>عرض الكل</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
            </Link>
          </div>

          {admins.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#6D898A] dark:text-[#8E8F90]">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#147A77] dark:text-[#178A86]" />
              ) : (
                "لا يوجد مدراء مكلّفون بعد"
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {admins.slice(0, 5).map((a) => (
                <div
                  key={a.employeeId}
                  className="hw-glass-subtle px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] truncate">
                      {a.fullName}
                    </p>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] truncate">
                      {a.branchName} - {a.organizationName}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 ${
                      a.isActive
                        ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25"
                        : "bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border-[#E2EAE7] dark:border-white/[0.08]"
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
