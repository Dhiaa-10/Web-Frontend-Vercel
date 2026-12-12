"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  Edit2,
  Trash2,
  RotateCcw,
  MapPin,
  RefreshCw,
  X,
  Loader2,
  AlertCircle,
  Building,
  User,
  UserCheck,
  Layers,
} from "lucide-react";
import { adminService, CitizenLookup } from "@/lib/api/adminService";
import {
  Organization,
  OrganizationBranch,
  OrganizationAdmin,
  CreateBranchDto,
  UpdateBranchDto,
} from "@/types/admin";
import { useNotification } from "@/context/NotificationContext";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EMPTY_BRANCH_FORM: CreateBranchDto = {
  organizationId: "",
  branchName: "",
  governorate: "",
  district: "",
  addressDetails: "",
  phoneNumber: "",
  isActive: true,
};

const EMPTY_EDIT_FORM: UpdateBranchDto = {
  organizationId: "",
  branchName: "",
  governorate: "",
  district: "",
  addressDetails: "",
  phoneNumber: "",
};

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

function AgenciesAndBranchesContent() {
  const searchParams = useSearchParams();
  const initialOrgId = searchParams.get("orgId") || "all";

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [branches, setBranches] = useState<OrganizationBranch[]>([]);
  const [admins, setAdmins] = useState<OrganizationAdmin[]>([]);
  const [citizens, setCitizens] = useState<CitizenLookup[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>(initialOrgId);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { toast, confirm } = useNotification();

  // Notifications
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<OrganizationBranch | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Form State for Add
  const [directorNationalNumber, setDirectorNationalNumber] = useState("");
  const [branchForm, setBranchForm] = useState<CreateBranchDto>({ ...EMPTY_BRANCH_FORM });

  // Form State for Edit
  const [editForm, setEditForm] = useState<UpdateBranchDto>({ ...EMPTY_EDIT_FORM });

  const openAddModal = () => {
    setBranchForm({ ...EMPTY_BRANCH_FORM });
    setDirectorNationalNumber("");
    setAddError(null);
    setIsAddModalOpen(true);
  };

  const closeAddModal = () => {
    setIsAddModalOpen(false);
    setBranchForm({ ...EMPTY_BRANCH_FORM });
    setDirectorNationalNumber("");
    setAddError(null);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedBranch(null);
    setEditForm({ ...EMPTY_EDIT_FORM });
    setEditError(null);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgsRes, branchesRes, adminsRes, citizensRes] = await Promise.all([
        adminService.getOrganizations(),
        adminService.getBranches(),
        adminService.getAdmins().catch((err) => {
          console.warn("Error loading admins:", err);
          return [] as OrganizationAdmin[];
        }),
        adminService.getCitizens().catch((err) => {
          console.warn("Error loading citizens:", err);
          return [] as CitizenLookup[];
        }),
      ]);
      setOrganizations(orgsRes.items);
      setBranches(branchesRes);
      setAdmins(adminsRes);
      setCitizens(citizensRes);
    } catch (err: any) {
      console.error("Error loading branches data:", err);
      setNotification({
        type: "error",
        message: "تعذر تحميل بيانات الفروع من الخادم.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Live lookup for citizen when typing director national ID
  const matchedCitizen = useMemo(() => {
    const trimmed = directorNationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [directorNationalNumber, citizens]);

  // Map each branch ID to its administrator (prioritizing active ones)
  const branchAdminsMap = useMemo(() => {
    const map = new Map<string, OrganizationAdmin>();
    admins.forEach((a) => {
      if (!a.branchId) return;
      const existing = map.get(a.branchId);
      if (!existing || (!existing.isActive && a.isActive)) {
        map.set(a.branchId, a);
      }
    });
    return map;
  }, [admins]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchForm.branchName || !branchForm.organizationId) return;

    setSubmitting(true);
    setAddError(null);
    try {
      // 1. Create the branch in the backend
      const createdBranch = await adminService.createBranch(branchForm);

      let adminAssignedMessage = "";
      const trimmedDirector = directorNationalNumber.trim();

      // 2. If director National ID is provided, assign them immediately
      if (trimmedDirector && createdBranch?.id) {
        try {
          await adminService.assignAdmin({
            nationalNumber: trimmedDirector,
            branchId: createdBranch.id,
          });
          const directorName = matchedCitizen ? matchedCitizen.fullName : trimmedDirector;
          adminAssignedMessage = ` وتكليف المدير (${directorName}) للفرع بنجاح.`;
        } catch (adminErr: any) {
          console.warn("Could not assign director:", adminErr);
          adminAssignedMessage = ` (ملاحظة: تم إنشاء الفرع بنجاح، ولكن تعذر تكليف المدير: ${adminErr?.message || "تحقق من حساب المستخدم ورقم الهوية"}).`;
        }
      }

      const successMsg = `تم إنشاء الفرع "${branchForm.branchName}"${adminAssignedMessage || " بنجاح في قاعدة البيانات."}`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeAddModal();
      await loadData();
    } catch (err: any) {
      const errMsg = err?.message || "فشلت عملية إنشاء الفرع في الخادم.";
      setAddError(errMsg);
      toast.error(errMsg);
      setNotification({
        type: "error",
        message: errMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (b: OrganizationBranch) => {
    setSelectedBranch(b);
    setEditError(null);
    setEditForm({
      organizationId: b.organizationId,
      branchName: b.branchName,
      governorate: b.governorate,
      district: b.district,
      addressDetails: b.addressDetails || "",
      phoneNumber: b.phoneNumber || "",
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch) return;

    setSubmitting(true);
    setEditError(null);
    try {
      await adminService.updateBranch(selectedBranch.id, editForm);
      const successMsg = `تم تحديث بيانات الفرع "${editForm.branchName}" بنجاح.`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeEditModal();
      await loadData();
    } catch (err: any) {
      const errMsg = err?.message || "فشلت عملية تحديث بيانات الفرع.";
      setEditError(errMsg);
      toast.error(errMsg);
      setNotification({
        type: "error",
        message: errMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBranch = async (branch: OrganizationBranch) => {
    const isConfirmed = await confirm({
      title: "تأكيد تعطيل / تجميد الفرع",
      message: `هل أنت متأكد من تعطيل وتجميد الفرع "${branch.branchName}"؟ سيتم إيقاف صلاحيات التشغيل وإصدار المعاملات التابعة له مؤقتاً.`,
      type: "danger",
      confirmText: "نعم، تعطيل الفرع",
      cancelText: "تراجع وإلغاء",
    });

    if (!isConfirmed) return;

    try {
      await adminService.deleteBranch(branch.id);
      const successMsg = `تم تعطيل الفرع "${branch.branchName}" بنجاح.`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      await loadData();
    } catch (err: any) {
      const errMsg = err?.message || "فشل تعطيل الفرع.";
      toast.error(errMsg);
      setNotification({
        type: "error",
        message: errMsg,
      });
    }
  };

  const handleRestoreBranch = async (branch: OrganizationBranch) => {
    const isConfirmed = await confirm({
      title: "تأكيد إعادة تفعيل الفرع",
      message: `هل ترغب في إعادة تنشيط وتشغيل الفرع "${branch.branchName}" واستئناف استقبال المعاملات؟`,
      type: "info",
      confirmText: "نعم، إعادة التفعيل",
      cancelText: "إلغاء",
    });

    if (!isConfirmed) return;

    try {
      await adminService.restoreBranch(branch.id);
      const successMsg = `تمت إعادة تفعيل الفرع "${branch.branchName}" بنجاح.`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      await loadData();
    } catch (err: any) {
      const errMsg = err?.message || "فشلت إعادة تفعيل الفرع.";
      toast.error(errMsg);
      setNotification({
        type: "error",
        message: errMsg,
      });
    }
  };

  // Filtered branches
  const filteredBranches = useMemo(() => {
    return branches.filter((b) => {
      const matchesOrg =
        selectedOrgFilter === "all" || b.organizationId === selectedOrgFilter;
      const manager = branchAdminsMap.get(b.id);
      const matchesSearch =
        searchTerm === "" ||
        b.branchName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.governorate.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (b.district && b.district.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (b.phoneNumber && b.phoneNumber.includes(searchTerm)) ||
        (manager && manager.fullName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (manager && manager.phoneNumber && manager.phoneNumber.includes(searchTerm));
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && b.isActive) ||
        (statusFilter === "inactive" && !b.isActive);

      return matchesOrg && matchesSearch && matchesStatus;
    });
  }, [branches, selectedOrgFilter, searchTerm, statusFilter, branchAdminsMap]);

  const activeBranchesCount = useMemo(
    () => branches.filter((b) => b.isActive).length,
    [branches]
  );

  const managedBranchesCount = useMemo(
    () => branches.filter((b) => branchAdminsMap.has(b.id)).length,
    [branches, branchAdminsMap]
  );

  return (
    <div className="p-4 sm:p-6 md:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      {/* Header Bento Card */}
      <BentoCard className="rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/20 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold text-[#052F31] dark:text-[#BFE5DF] tracking-wide">
              الهيكل التنظيمي السيادي
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31] dark:text-[#F1F6F4]">
            إدارة الهيئات والفروع الحكومية
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#93B4B1] mt-1">
            استعراض الفروع المعتمدة في قاعدة البيانات المركزية، افتتاح فروع جديدة، وضبط التفعيل.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            title="تحديث البيانات"
            className="v22-pill-btn p-2.5 w-10 h-10 justify-center disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="v22-coral-btn"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة فرع جديد</span>
          </button>
        </div>
      </BentoCard>

      {/* KPI Summary Strip */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
                القطاعات السيادية
              </span>
              <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4]">
                <AnimatedCounter value={organizations.length} />
              </div>
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">هيئات حكومية مركزية</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
                إجمالي الفروع المسجلة
              </span>
              <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4]">
                <AnimatedCounter value={branches.length} />
              </div>
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">في عموم المحافظات</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFF1E7] dark:bg-[#F97316]/15 text-[#EA580C] dark:text-[#FDBA74] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
                الفروع النشطة
              </span>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300">
                <AnimatedCounter value={activeBranchesCount} />
              </div>
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">تستقبل المعاملات حالياً</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
                فروع بمدير مكلّف
              </span>
              <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4]">
                <AnimatedCounter value={managedBranchesCount} />
              </div>
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">مربوطة بقيادة إدارية</span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-purple-500/12 text-purple-700 dark:text-purple-300 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Notification Banner */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_V22 }}
            className={`p-4 rounded-2xl flex items-center justify-between text-xs font-semibold backdrop-blur-md border ${
              notification.type === "success"
                ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/25"
                : "bg-rose-500/10 text-rose-800 dark:text-rose-200 border-rose-500/25"
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 Sovereign Government Organizations Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedOrgFilter("all")}
          data-active={selectedOrgFilter === "all"}
          className="v22-pill-btn rounded-2xl p-3 flex-col items-center justify-center gap-0.5 h-auto"
        >
          <p className="text-xs font-bold">كافة القطاعات</p>
          <p
            className={`text-[11px] ${
              selectedOrgFilter === "all"
                ? "text-[#BFE5DF]"
                : "text-[#6D898A] dark:text-[#93B4B1]"
            }`}
          >
            {branches.length} فرع
          </p>
        </button>

        {organizations.map((org) => {
          const count = branches.filter((b) => b.organizationId === org.id).length;
          const isSelected = selectedOrgFilter === org.id;
          return (
            <button
              type="button"
              key={org.id}
              onClick={() => setSelectedOrgFilter(org.id)}
              data-active={isSelected}
              className="v22-pill-btn rounded-2xl p-3 flex-col items-center justify-center gap-0.5 h-auto min-w-0"
            >
              <p className="text-xs font-bold truncate max-w-full">{org.name}</p>
              <p
                className={`text-[11px] ${
                  isSelected
                    ? "text-[#BFE5DF]"
                    : "text-[#6D898A] dark:text-[#93B4B1]"
                }`}
              >
                {count} فرع
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      <BentoCard className="p-4 rounded-2xl flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#93B4B1] pointer-events-none" />
          <input
            type="text"
            placeholder="البحث باسم الفرع، مدير الفرع، المحافظة، المديرية..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full v22-glass-subtle rounded-xl py-2.5 ps-10 pe-4 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <Filter className="w-4 h-4 text-[#6D898A] dark:text-[#93B4B1]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="v22-glass-subtle rounded-xl py-2 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-hidden"
          >
            <option value="all">كافة الحالات</option>
            <option value="active">الفروع النشطة فقط</option>
            <option value="inactive">الفروع المعطلة / المجمدة</option>
          </select>
        </div>
      </BentoCard>

      {/* Branches Table */}
      <div className="v22-table-wrap rounded-3xl">
        <div className="p-4 sm:px-6 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12 flex items-center justify-between bg-white/40 dark:bg-[#042426]/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#052F31] dark:text-[#BFE5DF] flex items-center justify-center">
              <Building className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-[#052F31] dark:text-[#F1F6F4]">
              قائمة الفروع والمراكز المعتمدة ({filteredBranches.length})
            </h2>
          </div>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 font-mono">
            {activeBranchesCount} فرع نشط
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr>
                <th className="py-3.5 px-4">اسم الفرع</th>
                <th className="py-3.5 px-4">القطاع الحكومي</th>
                <th className="py-3.5 px-4">المحافظة والمديرية</th>
                <th className="py-3.5 px-4">تفاصيل العنوان</th>
                <th className="py-3.5 px-4">مدير الفرع</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#93B4B1]">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#147A77]" />
                    <span>جاري تحميل بيانات الفروع من قاعدة البيانات...</span>
                  </td>
                </tr>
              ) : filteredBranches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6D898A] dark:text-[#93B4B1]">
                    لا توجد فروع مسجلة مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                filteredBranches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3.5 px-4 font-bold text-[#052F31] dark:text-[#F1F6F4]">
                      {b.branchName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#163D42] dark:text-[#BFE5DF]">
                      {b.organizationName || "القطاع المركزي"}
                    </td>
                    <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#93B4B1]">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
                        <span>{b.governorate} {b.district ? `— ${b.district}` : ""}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#6D898A] dark:text-[#93B4B1] max-w-xs truncate">
                      {b.addressDetails || "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      {branchAdminsMap.has(b.id) ? (
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#052F31]/10 dark:bg-[#BFE5DF]/15 text-[#052F31] dark:text-[#BFE5DF] font-bold flex items-center justify-center text-xs shrink-0 border border-[#052F31]/10 dark:border-[#BFE5DF]/20">
                            {branchAdminsMap.get(b.id)!.fullName ? branchAdminsMap.get(b.id)!.fullName.trim().charAt(0) : "م"}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href="/admin/admins"
                              className="font-bold text-[#052F31] dark:text-[#F1F6F4] hover:text-[#147A77] dark:hover:text-[#BFE5DF] hover:underline block truncate text-xs"
                              title={`عرض سجلات المدراء: ${branchAdminsMap.get(b.id)!.fullName}`}
                            >
                              {branchAdminsMap.get(b.id)!.fullName}
                            </Link>
                            {branchAdminsMap.get(b.id)!.phoneNumber ? (
                              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] font-mono block tracking-tight" dir="ltr">
                                {branchAdminsMap.get(b.id)!.phoneNumber}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#6D898A] dark:text-[#93B4B1] block truncate">
                                {branchAdminsMap.get(b.id)!.nationalNumber ? `رقم وطني: ${branchAdminsMap.get(b.id)!.nationalNumber}` : "مدير مكلف"}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <Link
                          href="/admin/admins"
                          title="الانتقال لتكليف مدير لهذا الفرع"
                          className="v22-pill-btn py-1 px-2.5 text-[11px]"
                        >
                          <User className="w-3 h-3" />
                          <span>غير مكلّف</span>
                        </Link>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          b.isActive
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                            : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                        }`}
                      >
                        {b.isActive ? "نشط" : "معطل / مجمد"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(b)}
                          title="تعديل بيانات الفرع"
                          className="p-1.5 text-[#456A6D] dark:text-[#BFE5DF] hover:text-[#0C4A4E] dark:hover:text-white hover:bg-[#0C4A4E]/10 dark:hover:bg-[#BFE5DF]/15 rounded-xl transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {b.isActive ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteBranch(b)}
                            title="تعطيل / تجميد الفرع"
                            className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreBranch(b)}
                            title="إعادة تفعيل الفرع"
                            className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add New Branch */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_V22 }}
              className="v22-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="p-5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-between bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#052F31] dark:text-[#F1F6F4] text-sm">
                      إضافة فرع حكومي جديد
                    </h3>
                    <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      تسجيل فرع جديد وربطه بإحدى الهيئات الأربع في قاعدة البيانات
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1.5 rounded-xl cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateBranch} autoComplete="off" className="p-6 space-y-4 text-right text-xs">
                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    القطاع الحكومي التابع له *
                  </label>
                  <select
                    required
                    value={branchForm.organizationId}
                    onChange={(e) => setBranchForm({ ...branchForm, organizationId: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                  >
                    <option value="">اختر القطاع الحكومي...</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    اسم الفرع *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: فرع الصافية النموذجي"
                    value={branchForm.branchName}
                    onChange={(e) => setBranchForm({ ...branchForm, branchName: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                      المحافظة *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: أمانة العاصمة، عدن، تعز"
                      value={branchForm.governorate}
                      onChange={(e) => setBranchForm({ ...branchForm, governorate: e.target.value })}
                      className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                      المديرية *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="السبعين"
                      value={branchForm.district}
                      onChange={(e) => setBranchForm({ ...branchForm, district: e.target.value })}
                      className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    تفاصيل العنوان والموقع
                  </label>
                  <input
                    type="text"
                    placeholder="شارع تعز، جوار جولة 45"
                    value={branchForm.addressDetails || ""}
                    onChange={(e) => setBranchForm({ ...branchForm, addressDetails: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    رقم الهاتف الرسمي
                  </label>
                  <input
                    type="text"
                    placeholder="01234567"
                    value={branchForm.phoneNumber || ""}
                    onChange={(e) => setBranchForm({ ...branchForm, phoneNumber: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] font-mono focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                {/* Assign Branch Director (Optional) */}
                <div className="pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      تعيين مدير للفرع (اختياري)
                    </label>
                    <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF] bg-[#F1F6F4] dark:bg-[#07383B] px-2.5 py-0.5 rounded-full font-medium">
                      اختياري
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                    يمكنك تكليف مدير للفرع مباشرة بإدخال الرقم الوطني للمواطن، أو تخطي هذه الخطوة وتعيينه لاحقاً من قائمة الإداريين.
                  </p>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={11}
                      placeholder="أدخل الرقم الوطني للمواطن المراد تعيينه كمدير (11 رقماً)"
                      value={directorNationalNumber}
                      onChange={(e) => setDirectorNationalNumber(e.target.value.replace(/\D/g, ""))}
                      className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 pl-10 text-xs text-[#163D42] dark:text-[#F1F6F4] font-mono focus:border-[#147A77] focus:outline-hidden"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                  </div>

                  {directorNationalNumber.trim().length >= 4 && (
                    <div>
                      {matchedCitizen ? (
                        <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <div>
                              <span className="font-bold">{matchedCitizen.fullName}</span>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-300 block">
                                حساب مواطن مؤكد • الرقم الوطني: {matchedCitizen.nationalNumber}
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 bg-emerald-500/15 font-bold rounded-md">
                            جاهز للتكليف كمدير
                          </span>
                        </div>
                      ) : (
                        <div className="p-2 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-200">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>لم يتم العثور على مواطن مطابق بهذا الرقم الوطني في السجل المدني.</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {addError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{addError}</span>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={closeAddModal}
                    className="v22-pill-btn px-4 py-2"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ وإضافة الفرع</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Edit Branch */}
      <AnimatePresence>
        {isEditModalOpen && selectedBranch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: EASE_V22 }}
              className="v22-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="p-5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-between bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                    <Edit2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#052F31] dark:text-[#F1F6F4] text-sm">
                      تعديل بيانات الفرع
                    </h3>
                    <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      {selectedBranch.branchName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1.5 rounded-xl cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateBranch} autoComplete="off" className="p-6 space-y-4 text-right text-xs">
                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    اسم الفرع *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.branchName}
                    onChange={(e) => setEditForm({ ...editForm, branchName: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    المحافظة
                  </label>
                  <input
                    type="text"
                    value={editForm.governorate || ""}
                    onChange={(e) => setEditForm({ ...editForm, governorate: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    رقم الهاتف
                  </label>
                  <input
                    type="text"
                    value={editForm.phoneNumber || ""}
                    onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                    className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl py-2.5 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] font-mono focus:border-[#147A77] focus:outline-hidden"
                  />
                </div>

                {editError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{editError}</span>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={closeEditModal}
                    className="v22-pill-btn px-4 py-2"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ التعديلات</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AgenciesAndBranchesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 flex flex-col items-center justify-center gap-3 text-[#6D898A] dark:text-[#93B4B1]">
          <Loader2 className="w-7 h-7 animate-spin text-[#147A77]" />
          <span className="text-xs font-medium">جاري التحميل...</span>
        </div>
      }
    >
      <AgenciesAndBranchesContent />
    </Suspense>
  );
}
