"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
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
  ShieldCheck,
  Activity,
  Heart,
  Stethoscope,
  Calendar,
  Users,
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

export default function HospitalEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "المستشفى العام");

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
        setFeedback({ type: "error", message: res.message || "حدث خطأ أثناء جلب الكادر الصحي." });
      }
    } catch {
      setFeedback({ type: "error", message: "تعذر الاتصال بالخادم لجلب الكادر الطبي." });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (emp: Employee) => {
    const isCurrentlyActive = emp.isActive;
    const isConfirmed = await confirm({
      title: isCurrentlyActive ? "تأكيد تعطيل حساب الكادر الطبي" : "تأكيد تنشيط حساب الكادر الطبي",
      message: isCurrentlyActive
        ? `هل أنت متأكد من تجميد صلاحيات الكادر الطبي (${emp.fullName})؟ لن يتمكن من تسجيل الدخول أو توثيق الوقائع الطبية حتى إعادة تنشيطه.`
        : `هل أنت متأكد من إعادة تنشيط وتفعيل حساب الكادر الطبي (${emp.fullName})؟`,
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
                  accountStatus: (!isCurrentlyActive ? "Active" : "Suspended") as
                    | "Active"
                    | "Suspended",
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
                  accountStatus: (!isCurrentlyActive ? "Active" : "Suspended") as
                    | "Active"
                    | "Suspended",
                }
              : null
          );
        }
        const sMsg = `تم ${!isCurrentlyActive ? "تنشيط" : "تعطيل"} حساب الكادر: (${emp.fullName}) بنجاح.`;
        toast.success(sMsg);
        setFeedback({
          type: "success",
          message: sMsg,
        });
      } else {
        const eMsg = res.message || "فشل تغيير حالة الحساب.";
        toast.error(eMsg);
        setFeedback({ type: "error", message: eMsg });
      }
    } catch {
      const eMsg = "فشل تغيير حالة الحساب.";
      toast.error(eMsg);
      setFeedback({ type: "error", message: eMsg });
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

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nationalNumber.trim()) {
      const eMsg = "يرجى إدخال الرقم الوطني للمواطن المراد تكليفه.";
      setModalError(eMsg);
      toast.error(eMsg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await employeesService.assignEmployee(nationalNumber.trim());
      if (res.isSuccess && res.employee) {
        setEmployees((prev) => [res.employee!, ...prev]);
        closeAddModal();
        const sMsg = `تم تعيين الكادر الصحي (${res.employee.fullName}) برقم وظيفي: ${res.employee.employeeNumber} بنجاح.`;
        toast.success(sMsg);
        setFeedback({
          type: "success",
          message: sMsg,
        });
      } else {
        const eMsg = res.message || "حدث خطأ أثناء تكليف الكادر.";
        setModalError(eMsg);
        toast.error(eMsg);
      }
    } catch (err: any) {
      const eMsg = err?.message || "حدث خطأ أثناء تكليف الكادر.";
      setModalError(eMsg);
      toast.error(eMsg);
    } finally {
      setSubmitting(false);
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

  const filteredEmployees = employees.filter((emp) => {
    const matchQuery =
      emp.fullName.toLowerCase().includes(search.toLowerCase()) ||
      emp.nationalNumber.includes(search) ||
      emp.email.toLowerCase().includes(search.toLowerCase()) ||
      emp.employeeNumber.toLowerCase().includes(search.toLowerCase()) ||
      (emp.roleLabel?.toLowerCase().includes(search.toLowerCase()) ?? false);

    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && emp.isActive) ||
      (statusFilter === "suspended" && !emp.isActive);

    return matchQuery && matchStatus;
  });

  const activeCount = employees.filter((e) => e.isActive).length;
  const suspendedCount = employees.filter((e) => !e.isActive).length;
  const readinessPct =
    employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 100;

  return (
    <div className="space-y-6 pb-4">
      {/* Feedback Notification */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className={`p-4 rounded-2xl flex items-center justify-between shadow-lg text-xs font-bold backdrop-blur-md border ${
              feedback.type === "success"
                ? "bg-emerald-600/95 text-white border-emerald-400/40"
                : "bg-rose-600/95 text-white border-rose-400/40"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-white shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Hero Bento Card */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md mb-2.5 text-[#BFE5DF] text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>إدارة الموارد البشرية والكوادر الصحية المعتمدة</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              دليل الأطباء والكوادر السريرية — {branchName}
            </h1>
            <p className="text-[#BFE5DF]/80 text-xs md:text-sm mt-1">
              إدارة كادر ({branchName}) وحسابات وصلاحيات الأطباء، الجراحين، طواقم التمريض، ومسؤولي إدخال الوقائع الحيوية
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
            <button
              onClick={loadEmployees}
              disabled={loading}
              className="p-2.5 bg-white/12 hover:bg-white/22 border border-white/20 text-white rounded-full transition-colors cursor-pointer backdrop-blur-md"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button onClick={openAddModal} className="v22-coral-btn text-xs">
              <UserPlus className="w-4 h-4" />
              <span>تكليف كادر صحي جديد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* KPI Bento Strip */}
      <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-4 md:p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                إجمالي الكادر الطبي
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                <AnimatedCounter value={employees.length} />
              </div>
              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1]">ممارس مسجل</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-4 md:p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                كوادر نشطة بالخدمة
              </span>
              <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                <AnimatedCounter value={activeCount} />
              </div>
              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1]">مفعّل ومصرح</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Stethoscope className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-4 md:p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                كوادر موقوفة مؤقتاً
              </span>
              <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-0.5">
                <AnimatedCounter value={suspendedCount} />
              </div>
              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1]">حساب مجمد</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <Power className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-4 md:p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                نسبة الجاهزية التشغيلية
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                <AnimatedCounter value={readinessPct} suffix="%" />
              </div>
              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1]">كفاءة التغطية</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Filter and Search */}
      <BentoCard className="rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] w-4 h-4" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم الوطني، أو الرقم الوظيفي..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-4 pr-10 py-2.5 bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-full text-[#163D42] dark:text-[#F1F6F4] text-xs placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] focus:outline-none focus:ring-2 focus:ring-[#147A77] transition"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto text-xs pb-0.5">
          <button
            onClick={() => setStatusFilter("all")}
            data-active={statusFilter === "all"}
            className="v22-pill-btn text-xs"
          >
            كافة الكوادر ({employees.length})
          </button>
          <button
            onClick={() => setStatusFilter("active")}
            data-active={statusFilter === "active"}
            className="v22-pill-btn text-xs"
          >
            النشطون بالخدمة ({activeCount})
          </button>
          <button
            onClick={() => setStatusFilter("suspended")}
            data-active={statusFilter === "suspended"}
            className="v22-pill-btn text-xs"
          >
            الموقوفون مؤقتاً ({suspendedCount})
          </button>
        </div>
      </BentoCard>

      {/* Medical Staff Table */}
      <BentoCard className="rounded-3xl overflow-hidden">
        <div className="v22-table-wrap rounded-none border-0 shadow-none bg-transparent">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="p-4">الرقم الوظيفي / الاسم</th>
                <th className="p-4">المسمى الوظيفي</th>
                <th className="p-4">بيانات الاتصال</th>
                <th className="p-4">الرقم الوطني</th>
                <th className="p-4">حالة الصلاحية</th>
                <th className="p-4">تاريخ التعيين</th>
                <th className="p-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="text-[#163D42] dark:text-[#F1F6F4]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#6D898A] dark:text-[#93B4B1]">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#147A77]" />
                      <span className="text-xs">جاري تحميل الكادر الطبي...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#93B4B1] text-xs">
                    {employees.length === 0
                      ? "لا يوجد كادر طبي في هذه المنشأة حتى الآن."
                      : "لا توجد نتائج تطابق البحث الحالي."}
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="p-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold shrink-0">
                          {emp.roleLabel?.includes("طبيب") || emp.roleLabel?.includes("جراح") ? (
                            <Stethoscope className="w-4 h-4" />
                          ) : emp.roleLabel?.includes("تمريض") || emp.roleLabel?.includes("ممرض") ? (
                            <Heart className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#163D42] dark:text-white">{emp.fullName}</div>
                          <div className="text-[11px] font-mono text-[#6D898A] dark:text-[#93B4B1]">
                            {emp.employeeNumber || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-[#163D42] dark:text-white font-semibold">{emp.roleLabel}</div>
                      <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                        {emp.branchName || branchName}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-mono text-[#456A6D] dark:text-[#BFE5DF]">
                        {emp.phoneNumber || "—"}
                      </div>
                      <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] font-mono">
                        {emp.email || "—"}
                      </div>
                    </td>
                    <td className="p-4 font-mono text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                      {emp.nationalNumber}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 border ${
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
                        {emp.isActive ? "مفعّل" : "موقوف مؤقتاً"}
                      </span>
                    </td>
                    <td
                      className="p-4 font-mono text-[#6D898A] dark:text-[#93B4B1] text-[11px]"
                      dir="ltr"
                    >
                      {formatDate(emp.createdAt)}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openDetailsModal(emp)}
                          title="عرض ملف وبيانات الكادر المعتمدة"
                          className="p-2 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 hover:bg-[#0C4A4E]/15 dark:hover:bg-[#BFE5DF]/20 text-[#0C4A4E] dark:text-[#BFE5DF] transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          title={emp.isActive ? "إيقاف الصلاحية" : "تنشيط الصلاحية"}
                          className={`p-2 rounded-full transition cursor-pointer border ${
                            emp.isActive
                              ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-500/25"
                              : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/25"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </BentoCard>

      {/* Add Healthcare Worker Modal */}
      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_V22 }}
              className="v22-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden text-xs"
            >
              <div className="v22-hero-card rounded-none border-0 p-5 flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2 text-white">
                  <Stethoscope className="w-4 h-4 text-emerald-300" />
                  <span>تكليف كادر صحي جديد بالمنشأة</span>
                </h3>
                <button
                  onClick={closeAddModal}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddEmployee} autoComplete="off" className="p-6 space-y-4">
                <div className="v22-glass-subtle p-3.5 rounded-2xl text-[#456A6D] dark:text-[#BFE5DF]/85 space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-xs text-[#163D42] dark:text-white">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    التكليف المعتمد في: {branchName}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    أدخل الرقم الوطني للمواطن (11 خانة). يتحقق النظام آلياً من سجله المدني ووجود حساب مفعل له، ثم يلحقه بكادر المنشأة الصحية ويصدر رقمه الوظيفي الرسمي.
                  </p>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    الرقم الوطني الموحد للمواطن (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    placeholder="مثال: 01001000001"
                    value={nationalNumber}
                    onChange={(e) => setNationalNumber(e.target.value.replace(/\D/g, ""))}
                    className="w-full px-3.5 py-2.5 bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] font-mono text-xs focus:ring-2 focus:ring-[#147A77] focus:outline-none transition"
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="leading-relaxed">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={closeAddModal}
                    className="v22-pill-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button type="submit" disabled={submitting} className="v22-coral-btn text-xs">
                    {submitting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>{submitting ? "جاري التحقق والتكليف..." : "تأكيد التكليف والاعتماد"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Healthcare Worker Dossier Details Modal */}
      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_V22 }}
              className="v22-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden text-xs text-[#163D42] dark:text-[#F1F6F4]"
            >
              <div className="v22-hero-card rounded-none border-0 p-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white/10 text-emerald-300">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white">ملف وبيانات الممارس الصحي المعتمدة</h3>
                    <p className="text-[10px] text-[#BFE5DF]/80">
                      {fetchingDetails
                        ? "جاري مزامنة أحدث بيانات من الخادم..."
                        : "سجل موثق من السجل المدني والهيكل الطبي"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Main Badge Card */}
                <div className="v22-glass-subtle p-4 rounded-2xl flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold text-base shrink-0">
                    <Stethoscope className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-white truncate">
                        {selectedEmployee.fullName}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20">
                        معتمد
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-0.5 flex items-center gap-2">
                      <span>الرقم الوظيفي:</span>
                      <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                        {selectedEmployee.employeeNumber}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                      selectedEmployee.isActive
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                    }`}
                  >
                    {selectedEmployee.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                  </span>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      الرقم الوطني الموحد
                    </span>
                    <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF] text-xs">
                      {selectedEmployee.nationalNumber}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      المنشأة الصحية التابع لها
                    </span>
                    <span className="font-bold text-[#163D42] dark:text-white text-xs">
                      {selectedEmployee.branchName || branchName}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      رقم الهاتف
                    </span>
                    <div className="flex items-center gap-1.5 font-mono text-xs text-[#456A6D] dark:text-[#E6F1EE]">
                      <Phone className="w-3 h-3 text-[#6D898A]" />
                      <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      البريد الإلكتروني
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#456A6D] dark:text-[#E6F1EE] truncate">
                      <Mail className="w-3 h-3 text-[#6D898A] shrink-0" />
                      <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      المؤسسة الصحية
                    </span>
                    <span className="font-semibold text-[#456A6D] dark:text-[#E6F1EE] text-xs">
                      {selectedEmployee.organizationName || "المستشفيات والمرافق الصحية"}
                    </span>
                  </div>
                  <div className="v22-glass-subtle p-3 rounded-2xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-semibold block">
                      تاريخ الالتحاق والتكليف
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#456A6D] dark:text-[#E6F1EE]">
                      <Calendar className="w-3 h-3 text-[#6D898A]" />
                      <span dir="ltr" className="font-mono">
                        {formatDate(selectedEmployee.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Notice Note */}
                <div className="v22-glass-subtle p-3 rounded-2xl text-[#456A6D] dark:text-[#BFE5DF]/80 text-[11px] leading-relaxed">
                  <span className="text-[#163D42] dark:text-white font-bold block mb-0.5">
                    ℹ️ إشعار تدقيق الهوية:
                  </span>
                  البيانات الشخصية مستخرجة وموثقة عبر السجل المدني المركزي. لتصحيح أو تعديل البيانات الشخصية يتم الرجوع لدائرة الأحوال المدنية.
                </div>

                {/* Modal Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(selectedEmployee)}
                    className={`px-4 py-2 rounded-full font-bold flex items-center gap-2 transition cursor-pointer text-xs border ${
                      selectedEmployee.isActive
                        ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/25"
                        : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {selectedEmployee.isActive
                        ? "إيقاف الصلاحية مؤقتاً"
                        : "تنشيط الصلاحية الميدانية"}
                    </span>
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
