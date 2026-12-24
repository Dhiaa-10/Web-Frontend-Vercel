"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Plus,
  Check,
  CheckCircle2,
  XCircle,
  Edit3,
  UserX,
  UserMinus,
  UserCheck,
  RefreshCw,
  X,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Building2,
  Phone,
  Mail,
  CreditCard,
  Shield,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { adminService, CitizenLookup } from "@/lib/api/adminService";
import { filesService } from "@/lib/api/filesService";
import {
  Organization,
  OrganizationBranch,
  OrganizationAdmin,
  AssignAdminDto,
} from "@/types/admin";
import { useNotification } from "@/context/NotificationContext";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EMPTY_ASSIGN_FORM: AssignAdminDto = {
  nationalNumber: "",
  branchId: "",
};

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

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

export default function OrganizationAdminsPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { toast } = useNotification();
  const [admins, setAdmins] = useState<OrganizationAdmin[]>([]);
  const [branches, setBranches] = useState<OrganizationBranch[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [citizens, setCitizens] = useState<CitizenLookup[]>([]);
  const [loading, setLoading] = useState(true);

  const [assignError, setAssignError] = useState<string | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isRelieveConfirmOpen, setIsRelieveConfirmOpen] = useState(false);
  const [isDismissConfirmOpen, setIsDismissConfirmOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<OrganizationAdmin | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedOrgForAssign, setSelectedOrgForAssign] = useState<string>("");
  const [assignForm, setAssignForm] = useState<AssignAdminDto>({ ...EMPTY_ASSIGN_FORM });

  const [transferBranchId, setTransferBranchId] = useState<string>("");

  const [isSuperAdminTransferOpen, setIsSuperAdminTransferOpen] = useState(false);
  const [saTransferStep, setSaTransferStep] = useState<1 | 2>(1);
  const [saCurrentNationalNumber, setSaCurrentNationalNumber] = useState("");
  const [saCurrentPassword, setSaCurrentPassword] = useState("");
  const [saShowPassword, setSaShowPassword] = useState(false);
  const [saTargetNationalNumber, setSaTargetNationalNumber] = useState("");
  const [saOtpCode, setSaOtpCode] = useState("");
  const [saTransferSubmitting, setSaTransferSubmitting] = useState(false);
  const [saTransferError, setSaTransferError] = useState<string | null>(null);
  const [saOtpSentNotice, setSaOtpSentNotice] = useState<string | null>(null);

  const resetSuperAdminTransferState = () => {
    setSaTransferStep(1);
    setSaCurrentNationalNumber("");
    setSaCurrentPassword("");
    setSaShowPassword(false);
    setSaTargetNationalNumber("");
    setSaOtpCode("");
    setSaTransferSubmitting(false);
    setSaTransferError(null);
    setSaOtpSentNotice(null);
  };

  const openSuperAdminTransferModal = () => {
    resetSuperAdminTransferState();
    setIsSuperAdminTransferOpen(true);
  };

  const closeSuperAdminTransferModal = () => {
    setIsSuperAdminTransferOpen(false);
    resetSuperAdminTransferState();
  };

  const openAssignModal = () => {
    setSelectedOrgForAssign("");
    setAssignForm({ ...EMPTY_ASSIGN_FORM });
    setAssignError(null);
    setIsAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setIsAssignModalOpen(false);
    setSelectedOrgForAssign("");
    setAssignForm({ ...EMPTY_ASSIGN_FORM });
    setAssignError(null);
  };

  const openTransferModal = (admin: OrganizationAdmin) => {
    setSelectedAdmin(admin);
    const activeMatch = branches.some((b) => b.isActive && b.id === admin.branchId);
    setTransferBranchId(activeMatch ? admin.branchId : "");
    setTransferError(null);
    setIsTransferModalOpen(true);
  };

  const closeTransferModal = () => {
    setIsTransferModalOpen(false);
    setSelectedAdmin(null);
    setTransferBranchId("");
    setTransferError(null);
  };

  const closeRelieveConfirmModal = () => {
    setIsRelieveConfirmOpen(false);
    setSelectedAdmin(null);
  };

  const closeDismissConfirmModal = () => {
    setIsDismissConfirmOpen(false);
    setSelectedAdmin(null);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [adminsRes, branchesRes, orgsRes, citizensRes] = await Promise.all([
        adminService.getAdmins(),
        adminService.getBranches(),
        adminService.getOrganizations({ pageSize: 100 }),
        adminService.getCitizens(),
      ]);

      setAdmins(adminsRes);
      setBranches(branchesRes);
      setOrganizations(orgsRes.items);
      setCitizens(citizensRes);
    } catch (err: unknown) {
      console.error("Error loading admins data:", err);
      setNotification({
        type: "error",
        message: "تعذر تحميل بيانات مدراء الفروع من الخادم.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignableBranches = useMemo(() => {
    if (!selectedOrgForAssign) return [];
    return branches.filter(
      (b) => b.organizationId === selectedOrgForAssign && b.isActive
    );
  }, [branches, selectedOrgForAssign]);

  useEffect(() => {
    setAssignForm((prev) => ({ ...prev, branchId: "" }));
  }, [selectedOrgForAssign]);

  const matchedTransferTarget = useMemo(() => {
    const trimmed = saTargetNationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [saTargetNationalNumber, citizens]);

  const handleRequestSuperAdminTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const natNum = saCurrentNationalNumber.trim();
    if (natNum.length !== 11) {
      setSaTransferError("يجب إدخال الرقم الوطني للمشرف العام الحالي المكون من 11 رقماً.");
      return;
    }
    if (!saCurrentPassword) {
      setSaTransferError("يرجى إدخال كلمة المرور الحالية للمتابعة.");
      return;
    }

    setSaTransferSubmitting(true);
    setSaTransferError(null);
    try {
      await adminService.requestTransferSuperAdmin({
        superAdminNationalNumber: natNum,
        currentPassword: saCurrentPassword,
      });

      const notice =
        "تم إرسال رمز التحقق الأمني المكون من 6 أرقام إلى بريدك الإلكتروني المسجل (صالح لمدة 10 دقائق).";
      setSaCurrentPassword("");
      setSaShowPassword(false);
      setSaOtpSentNotice(notice);
      toast.success(notice);
      setSaTransferStep(2);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشل التحقق من البيانات أو إرسال رمز التحقق الأمني.");
      setSaTransferError(msg);
      toast.error(msg);
    } finally {
      setSaTransferSubmitting(false);
    }
  };

  const handleConfirmSuperAdminTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNat = saTargetNationalNumber.trim();
    const otp = saOtpCode.trim();

    if (targetNat.length !== 11) {
      setSaTransferError("يجب إدخال الرقم الوطني للمشرف العام الجديد المكون من 11 رقماً.");
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setSaTransferError("يجب إدخال رمز التحقق المكون من 6 أرقام بالضبط.");
      return;
    }

    setSaTransferSubmitting(true);
    setSaTransferError(null);
    try {
      await adminService.confirmTransferSuperAdmin({
        targetNationalNumber: targetNat,
        otpCode: otp,
      });

      closeSuperAdminTransferModal();
      toast.success(
        "تم نقل صلاحية المشرف العام بنجاح. تم إنهاء صلاحياتك وسيتم تسجيل خروجك الآن."
      );
      logout();
      router.replace("/login");
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية تأكيد نقل صلاحية المشرف العام.");
      setSaTransferError(msg);
      toast.error(msg);
    } finally {
      setSaTransferSubmitting(false);
    }
  };

  const deceasedNationalNumbers = useMemo(() => {
    return new Set(
      citizens.filter((c) => c.personStatus === "متوفى").map((c) => c.nationalNumber)
    );
  }, [citizens]);

  const matchedCitizen = useMemo(() => {
    const trimmed = assignForm.nationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [assignForm.nationalNumber, citizens]);

  const matchedAdmin = useMemo(() => {
    const trimmed = assignForm.nationalNumber.trim();
    if (trimmed.length < 5) return null;
    return admins.find((a) => a.nationalNumber === trimmed) || null;
  }, [assignForm.nationalNumber, admins]);

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.nationalNumber || !assignForm.branchId) return;

    setSubmitting(true);
    setAssignError(null);
    try {
      await adminService.assignAdmin({
        nationalNumber: assignForm.nationalNumber.trim(),
        branchId: assignForm.branchId,
      });

      const successMsg = matchedAdmin && !matchedAdmin.isActive
        ? `تمت إعادة تكليف المدير ${matchedAdmin.fullName} بنجاح للفرع المختار.`
        : `تم تكليف المدير بنجاح ومنحه صلاحيات الإدارة للفرع.`;

      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeAssignModal();
      await loadData();
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية تكليف المدير في الخادم.");
      setAssignError(msg);
      toast.error(msg);
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmin || !transferBranchId) return;

    setSubmitting(true);
    setTransferError(null);
    try {
      await adminService.updateAdmin(selectedAdmin.employeeId, {
        branchId: transferBranchId,
      });

      // Reactivate relieved admin role after moving them to a new branch
      if (!selectedAdmin.isActive) {
        await adminService.restoreAdmin(selectedAdmin.employeeId);
      }

      const successMsg = !selectedAdmin.isActive
        ? `تمت إعادة تكليف المدير ${selectedAdmin.fullName} في الفرع الجديد بنجاح.`
        : `تم نقل المدير ${selectedAdmin.fullName} إلى الفرع الجديد بنجاح.`;

      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeTransferModal();
      await loadData();
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية نقل المدير.");
      setTransferError(msg);
      toast.error(msg);
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRelieveAdmin = async () => {
    if (!selectedAdmin) return;

    setSubmitting(true);
    try {
      await adminService.removeAdmin(selectedAdmin.employeeId);
      setNotification({
        type: "success",
        message: `تم إعفاء ${selectedAdmin.fullName} من إدارة الفرع بنجاح.`,
      });
      setIsRelieveConfirmOpen(false);
      setSelectedAdmin(null);
      await loadData();
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: getErrorMessage(err, "فشلت عملية إعفاء المدير."),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismissAdmin = async () => {
    if (!selectedAdmin) return;

    setSubmitting(true);
    try {
      await adminService.dismissAdmin(selectedAdmin.employeeId);
      const successMsg = `تم الفصل النهائي للمدير ${selectedAdmin.fullName} وسحب صلاحيتي الإدارة والموظف وإبطال جلساته بنجاح.`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      setIsDismissConfirmOpen(false);
      setSelectedAdmin(null);
      await loadData();
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "فشلت عملية الفصل النهائي للمدير.");
      toast.error(msg);
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreAdmin = async (admin: OrganizationAdmin) => {
    setSubmitting(true);
    try {
      await adminService.restoreAdmin(admin.employeeId);
      setNotification({
        type: "success",
        message: `تمت استعادة صلاحيات الإدارة وإعادة تكليف المدير ${admin.fullName} لفرع (${admin.branchName}) بنجاح.`,
      });
      await loadData();
    } catch (err: unknown) {
      setNotification({
        type: "error",
        message: getErrorMessage(err, "فشلت عملية استعادة الصلاحيات."),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAdmins = useMemo(() => {
    return admins.filter((a) => {
      const matchesSearch =
        searchTerm === "" ||
        a.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.nationalNumber.includes(searchTerm) ||
        a.employeeNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.branchName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.organizationName.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesOrg =
        selectedOrgFilter === "all" ||
        a.organizationName.toLowerCase().includes(selectedOrgFilter.toLowerCase());

      const matchesStatus =
        selectedStatusFilter === "all" ||
        (selectedStatusFilter === "active" && a.isActive) ||
        (selectedStatusFilter === "inactive" && !a.isActive);

      return matchesSearch && matchesOrg && matchesStatus;
    });
  }, [admins, searchTerm, selectedOrgFilter, selectedStatusFilter]);

  return (
    <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      <BentoCard className="rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] mb-2">
            <span className="hw-gold-dot" />
            <span className="text-[11px] font-bold text-[#163D42] dark:text-[#F4F7F7] tracking-wide">
              الإشراف والرقابة المركزية
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
            تكليف وإدارة مدراء الفروع
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1">
            إسناد قيادة فروع الهيئات الحكومية وضبط صلاحيات المدراء.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            title="تحديث البيانات"
            className="hw-pill-btn p-2.5 w-10 h-10 justify-center disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#2C2C2E] dark:text-white ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openSuperAdminTransferModal}
            className="hw-pill-btn hw-gold-badge !px-4 !py-2.5 !rounded-xl hover:opacity-90 transition-opacity"
          >
            <ShieldAlert className="w-4 h-4 text-[#C29B48] dark:text-[#D9B462]" />
            <span>نقل صلاحية المشرف العام</span>
          </button>
          <button
            type="button"
            onClick={openAssignModal}
            className="hw-coral-btn"
          >
            <Plus className="w-4 h-4" />
            <span>تكليف مدير فرع جديد</span>
          </button>
        </div>
      </BentoCard>

      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold backdrop-blur-md border ${
              notification.type === "success"
                ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/25 dark:border-[#20C373]/30"
                : "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/25 dark:border-[#FF5A52]/30"
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 p-1 rounded-full cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard interactive className="hw-gold-accent-line p-6 rounded-xl h-full flex flex-col justify-between border-[#147A77]/25 dark:border-white/[0.08]">
            <div className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 flex items-center gap-2">
              <span className="hw-gold-dot" />
              <span>إجمالي المدراء المكلفين</span>
            </div>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
              <AnimatedCounter value={admins.length} />
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-2">
              مسجلون رسمياً في النظام
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
              المدراء على رأس العمل
            </div>
            <div className="text-2xl font-black text-[#126B58] dark:text-[#20C373] tabular-nums">
              <AnimatedCounter value={admins.filter((a) => a.isActive).length} />
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
              يمارسون الصلاحيات التشغيلية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
              الفروع الحكومية النشطة
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
              <AnimatedCounter value={branches.filter((b) => b.isActive).length} />
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
              عبر كافة الهيئات الحكومية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <div className="text-xs font-medium text-[#456A6D] dark:text-[#8E9B9D] mb-1">
              المواطنون في السجل المركزي
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums">
              <AnimatedCounter value={citizens.length} />
            </div>
            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] mt-1">
              متاحون للتكليف
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-4 rounded-xl flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-[#2C2C2E]/60 dark:text-white/70 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم الوطني، أو الفرع..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="hw-filter-input w-full !pr-10 !pl-4 py-2.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">الهيئة:</span>
            <select
              value={selectedOrgFilter}
              onChange={(e) => setSelectedOrgFilter(e.target.value)}
              className="hw-filter-input text-xs py-2 px-3"
            >
              <option value="all">كافة الهيئات الحكومية</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.name}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { value: "all", label: "الكل" },
              { value: "active", label: "نشط (مكلف)" },
              { value: "inactive", label: "معفى من الإدارة" },
            ].map((statusOpt) => (
              <button
                key={statusOpt.value}
                type="button"
                onClick={() => setSelectedStatusFilter(statusOpt.value)}
                aria-pressed={selectedStatusFilter === statusOpt.value}
                data-active={selectedStatusFilter === statusOpt.value}
                className="hw-pill-btn text-xs py-1.5 px-3"
              >
                {statusOpt.label}
              </button>
            ))}
          </div>
        </div>
      </BentoCard>

      <div className="hw-table-wrap rounded-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#6D898A] dark:text-[#8E9B9D]">
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77] dark:text-[#178A86] mb-3" />
            <p className="text-xs">جاري تحميل سجلات مدراء الفروع...</p>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#6D898A] dark:text-[#8E9B9D]">
            <Shield className="w-12 h-12 text-[#8E8F90]/50 dark:text-[#8E8F90]/40 mb-3" />
            <p className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
              {searchTerm || selectedOrgFilter !== "all" || selectedStatusFilter !== "all"
                ? "لا يوجد مدراء فروع مطابقون للبحث"
                : "لا يوجد مدراء فروع مسجلون حالياً"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr>
                  <th className="py-3.5 px-4 whitespace-nowrap">المدير المكلف</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الرقم الوطني</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الجهة والفرع</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">بيانات الاتصال</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الحالة</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap">الإجراءات والعمليات</th>
                </tr>
              </thead>
              <tbody>
                {filteredAdmins.map((admin) => (
                  <tr key={admin.employeeId}>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7] font-bold flex items-center justify-center text-xs shrink-0 border border-[#E2EAE7] dark:border-white/[0.08]">
                          {admin.fullName ? admin.fullName.charAt(0) : "م"}
                        </div>
                        <div>
                          <div className="font-bold text-[#163D42] dark:text-[#F4F7F7] whitespace-nowrap">
                            {admin.fullName || "مدير فرع"}
                          </div>
                          <div className="text-[10px] text-[#6D898A] dark:text-[#8E8F90] flex items-center gap-1 mt-0.5 whitespace-nowrap">
                            <span>تاريخ التعيين:</span>
                            <span dir="ltr" className="font-mono tabular-nums">
                              {formatDate(admin.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono tabular-nums bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] px-2.5 py-1 rounded-lg text-[#163D42] dark:text-[#F4F7F7] text-[11px] font-semibold">
                        {admin.nationalNumber}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#147A77] dark:text-white shrink-0" />
                          <span>{admin.organizationName}</span>
                        </span>
                        <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D]">
                          {admin.branchName}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5 text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                        {admin.phoneNumber && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#456A6D] dark:text-white opacity-75" />
                            <span dir="ltr" className="tabular-nums">{admin.phoneNumber}</span>
                          </span>
                        )}
                        {admin.email && (
                          <span className="flex items-center gap-1 text-[10px] opacity-85">
                            <Mail className="w-3 h-3 text-[#456A6D] dark:text-white opacity-75" />
                            {admin.email}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {deceasedNationalNumbers.has(admin.nationalNumber) ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F0F5F4] dark:bg-[#212A2D] text-[#456A6D] dark:text-[#8E9B9D] border border-[#E2EAE7] dark:border-white/[0.08]">
                          <XCircle className="w-3 h-3" />
                          متوفى (ملغى تلقائياً)
                        </span>
                      ) : admin.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#126B58]/20 dark:border-[#20C373]/25">
                          <CheckCircle2 className="w-3 h-3" />
                          نشط (مكلف)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#C8433E]/20 dark:border-[#FF5A52]/25">
                          <XCircle className="w-3 h-3" />
                          معفى من الإدارة
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        {deceasedNationalNumbers.has(admin.nationalNumber) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAdmin(admin);
                              setIsDismissConfirmOpen(true);
                            }}
                            className="px-2.5 py-1.5 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52] text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                            title="حذف سجل الفرع وتنظيف الصلاحيات"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>تنظيف السجل</span>
                          </button>
                        ) : admin.isActive ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openTransferModal(admin)}
                              className="hw-pill-btn px-2.5 py-1.5 text-[11px]"
                              title="نقل المدير لفرع آخر"
                            >
                              <Edit3 className="w-3 h-3 text-[#2C2C2E] dark:text-white" />
                              <span>نقل فرع</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAdmin(admin);
                                setIsRelieveConfirmOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[#C29B48]/10 dark:bg-[#D9B462]/12 hover:bg-[#C29B48]/20 dark:hover:bg-[#D9B462]/20 border border-[#C29B48]/25 dark:border-[#D9B462]/25 text-[#9A762D] dark:text-[#D9B462] text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="إعفاء من منصب الإدارة فقط مع بقاء دور الموظف"
                            >
                              <UserX className="w-3 h-3" />
                              <span>إعفاء</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAdmin(admin);
                                setIsDismissConfirmOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52] text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="فصل نهائي: سحب صلاحيتي المدير والموظف وحذف سجل الفرع"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>فصل نهائي</span>
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRestoreAdmin(admin)}
                              disabled={submitting}
                              className="px-2.5 py-1.5 rounded-full bg-[#126B58]/10 dark:bg-[#20C373]/12 hover:bg-[#126B58]/20 dark:hover:bg-[#20C373]/20 border border-[#126B58]/25 dark:border-[#20C373]/30 text-[#126B58] dark:text-[#20C373] text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              title="إعادة التكليف كمدير لنفس الفرع"
                            >
                              <UserCheck className="w-3 h-3" />
                              <span>إعادة تكليف</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openTransferModal(admin)}
                              className="hw-pill-btn px-2.5 py-1.5 text-[11px]"
                              title="إعادة تعيين ونقل لفرع آخر"
                            >
                              <Edit3 className="w-3 h-3 text-[#2C2C2E] dark:text-white" />
                              <span>تعيين بفرع آخر</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAdmin(admin);
                                setIsDismissConfirmOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 hover:bg-[#C8433E]/20 dark:hover:bg-[#FF5A52]/20 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52] text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="فصل نهائي: سحب صلاحيتي المدير والموظف وحذف سجل الفرع"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>فصل نهائي</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isAssignModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between bg-[#F0F5F4]/80 dark:bg-[#212A2D]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] rounded-lg">
                    <ShieldCheck className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      تكليف مدير فرع جديد
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                      إسناد إدارة أحد الفروع لمواطن مسجل في السجل المدني
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeAssignModal}
                  className="text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer p-1.5 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAssignAdmin} autoComplete="off" className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الهيئة الحكومية *
                  </label>
                  <select
                    required
                    value={selectedOrgForAssign}
                    onChange={(e) => setSelectedOrgForAssign(e.target.value)}
                    className="hw-filter-input w-full text-xs p-2.5"
                  >
                    <option value="">اختر الهيئة الحكومية...</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الفرع *
                  </label>
                  {!selectedOrgForAssign ? (
                    <div className="p-3 hw-glass-subtle text-[#6D898A] dark:text-[#8E9B9D] text-xs rounded-xl">
                      اختر الهيئة الحكومية أولاً.
                    </div>
                  ) : assignableBranches.length === 0 ? (
                    <div className="p-3 bg-[#C29B48]/10 dark:bg-[#D9B462]/12 text-[#9A762D] dark:text-[#D9B462] text-xs rounded-xl border border-[#C29B48]/25 dark:border-[#D9B462]/25">
                      لا توجد فروع نشطة متاحة لهذه الهيئة.
                    </div>
                  ) : (
                    <select
                      required
                      value={assignForm.branchId}
                      onChange={(e) =>
                        setAssignForm((prev) => ({ ...prev, branchId: e.target.value }))
                      }
                      className="hw-filter-input w-full text-xs p-2.5"
                    >
                      <option value="">اختر الفرع...</option>
                      {assignableBranches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.branchName} - {branch.governorate} ({branch.district})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الرقم الوطني للمواطن *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="مثال: 01011135650"
                      value={assignForm.nationalNumber}
                      onChange={(e) =>
                        setAssignForm((prev) => ({ ...prev, nationalNumber: e.target.value }))
                      }
                      className="hw-filter-input w-full text-xs p-2.5 !pr-9 font-mono"
                    />
                    <CreditCard className="w-4 h-4 text-[#6D898A] dark:text-white/75 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-1 block">
                    يجب أن يكون المواطن مسجلاً في السجل المدني ويمتلك حساب مستخدم نشط.
                  </span>

                  {matchedCitizen && !matchedAdmin && (
                    <div
                      className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        matchedCitizen.personStatus === "متوفى"
                          ? "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border-[#C8433E]/25 dark:border-[#FF5A52]/30"
                          : "bg-[#126B58]/10 dark:bg-[#20C373]/12 border-[#126B58]/25 dark:border-[#20C373]/30"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {matchedCitizen.personStatus === "متوفى" ? (
                          <AlertCircle className="w-4 h-4 text-[#C8433E] dark:text-[#FF5A52] shrink-0" />
                        ) : matchedCitizen.photoUrl ? (
                          <img
                            src={filesService.getFullUrl(matchedCitizen.photoUrl)}
                            alt={matchedCitizen.fullName}
                            className="w-9 h-9 rounded-full object-cover border border-[#126B58]/30 dark:border-[#20C373]/30 shrink-0"
                          />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#126B58] dark:text-[#20C373] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold truncate ${
                              matchedCitizen.personStatus === "متوفى"
                                ? "text-[#C8433E] dark:text-[#FF5A52]"
                                : "text-[#126B58] dark:text-[#20C373]"
                            }`}
                          >
                            {matchedCitizen.fullName}
                          </div>
                          <div
                            className={`text-[10px] ${
                              matchedCitizen.personStatus === "متوفى"
                                ? "text-[#C8433E]/85 dark:text-[#FF5A52]/85"
                                : "text-[#126B58]/85 dark:text-[#20C373]/85"
                            }`}
                          >
                            {matchedCitizen.personStatus === "متوفى" ? (
                              "مسجل كمتوفى في السجل المدني — لا يمكن تكليفه كمدير"
                            ) : (
                              <>
                                {matchedCitizen.governorate}
                                {matchedCitizen.district && matchedCitizen.district !== "غير محدد"
                                  ? ` (${matchedCitizen.district})`
                                  : ""}{" "}
                                • {matchedCitizen.gender}
                                {matchedCitizen.dateOfBirth
                                  ? ` • الميلاد: ${formatDate(matchedCitizen.dateOfBirth)}`
                                  : ""}
                                {matchedCitizen.bloodGroup ? ` • ${matchedCitizen.bloodGroup}` : ""}
                                {matchedCitizen.maritalStatus ? ` • ${matchedCitizen.maritalStatus}` : ""}
                                {matchedCitizen.accountStatus
                                  ? ` • الحساب: ${
                                      matchedCitizen.accountStatus === "Active"
                                        ? "مفعل"
                                        : matchedCitizen.accountStatus
                                    }`
                                  : ""}
                                {matchedCitizen.personStatus ? ` • ${matchedCitizen.personStatus}` : ""}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold shrink-0 ${
                          matchedCitizen.personStatus === "متوفى"
                            ? "bg-[#C8433E]/15 dark:bg-[#FF5A52]/18 text-[#C8433E] dark:text-[#FF5A52]"
                            : "bg-[#126B58]/15 dark:bg-[#20C373]/18 text-[#126B58] dark:text-[#20C373]"
                        }`}
                      >
                        {matchedCitizen.personStatus === "متوفى" ? "متوفى" : "سجل موثق"}
                      </span>
                    </div>
                  )}

                  {matchedAdmin && (
                    <div
                      className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between ${
                        matchedAdmin.isActive
                          ? "bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border-[#C29B48]/25 dark:border-[#D9B462]/25 text-[#9A762D] dark:text-[#D9B462]"
                          : "bg-sky-500/10 border-sky-500/25 text-sky-900 dark:text-sky-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 shrink-0" />
                        <div>
                          <div className="text-xs font-bold">
                            {matchedAdmin.fullName} (
                            {matchedAdmin.isActive ? "مدير مكلف حالياً" : "مدير معفى من الإدارة"}
                            )
                          </div>
                          <div className="text-[10px] opacity-80">
                            الفرع المسجل له: {matchedAdmin.branchName} -{" "}
                            {matchedAdmin.organizationName}
                            {!matchedAdmin.isActive &&
                              " • سيتم إعادة تكليفه للفرع الجديد."}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          matchedAdmin.isActive
                            ? "bg-[#C29B48]/15 dark:bg-[#D9B462]/18 text-[#9A762D] dark:text-[#D9B462]"
                            : "bg-sky-500/15 text-sky-800 dark:text-sky-200"
                        }`}
                      >
                        {matchedAdmin.isActive ? "نشط" : "إعادة تعيين"}
                      </span>
                    </div>
                  )}

                  {assignError && (
                    <div className="mt-3 p-3.5 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="flex-1 leading-relaxed font-semibold">{assignError}</span>
                      <button
                        type="button"
                        onClick={() => setAssignError(null)}
                        className="text-[#C8433E] dark:text-[#FF5A52] hover:opacity-80 cursor-pointer p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeAssignModal}
                    className="hw-dialog-cancel-btn px-4 py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !assignForm.branchId ||
                      !assignForm.nationalNumber ||
                      matchedCitizen?.personStatus === "متوفى"
                    }
                    className="hw-coral-btn text-xs"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري التكليف...</span>
                      </>
                    ) : (
                      <span>اعتماد تكليف المدير</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isTransferModalOpen && selectedAdmin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-md max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between bg-[#F0F5F4]/80 dark:bg-[#212A2D]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] rounded-lg">
                    <Edit3 className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      نقل المدير إلى فرع آخر
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                      {selectedAdmin.fullName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeTransferModal}
                  className="text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer p-1.5 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleTransferAdmin} autoComplete="off" className="p-5 space-y-4">
                <div className="hw-glass-subtle p-3.5 rounded-xl text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#6D898A] dark:text-[#8E9B9D]">الفرع الحالي:</span>
                    <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedAdmin.branchName} ({selectedAdmin.organizationName})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#6D898A] dark:text-[#8E9B9D]">الرقم الوطني / الوظيفي:</span>
                    <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedAdmin.nationalNumber} • {selectedAdmin.employeeNumber}
                    </span>
                  </div>
                  {(selectedAdmin.phoneNumber || selectedAdmin.email) && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#6D898A] dark:text-[#8E9B9D]">التواصل:</span>
                      <span className="font-mono text-[#456A6D] dark:text-[#8E9B9D]" dir="ltr">
                        {selectedAdmin.phoneNumber || selectedAdmin.email}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الفرع الجديد *
                  </label>
                  <select
                    required
                    value={transferBranchId}
                    onChange={(e) => setTransferBranchId(e.target.value)}
                    className="hw-filter-input w-full text-xs p-2.5"
                  >
                    {!transferBranchId && (
                      <option value="" disabled>
                        اختر الفرع الجديد...
                      </option>
                    )}
                    {branches
                      .filter((b) => b.isActive)
                      .map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.branchName} - {branch.organizationName || branch.governorate}
                        </option>
                      ))}
                  </select>
                </div>

                {transferError && (
                  <div className="p-3.5 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="flex-1 leading-relaxed font-semibold">{transferError}</span>
                    <button
                      type="button"
                      onClick={() => setTransferError(null)}
                      className="text-[#C8433E] dark:text-[#FF5A52] hover:opacity-80 cursor-pointer p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeTransferModal}
                    className="hw-dialog-cancel-btn px-4 py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !transferBranchId}
                    className="hw-coral-btn text-xs"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري النقل...</span>
                      </>
                    ) : (
                      <span>تأكيد النقل</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isRelieveConfirmOpen && selectedAdmin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-md max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center gap-3 bg-[#F0F5F4]/80 dark:bg-[#212A2D]">
                <div className="p-3 bg-[#C8433E]/12 dark:bg-[#FF5A52]/15 text-[#C8433E] dark:text-[#FF5A52] rounded-lg">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    تأكيد إعفاء مدير الفرع
                  </h3>
                  <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                    سحب الصلاحيات الإدارية عن الفرع
                  </p>
                </div>
              </div>

              <div className="p-5 text-xs text-[#456A6D] dark:text-[#8E9B9D] space-y-3">
                <p>
                  هل أنت متأكد من رغبتك في إعفاء المدير{" "}
                  <strong className="text-[#163D42] dark:text-white">{selectedAdmin.fullName}</strong>{" "}
                  من إدارة فرع{" "}
                  <strong className="text-[#163D42] dark:text-white">{selectedAdmin.branchName}</strong>؟
                </p>
                <div className="p-3 bg-[#C29B48]/10 dark:bg-[#D9B462]/12 rounded-xl border border-[#C29B48]/25 dark:border-[#D9B462]/25 text-[#9A762D] dark:text-[#D9B462] text-[11px] leading-relaxed">
                  تُسقط صلاحيات الإدارة فقط، ويظل المستخدم محتفظاً بسجله كموظف ومواطن في النظام.
                </div>
              </div>

              <div className="p-4 bg-[#F0F5F4]/60 dark:bg-[#212A2D]/60 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeRelieveConfirmModal}
                  className="hw-dialog-cancel-btn px-4 py-2 text-xs"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRelieveAdmin}
                  className="px-5 py-2 rounded-xl bg-[#C8433E] hover:bg-[#B03530] dark:bg-[#E54840] dark:hover:bg-[#FF5A52] text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري التنفيذ...</span>
                    </>
                  ) : (
                    <span>تأكيد الإعفاء</span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDismissConfirmOpen && selectedAdmin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-md max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#C8433E]/15 dark:border-[#FF5A52]/15 flex items-center gap-3 bg-[#C8433E]/8 dark:bg-[#FF5A52]/10">
                <div className="p-3 bg-[#C8433E]/15 dark:bg-[#FF5A52]/20 text-[#C8433E] dark:text-[#FF5A52] rounded-lg">
                  <UserMinus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    تأكيد الفصل النهائي للمدير
                  </h3>
                  <p className="text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    إنهاء الخدمة الكامل وحذف الارتباط بالفرع
                  </p>
                </div>
              </div>

              <div className="p-5 text-xs text-[#456A6D] dark:text-[#8E9B9D] space-y-3">
                <p>
                  هل أنت متأكد من الفصل النهائي للمدير{" "}
                  <strong className="text-[#163D42] dark:text-white">{selectedAdmin.fullName}</strong>{" "}
                  من فرع{" "}
                  <strong className="text-[#163D42] dark:text-white">{selectedAdmin.branchName}</strong>؟
                </p>
                <div className="p-3.5 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 rounded-xl border border-[#C8433E]/25 dark:border-[#FF5A52]/30 text-[#C8433E] dark:text-[#FF5A52] text-[11px] leading-relaxed space-y-1">
                  <p className="font-bold">يترتب على هذا الإجراء بشكل فوري:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>إزالة صلاحيتي مدير الفرع والموظف معاً (يبقى الحساب بصفة مواطن فقط).</li>
                    <li>حذف سجل ارتباطه بالفرع نهائياً من النظام.</li>
                    <li>إبطال كافة رموز وجلسات الدخول النشطة فوراً.</li>
                  </ul>
                </div>
              </div>

              <div className="p-4 bg-[#F0F5F4]/60 dark:bg-[#212A2D]/60 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeDismissConfirmModal}
                  disabled={submitting}
                  className="hw-dialog-cancel-btn px-4 py-2 text-xs disabled:opacity-50"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDismissAdmin}
                  className="px-5 py-2 rounded-xl bg-[#C8433E] hover:bg-[#B03530] dark:bg-[#E54840] dark:hover:bg-[#FF5A52] text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري الفصل...</span>
                    </>
                  ) : (
                    <span>تأكيد الفصل النهائي</span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSuperAdminTransferOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center hw-dialog-scrim p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-dialog-surface w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 border-b border-[#C29B48]/25 dark:border-[#D9B462]/20 bg-[#F0F5F4]/80 dark:bg-[#212A2D] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-white dark:bg-[#283336] text-[#C29B48] dark:text-[#D9B462] rounded-lg border border-[#C29B48]/30 dark:border-[#D9B462]/25">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-2">
                      <span>نقل صلاحية المشرف العام</span>
                      <span className="hw-gold-badge">حساس</span>
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                      إجراء أمني عالي الحساسية - خطوتان للتحقق
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeSuperAdminTransferModal}
                  disabled={saTransferSubmitting}
                  className="text-[#2C2C2E] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer p-1.5 rounded-xl disabled:opacity-50 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-5 pt-4 pb-2 flex items-center gap-3 text-xs">
                <div
                  className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl border ${
                    saTransferStep === 1
                      ? "bg-[#F0F5F4] dark:bg-[#212A2D] border-[#147A77]/40 dark:border-[#178A86]/45 text-[#163D42] dark:text-[#F4F7F7] font-bold"
                      : "bg-[#126B58]/10 dark:bg-[#20C373]/12 border-[#126B58]/25 dark:border-[#20C373]/30 text-[#126B58] dark:text-[#20C373] font-semibold"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                      saTransferStep === 1
                        ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white"
                        : "bg-[#126B58] dark:bg-[#20C373] text-white"
                    }`}
                  >
                    {saTransferStep === 1 ? "1" : <Check className="w-3 h-3" />}
                  </span>
                  <span>التحقق من الهوية</span>
                </div>
                <div
                  className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl border ${
                    saTransferStep === 2
                      ? "bg-[#F0F5F4] dark:bg-[#212A2D] border-[#147A77]/40 dark:border-[#178A86]/45 text-[#163D42] dark:text-[#F4F7F7] font-bold"
                      : "bg-[#F0F5F4]/60 dark:bg-[#212A2D]/60 border-[#E2EAE7] dark:border-white/[0.08] text-[#6D898A] dark:text-[#8E9B9D]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                      saTransferStep === 2
                        ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white"
                        : "bg-[#E2EAE7] dark:bg-[#283336] text-[#6D898A] dark:text-[#8E9B9D]"
                    }`}
                  >
                    2
                  </span>
                  <span>تأكيد النقل برمز التحقق</span>
                </div>
              </div>

              {saTransferStep === 1 ? (
                <form
                  onSubmit={handleRequestSuperAdminTransfer}
                  autoComplete="off"
                  className="p-5 space-y-4"
                >
                  <div className="p-3.5 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-1 leading-relaxed">
                      <p className="font-bold">تحذير أمني دائم وغير قابل للتراجع:</p>
                      <p className="text-[11px] opacity-90">
                        نقل صلاحية المشرف العام سيؤدي إلى سحب الصلاحيات من حسابك بشكل دائم ونهائي
                        فور التأكيد، وسيتم تسجيل خروجك مباشرة من النظام.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                      الرقم الوطني للمشرف العام الحالي *
                    </label>
                    <div className="relative">
                      <CreditCard className="w-4 h-4 text-[#6D898A] dark:text-white/75 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={11}
                        required
                        dir="ltr"
                        autoComplete="off"
                        placeholder="أدخل الرقم الوطني الحالي (11 رقماً)"
                        value={saCurrentNationalNumber}
                        onChange={(e) =>
                          setSaCurrentNationalNumber(e.target.value.replace(/\D/g, "").slice(0, 11))
                        }
                        className="hw-filter-input w-full text-xs py-2.5 !pr-9 !pl-4 font-mono text-right"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                      كلمة المرور الحالية *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6D898A] dark:text-white/75 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={saShowPassword ? "text" : "password"}
                        required
                        autoComplete="off"
                        placeholder="أدخل كلمة المرور الحالية"
                        value={saCurrentPassword}
                        onChange={(e) => setSaCurrentPassword(e.target.value)}
                        className="hw-filter-input w-full text-xs py-2.5 !pr-9 !pl-10"
                      />
                      <button
                        type="button"
                        onClick={() => setSaShowPassword((prev) => !prev)}
                        aria-label={saShowPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[#2C2C2E]/70 dark:text-white/75 hover:text-[#2C2C2E] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        {saShowPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-1">
                      سيتم إرسال رمز تحقق أمني مكون من 6 أرقام إلى بريدك الإلكتروني المسجل.
                    </p>
                  </div>

                  {saTransferError && (
                    <div className="p-3 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-start gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="flex-1 font-semibold leading-relaxed">{saTransferError}</span>
                      <button
                        type="button"
                        onClick={() => setSaTransferError(null)}
                        className="text-[#C8433E] dark:text-[#FF5A52] hover:opacity-80 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeSuperAdminTransferModal}
                      disabled={saTransferSubmitting}
                      className="hw-dialog-cancel-btn px-4 py-2 text-xs disabled:opacity-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={
                        saTransferSubmitting ||
                        saCurrentNationalNumber.trim().length !== 11 ||
                        !saCurrentPassword
                      }
                      className="hw-coral-btn text-xs disabled:opacity-60"
                    >
                      {saTransferSubmitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>جاري إرسال رمز التحقق...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>إرسال رمز التحقق</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={handleConfirmSuperAdminTransfer}
                  autoComplete="off"
                  className="p-5 space-y-4"
                >
                  <div className="p-3.5 bg-[#126B58]/10 dark:bg-[#20C373]/12 border border-[#126B58]/25 dark:border-[#20C373]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#126B58] dark:text-[#20C373]">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-1 leading-relaxed">
                      <p className="font-bold">
                        {saOtpSentNotice ||
                          "تم إرسال رمز التحقق الأمني إلى بريدك الإلكتروني المسجل."}
                      </p>
                      <p className="text-[11px] opacity-90">
                        يشترط أن يكون المواطن المستهدف مسجلاً في السجل المدني، يمتلك حساب مستخدم
                        نشطاً، وغير مكلّف حالياً كموظف أو مدير في أي فرع.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                      الرقم الوطني للمشرف العام الجديد *
                    </label>
                    <div className="relative">
                      <CreditCard className="w-4 h-4 text-[#6D898A] dark:text-white/75 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={11}
                        required
                        dir="ltr"
                        autoComplete="off"
                        placeholder="أدخل الرقم الوطني للمشرف العام الجديد (11 رقماً)"
                        value={saTargetNationalNumber}
                        onChange={(e) =>
                          setSaTargetNationalNumber(e.target.value.replace(/\D/g, "").slice(0, 11))
                        }
                        className="hw-filter-input w-full text-xs py-2.5 !pr-9 !pl-4 font-mono text-right"
                      />
                    </div>
                    {matchedTransferTarget && (
                      <div className="mt-2 p-2.5 bg-[#126B58]/10 dark:bg-[#20C373]/12 rounded-xl border border-[#126B58]/25 dark:border-[#20C373]/30 flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {matchedTransferTarget.photoUrl ? (
                            <img
                              src={filesService.getFullUrl(matchedTransferTarget.photoUrl)}
                              alt={matchedTransferTarget.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-[#126B58]/30 dark:border-[#20C373]/30 shrink-0"
                            />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-[#126B58] dark:text-[#20C373] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-[#126B58] dark:text-[#20C373] truncate">
                              {matchedTransferTarget.fullName}
                            </div>
                            <div className="text-[10px] text-[#126B58]/85 dark:text-[#20C373]/85">
                              {matchedTransferTarget.governorate}
                              {matchedTransferTarget.district && matchedTransferTarget.district !== "غير محدد"
                                ? ` (${matchedTransferTarget.district})`
                                : ""}{" "}
                              • {matchedTransferTarget.gender}
                              {matchedTransferTarget.dateOfBirth
                                ? ` • ${formatDate(matchedTransferTarget.dateOfBirth)}`
                                : ""}{" "}
                              {matchedTransferTarget.accountStatus
                                ? `• الحساب: ${
                                    matchedTransferTarget.accountStatus === "Active"
                                      ? "مفعل"
                                      : matchedTransferTarget.accountStatus
                                  } `
                                : ""}
                              • الحالة: {matchedTransferTarget.personStatus}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] bg-[#126B58]/15 dark:bg-[#20C373]/18 text-[#126B58] dark:text-[#20C373] px-2 py-0.5 rounded font-bold shrink-0">
                          مسجل
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                      رمز التحقق الأمني (6 أرقام) *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#6D898A] dark:text-white/75 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        dir="ltr"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        value={saOtpCode}
                        onChange={(e) =>
                          setSaOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        className="hw-filter-input w-full text-sm py-2.5 !px-9 font-mono tracking-[0.35em] text-center font-bold"
                      />
                    </div>
                  </div>

                  {saTransferError && (
                    <div className="p-3 bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/30 rounded-xl flex items-start gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="flex-1 font-semibold leading-relaxed">{saTransferError}</span>
                      <button
                        type="button"
                        onClick={() => setSaTransferError(null)}
                        className="text-[#C8433E] dark:text-[#FF5A52] hover:opacity-80 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSaTransferStep(1);
                        setSaTransferError(null);
                        setSaCurrentPassword("");
                        setSaShowPassword(false);
                      }}
                      disabled={saTransferSubmitting}
                      className="hw-pill-btn px-3.5 py-2 text-xs disabled:opacity-50"
                    >
                      العودة للخطوة السابقة
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={closeSuperAdminTransferModal}
                        disabled={saTransferSubmitting}
                        className="hw-dialog-cancel-btn px-4 py-2 text-xs disabled:opacity-50"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={
                          saTransferSubmitting ||
                          saTargetNationalNumber.trim().length !== 11 ||
                          saOtpCode.trim().length !== 6
                        }
                        className="px-5 py-2 rounded-xl bg-[#C8433E] hover:bg-[#B03530] dark:bg-[#E54840] dark:hover:bg-[#FF5A52] text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {saTransferSubmitting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>جاري نقل الصلاحية...</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>تأكيد النقل وتسجيل الخروج</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
