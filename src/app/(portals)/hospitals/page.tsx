"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Stethoscope,
  Baby,
  History,
  Search,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Bed,
  Eye,
  UserCheck,
  Loader2,
  Activity,
  AlertOctagon,
  ArrowUpLeft,
  Sparkles,
} from "lucide-react";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { employeesService } from "@/lib/api/employeesService";
import { HospitalDashboardMetrics } from "@/types/hospitals";
import { Employee } from "@/types/admin";
import { useAuth } from "@/context/AuthContext";
import { formatDateTime } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
  CapsuleBarChart,
  type CapsuleBarItem,
} from "@/components/motion";

export default function HospitalsDashboardPage() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<HospitalDashboardMetrics | null>(null);
  const [metricsUnavailable, setMetricsUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [staffList, setStaffList] = useState<Employee[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [patientSearch, setPatientSearch] = useState("");

  useEffect(() => {
    // Load dashboard metrics
    async function loadMetrics() {
      try {
        const m = await hospitalService.getDashboardMetrics();
        setMetrics(m);
      } catch (err) {
        if (err instanceof ServiceUnavailableError) {
          setMetricsUnavailable(true);
        } else {
          console.error("Failed to load hospital metrics:", err);
        }
      } finally {
        setLoading(false);
      }
    }

    // Load real staff list from backend
    async function loadStaff() {
      try {
        const result = await employeesService.getEmployees();
        if (result.isSuccess) {
          setStaffList(result.employees.filter((e) => e.isActive).slice(0, 8));
        }
      } catch (err) {
        console.error("Failed to load staff list:", err);
      } finally {
        setStaffLoading(false);
      }
    }

    loadMetrics();
    loadStaff();
  }, []);

  const chartItems: CapsuleBarItem[] = useMemo(() => {
    const vitalEvents = metrics?.registeredVitalEventsCount ?? 0;
    const births = metrics?.monthlyBirthsCount ?? 0;
    const deaths = metrics?.monthlyDeathsCount ?? 0;
    const doctors = metrics?.activeDoctorsCount ?? staffList.length;
    const inpatients = metrics?.activeInpatients ?? 0;
    const accessLogs = metrics?.accessLogsCount ?? 0;

    return [
      { label: "الوقائع", value: vitalEvents, accent: "teal", hint: "إجمالي الأحداث" },
      { label: "المواليد", value: births, accent: "mint", hint: "مواليد الشهر" },
      { label: "الوفيات", value: deaths, accent: "coral", hint: "وفيات الشهر" },
      { label: "الكادر", value: doctors, accent: "teal", hint: "الأطباء النشطون" },
      { label: "المنومون", value: inpatients, accent: "mint", hint: "المرضى المنومون" },
      { label: "التدقيق", value: accessLogs, accent: "teal", hint: "سجلات الوصول" },
    ];
  }, [metrics, staffList.length]);

  const trimmedNid = patientSearch.trim();
  const recordsHref = trimmedNid
    ? `/hospitals/records?nid=${encodeURIComponent(trimmedNid)}`
    : "/hospitals/records";
  const emergencyHref = trimmedNid
    ? `/hospitals/emergency?nid=${encodeURIComponent(trimmedNid)}`
    : "/hospitals/emergency";

  return (
    <div className="space-y-6 pb-4">
      {/* 1. Hero Bento Card */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md text-[11px] font-bold text-[#BFE5DF]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>منظومة السجلات الطبية والوقائع الحيوية • ربط مركزي مع الأحوال المدنية</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              {user.branchName || "بوابة هيئة المستشفيات والمنشآت الصحية"}
            </h1>

            <p className="text-xs md:text-sm text-[#BFE5DF]/85 leading-relaxed">
              لوحة القيادة الصحية لإدارة السجلات الطبية الإلكترونية الموحدة (EHR)، الاستجابة الفورية لفرز الطوارئ، وتوثيق المواليد والوفيات مباشرة عبر الشبكة الوطنية.
            </p>
          </div>

          {/* Hero Primary Coral CTA + Secondary Glass Pills */}
          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <Link href="/hospitals/vital-events" className="v22-coral-btn">
              <Baby className="w-4 h-4" />
              <span>تسجيل واقعة حيوية</span>
            </Link>

            <Link
              href="/hospitals/emergency"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/30 text-white text-xs font-bold backdrop-blur-md transition-all active:scale-95"
            >
              <AlertOctagon className="w-4 h-4 text-rose-300" />
              <span>فرز طوارئ</span>
            </Link>

            <Link
              href="/hospitals/records"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold backdrop-blur-md transition-all active:scale-95"
            >
              <Search className="w-4 h-4 text-[#BFE5DF]" />
              <span>السجل الطبي</span>
            </Link>
          </div>
        </div>

        {/* Integrated Frosted Quick Patient National ID Triage Lookup Bar */}
        <div className="mt-6 pt-5 border-t border-white/15 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2.5 text-[#BFE5DF] font-bold text-xs shrink-0">
            <div className="p-2 rounded-xl bg-white/10 border border-white/15">
              <Stethoscope className="w-4 h-4 text-[#BFE5DF]" />
            </div>
            <span>استعلام فوري عن مريض:</span>
          </div>

          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#BFE5DF]/70" />
            <input
              type="text"
              autoComplete="off"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="أدخل الرقم الوطني للمريض (مثال: 01010000001)..."
              className="w-full bg-white/10 border border-white/20 rounded-full pr-10 pl-4 py-2.5 text-xs text-white placeholder:text-[#BFE5DF]/65 focus:outline-none focus:ring-2 focus:ring-[#BFE5DF]/50 focus:bg-white/15 font-mono transition"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={recordsHref}
              className="px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold rounded-full transition-all flex items-center gap-1.5 backdrop-blur-md"
            >
              <span>فتح السجل الطبي</span>
              <Eye className="w-3.5 h-3.5 text-[#BFE5DF]" />
            </Link>
            <Link
              href={emergencyHref}
              className="px-4 py-2.5 bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/30 text-white text-xs font-bold rounded-full transition-all flex items-center gap-1.5 backdrop-blur-md"
            >
              <span>إسعاف عاجل</span>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
            </Link>
          </div>
        </div>
      </BentoCard>

      {/* 2. KPI Bento Row */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Vital Events */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center border border-[#0C4A4E]/10 dark:border-[#BFE5DF]/15">
                  <Baby className="w-6 h-6" />
                </div>
                <span className="v22-coral-chip">
                  <TrendingUp className="w-3 h-3" />
                  الوقائع الحيوية
                </span>
              </div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1">
                الأحداث الحيوية المسجلة
              </h3>
              <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.registeredVitalEventsCount ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex justify-between text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>
                مواليد:{" "}
                <strong className="text-[#0C4A4E] dark:text-[#BFE5DF] font-mono tabular-nums">
                  {metrics?.monthlyBirthsCount ?? "—"}
                </strong>
              </span>
              <span>
                وفيات:{" "}
                <strong className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                  {metrics?.monthlyDeathsCount ?? "—"}
                </strong>
              </span>
            </div>
          </BentoCard>
        </StaggerItem>

        {/* KPI 2: Active Doctors */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center border border-emerald-500/20">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                  طاقم مصرح له
                </span>
              </div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1">
                الأطباء والكادر الطبي النشط
              </h3>
              <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  <AnimatedCounter value={staffList.length} />
                ) : (
                  <AnimatedCounter value={metrics?.activeDoctorsCount ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex justify-between text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>
                إجمالي الكادر:{" "}
                <strong className="text-[#0C4A4E] dark:text-[#BFE5DF] font-mono tabular-nums">
                  {metrics?.totalAuthorizedStaff ?? (staffLoading ? "—" : staffList.length)}
                </strong>
              </span>
            </div>
          </BentoCard>
        </StaggerItem>

        {/* KPI 3: Registry Access Logs */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/12 text-purple-700 dark:text-purple-300 flex items-center justify-center border border-purple-500/20">
                  <History className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 px-2.5 py-1 rounded-full">
                  سجلات الوصول
                </span>
              </div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1">
                سجلات الوصول للسجل الطبي
              </h3>
              <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.accessLogsCount ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>وصول مسجل ومراقَب من الخادم</span>
            </div>
          </BentoCard>
        </StaggerItem>

        {/* KPI 4: Inpatients & ICU */}
        <StaggerItem>
          <BentoCard interactive className="rounded-3xl p-5 md:p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center border border-rose-500/20">
                  <Bed className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 px-2.5 py-1 rounded-full font-mono tabular-nums">
                  {metrics ? `ICU ${metrics.icuOccupancyPercentage ?? "—"}%` : "العناية المركزة"}
                </span>
              </div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1">
                المرضى المنومين بالهيئة
              </h3>
              <div className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.activeInpatients ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>بيانات مباشرة من الخادم</span>
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* 3. Signature Bento Split Row: CapsuleBarChart + Emergency & Recent Medical Records */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Capsule Bar Chart Card (5 cols) */}
        <BentoCard className="lg:col-span-5 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="v22-coral-chip mb-2">
                  <Sparkles className="w-3 h-3" />
                  مؤشرات الأداء الحيوي
                </span>
                <h2 className="text-base font-extrabold text-[#163D42] dark:text-white">
                  تحليل النشاط السريري والوقائع
                </h2>
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                  توزيع الأحداث الحيوية، الكوادر، والتدقيق الطبي
                </p>
              </div>
              <Link
                href="/hospitals/reports"
                className="v22-pill-btn text-[11px] px-3 py-1.5"
              >
                <span>التقارير</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="mt-3">
              {loading ? (
                <div className="h-[220px] flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
                </div>
              ) : (
                <CapsuleBarChart items={chartItems} height={180} />
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex items-center justify-between text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
            <span>
              {metricsUnavailable
                ? "مقاييس الخادم قيد التفعيل — يُعرض عدد الكادر النشط مباشرة"
                : "مُحدّث لحظياً من خادم المستشفيات"}
            </span>
            <span className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">EHR • LIVE</span>
          </div>
        </BentoCard>

        {/* Emergency & Recent Medical Records Access Logs Card (7 cols) */}
        <BentoCard className="lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-extrabold text-[#163D42] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  سجل رقابة وتدقيق الوصول الطبي الموحد
                </h2>
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                  تسجيل فوري مشفر لكل عملية فتح لسجلات المرضى والوصول الإسعافي
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>مراقبة نشطة</span>
                </span>
              </div>
            </div>

            {/* Quick Emergency & Records Bento Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <Link
                href="/hospitals/emergency"
                className="v22-glass-subtle v22-interactive p-3.5 rounded-2xl flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300 border border-rose-500/20 flex items-center justify-center shrink-0">
                    <AlertOctagon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[#163D42] dark:text-white">
                      وحدة الفرز الإسعافي
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      فصائل الدم والحساسيات المنقذة للحياة
                    </div>
                  </div>
                </div>
                <ArrowUpLeft className="w-4 h-4 text-[#6D898A] group-hover:text-[#0C4A4E] dark:group-hover:text-[#BFE5DF] transition-colors" />
              </Link>

              <Link
                href="/hospitals/records"
                className="v22-glass-subtle v22-interactive p-3.5 rounded-2xl flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[#163D42] dark:text-white">
                      السجلات الصحية الإلكترونية
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      التشخيصات، العمليات، والأمراض المزمنة
                    </div>
                  </div>
                </div>
                <ArrowUpLeft className="w-4 h-4 text-[#6D898A] group-hover:text-[#0C4A4E] dark:group-hover:text-[#BFE5DF] transition-colors" />
              </Link>
            </div>

            {/* Recent EHR Access Logs List */}
            <div className="space-y-2.5">
              {(metrics?.recentAccessLogs || []).length > 0 ? (
                metrics!.recentAccessLogs.map((log) => (
                  <div
                    key={log.id}
                    className="v22-glass-subtle p-3.5 rounded-2xl hover:border-[#147A77]/35 dark:hover:border-[#BFE5DF]/30 transition-all text-xs"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-[#163D42] dark:text-white">
                        {log.doctorName}
                      </span>
                      <span
                        className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] font-mono"
                        dir="ltr"
                      >
                        {formatDateTime(log.timestamp)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#456A6D] dark:text-[#BFE5DF]/80">
                      <span>
                        الإجراء:{" "}
                        <strong className="text-[#163D42] dark:text-white">{log.action}</strong>
                      </span>
                      <Link
                        href={`/hospitals/records?nid=${log.patientId}`}
                        className="text-[11px] font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF] hover:underline"
                      >
                        {log.patientName} &larr;
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <div className="v22-glass-subtle p-6 rounded-2xl text-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
                  <ShieldCheck className="w-7 h-7 mx-auto mb-2 text-[#147A77] dark:text-[#BFE5DF]/70" />
                  <p className="font-semibold text-[#163D42] dark:text-white/90">
                    {metricsUnavailable
                      ? "سجلات تدقيق الوصول المباشرة بانتظار تفعيل واجهة المؤشرات في الخادم"
                      : "لا توجد عمليات وصول مسجلة في السجل اللحظي حتى الآن"}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex justify-between items-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
            <span>متوافق مع معايير حماية البيانات الصحية</span>
            <span className="text-[#0C4A4E] dark:text-[#BFE5DF] font-bold font-mono">
              ISO 27799 / HIPAA
            </span>
          </div>
        </BentoCard>
      </div>

      {/* 4. Hospital Staff Directory Bento Card */}
      <BentoCard className="rounded-3xl overflow-hidden">
        <div className="p-5 md:p-6 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="font-extrabold text-base text-[#163D42] dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              دليل موظفي وأطباء المستشفى
            </h2>
            <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
              الصلاحيات والوصول للسجل الطبي للمرضى
            </p>
          </div>
          <Link href="/hospitals/employees" className="v22-pill-btn text-xs">
            <span>إدارة الكادر الكامل</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          {staffLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-[#147A77]" />
              <span className="mr-2 text-xs text-[#6D898A] dark:text-[#BFE5DF]/75">
                جاري تحميل كادر المستشفى...
              </span>
            </div>
          ) : staffList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-[#6D898A] dark:text-[#93B4B1] text-xs gap-2.5">
              <UserCheck className="w-8 h-8 opacity-50" />
              <p>لا يوجد موظفون نشطون في الفرع حالياً</p>
              <Link href="/hospitals/employees" className="v22-coral-btn text-xs py-2 px-4">
                إضافة موظف جديد
              </Link>
            </div>
          ) : (
            <div className="v22-table-wrap rounded-none border-0 shadow-none bg-transparent">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr>
                    <th className="py-3.5 px-5">الاسم</th>
                    <th className="py-3.5 px-5">الرقم الوظيفي</th>
                    <th className="py-3.5 px-5">الوصف الوظيفي</th>
                    <th className="py-3.5 px-5">الرقم الوطني</th>
                    <th className="py-3.5 px-5">الحالة</th>
                  </tr>
                </thead>
                <tbody className="text-[#163D42] dark:text-[#F1F6F4]">
                  {staffList.map((emp) => (
                    <tr key={emp.id}>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0C4A4E] to-[#147A77] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                            {emp.fullName.slice(0, 1)}
                          </div>
                          <div>
                            <div className="font-bold text-[#163D42] dark:text-white">
                              {emp.fullName}
                            </div>
                            <div className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-mono">
                              {emp.email || "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 font-mono font-semibold text-[#456A6D] dark:text-[#BFE5DF]">
                        {emp.employeeNumber || "—"}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 font-semibold text-[11px]">
                          <Stethoscope className="w-3 h-3" />
                          {emp.roleLabel || "موظف"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-[#456A6D] dark:text-[#BFE5DF]/85 text-[11px]">
                        {emp.nationalNumber}
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[11px] border ${
                            emp.isActive
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                              : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              emp.isActive ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {emp.isActive ? "نشط بالخدمة" : "معطّل"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </BentoCard>
    </div>
  );
}
