"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search,
  UserCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  CreditCard,
  RefreshCw,
  Smartphone,
  ShieldCheck,
  ShieldBan,
  Building2,
  MapPin,
  Phone,
  X,
  Ban,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { formatMaritalStatusArabic, splitArabicFullName } from "@/lib/api/citizenMappers";
import { CitizenCivilRecord } from "@/types/civilRegistry";
import {
  apiGetCitizenAccountStatus,
  apiGetActivationCenters,
  CitizenAccountStatusDto,
  ServiceCenterBranchDto,
} from "@/lib/api/authService";
import { useAuth, canManageCitizenAccountSuspension } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { CitizenAccountSuspendModal } from "@/components/shared/CitizenAccountSuspendModal";
import { formatDate } from "@/lib/utils";
import { BentoCard } from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function ActivationsContent() {
  const searchParams = useSearchParams();
  const initialNid = searchParams.get("nid") || "";
  const { user } = useAuth();
  const canManageSuspension = canManageCitizenAccountSuspension(user);
  const { toast, confirm } = useNotification();
  const prefersReduced = useReducedMotion();

  const [nationalIdSearch, setNationalIdSearch] = useState(initialNid);
  const [searching, setSearching] = useState(false);
  const [citizen, setCitizen] = useState<CitizenCivilRecord | null>(null);
  const [hasIdCard, setHasIdCard] = useState<boolean>(false);
  const [accountInfo, setAccountInfo] = useState<CitizenAccountStatusDto | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [activating, setActivating] = useState(false);
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [unsuspending, setUnsuspending] = useState(false);

  const [isCentersModalOpen, setIsCentersModalOpen] = useState(false);
  const [centersLoading, setCentersLoading] = useState(false);
  const [centersGovFilter, setCentersGovFilter] = useState("");
  const [activationCenters, setActivationCenters] = useState<ServiceCenterBranchDto[]>([]);

  useAutoRefresh(() => {
    if (citizen?.nationalNumber) {
      void handleSearch(citizen.nationalNumber);
    }
  });

  const showNotification = (
    type: "success" | "error" | "info",
    message: string
  ) => {
    if (type === "success") {
      toast.success(message);
    } else if (type === "error") {
      toast.error(message);
    } else {
      toast.info(message);
    }
  };

  const handleSearch = async (nidToSearch?: string) => {
    const q = (nidToSearch || nationalIdSearch).trim();
    if (!q) {
      showNotification("error", "يرجى إدخال الرقم الوطني للمواطن (11 خانة).");
      return;
    }

    setSearching(true);
    setNotFound(false);
    setCitizen(null);
    setHasIdCard(false);
    setAccountInfo(null);

    try {
      let accountStatusError: string | null = null;
      const [found, accountRes] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(q).catch(() => null),
        apiGetCitizenAccountStatus(q).catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : "";
          if (
            msg.includes("صلاحية") ||
            msg.includes("غير مصرح") ||
            msg.toLowerCase().includes("forbidden") ||
            msg.includes("403")
          ) {
            accountStatusError = msg;
          }
          return null;
        }),
      ]);

      if (accountStatusError) {
        showNotification("error", accountStatusError);
      }

      const acc = accountRes && accountRes.isSuccess && accountRes.data ? accountRes.data : null;
      if (acc) {
        setAccountInfo(acc);
      }

      if (found) {
        setHasIdCard(Boolean(found.idCardIssueDate || found.biometricRegistered));
        found.accountStatus = acc?.hasRegisteredAccount
          ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
          : ("PendingActivation" as const);
        if (!found.phoneNumber && acc?.phoneNumber) found.phoneNumber = acc.phoneNumber;
        if (!found.email && acc?.email) found.email = acc.email;
        setCitizen(found);
      } else if (acc) {
        setHasIdCard(false);
        const split = splitArabicFullName(acc.personFullName);
        const fallbackCitizen: CitizenCivilRecord = {
          id: acc.personId || acc.userId || "",
          nationalNumber: acc.nationalNumber,
          firstName: split.firstName,
          fatherName: split.fatherName,
          grandfatherName: split.grandfatherName,
          familyName: split.familyName,
          fullName: acc.personFullName || "مواطن مسجل",
          motherName: "",
          dateOfBirth: "",
          placeOfBirth: "",
          gender: "",
          nationality: "يمني",
          maritalStatus: "",
          bloodType: "",
          governorate: "",
          district: "",
          addressDetails: "",
          photoUrl: "",
          personStatus: "Active",
          accountStatus: acc.hasRegisteredAccount
            ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
            : ("PendingActivation" as const),
          phoneNumber: acc.phoneNumber || "",
          email: acc.email || "",
          biometricRegistered: false,
          createdAt: acc.createdAt || new Date().toISOString(),
        };
        setCitizen(fallbackCitizen);
      } else {
        setNotFound(true);
      }
    } catch (err) {
      console.error(err);
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (initialNid) {
      handleSearch(initialNid);
    }
  }, [initialNid]);

  const handleActivateCitizen = async () => {
    if (!citizen) return;
    if (!accountInfo?.hasRegisteredAccount) {
      showNotification("error", "المواطن لم يقم بإنشاء حساب في تطبيق هويتي بعد.");
      return;
    }

    setActivating(true);
    try {
      const res = await civilRegistryService.activateAccount({
        nationalNumber: citizen.nationalNumber,
        branchId: user?.branchId || "",
        officerUserId: user?.nationalNumber || "",
        biometricMatched: true,
      });

      setCitizen((prev) =>
        prev ? { ...prev, ...(res.citizen?.nationalNumber ? res.citizen : {}), accountStatus: "Active" } : prev
      );
      setAccountInfo((prev) =>
        prev
          ? {
              ...prev,
              status: "Active",
              activatedAt: new Date().toISOString(),
            }
          : prev
      );
      showNotification("success", res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية التفعيل.";
      showNotification("error", msg);
    } finally {
      setActivating(false);
    }
  };

  const refreshAccountStatus = async (nid: string) => {
    const accountRes = await apiGetCitizenAccountStatus(nid).catch(() => null);
    const acc = accountRes && accountRes.isSuccess && accountRes.data ? accountRes.data : null;
    if (acc) {
      setAccountInfo(acc);
      setCitizen((prev) =>
        prev
          ? {
              ...prev,
              accountStatus: acc.hasRegisteredAccount
                ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
                : ("PendingActivation" as const),
            }
          : prev
      );
    }
  };

  const handleConfirmSuspend = async (reason?: string) => {
    if (!citizen || suspending) return;
    setSuspending(true);
    try {
      await civilRegistryService.suspendAccount(citizen.nationalNumber, reason);
      await refreshAccountStatus(citizen.nationalNumber);
      setSuspendModalOpen(false);
      showNotification("success", "تم توقيف الحساب الرقمي للمواطن في تطبيق هويتي بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية توقيف الحساب الرقمي.";
      showNotification("error", msg);
    } finally {
      setSuspending(false);
    }
  };

  const handleUnsuspendCitizen = async () => {
    if (!citizen || unsuspending) return;

    const confirmed = await confirm({
      title: "فك إيقاف حساب المواطن",
      message: `هل تريد فك الإيقاف عن حساب المواطن (${citizen.fullName}) ذي الرقم الوطني ${citizen.nationalNumber} وإعادة تنشيطه؟`,
      type: "info",
      confirmText: "تأكيد فك الإيقاف",
      cancelText: "إلغاء",
    });
    if (!confirmed) return;

    setUnsuspending(true);
    try {
      await civilRegistryService.unsuspendAccount(citizen.nationalNumber);
      await refreshAccountStatus(citizen.nationalNumber);
      showNotification("success", "تمت إعادة تفعيل الحساب الرقمي للمواطن بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إعادة تفعيل الحساب الرقمي.";
      showNotification("error", msg);
    } finally {
      setUnsuspending(false);
    }
  };

  const loadActivationCenters = async (gov?: string) => {
    setCentersLoading(true);
    try {
      const res = await apiGetActivationCenters(gov);
      if (res.isSuccess && Array.isArray(res.data)) {
        setActivationCenters(res.data);
      } else {
        setActivationCenters([]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر جلب مراكز التفعيل المعتمدة.";
      showNotification("error", msg);
      setActivationCenters([]);
    } finally {
      setCentersLoading(false);
    }
  };

  const openCentersModal = () => {
    setIsCentersModalOpen(true);
    void loadActivationCenters(centersGovFilter);
  };
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="hw-gold-dot animate-pulse" />
              <span>التحقق الحضوري وتفعيل الحسابات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              تفعيل حسابات المواطنين
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              التحقق من بيانات المواطن الحاضر في الفرع بالرقم الوطني لتفعيل دخوله إلى تطبيق هويتي الرقمي.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center flex-wrap">
            <button
              type="button"
              onClick={openCentersModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-[#BFE5DF]" />
              <span>مراكز التفعيل المعتمدة</span>
            </button>
            {citizen && (
              <button
                type="button"
                onClick={() => handleSearch(citizen.nationalNumber)}
                disabled={searching}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
                title="تحديث حالة المواطن"
              >
                <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${searching ? "animate-spin" : ""}`} />
                <span>تحديث</span>
              </button>
            )}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 border border-[#BFE5DF]/20 text-xs text-[#BFE5DF] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#BFE5DF]" />
              <span>{user?.branchName || "الفرع المركزي"}</span>
            </div>
          </div>
        </div>
      </BentoCard>

      <BentoCard className="p-6 rounded-xl shadow-none dark:border-white/[0.08]">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full relative">
            <label className="block text-xs font-bold text-[#163D42] dark:text-[#8E9B9D] mb-2">
              رقم الهوية الوطنية للمواطن (11 رقماً)
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={11}
                value={nationalIdSearch}
                onChange={(e) => setNationalIdSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="أدخل الرقم الوطني للمواطن (11 رقماً)..."
                className="hw-filter-input w-full !px-4 !py-3.5 text-base font-mono tabular-nums font-bold"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs text-[#6D898A] dark:text-[#8E8F90] font-mono tabular-nums">
                {nationalIdSearch.length}/11
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSearch()}
            disabled={searching}
            className="hw-coral-btn w-full md:w-auto !px-8 !py-3.5 text-sm"
          >
            {searching ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <Search className="w-5 h-5" />
            )}
            <span>بحث عن السجل المدني</span>
          </button>
        </div>
      </BentoCard>

      <AnimatePresence mode="wait">
        {notFound ? (
          <motion.div
            key="not-found"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
          >
            <BentoCard className="p-12 rounded-xl text-center border-dashed border-rose-500/30 dark:border-[#FF5A52]/30 shadow-none">
              <XCircle className="w-12 h-12 text-[#C8433E] dark:text-[#FF5A52] mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                لم يتم العثور على سجل بالرقم الوطني المدخل
              </h3>
              <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-1">
                تأكد من كتابة الرقم الوطني بشكل صحيح أو مراجعة قيود إصدار البطاقة الأولى.
              </p>
            </BentoCard>
          </motion.div>
        ) : citizen ? (
          <motion.div
            key={citizen.nationalNumber}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_SMOOTH }}
            className="space-y-6"
          >
            <BentoCard className="p-6 rounded-xl relative shadow-none dark:border-white/[0.08]">
              <div className="sm:absolute sm:top-6 sm:left-6 mb-4 sm:mb-0">
                {!accountInfo?.hasRegisteredAccount ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#163D42]/[0.06] dark:bg-[#8E9B9D]/12 text-[#456A6D] dark:text-[#8E9B9D] border border-[#163D42]/12 dark:border-[#8E9B9D]/20 font-bold text-xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#C29B48] dark:text-[#D9B462]" />
                    <span>بدون حساب رقمي</span>
                  </span>
                ) : accountInfo.status === "Active" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-emerald-500/20 dark:border-[#20C373]/25 font-bold text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>الحساب مفعل ونشط</span>
                  </span>
                ) : accountInfo.status === "Suspended" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-rose-500/20 dark:border-[#FF5A52]/25 font-bold text-xs">
                    <ShieldBan className="w-3.5 h-3.5" />
                    <span>موقوف إدارياً</span>
                  </span>
                ) : accountInfo.status === "Deactivated" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#163D42]/[0.06] dark:bg-[#8E9B9D]/12 text-[#456A6D] dark:text-[#8E9B9D] border border-[#163D42]/12 dark:border-[#8E9B9D]/20 font-bold text-xs">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>معطل من المواطن</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C29B48]/11 dark:bg-[#D9B462]/13 text-[#8A6A24] dark:text-[#D9B462] border border-[#C29B48]/28 dark:border-[#D9B462]/30 font-bold text-xs animate-pulse">
                    <Clock className="w-3.5 h-3.5" />
                    <span>غير مفعل - بانتظار التحقق</span>
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-6">
                <div className="w-32 h-40 rounded-xl overflow-hidden border border-[#E2EAE7] dark:border-white/[0.08] shrink-0 bg-[#F0F5F4] dark:bg-[#212A2D] relative flex items-center justify-center">
                  {citizen.photoUrl ? (
                    <img
                      src={filesService.getFullUrl(citizen.photoUrl)}
                      alt={citizen.fullName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        const fallback = e.currentTarget.parentElement?.querySelector(".fallback-photo-placeholder");
                        if (fallback) fallback.classList.remove("hidden");
                      }}
                    />
                  ) : null}
                  <div
                    className={`fallback-photo-placeholder w-full h-full flex flex-col items-center justify-center text-[#6D898A] dark:text-[#8E8F90] p-2 text-center ${
                      citizen.photoUrl ? "hidden" : ""
                    }`}
                  >
                    <UserCheck className="w-10 h-10 opacity-50 mb-1" />
                    <span className="text-[11px] font-medium leading-tight">
                      لا توجد صورة مسجلة
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                      {citizen.fullName}
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] mt-0.5">
                      الرقم الوطني الموحد:{" "}
                      <strong className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#7FD8D1]">
                        {citizen.nationalNumber}
                      </strong>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">اسم الأم:</span>
                      <strong className="text-[#163D42] dark:text-[#F4F7F7]">{citizen.motherName || "—"}</strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">تاريخ ومحل الميلاد:</span>
                      <strong className="text-[#163D42] dark:text-[#F4F7F7]">
                        <span dir="ltr" className="font-mono tabular-nums inline-block">
                          {formatDate(citizen.dateOfBirth)}
                        </span>
                        {citizen.placeOfBirth ? ` (${citizen.placeOfBirth})` : ""}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">الجنسية والحالة الاجتماعية:</span>
                      <strong className="text-[#163D42] dark:text-[#F4F7F7]">
                        {citizen.nationality || "يمني"}
                        {citizen.maritalStatus ? ` - ${formatMaritalStatusArabic(citizen.maritalStatus)}` : ""}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">فصيلة الدم:</span>
                      <strong className="text-[#C8433E] dark:text-[#FF5A52] font-mono font-bold">
                        {citizen.bloodType || "—"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">محل الإقامة الحالي:</span>
                      <strong className="text-[#163D42] dark:text-[#F4F7F7]">
                        {[citizen.governorate, citizen.district, citizen.addressDetails].filter(Boolean).join(" - ") || "—"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">رقم هاتف التواصل:</span>
                      <strong className="font-mono tabular-nums text-[#163D42] dark:text-[#F4F7F7]">
                        {citizen.phoneNumber || accountInfo?.phoneNumber || "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </BentoCard>

            <BentoCard className="p-5 rounded-xl shadow-none dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <h4 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    حالة الحساب الرقمي في تطبيق هويتي
                  </h4>
                </div>
                {accountInfo?.hasRegisteredAccount ? (
                  accountInfo.status === "Active" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-emerald-500/20 dark:border-[#20C373]/25 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>مفعل ونشط</span>
                    </span>
                  ) : accountInfo.status === "PendingActivation" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#C29B48]/11 dark:bg-[#D9B462]/13 text-[#8A6A24] dark:text-[#D9B462] border border-[#C29B48]/28 dark:border-[#D9B462]/30 text-xs font-bold animate-pulse">
                      <Clock className="w-3.5 h-3.5" />
                      <span>بانتظار التفعيل الحضوري</span>
                    </span>
                  ) : accountInfo.status === "Suspended" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-rose-500/20 dark:border-[#FF5A52]/25 text-xs font-bold">
                      <ShieldBan className="w-3.5 h-3.5" />
                      <span>موقوف إدارياً</span>
                    </span>
                  ) : accountInfo.status === "Deactivated" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#163D42]/[0.06] dark:bg-[#8E9B9D]/12 text-[#456A6D] dark:text-[#8E9B9D] border border-[#163D42]/12 dark:border-[#8E9B9D]/20 text-xs font-bold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>معطل من المواطن</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-rose-500/20 dark:border-[#FF5A52]/25 text-xs font-bold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{accountInfo.status}</span>
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#163D42]/[0.06] dark:bg-[#8E9B9D]/12 text-[#456A6D] dark:text-[#8E9B9D] border border-[#163D42]/12 dark:border-[#8E9B9D]/20 text-xs font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#C29B48] dark:text-[#D9B462]" />
                    <span>غير مسجل عبر التطبيق</span>
                  </span>
                )}
              </div>

              {accountInfo?.hasRegisteredAccount ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">
                      البريد الإلكتروني المسجل:
                    </span>
                    <strong className="text-[#163D42] dark:text-[#F4F7F7] font-mono">
                      {accountInfo.email || "غير مسجل"}
                    </strong>
                  </div>
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">
                      رقم هاتف التطبيق:
                    </span>
                    <strong className="text-[#163D42] dark:text-[#F4F7F7] font-mono tabular-nums">
                      {accountInfo.phoneNumber || "غير مسجل"}
                    </strong>
                  </div>
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#8E9B9D] block text-[10px]">
                      تاريخ التسجيل / التفعيل:
                    </span>
                    <strong className="text-[#163D42] dark:text-[#F4F7F7] font-mono tabular-nums">
                      {accountInfo.activatedAt ? (
                        <>
                          مفعل:{" "}
                          <span dir="ltr" className="inline-block">
                            {formatDate(accountInfo.activatedAt)}
                          </span>
                        </>
                      ) : accountInfo.createdAt ? (
                        <>
                          مسجل:{" "}
                          <span dir="ltr" className="inline-block">
                            {formatDate(accountInfo.createdAt)}
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#8A6A24] dark:text-[#D9B462] bg-[#C29B48]/11 dark:bg-[#D9B462]/13 p-3.5 rounded-xl border border-[#C29B48]/28 dark:border-[#D9B462]/30">
                  لم يسجّل المواطن في تطبيق هويتي بعد.
                </p>
              )}
            </BentoCard>

            {!hasIdCard && (
              <div className="bg-[#C29B48]/11 dark:bg-[#D9B462]/13 border border-[#C29B48]/28 dark:border-[#D9B462]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-[#8A6A24] dark:text-[#D9B462]">
                  <CreditCard className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">هذا المواطن مقيد في السجل المدني ولا يملك بطاقة شخصية سارية بعد.</p>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      لتجنب إنشاء رقم وطني ثانٍ، أصدر له البطاقة الشخصية على نفس رقمه الوطني ({citizen.nationalNumber}).
                    </p>
                  </div>
                </div>
                <Link
                  href={`/civil-registry/id-cards?nid=${encodeURIComponent(citizen.nationalNumber)}`}
                  className="hw-coral-btn !px-4 !py-2.5 shrink-0 text-center"
                >
                  إصدار بطاقة شخصية بنفس الرقم الوطني
                </Link>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 pt-1">
              {!accountInfo?.hasRegisteredAccount ? (
                <div className="w-full p-4 hw-glass-subtle flex items-center gap-3 text-[#456A6D] dark:text-[#8E9B9D] text-xs font-bold">
                  <AlertTriangle className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
                  <span>
                    يجب على المواطن أولاً التسجيل برقم هويته ({citizen.nationalNumber}) عبر تطبيق هويتي، ثم تفعيله هنا.
                  </span>
                </div>
              ) : accountInfo.status === "PendingActivation" ? (
                <button
                  type="button"
                  onClick={handleActivateCitizen}
                  disabled={activating}
                  className="hw-coral-btn flex-1 !py-4 !px-6 text-sm"
                >
                  {activating ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <UserCheck className="w-5 h-5" />
                  )}
                  <span>تفعيل الحساب الرقمي للمواطن</span>
                </button>
              ) : accountInfo.status === "Active" ? (
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 p-4 bg-emerald-500/10 dark:bg-[#20C373]/12 border border-emerald-500/20 dark:border-[#20C373]/25 rounded-2xl flex items-center gap-3 text-[#126B58] dark:text-[#20C373] text-xs font-bold">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>
                      هذا الحساب مفعل بالفعل ومصرح له بالدخول لخدمات تطبيق هويتي.
                    </span>
                  </div>
                  {canManageSuspension && (
                    <button
                      type="button"
                      onClick={() => setSuspendModalOpen(true)}
                      className="px-5 py-3.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 dark:bg-[#FF5A52]/12 dark:hover:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52] border border-rose-500/20 dark:border-[#FF5A52]/25 font-bold text-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
                    >
                      <Ban className="w-4 h-4" />
                      <span>توقيف الحساب الرقمي</span>
                    </button>
                  )}
                </div>
              ) : accountInfo.status === "Suspended" ? (
                <div className="w-full flex flex-col gap-3">
                  <div className="w-full p-4 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-2xl flex items-center gap-3 text-[#C8433E] dark:text-[#FF5A52] text-xs font-bold">
                    <ShieldBan className="w-5 h-5 shrink-0" />
                    <span>
                      هذا الحساب الرقمي موقوف إدارياً (الحساب الرقمي فقط ولا يؤثر على البطاقة الشخصية)
                    </span>
                  </div>
                  {canManageSuspension ? (
                    <button
                      type="button"
                      onClick={handleUnsuspendCitizen}
                      disabled={unsuspending}
                      className="px-6 py-3.5 rounded-2xl bg-[#126B58] hover:bg-[#0C4A4E] dark:bg-[#20C373] dark:hover:bg-[#1AA862] text-white dark:text-[#121718] font-bold text-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 self-start"
                    >
                      {unsuspending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                      <span>إعادة تفعيل الحساب الرقمي</span>
                    </button>
                  ) : (
                    <div className="p-3.5 hw-glass-subtle rounded-2xl text-xs text-[#6D898A] dark:text-[#8E9B9D] font-medium">
                      يمكن لمدير فرع الأحوال المدنية أو المشرف العام فقط إعادة تفعيل الحساب الموقوف.
                    </div>
                  )}
                </div>
              ) : accountInfo.status === "Deactivated" ? (
                <div className="w-full p-4 bg-[#163D42]/[0.06] dark:bg-[#8E9B9D]/12 border border-[#163D42]/12 dark:border-[#8E9B9D]/20 rounded-2xl flex items-center gap-3 text-[#456A6D] dark:text-[#8E9B9D] text-xs font-bold">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <span>
                    هذا الحساب معطّل من قِبل المواطن ويمكن إعادة تفعيله ذاتياً عبر تطبيق هويتي.
                  </span>
                </div>
              ) : (
                <div className="w-full p-4 hw-glass-subtle flex items-center gap-3 text-[#456A6D] dark:text-[#8E9B9D] text-xs font-bold">
                  <AlertTriangle className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
                  <span>حالة الحساب الحالية: {accountInfo.status}</span>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_SMOOTH }}
          >
            <BentoCard className="p-12 rounded-xl text-center shadow-none dark:border-white/[0.08]">
              <UserCheck className="w-16 h-16 text-[#147A77]/45 dark:text-[#8E8F90]/50 mx-auto mb-4" />
              <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                ابحث بالرقم الوطني لعرض بيانات المواطن وحالة حسابه
              </h3>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      <CitizenAccountSuspendModal
        isOpen={suspendModalOpen}
        onClose={() => {
          if (!suspending) setSuspendModalOpen(false);
        }}
        citizenName={citizen?.fullName || ""}
        nationalNumber={citizen?.nationalNumber || ""}
        submitting={suspending}
        onConfirm={handleConfirmSuspend}
      />

      <AnimatePresence>
        {isCentersModalOpen && (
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
              className="hw-dialog-surface w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between bg-[#F0F5F4]/60 dark:bg-[#212A2D]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      مراكز تفعيل حسابات هويتي المعتمدة
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                      فروع مصلحة الأحوال المدنية النشطة والمخوّلة بالتفعيل الحضوري
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCentersModalOpen(false)}
                  className="text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] cursor-pointer p-1.5 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex gap-2">
                <input
                  type="text"
                  value={centersGovFilter}
                  onChange={(e) => setCentersGovFilter(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void loadActivationCenters(centersGovFilter)}
                  placeholder="تصفية حسب المحافظة (مثال: عدن، صنعاء، تعز)..."
                  className="hw-filter-input flex-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void loadActivationCenters(centersGovFilter)}
                  disabled={centersLoading}
                  className="hw-coral-btn !px-4 !py-2 text-xs"
                >
                  {centersLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>بحث</span>
                </button>
              </div>

              <div className="p-5 overflow-y-auto flex-1 space-y-3">
                {centersLoading ? (
                  <div className="py-12 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                    <RefreshCw className="w-7 h-7 animate-spin text-[#147A77] mx-auto mb-2" />
                    <span>جاري تحميل مراكز التفعيل...</span>
                  </div>
                ) : activationCenters.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                    لا توجد مراكز تفعيل نشطة مطابقة للبحث حالياً.
                  </div>
                ) : (
                  activationCenters.map((center) => (
                    <div
                      key={center.id}
                      className="hw-glass-subtle p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                          {center.branchName}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#147A77] dark:text-white" />
                            {center.governorate} - {center.district}
                            {center.addressDetails ? ` (${center.addressDetails})` : ""}
                          </span>
                          {center.phoneNumber && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums" dir="ltr">
                              <Phone className="w-3 h-3 text-[#456A6D] dark:text-white" />
                              {center.phoneNumber}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-[#126B58] dark:bg-[#20C373]/12 dark:text-[#20C373] border border-emerald-500/20 dark:border-[#20C373]/25 text-[10px] font-bold self-start sm:self-center shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>مركز معتمد</span>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CivilRegistryActivationsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-xs text-[#6D898A] dark:text-[#8E9B9D]">
          جاري التحميل...
        </div>
      }
    >
      <ActivationsContent />
    </Suspense>
  );
}
