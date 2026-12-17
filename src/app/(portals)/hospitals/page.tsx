"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Stethoscope,
  Baby,
  Search,
  ShieldCheck,
  AlertTriangle,
  Eye,
  UserCheck,
  Loader2,
  Activity,
  AlertOctagon,
  ArrowUpLeft,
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
  const router = useRouter();
  const [metrics, setMetrics] = useState<HospitalDashboardMetrics | null>(null);
  const [metricsUnavailable, setMetricsUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [staffList, setStaffList] = useState<Employee[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [patientSearch, setPatientSearch] = useState("");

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
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 text-[11px] font-bold text-[#BFE5DF] tabular-nums">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>السجلات الطبية والوقائع الحيوية • فترة التقرير: {reportingPeriod}</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              {user.branchName || "بوابة هيئة المستشفيات والمنشآت الصحية"}
            </h1>

            <p className="text-xs md:text-sm text-[#BFE5DF]/85 leading-relaxed">
              إدارة السجلات الطبية الإلكترونية، فرز الطوارئ، وتوثيق المواليد والوفيات.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <Link href="/hospitals/vital-events" className="hw-coral-btn">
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
              maxLength={11}
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && trimmedNid) {
                  e.preventDefault();
                  router.push(recordsHref);
                }
              }}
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

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="rounded-xl border border-[#147A77]/30 dark:border-[#BFE5DF]/25 shadow-none p-5 md:p-6 h-full flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
                  الأحداث الحيوية المسجلة
                </h3>
                <span className="hw-coral-chip">الوقائع الحيوية</span>
              </div>
              <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-white font-numbers tabular-nums">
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

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2">
                الكادر الطبي النشط
              </h3>
              <div className="text-2xl font-bold text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  <AnimatedCounter value={staffList.length} />
                ) : (
                  <AnimatedCounter value={metrics?.activeDoctorsCount ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>
                الإجمالي:{" "}
                <strong className="text-[#0C4A4E] dark:text-[#BFE5DF] font-mono tabular-nums">
                  {metrics?.totalAuthorizedStaff ?? (staffLoading ? "—" : staffList.length)}
                </strong>
              </span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2">
                سجلات الوصول
              </h3>
              <div className="text-2xl font-bold text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.accessLogsCount ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs text-[#6D898A] dark:text-[#93B4B1]">
              <span>عمليات الوصول المسجلة</span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <div>
              <h3 className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-2">
                المرضى المنومون
              </h3>
              <div className="text-2xl font-bold text-[#163D42] dark:text-white font-numbers tabular-nums">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
                ) : metricsUnavailable ? (
                  "—"
                ) : (
                  <AnimatedCounter value={metrics?.activeInpatients ?? 0} />
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs text-[#6D898A] dark:text-[#93B4B1] tabular-nums">
              <span>
                {metrics
                  ? `العناية المركزة: ${metrics.icuOccupancyPercentage ?? "—"}%`
                  : "الحالات المنومة حالياً"}
              </span>
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <BentoCard className="lg:col-span-5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <span className="hw-coral-chip mb-2">
                  <Activity className="w-3 h-3" />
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
                className="hw-pill-btn text-[11px] px-3 py-1.5"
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
                ? "تُعرض بيانات الكادر النشط المتوفرة حالياً"
                : "تحديث تلقائي لمؤشرات المستشفى"}
            </span>
          </div>
        </BentoCard>

        <BentoCard className="lg:col-span-7 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-extrabold text-[#163D42] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  سجل رقابة وتدقيق الوصول الطبي الموحد
                </h2>
                <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                  توثيق عمليات الاطلاع على سجلات المرضى والوصول الإسعافي
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>مراقبة نشطة</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <Link
                href="/hospitals/emergency"
                className="hw-glass-subtle hw-interactive p-3.5 rounded-lg flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-300 border border-rose-500/20 flex items-center justify-center shrink-0">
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
                className="hw-glass-subtle hw-interactive p-3.5 rounded-lg flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 flex items-center justify-center shrink-0">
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

            <div className="space-y-2.5">
              {(metrics?.recentAccessLogs || []).length > 0 ? (
                metrics!.recentAccessLogs.map((log) => (
                  <div
                    key={log.id}
                    className="hw-glass-subtle p-3.5 rounded-lg hover:border-[#147A77]/35 dark:hover:border-[#BFE5DF]/30 transition-all text-xs"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-[#163D42] dark:text-white">
                        {log.doctorName}
                      </span>
                      <span
                        className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] font-mono tabular-nums"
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
                <div className="hw-glass-subtle p-6 rounded-lg text-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
                  <ShieldCheck className="w-7 h-7 mx-auto mb-2 text-[#147A77] dark:text-[#BFE5DF]/70" />
                  <p className="font-semibold text-[#163D42] dark:text-white/90">
                    {metricsUnavailable
                      ? "سجلات تدقيق الوصول غير متاحة حالياً"
                      : "لا توجد عمليات وصول مسجلة حالياً"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </BentoCard>
      </div>

      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none overflow-hidden">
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
          <Link href="/hospitals/employees" className="hw-pill-btn text-xs">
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
              <Link href="/hospitals/employees" className="hw-coral-btn text-xs py-2 px-4">
                إضافة موظف جديد
              </Link>
            </div>
          ) : (
            <div className="hw-table-wrap rounded-none border-0 shadow-none bg-transparent">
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
                          <div className="w-8 h-8 rounded-full bg-[#0C4A4E] text-white flex items-center justify-center font-bold text-xs">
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
                      <td className="py-3.5 px-5 font-mono tabular-nums font-semibold text-[#456A6D] dark:text-[#BFE5DF]">
                        {emp.employeeNumber || "—"}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 font-semibold text-[11px]">
                          <Stethoscope className="w-3 h-3" />
                          {emp.roleLabel || "موظف"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-[#456A6D] dark:text-[#BFE5DF]/85 text-[11px]">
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
