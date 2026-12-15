"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Users,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  Phone,
  Mail,
  UserCheck,
  ShieldBan,
  ShieldCheck,
  AlertCircle,
  X,
  Loader2,
} from "lucide-react";
import {
  apiGetAllUserAccounts,
  apiSuspendCitizenAccount,
  apiUnsuspendCitizenAccount,
  RegisteredUserAccountDto,
} from "@/lib/api/authService";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as { message?: unknown }).message === "string" &&
    (err as { message: string }).message
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

const USER_STATUS_LABELS: Record<string, string> = {
  Active: "مفعل",
  PendingActivation: "قيد التفعيل",
  Suspended: "معلّق",
  Deactivated: "ملغي",
};

export default function AdminUsersManagementPage() {
  const { toast, confirm } = useNotification();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [users, setUsers] = useState<RegisteredUserAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  const [processingNid, setProcessingNid] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<RegisteredUserAccountDto | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendError, setSuspendError] = useState<string | null>(null);
  const [suspending, setSuspending] = useState(false);

  const showNotification = useCallback(
    (type: "success" | "error", message: string) => {
      if (type === "success") {
        toastRef.current.success(message);
      } else {
        toastRef.current.error(message);
      }
    },
    []
  );

  const loadUsers = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await apiGetAllUserAccounts();
        if (res.isSuccess && Array.isArray(res.data)) {
          setUsers(res.data);
        } else {
          showNotification("error", res.message || "تعذر تحميل حسابات المستخدمين");
        }
      } catch (err: unknown) {
        console.error("Failed to load user accounts:", err);
        showNotification("error", getErrorMessage(err, "حدث خطأ أثناء جلب قائمة المستخدمين"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showNotification]
  );

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openSuspendModal = (user: RegisteredUserAccountDto) => {
    setSuspendTarget(user);
    setSuspendReason("");
    setSuspendError(null);
  };

  const closeSuspendModal = () => {
    if (suspending) return;
    setSuspendTarget(null);
    setSuspendReason("");
    setSuspendError(null);
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || suspending) return;

    const trimmedReason = suspendReason.trim();
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      setSuspendError("يجب أن يتراوح سبب الإيقاف بين 5 و 500 حرف.");
      return;
    }

    setSuspending(true);
    setSuspendError(null);
    try {
      const res = await apiSuspendCitizenAccount({
        nationalNumber: suspendTarget.nationalNumber,
        reason: trimmedReason,
      });
      if (res.isSuccess) {
        showNotification("success", `تم إيقاف حساب المواطن (${suspendTarget.fullName}) إدارياً بنجاح.`);
        setUsers((prev) =>
          prev.map((u) =>
            u.nationalNumber === suspendTarget.nationalNumber
              ? { ...u, status: "Suspended" }
              : u
          )
        );
        setSuspendTarget(null);
        setSuspendReason("");
      } else {
        const msg = res.message || "فشلت عملية إيقاف الحساب.";
        setSuspendError(msg);
        showNotification("error", msg);
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية إيقاف الحساب.");
      setSuspendError(msg);
      showNotification("error", msg);
    } finally {
      setSuspending(false);
    }
  };

  const handleUnsuspendUser = async (user: RegisteredUserAccountDto) => {
    if (processingNid) return;

    const confirmed = await confirm({
      title: "فك إيقاف حساب المواطن",
      message: `هل تريد إعادة تنشيط حساب المواطن (${user.fullName}) ذي الرقم الوطني ${user.nationalNumber} والسماح له بتسجيل الدخول؟`,
      type: "info",
      confirmText: "تأكيد فك الإيقاف",
      cancelText: "إلغاء",
    });
    if (!confirmed) return;

    setProcessingNid(user.nationalNumber);
    try {
      const res = await apiUnsuspendCitizenAccount(user.nationalNumber);
      if (res.isSuccess) {
        showNotification("success", `تم فك إيقاف حساب المواطن (${user.fullName}) وإعادة تنشيطه بنجاح.`);
        setUsers((prev) =>
          prev.map((u) =>
            u.nationalNumber === user.nationalNumber
              ? { ...u, status: "Active", activatedAt: u.activatedAt || new Date().toISOString() }
              : u
          )
        );
      } else {
        showNotification("error", res.message || "فشلت عملية فك الإيقاف.");
      }
    } catch (err: unknown) {
      console.error("Unsuspend failed:", err);
      showNotification("error", getErrorMessage(err, "فشلت عملية فك الإيقاف."));
    } finally {
      setProcessingNid(null);
    }
  };

  const metrics = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === "Active").length;
    const pending = users.filter((u) => u.status === "PendingActivation").length;
    const suspended = users.filter(
      (u) => u.status === "Suspended" || u.status === "Deactivated"
    ).length;

    return { total, active, pending, suspended };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        searchTerm === "" ||
        u.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.nationalNumber?.includes(searchTerm) ||
        u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.phoneNumber?.includes(searchTerm);

      const matchesStatus =
        selectedStatusFilter === "all" || u.status === selectedStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [users, searchTerm, selectedStatusFilter]);

  return (
    <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      <BentoCard className="rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/20 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold text-[#052F31] dark:text-[#BFE5DF] tracking-wide">
              الإدارة المركزية
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31] dark:text-[#F1F6F4]">
            حسابات المستخدمين الرقمية
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#93B4B1] mt-1">
            سجل الحسابات الإلكترونية المسجلة عبر تطبيق هويتي، مع إمكانية المراقبة وإدارة الإيقاف وفك الإيقاف الإداري.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadUsers(true)}
          disabled={loading || refreshing}
          className="self-start md:self-auto hw-pill-btn px-4 py-2.5 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF] ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>تحديث السجل</span>
        </button>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between border-[#0C4A4E]/25 dark:border-[#BFE5DF]/25">
            <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-bold block mb-2">
              إجمالي الحسابات
            </span>
            <div className="text-4xl font-black text-[#052F31] dark:text-[#F1F6F4] tabular-nums">
              <AnimatedCounter value={metrics.total} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block mb-1">
              الحسابات النشطة والمفعلة
            </span>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              <AnimatedCounter value={metrics.active} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block mb-1">
              بانتظار التفعيل الحضوري
            </span>
            <div className="text-2xl font-black text-[#0C4A4E] dark:text-[#BFE5DF] tabular-nums">
              <AnimatedCounter value={metrics.pending} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block mb-1">
              معلقة / غير نشطة
            </span>
            <div className="text-2xl font-black text-rose-700 dark:text-rose-300 tabular-nums">
              <AnimatedCounter value={metrics.suspended} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-4 rounded-xl flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-[#6D898A] dark:text-[#93B4B1] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث بالاسم، الرقم الوطني، البريد، أو الهاتف..."
            className="w-full hw-glass-subtle rounded-xl pr-10 pl-4 py-2.5 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap w-full lg:w-auto justify-end">
          {[
            { value: "all", label: `الكل (${users.length})` },
            { value: "Active", label: "مفعل" },
            { value: "PendingActivation", label: "قيد التفعيل" },
            { value: "Suspended", label: "معلّق" },
            { value: "Deactivated", label: "ملغي" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSelectedStatusFilter(opt.value)}
              data-active={selectedStatusFilter === opt.value}
              className="hw-pill-btn text-xs py-1.5 px-3"
            >
              {opt.label}
            </button>
          ))}
        </div>
      </BentoCard>

      <div className="hw-table-wrap rounded-xl">
        {loading ? (
          <div className="p-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77] mx-auto" />
            <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] font-medium">
              جاري تحميل حسابات المستخدمين...
            </p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Users className="w-12 h-12 text-slate-300 dark:text-[#BFE5DF]/30 mx-auto" />
            <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F1F6F4]">
              {searchTerm || selectedStatusFilter !== "all"
                ? "لا توجد حسابات مطابقة لمعايير البحث"
                : "لم يتم تسجيل أي حسابات مستخدمين حتى الآن"}
            </h3>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr>
                  <th className="p-4">المستخدم / المواطن</th>
                  <th className="p-4">الرقم الوطني</th>
                  <th className="p-4">بيانات الاتصال</th>
                  <th className="p-4">تاريخ التسجيل</th>
                  <th className="p-4">حالة الحساب</th>
                  <th className="p-4">تاريخ التفعيل</th>
                  <th className="p-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {filteredUsers.map((u) => {
                  const isProcessing = processingNid === u.nationalNumber;
                  const isPending = u.status === "PendingActivation";
                  const isActive = u.status === "Active";
                  const isSuspended = u.status === "Suspended";

                  return (
                    <tr key={u.userId}>
                      <td className="p-4">
                        <div className="font-bold text-[#052F31] dark:text-[#F1F6F4]">
                          {u.fullName}
                        </div>
                        <div className="text-[10px] font-mono text-[#6D898A] dark:text-[#93B4B1] mt-0.5">
                          {u.userId.slice(0, 13)}...
                        </div>
                      </td>

                      <td className="p-4">
                        <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#BFE5DF] bg-sky-500/10 px-2.5 py-1 rounded-lg border border-sky-500/20">
                          {u.nationalNumber}
                        </span>
                      </td>

                      <td className="p-4 space-y-1">
                        {u.email && (
                          <div className="flex items-center gap-1.5 text-[#456A6D] dark:text-[#BFE5DF]/85 text-[11px]">
                            <Mail className="w-3.5 h-3.5 opacity-70 shrink-0" />
                            <span className="font-mono">{u.email}</span>
                          </div>
                        )}
                        {u.phoneNumber && (
                          <div className="flex items-center gap-1.5 text-[#456A6D] dark:text-[#BFE5DF]/85 text-[11px]">
                            <Phone className="w-3.5 h-3.5 opacity-70 shrink-0" />
                            <span className="font-mono tabular-nums">{u.phoneNumber}</span>
                          </div>
                        )}
                        {!u.email && !u.phoneNumber && (
                          <span className="text-[#6D898A] dark:text-[#93B4B1] text-[11px]">—</span>
                        )}
                      </td>

                      <td className="p-4 text-[#456A6D] dark:text-[#93B4B1] font-mono tabular-nums text-[11px]">
                        <span dir="ltr">{formatDate(u.createdAt)}</span>
                      </td>

                      <td className="p-4">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>مفعل</span>
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 font-bold text-[11px] animate-pulse">
                            <Clock className="w-3 h-3" />
                            <span>قيد التفعيل</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 font-bold text-[11px]">
                            <XCircle className="w-3 h-3" />
                            <span>{USER_STATUS_LABELS[u.status] || u.status}</span>
                          </span>
                        )}
                      </td>

                      <td className="p-4 text-[#456A6D] dark:text-[#93B4B1] font-mono tabular-nums text-[11px]">
                        <span dir="ltr">{formatDate(u.activatedAt)}</span>
                      </td>

                      <td className="p-4 text-center">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[10px] font-semibold">
                            <UserCheck className="w-3 h-3" />
                            <span>التفعيل عبر الأحوال المدنية</span>
                          </span>
                        ) : isActive ? (
                          <button
                            type="button"
                            onClick={() => openSuspendModal(u)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 mx-auto"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                            <span>إيقاف الحساب</span>
                          </button>
                        ) : isSuspended ? (
                          <button
                            type="button"
                            onClick={() => handleUnsuspendUser(u)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 mx-auto"
                          >
                            {isProcessing ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            <span>فك الإيقاف</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AnimatePresence>
        {suspendTarget && (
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
              transition={{ duration: 0.22 }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 w-full max-w-md rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-rose-500/15 bg-rose-500/10 dark:bg-rose-950/35 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg">
                    <ShieldBan className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                      إيقاف حساب مواطن إدارياً
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                      {suspendTarget.fullName} ({suspendTarget.nationalNumber})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeSuspendModal}
                  disabled={suspending}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer p-1.5 rounded-xl disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmSuspend} className="p-5 space-y-4">
                <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                  سيؤدي إيقاف الحساب إلى منع المستخدم من تسجيل الدخول أو تجديد الجلسة لحين فك الإيقاف.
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
                    onClick={closeSuspendModal}
                    disabled={suspending}
                    className="hw-pill-btn px-4 py-2 text-xs disabled:opacity-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={
                      suspending ||
                      suspendReason.trim().length < 5 ||
                      suspendReason.trim().length > 500
                    }
                    className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {suspending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري الإيقاف...</span>
                      </>
                    ) : (
                      <>
                        <ShieldBan className="w-3.5 h-3.5" />
                        <span>تأكيد إيقاف الحساب</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
