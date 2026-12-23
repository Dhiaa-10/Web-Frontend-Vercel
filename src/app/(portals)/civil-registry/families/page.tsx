"use client";

import React, { useState, useEffect, Suspense } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  CheckCircle2,
  HeartHandshake,
  RotateCcw,
  Printer,
  X,
  Loader2,
  ShieldCheck,
  Building2,
  Heart,
  Baby,
  Upload,
  QrCode,
  AlertCircle,
  CreditCard,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { formatMaritalStatusArabic } from "@/lib/api/citizenMappers";
import { QrCodeModal } from "@/components/shared/QrCodeModal";
import { RemainingDurationBadge } from "@/components/shared/RemainingDurationBadge";
import {
  FamilySummaryDto,
  FamilyDto,
  CitizenCivilRecord,
  CreateFamilyCardCommand,
  RenewFamilyCardCommand,
  AddWifeCommand,
  UpdateFamilyMemberStatusCommand,
  FamilyMemberStatus,
} from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { DateInput } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const createEmptyCreateFamilyForm = () => ({
  husbandNationalNumber: "",
  wifeNationalNumber: "",
  marriageContractNumber: "",
  marriageDate: "",
  contractPhotoUrl: "",
});

const createEmptyAddWifeForm = () => ({
  husbandNationalNumber: "",
  wifeNationalNumber: "",
  marriageContractNumber: "",
  marriageDate: "",
  contractPhotoUrl: "",
});

const createEmptyRenewFamilyForm = () => ({
  familyNumber: "",
});

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

function normalizeDateForInput(val?: string | null): string {
  if (!val || val === "—") return "";
  const formatted = formatDate(val);
  return formatted === "—" ? "" : formatted;
}

const getFamilyVerificationUrl = (family: FamilyDto) => {
  const payload = family.qrCodePayload || family.familyNumber;
  const verifyPath = `/verify/${encodeURIComponent(payload)}`;
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  return baseUrl ? `${baseUrl}${verifyPath}` : verifyPath;
};

const FAMILY_MEMBER_STATUS_LABELS: Record<
  FamilyMemberStatus,
  { female: string; male: string }
> = {
  Active: { female: "نشطة", male: "نشط" },
  Divorced: { female: "مطلقة", male: "مطلق" },
  Deceased: { female: "متوفاة", male: "متوفى" },
  Separated: {
    female: "منفصلة عن الأسرة",
    male: "منفصل عن الأسرة",
  },
};

const getFamilyMemberStatusLabel = (status: string, relationshipType?: string): string => {
  const entry = FAMILY_MEMBER_STATUS_LABELS[status as FamilyMemberStatus];
  if (!entry) return status;
  if (relationshipType === "Wife" || relationshipType === "Daughter") return entry.female;
  return entry.male;
};

const getMemberStatusOptions = (
  relationshipType: string,
  currentStatus: string
): Array<{ value: FamilyMemberStatus; label: string }> => {
  const isWife = relationshipType === "Wife";
  const baseStatuses: FamilyMemberStatus[] = isWife
    ? ["Active", "Divorced", "Deceased"]
    : ["Active", "Separated", "Deceased"];

  if (isWife && currentStatus === "Separated" && !baseStatuses.includes("Separated")) {
    baseStatuses.push("Separated");
  } else if (!isWife && currentStatus === "Divorced" && !baseStatuses.includes("Divorced")) {
    baseStatuses.push("Divorced");
  }

  return baseStatuses.map((value) => ({
    value,
    label: `${getFamilyMemberStatusLabel(value, relationshipType)} (${value})`,
  }));
};

