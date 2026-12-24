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
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { Employee } from "@/types/admin";
import {
  CitizenCivilRecord,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "@/types/civilRegistry";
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

export default function TrafficEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "فرع المرور");

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [nationalNumber, setNationalNumber] = useState("");
  const [lookupCitizen, setLookupCitizen] = useState<CitizenCivilRecord | null>(null);
  const [lookingUpCitizen, setLookingUpCitizen] = useState(false);
  const [employeeCitizenDetails, setEmployeeCitizenDetails] = useState<CitizenCivilRecord | null>(null);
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
    setLookupCitizen(null);
    setLookingUpCitizen(false);
    setModalError(null);
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setNationalNumber("");
    setLookupCitizen(null);
    setLookingUpCitizen(false);
    setModalError(null);
  };

  const handleLookupCitizen = async () => {
    const nid = nationalNumber.trim();
    if (nid.length !== 11) {
      setModalError("يرجى إدخال رقم وطني صحيح مكون من 11 خانة.");
      return;
    }
    setLookingUpCitizen(true);
    setModalError(null);
    try {
      const citizen = await civilRegistryService.searchCitizenByNationalId(nid);
      if (citizen) {
        setLookupCitizen(citizen);
        toast.info(`تم استرجاع بيانات المواطن: ${citizen.fullName || nid}`);
      } else {
        setLookupCitizen(null);
        setModalError("لم يتم العثور على قيد مواطن بهذا الرقم الوطني.");
      }
    } catch {
      setModalError("تعذر استرجاع بيانات المواطن من الخادم.");
    } finally {
      setLookingUpCitizen(false);
    }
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
        ? `هل أنت متأكد من إيقاف صلاحيات ضابط المرور (${emp.fullName})؟ لن يتمكن من ممارسة مهامه حتى إعادة تنشيطه.`
        : `هل أنت متأكد من إعادة تفعيل حساب ضابط المرور (${emp.fullName})؟`,
      type: isCurrentlyActive ? "warning" : "info",
      confirmText: isCurrentlyActive ? "تأكيد الإيقاف" : "تأكيد التنشيط",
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
    setEmployeeCitizenDetails(null);
    setDetailsModalOpen(true);
    setFetchingDetails(true);
    try {
      const [res, citizen] = await Promise.all([
        employeesService.getEmployeeById(emp.id),
        emp.nationalNumber
          ? civilRegistryService.searchCitizenByNationalId(emp.nationalNumber).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (res.isSuccess && res.employee) {
        setSelectedEmployee(res.employee);
      }
      if (citizen) {
        setEmployeeCitizenDetails(citizen);
      }
    } catch {
      // Fall back to existing row details if refresh fails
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
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-[#E2EAE7] backdrop-blur-md">
                <Users className="w-3.5 h-3.5 text-[#D9B462]" />
                <span>إدارة ضباط وموظفي الفرع</span>
              </span>
              <span className="text-xs text-white/75">| الصلاحيات الميدانية والرقابية</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              إدارة ضباط ودوريات المرور - {branchName}
            </h1>
            <p className="text-white/75 text-sm md:text-base">
              إدارة كادر الفرع وتكليف الضباط ومتابعة حالتهم التشغيلية.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={loadEmployees}
              disabled={loading}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all backdrop-blur-md cursor-pointer disabled:opacity-50"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="hw-coral-btn"
            >
              <UserPlus className="w-4 h-4" />
              <span>تعيين ضابط / فاحص جديد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className={`hw-glass-subtle p-4 rounded-xl flex items-center justify-between gap-3 border ${
              feedback.type === "success"
                ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 border-[#126B58]/25 dark:border-[#20C373]/30 text-[#126B58] dark:text-[#20C373]"
                : "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52]"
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
              className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem className="sm:col-span-2 lg:col-span-2">
          <BentoCard interactive className="hw-gold-accent-line rounded-xl p-6 h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 flex items-center gap-2">
              <span className="hw-gold-dot" />
              <span>إجمالي الكادر والضباط بالفرع</span>
            </span>
            <div className="text-4xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={employees.length} />}
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] mt-2">
              مسجل في الهيكل التنظيمي للمرور
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              ضباط بالخدمة الميدانية النشطة
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#126B58] dark:text-[#20C373] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={activeCount} />}
            </div>
            <div className="text-xs text-[#126B58]/80 dark:text-[#20C373]/80 mt-1">
              صلاحيات الرصد والفحص مفعلة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              حسابات موقوفة أو في إجازة
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7] font-headline-lg tabular-nums">
              {loading ? "..." : <AnimatedCounter value={inactiveCount} />}
            </div>
            <div className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
              معلقة مؤقتاً لأسباب إدارية
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard variant="subtle" className="rounded-xl p-4 flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2C2C2E]/60 dark:text-white/70 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، الرقم العسكري/الوطني، أو البريد الإلكتروني..."
            className="hw-filter-input w-full !pr-10 !pl-4 py-2.5 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            aria-pressed={statusFilter === "all"}
            data-active={statusFilter === "all"}
            className="hw-pill-btn text-xs"
          >
            جميع الحالات ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            aria-pressed={statusFilter === "active"}
            data-active={statusFilter === "active"}
            className="hw-pill-btn text-xs"
          >
            نشط بالخدمة ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("inactive")}
            aria-pressed={statusFilter === "inactive"}
            data-active={statusFilter === "inactive"}
            className="hw-pill-btn text-xs"
          >
            موقوف مؤقتاً ({inactiveCount})
          </button>
        </div>
      </BentoCard>

      <div className="hw-table-wrap rounded-xl">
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
          <tbody className="text-[#163D42] dark:text-[#F4F7F7]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-[#456A6D] dark:text-[#8E9B9D]">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#147A77] dark:text-[#178A86]" />
                    <span className="text-xs">جاري تحميل كادر شرطة المرور...</span>
                  </div>
                </td>
              </tr>
            ) : filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#456A6D] dark:text-[#8E9B9D] text-xs">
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
                      <div className="w-9 h-9 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-[#0C4A4E] dark:text-[#F4F7F7] flex items-center justify-center font-bold text-xs shrink-0">
                        {emp.fullName.slice(0, 1)}
                      </div>
                      <div>
                        <div className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{emp.fullName}</div>
                        <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
                          تاريخ التعيين:{" "}
                          <span dir="ltr" className="font-mono tabular-nums">
                            {formatDate(emp.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-5 font-mono tabular-nums text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    {emp.nationalNumber}
                  </td>
                  <td className="py-4 px-5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F0F5F4] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7] border border-[#E2EAE7] dark:border-white/[0.08]">
                      <Car className="w-3.5 h-3.5 text-[#147A77] dark:text-white" />
                      {emp.roleLabel}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-xs text-[#456A6D] dark:text-[#8E9B9D] space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3 h-3 text-[#456A6D] dark:text-white opacity-75" />
                      <span className="font-mono">{emp.email || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-[#456A6D] dark:text-white opacity-75" />
                      <span className="font-mono tabular-nums">{emp.phoneNumber || "—"}</span>
                    </div>
                  </td>
                  <td className="py-4 px-5">
                    {emp.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#126B58]/20 dark:border-[#20C373]/25">
                        <CheckCircle2 className="w-3 h-3" />
                        نشط بالخدمة
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border border-[#E2EAE7] dark:border-white/[0.08]">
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
                        className="p-2 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] hover:bg-[#E2EAE7] dark:hover:bg-[#283336] border border-[#E2EAE7] dark:border-white/[0.08] text-[#2C2C2E] dark:text-white transition-colors cursor-pointer"
                        title="عرض ملف وبيانات الضابط المعتمدة"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(emp)}
                        className={`p-2 rounded-xl transition-colors cursor-pointer ${
                          emp.isActive
                            ? "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52]"
                            : "bg-[#126B58]/10 dark:bg-[#20C373]/12 hover:bg-[#126B58]/20 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373]"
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

      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: EASE_SMOOTH }}
              className="w-full max-w-lg hw-dialog-surface overflow-hidden"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 bg-[#F0F5F4]/80 dark:bg-[#212A2D] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90]">
                    <UserPlus className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <h3 className="font-bold text-base text-[#163D42] dark:text-[#F4F7F7]">تعيين ضابط / فاحص مرور جديد</h3>
                </div>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[#2C2C2E] dark:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreate} autoComplete="off" className="p-6 space-y-4 text-sm max-h-[80vh] overflow-y-auto">
                <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7]">
                    <CheckCircle2 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                    <span>الفرع: {branchName}</span>
                  </p>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] leading-relaxed">
                    يشترط أن يكون المواطن مسجلاً في السجل المدني ولديه حساب مستخدم مفعل.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الرقم الوطني للمواطن / المكلف (11 خانة) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={11}
                      required
                      value={nationalNumber}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        setNationalNumber(val);
                        if (lookupCitizen && val !== lookupCitizen.nationalNumber) {
                          setLookupCitizen(null);
                        }
                        if (modalError) setModalError(null);
                      }}
                      placeholder="مثال: 01001000001"
                      className="hw-filter-input flex-1 p-3 text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={lookingUpCitizen || nationalNumber.trim().length !== 11}
                      onClick={handleLookupCitizen}
                      className="hw-pill-btn is-active !px-4 text-xs shrink-0 disabled:opacity-50"
                    >
                      {lookingUpCitizen ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>استرجاع البيانات</span>
                    </button>
                  </div>
                </div>

                {lookupCitizen && (
                  <div className="hw-glass-subtle p-3.5 rounded-2xl space-y-2.5 text-xs border border-[#147A77]/25">
                    <div className="flex items-center gap-3 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-2">
                      {lookupCitizen.photoUrl ? (
                        <img
                          src={filesService.getFullUrl(lookupCitizen.photoUrl)}
                          alt={lookupCitizen.fullName}
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#E2EAE7] dark:border-white/[0.08]"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
                          {lookupCitizen.fullName || lookupCitizen.nationalNumber}
                        </div>
                        <div className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          حالة الحساب: {lookupCitizen.accountStatus === "Active" ? "مفعل" : lookupCitizen.accountStatus === "Suspended" ? "موقوف" : "بانتظار التفعيل"}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">تاريخ الميلاد</span>
                        <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {formatDate(lookupCitizen.dateOfBirth)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">محل الميلاد</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {lookupCitizen.placeOfBirth || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">الجنس / الفصيلة</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {[lookupCitizen.gender ? GENDER_LABELS[lookupCitizen.gender] : "", lookupCitizen.bloodType].filter(Boolean).join(" • ") || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">الحالة الاجتماعية</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {lookupCitizen.maritalStatus ? MARITAL_STATUS_LABELS[lookupCitizen.maritalStatus] : "—"}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">محل السكن</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {[lookupCitizen.governorate, lookupCitizen.district, lookupCitizen.addressDetails].filter(Boolean).join(" - ") || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">رقم الهاتف</span>
                        <span className="font-mono text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {lookupCitizen.phoneNumber || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] block">البريد الإلكتروني</span>
                        <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] truncate block">
                          {lookupCitizen.email || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <AnimatePresence>
                  {modalError && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="font-medium">{modalError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={closeAddModal}
                    className="hw-dialog-cancel-btn px-4 py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn text-xs"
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

      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: EASE_SMOOTH }}
              className="w-full max-w-lg hw-dialog-surface overflow-hidden text-xs"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 bg-[#F0F5F4]/80 dark:bg-[#212A2D] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90]">
                    <ShieldCheck className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[#163D42] dark:text-[#F4F7F7]">ملف وبيانات الضابط المعتمدة</h3>
                    <p className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D]">
                      {fetchingDetails
                        ? "جاري تحديث البيانات..."
                        : "سجل موثق من السجل المدني والإدارة العامة للمرور"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-[#2C2C2E] dark:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="hw-glass-subtle p-4 rounded-xl flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-[#0C4A4E] dark:bg-[#178A86] text-white flex items-center justify-center font-bold text-base shrink-0 overflow-hidden">
                    {employeeCitizenDetails?.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(employeeCitizenDetails.photoUrl)}
                        alt={selectedEmployee.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Car className="w-6 h-6" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] truncate">
                        {selectedEmployee.fullName}
                      </h4>
                      <span className="hw-gold-badge">
                        معتمد
                      </span>
                    </div>
                    <div className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] mt-0.5 flex items-center gap-2">
                      <span>الرقم العسكري:</span>
                      <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                        {selectedEmployee.employeeNumber}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                      selectedEmployee.isActive
                        ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25"
                        : "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/20 dark:border-[#FF5A52]/25"
                    }`}
                  >
                    {selectedEmployee.isActive ? "نشط بالميدان" : "موقوف مؤقتاً"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      الرقم الوطني الموحد
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.nationalNumber}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      فرع المرور التابع له
                    </span>
                    <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.branchName || branchName}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      رقم الهاتف
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#163D42] dark:text-[#F4F7F7]">
                      <Phone className="w-3 h-3 text-[#6D898A] dark:text-white/75" />
                      <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      البريد الإلكتروني
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7] truncate">
                      <Mail className="w-3 h-3 text-[#6D898A] dark:text-white/75 shrink-0" />
                      <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      الإدارة العامة
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.organizationName || "شرطة السير والمرور"}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      تاريخ الالتحاق والتكليف
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7]">
                      <Calendar className="w-3 h-3 text-[#6D898A] dark:text-white/75" />
                      <span dir="ltr" className="font-mono tabular-nums">
                        {formatDate(selectedEmployee.createdAt)}
                      </span>
                    </div>
                  </div>
                  {employeeCitizenDetails && (
                    <>
                      <div className="hw-glass-subtle p-3.5 rounded-2xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          تاريخ ومحل الميلاد
                        </span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                          {[formatDate(employeeCitizenDetails.dateOfBirth), employeeCitizenDetails.placeOfBirth]
                            .filter((v) => v && v !== "—")
                            .join(" • ") || "—"}
                        </span>
                      </div>
                      <div className="hw-glass-subtle p-3.5 rounded-2xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          الجنس / فصيلة الدم / الحالة
                        </span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                          {[
                            employeeCitizenDetails.gender ? GENDER_LABELS[employeeCitizenDetails.gender] : "",
                            employeeCitizenDetails.bloodType,
                            employeeCitizenDetails.maritalStatus
                              ? MARITAL_STATUS_LABELS[employeeCitizenDetails.maritalStatus]
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" • ") || "—"}
                        </span>
                      </div>
                      <div className="sm:col-span-2 hw-glass-subtle p-3.5 rounded-2xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          محل السكن والعنوان (السجل المدني)
                        </span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                          {[
                            employeeCitizenDetails.governorate,
                            employeeCitizenDetails.district,
                            employeeCitizenDetails.addressDetails,
                          ]
                            .filter(Boolean)
                            .join(" - ") || "—"}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="p-3.5 hw-glass-subtle border border-[#C29B48]/25 dark:border-[#D9B462]/20 rounded-xl text-[#456A6D] dark:text-[#8E9B9D] text-[11px] leading-relaxed flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C29B48] dark:text-[#D9B462]" />
                  <div>
                    <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] block mb-0.5">تنبيه:</span>
                    البيانات الشخصية مستخرجة من السجل المدني ولا يمكن تعديلها من صلاحيات الفرع.
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between gap-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(selectedEmployee)}
                    className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                      selectedEmployee.isActive
                        ? "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/25 dark:border-[#FF5A52]/30"
                        : "bg-[#126B58]/10 dark:bg-[#20C373]/12 hover:bg-[#126B58]/20 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373] border-[#126B58]/25 dark:border-[#20C373]/30"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{selectedEmployee.isActive ? "إيقاف الصلاحيات مؤقتاً" : "إعادة تفعيل الصلاحيات"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsModalOpen(false)}
                    className="hw-dialog-cancel-btn px-4 py-2 text-xs"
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
