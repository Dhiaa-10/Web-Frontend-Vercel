"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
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
  Plane,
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
import { ServiceIconTile, HW_ICON_CONTROL, HW_ICON_ROW } from "@/components/ui";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function PassportsEmployeesPage() {
  const { user } = useAuth();
  const { confirm, toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchName, setBranchName] = useState(user.branchName || "فرع الجوازات");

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
        setFeedback({ type: "error", message: res.message || "حدث خطأ أثناء جلب كادر الجوازات." });
      }
    } catch {
      setFeedback({ type: "error", message: "تعذر الاتصال بالخادم لجلب كادر الجوازات." });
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
      title: isCurrentlyActive ? "تأكيد تعطيل صلاحيات الضابط" : "تأكيد تنشيط صلاحيات الضابط",
      message: isCurrentlyActive
        ? `هل أنت متأكد من تجميد صلاحيات الضابط (${emp.fullName})؟ لن يتمكن من إصدار الجوازات أو التحقق من المنافذ حتى إعادة تنشيطه.`
        : `هل أنت متأكد من إعادة تنشيط حساب الضابط (${emp.fullName})؟`,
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
        const sMsg = `تم ${!isCurrentlyActive ? "تنشيط" : "تعطيل"} صلاحيات الضابط (${emp.fullName}).`;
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
  const readinessPercent =
    employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 100;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard className="p-6 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="hw-gold-badge mb-2">
            <span className="hw-gold-dot" />
            <span>إدارة كادر الفرع</span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7]">
            إدارة ضباط وكوادر الجوازات - {branchName}
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
            إدارة كادر مصلحة الهجرة والجوازات لفرع ({branchName}) وتكليف ضباط جدد ومتابعة مهامهم الميدانية
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={loadEmployees}
            disabled={loading}
            className="hw-pill-btn p-2.5"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#147A77] dark:text-[#178A86]" : HW_ICON_CONTROL}`} />
          </button>
          <button onClick={openAddModal} className="hw-coral-btn text-xs">
            <UserPlus className="w-4 h-4" />
            <span>تعيين ضابط / موظف جديد</span>
          </button>
        </div>
      </BentoCard>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
              feedback.type === "success"
                ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 border-[#A8E2C7] dark:border-[#20C373]/28 text-[#126B58] dark:text-[#20C373]"
                : "bg-[#FCECEB] dark:bg-[#FF5A52]/12 border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[#C8433E] dark:text-[#FF5A52]"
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
              onClick={() => setFeedback(null)}
              aria-label="إغلاق"
              className={`p-1 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-lg cursor-pointer ${HW_ICON_CONTROL}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="p-5 md:p-6 rounded-xl h-full flex flex-col justify-between overflow-hidden"
          >
            <div>
              <span className="hw-gold-accent-line mb-3" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-bold">
                  إجمالي الكادر والضباط
                </span>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>قوة الفرع</span>
                </span>
              </div>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5 flex items-baseline gap-1.5">
              <AnimatedCounter value={employees.length} />
              <span className="text-xs font-bold text-[#6D898A] dark:text-[#8E8F90]">ضابطاً</span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
              ضباط على رأس العمل
            </span>
            <div className="text-2xl font-bold text-[#126B58] dark:text-[#20C373] tabular-nums mt-1.5 flex items-baseline gap-1.5">
              <AnimatedCounter value={activeCount} />
              <span className="text-xs font-bold opacity-80">
                نشط
              </span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
              حسابات موقوفة مؤقتاً
            </span>
            <div className="text-2xl font-bold text-[#C8433E] dark:text-[#FF5A52] tabular-nums mt-1.5 flex items-baseline gap-1.5">
              <AnimatedCounter value={suspendedCount} />
              <span className="text-xs font-bold opacity-80">
                موقوف
              </span>
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 md:p-5 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
              نسبة الجاهزية التشغيلية
            </span>
            <div className="text-2xl font-bold text-[#0C4A4E] dark:text-[#F4F7F7] tabular-nums mt-1.5">
              <AnimatedCounter value={readinessPercent} suffix="%" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="hw-filter-bar justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E8F90] pointer-events-none" />
          <input
            type="text"
            placeholder="البحث بالاسم أو الرقم الوظيفي أو الوطني..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="hw-filter-input pr-10 pl-4"
          />
        </div>

        <div className="hw-segmented overflow-x-auto max-w-full">
          {[
            { label: `كافة الكوادر (${employees.length})`, value: "all" },
            { label: `النشطون (${activeCount})`, value: "active" },
            { label: `الموقوفون (${suspendedCount})`, value: "suspended" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              data-active={statusFilter === tab.value}
              aria-pressed={statusFilter === tab.value}
              className="hw-pill-btn text-xs !py-1.5 !px-3"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <BentoCard className="rounded-xl overflow-hidden">
        <div className="hw-table-wrap rounded-none border-0 shadow-none">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-5">اسم الضابط / الموظف</th>
                <th className="py-3.5 px-5">الرقم العسكري / الوظيفي</th>
                <th className="py-3.5 px-5">الرقم الوطني</th>
                <th className="py-3.5 px-5">الصفة والمهمة المكلف بها</th>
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
                      <RefreshCw className="w-5 h-5 animate-spin text-[#147A77] dark:text-[#178A86]" />
                      <span className="text-xs">جاري تحميل كادر ضباط الجوازات...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#8E9B9D] text-xs">
                    {employees.length === 0
                      ? "لا يوجد ضباط في هذا الفرع حتى الآن."
                      : "لا يوجد ضباط يطابقون معايير البحث."}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3.5 px-5 font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#0C4A4E] dark:bg-[#212A2D] border border-transparent dark:border-white/[0.08] text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {emp.fullName.slice(0, 2)}
                        </div>
                        <div>
                          <div>{emp.fullName}</div>
                          <div className="text-[10px] text-[#8E8F90] font-normal">
                            {emp.branchName || branchName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                      {emp.employeeNumber}
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-[#456A6D] dark:text-[#8E9B9D]">
                      {emp.nationalNumber}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-[#163D42] dark:text-[#F4F7F7]">
                      <div className="flex items-center gap-1.5">
                        <Plane className={`w-3.5 h-3.5 text-[#147A77] shrink-0 ${HW_ICON_ROW}`} />
                        <span>{emp.roleLabel}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#8E9B9D] space-y-0.5">
                      <div className="flex items-center gap-1 font-mono tabular-nums text-[11px]">
                        <Phone className={`w-3 h-3 text-[#8E8F90] ${HW_ICON_ROW}`} />
                        <span>{emp.phoneNumber || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-[#8E8F90]">
                        <Mail className={`w-3 h-3 ${HW_ICON_ROW}`} />
                        <span className="truncate max-w-[150px]">{emp.email || "—"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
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
                        {emp.isActive ? "نشط بالخدمة" : "موقوف مؤقتاً"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                            emp.isActive
                              ? "border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]"
                              : "border-[#A8E2C7] dark:border-[#20C373]/28 bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373]"
                          }`}
                          title={emp.isActive ? "إيقاف الصلاحيات مؤقتاً" : "إعادة التفعيل"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openDetailsModal(emp)}
                          className="hw-pill-btn !p-2"
                          title="عرض ملف وبيانات الضابط المعتمدة"
                        >
                          <Eye className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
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
            transition={{ duration: 0.2 }}
            className="fixed inset-0 hw-dialog-scrim z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-3">
                  <ServiceIconTile icon={UserPlus} tone="teal" size="sm" />
                  <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    تعيين ضابط / موظف جديد في فرع ({branchName})
                  </h3>
                </div>
                <button
                  onClick={closeAddModal}
                  aria-label="إغلاق"
                  className={`p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition ${HW_ICON_CONTROL}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} autoComplete="off" className="space-y-4 text-xs">
                <div className="hw-mint-card p-3 rounded-xl text-[11px] leading-relaxed">
                  يشترط وجود حساب مفعّل للمواطن في السجل المدني لإلحاقه بكادر الجوازات.
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#163D42] dark:text-[#F4F7F7] block">
                    الرقم الوطني للمواطن (11 خانة):
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={11}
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
                      className="hw-filter-input flex-1 font-mono text-sm"
                    />
                    <button
                      type="button"
                      disabled={lookingUpCitizen || nationalNumber.trim().length !== 11}
                      onClick={handleLookupCitizen}
                      data-active="true"
                      className="hw-pill-btn !px-4 text-xs shrink-0 disabled:opacity-50"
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
                  <div className="hw-glass-subtle p-3.5 rounded-xl space-y-2.5 border-[#147A77]/25">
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
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">تاريخ الميلاد</span>
                        <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {formatDate(lookupCitizen.dateOfBirth)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">محل الميلاد</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {lookupCitizen.placeOfBirth || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">الجنس / الفصيلة</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {[lookupCitizen.gender ? GENDER_LABELS[lookupCitizen.gender] : "", lookupCitizen.bloodType].filter(Boolean).join(" • ") || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">الحالة الاجتماعية</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {lookupCitizen.maritalStatus ? MARITAL_STATUS_LABELS[lookupCitizen.maritalStatus] : "—"}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">محل السكن</span>
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {[lookupCitizen.governorate, lookupCitizen.district, lookupCitizen.addressDetails].filter(Boolean).join(" - ") || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">رقم الهاتف</span>
                        <span className="font-mono text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {lookupCitizen.phoneNumber || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] block">البريد الإلكتروني</span>
                        <span className="font-mono text-[#163D42] dark:text-[#F4F7F7] truncate block">
                          {lookupCitizen.email || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {modalError && (
                  <div className="p-3 bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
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
            className="fixed inset-0 hw-dialog-scrim z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-4 text-xs max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-3">
                  <ServiceIconTile icon={ShieldCheck} tone="teal" size="md" />
                  <div>
                    <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      ملف وبيانات الضابط المعتمدة
                    </h3>
                    <p className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                      {fetchingDetails
                        ? "جاري تحديث البيانات..."
                        : "سجل موثق من السجل المدني ومصلحة الجوازات"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  aria-label="إغلاق"
                  className={`p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition ${HW_ICON_CONTROL}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="hw-mint-card p-4 rounded-xl flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#0C4A4E] dark:bg-[#192022] text-white flex items-center justify-center font-bold text-base shrink-0 overflow-hidden">
                  {employeeCitizenDetails?.photoUrl ? (
                    <img
                      src={filesService.getFullUrl(employeeCitizenDetails.photoUrl)}
                      alt={selectedEmployee.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedEmployee.fullName.slice(0, 2)
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedEmployee.fullName}
                    </h4>
                    <span className="hw-gold-badge">
                      <span className="hw-gold-dot" />
                      <span>معتمد</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-[#0C4A4E] dark:text-[#8E9B9D] mt-0.5 flex items-center gap-2">
                    <span>الرقم الوظيفي:</span>
                    <span className="font-mono tabular-nums font-bold dark:text-[#F4F7F7]">{selectedEmployee.employeeNumber}</span>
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
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    الرقم الوطني الموحد
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.nationalNumber}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    الفرع الملحق به
                  </span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.branchName || branchName}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    رقم الهاتف
                  </span>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#163D42] dark:text-[#F4F7F7]">
                    <Phone className={`w-3 h-3 text-[#8E8F90] ${HW_ICON_ROW}`} />
                    <span>{selectedEmployee.phoneNumber || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    البريد الإلكتروني
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7] truncate">
                    <Mail className={`w-3 h-3 text-[#8E8F90] shrink-0 ${HW_ICON_ROW}`} />
                    <span className="truncate">{selectedEmployee.email || "غير مسجل"}</span>
                  </div>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    المؤسسة التابعة
                  </span>
                  <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                    {selectedEmployee.organizationName || "مصلحة الهجرة والجوازات"}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                    تاريخ الالتحاق والتكليف
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#163D42] dark:text-[#F4F7F7]">
                    <Calendar className={`w-3 h-3 text-[#8E8F90] ${HW_ICON_ROW}`} />
                    <span dir="ltr" className="font-mono tabular-nums">
                      {formatDate(selectedEmployee.createdAt)}
                    </span>
                  </div>
                </div>
                {employeeCitizenDetails && (
                  <>
                    <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                      <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
                        تاريخ ومحل الميلاد
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] text-xs">
                        {[formatDate(employeeCitizenDetails.dateOfBirth), employeeCitizenDetails.placeOfBirth]
                          .filter((v) => v && v !== "—")
                          .join(" • ") || "—"}
                      </span>
                    </div>
                    <div className="hw-glass-subtle p-3 rounded-xl space-y-1">
                      <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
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
                    <div className="col-span-2 hw-glass-subtle p-3 rounded-xl space-y-1">
                      <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D] font-semibold block">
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

              <div className="p-3 bg-[var(--gold-soft)] border border-[var(--gold-border)] rounded-xl text-[#163D42] dark:text-[#F4F7F7] text-[11px] leading-relaxed">
                <span className="font-bold block mb-0.5 text-[var(--gold-ink)]">تنبيه:</span>
                البيانات الشخصية مستمدة من السجل المدني ولا تُعدَّل من صلاحيات الفرع.
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(selectedEmployee)}
                  className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all border cursor-pointer ${
                    selectedEmployee.isActive
                      ? "bg-[var(--gold-soft)] text-[var(--gold-ink)] border-[var(--gold-border)]"
                      : "bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>
                    {selectedEmployee.isActive ? "تعطيل الصلاحيات مؤقتاً" : "إعادة تنشيط الصلاحيات"}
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
