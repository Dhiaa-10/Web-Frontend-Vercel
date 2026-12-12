"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Users,
  UserPlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  Eye,
  Power,
  RefreshCw,
  X,
  Car,
  ShieldCheck,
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

export default function TrafficEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "مرور أمانة العاصمة");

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

  // Auto-dismiss feedback after 5 seconds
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
        setFeedback({ type: "error", message: res.message || "حدث خطأ أثناء جلب كادر المرور." });
      }
    } catch {
      setFeedback({ type: "error", message: "تعذر الاتصال بالخادم لجلب كادر المرور." });
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setNationalNumber("");
    setModalError(null);
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setNationalNumber("");
    setModalError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!nationalNumber.trim()) {
      const msg = "يرجى إدخال الرقم الوطني للمواطن المراد تكليفه.";
      setModalError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await employeesService.assignEmployee(nationalNumber.trim());
      if (res.isSuccess && res.employee) {
        setEmployees((prev) => [res.employee!, ...prev]);
        closeAddModal();
        const successMsg = `تم تعيين الضابط (${res.employee.fullName}) برقم وظيفي: ${res.employee.employeeNumber} بنجاح.`;
        toast.success(successMsg);
        setFeedback({
          type: "success",
          message: successMsg,
        });
      } else {
        const errMsg = res.message || "فشلت عملية تعيين الضابط.";
        setModalError(errMsg);
        toast.error(errMsg);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "حدث خطأ أثناء تعيين الضابط.";
      setModalError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (emp: Employee) => {
    const isCurrentlyActive = emp.isActive;
    const isConfirmed = await confirm({
      title: isCurrentlyActive ? "تأكيد إيقاف صلاحيات الضابط" : "تأكيد تنشيط صلاحيات الضابط",
      message: isCurrentlyActive
        ? `هل أنت متأكد من تجميد صلاحيات ضابط المرور (${emp.fullName})؟ لن يتمكن من تسجيل المخالفات أو إصدار الرخص حتى إعادة تنشيطه.`
        : `هل أنت متأكد من إعادة تنشيط وتفعيل حساب ضابط المرور (${emp.fullName})؟`,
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
        const sMsg = `تم ${!isCurrentlyActive ? "تنشيط" : "إيقاف"} حساب الضابط (${emp.fullName}) بنجاح.`;
        toast.success(sMsg);
        setFeedback({
          type: "success",
          message: sMsg,
        });
      } else {
        const eMsg = res.message || "حدث خطأ أثناء تغيير الحالة.";
        toast.error(eMsg);
        setFeedback({ type: "error", message: eMsg });
      }
    } catch {
      const eMsg = "حدث خطأ أثناء تغيير الحالة.";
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

  const activeCount = employees.filter((e) => e.isActive).length;
  const inactiveCount = employees.filter((e) => !e.isActive).length;

  const filteredEmployees = employees.filter((emp) => {
    const matchSearch =
      emp.fullName.toLowerCase().includes(search.toLowerCase()) ||
      emp.nationalNumber.includes(search) ||
      emp.employeeNumber.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;
    if (statusFilter === "active") return emp.isActive;
    if (statusFilter === "inactive") return !emp.isActive;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Hero Page Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] backdrop-blur-md">
                <Users className="w-3.5 h-3.5 text-[#FF6B35]" />
                <span>المستوى الثاني: إدارة ضباط وموظفي الفرع</span>
              </span>
              <span className="text-xs text-white/75">| الصلاحيات الميدانية والرقابية</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              إدارة ضباط ودوريات شرطة المرور — {branchName}
            </h1>
            <p className="text-[#BFE5DF]/85 text-sm md:text-base">
              إدارة كادر وقوة شرطة السير الخاصة بفرع ({branchName}) وتكليف ضباط جدد ومتابعة المناوبات الميدانية
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadEmployees}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-[#BFE5DF]/25 text-[#BFE5DF] transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="v22-coral-btn"
            >
              <UserPlus className="w-4 h-4" />
              <span>تعيين ضابط / فاحص جديد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* Feedback Banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className={`v22-glass-subtle p-4 rounded-2xl flex items-center justify-between gap-3 border ${
              feedback.type === "success"
                ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                : "bg-rose-500/12 border-rose-500/30 text-rose-800 dark:text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Stats Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                إجمالي الكادر والضباط بالفرع
              </span>
              <div className="p-2 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={employees.length} />}
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1">
              مسجلين في الهيكل التنظيمي للمرور
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                ضباط بالخدمة الميدانية النشطة
              </span>
              <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={activeCount} />}
            </div>
            <div className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-1">
              صلاحيات الرصد والفحص مفعلة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                حسابات موقوفة أو في إجازة
              </span>
              <div className="p-2 rounded-xl bg-[#F97316]/12 text-[#EA580C] dark:text-[#FDBA74]">
                <Power className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#EA580C] dark:text-[#FDBA74] font-headline-lg">
              {loading ? "..." : <AnimatedCounter value={inactiveCount} />}
            </div>
            <div className="text-xs text-[#B76648] dark:text-[#FDBA74]/80 mt-1">
              معلقة مؤقتاً لأسباب إدارية
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Filter and Search Bar */}
      <BentoCard variant="subtle" className="rounded-2xl p-4 flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#93B4B1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، الرقم العسكري/الوطني، أو البريد الإلكتروني..."
            className="w-full bg-white/80 dark:bg-[#07383B]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#163D42] dark:text-[#F1F6F4] placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] focus:outline-none focus:border-[#147A77] dark:focus:border-[#BFE5DF]/50 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            aria-pressed={statusFilter === "all"}
            data-active={statusFilter === "all"}
            className="v22-pill-btn text-xs"
          >
            جميع الحالات ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            aria-pressed={statusFilter === "active"}
            data-active={statusFilter === "active"}
            className="v22-pill-btn text-xs"
          >
            نشط بالخدمة ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("inactive")}
            aria-pressed={statusFilter === "inactive"}
            data-active={statusFilter === "inactive"}
            className="v22-pill-btn text-xs"
          >
            موقوف مؤقتاً ({inactiveCount})
          </button>
        </div>
      </BentoCard>

      {/* Officers Table */}
      <div className="v22-table-wrap rounded-3xl">
        <table className="w-full text-right text-xs md:text-sm">
          <thead>
            <tr>
              <th className="py-4 px-5">اسم الضابط / الموظف</th>
              <th className="py-4 px-5">الرقم الوطني / العسكري</th>
              <th className="py-4 px-5">المسمى الوظيفي والدور</th>
              <th className="py-4 px-5">بيانات الاتصال</th>
              <th className="py-4 px-5">الحالة</th>
              <th className="py-4 px-5 text-center">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="text-[#163D42] dark:text-[#F1F6F4]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-[#456A6D] dark:text-[#BFE5DF]/75">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#147A77] dark:text-[#BFE5DF]" />
                    <span className="text-xs">جاري تحميل كادر شرطة المرور...</span>
                  </div>
                </td>
              </tr>
            ) : filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#456A6D] dark:text-[#BFE5DF]/75 text-xs">
                  {employees.length === 0
                    ? "لا يوجد ضباط في هذا الفرع حتى الآن."
                    : "لا توجد نتائج تطابق البحث الحالي."}
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp) => (
                <tr key={emp.id}>
                  <td className="py-4 px-5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold text-xs shrink-0">
                        {emp.fullName.slice(0, 1)}
                      </div>
                      <div>
                        <div className="font-bold text-[#0C4A4E] dark:text-white">{emp.fullName}</div>
                        <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                          تاريخ التعيين:{" "}
                          <span dir="ltr" className="font-mono">
                            {formatDate(emp.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-5 font-mono text-xs font-bold text-[#163D42] dark:text-[#F1F6F4]">
                    {emp.nationalNumber}
                  </td>
                  <td className="py-4 px-5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20">
                      <Car className="w-3.5 h-3.5" />
                      {emp.roleLabel}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3 h-3 opacity-60" />
                      <span className="font-mono">{emp.email || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3 h-3 opacity-60" />
                      <span className="font-mono">{emp.phoneNumber || "—"}</span>
                    </div>
                  </td>
                  <td className="py-4 px-5">
                    {emp.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                        <CheckCircle2 className="w-3 h-3" />
                        نشط بالخدمة
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F97316]/12 text-[#C2410C] dark:text-[#FDBA74] border border-[#F97316]/25">
                        <Power className="w-3 h-3" />
                        موقوف
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDetailsModal(emp)}
                        className="p-2 rounded-xl bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 hover:bg-[#0C4A4E]/15 dark:hover:bg-[#BFE5DF]/20 text-[#0C4A4E] dark:text-[#BFE5DF] transition-colors cursor-pointer"
                        title="عرض ملف وبيانات الضابط المعتمدة"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(emp)}
                        className={`p-2 rounded-xl transition-colors cursor-pointer ${
                          emp.isActive
                            ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300"
                            : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                        }`}
                        title={emp.isActive ? "إيقاف الحساب" : "تفعيل الحساب"}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Add Officer */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: EASE_V22 }}
              className="w-full max-w-lg rounded-3xl overflow-hidden bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 shadow-2xl"
            >
              <div className="v22-hero-card rounded-none p-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white/10 border border-[#BFE5DF]/20">
                    <UserPlus className="w-5 h-5 text-[#FF6B35]" />
                  </div>
                  <h3 className="font-bold text-lg text-white">تعيين ضابط / فاحص مرور جديد</h3>
                </div>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="p-1.5 hover:bg-white/15 rounded-full text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreate} autoComplete="off" className="p-6 space-y-4 text-sm max-h-[80vh] overflow-y-auto">
                <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-xs text-[#0C4A4E] dark:text-[#BFE5DF]">
                    <CheckCircle2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                    <span>التكليف في الفرع الحالي: {branchName}</span>
                  </p>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 leading-relaxed">
                    أدخل الرقم الوطني للمواطن المسجل (11 خانة). يتحقق النظام آلياً من سجله المدني وتفعيل حسابه، ثم يلحقه بكادر شرطة السير ويصدر رقمه الوظيفي العسكري المعتمد.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mb-1.5">
                    الرقم الوطني للمواطن / المكلف (11 خانة) *
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    required
                    value={nationalNumber}
                    onChange={(e) => {
                      setNationalNumber(e.target.value.replace(/\D/g, ""));
                      if (modalError) setModalError(null);
                    }}
                    placeholder="مثال: 01001000001"
                    className="w-full bg-white/80 dark:bg-[#07383B]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl p-3 text-xs font-mono text-[#163D42] dark:text-[#F1F6F4] outline-none focus:border-[#147A77] dark:focus:border-[#BFE5DF]/50"
                  />
                </div>

                <AnimatePresence>
                  {modalError && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3 bg-rose-500/12 border border-rose-500/30 rounded-xl flex items-center gap-2 text-xs text-rose-700 dark:text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="font-medium">{modalError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={closeAddModal}
                    className="v22-pill-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn text-xs"
                  >
                    {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{submitting ? "جاري التكليف..." : "تأكيد تعيين الضابط"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Officer Dossier Details */}
      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: EASE_V22 }}
              className="w-full max-w-lg rounded-3xl overflow-hidden text-xs bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 shadow-2xl"
            >
              <div className="v22-hero-card rounded-none p-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white/10 border border-[#BFE5DF]/20">
                    <ShieldCheck className="w-5 h-5 text-[#BFE5DF]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">ملف وبيانات الضابط المعتمدة</h3>
                    <p className="text-[10px] text-[#BFE5DF]/80">
                      {fetchingDetails
                        ? "جاري مزامنة أحدث بيانات من الخادم..."
                        : "سجل موثق من السجل المدني والإدارة العامة للمرور"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="p-1.5 hover:bg-white/15 rounded-full text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                {/* Officer Card */}
                <div className="v22-glass-subtle p-4 rounded-2xl flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#0C4A4E] dark:bg-[#178A86] text-white flex items-center justify-center font-bold text-base shrink-0">
                    <Car className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-[#0C4A4E] dark:text-white truncate">
                        {selectedEmployee.fullName}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20">
                        معتمد
                      </span>
                    </div>
                    <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5 flex items-center gap-2">
                      <span>الرقم العسكري:</span>
                      <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                        {selectedEmployee.employeeNumber}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                      selectedEmployee.isActive
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                        : "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25"
                    }`}
                  >
                    {selectedEmployee.isActive ? "نشط بالميدان" : "موقوف مؤقتاً"}
                  </span>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      الرقم الوطني الموحد
                    </span>
                    <span className="font-mono font-bold text-[#163D42] dark:text-[#F1F6F4] text-xs">
                      {selectedEmployee.nationalNumber}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      فرع المرور التابع له
                    </span>
                    <span className="font-bold text-[#163D42] dark:text-[#F1F6F4] text-xs">
                      {selectedEmployee.branchName || branchName}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      رقم الهاتف
                    </span>
                    <div className="flex items-center gap-1.5 font-mono text-xs text-[#163D42] dark:text-[#F1F6F4]">
                      <Phone className="w-3 h-3 text-[#6D898A] dark:text-[#93B4B1]" />
                      <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      البريد الإلكتروني
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F1F6F4] truncate">
                      <Mail className="w-3 h-3 text-[#6D898A] dark:text-[#93B4B1] shrink-0" />
                      <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      الإدارة العامة
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F1F6F4] text-xs">
                      {selectedEmployee.organizationName || "شرطة السير والمرور"}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      تاريخ الالتحاق والتكليف
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F1F6F4]">
                      <Calendar className="w-3 h-3 text-[#6D898A] dark:text-[#93B4B1]" />
                      <span dir="ltr" className="font-mono">
                        {formatDate(selectedEmployee.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Notification Banner */}
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
                  <span className="font-bold block mb-0.5">ℹ️ تنبيه إداري ونظامي:</span>
                  البيانات الشخصية والاسم مستخرجة مركزياً من السجل المدني ولا يمكن تعديلها يدوياً من صلاحيات الفرع.
                </div>

                {/* Modal Actions */}
                <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(selectedEmployee)}
                    className={`px-4 py-2 rounded-full font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                      selectedEmployee.isActive
                        ? "bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-500/25"
                        : "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border-emerald-500/25"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{selectedEmployee.isActive ? "إيقاف الصلاحيات مؤقتاً" : "إعادة تفعيل الصلاحيات"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsModalOpen(false)}
                    className="v22-pill-btn text-xs"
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
