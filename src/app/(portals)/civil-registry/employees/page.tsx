"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Users,
  UserPlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  Eye,
  ShieldCheck,
  Power,
  RefreshCw,
  X,
  Calendar,
} from "lucide-react";
import { employeesService } from "@/lib/api/employeesService";
import { Employee } from "@/types/admin";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

export default function CivilRegistryEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "الفرع الرئيسي");

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form states
  const [nationalNumber, setNationalNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const res = await employeesService.getEmployees();
      if (res.isSuccess) {
        setEmployees(res.employees);
        if (res.branchName) setBranchName(res.branchName);
      } else {
        setFeedback({ type: "error", message: res.message || "حدث خطأ أثناء جلب كادر الفرع." });
      }
    } catch {
      setFeedback({ type: "error", message: "تعذر الاتصال بالخادم لجلب الموظفين." });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!nationalNumber.trim()) {
      const msg = "يرجى إدخال الرقم الوطني للمواطن المراد تعيينه.";
      setModalError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await employeesService.assignEmployee(nationalNumber.trim());
      if (res.isSuccess && res.employee) {
        setEmployees((prev) => [res.employee!, ...prev]);
        setAddModalOpen(false);
        setNationalNumber("");
        setModalError(null);
        const successMsg = `تم تكليف الموظف (${res.employee.fullName}) برقم وظيفي: ${res.employee.employeeNumber} بنجاح.`;
        toast.success(successMsg);
        setFeedback({
          type: "success",
          message: successMsg,
        });
      } else {
        const errMsg = res.message || "فشلت عملية تكليف الموظف.";
        setModalError(errMsg);
        toast.error(errMsg);
      }
    } catch (err: any) {
      const errMsg = err?.message || "حدث خطأ أثناء تكليف الموظف.";
      setModalError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (emp: Employee) => {
    const isCurrentlyActive = emp.isActive;
    const isConfirmed = await confirm({
      title: isCurrentlyActive ? "تأكيد تعطيل حساب الموظف" : "تأكيد تنشيط حساب الموظف",
      message: isCurrentlyActive
        ? `هل أنت متأكد من تجميد صلاحيات الموظف (${emp.fullName})؟ لن يتمكن من تسجيل الدخول أو إنجاز المعاملات حتى إعادة تنشيطه.`
        : `هل أنت متأكد من إعادة تنشيط وتفعيل حساب الموظف (${emp.fullName})؟`,
      type: isCurrentlyActive ? "warning" : "info",
      confirmText: isCurrentlyActive ? "نعم، تجميد الصلاحيات" : "نعم، تنشيط الحساب",
      cancelText: "إلغاء",
    });

    if (!isConfirmed) return;

    try {
      const res = isCurrentlyActive
        ? await employeesService.deactivateEmployee(emp.id)
        : await employeesService.activateEmployee(emp.id);

      if (res.isSuccess) {
        setEmployees((prev) =>
          prev.map((e) =>
            e.id === emp.id
              ? {
                  ...e,
                  isActive: !isCurrentlyActive,
                  accountStatus: (!isCurrentlyActive ? "Active" : "Suspended") as "Active" | "Suspended",
                }
              : e
          )
        );
        if (selectedEmployee && selectedEmployee.id === emp.id) {
          setSelectedEmployee((prev) =>
            prev
              ? {
                  ...prev,
                  isActive: !isCurrentlyActive,
                  accountStatus: (!isCurrentlyActive ? "Active" : "Suspended") as "Active" | "Suspended",
                }
              : null
          );
        }
        const sMsg = `تم ${!isCurrentlyActive ? "تنشيط" : "تعطيل"} حساب الموظف (${emp.fullName}).`;
        toast.success(sMsg);
        setFeedback({
          type: "success",
          message: sMsg,
        });
      } else {
        const eMsg = res.message || "فشل تحديث حالة الحساب.";
        toast.error(eMsg);
        setFeedback({ type: "error", message: eMsg });
      }
    } catch {
      const eMsg = "فشل تحديث حالة الحساب.";
      toast.error(eMsg);
      setFeedback({ type: "error", message: eMsg });
    }
  };

  const openDetailsModal = async (emp: Employee) => {
    setSelectedEmployee(emp);
    setDetailsModalOpen(true);
    setFetchingDetails(true);
    try {
      const res = await employeesService.getEmployeeById(emp.id);
      if (res.isSuccess && res.employee) {
        setSelectedEmployee(res.employee);
      }
    } catch {
      // keep optimistic data
    } finally {
      setFetchingDetails(false);
    }
  };

  const filtered = employees.filter((e) => {
    const matchesSearch =
      e.fullName.toLowerCase().includes(search.toLowerCase()) ||
      e.nationalNumber.includes(search) ||
      e.employeeNumber.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && e.isActive) ||
      (statusFilter === "suspended" && !e.isActive);
    return matchesSearch && matchesStatus;
  });

  const activeCount = employees.filter((e) => e.isActive).length;
  const suspendedCount = employees.filter((e) => !e.isActive).length;
  const readinessPct =
    employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 100;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Hero Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#FF6B35]" />
              <span>صلاحيات مدير المؤسسة / مدير الفرع (مستوى 2)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              إدارة موظفي الفرع والصلاحيات — {branchName}
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              إدارة كادر مصلحة الأحوال المدنية الخاص بفرع ({branchName}) وتكليف موظفين جدد ومتابعة حالتهم الميدانية
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadEmployees}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNationalNumber("");
                setModalError(null);
                setAddModalOpen(true);
              }}
              className="v22-coral-btn !px-5 !py-2.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة موظف جديد للفرع</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`p-4 rounded-2xl border text-xs flex items-center justify-between ${
              feedback.type === "success"
                ? "bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-200"
                : "bg-rose-50/90 dark:bg-rose-950/50 border-rose-200 dark:border-rose-700/40 text-rose-800 dark:text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="font-semibold">{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-full cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl flex items-center justify-between">
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                إجمالي كادر الفرع
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-1">
                <AnimatedCounter value={employees.length} locale="ar-YE-u-nu-latn" suffix=" موظفاً" />
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#E6F1EE] dark:bg-[#147A77]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
              <Users className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl flex items-center justify-between">
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                الموظفون في الخدمة
              </span>
              <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                <AnimatedCounter value={activeCount} locale="ar-YE-u-nu-latn" suffix=" نشط" />
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl flex items-center justify-between">
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                حسابات موقوفة مؤقتاً
              </span>
              <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-1">
                <AnimatedCounter value={suspendedCount} locale="ar-YE-u-nu-latn" suffix=" موقوف" />
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl flex items-center justify-between">
            <div>
              <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-semibold">
                نسبة الجاهزية التشغيلية
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-1">
                <AnimatedCounter value={readinessPct} suffix="%" />
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Filter and Search */}
      <BentoCard className="p-4 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#BFE5DF]/60" />
          <input
            type="text"
            placeholder="البحث بالاسم أو الرقم الوظيفي أو الوطني..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-3 pr-10 py-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            data-active={statusFilter === "all"}
            className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
          >
            كافة الموظفين ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            data-active={statusFilter === "active"}
            className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
          >
            النشطون ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("suspended")}
            data-active={statusFilter === "suspended"}
            className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
          >
            الموقوفون ({suspendedCount})
          </button>
        </div>
      </BentoCard>

      {/* Employees Table */}
      <div className="v22-table-wrap">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-5">اسم الموظف / الضابط</th>
                <th className="py-3.5 px-5">الرقم الوظيفي</th>
                <th className="py-3.5 px-5">الرقم الوطني</th>
                <th className="py-3.5 px-5">المسمى الوظيفي</th>
                <th className="py-3.5 px-5">بيانات الاتصال</th>
                <th className="py-3.5 px-5 text-center">الحالة</th>
                <th className="py-3.5 px-5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#6D898A] dark:text-[#BFE5DF]/70">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#147A77]" />
                      <span className="text-xs">جاري تحميل بيانات الموظفين...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#BFE5DF]/70 text-xs">
                    {employees.length === 0
                      ? "لا يوجد موظفون في هذا الفرع حتى الآن."
                      : "لا يوجد موظفون يطابقون معايير البحث."}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-5 font-bold text-[#163D42] dark:text-white">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0C4A4E] to-[#052F31] text-white flex items-center justify-center font-bold text-xs shrink-0 border border-[#BFE5DF]/25">
                          {emp.fullName.slice(0, 2)}
                        </div>
                        <div>
                          <div>{emp.fullName}</div>
                          <div className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-normal">
                            {emp.branchName || branchName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-[#163D42] dark:text-[#E6F1EE]">
                      {emp.roleLabel}
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#BFE5DF]/75 space-y-0.5">
                      <div className="flex items-center gap-1 font-mono text-[11px]">
                        <Phone className="w-3 h-3 opacity-60" />
                        <span>{emp.phoneNumber || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] opacity-75">
                        <Mail className="w-3 h-3 opacity-60" />
                        <span className="truncate max-w-[150px]">{emp.email || "—"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          emp.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                            : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40"
                        }`}
                      >
                        {emp.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(emp)}
                          className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                            emp.isActive
                              ? "border-amber-200 dark:border-amber-700/40 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                              : "border-emerald-200 dark:border-emerald-700/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                          }`}
                          title={emp.isActive ? "إيقاف الحساب مؤقتاً" : "إعادة تفعيل الحساب"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetailsModal(emp)}
                          className="v22-pill-btn !p-1.5 !rounded-xl"
                          title="عرض ملف وبيانات الموظف المعتمدة"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => {
              setAddModalOpen(false);
              setNationalNumber("");
              setModalError(null);
            }}
            className="fixed inset-0 bg-[#031F21]/65 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20"
            >
              <div className="flex items-center justify-between border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15 pb-3">
                <h3 className="text-sm font-bold text-[#052F31] dark:text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                  تكليف موظف جديد بفرع ({branchName})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalOpen(false);
                    setNationalNumber("");
                    setModalError(null);
                  }}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} autoComplete="off" className="space-y-4 text-xs">
                <div className="p-3.5 bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-700/40 rounded-2xl text-sky-900 dark:text-sky-100 space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-xs text-[#052F31] dark:text-[#BFE5DF]">
                    <CheckCircle2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                    الربط التلقائي والتحقق من السجل المدني
                  </p>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/80 leading-relaxed">
                    أدخل الرقم الوطني للمواطن (11 خانة). يتحقق النظام فورياً من هويته في السجل المدني ووجود حساب مستخدم نشط، ثم يلحقه بكادر الفرع ويصدر رقماً وظيفياً معتمداً.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#163D42] dark:text-[#BFE5DF] block">
                    الرقم الوطني للمواطن (11 خانة):
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={nationalNumber}
                    onChange={(e) => {
                      setNationalNumber(e.target.value.replace(/\D/g, ""));
                      if (modalError) setModalError(null);
                    }}
                    placeholder="مثال: 01001000001"
                    className="w-full p-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl font-mono text-sm text-[#163D42] dark:text-white focus:outline-none focus:border-[#147A77]"
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setAddModalOpen(false);
                      setNationalNumber("");
                      setModalError(null);
                    }}
                    className="v22-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn !px-5 !py-2"
                  >
                    {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{submitting ? "جاري التحقق والتكليف..." : "تأكيد التكليف وإصدار الرقم الوظيفي"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Employee Details Modal */}
      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setDetailsModalOpen(false)}
            className="fixed inset-0 bg-[#031F21]/65 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF]">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#052F31] dark:text-white">
                      ملف وبيانات الموظف المعتمدة
                    </h3>
                    <p className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                      {fetchingDetails ? "جاري مزامنة أحدث بيانات من الخادم..." : "سجل موثق من السجل المدني وقاعدة بيانات الموظفين"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Employee Main Card */}
              <div className="v22-glass-subtle p-4 flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0C4A4E] to-[#052F31] text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0">
                  {selectedEmployee.fullName.slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-[#163D42] dark:text-white truncate">
                      {selectedEmployee.fullName}
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/40 shrink-0">
                      موثق
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5 flex items-center gap-2">
                    <span>الرقم الوظيفي:</span>
                    <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {selectedEmployee.employeeNumber}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                    selectedEmployee.isActive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                      : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40"
                  }`}
                >
                  {selectedEmployee.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                </span>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    الرقم الوطني الموحد
                  </span>
                  <span className="font-mono font-bold text-[#163D42] dark:text-white text-xs">
                    {selectedEmployee.nationalNumber}
                  </span>
                </div>
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    الفرع الملحق به
                  </span>
                  <span className="font-bold text-[#163D42] dark:text-white text-xs">
                    {selectedEmployee.branchName || branchName}
                  </span>
                </div>
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    رقم الهاتف
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-xs text-[#163D42] dark:text-white">
                    <Phone className="w-3 h-3 opacity-60" />
                    <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    البريد الإلكتروني
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-white truncate">
                    <Mail className="w-3 h-3 opacity-60 shrink-0" />
                    <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    المؤسسة التابعة
                  </span>
                  <span className="font-semibold text-[#163D42] dark:text-white text-xs">
                    {selectedEmployee.organizationName || "مصلحة الأحوال المدنية"}
                  </span>
                </div>
                <div className="v22-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-semibold block">
                    تاريخ الالتحاق والتكليف
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-white">
                    <Calendar className="w-3 h-3 opacity-60" />
                    <span dir="ltr" className="font-mono inline-block">
                      {formatDate(selectedEmployee.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Security note */}
              <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 rounded-2xl text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
                <span className="font-bold block mb-0.5">ℹ️ تنبيه إداري ونظامي:</span>
                البيانات الشخصية والاسم الرباعي مستخرجة مركزياً من السجل المدني ولا يمكن تعديلها يدوياً من صلاحيات الفرع.
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(selectedEmployee)}
                  className={`px-4 py-2 rounded-full font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                    selectedEmployee.isActive
                      ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40"
                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{selectedEmployee.isActive ? "تعطيل الصلاحيات مؤقتاً" : "إعادة تنشيط الصلاحيات"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="v22-pill-btn !px-5 !py-2 text-xs"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
