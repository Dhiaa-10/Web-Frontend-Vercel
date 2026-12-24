"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import {
  Users,
  CreditCard,
  CheckCircle2,
  ArrowUpRight,
  ShieldCheck,
  RefreshCw,
  Eye,
  Plus,
  FileCheck2,
  UserCheck,
  BarChart3,
  Clock,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import {
  BirthCertificateDto,
  DeathCertificateDto,
  NationalIdCardDto,
  FamilySummaryDto,
  CivilServiceRequest,
} from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import { RemainingDurationBadge } from "@/components/shared/RemainingDurationBadge";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

const REQUEST_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  Issued: {
    label: "تم الإصدار",
    cls: "bg-emerald-500/10 text-[#126B58] border-emerald-500/20 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25",
  },
  Approved: {
    label: "معتمد",
    cls: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:border-sky-400/25",
  },
  UnderReview: {
    label: "قيد المراجعة",
    cls: "bg-[#147A77]/10 text-[#0C4A4E] border-[#147A77]/20 dark:bg-[#178A86]/15 dark:text-[#7FD8D1] dark:border-[#178A86]/25",
  },
  Rejected: {
    label: "مرفوض",
    cls: "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25",
  },
  Cancelled: {
    label: "ملغي",
    cls: "bg-[#163D42]/[0.06] text-[#456A6D] border-[#163D42]/12 dark:bg-[#8E9B9D]/12 dark:text-[#8E9B9D] dark:border-[#8E9B9D]/20",
  },
  Pending: {
    label: "قيد الانتظار",
    cls: "bg-[#C29B48]/11 text-[#8A6A24] border-[#C29B48]/28 dark:bg-[#D9B462]/13 dark:text-[#D9B462] dark:border-[#D9B462]/30",
  },
};

