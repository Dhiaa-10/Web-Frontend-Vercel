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
  ShieldAlert,
  Loader2,
} from "lucide-react";
import {
  apiGetAllUserAccounts,
  apiActivateCitizenAccount,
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

export default function AdminUsersManagementPage() {
  const { toast } = useNotification();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [users, setUsers] = useState<RegisteredUserAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  // Activation Action State
  const [activatingNid, setActivatingNid] = useState<string | null>(null);

  const showNotification = useCallback(
    (type: "success" | "error" | "info", message: string) => {
      if (type === "success") {
        toastRef.current.success(message);
      } else if (type === "error") {
        toastRef.current.error(message);
      } else {
        toastRef.current.info(message);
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
      } catch (err: any) {
        console.error("Failed to load user accounts:", err);
        showNotification("error", err.message || "حدث خطأ أثناء جلب قائمة المستخدمين");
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

  // Handle immediate manual activation by SuperAdmin
  const handleActivateUser = async (user: RegisteredUserAccountDto) => {
    if (activatingNid) return;
    setActivatingNid(user.nationalNumber);

    try {
      const res = await apiActivateCitizenAccount(user.nationalNumber);
      if (res.isSuccess) {
        showNotification("success", `تم تفعيل حساب المواطن (${user.fullName}) بنجاح.`);
        // Update local state
        setUsers((prev) =>
          prev.map((u) =>
            u.nationalNumber === user.nationalNumber
              ? { ...u, status: "Active", activatedAt: new Date().toISOString() }
              : u
          )
        );
      } else {
        showNotification("error", res.message || "فشلت عملية التفعيل.");
      }
    } catch (err: any) {
      console.error("Activation failed:", err);
      showNotification("error", err.message || "فشلت عملية التفعيل.");
    } finally {
      setActivatingNid(null);
    }
  };

  // Metrics calculation
  const metrics = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === "Active").length;
    const pending = users.filter((u) => u.status === "PendingActivation").length;
    const suspended = users.filter(
      (u) => u.status === "Suspended" || u.status === "Deactivated"
    ).length;

    return { total, active, pending, suspended };
  }, [users]);

  // Filtered list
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
      {/* Header Bento Card */}
      <BentoCard className="rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/20 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold text-[#052F31] dark:text-[#BFE5DF] tracking-wide">
              الإدارة المركزية السيادية
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31] dark:text-[#F1F6F4]">
            حسابات المستخدمين الرقمية (Digital User Accounts)
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#93B4B1] mt-1">
            سجل الحسابات الإلكترونية المسجلة عبر تطبيق هويتي، مع إمكانية المراقبة والتفعيل المباشر.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadUsers(true)}
          disabled={loading || refreshing}
          className="self-start md:self-auto v22-pill-btn px-4 py-2.5 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF] ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>تحديث السجل</span>
        </button>
      </BentoCard>

      {/* Metrics Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block">
                إجمالي الحسابات
              </span>
              <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4]">
                <AnimatedCounter value={metrics.total} />
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block">
                الحسابات النشطة والمفعلة
              </span>
              <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300">
                <AnimatedCounter value={metrics.active} />
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF1E7] dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#FDBA74] flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block">
                بانتظار التفعيل الحضوري
              </span>
              <div className="text-2xl font-black text-[#EA580C] dark:text-[#FDBA74]">
                <AnimatedCounter value={metrics.pending} />
              </div>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#93B4B1] font-medium block">
                معلقة / غير نشطة
              </span>
              <div className="text-2xl font-black text-rose-700 dark:text-rose-300">
                <AnimatedCounter value={metrics.suspended} />
              </div>
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Filters Toolbar */}
      <BentoCard className="p-4 rounded-2xl flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-[#6D898A] dark:text-[#93B4B1] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث بالاسم، الرقم الوطني، البريد، أو الهاتف..."
            className="w-full v22-glass-subtle rounded-xl pr-10 pl-4 py-2.5 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap w-full lg:w-auto justify-end">
          {[
            { value: "all", label: `الكل (${users.length})` },
            { value: "Active", label: "مفعل" },
            { value: "PendingActivation", label: "قيد التفعيل" },
            { value: "Suspended", label: "معلق" },
            { value: "Deactivated", label: "ملغي" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSelectedStatusFilter(opt.value)}
              data-active={selectedStatusFilter === opt.value}
              className="v22-pill-btn text-xs py-1.5 px-3"
            >
              {opt.label}
            </button>
          ))}
        </div>
      </BentoCard>

      {/* Users Table */}
      <div className="v22-table-wrap rounded-3xl">
        {loading ? (
          <div className="p-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77] mx-auto" />
            <p className="text-xs text-[#6D898A] dark:text-[#93B4B1] font-medium">
              جاري تحميل سجلات المستخدمين من الباكند...
            </p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Users className="w-12 h-12 text-slate-300 dark:text-[#BFE5DF]/30 mx-auto" />
            <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F1F6F4]">
              لا توجد حسابات مطابقة للبحث
            </h3>
            <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
              {searchTerm || selectedStatusFilter !== "all"
                ? "جرب تغيير معايير البحث أو تصفية الحالات."
                : "لم يتم تسجيل أي حسابات مستخدمين في النظام حتى الآن."}
            </p>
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
                  const isActivating = activatingNid === u.nationalNumber;
                  const isPending = u.status === "PendingActivation";
                  const isActive = u.status === "Active";

                  return (
                    <tr key={u.userId}>
                      {/* Name & ID */}
                      <td className="p-4">
                        <div className="font-bold text-[#052F31] dark:text-[#F1F6F4]">
                          {u.fullName}
                        </div>
                        <div className="text-[10px] font-mono text-[#6D898A] dark:text-[#93B4B1] mt-0.5">
                          ID: {u.userId.slice(0, 13)}...
                        </div>
                      </td>

                      {/* National Number */}
                      <td className="p-4">
                        <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF] bg-sky-500/10 px-2.5 py-1 rounded-lg border border-sky-500/20">
                          {u.nationalNumber}
                        </span>
                      </td>

                      {/* Contact Info */}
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
                            <span className="font-mono">{u.phoneNumber}</span>
                          </div>
                        )}
                        {!u.email && !u.phoneNumber && (
                          <span className="text-[#6D898A] dark:text-[#93B4B1] text-[11px]">—</span>
                        )}
                      </td>

                      {/* Created At */}
                      <td className="p-4 text-[#456A6D] dark:text-[#93B4B1] font-mono text-[11px]">
                        <span dir="ltr">{formatDate(u.createdAt)}</span>
                      </td>

                      {/* Status */}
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
                            <span>{u.status}</span>
                          </span>
                        )}
                      </td>

                      {/* Activated At */}
                      <td className="p-4 text-[#456A6D] dark:text-[#93B4B1] font-mono text-[11px]">
                        <span dir="ltr">{formatDate(u.activatedAt)}</span>
                      </td>

                      {/* Actions */}
                      <td className="p-4 text-center">
                        {isPending ? (
                          <button
                            type="button"
                            onClick={() => handleActivateUser(u)}
                            disabled={isActivating}
                            className="v22-coral-btn py-1.5 px-3.5 text-[11px] mx-auto"
                          >
                            {isActivating ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <UserCheck className="w-3.5 h-3.5" />
                            )}
                            <span>تفعيل فوري</span>
                          </button>
                        ) : isActive ? (
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                            تم التوثيق
                          </span>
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
    </div>
  );
}
