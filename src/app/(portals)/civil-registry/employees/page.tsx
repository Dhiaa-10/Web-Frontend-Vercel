"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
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
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { Employee } from "@/types/admin";
import { CitizenCivilRecord } from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function CivilRegistryEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "الفرع الرئيسي");

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [nationalNumber, setNationalNumber] = useState("");
  const [citizenPreview, setCitizenPreview] = useState<CitizenCivilRecord | null>(null);
  const [lookingUpCitizen, setLookingUpCitizen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleLookupCitizen = async (nid: string) => {
    const clean = nid.replace(/\D/g, "");
    setNationalNumber(clean);
    if (modalError) setModalError(null);
    if (clean.length !== 11) {
      setCitizenPreview(null);
      return;
    }
    setLookingUpCitizen(true);
    try {
      const found = await civilRegistryService.searchCitizenByNationalId(clean).catch(() => null);
      setCitizenPreview(found);
    } finally {
      setLookingUpCitizen(false);
    }
  };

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
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "حدث خطأ أثناء تكليف الموظف.";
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
        : `هل أنت متأكد من إعادة تفعيل حساب الموظف (${emp.fullName})؟`,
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
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="hw-gold-dot" />
              <span>إدارة كادر الفرع والصلاحيات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              إدارة موظفي الفرع - {branchName}
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              إدارة كادر الفرع وتكليف الموظفين ومتابعة حالة حساباتهم.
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
                setCitizenPreview(null);
                setModalError(null);
                setAddModalOpen(true);
              }}
              className="hw-coral-btn !px-5 !py-2.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة موظف جديد للفرع</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
              feedback.type === "success"
                ? "bg-emerald-500/10 dark:bg-[#20C373]/12 border-emerald-500/20 dark:border-[#20C373]/25 text-[#126B58] dark:text-[#20C373]"
                : "bg-rose-500/10 dark:bg-[#FF5A52]/12 border-rose-500/20 dark:border-[#FF5A52]/25 text-[#C8433E] dark:text-[#FF5A52]"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="font-semibold">{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 hover:bg-[#0C4A4E]/8 dark:hover:bg-white/10 rounded-full text-[#2C2C2E] dark:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <StaggerItem className="lg:col-span-5">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between shadow-none hw-gold-accent-line dark:border-white/[0.08]">
            <span className="text-sm text-[#456A6D] dark:text-[#8E9B9D] font-bold flex items-center gap-2">
              <span className="hw-gold-dot" />
              <span>إجمالي كادر الفرع</span>
            </span>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-2 tabular-nums">
              <AnimatedCounter value={employees.length} locale="en-US" suffix=" موظفاً" />
            </div>
          </BentoCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                الموظفون في الخدمة
              </span>
              <div className="text-2xl font-extrabold text-[#126B58] dark:text-[#20C373] mt-2 tabular-nums">
                <AnimatedCounter value={activeCount} locale="en-US" suffix=" نشط" />
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                حسابات موقوفة مؤقتاً
              </span>
              <div className="text-2xl font-extrabold text-[#C8433E] dark:text-[#FF5A52] mt-2 tabular-nums">
                <AnimatedCounter value={suspendedCount} locale="en-US" suffix=" موقوف" />
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem>
            <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none dark:border-white/[0.08]">
              <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                نسبة الجاهزية التشغيلية
              </span>
              <div className="text-2xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] mt-2 tabular-nums">
                <AnimatedCounter value={readinessPct} suffix="%" />
              </div>
            </BentoCard>
          </StaggerItem>
        </div>
      </StaggerGrid>

      <BentoCard className="hw-filter-bar p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-none dark:border-white/[0.08]">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2C2C2E] dark:text-white opacity-70 pointer-events-none" />
          <input
            type="text"
            placeholder="البحث بالاسم أو الرقم الوظيفي أو الوطني..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="hw-filter-input w-full !pl-3 !pr-10 text-xs"
          />
        </div>
        <div className="hw-segmented flex-wrap w-full md:w-auto">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            data-active={statusFilter === "all"}
            className="hw-pill-btn !px-3.5 !py-1.5 text-xs tabular-nums"
          >
            كافة الموظفين ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            data-active={statusFilter === "active"}
            className="hw-pill-btn !px-3.5 !py-1.5 text-xs tabular-nums"
          >
            النشطون ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("suspended")}
            data-active={statusFilter === "suspended"}
            className="hw-pill-btn !px-3.5 !py-1.5 text-xs tabular-nums"
          >
            الموقوفون ({suspendedCount})
          </button>
        </div>
      </BentoCard>

      <div className="hw-table-wrap">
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
                    <div className="flex flex-col items-center gap-2 text-[#6D898A] dark:text-[#8E9B9D]">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#147A77]" />
                      <span className="text-xs">جاري تحميل بيانات الموظفين...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#8E9B9D] text-xs">
                    {employees.length === 0
                      ? "لا يوجد موظفون في هذا الفرع حتى الآن."
                      : "لا يوجد موظفون يطابقون معايير البحث."}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-5 font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0C4A4E] dark:bg-[#212A2D] text-white flex items-center justify-center font-bold text-xs shrink-0 border border-white/15">
                          {emp.fullName.slice(0, 2)}
                        </div>
                        <div>
                          <div>{emp.fullName}</div>
                          <div className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-normal">
                            {emp.branchName || branchName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#7FD8D1]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-[#456A6D] dark:text-[#8E9B9D]">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-[#163D42] dark:text-[#F4F7F7]">
                      {emp.roleLabel}
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#8E9B9D] space-y-0.5">
                      <div className="flex items-center gap-1 font-mono tabular-nums text-[11px]">
                        <Phone className="w-3 h-3 text-[#456A6D] dark:text-white opacity-70" />
                        <span>{emp.phoneNumber || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] opacity-85">
                        <Mail className="w-3 h-3 text-[#456A6D] dark:text-white opacity-70" />
                        <span className="truncate max-w-[150px]">{emp.email || "—"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          emp.isActive
                            ? "bg-emerald-500/10 text-[#126B58] border-emerald-500/20 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25"
                            : "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25"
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
                              ? "border-[#C29B48]/28 hover:bg-[#C29B48]/11 text-[#8A6A24] dark:border-[#D9B462]/30 dark:hover:bg-[#D9B462]/13 dark:text-[#D9B462]"
                              : "border-emerald-500/20 hover:bg-emerald-500/10 text-[#126B58] dark:border-[#20C373]/25 dark:hover:bg-[#20C373]/12 dark:text-[#20C373]"
                          }`}
                          title={emp.isActive ? "إيقاف الحساب مؤقتاً" : "إعادة تفعيل الحساب"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetailsModal(emp)}
                          className="hw-pill-btn !p-1.5 !rounded-xl"
                          title="عرض ملف وبيانات الموظف المعتمدة"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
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
              setCitizenPreview(null);
              setModalError(null);
            }}
            className="fixed inset-0 hw-dialog-scrim z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <span>تكليف موظف جديد بفرع ({branchName})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalOpen(false);
                    setNationalNumber("");
                    setCitizenPreview(null);
                    setModalError(null);
                  }}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-full text-[#2C2C2E] dark:text-white cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} autoComplete="off" className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-bold text-[#163D42] dark:text-[#8E9B9D] block">
                    الرقم الوطني للمواطن (11 خانة):
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={nationalNumber}
                    onChange={(e) => {
                      void handleLookupCitizen(e.target.value);
                    }}
                    placeholder="مثال: 01001000001"
                    className="hw-filter-input w-full font-mono text-sm"
                  />
                  <p className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
                    يشترط وجود حساب مستخدم نشط للمواطن في النظام.
                  </p>
                  {lookingUpCitizen && (
                    <p className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D]">
                      جاري استرجاع بيانات المواطن...
                    </p>
                  )}
                  {citizenPreview && !lookingUpCitizen && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-[#20C373]/12 border border-emerald-500/20 dark:border-[#20C373]/25 text-[11px] text-[#126B58] dark:text-[#20C373]">
                      <div className="font-bold">{citizenPreview.fullName}</div>
                      <div className="opacity-85 mt-0.5">
                        {citizenPreview.governorate ? `${citizenPreview.governorate}` : ""}
                        {citizenPreview.phoneNumber ? ` • ${citizenPreview.phoneNumber}` : ""}
                        {citizenPreview.email ? ` • ${citizenPreview.email}` : ""}
                      </div>
                    </div>
                  )}
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setAddModalOpen(false);
                      setNationalNumber("");
                      setCitizenPreview(null);
                      setModalError(null);
                    }}
                    className="hw-dialog-cancel-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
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

      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setDetailsModalOpen(false)}
            className="fixed inset-0 hw-dialog-scrim z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      ملف وبيانات الموظف المعتمدة
                    </h3>
                    {fetchingDetails && (
                      <p className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                        جاري تحديث البيانات...
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-full text-[#2C2C2E] dark:text-white cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="hw-glass-subtle p-4 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#0C4A4E] dark:bg-[#212A2D] border border-white/15 text-white flex items-center justify-center font-bold text-base shrink-0">
                  {selectedEmployee.fullName.slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] truncate">
                      {selectedEmployee.fullName}
                    </h4>
                    <span className="hw-gold-badge shrink-0">
                      موثق
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5 flex items-center gap-2">
                    <span>الرقم الوظيفي:</span>
                    <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#7FD8D1]">
                      {selectedEmployee.employeeNumber}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                    selectedEmployee.isActive
                      ? "bg-emerald-500/10 text-[#126B58] border-emerald-500/20 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25"
                      : "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25"
                  }`}
                >
                  {selectedEmployee.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    الرقم الوطني الموحد
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.nationalNumber}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    الفرع الملحق به
                  </span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.branchName || branchName}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    رقم الهاتف
                  </span>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#163D42] dark:text-[#F4F7F7]">
                    <Phone className="w-3 h-3 text-[#456A6D] dark:text-white opacity-70" />
                    <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    البريد الإلكتروني
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7] truncate">
                    <Mail className="w-3 h-3 text-[#456A6D] dark:text-white opacity-70 shrink-0" />
                    <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    المؤسسة التابعة
                  </span>
                  <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.organizationName || "مصلحة الأحوال المدنية"}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    تاريخ الالتحاق والتكليف
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7]">
                    <Calendar className="w-3 h-3 text-[#456A6D] dark:text-white opacity-70" />
                    <span dir="ltr" className="font-mono tabular-nums inline-block">
                      {formatDate(selectedEmployee.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#C29B48]/11 dark:bg-[#D9B462]/13 border border-[#C29B48]/28 dark:border-[#D9B462]/30 rounded-xl text-[#8A6A24] dark:text-[#D9B462] text-[11px] leading-relaxed flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  تُسترجع البيانات الشخصية من السجل المدني ولا يمكن تعديلها من هذه الشاشة.
                </span>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(selectedEmployee)}
                  className={`px-4 py-2 rounded-full font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                    selectedEmployee.isActive
                      ? "bg-[#C29B48]/11 hover:bg-[#C29B48]/18 text-[#8A6A24] border-[#C29B48]/28 dark:bg-[#D9B462]/13 dark:hover:bg-[#D9B462]/20 dark:text-[#D9B462] dark:border-[#D9B462]/30"
                      : "bg-emerald-500/10 hover:bg-emerald-500/15 text-[#126B58] border-emerald-500/20 dark:bg-[#20C373]/12 dark:hover:bg-[#20C373]/20 dark:text-[#20C373] dark:border-[#20C373]/25"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{selectedEmployee.isActive ? "تعطيل الصلاحيات مؤقتاً" : "إعادة تنشيط الصلاحيات"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="hw-dialog-cancel-btn !px-5 !py-2 text-xs"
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