function CivilRegistryDashboardContent() {
  const { user } = useAuth();

  const [cards, setCards] = useState<NationalIdCardDto[]>([]);
  const [families, setFamilies] = useState<FamilySummaryDto[]>([]);
  const [births, setBirths] = useState<BirthCertificateDto[]>([]);
  const [deaths, setDeaths] = useState<DeathCertificateDto[]>([]);
  const [recentRequests, setRecentRequests] = useState<CivilServiceRequest[]>([]);
  const [totalRequestsCount, setTotalRequestsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, fRes, bRes, dRes, reqRes] = await Promise.allSettled([
        civilRegistryService.getNationalIdCards(),
        civilRegistryService.getFamilies(),
        civilRegistryService.getBirthCertificates(),
        civilRegistryService.getDeathCertificates(),
        civilRegistryService.getServiceRequests({ page: 1, pageSize: 8 }),
      ]);
      setCards(cRes.status === "fulfilled" ? cRes.value : []);
      setFamilies(fRes.status === "fulfilled" ? fRes.value : []);
      setBirths(bRes.status === "fulfilled" ? bRes.value : []);
      setDeaths(dRes.status === "fulfilled" ? dRes.value : []);
      const reqData =
        reqRes.status === "fulfilled" ? reqRes.value : { items: [], totalCount: 0 };
      setRecentRequests(reqData.items || []);
      setTotalRequestsCount(reqData.totalCount || reqData.items?.length || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const isSuperAdmin = !user || user.role === "SUPER_ADMIN" || !user.branchId;
  const showAll = isSuperAdmin || viewScope === "all";
  const userBranchId = user?.branchId?.toLowerCase();
  const userBranchName = user?.branchName?.trim().toLowerCase();

  const branchCards = showAll
    ? cards
    : cards.filter(
        (c) =>
          (c.issuingBranchId && c.issuingBranchId.toLowerCase() === userBranchId) ||
          (userBranchName && c.branchName && c.branchName.trim().toLowerCase() === userBranchName)
      );

  const branchFamilies = showAll
    ? families
    : families.filter(
        (f) =>
          (f.issuingBranchId && f.issuingBranchId.toLowerCase() === userBranchId) ||
          (userBranchName && f.branchName && f.branchName.trim().toLowerCase() === userBranchName)
      );

  // BirthCertificateDto only carries hospitalBranchId, so civil registry dashboards display the central birth registry.
  const branchBirths = births;

  const branchDeaths = showAll
    ? deaths
    : deaths.filter(
        (d) =>
          (d.issuingBranchId && d.issuingBranchId.toLowerCase() === userBranchId) ||
          (userBranchName && d.issuingBranchName && d.issuingBranchName.trim().toLowerCase() === userBranchName)
      );

  const totalActiveCards = branchCards.filter((c) => c.status === "Active" || !c.status).length;
  const totalFamilies = branchFamilies.length;
  const totalBirths = branchBirths.length;
  const totalDeaths = branchDeaths.length;
  const pendingRequestsCount = recentRequests.filter(
    (r) => r.status === "Pending" || r.status === "UnderReview"
  ).length;

  const chartItems: CapsuleBarItem[] = [
    {
      label: "البطاقات السارية",
      value: totalActiveCards,
      accent: "coral",
      hint: `من أصل ${branchCards.length}`,
    },
    {
      label: "القيود العائلية",
      value: totalFamilies,
      accent: "teal",
      hint: "سجلات أسر معتمدة",
    },
    {
      label: "شهادات الميلاد",
      value: totalBirths,
      accent: "mint",
      hint: "قيد مركزي",
    },
    {
      label: "شهادات الوفاة",
      value: totalDeaths,
      accent: "teal",
      hint: "وقائع مثبتة",
    },
    {
      label: "طلبات الخدمة",
      value: totalRequestsCount,
      accent: "mint",
      hint: `${pendingRequestsCount} بانتظار المراجعة`,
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
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-8 shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="hw-gold-dot" />
              <span>
                مصلحة الأحوال المدنية والسجل المدني • {user?.branchName || "الفرع المركزي"} • الفترة: {reportingPeriod}
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-white leading-tight">
              لوحة تحكم ومؤشرات السجل المدني
            </h1>

            <p className="text-sm text-[#BFE5DF]/85 leading-relaxed">
              متابعة البطاقات الشخصية والقيود العائلية والوقائع الحيوية وطلبات المواطنين.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {!isSuperAdmin && user?.branchName && (
                <div className="hw-segmented">
                  <button
                    type="button"
                    onClick={() => setViewScope("branch")}
                    data-active={viewScope === "branch"}
                    className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                  >
                    فرعنا فقط ({user.branchName})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewScope("all")}
                    data-active={viewScope === "all"}
                    className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                  >
                    كافة الفروع
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-60"
                title="تحديث البيانات"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
                <span>تحديث المؤشرات</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <Link
              href="/civil-registry/requests"
              className="hw-coral-btn !px-6 !py-3 text-xs sm:text-sm"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>
                مراجعة الطلبات المعلقة
                {pendingRequestsCount > 0 ? ` (${pendingRequestsCount})` : ""}
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            <div className="flex flex-wrap items-center gap-2 justify-start lg:justify-end">
              <Link
                href="/civil-registry/id-cards"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all backdrop-blur-xs"
              >
                <Plus className="w-3.5 h-3.5 text-[#BFE5DF]" />
                <span>إصدار بطاقة شخصية</span>
              </Link>

              <Link
                href="/civil-registry/activations"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all backdrop-blur-xs"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#BFE5DF]" />
                <span>تفعيل حساب مواطن</span>
              </Link>
            </div>
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <StaggerItem className="lg:col-span-5">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between shadow-none hw-gold-accent-line dark:border-white/[0.08]">
            <div className="flex justify-between items-center gap-2 mb-3">
              <p className="text-sm text-[#456A6D] dark:text-[#8E9B9D] font-bold flex items-center gap-2">
                <span className="hw-gold-dot" />
                <span>البطاقات الشخصية السارية</span>
              </p>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-[#126B58] border border-emerald-500/20 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25">
                سارية
              </span>
            </div>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums tracking-tight">
              <AnimatedCounter value={totalActiveCards} locale="en-US" />
            </div>
            <p className="text-xs text-[#6D898A] dark:text-[#8E8F90] mt-3 tabular-nums">
              من إجمالي {branchCards.length.toLocaleString("en-US")} بطاقة مسجلة بالنطاق
            </p>
          </BentoCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <div className="flex justify-between items-center gap-2 mb-3">
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  القيود والبطاقات العائلية
                </p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-700 border border-purple-500/20 dark:bg-purple-400/12 dark:text-purple-300 dark:border-purple-400/25 shrink-0">
                  معتمدة
                </span>
              </div>
              <div className="text-2xl font-extrabold text-purple-900 dark:text-purple-300 tabular-nums">
                <AnimatedCounter value={totalFamilies} locale="en-US" />
              </div>
              <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
                عقود زواج وسجلات أسر موثقة
              </p>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <div className="flex justify-between items-center gap-2 mb-3">
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  شهادات الميلاد الصادرة
                </p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-700 border border-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:border-sky-400/25 shrink-0">
                  مقيد
                </span>
              </div>
              <div className="text-2xl font-extrabold text-sky-800 dark:text-sky-300 tabular-nums">
                <AnimatedCounter value={totalBirths} locale="en-US" />
              </div>
              <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
                أرقام وطنية ممنوحة للمواليد
              </p>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <div className="flex justify-between items-center gap-2 mb-3">
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                  شهادات الوفاة المسجلة
                </p>
                <span className="hw-coral-chip shrink-0">مثبت</span>
              </div>
              <div className="text-2xl font-extrabold text-[#C8433E] dark:text-[#FF5A52] tabular-nums">
                <AnimatedCounter value={totalDeaths} locale="en-US" />
              </div>
              <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
                إيقاف قيود وتحديث سجلات
              </p>
            </BentoCard>
          </StaggerItem>
        </div>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BentoCard className="lg:col-span-7 p-6 rounded-xl flex flex-col justify-between gap-4 shadow-none dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                  التوزيع الإحصائي لوثائق ومعاملات السجل المدني
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                  توزيع الإصدارات والقيود في النطاق المحدد
                </p>
              </div>
            </div>

            <Link
              href="/civil-registry/reports"
              className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
            >
              <span>التقارير التفصيلية</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
            </Link>
          </div>

          <CapsuleBarChart items={chartItems} height={195} />
        </BentoCard>

        <BentoCard className="lg:col-span-5 p-6 rounded-xl flex flex-col justify-between gap-4 shadow-none dark:border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                  أحدث طلبات الخدمة الواردة
                </h3>
                <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                  أحدث الطلبات الواردة للمراجعة
                </p>
              </div>
            </div>

            <Link
              href="/civil-registry/requests"
              className="text-xs font-bold text-[#147A77] dark:text-[#7FD8D1] hover:underline flex items-center gap-1"
            >
              <span>الكل</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
            </Link>
          </div>

          <div className="space-y-2.5 flex-1">
            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                <RefreshCw className="w-4 h-4 animate-spin text-[#147A77]" />
                <span>جاري تحميل الطلبات...</span>
              </div>
            ) : recentRequests.length === 0 ? (
              <div className="hw-glass-subtle p-6 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                <Clock className="w-7 h-7 mx-auto mb-2 opacity-60 text-[#147A77] dark:text-[#8E8F90]" />
                لا توجد طلبات خدمة واردة حالياً.
              </div>
            ) : (
              recentRequests.slice(0, 4).map((req) => {
                const badge = REQUEST_STATUS_BADGE[req.status] || REQUEST_STATUS_BADGE.Pending;
                return (
                  <Link
                    key={req.id}
                    href="/civil-registry/requests"
                    className="hw-glass-subtle hw-interactive p-3 flex items-center justify-between gap-3 block"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums font-bold text-[11px] text-[#0C4A4E] dark:text-[#7FD8D1]">
                          {req.requestNumber}
                        </span>
                        <span className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
                          {req.personFullName}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] truncate mt-0.5">
                        {req.serviceName}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </BentoCard>
      </div>

      <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StaggerItem>
          <Link href="/civil-registry/id-cards" className="block h-full">
            <BentoCard interactive className="p-5 rounded-xl h-full group flex items-center justify-between gap-3 shadow-none dark:border-white/[0.08]">
              <div>
                <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] font-semibold">
                  الهوية الوطنية والبطاقات الشخصية
                </div>
                <h4 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7] mt-1">
                  إدارة البطاقات الشخصية
                </h4>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
                  إصدار، تجديد، ومعاينة رقمية للبطاقة
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
              </div>
            </BentoCard>
          </Link>
        </StaggerItem>

        <StaggerItem>
          <Link href="/civil-registry/families" className="block h-full">
            <BentoCard interactive className="p-5 rounded-xl h-full group flex items-center justify-between gap-3 shadow-none dark:border-white/[0.08]">
              <div>
                <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] font-semibold">
                  السجل العائلي والزواج
                </div>
                <h4 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7] mt-1">
                  القيود والبطاقات العائلية
                </h4>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
                  إصدار بطاقة عائلية وشجرة الأسرة
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
              </div>
            </BentoCard>
          </Link>
        </StaggerItem>

        <StaggerItem>
          <Link href="/civil-registry/vital-events" className="block h-full">
            <BentoCard variant="mint" interactive className="p-5 rounded-xl h-full group flex items-center justify-between gap-3 shadow-none">
              <div>
                <div className="text-xs font-semibold opacity-80">
                  السجل المدني المركزي
                </div>
                <h4 className="text-base font-extrabold mt-1">
                  الوقائع الحيوية الرسمية
                </h4>
                <p className="text-xs opacity-80 mt-1">
                  شهادات الميلاد والوفاة
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462]" />
              </div>
            </BentoCard>
          </Link>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-6 rounded-xl space-y-4 shadow-none dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
            </div>
            <h3 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
              آخر البطاقات الشخصية الصادرة
            </h3>
          </div>

          <Link
            href="/civil-registry/id-cards"
            className="hw-pill-btn !px-4 !py-2 text-xs"
          >
            <span>عرض كافة البطاقات</span>
            <ArrowUpRight className="w-4 h-4 text-[#2C2C2E] dark:text-white" />
          </Link>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center items-center gap-2 text-[#6D898A] dark:text-[#8E9B9D] text-xs">
            <RefreshCw className="w-4 h-4 animate-spin text-[#147A77]" />
            <span>جاري تحميل السجلات...</span>
          </div>
        ) : branchCards.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
            {!isSuperAdmin
              ? "لا توجد بطاقات مسجلة لهذا الفرع حالياً."
              : "لا توجد بطاقات مسجلة حالياً."}
          </div>
        ) : (
          <div className="hw-table-wrap">
            <table className="w-full text-right">
              <thead>
                <tr>
                  <th className="py-3.5 px-4">اسم المواطن</th>
                  <th className="py-3.5 px-4">الرقم الوطني الدائم</th>
                  <th className="py-3.5 px-4">فرع الإصدار</th>
                  <th className="py-3.5 px-4">تاريخ الإصدار</th>
                  <th className="py-3.5 px-4">تاريخ الانتهاء</th>
                  <th className="py-3.5 px-4">المدة المتبقية</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {branchCards.slice(0, 5).map((card) => (
                  <tr key={card.id}>
                    <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      {card.fullName}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#126B58] dark:text-[#20C373]">
                      {card.nationalNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                      {card.branchName || "مصلحة الأحوال المدنية"}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                      <span dir="ltr" className="inline-block">
                        {formatDate(card.issueDate)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                      <span dir="ltr" className="inline-block">
                        {formatDate(card.expiryDate)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <RemainingDurationBadge
                        expiryDate={card.expiryDate}
                        status={card.status}
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-[#126B58] dark:text-[#20C373] bg-emerald-500/10 dark:bg-[#20C373]/12 px-2.5 py-0.5 rounded-full font-bold text-[10px] border border-emerald-500/20 dark:border-[#20C373]/25">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{card.status || "سارية"}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Link
                        href="/civil-registry/id-cards"
                        className="hw-pill-btn !px-3 !py-1.5 text-[11px]"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                        <span>معاينة</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </BentoCard>
    </div>
  );
}

export default function CivilRegistryDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
          جاري تحميل لوحة التحكم...
        </div>
      }
    >
      <CivilRegistryDashboardContent />
    </Suspense>
  );
}
