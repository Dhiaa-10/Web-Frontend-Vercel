"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Edit3,
  UserX,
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
  Building,
  Shield,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { adminService, CitizenLookup } from "@/lib/api/adminService";
import {
  Organization,
  OrganizationBranch,
  OrganizationAdmin,
  AssignAdminDto,
} from "@/types/admin";
import { useNotification } from "@/context/NotificationContext";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";

const EMPTY_ASSIGN_FORM: AssignAdminDto = {
  nationalNumber: "",
  branchId: "",
};

export default function OrganizationAdminsPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { toast } = useNotification();
  const [admins, setAdmins] = useState<OrganizationAdmin[]>([]);
  const [branches, setBranches] = useState<OrganizationBranch[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [citizens, setCitizens] = useState<CitizenLookup[]>([]);
  const [loading, setLoading] = useState(true);

  // In-modal error states
  const [assignError, setAssignError] = useState<string | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");

  // Notifications
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modal States
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isRelieveConfirmOpen, setIsRelieveConfirmOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<OrganizationAdmin | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Assign Form
  const [selectedOrgForAssign, setSelectedOrgForAssign] = useState<string>("");
  const [assignForm, setAssignForm] = useState<AssignAdminDto>({ ...EMPTY_ASSIGN_FORM });

  // Transfer Branch Form
  const [transferBranchId, setTransferBranchId] = useState<string>("");

  // SuperAdmin Transfer 2-Step Modal State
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
    setTransferBranchId(admin.branchId);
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

  const loadData = async () => {
    setLoading(true);
    try {
      const [adminsRes, branchesRes, orgsRes, citizensRes] = await Promise.all([
        adminService.getAdmins(),
        adminService.getBranches(),
        adminService.getOrganizations(),
        adminService.getCitizens(),
      ]);

      setAdmins(adminsRes);
      setBranches(branchesRes);
      setOrganizations(orgsRes.items);
      setCitizens(citizensRes);
    } catch (err: any) {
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

  // Update branch options when org changes in assign modal
  const assignableBranches = useMemo(() => {
    if (!selectedOrgForAssign) return [];
    return branches.filter(
      (b) => b.organizationId === selectedOrgForAssign && b.isActive
    );
  }, [branches, selectedOrgForAssign]);

  // Reset branchId whenever selected organization changes
  useEffect(() => {
    setAssignForm((prev) => ({ ...prev, branchId: "" }));
  }, [selectedOrgForAssign]);

  // Citizen lookup preview for SuperAdmin Transfer Step 2
  const matchedTransferTarget = useMemo(() => {
    const trimmed = saTargetNationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [saTargetNationalNumber, citizens]);

  // Step 1: Request SuperAdmin Transfer OTP
  const handleRequestSuperAdminTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const natNum = saCurrentNationalNumber.trim();
    if (natNum.length !== 11) {
      setSaTransferError("يجب إدخال الرقم الوطني للسوبر أدمن الحالي المكون من 11 رقماً.");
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
    } catch (err: any) {
      const msg = err?.message || "فشل التحقق من البيانات أو إرسال رمز التحقق الأمني.";
      setSaTransferError(msg);
      toast.error(msg);
    } finally {
      setSaTransferSubmitting(false);
    }
  };

  // Step 2: Confirm SuperAdmin Transfer & Immediately Logout
  const handleConfirmSuperAdminTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNat = saTargetNationalNumber.trim();
    const otp = saOtpCode.trim();

    if (targetNat.length !== 11) {
      setSaTransferError("يجب إدخال الرقم الوطني للسوبر أدمن الجديد المكون من 11 رقماً.");
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setSaTransferError("يجب إدخال رمز التحقق (OTP) المكون من 6 أرقام بالضبط.");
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
        "تم نقل صلاحية السوبر أدمن بنجاح. تم إنهاء صلاحياتك السيادية وسيتم تسجيل خروجك الآن."
      );
      logout();
      router.replace("/login");
    } catch (err: any) {
      const msg = err?.message || "فشلت عملية تأكيد نقل صلاحية السوبر أدمن.";
      setSaTransferError(msg);
      toast.error(msg);
    } finally {
      setSaTransferSubmitting(false);
    }
  };

  // Citizen hint for assign form
  const matchedCitizen = useMemo(() => {
    const trimmed = assignForm.nationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [assignForm.nationalNumber, citizens]);

  // Existing admin lookup for assign form (detect if citizen was previously an admin or is relieved)
  const matchedAdmin = useMemo(() => {
    const trimmed = assignForm.nationalNumber.trim();
    if (trimmed.length < 5) return null;
    return admins.find((a) => a.nationalNumber === trimmed) || null;
  }, [assignForm.nationalNumber, admins]);

  // Handle Assign Admin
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
        ? `تمت إعادة تعيين وتكليف المدير ${matchedAdmin.fullName} بنجاح للفرع المختار.`
        : `تم تكليف المدير بنجاح ومنحه صلاحيات الإدارة للفرع.`;

      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeAssignModal();
      await loadData();
    } catch (err: any) {
      const msg = err?.message || "فشلت عملية تكليف المدير في الخادم.";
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

  // Handle Transfer Branch (or transfer + restore if relieved)
  const handleTransferAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmin || !transferBranchId) return;

    setSubmitting(true);
    setTransferError(null);
    try {
      await adminService.updateAdmin(selectedAdmin.employeeId, {
        branchId: transferBranchId,
      });

      // If the admin was relieved, also reactivate their admin role in the new branch
      if (!selectedAdmin.isActive) {
        await adminService.restoreAdmin(selectedAdmin.employeeId);
      }

      const successMsg = !selectedAdmin.isActive
        ? `تمت إعادة تعيين وتكليف المدير ${selectedAdmin.fullName} في الفرع الجديد بنجاح.`
        : `تم نقل المدير ${selectedAdmin.fullName} إلى الفرع الجديد بنجاح.`;

      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeTransferModal();
      await loadData();
    } catch (err: any) {
      const msg = err?.message || "فشلت عملية نقل المدير.";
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

  // Handle Relieve Admin
  const handleRelieveAdmin = async () => {
    if (!selectedAdmin) return;

    setSubmitting(true);
    try {
      await adminService.removeAdmin(selectedAdmin.employeeId);
      setNotification({
        type: "success",
        message: `تم إعفاء ${selectedAdmin.fullName} من إدارة الفرع بنجاح. يمكنك إعادة تعيينه أو تكليفه لاحقاً في أي وقت.`,
      });
      setIsRelieveConfirmOpen(false);
      setSelectedAdmin(null);
      await loadData();
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "فشلت عملية إعفاء المدير.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Restore Admin
  const handleRestoreAdmin = async (admin: OrganizationAdmin) => {
    setSubmitting(true);
    try {
      await adminService.restoreAdmin(admin.employeeId);
      setNotification({
        type: "success",
        message: `تمت استعادة صلاحيات الإدارة وإعادة تكليف المدير ${admin.fullName} لفرع (${admin.branchName}) بنجاح.`,
      });
      await loadData();
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err?.message || "فشلت عملية استعادة الصلاحيات.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Admins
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
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-bold text-[#052F31] uppercase tracking-wider">
              الإشراف والرقابة السيادية
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31]">
            تكليف وإدارة مدراء الفروع
          </h1>
          <p className="text-sm text-[#41484d] mt-1">
            إسناد قيادة فروع الهيئات الحكومية (الأحوال المدنية، الجوازات، المرور، المستشفيات) وضبط صلاحياتهم.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={loadData}
            disabled={loading}
            title="تحديث البيانات"
            className="p-2.5 bg-white text-[#052F31] border border-slate-300 rounded-xl hover:bg-slate-50 transition-all shadow-xs cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#0C4A4E] ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={openSuperAdminTransferModal}
            className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4 text-amber-700" />
            <span>نقل صلاحية السوبر أدمن</span>
          </button>
          <button
            onClick={openAssignModal}
            className="px-4 py-2.5 bg-[#0C4A4E] hover:bg-[#052F31] text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تكليف مدير فرع جديد</span>
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">إجمالي المدراء المكلفين</div>
            <div className="text-2xl font-black text-[#052F31]">{admins.length}</div>
            <div className="text-[11px] text-slate-400 mt-1">مسجلين رسمياً في النظام</div>
          </div>
          <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">المدراء على رأس العمل</div>
            <div className="text-2xl font-black text-emerald-600">
              {admins.filter((a) => a.isActive).length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">يمارسون الصلاحيات التشغيلية</div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">الفروع الحكومية النشطة</div>
            <div className="text-2xl font-black text-[#052F31]">
              {branches.filter((b) => b.isActive).length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">عبر كافة الهيئات السيادية</div>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl">
            <Building className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">المواطنين في السجل المركزي</div>
            <div className="text-2xl font-black text-[#052F31]">{citizens.length}</div>
            <div className="text-[11px] text-slate-400 mt-1">متاحين للترقية والتكليف</div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded-xl">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم الوطني، أو الفرع..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pr-10 pl-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0C4A4E] focus:border-transparent transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Org Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">الهيئة:</span>
            <select
              value={selectedOrgFilter}
              onChange={(e) => setSelectedOrgFilter(e.target.value)}
              className="text-xs py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden text-slate-700"
            >
              <option value="all">كافة الهيئات السيادية</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.name}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">الحالة:</span>
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="text-xs py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden text-slate-700"
            >
              <option value="all">الكل</option>
              <option value="active">نشط (مكلف)</option>
              <option value="inactive">معفى من الإدارة</option>
            </select>
          </div>
        </div>
      </div>

      {/* Admins Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#0C4A4E] mb-3" />
            <p className="text-xs">جاري جلب سجلات مدراء الفروع من الخادم المركزي...</p>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Shield className="w-12 h-12 text-slate-300 mb-3" />
            <p className="text-sm font-bold text-slate-600">لا يوجد مدراء فروع مطابقين للبحث</p>
            <p className="text-xs text-slate-400 mt-1">
              {searchTerm || selectedOrgFilter !== "all" || selectedStatusFilter !== "all"
                ? "جرب تعديل خيارات البحث أو التصفية"
                : "يمكنك تكليف مدير فرع جديد بالنقر على زر التكليف أعلاه"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-[#052F31] border-b border-slate-200 font-bold">
                <tr>
                  <th className="py-3.5 px-4 whitespace-nowrap">المدير المكلف</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الرقم الوطني</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الجهة والفرع</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">بيانات الاتصال</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">الحالة</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap">الإجراءات والعمليات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAdmins.map((admin) => (
                  <tr key={admin.employeeId} className="hover:bg-slate-50/70 transition-colors">
                    {/* Admin Name & Avatar */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#052F31]/10 text-[#052F31] font-bold flex items-center justify-center text-xs shrink-0">
                          {admin.fullName ? admin.fullName.charAt(0) : "م"}
                        </div>
                        <div>
                          <div className="font-bold text-[#052F31] whitespace-nowrap">{admin.fullName || "مدير فرع"}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                            <span>تاريخ التعيين:</span>
                            <span dir="ltr" className="font-mono">
                              {formatDate(admin.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* National Number */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono bg-slate-100 px-2 py-1 rounded text-slate-700 text-[11px] font-semibold">
                        {admin.nationalNumber}
                      </span>
                    </td>

                    {/* Org & Branch */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-800 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-[#0C4A4E] shrink-0" />
                          <span>{admin.organizationName}</span>
                        </span>
                        <span className="text-[11px] text-slate-500">{admin.branchName}</span>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5 text-[11px] text-slate-500">
                        {admin.phoneNumber && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5 text-slate-400" />
                            <span dir="ltr">{admin.phoneNumber}</span>
                          </span>
                        )}
                        {admin.email && (
                          <span className="flex items-center gap-1 text-[10px] text-slate-400">
                            <Mail className="w-2.5 h-2.5 text-slate-400" />
                            {admin.email}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {admin.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          نشط (مكلف)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          معفى من الإدارة
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        {admin.isActive ? (
                          <>
                            <button
                              onClick={() => openTransferModal(admin)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="نقل المدير لفرع آخر"
                            >
                              <Edit3 className="w-3 h-3 text-[#0C4A4E]" />
                              <span>نقل فرع</span>
                            </button>
                            <button
                              onClick={() => {
                                setSelectedAdmin(admin);
                                setIsRelieveConfirmOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="إعفاء من منصب الإدارة"
                            >
                              <UserX className="w-3 h-3 text-rose-600" />
                              <span>إعفاء</span>
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleRestoreAdmin(admin)}
                              disabled={submitting}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="إعادة التكليف كمدير لنفس الفرع"
                            >
                              <UserCheck className="w-3 h-3 text-emerald-600" />
                              <span>إعادة تكليف</span>
                            </button>
                            <button
                              onClick={() => openTransferModal(admin)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                              title="إعادة تعيين ونقل لفرع آخر"
                            >
                              <Edit3 className="w-3 h-3 text-[#0C4A4E]" />
                              <span>تعيين بفرع آخر</span>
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

      {/* Modal: Assign New Branch Admin */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-[#052F31]/10 text-[#052F31] rounded-lg">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#052F31]">تكليف مدير فرع جديد</h3>
                  <p className="text-xs text-slate-500">إسناد إدارة أحد الفروع لمواطن مسجل في السجل المدني</p>
                </div>
              </div>
              <button
                onClick={closeAssignModal}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignAdmin} autoComplete="off" className="p-5 space-y-4">
              {/* Select Organization */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  1. الهيئة الحكومية التابع لها الفرع
                </label>
                <select
                  required
                  value={selectedOrgForAssign}
                  onChange={(e) => setSelectedOrgForAssign(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden"
                >
                  <option value="">اختر الهيئة الحكومية...</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Branch */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  2. الفرع المطلوب إسناد إدارته
                </label>
                {!selectedOrgForAssign ? (
                  <div className="p-3 bg-slate-50 text-slate-500 text-xs rounded-xl border border-slate-200">
                    اختر الهيئة الحكومية أولاً لعرض الفروع النشطة المتاحة.
                  </div>
                ) : assignableBranches.length === 0 ? (
                  <div className="p-3 bg-amber-50 text-amber-800 text-xs rounded-xl border border-amber-200">
                    لا توجد فروع نشطة متاحة لهذه الهيئة. يرجى إنشاء فرع أولاً من صفحة الهيئات.
                  </div>
                ) : (
                  <select
                    required
                    value={assignForm.branchId}
                    onChange={(e) =>
                      setAssignForm((prev) => ({ ...prev, branchId: e.target.value }))
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden"
                  >
                    <option value="">اختر الفرع...</option>
                    {assignableBranches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.branchName} — {branch.governorate} ({branch.district})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Citizen National Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  3. الرقم الوطني للمواطن المرشح للإدارة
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
                    className="w-full text-xs p-2.5 pr-8 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden font-mono"
                  />
                  <CreditCard className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  يجب أن يكون المواطن مسجلاً في السجل المدني ويمتلك حساب مستخدم نشط.
                </span>

                {/* Live Lookup Match Banner: Citizen */}
                {matchedCitizen && !matchedAdmin && (
                  <div className="mt-2.5 p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <div>
                        <div className="text-xs font-bold text-emerald-800">
                          {matchedCitizen.fullName}
                        </div>
                        <div className="text-[10px] text-emerald-600">
                          {matchedCitizen.governorate} • {matchedCitizen.gender} • مسجل في السجل المركزي
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                      سجل موثق
                    </span>
                  </div>
                )}

                {/* Match Banner: Prior or Relieved Admin */}
                {matchedAdmin && (
                  <div
                    className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between ${
                      matchedAdmin.isActive
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : "bg-blue-50 border-blue-200 text-blue-900"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <UserCheck
                        className={`w-4 h-4 ${
                          matchedAdmin.isActive ? "text-amber-600" : "text-blue-600"
                        }`}
                      />
                      <div>
                        <div className="text-xs font-bold">
                          {matchedAdmin.fullName} (
                          {matchedAdmin.isActive ? "مدير مكلف حالياً" : "مدير معفى من الإدارة"}
                          )
                        </div>
                        <div className="text-[10px] opacity-80">
                          الفرع المسجل له: {matchedAdmin.branchName} —{" "}
                          {matchedAdmin.organizationName}
                          {!matchedAdmin.isActive &&
                            " • سيتم إعادة تعيينه وترقيته للفرع الجديد فوراً."}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        matchedAdmin.isActive
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {matchedAdmin.isActive ? "نشط" : "إعادة تعيين"}
                    </span>
                  </div>
                )}
                {/* In-Modal Error Alert Banner */}
                {assignError && (
                  <div className="mt-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="flex-1 leading-relaxed font-semibold">{assignError}</span>
                    <button
                      type="button"
                      onClick={() => setAssignError(null)}
                      className="text-rose-400 hover:text-rose-700 cursor-pointer p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeAssignModal}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !assignForm.branchId || !assignForm.nationalNumber}
                  className="px-5 py-2 bg-[#0C4A4E] hover:bg-[#052F31] text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
          </div>
        </div>
      )}

      {/* Modal: Transfer Branch */}
      {isTransferModalOpen && selectedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-[#052F31]/10 text-[#052F31] rounded-lg">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#052F31]">نقل المدير إلى فرع آخر</h3>
                  <p className="text-xs text-slate-500">{selectedAdmin.fullName}</p>
                </div>
              </div>
              <button
                onClick={closeTransferModal}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTransferAdmin} autoComplete="off" className="p-5 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1">
                <div className="text-slate-500">الفرع الحالي:</div>
                <div className="font-bold text-[#052F31]">{selectedAdmin.branchName} ({selectedAdmin.organizationName})</div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  اختر الفرع الجديد المطلوب نقل المدير إليه:
                </label>
                <select
                  value={transferBranchId}
                  onChange={(e) => setTransferBranchId(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden"
                >
                  {branches
                    .filter((b) => b.isActive)
                    .map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.branchName} — {branch.organizationName || branch.governorate}
                      </option>
                    ))}
                </select>
              </div>

              {/* In-Modal Error Alert Banner */}
              {transferError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="flex-1 leading-relaxed font-semibold">{transferError}</span>
                  <button
                    type="button"
                    onClick={() => setTransferError(null)}
                    className="text-rose-400 hover:text-rose-700 cursor-pointer p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeTransferModal}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !transferBranchId}
                  className="px-5 py-2 bg-[#0C4A4E] hover:bg-[#052F31] text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
          </div>
        </div>
      )}

      {/* Confirmation Modal: Relieve Admin */}
      {isRelieveConfirmOpen && selectedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center gap-3">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">تأكيد إعفاء مدير الفرع</h3>
                <p className="text-xs text-slate-500">سحب الصلاحيات الإدارية عن الفرع</p>
              </div>
            </div>

            <div className="p-5 text-xs text-slate-600 space-y-3">
              <p>
                هل أنت متأكد من رغبتك في إعفاء المدير <strong className="text-slate-900">{selectedAdmin.fullName}</strong> من إدارة فرع <strong className="text-slate-900">{selectedAdmin.branchName}</strong>؟
              </p>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
                ملاحظة: سيتم إسقاط صلاحيات الإدارة (Admin) فقط، وسيظل المستخدم محتفظاً بسجله كموظف اعتيادي ومواطن في النظام. يمكن إعادة تكليفه لاحقاً في أي وقت.
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeRelieveConfirmModal}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleRelieveAdmin}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
          </div>
        </div>
      )}

      {/* High-Security 2-Step Modal: Transfer SuperAdmin Privileges */}
      {isSuperAdminTransferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-rose-100 bg-gradient-to-l from-amber-50/70 via-white to-rose-50/60 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl border border-rose-200">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#052F31]">
                    نقل صلاحية السوبر أدمن
                  </h3>
                  <p className="text-xs text-slate-500">
                    إجراء أمني سيادي عالي الحساسية — خطوتان للتحقق
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSuperAdminTransferModal}
                disabled={saTransferSubmitting}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Indicator */}
            <div className="px-5 pt-4 pb-2 flex items-center gap-3 text-xs">
              <div
                className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl border ${
                  saTransferStep === 1
                    ? "bg-[#052F31]/5 border-[#0C4A4E]/40 text-[#052F31] font-bold"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                    saTransferStep === 1
                      ? "bg-[#0C4A4E] text-white"
                      : "bg-emerald-600 text-white"
                  }`}
                >
                  {saTransferStep === 1 ? "1" : "✓"}
                </span>
                <span>1. التحقق من الهوية</span>
              </div>
              <div
                className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl border ${
                  saTransferStep === 2
                    ? "bg-[#052F31]/5 border-[#0C4A4E]/40 text-[#052F31] font-bold"
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                    saTransferStep === 2
                      ? "bg-[#0C4A4E] text-white"
                      : "bg-slate-200 text-slate-500"
                  }`}
                >
                  2
                </span>
                <span>2. تأكيد النقل برمز OTP</span>
              </div>
            </div>

            {saTransferStep === 1 ? (
              <form
                onSubmit={handleRequestSuperAdminTransfer}
                autoComplete="off"
                className="p-5 space-y-4"
              >
                {/* Permanent Revocation Warning */}
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <p className="font-bold">تحذير أمني دائم وغير قابل للتراجع:</p>
                    <p className="text-[11px] text-rose-800">
                      نقل صلاحية المشرف العام (SuperAdmin) سيؤدي إلى سحب صلاحيات السوبر أدمن من
                      حسابك بشكل دائم ونهائي فور التأكيد، وسيتم تسجيل خروجك مباشرة من النظام.
                    </p>
                  </div>
                </div>

                {/* Current SuperAdmin National Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الرقم الوطني للسوبر أدمن الحالي *
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full text-xs py-2.5 pr-9 pl-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden font-mono text-right"
                    />
                  </div>
                </div>

                {/* Current Password with Show/Hide Toggle */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    كلمة المرور الحالية *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={saShowPassword ? "text" : "password"}
                      required
                      autoComplete="off"
                      placeholder="أدخل كلمة المرور الحالية لتأكيد هويتك"
                      value={saCurrentPassword}
                      onChange={(e) => setSaCurrentPassword(e.target.value)}
                      className="w-full text-xs py-2.5 pr-9 pl-10 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setSaShowPassword((prev) => !prev)}
                      aria-label={saShowPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    >
                      {saShowPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    سيتم إرسال رمز تحقق أمني (OTP) مكون من 6 أرقام إلى بريدك الإلكتروني المسجل.
                  </p>
                </div>

                {/* Error Alert */}
                {saTransferError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="flex-1 font-semibold leading-relaxed">{saTransferError}</span>
                    <button
                      type="button"
                      onClick={() => setSaTransferError(null)}
                      className="text-rose-400 hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeSuperAdminTransferModal}
                    disabled={saTransferSubmitting}
                    className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer disabled:opacity-50"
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
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {saTransferSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري إرسال رمز التحقق...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>إرسال رمز التحقق (OTP)</span>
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
                {/* OTP Dispatched Notice */}
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 leading-relaxed">
                    <p className="font-bold">
                      {saOtpSentNotice ||
                        "تم إرسال رمز التحقق الأمني إلى بريدك الإلكتروني المسجل."}
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      يشترط أن يكون المواطن المستهدف مسجلاً في السجل المدني، يمتلك حساب مستخدم
                      نشطاً، وغير مكلّف حالياً كموظف أو مدير في أي فرع.
                    </p>
                  </div>
                </div>

                {/* Target New SuperAdmin National Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الرقم الوطني للسوبر أدمن الجديد *
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full text-xs py-2.5 pr-9 pl-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden font-mono text-right"
                    />
                  </div>
                  {matchedTransferTarget && (
                    <div className="mt-2 p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <div className="font-bold text-emerald-900">
                            {matchedTransferTarget.fullName}
                          </div>
                          <div className="text-[10px] text-emerald-700">
                            {matchedTransferTarget.governorate} • الحالة:{" "}
                            {matchedTransferTarget.personStatus}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                        مسجل
                      </span>
                    </div>
                  )}
                </div>

                {/* 6-digit OTP Code */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رمز التحقق الأمني (OTP — 6 أرقام) *
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full text-sm py-2.5 px-9 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#0C4A4E] focus:outline-hidden font-mono tracking-[0.35em] text-center font-bold"
                    />
                  </div>
                </div>

                {/* Error Alert */}
                {saTransferError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span className="flex-1 font-semibold leading-relaxed">{saTransferError}</span>
                    <button
                      type="button"
                      onClick={() => setSaTransferError(null)}
                      className="text-rose-400 hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSaTransferStep(1);
                      setSaTransferError(null);
                      setSaCurrentPassword("");
                      setSaShowPassword(false);
                    }}
                    disabled={saTransferSubmitting}
                    className="px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                  >
                    العودة للخطوة السابقة
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closeSuperAdminTransferModal}
                      disabled={saTransferSubmitting}
                      className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer disabled:opacity-50"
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
                      className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
          </div>
        </div>
      )}
    </div>
  );
}
