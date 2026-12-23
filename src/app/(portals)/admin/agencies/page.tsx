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
} from "lucide-react";
import { adminService, CitizenLookup } from "@/lib/api/adminService";
import { apiGetActiveBranchById } from "@/lib/api/authService";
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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function cleanBranchField(val?: string | null): string {
  if (!val) return "";
  const trimmed = val.trim();
  if (trimmed === "—" || trimmed === "-" || trimmed === "غير محدد") return "";
  return trimmed;
}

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

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<OrganizationBranch | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [directorNationalNumber, setDirectorNationalNumber] = useState("");
  const [branchForm, setBranchForm] = useState<CreateBranchDto>({ ...EMPTY_BRANCH_FORM });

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
        adminService.getOrganizations({ pageSize: 100 }),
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
    } catch (err: unknown) {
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

  const matchedCitizen = useMemo(() => {
    const trimmed = directorNationalNumber.trim();
    if (trimmed.length < 5) return null;
    return citizens.find((c) => c.nationalNumber === trimmed) || null;
  }, [directorNationalNumber, citizens]);

  // Prefer active admin when multiple records exist for a branch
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
      const createdBranch = await adminService.createBranch(branchForm);

      let adminAssignedMessage = "";
      const trimmedDirector = directorNationalNumber.trim();

      if (trimmedDirector && createdBranch?.id) {
        try {
          await adminService.assignAdmin({
            nationalNumber: trimmedDirector,
            branchId: createdBranch.id,
          });
          const directorName = matchedCitizen ? matchedCitizen.fullName : trimmedDirector;
          adminAssignedMessage = ` وتكليف المدير (${directorName}) للفرع بنجاح.`;
        } catch (adminErr: unknown) {
          console.warn("Could not assign director:", adminErr);
          adminAssignedMessage = `، ولكن تعذر تكليف المدير: ${getErrorMessage(adminErr, "تحقق من حساب المستخدم والرقم الوطني")}.`;
        }
      }

      const successMsg = `تم إنشاء الفرع "${branchForm.branchName}"${adminAssignedMessage || " بنجاح."}`;
      toast.success(successMsg);
      setNotification({
        type: "success",
        message: successMsg,
      });
      closeAddModal();
      await loadData();
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, "فشلت عملية إنشاء الفرع في الخادم.");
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
    const resolvedOrgId =
      b.organizationId ||
      organizations.find((o) => o.name.trim() === b.organizationName?.trim())?.id ||
      "";
    setEditForm({
      organizationId: resolvedOrgId,
      branchName: cleanBranchField(b.branchName),
      governorate: cleanBranchField(b.governorate),
      district: cleanBranchField(b.district),
      addressDetails: cleanBranchField(b.addressDetails),
      phoneNumber: cleanBranchField(b.phoneNumber),
    });
    setIsEditModalOpen(true);

    if (
      b.isActive &&
      (!cleanBranchField(b.addressDetails) ||
        !cleanBranchField(b.phoneNumber) ||
        !cleanBranchField(b.governorate) ||
        !cleanBranchField(b.district))
    ) {
      apiGetActiveBranchById(b.id)
        .then((res) => {
          const detail = res?.isSuccess ? res.data : null;
          if (!detail) return;
          setEditForm((prev) => ({
            ...prev,
            organizationId: prev.organizationId || detail.organizationId || "",
            branchName: prev.branchName || cleanBranchField(detail.branchName),
            governorate: prev.governorate || cleanBranchField(detail.governorate),
            district: prev.district || cleanBranchField(detail.district),
            addressDetails: prev.addressDetails || cleanBranchField(detail.addressDetails),
            phoneNumber: prev.phoneNumber || cleanBranchField(detail.phoneNumber),
          }));
        })
        .catch(() => {});
    }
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
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, "فشلت عملية تحديث بيانات الفرع.");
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
      title: "تأكيد تعطيل الفرع",
      message: `هل أنت متأكد من تعطيل الفرع "${branch.branchName}"؟ سيتم إيقاف المعاملات التابعة له مؤقتاً.`,
      type: "danger",
      confirmText: "تأكيد التعطيل",
      cancelText: "إلغاء",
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
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, "فشل تعطيل الفرع.");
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
      message: `هل ترغب في إعادة تفعيل الفرع "${branch.branchName}" واستئناف المعاملات؟`,
      type: "info",
      confirmText: "تأكيد التفعيل",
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
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, "فشلت إعادة تفعيل الفرع.");
      toast.error(errMsg);
      setNotification({
        type: "error",
        message: errMsg,
      });
    }
  };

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
      <BentoCard className="rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/20 mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold text-[#052F31] dark:text-[#BFE5DF] tracking-wide">
              الهيكل التنظيمي المركزي
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31] dark:text-[#F1F6F4]">
            إدارة الهيئات والفروع الحكومية
          </h1>
          <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#93B4B1] mt-1">
            استعراض الفروع المعتمدة، إضافة فروع جديدة، وإدارة حالة التفعيل.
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
            <RefreshCw className={`w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="hw-coral-btn"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة فرع جديد</span>
          </button>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between border-[#0C4A4E]/25 dark:border-[#BFE5DF]/25">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#93B4B1] block mb-2">
              إجمالي الفروع المسجلة
            </span>
            <div className="text-4xl font-black text-[#052F31] dark:text-[#F1F6F4] tabular-nums">
              <AnimatedCounter value={branches.length} />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-2">في عموم المحافظات</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
              القطاعات الحكومية
            </span>
            <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4] tabular-nums">
              <AnimatedCounter value={organizations.length} />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">هيئات حكومية مركزية</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
              الفروع النشطة
            </span>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300 tabular-nums">
              <AnimatedCounter value={activeBranchesCount} />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">تستقبل المعاملات حالياً</span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-1">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between">
            <span className="text-xs font-medium text-[#456A6D] dark:text-[#93B4B1] block mb-1">
              فروع بمدير مكلّف
            </span>
            <div className="text-2xl font-black text-[#052F31] dark:text-[#F1F6F4] tabular-nums">
              <AnimatedCounter value={managedBranchesCount} />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">مربوطة بقيادة إدارية</span>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold backdrop-blur-md border ${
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

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedOrgFilter("all")}
          data-active={selectedOrgFilter === "all"}
          className="hw-pill-btn rounded-xl p-3 flex-col items-center justify-center gap-0.5 h-auto"
        >
          <p className="text-xs font-bold">كافة القطاعات</p>
          <p
            className={`text-[11px] tabular-nums ${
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
              className="hw-pill-btn rounded-xl p-3 flex-col items-center justify-center gap-0.5 h-auto min-w-0"
            >
              <p className="text-xs font-bold truncate max-w-full">{org.name}</p>
              <p
                className={`text-[11px] tabular-nums ${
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

      <BentoCard className="p-4 rounded-xl flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#93B4B1] pointer-events-none" />
          <input
            type="text"
            placeholder="البحث باسم الفرع، مدير الفرع، المحافظة، المديرية..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full hw-glass-subtle rounded-xl py-2.5 ps-10 pe-4 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:border-[#147A77] focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <Filter className="w-4 h-4 text-[#6D898A] dark:text-[#93B4B1]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="hw-glass-subtle rounded-xl py-2 px-3 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-hidden"
          >
            <option value="all">كافة الحالات</option>
            <option value="active">الفروع النشطة فقط</option>
            <option value="inactive">الفروع المعطلة / المجمدة</option>
          </select>
        </div>
      </BentoCard>

      <div className="hw-table-wrap rounded-xl">
        <div className="p-4 sm:px-6 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/12 flex items-center justify-between bg-white/40 dark:bg-[#042426]/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#052F31] dark:text-[#BFE5DF] flex items-center justify-center">
              <Building className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-[#052F31] dark:text-[#F1F6F4] tabular-nums">
              قائمة الفروع والمراكز المعتمدة ({filteredBranches.length})
            </h2>
          </div>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 font-mono tabular-nums">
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
                    <span>جاري تحميل بيانات الفروع...</span>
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
                        <span>{b.governorate} {b.district ? `- ${b.district}` : ""}</span>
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
                          className="hw-pill-btn py-1 px-2.5 text-[11px]"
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
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="p-5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-between bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/15 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#052F31] dark:text-[#F1F6F4] text-sm">
                      إضافة فرع حكومي جديد
                    </h3>
                    <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      تسجيل فرع جديد وربطه بإحدى الهيئات الحكومية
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
                    placeholder="مثال: فرع الصافية"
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

                <div className="pt-3 border-t border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 space-y-2">
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF]">
                    الرقم الوطني لمدير الفرع (اختياري)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={11}
                      placeholder="الرقم الوطني (11 رقماً)"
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
                                الرقم الوطني: {matchedCitizen.nationalNumber}
                                {matchedCitizen.governorate && matchedCitizen.governorate !== "غير محدد"
                                  ? ` • ${matchedCitizen.governorate}`
                                  : ""}
                                {matchedCitizen.district && matchedCitizen.district !== "غير محدد"
                                  ? ` (${matchedCitizen.district})`
                                  : ""}
                                {matchedCitizen.gender ? ` • ${matchedCitizen.gender}` : ""}
                                {matchedCitizen.accountStatus
                                  ? ` • الحساب: ${
                                      matchedCitizen.accountStatus === "Active"
                                        ? "مفعل"
                                        : matchedCitizen.accountStatus
                                    }`
                                  : ""}
                                {matchedCitizen.personStatus ? ` • ${matchedCitizen.personStatus}` : ""}
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 bg-emerald-500/15 font-bold rounded-md">
                            موثق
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
                    className="hw-pill-btn px-4 py-2"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn"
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
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="p-5 border-b border-[#E7EEEB]/70 dark:border-[#BFE5DF]/15 flex items-center justify-between bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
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
                    القطاع الحكومي التابع له
                  </label>
                  <select
                    required
                    value={editForm.organizationId || ""}
                    onChange={(e) => setEditForm({ ...editForm, organizationId: e.target.value })}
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
                    value={editForm.branchName || ""}
                    onChange={(e) => setEditForm({ ...editForm, branchName: e.target.value })}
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
                      value={editForm.governorate || ""}
                      onChange={(e) => setEditForm({ ...editForm, governorate: e.target.value })}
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
                      value={editForm.district || ""}
                      onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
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
                    value={editForm.addressDetails || ""}
                    onChange={(e) => setEditForm({ ...editForm, addressDetails: e.target.value })}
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
                    className="hw-pill-btn px-4 py-2"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn"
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
