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
  AlertCircle,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { CitizenCivilRecord } from "@/types/civilRegistry";
import {
  apiGetCitizenAccountStatus,
  apiSuspendCitizenAccount,
  apiUnsuspendCitizenAccount,
  apiGetActivationCenters,
  CitizenAccountStatusDto,
  ServiceCenterBranchDto,
} from "@/lib/api/authService";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { formatDate } from "@/lib/utils";
import { BentoCard } from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function ActivationsContent() {
  const searchParams = useSearchParams();
  const initialNid = searchParams.get("nid") || "";
  const { user } = useAuth();
  const { toast, confirm } = useNotification();
  const prefersReduced = useReducedMotion();

  const [nationalIdSearch, setNationalIdSearch] = useState(initialNid);
  const [searching, setSearching] = useState(false);
  const [citizen, setCitizen] = useState<CitizenCivilRecord | null>(null);
  const [hasIdCard, setHasIdCard] = useState<boolean>(false);
  const [accountInfo, setAccountInfo] = useState<CitizenAccountStatusDto | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [activating, setActivating] = useState(false);
  const [statusChanging, setStatusChanging] = useState(false);

  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendError, setSuspendError] = useState<string | null>(null);

  const [isCentersModalOpen, setIsCentersModalOpen] = useState(false);
  const [centersLoading, setCentersLoading] = useState(false);
  const [centersGovFilter, setCentersGovFilter] = useState("");
  const [activationCenters, setActivationCenters] = useState<ServiceCenterBranchDto[]>([]);

  const canSuspendOrUnsuspend = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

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
        setHasIdCard(true);
        found.accountStatus = acc?.hasRegisteredAccount
          ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
          : ("PendingActivation" as const);
        setCitizen(found);
      } else if (acc) {
        setHasIdCard(false);
        const fallbackCitizen: CitizenCivilRecord = {
          id: acc.personId || acc.userId || "",
          nationalNumber: acc.nationalNumber,
          firstName: acc.personFullName?.split(" ")[0] || "",
          fatherName: acc.personFullName?.split(" ")[1] || "",
          grandfatherName: acc.personFullName?.split(" ")[2] || "",
          familyName: acc.personFullName?.split(" ")[3] || "",
          fullName: acc.personFullName || "مواطن مسجل",
          motherName: "",
          dateOfBirth: "",
          placeOfBirth: "",
          gender: "Male",
          nationality: "",
          maritalStatus: "Single",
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

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizen || statusChanging) return;

    const trimmedReason = suspendReason.trim();
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      setSuspendError("يجب أن يتراوح سبب الإيقاف بين 5 و 500 حرف.");
      return;
    }

    setStatusChanging(true);
    setSuspendError(null);
    try {
      const res = await apiSuspendCitizenAccount({
        nationalNumber: citizen.nationalNumber,
        reason: trimmedReason,
      });
      if (res.isSuccess) {
        setCitizen((prev) => (prev ? { ...prev, accountStatus: "Suspended" } : prev));
        setAccountInfo((prev) => (prev ? { ...prev, status: "Suspended" } : prev));
        setIsSuspendModalOpen(false);
        setSuspendReason("");
        showNotification("success", `تم إيقاف حساب المواطن (${citizen.fullName}) إدارياً بنجاح.`);
      } else {
        const msg = res.message || "فشلت عملية إيقاف الحساب.";
        setSuspendError(msg);
        showNotification("error", msg);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إيقاف الحساب.";
      setSuspendError(msg);
      showNotification("error", msg);
    } finally {
      setStatusChanging(false);
    }
  };

  const handleUnsuspendCitizen = async () => {
    if (!citizen || statusChanging) return;

    const confirmed = await confirm({
      title: "فك إيقاف حساب المواطن",
      message: `هل تريد فك الإيقاف عن حساب المواطن (${citizen.fullName}) ذي الرقم الوطني ${citizen.nationalNumber} وإعادة تنشيطه؟`,
      type: "info",
      confirmText: "تأكيد فك الإيقاف",
      cancelText: "إلغاء",
    });
    if (!confirmed) return;

    setStatusChanging(true);
    try {
      const res = await apiUnsuspendCitizenAccount(citizen.nationalNumber);
      if (res.isSuccess) {
        setCitizen((prev) => (prev ? { ...prev, accountStatus: "Active" } : prev));
        setAccountInfo((prev) =>
          prev
            ? {
                ...prev,
                status: "Active",
                activatedAt: prev.activatedAt || new Date().toISOString(),
              }
            : prev
        );
        showNotification("success", `تم فك إيقاف حساب المواطن (${citizen.fullName}) بنجاح.`);
      } else {
        showNotification("error", res.message || "فشلت عملية فك الإيقاف.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية فك الإيقاف.";
      showNotification("error", msg);
    } finally {
      setStatusChanging(false);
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
              <span className="w-2 h-2 rounded-full bg-[#147A77] animate-pulse" />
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

      <BentoCard className="p-6 rounded-xl shadow-none">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full relative">
            <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-2">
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
                className="w-full bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl px-4 py-3.5 text-base font-mono tabular-nums font-bold text-[#163D42] dark:text-white placeholder:text-[#6D898A] dark:placeholder:text-[#BFE5DF]/50 focus:outline-none focus:border-[#147A77] transition-all"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs text-[#6D898A] dark:text-[#BFE5DF]/70 font-mono tabular-nums">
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
            <BentoCard className="p-12 rounded-xl text-center border-dashed border-rose-300 dark:border-rose-700/50 shadow-none">
              <XCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#163D42] dark:text-white">
                لم يتم العثور على سجل بالرقم الوطني المدخل
              </h3>
              <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/70 mt-1">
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
            <BentoCard className="p-6 rounded-xl relative shadow-none">
              <div className="sm:absolute sm:top-6 sm:left-6 mb-4 sm:mb-0">
                {!accountInfo?.hasRegisteredAccount ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold text-xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>بدون حساب رقمي</span>
                  </span>
                ) : accountInfo.status === "Active" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/40 font-bold text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>الحساب مفعل ونشط</span>
                  </span>
                ) : accountInfo.status === "Suspended" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/40 font-bold text-xs">
                    <ShieldBan className="w-3.5 h-3.5" />
                    <span>موقوف إدارياً</span>
                  </span>
                ) : accountInfo.status === "Deactivated" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold text-xs">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>معطل من المواطن</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/40 font-bold text-xs animate-pulse">
                    <Clock className="w-3.5 h-3.5" />
                    <span>غير مفعل - بانتظار التحقق</span>
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-6">
                <div className="w-32 h-40 rounded-xl overflow-hidden border border-[#E7EEEB] dark:border-[#BFE5DF]/20 shrink-0 bg-[#F1F6F4] dark:bg-[#07383B] relative flex items-center justify-center">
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
                    className={`fallback-photo-placeholder w-full h-full flex flex-col items-center justify-center text-[#6D898A] dark:text-[#BFE5DF]/60 p-2 text-center ${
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
                    <h3 className="text-lg font-extrabold text-[#163D42] dark:text-white">
                      {citizen.fullName}
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                      الرقم الوطني الموحد:{" "}
                      <strong className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#BFE5DF]">
                        {citizen.nationalNumber}
                      </strong>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">اسم الأم:</span>
                      <strong className="text-[#163D42] dark:text-white">
                        {hasIdCard && citizen.motherName ? citizen.motherName : "غير مسجل"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">تاريخ ومحل الميلاد:</span>
                      <strong className="text-[#163D42] dark:text-white">
                        {hasIdCard && citizen.dateOfBirth && citizen.dateOfBirth !== "—" ? (
                          <>
                            <span dir="ltr" className="font-mono tabular-nums inline-block">
                              {formatDate(citizen.dateOfBirth)}
                            </span>
                            {citizen.placeOfBirth && citizen.placeOfBirth !== "—"
                              ? ` (${citizen.placeOfBirth})`
                              : ""}
                          </>
                        ) : (
                          "غير مسجل"
                        )}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">الجنسية والحالة الاجتماعية:</span>
                      <strong className="text-[#163D42] dark:text-white">
                        {hasIdCard
                          ? `${citizen.nationality || "غير مسجل"} - ${
                              citizen.maritalStatus === "Married"
                                ? "متزوج"
                                : citizen.maritalStatus === "Divorced"
                                  ? "مطلق"
                                  : citizen.maritalStatus === "Widowed"
                                    ? "أرمل"
                                    : citizen.maritalStatus === "Single"
                                      ? "أعزب"
                                      : "غير مسجل"
                            }`
                          : "غير مسجل"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">فصيلة الدم:</span>
                      <strong className="text-rose-700 dark:text-rose-300 font-mono font-bold">
                        {hasIdCard && citizen.bloodType && citizen.bloodType !== "—"
                          ? citizen.bloodType
                          : "غير مسجل"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">محل الإقامة الحالي:</span>
                      <strong className="text-[#163D42] dark:text-white">
                        {hasIdCard &&
                        [citizen.governorate, citizen.district].filter((v) => v && v !== "—").length > 0
                          ? [citizen.governorate, citizen.district]
                              .filter((v) => v && v !== "—")
                              .join(" - ")
                          : "غير مسجل"}
                      </strong>
                    </div>
                    <div className="hw-glass-subtle p-2.5">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">رقم هاتف التواصل:</span>
                      <strong className="font-mono tabular-nums text-[#163D42] dark:text-white">
                        {citizen.phoneNumber || "غير مسجل"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </BentoCard>

            <BentoCard className="p-5 rounded-xl shadow-none">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15 mb-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#147A77] dark:text-[#BFE5DF]" />
                  <h4 className="text-sm font-bold text-[#163D42] dark:text-white">
                    حالة الحساب الرقمي في تطبيق هويتي
                  </h4>
                </div>
                {accountInfo?.hasRegisteredAccount ? (
                  accountInfo.status === "Active" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/40 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>مفعل ونشط</span>
                    </span>
                  ) : accountInfo.status === "PendingActivation" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/40 text-xs font-bold animate-pulse">
                      <Clock className="w-3.5 h-3.5" />
                      <span>بانتظار التفعيل الحضوري</span>
                    </span>
                  ) : accountInfo.status === "Suspended" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/40 text-xs font-bold">
                      <ShieldBan className="w-3.5 h-3.5" />
                      <span>موقوف إدارياً</span>
                    </span>
                  ) : accountInfo.status === "Deactivated" ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>معطل من المواطن</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/40 text-xs font-bold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{accountInfo.status}</span>
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>غير مسجل عبر التطبيق</span>
                  </span>
                )}
              </div>

              {accountInfo?.hasRegisteredAccount ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">
                      البريد الإلكتروني المسجل:
                    </span>
                    <strong className="text-[#163D42] dark:text-white font-mono">
                      {accountInfo.email || "غير مسجل"}
                    </strong>
                  </div>
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">
                      رقم هاتف التطبيق:
                    </span>
                    <strong className="text-[#163D42] dark:text-white font-mono tabular-nums">
                      {accountInfo.phoneNumber || "غير مسجل"}
                    </strong>
                  </div>
                  <div className="hw-glass-subtle p-3">
                    <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">
                      تاريخ التسجيل / التفعيل:
                    </span>
                    <strong className="text-[#163D42] dark:text-white font-mono tabular-nums">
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
                <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/40 p-3.5 rounded-xl border border-amber-200 dark:border-amber-700/40">
                  لم يسجّل المواطن في تطبيق هويتي بعد.
                </p>
              )}
            </BentoCard>

            {!hasIdCard && (
              <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <CreditCard className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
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
                <div className="w-full p-4 hw-glass-subtle flex items-center gap-3 text-[#456A6D] dark:text-[#BFE5DF] text-xs font-bold">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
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
              ) : accountInfo.status === "Suspended" ? (
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 p-4 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 rounded-xl flex items-center gap-3 text-rose-800 dark:text-rose-200 text-xs font-bold">
                    <ShieldBan className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>
                      هذا الحساب موقوف إدارياً ولا يمكن لصاحبه تسجيل الدخول.
                      {!canSuspendOrUnsuspend &&
                        " يتطلب فك الإيقاف صلاحية مدير فرع الأحوال المدنية أو المشرف العام."}
                    </span>
                  </div>
                  {canSuspendOrUnsuspend && (
                    <button
                      type="button"
                      onClick={handleUnsuspendCitizen}
                      disabled={statusChanging}
                      className="px-6 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {statusChanging ? (
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-5 h-5" />
                      )}
                      <span>فك الإيقاف وإعادة التنشيط</span>
                    </button>
                  )}
                </div>
              ) : accountInfo.status === "Deactivated" ? (
                <div className="w-full p-4 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-3 text-slate-700 dark:text-slate-200 text-xs font-bold">
                  <XCircle className="w-5 h-5 text-slate-500 shrink-0" />
                  <span>
                    هذا الحساب معطّل من قِبل المواطن ويمكن إعادة تفعيله ذاتياً عبر تطبيق هويتي.
                  </span>
                </div>
              ) : (
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 p-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-xl flex items-center gap-3 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      هذا الحساب مفعل بالفعل ومصرح له بالدخول لخدمات تطبيق هويتي.
                    </span>
                  </div>
                  {canSuspendOrUnsuspend && (
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendReason("");
                        setSuspendError(null);
                        setIsSuspendModalOpen(true);
                      }}
                      disabled={statusChanging}
                      className="px-5 py-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      <ShieldBan className="w-4 h-4" />
                      <span>إيقاف الحساب إدارياً</span>
                    </button>
                  )}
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
            <BentoCard className="p-12 rounded-xl text-center shadow-none">
              <UserCheck className="w-16 h-16 text-[#147A77]/45 dark:text-[#BFE5DF]/40 mx-auto mb-4" />
              <h3 className="text-base font-bold text-[#163D42] dark:text-white">
                ابحث بالرقم الوطني لعرض بيانات المواطن وحالة حسابه
              </h3>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSuspendModalOpen && citizen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 w-full max-w-md rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-rose-500/15 bg-rose-500/10 dark:bg-rose-950/35 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg">
                    <ShieldBan className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                      إيقاف حساب المواطن إدارياً
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                      {citizen.fullName} ({citizen.nationalNumber})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !statusChanging && setIsSuspendModalOpen(false)}
                  disabled={statusChanging}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-1.5 rounded-xl disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmSuspend} className="p-5 space-y-4">
                <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                  يمنع الإيقاف الإداري المواطن من تسجيل الدخول أو استخدام خدمات الحساب لحين فك الإيقاف.
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      سبب الإيقاف (5 إلى 500 حرف) *
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        suspendReason.trim().length >= 5 && suspendReason.trim().length <= 500
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {suspendReason.trim().length}/500
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={500}
                    required
                    value={suspendReason}
                    onChange={(e) => {
                      setSuspendReason(e.target.value);
                      if (suspendError) setSuspendError(null);
                    }}
                    placeholder="اكتب السبب الإداري لإيقاف الحساب (5 أحرف على الأقل)..."
                    className="w-full text-xs p-3 bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] focus:ring-2 focus:ring-[#147A77] focus:outline-hidden resize-none"
                  />
                </div>

                {suspendError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span className="flex-1 font-semibold">{suspendError}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSuspendModalOpen(false)}
                    disabled={statusChanging}
                    className="hw-pill-btn px-4 py-2 text-xs disabled:opacity-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={
                      statusChanging ||
                      suspendReason.trim().length < 5 ||
                      suspendReason.trim().length > 500
                    }
                    className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {statusChanging ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري الإيقاف...</span>
                      </>
                    ) : (
                      <>
                        <ShieldBan className="w-3.5 h-3.5" />
                        <span>تأكيد الإيقاف</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCentersModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-between bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] rounded-lg">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                      مراكز تفعيل حسابات هويتي المعتمدة
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                      فروع مصلحة الأحوال المدنية النشطة والمخوّلة بالتفعيل الحضوري
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCentersModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-1.5 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex gap-2">
                <input
                  type="text"
                  value={centersGovFilter}
                  onChange={(e) => setCentersGovFilter(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void loadActivationCenters(centersGovFilter)}
                  placeholder="تصفية حسب المحافظة (مثال: عدن، صنعاء، تعز)..."
                  className="flex-1 text-xs px-3.5 py-2.5 bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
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
                  <div className="py-12 text-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
                    <RefreshCw className="w-7 h-7 animate-spin text-[#147A77] mx-auto mb-2" />
                    <span>جاري تحميل مراكز التفعيل...</span>
                  </div>
                ) : activationCenters.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#6D898A] dark:text-[#93B4B1]">
                    لا توجد مراكز تفعيل نشطة مطابقة للبحث حالياً.
                  </div>
                ) : (
                  activationCenters.map((center) => (
                    <div
                      key={center.id}
                      className="hw-glass-subtle p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-sm text-[#052F31] dark:text-[#F1F6F4]">
                          {center.branchName}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/80">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                            {center.governorate} - {center.district}
                            {center.addressDetails ? ` (${center.addressDetails})` : ""}
                          </span>
                          {center.phoneNumber && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums" dir="ltr">
                              <Phone className="w-3 h-3" />
                              {center.phoneNumber}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[10px] font-bold self-start sm:self-center shrink-0">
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
        <div className="p-10 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
          جاري التحميل...
        </div>
      }
    >
      <ActivationsContent />
    </Suspense>
  );
}
