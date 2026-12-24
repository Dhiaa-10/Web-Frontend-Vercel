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
} from "lucide-react";
import { employeesService } from "@/lib/api/employeesService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { apiGetCitizenAccountStatus, CitizenAccountStatusDto } from "@/lib/api/authService";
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
import { ServiceIconTile, HW_ICON_CONTROL, HW_ICON_ROW } from "@/components/ui";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function HospitalEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "المستشفى العام");

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [nationalNumber, setNationalNumber] = useState("");
  const [lookingUpCandidate, setLookingUpCandidate] = useState(false);
  const [candidateCitizen, setCandidateCitizen] = useState<CitizenCivilRecord | null>(null);
  const [candidateAccount, setCandidateAccount] = useState<CitizenAccountStatusDto | null>(null);
  const [employeeCitizen, setEmployeeCitizen] = useState<CitizenCivilRecord | null>(null);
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
        : `هل أنت متأكد من إعادة تنشيط حساب الكادر الطبي (${emp.fullName})؟`,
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
    setCandidateCitizen(null);
    setCandidateAccount(null);
    setLookingUpCandidate(false);
    setModalError(null);
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setNationalNumber("");
    setCandidateCitizen(null);
    setCandidateAccount(null);
    setLookingUpCandidate(false);
    setModalError(null);
  };

  const handleCandidateNidChange = async (rawValue: string) => {
    const clean = rawValue.replace(/\D/g, "");
    setNationalNumber(clean);
    setModalError(null);

    if (clean.length === 11) {
      setLookingUpCandidate(true);
      try {
        const [citizen, statusRes] = await Promise.all([
          civilRegistryService.lookupCitizenFull(clean).catch(() => null),
          apiGetCitizenAccountStatus(clean).catch(() => null),
        ]);
        setCandidateCitizen(citizen);
        setCandidateAccount(statusRes?.isSuccess ? statusRes.data ?? null : null);
      } finally {
        setLookingUpCandidate(false);
      }
    } else {
      setCandidateCitizen(null);
      setCandidateAccount(null);
    }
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
    } catch (err: unknown) {
      const eMsg = err instanceof Error ? err.message : "حدث خطأ أثناء تكليف الكادر.";
      setModalError(eMsg);
      toast.error(eMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const openDetailsModal = async (emp: Employee) => {
    setSelectedEmployee(emp);
    setEmployeeCitizen(null);
    setDetailsModalOpen(true);
    setFetchingDetails(true);
    try {
      const [res, citizen] = await Promise.all([
        employeesService.getEmployeeById(emp.id).catch(() => null),
        /^\d{11}$/.test(emp.nationalNumber.trim())
          ? civilRegistryService.lookupCitizenFull(emp.nationalNumber.trim()).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (res?.isSuccess && res.employee) {
        setSelectedEmployee(res.employee);
      }
      if (citizen) {
        setEmployeeCitizen(citizen);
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
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl flex items-center justify-between text-xs font-bold border ${
              feedback.type === "success"
                ? "bg-[#126B58] dark:bg-[#20C373]/18 text-white dark:text-[#20C373] border-[#126B58]/40 dark:border-[#20C373]/30"
                : "bg-[#C8433E] dark:bg-[#FF5A52]/18 text-white dark:text-[#FF5A52] border-[#C8433E]/40 dark:border-[#FF5A52]/30"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 mb-2.5 text-[#E6F1EE] dark:text-[#F4F7F7] text-xs font-bold">
              <span className="hw-gold-dot" />
              <ShieldCheck className="w-3.5 h-3.5 text-[#20C373]" />
              <span>إدارة الموارد البشرية والكوادر الصحية المعتمدة</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              دليل الأطباء والكوادر السريرية - {branchName}
            </h1>
            <p className="text-[#BFE5DF]/80 dark:text-[#8E9B9D] text-xs md:text-sm mt-1">
              إدارة حسابات وصلاحيات الكادر الطبي والإداري في {branchName}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
            <button
              onClick={loadEmployees}
              disabled={loading}
              className="p-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-xl transition-colors cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button onClick={openAddModal} className="hw-coral-btn text-xs">
              <UserPlus className="w-4 h-4" />
              <span>تكليف كادر صحي جديد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="rounded-xl p-5 md:p-6 h-full flex flex-col justify-between overflow-hidden"
          >
            <div>
              <span className="hw-gold-accent-line mb-3" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                  إجمالي الكادر الطبي
                </span>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>الهيكل الطبي</span>
                </span>
              </div>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
              <AnimatedCounter value={employees.length} />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">ممارس مسجل</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              كوادر نشطة بالخدمة
            </span>
            <div className="text-2xl font-bold text-[#126B58] dark:text-[#20C373] tabular-nums mt-1.5">
              <AnimatedCounter value={activeCount} />
            </div>
            <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] mt-1">مفعّل ومصرح</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              كوادر موقوفة مؤقتاً
            </span>
            <div className="text-2xl font-bold text-[#C8433E] dark:text-[#FF5A52] tabular-nums mt-1.5">
              <AnimatedCounter value={suspendedCount} />
            </div>
            <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] mt-1">حساب مجمد</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl p-4 md:p-5 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              نسبة الجاهزية التشغيلية
            </span>
            <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
              <AnimatedCounter value={readinessPct} suffix="%" />
            </div>
            <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] mt-1">كفاءة التغطية</span>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="hw-filter-bar justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E8F90] w-4 h-4 pointer-events-none" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم الوطني، أو الرقم الوظيفي..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="hw-filter-input pr-10 pl-4"
          />
        </div>

        <div className="hw-segmented overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            data-active={statusFilter === "all"}
            aria-pressed={statusFilter === "all"}
            className="hw-pill-btn text-xs !py-1.5 !px-3"
          >
            كافة الكوادر ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            data-active={statusFilter === "active"}
            aria-pressed={statusFilter === "active"}
            className="hw-pill-btn text-xs !py-1.5 !px-3"
          >
            النشطون بالخدمة ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("suspended")}
            data-active={statusFilter === "suspended"}
            aria-pressed={statusFilter === "suspended"}
            className="hw-pill-btn text-xs !py-1.5 !px-3"
          >
            الموقوفون مؤقتاً ({suspendedCount})
          </button>
        </div>
      </div>

      <BentoCard className="rounded-xl overflow-hidden">
        <div className="hw-table-wrap rounded-none border-0 shadow-none bg-transparent">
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
            <tbody className="text-[#163D42] dark:text-[#F4F7F7]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#6D898A] dark:text-[#8E9B9D]">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#147A77]" />
                      <span className="text-xs">جاري تحميل الكادر الطبي...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#8E9B9D] text-xs">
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
                        <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-[#0C4A4E] flex items-center justify-center font-bold shrink-0">
                          {emp.roleLabel?.includes("طبيب") || emp.roleLabel?.includes("جراح") ? (
                            <Stethoscope className={`w-4 h-4 ${HW_ICON_ROW}`} />
                          ) : emp.roleLabel?.includes("تمريض") || emp.roleLabel?.includes("ممرض") ? (
                            <Heart className="w-4 h-4 text-[#C8433E] dark:text-[#FF5A52]" />
                          ) : (
                            <Activity className={`w-4 h-4 ${HW_ICON_ROW}`} />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{emp.fullName}</div>
                          <div className="text-[11px] font-mono tabular-nums text-[#8E8F90]">
                            {emp.employeeNumber || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-[#163D42] dark:text-[#F4F7F7] font-semibold">{emp.roleLabel}</div>
                      <div className="text-[11px] text-[#8E8F90]">
                        {emp.branchName || branchName}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-mono tabular-nums text-[#456A6D] dark:text-[#8E9B9D]">
                        {emp.phoneNumber || "—"}
                      </div>
                      <div className="text-[11px] text-[#8E8F90] font-mono">
                        {emp.email || "—"}
                      </div>
                    </td>
                    <td className="p-4 font-mono tabular-nums text-[#0C4A4E] dark:text-[#F4F7F7] font-bold">
                      {emp.nationalNumber}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 border ${
                          emp.isActive
                            ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
                            : "bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#F5C2BF] dark:border-[#FF5A52]/28"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            emp.isActive ? "bg-[#126B58] dark:bg-[#20C373]" : "bg-[#C8433E] dark:bg-[#FF5A52]"
                          }`}
                        />
                        {emp.isActive ? "مفعّل" : "موقوف مؤقتاً"}
                      </span>
                    </td>
                    <td
                      className="p-4 font-mono tabular-nums text-[#8E8F90] text-[11px]"
                      dir="ltr"
                    >
                      {formatDate(emp.createdAt)}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openDetailsModal(emp)}
                          title="عرض ملف وبيانات الكادر المعتمدة"
                          className="p-2 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] hover:bg-[#E6F1EE] dark:hover:bg-[#283336] border border-[#E2EAE7] dark:border-white/[0.08] transition cursor-pointer"
                        >
                          <Eye className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          title={emp.isActive ? "إيقاف الصلاحية" : "تنشيط الصلاحية"}
                          className={`p-2 rounded-xl transition cursor-pointer border ${
                            emp.isActive
                              ? "bg-[#FCECEB] dark:bg-[#FF5A52]/12 hover:bg-[#FCECEB]/80 dark:hover:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52] border-[#F5C2BF] dark:border-[#FF5A52]/28"
                              : "bg-[#E5F7EE] dark:bg-[#20C373]/12 hover:bg-[#E5F7EE]/80 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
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

      <AnimatePresence>
        {addModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 hw-dialog-scrim flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface max-w-md w-full overflow-hidden text-xs"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ServiceIconTile icon={Stethoscope} tone="teal" size="sm" />
                  <div>
                    <h3 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      تكليف كادر صحي جديد بالمنشأة
                    </h3>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                      {branchName}
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeAddModal}
                  aria-label="إغلاق"
                  className={`cursor-pointer p-1.5 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition ${HW_ICON_CONTROL}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddEmployee} autoComplete="off" className="p-6 space-y-4">
                <div className="hw-glass-subtle p-3 rounded-xl text-[#456A6D] dark:text-[#8E9B9D] text-[11px] leading-relaxed">
                  يشترط وجود حساب مفعّل للمواطن في السجل المدني لإلحاقه بكادر ({branchName}).
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#F4F7F7] font-bold mb-1.5">
                    الرقم الوطني الموحد للمواطن (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    placeholder="مثال: 01001000001"
                    value={nationalNumber}
                    onChange={(e) => handleCandidateNidChange(e.target.value)}
                    className="hw-filter-input font-mono text-xs"
                  />
                </div>

                {lookingUpCandidate && (
                  <div className="hw-glass-subtle p-3 rounded-xl flex items-center gap-2 text-[#6D898A] dark:text-[#8E9B9D] text-xs">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#147A77]" />
                    <span>جارٍ استرجاع بيانات المواطن من السجل المدني...</span>
                  </div>
                )}

                {!lookingUpCandidate && (candidateCitizen || candidateAccount) && (
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-2 border-[#A8E2C7] dark:border-[#20C373]/28">
                    <div className="flex items-center gap-3">
                      {candidateCitizen?.photoUrl && (
                        <img
                          src={candidateCitizen.photoUrl}
                          alt={candidateCitizen.fullName}
                          className="w-10 h-10 rounded-xl object-cover border border-[#E2EAE7] dark:border-white/[0.08] shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
                          {candidateCitizen?.fullName || candidateAccount?.personFullName}
                        </div>
                        <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] font-mono">
                          الحساب الرقمي:{" "}
                          {candidateAccount?.hasRegisteredAccount
                            ? candidateAccount.status === "Active"
                              ? "مفعّل"
                              : candidateAccount.status || "مسجل"
                            : "غير مسجل"}
                        </div>
                      </div>
                    </div>
                    {candidateCitizen && (
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                        <div>
                          <span className="text-[#6D898A] dark:text-[#8E8F90]">الميلاد: </span>
                          <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                            {candidateCitizen.dateOfBirth ? formatDate(candidateCitizen.dateOfBirth) : "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#6D898A] dark:text-[#8E8F90]">محل الميلاد: </span>
                          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">{candidateCitizen.placeOfBirth || "—"}</span>
                        </div>
                        <div>
                          <span className="text-[#6D898A] dark:text-[#8E8F90]">الجنس: </span>
                          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                            {candidateCitizen.gender && candidateCitizen.gender in GENDER_LABELS
                              ? GENDER_LABELS[candidateCitizen.gender as keyof typeof GENDER_LABELS]
                              : candidateCitizen.gender || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#6D898A] dark:text-[#8E8F90]">فصيلة الدم: </span>
                          <span className="font-mono font-bold text-[#C8433E] dark:text-[#FF5A52]" dir="ltr">
                            {candidateCitizen.bloodType || "—"}
                          </span>
                        </div>
                        <div className="col-span-2 truncate">
                          <span className="text-[#6D898A] dark:text-[#8E8F90]">السكن: </span>
                          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                            {[
                              candidateCitizen.governorate,
                              candidateCitizen.district,
                              candidateCitizen.addressDetails,
                            ]
                              .filter((v) => v && v !== "—")
                              .join(" - ") || "—"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {modalError && (
                  <div className="p-3 bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 rounded-xl flex items-center gap-2 text-[#C8433E] dark:text-[#FF5A52] text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="leading-relaxed">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={closeAddModal}
                    className="hw-dialog-cancel-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button type="submit" disabled={submitting} className="hw-coral-btn text-xs">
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

      <AnimatePresence>
        {detailsModalOpen && selectedEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 hw-dialog-scrim flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface max-w-lg w-full overflow-hidden text-xs text-[#163D42] dark:text-[#F4F7F7] max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ServiceIconTile icon={ShieldCheck} tone="teal" size="md" />
                  <div>
                    <h3 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      ملف وبيانات الممارس الصحي المعتمدة
                    </h3>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                      {fetchingDetails
                        ? "جاري تحديث البيانات..."
                        : "سجل موثق من السجل المدني والهيكل الطبي"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  aria-label="إغلاق"
                  className={`cursor-pointer p-1.5 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition ${HW_ICON_CONTROL}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="hw-glass-subtle p-4 rounded-xl flex items-center gap-3">
                  {employeeCitizen?.photoUrl ? (
                    <img
                      src={employeeCitizen.photoUrl}
                      alt={selectedEmployee.fullName}
                      className="w-12 h-12 rounded-xl object-cover border border-[#E2EAE7] dark:border-white/[0.08] shrink-0"
                    />
                  ) : (
                    <ServiceIconTile icon={Stethoscope} tone="teal" size="lg" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7] truncate">
                        {selectedEmployee.fullName}
                      </h4>
                      <span className="hw-gold-badge">
                        <span className="hw-gold-dot" />
                        <span>معتمد</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5 flex items-center gap-2">
                      <span>الرقم الوظيفي:</span>
                      <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                        {selectedEmployee.employeeNumber}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                      selectedEmployee.isActive
                        ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
                        : "bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#F5C2BF] dark:border-[#FF5A52]/28"
                    }`}
                  >
                    {selectedEmployee.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      الرقم الوطني الموحد
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.nationalNumber}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      المنشأة الصحية التابع لها
                    </span>
                    <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.branchName || branchName}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      رقم الهاتف
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#456A6D] dark:text-[#F4F7F7]">
                      <Phone className={`w-3 h-3 text-[#8E8F90] ${HW_ICON_ROW}`} />
                      <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      البريد الإلكتروني
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#456A6D] dark:text-[#F4F7F7] truncate">
                      <Mail className={`w-3 h-3 text-[#8E8F90] shrink-0 ${HW_ICON_ROW}`} />
                      <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                    </div>
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      المؤسسة الصحية
                    </span>
                    <span className="font-semibold text-[#456A6D] dark:text-[#F4F7F7] text-xs">
                      {selectedEmployee.organizationName || "المستشفيات والمرافق الصحية"}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                    <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                      تاريخ الالتحاق والتكليف
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-[#456A6D] dark:text-[#F4F7F7]">
                      <Calendar className={`w-3 h-3 text-[#8E8F90] ${HW_ICON_ROW}`} />
                      <span dir="ltr" className="font-mono tabular-nums">
                        {formatDate(selectedEmployee.createdAt)}
                      </span>
                    </div>
                  </div>
                  {employeeCitizen && (
                    <>
                      <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          تاريخ ومحل الميلاد
                        </span>
                        <span className="font-semibold text-[#456A6D] dark:text-[#F4F7F7] text-xs">
                          <span dir="ltr" className="font-mono">
                            {employeeCitizen.dateOfBirth
                              ? formatDate(employeeCitizen.dateOfBirth)
                              : "—"}
                          </span>
                          {employeeCitizen.placeOfBirth ? ` • ${employeeCitizen.placeOfBirth}` : ""}
                        </span>
                      </div>
                      <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          الجنس وفصيلة الدم
                        </span>
                        <span className="font-semibold text-[#456A6D] dark:text-[#F4F7F7] text-xs">
                          {employeeCitizen.gender && employeeCitizen.gender in GENDER_LABELS
                            ? GENDER_LABELS[employeeCitizen.gender as keyof typeof GENDER_LABELS]
                            : employeeCitizen.gender || "—"}{" "}
                          •{" "}
                          <span className="font-mono text-[#C8433E] dark:text-[#FF5A52]" dir="ltr">
                            {employeeCitizen.bloodType || "—"}
                          </span>
                        </span>
                      </div>
                      <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          الحالة الاجتماعية
                        </span>
                        <span className="font-semibold text-[#456A6D] dark:text-[#F4F7F7] text-xs">
                          {employeeCitizen.maritalStatus &&
                          employeeCitizen.maritalStatus in MARITAL_STATUS_LABELS
                            ? MARITAL_STATUS_LABELS[
                                employeeCitizen.maritalStatus as keyof typeof MARITAL_STATUS_LABELS
                              ]
                            : employeeCitizen.maritalStatus || "—"}
                        </span>
                      </div>
                      <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] font-semibold block">
                          العنوان والسكن الحالي
                        </span>
                        <span className="font-semibold text-[#456A6D] dark:text-[#F4F7F7] text-xs">
                          {[
                            employeeCitizen.governorate,
                            employeeCitizen.district,
                            employeeCitizen.addressDetails,
                          ]
                            .filter((v) => v && v !== "—")
                            .join(" - ") || "—"}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="hw-glass-subtle p-3 rounded-xl text-[#456A6D] dark:text-[#8E9B9D] text-[11px] leading-relaxed">
                  <span className="text-[#163D42] dark:text-[#F4F7F7] font-bold block mb-0.5">
                    تنبيه:
                  </span>
                  البيانات الشخصية مستمدة من السجل المدني ولا تُعدَّل من هذه البوابة.
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(selectedEmployee)}
                    className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition cursor-pointer text-xs border ${
                      selectedEmployee.isActive
                        ? "bg-[#FCECEB] dark:bg-[#FF5A52]/12 hover:bg-[#FCECEB]/80 dark:hover:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52] border-[#F5C2BF] dark:border-[#FF5A52]/28"
                        : "bg-[#E5F7EE] dark:bg-[#20C373]/12 hover:bg-[#E5F7EE]/80 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {selectedEmployee.isActive
                        ? "إيقاف الحساب مؤقتاً"
                        : "تنشيط الحساب"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsModalOpen(false)}
                    className="hw-dialog-cancel-btn text-xs"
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
