"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Users,
  Search,
  RefreshCw,
  CheckCircle2,
  CreditCard,
  Eye,
  X,
  Loader2,
  Copy,
  Check,
  Shield,
  BadgeCheck,
} from "lucide-react";
import { adminService, CitizenLookup } from "@/lib/api/adminService";
import { filesService } from "@/lib/api/filesService";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as { message?: unknown }).message === "string"
  ) {
    return (err as { message: string }).message;
  }
  return "";
}

export default function CitizensRegistryPage() {
  const [citizens, setCitizens] = useState<CitizenLookup[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [governorateFilter, setGovernorateFilter] = useState<string>("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [selectedCitizen, setSelectedCitizen] = useState<CitizenLookup | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [permissionError, setPermissionError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setPermissionError(null);
    try {
      const data = await adminService.getCitizens();
      setCitizens(data || []);
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      // 403 Forbidden: SuperAdmin role may not be authorized for citizen records yet
      if (
        msg.includes("403") ||
        msg.toLowerCase().includes("forbidden") ||
        msg.toLowerCase().includes("unauthorized")
      ) {
        setPermissionError(
          "ليس لديك صلاحية الوصول إلى بيانات المواطنين حالياً.\n" +
            "يرجى التواصل مع مسؤول النظام لتفعيل الصلاحية المطلوبة."
        );
      } else {
        setPermissionError(`تعذّر تحميل بيانات المواطنين: ${msg || "خطأ غير متوقع"}`);
      }
      console.error("Error loading citizens data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopy = (nationalNumber: string) => {
    navigator.clipboard.writeText(nationalNumber);
    setCopiedId(nationalNumber);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const governorates = useMemo(() => {
    const set = new Set<string>();
    citizens.forEach((c) => {
      if (c.governorate && c.governorate !== "غير محدد") {
        set.add(c.governorate);
      }
    });
    return Array.from(set);
  }, [citizens]);

  const activeCitizensCount = useMemo(
    () => citizens.filter((c) => c.personStatus === "نشط").length,
    [citizens]
  );

  const activeCitizensRate =
    citizens.length > 0
      ? Math.round((activeCitizensCount / citizens.length) * 100)
      : 0;

  const filteredCitizens = useMemo(() => {
    return citizens.filter((c) => {
      const matchesSearch =
        searchTerm === "" ||
        c.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.nationalNumber.includes(searchTerm) ||
        (c.governorate && c.governorate.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (c.district && c.district.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesGov =
        governorateFilter === "all" || c.governorate === governorateFilter;

      const matchesGender =
        genderFilter === "all" || c.gender === genderFilter;

      const matchesStatus =
        statusFilter === "all" || c.personStatus === statusFilter;

      return matchesSearch && matchesGov && matchesGender && matchesStatus;
    });
  }, [citizens, searchTerm, governorateFilter, genderFilter, statusFilter]);

  const calculateAge = (dobString: string): number | null => {
    if (!dobString || dobString === "—") return null;
    try {
      const dob = new Date(dobString);
      if (Number.isNaN(dob.getTime())) return null;
      const diff = Date.now() - dob.getTime();
      const ageDate = new Date(diff);
      return Math.abs(ageDate.getUTCFullYear() - 1970);
    } catch {
      return null;
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      <BentoCard className="rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] mb-2">
            <span className="hw-gold-dot" />
            <span className="text-[11px] font-bold text-[#163D42] dark:text-[#F4F7F7] tracking-wide">
              السجل المدني المركزي الموحد
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
            السجل المركزي للمواطنين
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1">
            استعراض بيانات المواطنين المسجلين في السجل المدني ومتابعة الهوية الوطنية.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            title="تحديث البيانات"
            className="hw-pill-btn px-4 py-2.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#2C2C2E] dark:text-white ${loading ? "animate-spin" : ""}`} />
            <span>تحديث السجل</span>
          </button>
        </div>
      </BentoCard>

      {loading && (
        <BentoCard className="rounded-xl flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 className="w-10 h-10 text-[#147A77] dark:text-[#178A86] animate-spin" />
          <p className="text-sm text-[#6D898A] dark:text-[#8E9B9D]">جاري تحميل بيانات المواطنين...</p>
        </BentoCard>
      )}

      {!loading && permissionError && (
        <BentoCard className="rounded-xl border-[#C29B48]/30 dark:border-[#D9B462]/25 p-8 flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#C29B48]/25 dark:border-[#D9B462]/25 flex items-center justify-center">
            <Shield className="w-8 h-8 text-[#C29B48] dark:text-[#D9B462]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#163D42] dark:text-[#F4F7F7] mb-2">
              صلاحية الوصول مقيّدة
            </h3>
            {permissionError.split("\n").map((line, i) => (
              <p key={i} className="text-sm text-[#456A6D] dark:text-[#8E9B9D]">
                {line}
              </p>
            ))}
          </div>
          <button
            type="button"
            onClick={loadData}
            className="hw-coral-btn mt-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </button>
        </BentoCard>
      )}

      {!loading && !permissionError && (
        <>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StaggerItem className="sm:col-span-3 lg:col-span-2">
              <BentoCard interactive className="hw-gold-accent-line p-6 rounded-xl h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
                <div className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 flex items-center gap-2">
                  <span className="hw-gold-dot" />
                  <span>إجمالي المواطنين المسجلين</span>
                </div>
                <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
                  <AnimatedCounter value={citizens.length} />
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
                  مسجل في السجل المدني
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem className="lg:col-span-1">
              <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
                <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
                  السجلات النشطة
                </div>
                <div className="text-2xl font-black text-[#126B58] dark:text-[#20C373] tabular-nums">
                  <AnimatedCounter value={activeCitizensCount} />
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
                  سجلات نشطة ومؤهلة للخدمات
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem className="lg:col-span-1">
              <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
                <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
                  المحافظات المغطاة
                </div>
                <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
                  <AnimatedCounter value={governorates.length} />
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
                  ضمن النطاق الجغرافي المسجل
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem className="lg:col-span-1">
              <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
                <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
                  نسبة السجلات النشطة
                </div>
                <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
                  <AnimatedCounter value={activeCitizensRate} suffix="%" />
                </div>
                <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
                  من إجمالي السجلات المسجلة
                </div>
              </BentoCard>
            </StaggerItem>
          </StaggerGrid>

          <BentoCard className="p-4 rounded-xl flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="relative w-full lg:w-96">
              <Search className="w-4 h-4 text-[#2C2C2E]/60 dark:text-white/70 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="بحث بالاسم الرباعي، الرقم الوطني، أو المحافظة..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="hw-filter-input w-full !pr-10 !pl-4 py-2.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                  المحافظة:
                </span>
                <select
                  value={governorateFilter}
                  onChange={(e) => setGovernorateFilter(e.target.value)}
                  className="hw-filter-input text-xs py-2 px-3"
                >
                  <option value="all">كافة المحافظات</option>
                  {governorates.map((gov) => (
                    <option key={gov} value={gov}>
                      {gov}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                  الجنس:
                </span>
                <select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  className="hw-filter-input text-xs py-2 px-3"
                >
                  <option value="all">الكل</option>
                  <option value="ذكر">ذكر</option>
                  <option value="أنثى">أنثى</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                  الحالة:
                </span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="hw-filter-input text-xs py-2 px-3"
                >
                  <option value="all">الكل</option>
                  <option value="نشط">نشط</option>
                  <option value="معلق">معلق</option>
                  <option value="متوفى">متوفى</option>
                </select>
              </div>
            </div>
          </BentoCard>

          <div className="hw-table-wrap rounded-xl">
            {filteredCitizens.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-[#6D898A] dark:text-[#8E9B9D]">
                <Users className="w-12 h-12 text-[#8E8F90]/50 dark:text-[#8E8F90]/40 mb-3" />
                <p className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  لا يوجد مواطنون مطابقون لمعايير البحث
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr>
                      <th className="py-3.5 px-4">المواطن (الاسم الكامل)</th>
                      <th className="py-3.5 px-4">الرقم الوطني</th>
                      <th className="py-3.5 px-4">تاريخ الميلاد والعمر</th>
                      <th className="py-3.5 px-4">محل الإقامة (المحافظة/المديرية)</th>
                      <th className="py-3.5 px-4">الجنس وفصيلة الدم</th>
                      <th className="py-3.5 px-4">الحالة</th>
                      <th className="py-3.5 px-4 text-center">البطاقة الوطنية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCitizens.map((citizen) => {
                      const age = calculateAge(citizen.dateOfBirth);
                      return (
                        <tr key={citizen.id}>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7] font-bold overflow-hidden shrink-0 relative flex items-center justify-center text-xs border border-[#E2EAE7] dark:border-white/[0.08]">
                                {citizen.photoUrl ? (
                                  <img
                                    src={filesService.getFullUrl(citizen.photoUrl)}
                                    alt={citizen.fullName}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLElement).style.display = "none";
                                      const fallback = (e.target as HTMLElement)
                                        .nextElementSibling as HTMLElement;
                                      if (fallback) fallback.style.display = "flex";
                                    }}
                                  />
                                ) : null}
                                <div
                                  className={`w-full h-full flex items-center justify-center text-[#163D42] dark:text-[#F4F7F7] font-bold text-xs ${
                                    citizen.photoUrl ? "hidden" : "flex"
                                  }`}
                                >
                                  {citizen.firstName ? citizen.firstName.charAt(0) : "م"}
                                </div>
                              </div>
                              <div>
                                <div className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                                  {citizen.fullName}
                                </div>
                                <div className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] flex items-center gap-1 mt-0.5">
                                  <span>الجنسية:</span>
                                  <span className="text-[#163D42] dark:text-[#8E9B9D] font-semibold">
                                    {citizen.nationality}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono tabular-nums bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] px-2.5 py-1 rounded-lg text-[#163D42] dark:text-[#F4F7F7] text-[11px] font-bold">
                                {citizen.nationalNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(citizen.nationalNumber)}
                                title="نسخ الرقم الوطني"
                                className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-lg text-[#2C2C2E]/70 dark:text-white/75 hover:text-[#2C2C2E] dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {copiedId === citizen.nationalNumber ? (
                                  <Check className="w-3.5 h-3.5 text-[#126B58] dark:text-[#20C373]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-col text-[11px]">
                              <span className="font-mono tabular-nums text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                                {formatDate(citizen.dateOfBirth)}
                              </span>
                              {age !== null && (
                                <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] tabular-nums">
                                  {age} سنة
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-col text-[11px]">
                              <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                                {citizen.governorate}
                              </span>
                              <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90]">
                                {citizen.district ? `مديرية ${citizen.district}` : citizen.placeOfBirth}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-[#F0F5F4] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7] rounded-md text-[10px] font-semibold border border-[#E2EAE7] dark:border-white/[0.08]">
                                {citizen.gender}
                              </span>
                              {citizen.bloodGroup && citizen.bloodGroup !== "غير محدد" && (
                                <span
                                  dir="ltr"
                                  className="inline-block px-1.5 py-0.5 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#C8433E]/20 dark:border-[#FF5A52]/25 rounded-md text-[10px] font-mono font-bold"
                                >
                                  {citizen.bloodGroup}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {citizen.personStatus === "نشط" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#126B58]/20 dark:border-[#20C373]/25">
                                <CheckCircle2 className="w-3 h-3" />
                                نشط
                              </span>
                            ) : citizen.personStatus === "متوفى" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border border-[#E2EAE7] dark:border-white/[0.08]">
                                متوفى
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#9A762D] dark:text-[#D9B462] border border-[#C29B48]/25 dark:border-[#D9B462]/25">
                                معلق
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => setSelectedCitizen(citizen)}
                              className="hw-pill-btn px-3 py-1.5 text-[11px]"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                              <span>عرض السجل</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <AnimatePresence>
        {selectedCitizen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 bg-[#F0F5F4]/80 dark:bg-[#212A2D]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] rounded-xl">
                    <CreditCard className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">بطاقة الهوية الوطنية الرقمية</h3>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                      الجمهورية اليمنية • مصلحة الأحوال المدنية والسجل المدني
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCitizen(null)}
                  className="text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer p-1.5 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div className="hw-hero-card p-6 rounded-xl">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <div className="text-[10px] text-white/75 tracking-wider">الجمهورية اليمنية</div>
                      <div className="text-xs font-bold text-white">منظومة هويتي الموحدة</div>
                    </div>
                    <BadgeCheck className="w-6 h-6 text-[#D9B462]" />
                  </div>

                  <div className="grid grid-cols-3 gap-4 items-center">
                    <div className="col-span-1 flex flex-col items-center">
                      <div className="w-20 h-24 bg-white/10 rounded-xl border border-white/15 flex items-center justify-center text-white text-3xl font-black relative overflow-hidden">
                        {selectedCitizen.photoUrl ? (
                          <img
                            src={filesService.getFullUrl(selectedCitizen.photoUrl)}
                            alt={selectedCitizen.fullName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                              const fallback = (e.target as HTMLElement)
                                .nextElementSibling as HTMLElement;
                              if (fallback) fallback.style.display = "flex";
                            }}
                          />
                        ) : null}
                        <div
                          className={`w-full h-full flex items-center justify-center text-white text-3xl font-black ${
                            selectedCitizen.photoUrl ? "hidden" : "flex"
                          }`}
                        >
                          {selectedCitizen.firstName?.charAt(0) || "م"}
                        </div>
                      </div>
                      <span className="text-[10px] text-white/75 mt-2">صورة المواطن</span>
                    </div>

                    <div className="col-span-2 space-y-2 text-right">
                      <div>
                        <div className="text-[9px] text-white/70">الاسم الكامل</div>
                        <div className="text-sm font-black text-white">
                          {selectedCitizen.fullName}
                        </div>
                      </div>

                      <div>
                        <div className="text-[9px] text-white/70">الرقم الوطني</div>
                        <div className="text-sm font-mono font-bold text-[#D9B462] tracking-wider">
                          {selectedCitizen.nationalNumber}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <div>
                          <span className="text-white/70 block text-[9px]">تاريخ الميلاد:</span>
                          <span className="font-mono text-white" dir="ltr">
                            {formatDate(selectedCitizen.dateOfBirth)}
                          </span>
                        </div>
                        <div>
                          <span className="text-white/70 block text-[9px]">فصيلة الدم:</span>
                          <span dir="ltr" className="inline-block font-bold text-[#FF5A52]">
                            {selectedCitizen.bloodGroup || "غير محدد"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-3 border-t border-white/10 flex justify-between items-center text-[10px] text-white/80">
                    <span>المحافظة: {selectedCitizen.governorate}</span>
                    <span>الجنس: {selectedCitizen.gender}</span>
                    <span className="text-[#20C373] font-bold">
                      الحالة: {selectedCitizen.personStatus}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <h4 className="font-bold text-[#163D42] dark:text-[#F4F7F7] mb-2">
                    تفاصيل السجل الديموغرافي
                  </h4>
                  <div className="hw-glass-subtle grid grid-cols-2 gap-3 p-4 rounded-xl">
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        الاسم الأول:
                      </span>
                      <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.firstName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        اسم الأب:
                      </span>
                      <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.fatherName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        اسم الجد:
                      </span>
                      <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.grandfatherName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        اللقب (العائلة):
                      </span>
                      <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.familyName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        محل الميلاد:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.placeOfBirth}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        المديرية:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.district}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        الجنسية:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.nationality || "يمني"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        تاريخ الميلاد:
                      </span>
                      <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                        {formatDate(selectedCitizen.dateOfBirth)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        الحالة الاجتماعية:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.maritalStatus || "غير محدد"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        اسم الأم:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.motherName || "غير محدد"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        رقم الهاتف:
                      </span>
                      <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                        {selectedCitizen.phoneNumber || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        البريد الإلكتروني:
                      </span>
                      <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7] break-all">
                        {selectedCitizen.email || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        حالة الحساب الرقمي:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.accountStatus === "Active"
                          ? "مفعل"
                          : selectedCitizen.accountStatus === "PendingActivation"
                          ? "بانتظار التفعيل"
                          : selectedCitizen.accountStatus === "Suspended"
                          ? "معلق"
                          : "غير مسجل"}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[#6D898A] dark:text-[#8E8F90] block text-[10px]">
                        تفاصيل العنوان:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedCitizen.addressDetails || "لا توجد تفاصيل إضافية"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={() => setSelectedCitizen(null)}
                    className="hw-dialog-cancel-btn px-5 py-2 text-xs"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