function FamiliesContent() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();

  const [families, setFamilies] = useState<FamilySummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");

  const [viewCardFamily, setViewCardFamily] = useState<FamilyDto | null>(null);
  const [loadingCard, setLoadingCard] = useState<string | null>(null);

  // In-memory cache of full family details to support searching by wife/dependents
  const [familiesDetailsCache, setFamiliesDetailsCache] = useState<Record<string, FamilyDto>>({});

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [addWifeModalOpen, setAddWifeModalOpen] = useState(false);
  const [selectedFamilyDetails, setSelectedFamilyDetails] = useState<FamilyDto | null>(null);
  const [qrModalFamily, setQrModalFamily] = useState<FamilyDto | null>(null);
  const [statusUpdateModal, setStatusUpdateModal] = useState<{
    familyMemberId: string;
    personName: string;
    currentStatus: string;
    relationshipType: string;
  } | null>(null);
  const [newMemberStatus, setNewMemberStatus] = useState<FamilyMemberStatus>("Active");
  const [leftAtDate, setLeftAtDate] = useState("");

  const showNotification = (type: "success" | "error" | "info", message: string) => {
    if (type === "success") {
      toast.success(message);
      setModalError(null);
    } else if (type === "error") {
      toast.error(message);
      setModalError(message);
    } else {
      toast.info(message);
    }
  };

  const branchCivilRegistryDefault = user?.branchId || "018f7d9a-2000-7000-8000-000000000001";

  const [createForm, setCreateForm] = useState(createEmptyCreateFamilyForm);
  const [createHusbandCitizen, setCreateHusbandCitizen] = useState<CitizenCivilRecord | null>(null);
  const [createWifeCitizen, setCreateWifeCitizen] = useState<CitizenCivilRecord | null>(null);

  const [addWifeForm, setAddWifeForm] = useState(createEmptyAddWifeForm);
  const [addWifeHusbandCitizen, setAddWifeHusbandCitizen] = useState<CitizenCivilRecord | null>(null);
  const [addWifeCitizen, setAddWifeCitizen] = useState<CitizenCivilRecord | null>(null);

  const [uploadingCreateDoc, setUploadingCreateDoc] = useState(false);
  const [createDocFileName, setCreateDocFileName] = useState("");
  const [uploadingAddWifeDoc, setUploadingAddWifeDoc] = useState(false);
  const [addWifeDocFileName, setAddWifeDocFileName] = useState("");

  const lookupCitizenPreview = async (
    nid: string,
    setter: React.Dispatch<React.SetStateAction<CitizenCivilRecord | null>>
  ) => {
    const q = nid.trim();
    if (q.length !== 11) {
      setter(null);
      return;
    }
    const found = await civilRegistryService.searchCitizenByNationalId(q).catch(() => null);
    setter(found);
  };

  const openCreateModal = () => {
    setCreateForm(createEmptyCreateFamilyForm());
    setCreateHusbandCitizen(null);
    setCreateWifeCitizen(null);
    setCreateDocFileName("");
    setUploadingCreateDoc(false);
    setModalError(null);
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    setCreateForm(createEmptyCreateFamilyForm());
    setCreateHusbandCitizen(null);
    setCreateWifeCitizen(null);
    setCreateDocFileName("");
    setUploadingCreateDoc(false);
    setModalError(null);
  };

  const openAddWifeModal = () => {
    setAddWifeForm(createEmptyAddWifeForm());
    setAddWifeHusbandCitizen(null);
    setAddWifeCitizen(null);
    setAddWifeDocFileName("");
    setUploadingAddWifeDoc(false);
    setModalError(null);
    setAddWifeModalOpen(true);
  };

  const closeAddWifeModal = () => {
    setAddWifeModalOpen(false);
    setAddWifeForm(createEmptyAddWifeForm());
    setAddWifeHusbandCitizen(null);
    setAddWifeCitizen(null);
    setAddWifeDocFileName("");
    setUploadingAddWifeDoc(false);
    setModalError(null);
  };

  const openRenewModal = (fam?: FamilySummaryDto | FamilyDto) => {
    setRenewForm({
      familyNumber: fam?.familyNumber ? fam.familyNumber.trim() : "",
    });
    setModalError(null);
    setRenewModalOpen(true);
  };

  const closeRenewModal = () => {
    setRenewModalOpen(false);
    setRenewForm(createEmptyRenewFamilyForm());
    setModalError(null);
  };

  const closeStatusUpdateModal = () => {
    setStatusUpdateModal(null);
    setLeftAtDate("");
    setModalError(null);
  };

  const handleCreateDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCreateDoc(true);
    try {
      const docUrl = await filesService.uploadDocument(file);
      setCreateForm((prev) => ({ ...prev, contractPhotoUrl: docUrl }));
      setCreateDocFileName(file.name);
      showNotification("success", "تم إرفاق وثيقة عقد الزواج بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع وثيقة عقد الزواج.";
      showNotification("error", msg);
    } finally {
      setUploadingCreateDoc(false);
    }
  };

  const handleAddWifeDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingAddWifeDoc(true);
    try {
      const docUrl = await filesService.uploadDocument(file);
      setAddWifeForm((prev) => ({ ...prev, contractPhotoUrl: docUrl }));
      setAddWifeDocFileName(file.name);
      showNotification("success", "تم إرفاق وثيقة عقد الزواج بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع وثيقة عقد الزواج.";
      showNotification("error", msg);
    } finally {
      setUploadingAddWifeDoc(false);
    }
  };

  const [renewForm, setRenewForm] = useState(createEmptyRenewFamilyForm);

  const fetchFamilies = async () => {
    setLoading(true);
    try {
      const data = await civilRegistryService.getFamilies();
      setFamilies(data);

      data.forEach(async (f) => {
        try {
          const detail = await civilRegistryService.getFamilyById(f.id);
          if (detail) {
            setFamiliesDetailsCache((prev) => ({ ...prev, [f.id]: detail }));
          }
        } catch {}
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر تحميل قائمة القيود العائلية.";
      showNotification("error", msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFamilies();
  }, []);

  const branchFamilies = React.useMemo(() => {
    if (viewScope === "all" || !user || user.role === "SUPER_ADMIN" || !user.branchId) {
      return families;
    }
    const userBranchId = user.branchId.toLowerCase();
    const userBranchName = user.branchName?.trim().toLowerCase();
    return families.filter(
      (f) =>
        (f.issuingBranchId && f.issuingBranchId.toLowerCase() === userBranchId) ||
        (userBranchName && f.branchName && f.branchName.trim().toLowerCase() === userBranchName)
    );
  }, [families, user, viewScope]);

  const filteredFamilies = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return branchFamilies;

    const matchesFamily = (f: FamilySummaryDto) => {
      const basicMatch =
        f.familyNumber.toLowerCase().includes(q) ||
        f.headOfFamilyFullName.toLowerCase().includes(q) ||
        f.headOfFamilyNationalNumber.toLowerCase().includes(q) ||
        f.branchName.toLowerCase().includes(q);

      if (basicMatch) return true;

      const cached = familiesDetailsCache[f.id];
      if (cached && cached.members) {
        return cached.members.some(
          (m) =>
            m.nationalNumber.toLowerCase().includes(q) ||
            m.fullName.toLowerCase().includes(q)
        );
      }
      return false;
    };

    const primary = branchFamilies.filter(matchesFamily);
    return primary.length > 0 ? primary : families.filter(matchesFamily);
  }, [branchFamilies, families, searchTerm, familiesDetailsCache]);

  const handleViewCard = async (fam: FamilySummaryDto) => {
    setLoadingCard(fam.id);
    try {
      let details = familiesDetailsCache[fam.id];
      if (!details) {
        const res = await civilRegistryService.getFamilyById(fam.id);
        if (res) {
          details = res;
          setFamiliesDetailsCache((prev) => ({ ...prev, [fam.id]: res }));
        }
      }
      if (details) {
        setViewCardFamily(details);
      } else {
        showNotification("error", "تعذر جلب تفاصيل البطاقة العائلية.");
      }
    } catch {
      showNotification("error", "فشل جلب تفاصيل البطاقة العائلية.");
    } finally {
      setLoadingCard(null);
    }
  };

  const handleViewFamily = async (familyId: string) => {
    try {
      const details = await civilRegistryService.getFamilyById(familyId);
      setSelectedFamilyDetails(details);
      if (details) {
        setFamiliesDetailsCache((prev) => ({ ...prev, [familyId]: details }));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل جلب تفاصيل شجرة الأسرة.";
      showNotification("error", msg);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.husbandNationalNumber.trim() || !createForm.wifeNationalNumber.trim()) {
      showNotification("error", "يرجى ملء الرقم الوطني للزوج والزوجة.");
      return;
    }
    if (!createForm.marriageDate) {
      showNotification("error", "يرجى تحديد تاريخ الزواج بصيغة YYYY-MM-DD.");
      return;
    }

    setSubmitting(true);
    try {
      const cmd: CreateFamilyCardCommand = {
        husbandNationalNumber: createForm.husbandNationalNumber.trim(),
        wifeNationalNumber: createForm.wifeNationalNumber.trim(),
        marriageContractNumber: createForm.marriageContractNumber.trim(),
        marriageDate: createForm.marriageDate,
        contractPhotoUrl: createForm.contractPhotoUrl.trim() || undefined,
        issuingBranchId: branchCivilRegistryDefault,
      };

      const newFamily = await civilRegistryService.createFamilyCard(cmd);
      closeCreateModal();
      showNotification("success", `تم إنشاء القيد العائلي وإصدار البطاقة برقم [${newFamily.familyNumber}] بنجاح.`);
      fetchFamilies();
      setSelectedFamilyDetails(newFamily);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إنشاء القيد العائلي.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddWifeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addWifeForm.husbandNationalNumber.trim() || !addWifeForm.wifeNationalNumber.trim()) {
      showNotification("error", "يرجى ملء الرقم الوطني للزوج والزوجة.");
      return;
    }
    if (!addWifeForm.marriageDate) {
      showNotification("error", "يرجى تحديد تاريخ الزواج بصيغة YYYY-MM-DD.");
      return;
    }

    setSubmitting(true);
    try {
      const cmd: AddWifeCommand = {
        husbandNationalNumber: addWifeForm.husbandNationalNumber.trim(),
        wifeNationalNumber: addWifeForm.wifeNationalNumber.trim(),
        marriageContractNumber: addWifeForm.marriageContractNumber.trim(),
        marriageDate: addWifeForm.marriageDate,
        contractPhotoUrl: addWifeForm.contractPhotoUrl.trim() || undefined,
        issuingBranchId: branchCivilRegistryDefault,
      };

      const updated = await civilRegistryService.addWife(cmd);
      closeAddWifeModal();
      showNotification("success", "تم توثيق عقد الزواج وإضافة الزوجة للسجل العائلي بنجاح.");
      fetchFamilies();
      setSelectedFamilyDetails(updated);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إضافة الزوجة.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewForm.familyNumber.trim()) {
      showNotification("error", "يرجى إدخال رقم القيد العائلي.");
      return;
    }

    setSubmitting(true);
    try {
      const cmd: RenewFamilyCardCommand = {
        familyNumber: renewForm.familyNumber.trim(),
        issuingBranchId: branchCivilRegistryDefault,
      };

      const renewed = await civilRegistryService.renewFamilyCard(cmd);
      closeRenewModal();
      showNotification("success", `تم تجديد البطاقة العائلية رقم [${renewed.familyNumber}] بنجاح.`);
      fetchFamilies();
      setSelectedFamilyDetails(renewed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تجديد البطاقة العائلية.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusUpdateModal) return;

    setSubmitting(true);
    try {
      const cmd: UpdateFamilyMemberStatusCommand = {
        familyMemberId: statusUpdateModal.familyMemberId,
        newStatus: newMemberStatus,
        leftAt:
          newMemberStatus !== "Active" && leftAtDate
            ? new Date(leftAtDate).toISOString()
            : undefined,
      };

      await civilRegistryService.updateFamilyMemberStatus(cmd);
      closeStatusUpdateModal();
      showNotification("success", "تم تحديث حالة فرد الأسرة وقيده في السجل المدني بنجاح.");
      if (selectedFamilyDetails) {
        handleViewFamily(selectedFamilyDetails.id);
      }
      fetchFamilies();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل تحديث حالة فرد الأسرة.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full px-3 py-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]";

  const activeFamiliesCount = branchFamilies.filter((f) => f.status === "Active" || !f.status).length;
  const totalMembersCount = branchFamilies.reduce((acc, f) => acc + (f.activeMembersCount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#147A77]" />
              <span>مصلحة الأحوال المدنية والسجل المدني • {user?.branchName || "الفرع المركزي"}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              إدارة القيود والبطاقات العائلية
            </h1>
            <p className="text-sm text-[#BFE5DF]/85 max-w-2xl">
              فتح القيود العائلية وإصدار وتجديد البطاقات العائلية وتوثيق الزيجات وإدارة أفراد الأسرة.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="inline-flex rounded-full bg-white/10 border border-white/15 p-1">
                <button
                  type="button"
                  onClick={() => setViewScope("branch")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    viewScope === "branch"
                      ? "bg-[#BFE5DF] text-[#052F31]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>سجلات فرعي ({user?.branchName || "الفرع الحالي"})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewScope("all")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    viewScope === "all"
                      ? "bg-[#BFE5DF] text-[#052F31]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>جميع الفروع (السجل الوطني الموحد)</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchFamilies}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={openAddWifeModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4 text-[#BFE5DF]" />
              <span>إضافة زوجة لقيد قائم</span>
            </button>

            <button
              type="button"
              onClick={() => openRenewModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#BFE5DF]" />
              <span>تجديد بطاقة عائلية</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="hw-coral-btn !px-5 !py-2.5"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء قيد وإصدار بطاقة عائلية</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <StaggerItem className="md:col-span-6">
          <BentoCard interactive className="p-6 rounded-xl h-full flex flex-col justify-between border-[#0C4A4E]/25 dark:border-[#BFE5DF]/25 shadow-none">
            <span className="text-sm font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
              {viewScope === "branch" ? "سجلات الفرع العائلية" : "إجمالي القيود بالجمهورية"}
            </span>
            <div className="text-4xl font-black text-[#163D42] dark:text-white mt-2 tabular-nums">
              <AnimatedCounter value={branchFamilies.length} locale="en-US" />
            </div>
            <span className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/65 mt-2 block">
              {viewScope === "branch" ? `صادرة ومقيدة بفرع (${user?.branchName || "الفرع الحالي"})` : "سجلات معتمدة بالسجل المدني المركزي"}
            </span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="md:col-span-3">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none">
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              البطاقات العائلية السارية
            </span>
            <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-2 tabular-nums">
              <AnimatedCounter value={activeFamiliesCount} locale="en-US" />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-2 block">
              سارية الصلاحية قانونياً
            </span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="md:col-span-3">
          <BentoCard interactive className="p-5 rounded-xl h-full flex flex-col justify-between shadow-none">
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              إجمالي أفراد الأسر المشمولين
            </span>
            <div className="text-2xl font-extrabold text-purple-800 dark:text-purple-300 mt-2 tabular-nums">
              <AnimatedCounter value={totalMembersCount} locale="en-US" />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-2 block">
              أرباب أسر وزوجات وأبناء
            </span>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="p-3 rounded-xl shadow-none">
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6D898A] dark:text-[#BFE5DF]/60" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث برقم القيد أو البطاقة العائلية (11 خانة)، اسم رب الأسرة، أو الرقم الوطني للزوج أو الزوجة..."
            className="w-full pr-11 pl-16 py-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77] font-medium"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 hw-pill-btn !px-2.5 !py-1 text-[11px]"
            >
              مسح
            </button>
          )}
        </div>
      </BentoCard>

      <div className="hw-table-wrap">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#6D898A] dark:text-[#BFE5DF]/70">
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77]" />
            <p className="text-xs">جاري تحميل السجلات العائلية...</p>
          </div>
        ) : filteredFamilies.length === 0 ? (
          <div className="py-16 text-center text-[#6D898A] dark:text-[#BFE5DF]/70 space-y-2">
            <Users className="w-12 h-12 mx-auto opacity-40 mb-1 text-[#147A77]" />
            <p className="font-semibold text-sm text-[#163D42] dark:text-white">
              لا توجد سجلات عائلية مطابقة لمعايير البحث
            </p>
            {viewScope === "branch" && (
              <p className="text-xs opacity-75">
                قد يكون القيد مسجلاً في فرع آخر.
              </p>
            )}
            {viewScope === "branch" && (
              <button
                type="button"
                onClick={() => setViewScope("all")}
                className="hw-coral-btn mt-2 !px-4 !py-1.5 text-xs"
              >
                البحث في جميع فروع الجمهورية
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr>
                  <th className="py-3.5 px-4">رقم البطاقة / القيد</th>
                  <th className="py-3.5 px-4">رب الأسرة (الزوج)</th>
                  <th className="py-3.5 px-4">الرقم الوطني للزوج</th>
                  <th className="py-3.5 px-4">الزوجة المشمولة</th>
                  <th className="py-3.5 px-4">عدد الأفراد</th>
                  <th className="py-3.5 px-4">فرع الإصدار</th>
                  <th className="py-3.5 px-4">سريان البطاقة</th>
                  <th className="py-3.5 px-4">المدة المتبقية</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-center">إجراءات البطاقة</th>
                </tr>
              </thead>
              <tbody>
                {filteredFamilies.map((fam) => {
                  const isActive = fam.status === "Active" || !fam.status;
                  const cached = familiesDetailsCache[fam.id];
                  const activeWives = cached?.members?.filter(
                    (m) => m.relationshipType === "Wife" && m.status === "Active"
                  );
                  const firstWife = activeWives && activeWives.length > 0 ? activeWives[0] : null;

                  return (
                    <tr key={fam.id}>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                        <div className="flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                          <span>{fam.familyNumber}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-white">
                        {fam.headOfFamilyFullName}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#BFE5DF]/80">
                        {fam.headOfFamilyNationalNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        {firstWife ? (
                          <div>
                            <span className="font-bold text-[#163D42] dark:text-white block">
                              {firstWife.fullName}
                            </span>
                            <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/70 font-mono tabular-nums block">
                              {firstWife.nationalNumber}{" "}
                              {activeWives && activeWives.length > 1 && `(+${activeWives.length - 1} زوجات)`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/60">
                            قيد الزوجة مسجل
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full font-bold tabular-nums bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-[11px] border border-purple-200 dark:border-purple-700/40">
                          {fam.activeMembersCount} أفراد
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#BFE5DF]/80">
                        {fam.branchName || "مصلحة الأحوال المدنية"}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#BFE5DF]/80">
                        <span dir="ltr" className="inline-block">
                          {formatDate(fam.issueDate)}
                        </span>{" "}
                        إلى{" "}
                        <span dir="ltr" className="inline-block">
                          {formatDate(fam.expiryDate)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <RemainingDurationBadge
                          expiryDate={fam.expiryDate}
                          status={fam.status}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 w-fit border ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                              : fam.status === "Expired" || fam.status === "Lost"
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40"
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertCircle className="w-3 h-3" />
                          )}
                          <span>
                            {isActive
                              ? "سارية"
                              : fam.status === "Suspended"
                              ? "موقوفة"
                              : fam.status === "Expired"
                              ? "منتهية"
                              : fam.status === "Lost"
                              ? "مفقودة"
                              : fam.status}
                          </span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewCard(fam)}
                            disabled={loadingCard === fam.id}
                            className="px-3 py-1.5 bg-[#0C4A4E] hover:bg-[#052F31] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white rounded-full font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                            title="معاينة وطباعة البطاقة العائلية الإلكترونية"
                          >
                            {loadingCard === fam.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CreditCard className="w-3.5 h-3.5" />
                            )}
                            <span>معاينة البطاقة العائلية</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleViewFamily(fam.id)}
                            className="hw-pill-btn !px-3 !py-1.5 text-xs"
                            title="عرض تفاصيل القيد وشجرة أفراد الأسرة"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>شجرة الأسرة</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openRenewModal(fam)}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/40 rounded-full font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                            title="تجديد البطاقة العائلية مع تعبئة رقم القيد تلقائياً"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>تجديد</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AnimatePresence>
        {createModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeCreateModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF]">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    إنشاء قيد عائلي وإصدار بطاقة عائلية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} autoComplete="off" className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الرقم الوطني للزوج (رب الأسرة - 11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={createForm.husbandNationalNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCreateForm({ ...createForm, husbandNationalNumber: val });
                      void lookupCitizenPreview(val, setCreateHusbandCitizen);
                    }}
                    placeholder="01001000001"
                    className={`${inputCls} font-mono`}
                  />
                  {createHusbandCitizen && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {createHusbandCitizen.fullName}
                      {createHusbandCitizen.dateOfBirth ? ` • الميلاد: ${formatDate(createHusbandCitizen.dateOfBirth)}` : ""}
                      {createHusbandCitizen.maritalStatus ? ` • ${formatMaritalStatusArabic(createHusbandCitizen.maritalStatus)}` : ""}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الرقم الوطني للزوجة (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={createForm.wifeNationalNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCreateForm({ ...createForm, wifeNationalNumber: val });
                      void lookupCitizenPreview(val, setCreateWifeCitizen);
                    }}
                    placeholder="01001000002"
                    className={`${inputCls} font-mono`}
                  />
                  {createWifeCitizen && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {createWifeCitizen.fullName}
                      {createWifeCitizen.dateOfBirth ? ` • الميلاد: ${formatDate(createWifeCitizen.dateOfBirth)}` : ""}
                      {createWifeCitizen.maritalStatus ? ` • ${formatMaritalStatusArabic(createWifeCitizen.maritalStatus)}` : ""}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      رقم عقد الزواج *
                    </label>
                    <input
                      type="text"
                      required
                      value={createForm.marriageContractNumber}
                      onChange={(e) => setCreateForm({ ...createForm, marriageContractNumber: e.target.value })}
                      placeholder="مثلاً: MAR-2026-001"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      تاريخ الزواج *
                    </label>
                    <DateInput
                      required
                      value={createForm.marriageDate}
                      onChange={(val) => setCreateForm({ ...createForm, marriageDate: val })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    صورة / مسح عقد الزواج (اختياري)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex-1 flex items-center justify-center gap-2 p-3 border-2 border-dashed border-[#E7EEEB] dark:border-[#BFE5DF]/25 rounded-2xl hover:border-[#147A77] cursor-pointer transition-all bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={handleCreateDocUpload}
                        disabled={uploadingCreateDoc}
                      />
                      {uploadingCreateDoc ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#147A77]" />
                      ) : (
                        <Upload className="w-4 h-4 text-[#6D898A] dark:text-[#BFE5DF]" />
                      )}
                      <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF] font-medium">
                        {uploadingCreateDoc
                          ? "جاري رفع الوثيقة..."
                          : createForm.contractPhotoUrl
                          ? "تم إرفاق صورة العقد (انقر للتغيير)"
                          : "رفع صورة أو PDF لعقد الزواج"}
                      </span>
                    </label>
                  </div>
                  {createForm.contractPhotoUrl && (
                    <div className="mt-2 p-2.5 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-2xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                            {createDocFileName || "تم إرفاق وثيقة عقد الزواج بنجاح"}
                          </p>
                          <p className="text-[10px] text-emerald-700 dark:text-emerald-300">
                            تم حفظ الوثيقة وجاهزة للاعتماد
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCreateForm((prev) => ({ ...prev, contractPhotoUrl: "" }));
                          setCreateDocFileName("");
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors shrink-0 cursor-pointer"
                      >
                        إزالة
                      </button>
                    </div>
                  )}
                </div>

                {modalError && (
                  <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl space-y-2">
                    <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold">{modalError}</p>
                        {modalError.includes("يمتلك بالفعل بطاقة عائلية") && (
                          <p className="text-[11px] opacity-85 mt-1">
                            يمتلك الزوج بطاقة عائلية نشطة. أضف الزوجة على القيد القائم أو استعرض بطاقته.
                          </p>
                        )}
                      </div>
                    </div>

                    {modalError.includes("يمتلك بالفعل بطاقة عائلية") && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rose-200/60 dark:border-rose-700/40">
                        <button
                          type="button"
                          onClick={() => {
                            const hNum = createForm.husbandNationalNumber;
                            const wNum = createForm.wifeNationalNumber;
                            const cNum = createForm.marriageContractNumber;
                            const mDate = createForm.marriageDate;
                            const cUrl = createForm.contractPhotoUrl;
                            const cFileName = createDocFileName;
                            setCreateModalOpen(false);
                            setModalError(null);
                            setAddWifeForm({
                              husbandNationalNumber: hNum,
                              wifeNationalNumber: wNum,
                              marriageContractNumber: cNum,
                              marriageDate: mDate,
                              contractPhotoUrl: cUrl,
                            });
                            setAddWifeDocFileName(cFileName);
                            setAddWifeModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <HeartHandshake className="w-3.5 h-3.5" />
                          <span>نقل البيانات إلى إضافة زوجة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const hNum = createForm.husbandNationalNumber;
                            setCreateModalOpen(false);
                            setModalError(null);
                            setViewScope("all");
                            setSearchTerm(hNum);
                          }}
                          className="hw-pill-btn !px-3 !py-1.5 text-xs"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>عرض بطاقة الزوج في الجدول</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={closeCreateModal}
                    className="hw-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>إنشاء القيد وإصدار البطاقة</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {addWifeModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeAddWifeModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                    <HeartHandshake className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    إضافة زوجة لقيد عائلي قائم
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeAddWifeModal}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddWifeSubmit} autoComplete="off" className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الرقم الوطني للزوج (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={addWifeForm.husbandNationalNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddWifeForm({ ...addWifeForm, husbandNationalNumber: val });
                      void lookupCitizenPreview(val, setAddWifeHusbandCitizen);
                    }}
                    placeholder="01001000001"
                    className={`${inputCls} font-mono`}
                  />
                  {addWifeHusbandCitizen && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {addWifeHusbandCitizen.fullName}
                      {addWifeHusbandCitizen.maritalStatus ? ` • ${formatMaritalStatusArabic(addWifeHusbandCitizen.maritalStatus)}` : ""}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الرقم الوطني للزوجة الجديدة (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={addWifeForm.wifeNationalNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddWifeForm({ ...addWifeForm, wifeNationalNumber: val });
                      void lookupCitizenPreview(val, setAddWifeCitizen);
                    }}
                    placeholder="01001000002"
                    className={`${inputCls} font-mono`}
                  />
                  {addWifeCitizen && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {addWifeCitizen.fullName}
                      {addWifeCitizen.dateOfBirth ? ` • الميلاد: ${formatDate(addWifeCitizen.dateOfBirth)}` : ""}
                      {addWifeCitizen.maritalStatus ? ` • ${formatMaritalStatusArabic(addWifeCitizen.maritalStatus)}` : ""}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      رقم عقد الزواج *
                    </label>
                    <input
                      type="text"
                      required
                      value={addWifeForm.marriageContractNumber}
                      onChange={(e) => setAddWifeForm({ ...addWifeForm, marriageContractNumber: e.target.value })}
                      placeholder="مثلاً: MAR-2026-002"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      تاريخ الزواج *
                    </label>
                    <DateInput
                      required
                      value={addWifeForm.marriageDate}
                      onChange={(val) => setAddWifeForm({ ...addWifeForm, marriageDate: val })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    صورة / مسح عقد الزواج (اختياري)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex-1 flex items-center justify-center gap-2 p-3 border-2 border-dashed border-[#E7EEEB] dark:border-[#BFE5DF]/25 rounded-2xl hover:border-emerald-600 cursor-pointer transition-all bg-[#F1F6F4]/60 dark:bg-[#07383B]/60">
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={handleAddWifeDocUpload}
                        disabled={uploadingAddWifeDoc}
                      />
                      {uploadingAddWifeDoc ? (
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      ) : (
                        <Upload className="w-4 h-4 text-[#6D898A] dark:text-[#BFE5DF]" />
                      )}
                      <span className="text-xs text-[#456A6D] dark:text-[#BFE5DF] font-medium">
                        {uploadingAddWifeDoc
                          ? "جاري رفع الوثيقة..."
                          : addWifeForm.contractPhotoUrl
                          ? "تم إرفاق صورة العقد (انقر للتغيير)"
                          : "رفع صورة أو PDF لعقد الزواج"}
                      </span>
                    </label>
                  </div>
                  {addWifeForm.contractPhotoUrl && (
                    <div className="mt-2 p-2.5 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-2xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                            {addWifeDocFileName || "تم إرفاق وثيقة عقد الزواج بنجاح"}
                          </p>
                          <p className="text-[10px] text-emerald-700 dark:text-emerald-300">
                            تم حفظ الوثيقة وجاهزة للاعتماد
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAddWifeForm((prev) => ({ ...prev, contractPhotoUrl: "" }));
                          setAddWifeDocFileName("");
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors shrink-0 cursor-pointer"
                      >
                        إزالة
                      </button>
                    </div>
                  )}
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={closeAddWifeModal}
                    className="hw-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>توثيق وإضافة</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {renewModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeRenewModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF]">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    تجديد بطاقة عائلية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeRenewModal}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleRenewSubmit} autoComplete="off" className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    رقم القيد / البطاقة العائلية (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={renewForm.familyNumber}
                    onChange={(e) =>
                      setRenewForm({
                        ...renewForm,
                        familyNumber: normalizeDigits(e.target.value).slice(0, 11),
                      })
                    }
                    placeholder="02001000001"
                    className={`${inputCls} font-mono`}
                  />
                  {(() => {
                    const matchedFam = families.find(
                      (f) => f.familyNumber.trim() === renewForm.familyNumber.trim()
                    );
                    if (!matchedFam) return null;
                    return (
                      <div className="mt-2 p-2.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 text-[11px] text-emerald-900 dark:text-emerald-200">
                        <div className="font-bold">رب الأسرة: {matchedFam.headOfFamilyFullName}</div>
                        <div className="font-mono mt-0.5">
                          الانتهاء: {formatDate(matchedFam.expiryDate)} • الأفراد: {matchedFam.activeMembersCount}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={closeRenewModal}
                    className="hw-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تأكيد التجديد</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewCardFamily && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setViewCardFamily(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/70 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[95vh] overflow-y-auto space-y-5"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    البطاقة العائلية الإلكترونية (معاينة رقمية رسمية)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewCardFamily(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="w-full bg-[#052F31] dark:bg-[#07383B] text-white p-6 rounded-xl relative overflow-hidden border border-emerald-500/30">
                <div className="flex justify-between items-start border-b border-white/20 pb-4 mb-4">
                  <div>
                    <p className="text-[11px] text-white/80 font-bold tracking-wide">الجمهورية اليمنية • وزارة الداخلية</p>
                    <p className="text-sm font-extrabold text-white mt-0.5">مصلحة الأحوال المدنية والسجل المدني</p>
                    <p className="text-[9px] text-emerald-300 font-mono tracking-wider mt-0.5">
                      REPUBLIC OF YEMEN • CIVIL REGISTRY AUTHORITY • FAMILY CARD
                    </p>
                  </div>

                  <div className="text-left bg-white/10 px-3.5 py-2 rounded-xl border border-white/20 backdrop-blur-xs">
                    <span className="text-[10px] text-emerald-200 font-bold block">رقم القيد العائلي</span>
                    <span className="text-base font-black font-mono tabular-nums tracking-wider text-white">
                      {viewCardFamily.familyNumber}
                    </span>
                  </div>
                </div>

                <div className="bg-white/10 rounded-xl p-4 border border-white/15 mb-4">
                  <div className="flex items-center gap-2 mb-2 pb-1.5 border-b border-white/15">
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    <span className="text-xs font-black text-emerald-200">بيانات رب الأسرة (الزوج)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-white/70 block">الاسم الرباعي واللقب:</span>
                      <span className="font-extrabold text-white text-sm block">
                        {viewCardFamily.headOfFamilyFullName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-white/70 block">الرقم الوطني الدائم:</span>
                      <span className="font-mono tabular-nums font-black text-emerald-300 text-sm tracking-wider block">
                        {viewCardFamily.headOfFamilyNationalNumber}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white/10 rounded-xl p-4 border border-white/15 mb-4">
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-white/15">
                    <div className="flex items-center gap-2">
                      <HeartHandshake className="w-4 h-4 text-pink-300" />
                      <span className="text-xs font-black text-pink-200">الزوجة / الزوجات المشمولات في القيد</span>
                    </div>
                    <span className="text-[10px] bg-pink-500/20 text-pink-200 px-2 py-0.5 rounded-full font-bold">
                      {viewCardFamily.members?.filter((m) => m.relationshipType === "Wife").length || 0} زوجة
                    </span>
                  </div>

                  <div className="space-y-2">
                    {viewCardFamily.members?.filter((m) => m.relationshipType === "Wife").length > 0 ? (
                      viewCardFamily.members
                        ?.filter((m) => m.relationshipType === "Wife")
                        .map((wife, idx) => (
                          <div
                            key={wife.id || idx}
                            className="bg-black/20 rounded-xl p-2.5 flex items-center justify-between border border-white/10 text-xs"
                          >
                            <div>
                              <span className="font-bold text-white block">{wife.fullName}</span>
                              <span className="font-mono text-[11px] text-emerald-300 block">
                                الرقم الوطني: {wife.nationalNumber}
                              </span>
                            </div>
                            <div className="text-left">
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                                  wife.status === "Active"
                                    ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/40"
                                    : "bg-rose-500/30 text-rose-200 border border-rose-400/40"
                                }`}
                              >
                                {getFamilyMemberStatusLabel(wife.status, wife.relationshipType)}
                              </span>
                            </div>
                          </div>
                        ))
                    ) : (
                      <div className="text-center py-2 text-white/60 text-xs">
                        لا توجد زوجة مقيدة حالياً في هذا السجل العائلي
                      </div>
                    )}
                  </div>
                </div>

                {viewCardFamily.members?.some((m) => m.relationshipType === "Son" || m.relationshipType === "Daughter") && (
                  <div className="bg-white/10 rounded-xl p-4 border border-white/15 mb-4">
                    <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-white/15">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-sky-300" />
                        <span className="text-xs font-black text-sky-200">الأبناء والبنات المشمولون</span>
                      </div>
                      <span className="text-[10px] bg-sky-500/20 text-sky-200 px-2 py-0.5 rounded-full font-bold">
                        {
                          viewCardFamily.members?.filter(
                            (m) => m.relationshipType === "Son" || m.relationshipType === "Daughter"
                          ).length
                        }{" "}
                        أفراد
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {viewCardFamily.members
                        ?.filter((m) => m.relationshipType === "Son" || m.relationshipType === "Daughter")
                        .map((child, idx) => (
                          <div
                            key={child.id || idx}
                            className="bg-black/20 rounded-xl p-2 border border-white/10 text-xs flex justify-between items-center"
                          >
                            <div>
                              <span className="font-bold text-white block">{child.fullName}</span>
                              <span className="font-mono text-[10px] text-white/70 block">
                                {child.relationshipType === "Son" ? "ابن" : "ابنة"} • {child.nationalNumber}
                              </span>
                            </div>
                            <span dir="ltr" className="text-[10px] font-mono text-white/60 inline-block">
                              {formatDate(child.dateOfBirth)}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-white/20 pt-3 flex flex-wrap justify-between items-center gap-3 text-[11px] text-white/80 relative z-10">
                  <div className="space-y-0.5">
                    <div>
                      <span className="text-white/60">فرع الإصدار: </span>
                      <span className="font-bold text-white">
                        {viewCardFamily.branchName || "مصلحة الأحوال المدنية"}
                      </span>
                    </div>
                    <div>
                      <span className="text-white/60">تاريخ الإصدار والانتهاء: </span>
                      <span className="font-mono text-emerald-200">
                        <span dir="ltr" className="inline-block">
                          {formatDate(viewCardFamily.issueDate)}
                        </span>{" "}
                        -{" "}
                        <span dir="ltr" className="inline-block">
                          {formatDate(viewCardFamily.expiryDate)}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-left font-mono text-[10px] text-emerald-200 bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                      <span className="block font-bold">وثيقة رقمية معتمدة</span>
                      <span>OFFICIAL YEMEN RECORD</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQrModalFamily(viewCardFamily)}
                      title="عرض رمز QR للبطاقة"
                      aria-label="عرض رمز QR للبطاقة"
                      className="w-11 h-11 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 cursor-pointer shadow-sm ring-1 ring-white/40 transition-all duration-150 hover:scale-105 hover:shadow-md hover:ring-2 hover:ring-emerald-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#052F31]"
                    >
                      <QRCodeSVG
                        value={getFamilyVerificationUrl(viewCardFamily)}
                        size={36}
                        level="L"
                        includeMargin={false}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrModalFamily(viewCardFamily)}
                    className="hw-pill-btn !px-3.5 !py-2 text-xs"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                    <span>فحص رمز QR للبطاقة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="hw-coral-btn !px-4 !py-2"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة البطاقة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = viewCardFamily;
                      setViewCardFamily(null);
                      setSelectedFamilyDetails(target);
                    }}
                    className="hw-pill-btn !px-3.5 !py-2 text-xs"
                  >
                    <Users className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300" />
                    <span>إدارة شجرة أفراد الأسرة</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setViewCardFamily(null)}
                  className="hw-pill-btn !px-4 !py-2 text-xs"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedFamilyDetails && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setSelectedFamilyDetails(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto space-y-6"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#147A77] dark:text-[#BFE5DF]" />
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    سجل الأسرة التفصيلي وشجرة الأعضاء (قيد: {selectedFamilyDetails.familyNumber})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFamilyDetails(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="hw-hero-card rounded-xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <span className="text-[10px] text-[#BFE5DF]/80 block">رب الأسرة:</span>
                  <span className="font-black text-lg text-white block">
                    {selectedFamilyDetails.headOfFamilyFullName}
                  </span>
                  <span className="font-mono text-xs text-emerald-300">
                    الرقم الوطني: {selectedFamilyDetails.headOfFamilyNationalNumber}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="bg-white/10 px-3 py-1.5 rounded-xl border border-white/20">
                    <span className="text-white/70 block text-[10px]">فرع القيد:</span>
                    <span className="font-bold text-white">
                      {selectedFamilyDetails.branchName || "الأحوال المدنية"}
                    </span>
                  </div>
                  <div className="bg-white/10 px-3 py-1.5 rounded-xl border border-white/20">
                    <span className="text-white/70 block text-[10px]">الصلاحية:</span>
                    <span className="font-mono text-white">
                      <span dir="ltr" className="inline-block">
                        {formatDate(selectedFamilyDetails.issueDate)}
                      </span>{" "}
                      -{" "}
                      <span dir="ltr" className="inline-block">
                        {formatDate(selectedFamilyDetails.expiryDate)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-xs text-[#163D42] dark:text-[#BFE5DF]">
                  أفراد الأسرة المسجلين بالقيد ({selectedFamilyDetails.members?.length || 0}):
                </h4>

                <div className="space-y-2">
                  {selectedFamilyDetails.members && selectedFamilyDetails.members.length > 0 ? (
                    selectedFamilyDetails.members.map((m) => {
                      const isHead = m.relationshipType === "Head";
                      const isWife = m.relationshipType === "Wife";
                      const isSon = m.relationshipType === "Son";
                      const isDaughter = m.relationshipType === "Daughter";

                      return (
                        <div
                          key={m.id}
                          className="hw-glass-subtle p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-white/80 dark:bg-[#052F31] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 flex items-center justify-center shrink-0">
                              {isHead && <ShieldCheck className="w-5 h-5 text-[#052F31] dark:text-[#BFE5DF]" />}
                              {isWife && <Heart className="w-5 h-5 text-pink-600 dark:text-pink-400" />}
                              {isSon && <Baby className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
                              {isDaughter && <Baby className="w-5 h-5 text-pink-500 dark:text-pink-300" />}
                            </div>

                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-xs text-[#163D42] dark:text-white">
                                  {m.fullName}
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#052F31] dark:text-[#BFE5DF]">
                                  {isHead
                                    ? "رب الأسرة"
                                    : isWife
                                    ? "زوجة"
                                    : isSon
                                    ? "ابن"
                                    : isDaughter
                                    ? "ابنة"
                                    : m.relationshipType}
                                </span>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    m.status === "Active"
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : m.status === "Divorced"
                                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                      : m.status === "Deceased"
                                      ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  }`}
                                >
                                  {getFamilyMemberStatusLabel(m.status, m.relationshipType)}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70 font-mono tabular-nums mt-0.5">
                                الرقم الوطني: {m.nationalNumber} • الميلاد:{" "}
                                <span dir="ltr" className="inline-block">
                                  {formatDate(m.dateOfBirth)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {!isHead && (
                            <button
                              type="button"
                              onClick={() => {
                                setStatusUpdateModal({
                                  familyMemberId: m.id,
                                  personName: m.fullName,
                                  currentStatus: m.status,
                                  relationshipType: m.relationshipType,
                                });
                                setNewMemberStatus(
                                  m.status === "Divorced" || m.status === "Deceased" || m.status === "Separated"
                                    ? m.status
                                    : "Active"
                                );
                                setLeftAtDate(normalizeDateForInput(m.leftAt));
                              }}
                              className="hw-pill-btn !px-3 !py-1.5 text-[11px]"
                            >
                              تعديل الحالة
                            </button>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-[#6D898A] dark:text-[#BFE5DF]/65 text-xs">
                      لا يوجد أفراد مسجلين في هذا القيد.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrModalFamily(selectedFamilyDetails)}
                    className="hw-pill-btn !px-3.5 !py-2 text-xs"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                    <span>فحص رمز QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="hw-coral-btn !px-4 !py-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة السجل</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedFamilyDetails(null)}
                  className="hw-pill-btn !px-4 !py-2 text-xs"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {statusUpdateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeStatusUpdateModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/70 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 space-y-4"
            >
              <div className="flex justify-between items-center pb-2 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <h3 className="font-extrabold text-[#163D42] dark:text-white text-sm">
                  تحديث حالة الفرد ({statusUpdateModal.personName})
                </h3>
                <button
                  type="button"
                  onClick={closeStatusUpdateModal}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateStatusSubmit} autoComplete="off" className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الحالة الجديدة *
                  </label>
                  <select
                    value={newMemberStatus}
                    onChange={(e) => {
                      const next = e.target.value as FamilyMemberStatus;
                      setNewMemberStatus(next);
                      if (next === "Active") {
                        setLeftAtDate("");
                      }
                    }}
                    className={inputCls}
                  >
                    {getMemberStatusOptions(
                      statusUpdateModal.relationshipType,
                      statusUpdateModal.currentStatus
                    ).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {newMemberStatus !== "Active" && (
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      تاريخ الانفصال / الوفاة / المغادرة (اختياري)
                    </label>
                    <DateInput
                      value={leftAtDate}
                      onChange={(val) => setLeftAtDate(val)}
                    />
                  </div>
                )}

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={closeStatusUpdateModal}
                    className="hw-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ التعديل</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {qrModalFamily && (
        <QrCodeModal
          isOpen={!!qrModalFamily}
          onClose={() => setQrModalFamily(null)}
          title="رمز التحقق للقيد والبطاقة العائلية"
          documentType="البطاقة العائلية الرسمية"
          documentNumber={qrModalFamily.familyNumber}
          holderName={qrModalFamily.headOfFamilyFullName}
          qrPayload={qrModalFamily.verificationUrl || qrModalFamily.qrCodePayload || qrModalFamily.familyNumber}
        />
      )}
    </div>
  );
}

export default function FamilyRecordsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
          جاري تحميل القيود العائلية...
        </div>
      }
    >
      <FamiliesContent />
    </Suspense>
  );
}
