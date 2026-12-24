"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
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
  Loader2,
  RotateCcw,
} from "lucide-react";
import {
  apiGetAllUserAccounts,
  apiSuspendCitizenAccount,
  apiUnsuspendCitizenAccount,
  RegisteredUserAccountDto,
} from "@/lib/api/authService";
import { useAuth, canManageCitizenAccountSuspension } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { CitizenAccountSuspendModal } from "@/components/shared/CitizenAccountSuspendModal";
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
  const { user } = useAuth();
  const canManageSuspension = canManageCitizenAccountSuspension(user);
  const { toast, confirm } = useNotification();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [users, setUsers] = useState<RegisteredUserAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  const [suspendTarget, setSuspendTarget] = useState<RegisteredUserAccountDto | null>(null);
  const [suspending, setSuspending] = useState(false);
  const [unsuspendingNid, setUnsuspendingNid] = useState<string | null>(null);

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

  const handleConfirmSuspend = async (reason?: string) => {
    if (!suspendTarget || suspending) return;
    setSuspending(true);

    try {
      const res = await apiSuspendCitizenAccount(suspendTarget.nationalNumber, reason);
      if (res.isSuccess) {
        showNotification(
          "success",
          `تم توقيف الحساب الرقمي للمواطن (${suspendTarget.fullName}) بنجاح.`
        );
        setUsers((prev) =>
          prev.map((u) =>
            u.nationalNumber === suspendTarget.nationalNumber
              ? { ...u, status: "Suspended" }
              : u
          )
        );
        setSuspendTarget(null);
        await loadUsers(true);
      } else {
        showNotification("error", res.message || "فشلت عملية توقيف الحساب.");
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية توقيف الحساب.");
      showNotification("error", msg);
    } finally {
      setSuspending(false);
    }
  };

  const handleUnsuspendUser = async (targetUser: RegisteredUserAccountDto) => {
    if (unsuspendingNid) return;

    const confirmed = await confirm({
      title: "فك إيقاف حساب المواطن",
      message: `هل تريد إعادة تنشيط حساب المواطن (${targetUser.fullName}) ذي الرقم الوطني ${targetUser.nationalNumber} والسماح له بتسجيل الدخول؟`,
      type: "info",
      confirmText: "تأكيد فك الإيقاف",
      cancelText: "إلغاء",
    });
    if (!confirmed) return;

    setUnsuspendingNid(targetUser.nationalNumber);
    try {
      const res = await apiUnsuspendCitizenAccount(targetUser.nationalNumber);
      if (res.isSuccess) {
        showNotification(
          "success",
          `تمت إعادة تفعيل الحساب الرقمي للمواطن (${targetUser.fullName}) بنجاح.`
        );
        setUsers((prev) =>
          prev.map((u) =>
            u.nationalNumber === targetUser.nationalNumber
              ? { ...u, status: "Active", activatedAt: u.activatedAt || new Date().toISOString() }
              : u
          )
        );
        await loadUsers(true);
      } else {
        showNotification("error", res.message || "فشلت عملية إعادة تفعيل الحساب.");
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية إعادة تفعيل الحساب.");
      showNotification("error", msg);
    } finally {
      setUnsuspendingNid(null);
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] mb-2">
            <span className="hw-gold-dot" />
            <span className="text-[11px] font-bold text-[#163D42] dark:text-[#F4F7F7] tracking-wide">
              الإدارة المركزية
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
            حسابات المستخدمين الرقمية
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1">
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
            className={`w-4 h-4 text-[#2C2C2E] dark:text-white ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>تحديث السجل</span>
        </button>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard interactive className="hw-gold-accent-line p-6 rounded-xl h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold flex items-center gap-2 mb-2">
              <span className="hw-gold-dot" />
              <span>إجمالي الحسابات</span>
            </span>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
              <AnimatedCounter value={metrics.total} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-medium block mb-1">
              الحسابات النشطة والمفعلة
            </span>
            <div className="text-2xl font-black text-[#126B58] dark:text-[#20C373] tabular-nums">
              <AnimatedCounter value={metrics.active} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-medium block mb-1">
              بانتظار التفعيل الحضوري
            </span>
            <div className="text-2xl font-black text-[#9A762D] dark:text-[#D9B462] tabular-nums">
              <AnimatedCounter value={metrics.pending} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-medium block mb-1">
              معلقة / غير نشطة
            </span>
            <div className="text-2xl font-black text-[#C8433E] dark:text-[#FF5A52] tabular-nums">
              <AnimatedCounter value={metrics.suspended} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-4 rounded-xl flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-[#2C2C2E]/60 dark:text-white/70 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث بالاسم، الرقم الوطني، البريد، أو الهاتف..."
            className="hw-filter-input w-full !pr-10 !pl-4 py-2.5 text-xs"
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
              aria-pressed={selectedStatusFilter === opt.value}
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
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77] dark:text-[#178A86] mx-auto" />
            <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D] font-medium">
              جاري تحميل حسابات المستخدمين...
            </p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Users className="w-12 h-12 text-[#8E8F90]/50 dark:text-[#8E8F90]/40 mx-auto" />
            <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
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
                  const isUnsuspending = unsuspendingNid === u.nationalNumber;
                  const isPending = u.status === "PendingActivation";
                  const isActive = u.status === "Active";
                  const isSuspended = u.status === "Suspended";
                  const isDeactivated = u.status === "Deactivated";

                  return (
                    <tr key={u.userId}>
                      <td className="p-4">
                        <div className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                          {u.fullName}
                        </div>
                        <div className="text-[10px] font-mono text-[#6D898A] dark:text-[#8E8F90] mt-0.5">
                          {u.userId.slice(0, 13)}...
                        </div>
                      </td>

                      <td className="p-4">
                        <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7] bg-[#F0F5F4] dark:bg-[#212A2D] px-2.5 py-1 rounded-lg border border-[#E2EAE7] dark:border-white/[0.08]">
                          {u.nationalNumber}
                        </span>
                      </td>

                      <td className="p-4 space-y-1">
                        {u.email && (
                          <div className="flex items-center gap-1.5 text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                            <Mail className="w-3.5 h-3.5 text-[#456A6D] dark:text-white opacity-75 shrink-0" />
                            <span className="font-mono">{u.email}</span>
                          </div>
                        )}
                        {u.phoneNumber && (
                          <div className="flex items-center gap-1.5 text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                            <Phone className="w-3.5 h-3.5 text-[#456A6D] dark:text-white opacity-75 shrink-0" />
                            <span className="font-mono tabular-nums">{u.phoneNumber}</span>
                          </div>
                        )}
                        {!u.email && !u.phoneNumber && (
                          <span className="text-[#6D898A] dark:text-[#8E8F90] text-[11px]">—</span>
                        )}
                      </td>

                      <td className="p-4 text-[#456A6D] dark:text-[#8E9B9D] font-mono tabular-nums text-[11px]">
                        <span dir="ltr">{formatDate(u.createdAt)}</span>
                      </td>

                      <td className="p-4">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#126B58]/20 dark:border-[#20C373]/25 font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>مفعل</span>
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#9A762D] dark:text-[#D9B462] border border-[#C29B48]/25 dark:border-[#D9B462]/25 font-bold text-[11px] animate-pulse">
                            <Clock className="w-3 h-3" />
                            <span>قيد التفعيل</span>
                          </span>
                        ) : isSuspended ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#C8433E]/20 dark:border-[#FF5A52]/25 font-bold text-[11px]">
                            <ShieldBan className="w-3 h-3" />
                            <span>موقوف إدارياً</span>
                          </span>
                        ) : isDeactivated ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border border-[#E2EAE7] dark:border-white/[0.08] font-bold text-[11px]">
                            <XCircle className="w-3 h-3" />
                            <span>معطل</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#C8433E]/20 dark:border-[#FF5A52]/25 font-bold text-[11px]">
                            <XCircle className="w-3 h-3" />
                            <span>{USER_STATUS_LABELS[u.status] || u.status}</span>
                          </span>
                        )}
                      </td>

                      <td className="p-4 text-[#456A6D] dark:text-[#8E9B9D] font-mono tabular-nums text-[11px]">
                        <span dir="ltr">{formatDate(u.activatedAt)}</span>
                      </td>

                      <td className="p-4 text-center">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#9A762D] dark:text-[#D9B462] border border-[#C29B48]/25 dark:border-[#D9B462]/25 text-[10px] font-semibold">
                            <UserCheck className="w-3 h-3" />
                            <span>التفعيل عبر الأحوال المدنية</span>
                          </span>
                        ) : isActive ? (
                          canManageSuspension ? (
                            <button
                              type="button"
                              onClick={() => setSuspendTarget(u)}
                              disabled={suspending}
                              className="px-3 py-1.5 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52] text-[11px] font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 mx-auto"
                            >
                              <ShieldBan className="w-3.5 h-3.5" />
                              <span>توقيف الحساب</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#126B58] dark:text-[#20C373] font-semibold">
                              تم التوثيق
                            </span>
                          )
                        ) : isSuspended ? (
                          canManageSuspension ? (
                            <button
                              type="button"
                              onClick={() => handleUnsuspendUser(u)}
                              disabled={isUnsuspending}
                              className="px-3 py-1.5 rounded-full bg-[#126B58]/10 dark:bg-[#20C373]/12 hover:bg-[#126B58]/20 dark:hover:bg-[#20C373]/20 border border-[#126B58]/25 dark:border-[#20C373]/30 text-[#126B58] dark:text-[#20C373] text-[11px] font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 mx-auto"
                            >
                              {isUnsuspending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>إعادة تفعيل الحساب</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">—</span>
                          )
                        ) : (
                          <span className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">—</span>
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

      <CitizenAccountSuspendModal
        isOpen={Boolean(suspendTarget)}
        onClose={() => {
          if (!suspending) setSuspendTarget(null);
        }}
        citizenName={suspendTarget?.fullName || ""}
        nationalNumber={suspendTarget?.nationalNumber || ""}
        submitting={suspending}
        onConfirm={handleConfirmSuspend}
      />
    </div>
  );
}
