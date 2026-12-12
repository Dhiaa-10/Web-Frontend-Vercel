"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CreditCard,
  Search,
  Plus,
  RefreshCw,
  Eye,
  History,
  CheckCircle2,
  Clock,
  RotateCcw,
  Printer,
  X,
  Loader2,
  ShieldCheck,
  QrCode,
  User,
  Building2,
  Upload,
  Camera,
  AlertCircle,
  UserCheck,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { apiGetCitizenAccountStatus } from "@/lib/api/authService";
import { filesService } from "@/lib/api/filesService";
import {
  NationalIdCardDto,
  IssueNationalIdCardCommand,
  RenewNationalIdCardCommand,
  UpdatePersonDataCommand,
  GenderType,
  MaritalStatusType,
} from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { QrCodeModal } from "@/components/shared/QrCodeModal";
import { DateInput } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

interface IssueFormState {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  gender: GenderType | "";
  bloodGroup: string;
  maritalStatus: MaritalStatusType | "";
  nationality: string;
  governorate: string;
  district: string;
  addressDetails: string;
  photoUrl: string;
}

interface RenewFormState {
  nationalNumber: string;
  maritalStatus: MaritalStatusType | "";
  governorate: string;
  district: string;
  addressDetails: string;
  photoUrl: string;
}

interface EditFormState {
  nationalNumber: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  maritalStatus: MaritalStatusType | "";
  bloodGroup: string;
  governorate: string;
  district: string;
  addressDetails: string;
  photoUrl: string;
}

const createEmptyIssueForm = (): IssueFormState => ({
  firstName: "",
  fatherName: "",
  grandfatherName: "",
  familyName: "",
  dateOfBirth: "",
  placeOfBirth: "",
  gender: "",
  bloodGroup: "",
  maritalStatus: "",
  nationality: "",
  governorate: "",
  district: "",
  addressDetails: "",
  photoUrl: "",
});

const createEmptyRenewForm = (): RenewFormState => ({
  nationalNumber: "",
  maritalStatus: "",
  governorate: "",
  district: "",
  addressDetails: "",
  photoUrl: "",
});

const createEmptyEditForm = (): EditFormState => ({
  nationalNumber: "",
  firstName: "",
  fatherName: "",
  grandfatherName: "",
  familyName: "",
  dateOfBirth: "",
  placeOfBirth: "",
  maritalStatus: "",
  bloodGroup: "",
  governorate: "",
  district: "",
  addressDetails: "",
  photoUrl: "",
});

function normalizeDateForInput(val?: string | null): string {
  if (!val || val === "—") return "";
  const formatted = formatDate(val);
  return formatted === "—" ? "" : formatted;
}

function IdCardsContent() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const searchParams = useSearchParams();
  const queryNid = searchParams.get("nid") || "";

  // Data states
  const [cards, setCards] = useState<NationalIdCardDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");
  const [modalError, setModalError] = useState<string | null>(null);

  // Modals
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueMode, setIssueMode] = useState<"existing" | "new">("new");
  const [existingNationalNumber, setExistingNationalNumber] = useState("");
  const [lookingUpExisting, setLookingUpExisting] = useState(false);
  const [existingPersonLookup, setExistingPersonLookup] = useState<{
    personId: string;
    fullName: string;
    nationalNumber: string;
    hasActiveCard: boolean;
    hasAccount: boolean;
    accountStatus?: string | null;
  } | null>(null);
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [viewCardModal, setViewCardModal] = useState<NationalIdCardDto | null>(null);
  const [qrModalCard, setQrModalCard] = useState<NationalIdCardDto | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyCards, setHistoryCards] = useState<NationalIdCardDto[]>([]);
  const [historyNationalNumber, setHistoryNationalNumber] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Upload photo states
  const [uploadingIssuePhoto, setUploadingIssuePhoto] = useState(false);
  const [uploadingRenewPhoto, setUploadingRenewPhoto] = useState(false);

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

  const branchCivilRegistryDefault = user?.branchId || "";

  // Form: Issue Card
  const [issueForm, setIssueForm] = useState<IssueFormState>(createEmptyIssueForm);

  // Form: Renew Card
  const [renewForm, setRenewForm] = useState<RenewFormState>(createEmptyRenewForm);

  // Form: Edit Person Data
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [uploadingEditPhoto, setUploadingEditPhoto] = useState(false);
  const [searchingCitizenForEdit, setSearchingCitizenForEdit] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>(createEmptyEditForm);

  const openIssueModal = () => {
    setIssueForm(createEmptyIssueForm());
    setExistingPersonLookup(null);
    setExistingNationalNumber("");
    setIssueMode("new");
    setModalError(null);
    setUploadingIssuePhoto(false);
    setIssueModalOpen(true);
  };

  const closeIssueModal = () => {
    setIssueModalOpen(false);
    setIssueForm(createEmptyIssueForm());
    setExistingPersonLookup(null);
    setExistingNationalNumber("");
    setModalError(null);
    setUploadingIssuePhoto(false);
  };

  const closeRenewModal = () => {
    setRenewModalOpen(false);
    setRenewForm(createEmptyRenewForm());
    setModalError(null);
    setUploadingRenewPhoto(false);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditForm(createEmptyEditForm());
    setModalError(null);
    setUploadingEditPhoto(false);
  };

  // Helper: Calculate Days Remaining until card expiry
  const getDaysRemaining = (expiryDateStr?: string): number => {
    if (!expiryDateStr) return 0;
    const expiry = new Date(expiryDateStr);
    const today = new Date();
    expiry.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffMs = expiry.getTime() - today.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  };

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingEditPhoto(true);
    try {
      const path = await filesService.uploadPhoto(file);
      setEditForm((prev) => ({ ...prev, photoUrl: path }));
      showNotification("success", "تم رفع الصورة الشخصية بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.";
      showNotification("error", msg);
    } finally {
      setUploadingEditPhoto(false);
    }
  };

  const handleOpenEditPerson = (card?: NationalIdCardDto) => {
    setModalError(null);
    setUploadingEditPhoto(false);
    if (card) {
      const parts = card.fullName ? card.fullName.trim().split(/\s+/) : [];
      setEditForm({
        nationalNumber: card.nationalNumber,
        firstName: (card as any).firstName || parts[0] || "",
        fatherName: (card as any).fatherName || parts[1] || "",
        grandfatherName: (card as any).grandfatherName || parts[2] || parts[1] || "",
        familyName:
          (card as any).familyName ||
          (parts.length > 3 ? parts.slice(3).join(" ") : parts[parts.length - 1] || ""),
        dateOfBirth: normalizeDateForInput(card.dateOfBirth),
        placeOfBirth: card.placeOfBirth && card.placeOfBirth !== "—" ? card.placeOfBirth : "",
        maritalStatus: (card.maritalStatus as MaritalStatusType) || "",
        bloodGroup: card.bloodGroup || "",
        governorate: card.governorate && card.governorate !== "—" ? card.governorate : "",
        district: card.district && card.district !== "—" ? card.district : "",
        addressDetails: card.addressDetails || "",
        photoUrl: card.photoUrl || "",
      });

      civilRegistryService
        .searchCitizenByNationalId(card.nationalNumber)
        .then((c) => {
          if (c) {
            setEditForm((prev) => ({
              ...prev,
              firstName: prev.firstName || c.firstName,
              fatherName: prev.fatherName || c.fatherName,
              grandfatherName: prev.grandfatherName || c.grandfatherName,
              familyName: prev.familyName || c.familyName,
              dateOfBirth: normalizeDateForInput(c.dateOfBirth) || prev.dateOfBirth,
              placeOfBirth: c.placeOfBirth && c.placeOfBirth !== "—" ? c.placeOfBirth : prev.placeOfBirth,
              maritalStatus: (c.maritalStatus as MaritalStatusType) || prev.maritalStatus,
              governorate: c.governorate && c.governorate !== "—" ? c.governorate : prev.governorate,
              district: c.district && c.district !== "—" ? c.district : prev.district,
              addressDetails: c.addressDetails || prev.addressDetails,
              photoUrl: prev.photoUrl || c.photoUrl || "",
            }));
          }
        })
        .catch(() => {});
    } else {
      setEditForm(createEmptyEditForm());
    }
    setEditModalOpen(true);
  };

  const handleSearchCitizenForEdit = async (natNum: string) => {
    if (!natNum || natNum.trim().length !== 11) {
      showNotification("error", "يرجى إدخال رقم وطني صحيح مكون من 11 رقماً.");
      return;
    }
    setSearchingCitizenForEdit(true);
    setModalError(null);
    try {
      const matched = cards.find((c) => c.nationalNumber === natNum.trim());
      const citizen = await civilRegistryService.searchCitizenByNationalId(natNum.trim());
      if (citizen) {
        setEditForm((prev) => ({
          ...prev,
          firstName: citizen.firstName || (matched ? matched.fullName.split(" ")[0] : prev.firstName),
          fatherName: citizen.fatherName || (matched ? matched.fullName.split(" ")[1] : prev.fatherName),
          grandfatherName:
            citizen.grandfatherName || (matched ? matched.fullName.split(" ")[2] : prev.grandfatherName),
          familyName: citizen.familyName || (matched ? matched.fullName.split(" ")[3] : prev.familyName),
          dateOfBirth: normalizeDateForInput(citizen.dateOfBirth) || prev.dateOfBirth,
          placeOfBirth:
            citizen.placeOfBirth && citizen.placeOfBirth !== "—" ? citizen.placeOfBirth : prev.placeOfBirth,
          maritalStatus: (citizen.maritalStatus as MaritalStatusType) || prev.maritalStatus,
          governorate:
            citizen.governorate && citizen.governorate !== "—" ? citizen.governorate : prev.governorate,
          district: citizen.district && citizen.district !== "—" ? citizen.district : prev.district,
          addressDetails: citizen.addressDetails || prev.addressDetails,
          photoUrl: citizen.photoUrl || (matched ? matched.photoUrl || "" : prev.photoUrl),
        }));
        showNotification("info", `تم استرجاع بيانات المواطن: ${citizen.fullName}`);
      } else if (matched) {
        const parts = matched.fullName.trim().split(/\s+/);
        setEditForm((prev) => ({
          ...prev,
          firstName: parts[0] || "",
          fatherName: parts[1] || "",
          grandfatherName: parts[2] || parts[1] || "",
          familyName: parts.length > 3 ? parts.slice(3).join(" ") : parts[parts.length - 1] || "",
          photoUrl: matched.photoUrl || "",
        }));
        showNotification("info", `تم استرجاع بيانات البطاقة: ${matched.fullName}`);
      } else {
        showNotification("error", "لم يتم العثور على قيد مواطن نشط بهذا الرقم الوطني.");
      }
    } catch {
      showNotification("error", "فشل استرجاع بيانات المواطن.");
    } finally {
      setSearchingCitizenForEdit(false);
    }
  };

  const handleEditPersonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.nationalNumber || editForm.nationalNumber.trim().length !== 11) {
      showNotification("error", "يرجى إدخال رقم وطني صحيح مكون من 11 رقماً.");
      return;
    }
    if (!editForm.firstName || !editForm.fatherName || !editForm.familyName) {
      showNotification("error", "يرجى ملء الاسم الرباعي كاملاً للمواطن.");
      return;
    }
    if (!editForm.dateOfBirth) {
      showNotification("error", "يرجى تحديد تاريخ الميلاد بصيغة YYYY-MM-DD.");
      return;
    }
    if (!editForm.maritalStatus) {
      showNotification("error", "يرجى اختيار الحالة الاجتماعية.");
      return;
    }
    if (!editForm.bloodGroup) {
      showNotification("error", "يرجى اختيار فصيلة الدم.");
      return;
    }

    setSubmitting(true);
    setModalError(null);
    try {
      const cmd: UpdatePersonDataCommand = {
        nationalNumber: editForm.nationalNumber.trim(),
        firstName: editForm.firstName.trim(),
        fatherName: editForm.fatherName.trim(),
        grandfatherName: editForm.grandfatherName.trim() || editForm.fatherName.trim(),
        familyName: editForm.familyName.trim(),
        dateOfBirth: editForm.dateOfBirth,
        placeOfBirth: editForm.placeOfBirth.trim(),
        maritalStatus: editForm.maritalStatus,
        bloodGroup: editForm.bloodGroup,
        governorate: editForm.governorate.trim(),
        district: editForm.district.trim(),
        addressDetails: editForm.addressDetails.trim(),
        photoUrl: editForm.photoUrl || undefined,
      };

      const updated = await civilRegistryService.updatePersonData(cmd);
      setCards((prev) =>
        prev.map((c) =>
          c.nationalNumber === cmd.nationalNumber
            ? {
                ...c,
                ...updated,
                fullName:
                  updated?.fullName ||
                  `${cmd.firstName} ${cmd.fatherName} ${cmd.grandfatherName} ${cmd.familyName}`.trim(),
                photoUrl: cmd.photoUrl !== undefined ? cmd.photoUrl : c.photoUrl,
              }
            : c
        )
      );
      closeEditModal();
      showNotification(
        "success",
        `تم تحديث وتعديل بيانات المواطن والبطاقة الشخصية للرقم الوطني [${cmd.nationalNumber}] بنجاح، وتبقى صلاحية البطاقة كما هي دون تغيير.`
      );
      if (updated) {
        setViewCardModal(updated);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تحديث بيانات المواطن.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenRenew = (card?: NationalIdCardDto) => {
    setModalError(null);
    setUploadingRenewPhoto(false);
    if (card) {
      setRenewForm({
        nationalNumber: card.nationalNumber,
        maritalStatus: (card.maritalStatus as MaritalStatusType) || "",
        governorate: card.governorate && card.governorate !== "—" ? card.governorate : "",
        district: card.district && card.district !== "—" ? card.district : "",
        addressDetails: card.addressDetails || "",
        photoUrl: card.photoUrl || "",
      });
    } else {
      setRenewForm(createEmptyRenewForm());
    }
    setRenewModalOpen(true);
  };

  const handleIssuePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingIssuePhoto(true);
    try {
      const path = await filesService.uploadPhoto(file);
      setIssueForm((prev) => ({ ...prev, photoUrl: path }));
      showNotification("success", "تم رفع الصورة الشخصية بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.";
      showNotification("error", msg);
    } finally {
      setUploadingIssuePhoto(false);
    }
  };

  const handleRenewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingRenewPhoto(true);
    try {
      const path = await filesService.uploadPhoto(file);
      setRenewForm((prev) => ({ ...prev, photoUrl: path }));
      showNotification("success", "تم رفع الصورة الشخصية بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.";
      showNotification("error", msg);
    } finally {
      setUploadingRenewPhoto(false);
    }
  };

  const fetchCards = async () => {
    setLoading(true);
    try {
      const data = await civilRegistryService.getNationalIdCards();
      setCards(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل جلب قائمة البطاقات الشخصية من الباكند.";
      showNotification("error", msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCards();
  }, []);

  useAutoRefresh(fetchCards);

  const lookupExistingPerson = async (nidToLookup?: string) => {
    const q = (nidToLookup ?? existingNationalNumber).trim();
    if (!q || q.length !== 11) {
      showNotification("error", "يرجى إدخال الرقم الوطني الصحيح (11 رقماً).");
      return;
    }

    setLookingUpExisting(true);
    setModalError(null);
    setExistingPersonLookup(null);
    try {
      const [statusRes, historyCards] = await Promise.all([
        apiGetCitizenAccountStatus(q),
        civilRegistryService.getNationalIdCardHistory(q).catch(() => []),
      ]);

      if (!statusRes.isSuccess || !statusRes.data) {
        showNotification("error", statusRes.message || "لم يتم العثور على قيد مدني بهذا الرقم الوطني.");
        return;
      }

      const hasActiveCard = historyCards.some((c) => c.status === "Active");
      setExistingPersonLookup({
        personId: statusRes.data.personId,
        fullName: statusRes.data.personFullName,
        nationalNumber: statusRes.data.nationalNumber,
        hasActiveCard,
        hasAccount: statusRes.data.hasRegisteredAccount,
        accountStatus: statusRes.data.status,
      });

      if (hasActiveCard) {
        setModalError(
          "هذا المواطن يملك بطاقة شخصية نشطة وسارية مسبقاً؛ استخدم خيار «تجديد بطاقة قائمة» بدلاً من الإصدار الجديد."
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر البحث عن بيانات المواطن.";
      showNotification("error", msg);
    } finally {
      setLookingUpExisting(false);
    }
  };

  useEffect(() => {
    if (queryNid && /^\d{11}$/.test(queryNid.trim())) {
      setIssueMode("existing");
      setExistingNationalNumber(queryNid.trim());
      setIssueModalOpen(true);
      lookupExistingPerson(queryNid.trim());
    }
  }, [queryNid]);

  const branchCards = React.useMemo(() => {
    if (!user || user.role === "SUPER_ADMIN" || viewScope === "all" || !user.branchId) {
      return cards;
    }
    const userBranchId = user.branchId.toLowerCase();
    const userBranchName = user.branchName?.trim().toLowerCase();
    return cards.filter(
      (c) =>
        (c.issuingBranchId && c.issuingBranchId.toLowerCase() === userBranchId) ||
        (userBranchName && c.branchName && c.branchName.trim().toLowerCase() === userBranchName)
    );
  }, [cards, user, viewScope]);

  const filteredCards = branchCards.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.nationalNumber.includes(q) ||
      c.fullName.toLowerCase().includes(q) ||
      c.branchName.toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "Active" && (c.status === "Active" || !c.status)) ||
      c.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Submit Issue
  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchCivilRegistryDefault) {
      showNotification("error", "لم يتم تحديد فرع الأحوال المدنية في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }

    if (issueMode === "existing") {
      if (!existingPersonLookup?.personId) {
        showNotification("error", "يرجى البحث أولاً عن الرقم الوطني للمواطن المقيد للتحقق من وجوده.");
        return;
      }
      if (existingPersonLookup.hasActiveCard) {
        showNotification("error", "هذا المواطن لديه بطاقة شخصية نشطة بالفعل.");
        return;
      }
    } else {
      if (!issueForm.firstName.trim() || !issueForm.fatherName.trim() || !issueForm.familyName.trim()) {
        showNotification("error", "يرجى ملء الاسم الرباعي كاملاً.");
        return;
      }
      if (!issueForm.dateOfBirth) {
        showNotification("error", "يرجى تحديد تاريخ الميلاد بصيغة YYYY-MM-DD.");
        return;
      }
      if (!issueForm.gender) {
        showNotification("error", "يرجى اختيار الجنس.");
        return;
      }
      if (!issueForm.maritalStatus) {
        showNotification("error", "يرجى اختيار الحالة الاجتماعية.");
        return;
      }
      if (!issueForm.bloodGroup) {
        showNotification("error", "يرجى اختيار فصيلة الدم.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const cmd: IssueNationalIdCardCommand =
        issueMode === "existing" && existingPersonLookup
          ? {
              personId: existingPersonLookup.personId,
              photoUrl: issueForm.photoUrl || undefined,
              issuingBranchId: branchCivilRegistryDefault,
            }
          : {
              firstName: issueForm.firstName.trim(),
              fatherName: issueForm.fatherName.trim(),
              grandfatherName: issueForm.grandfatherName.trim() || issueForm.fatherName.trim(),
              familyName: issueForm.familyName.trim(),
              dateOfBirth: issueForm.dateOfBirth,
              placeOfBirth: issueForm.placeOfBirth.trim(),
              gender: issueForm.gender as GenderType,
              bloodGroup: issueForm.bloodGroup,
              maritalStatus: issueForm.maritalStatus as MaritalStatusType,
              nationality: issueForm.nationality.trim() || "يمني",
              governorate: issueForm.governorate.trim(),
              district: issueForm.district.trim(),
              addressDetails: issueForm.addressDetails.trim(),
              photoUrl: issueForm.photoUrl || undefined,
              issuingBranchId: branchCivilRegistryDefault,
            };

      const newCard = await civilRegistryService.issueNationalIdCard(cmd);
      setCards((prev) => [newCard, ...prev]);
      closeIssueModal();
      showNotification("success", `تم إصدار البطاقة الشخصية الذكية برقم وطني [${newCard.nationalNumber}] بنجاح.`);
      setViewCardModal(newCard);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إصدار البطاقة الشخصية.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Renew
  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchCivilRegistryDefault) {
      showNotification("error", "لم يتم تحديد فرع الأحوال المدنية في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }
    if (!renewForm.nationalNumber.trim()) {
      showNotification("error", "يرجى إدخال الرقم الوطني للمواطن.");
      return;
    }
    if (!renewForm.maritalStatus) {
      showNotification("error", "يرجى اختيار الحالة الاجتماعية.");
      return;
    }

    setSubmitting(true);
    try {
      const cmd: RenewNationalIdCardCommand = {
        nationalNumber: renewForm.nationalNumber.trim(),
        maritalStatus: renewForm.maritalStatus,
        governorate: renewForm.governorate.trim(),
        district: renewForm.district.trim(),
        addressDetails: renewForm.addressDetails.trim(),
        photoUrl: renewForm.photoUrl || undefined,
        issuingBranchId: branchCivilRegistryDefault,
      };

      const renewed = await civilRegistryService.renewNationalIdCard(cmd);
      setCards((prev) => [renewed, ...prev.filter((c) => c.nationalNumber !== renewed.nationalNumber)]);
      closeRenewModal();
      showNotification(
        "success",
        `تم تجديد البطاقة الشخصية للرقم الوطني [${renewed.nationalNumber}] لمدة 10 سنوات بنجاح.`
      );
      setViewCardModal(renewed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تجديد البطاقة الشخصية.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Load History
  const handleViewHistory = async (nationalNumber: string) => {
    setHistoryNationalNumber(nationalNumber);
    setHistoryModalOpen(true);
    setLoadingHistory(true);
    try {
      const history = await civilRegistryService.getNationalIdCardHistory(nationalNumber);
      setHistoryCards(history);
    } catch {
      setHistoryCards([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const inputCls =
    "w-full px-3 py-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]";

  const activeCardsCount = branchCards.filter((c) => c.status === "Active" || !c.status).length;
  const expiredCardsCount = branchCards.filter((c) => c.status === "Expired").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Hero Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#FF6B35] animate-pulse" />
              <span>مصلحة الأحوال المدنية والسجل المدني • {user?.branchName || "الفرع المركزي"}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              إدارة البطاقات الشخصية والهوية الوطنية (National ID Cards)
            </h1>
            <p className="text-sm text-[#BFE5DF]/85 max-w-2xl">
              إصدار وتجديد البطاقات الذكية، إسناد الأرقام الوطنية، ومطابقة الهوية الرقمية مباشرة مع الباكند.
            </p>
            {user?.role !== "SUPER_ADMIN" && user?.branchName && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold mt-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>
                  {viewScope === "branch"
                    ? `نطاق العرض محدد بفرع: ${user.branchName}`
                    : "نطاق العرض: كافة فروع الجمهورية"}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchCards}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenEditPerson()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer"
              title="تعديل وتحديث بيانات المواطن السارية دون المساس بصلاحية الكرت"
            >
              <UserCheck className="w-4 h-4 text-[#BFE5DF]" />
              <span>تعديل بيانات مواطن / بطاقة</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenRenew()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer"
              title="تجديد البطاقات المنتهية أو القريبة من الانتهاء (90 يوماً أو أقل)"
            >
              <RotateCcw className="w-4 h-4 text-[#BFE5DF]" />
              <span>تجديد بطاقة قائمة</span>
            </button>

            <button
              type="button"
              onClick={openIssueModal}
              className="v22-coral-btn !px-5 !py-2.5"
            >
              <Plus className="w-4 h-4" />
              <span>إصدار بطاقة شخصية جديدة</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* KPI Cards */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                البطاقات الشخصية النشطة
              </span>
              <span className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-white">
              <AnimatedCounter value={activeCardsCount} locale="ar-YE-u-nu-latn" />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-1 block">
              {user?.role !== "SUPER_ADMIN"
                ? `سارية المفعول لفرع (${user?.branchName || "الفرع الحالي"})`
                : "سارية المفعول قانونياً"}
            </span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                البطاقات المنتهية الصلاحية
              </span>
              <span className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-black text-amber-800 dark:text-amber-300">
              <AnimatedCounter value={expiredCardsCount} locale="ar-YE-u-nu-latn" />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-1 block">
              بحاجة لتجديد رسمي
            </span>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-3xl">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                {user?.role !== "SUPER_ADMIN" ? "إجمالي بطاقات الفرع" : "إجمالي سجلات الهوية"}
              </span>
              <span className="p-2.5 rounded-2xl bg-[#E6F1EE] dark:bg-[#147A77]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <CreditCard className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-white">
              <AnimatedCounter value={branchCards.length} locale="ar-YE-u-nu-latn" />
            </div>
            <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-1 block">
              {user?.role !== "SUPER_ADMIN"
                ? `صادرة من ${user?.branchName || "هذا الفرع"}`
                : "مسجلة في كافة فروع الجمهورية"}
            </span>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Filters & Search */}
      <BentoCard className="p-4 rounded-3xl flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6D898A] dark:text-[#BFE5DF]/60" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث بالرقم الوطني (11 خانة)، اسم المواطن، أو الفرع..."
            className="w-full pr-11 pl-4 py-2.5 bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end">
          {user?.role !== "SUPER_ADMIN" && (
            <div className="inline-flex rounded-full bg-[#F1F6F4]/90 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 p-1">
              <button
                type="button"
                onClick={() => setViewScope("branch")}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  viewScope === "branch"
                    ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white shadow-xs"
                    : "text-[#456A6D] dark:text-[#BFE5DF]/75"
                }`}
              >
                فرعنا فقط
              </button>
              <button
                type="button"
                onClick={() => setViewScope("all")}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  viewScope === "all"
                    ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white shadow-xs"
                    : "text-[#456A6D] dark:text-[#BFE5DF]/75"
                }`}
              >
                كافة الفروع
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "كافة الحالات" },
              { key: "Active", label: "نشطة وسارية" },
              { key: "Expired", label: "منتهية" },
              { key: "Suspended", label: "موقوفة" },
            ].map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                data-active={statusFilter === st.key}
                className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </BentoCard>

      {/* Cards Table */}
      <div className="v22-table-wrap">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#6D898A] dark:text-[#BFE5DF]/70">
            <Loader2 className="w-8 h-8 animate-spin text-[#147A77]" />
            <p className="text-xs">جاري استرجاع البطاقات الشخصية الحية من الباكند...</p>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="py-16 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
            <CreditCard className="w-12 h-12 mx-auto opacity-40 mb-2 text-[#147A77]" />
            <p className="font-semibold text-sm text-[#163D42] dark:text-white">
              لا توجد بطاقات شخصية مطابقة لمعايير البحث
            </p>
            <p className="text-xs opacity-75 mt-1">
              يمكنك إصدار بطاقة شخصية جديدة بالضغط على الزر أعلاه.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr>
                  <th className="py-3.5 px-4">الرقم الوطني</th>
                  <th className="py-3.5 px-4">اسم المواطن</th>
                  <th className="py-3.5 px-4">فرع الإصدار</th>
                  <th className="py-3.5 px-4">تاريخ الإصدار</th>
                  <th className="py-3.5 px-4">تاريخ الانتهاء</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredCards.map((card) => {
                  const isActive = card.status === "Active" || !card.status;
                  const daysRemaining = getDaysRemaining(card.expiryDate);
                  const isEligibleForRenewal = !isActive || daysRemaining <= 90;

                  return (
                    <tr key={card.id}>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {card.nationalNumber}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#163D42] dark:text-white">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 overflow-hidden shrink-0 relative flex items-center justify-center">
                            {card.photoUrl ? (
                              <img
                                src={filesService.getFullUrl(card.photoUrl)}
                                alt={card.fullName}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = "none";
                                  const fallback = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                                  if (fallback) fallback.style.display = "flex";
                                }}
                              />
                            ) : null}
                            <div
                              className={`w-full h-full flex items-center justify-center bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#052F31] dark:text-[#BFE5DF] font-bold text-xs ${
                                card.photoUrl ? "hidden" : "flex"
                              }`}
                            >
                              {card.fullName ? card.fullName.trim().charAt(0) : "م"}
                            </div>
                          </div>
                          <span>{card.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#BFE5DF]/80">
                        {card.branchName || "مصلحة الأحوال المدنية"}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#456A6D] dark:text-[#BFE5DF]/80">
                        <span dir="ltr" className="inline-block">
                          {formatDate(card.issueDate)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#456A6D] dark:text-[#BFE5DF]/80">
                        <div dir="ltr" className="inline-block">
                          {formatDate(card.expiryDate)}
                        </div>
                        <div className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65">
                          {daysRemaining > 0 ? `متبقي ${daysRemaining} يوماً` : "منتهية الصلاحية"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 w-fit border ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isActive ? "نشطة وسارية" : card.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {/* Edit Person Data */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditPerson(card)}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/40 rounded-full font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                            title="تعديل وتحديث بيانات المواطن والبطاقة السارية"
                          >
                            <UserCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                            <span>تعديل البيانات</span>
                          </button>

                          {/* Renew Card */}
                          {isEligibleForRenewal ? (
                            <button
                              type="button"
                              onClick={() => handleOpenRenew(card)}
                              className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/40 rounded-full font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                              title={`مؤهلة للتجديد (متبقي ${daysRemaining} يوماً)`}
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                              <span>تجديد</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                showNotification(
                                  "info",
                                  `البطاقة سارية حتى ${formatDate(card.expiryDate)} (متبقي ${daysRemaining} يوماً). التجديد متاح فقط خلال 90 يوماً قبل الانتهاء. لتحديث الحالة أو العنوان استخدم زر (تعديل البيانات).`
                                );
                              }}
                              className="v22-pill-btn !px-2.5 !py-1.5 text-[11px]"
                              title={`سارية (متبقي ${daysRemaining} يوماً) - انقر للمعلومات`}
                            >
                              <Clock className="w-3 h-3 opacity-70" />
                              <span>سارية ({daysRemaining} ي)</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setQrModalCard(card)}
                            className="v22-pill-btn !p-1.5"
                            title="فحص رمز QR والتحقق الرسمي"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setViewCardModal(card)}
                            className="v22-pill-btn !px-2.5 !py-1.5 text-xs"
                            title="معاينة البطاقة الذكية"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleViewHistory(card.nationalNumber)}
                            className="v22-pill-btn !p-1.5"
                            title="سجل البطاقات السابقة"
                          >
                            <History className="w-3.5 h-3.5" />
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

      {/* Modal 1: Issue New National ID Card */}
      <AnimatePresence>
        {issueModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeIssueModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF]">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    إصدار بطاقة شخصية ذكية جديدة
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeIssueModal}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleIssueSubmit} autoComplete="off" className="space-y-4 pt-4">
                {/* Issue Mode Tabs */}
                <div className="grid grid-cols-2 gap-2 v22-glass-subtle p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIssueMode("existing");
                      setModalError(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      issueMode === "existing"
                        ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white shadow-xs"
                        : "text-[#456A6D] dark:text-[#BFE5DF]/80 hover:text-[#163D42] dark:hover:text-white"
                    }`}
                  >
                    مواطن مقيد مسبقاً (برقم وطني)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIssueMode("new");
                      setModalError(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      issueMode === "new"
                        ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white shadow-xs"
                        : "text-[#456A6D] dark:text-[#BFE5DF]/80 hover:text-[#163D42] dark:hover:text-white"
                    }`}
                  >
                    مواطن جديد كلياً (توليد رقم وطني)
                  </button>
                </div>

                <div className="bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-700/40 rounded-2xl p-3.5 text-xs text-sky-900 dark:text-sky-100 leading-relaxed">
                  {issueMode === "existing"
                    ? "يصدر هذا المسار بطاقة شخصية على نفس الرقم الوطني القائم للمواطن (مثلاً من لديه قيد ميلاد أو حساب تطبيق) دون إنشاء رقم وطني ثانٍ."
                    : "تقوم هذه العملية بإنشاء قيد مواطن جديد كلياً في السجل المدني وتوليد رقم وطني جديد وإصدار بطاقة ذكية صالحة لمدة 10 سنوات."}
                </div>

                {issueMode === "existing" && (
                  <div className="v22-glass-subtle p-4 space-y-3">
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      الرقم الوطني الموجود للمواطن (11 خانة) *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={11}
                        value={existingNationalNumber}
                        onChange={(e) => setExistingNationalNumber(e.target.value)}
                        placeholder="أدخل الرقم الوطني للتحقق من القيد..."
                        className={`${inputCls} flex-1 font-mono`}
                      />
                      <button
                        type="button"
                        onClick={() => lookupExistingPerson()}
                        disabled={lookingUpExisting}
                        className="v22-coral-btn !px-4 !py-2"
                      >
                        {lookingUpExisting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        <span>تحقق</span>
                      </button>
                    </div>

                    {existingPersonLookup && (
                      <div
                        className={`p-3 rounded-2xl border text-xs ${
                          existingPersonLookup.hasActiveCard
                            ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-700/40 text-amber-900 dark:text-amber-200"
                            : "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/40 text-emerald-900 dark:text-emerald-200"
                        }`}
                      >
                        <p className="font-bold">الاسم الكامل: {existingPersonLookup.fullName}</p>
                        <p className="font-mono text-[11px] mt-0.5">
                          الرقم الوطني: {existingPersonLookup.nationalNumber}
                          {existingPersonLookup.hasAccount
                            ? ` • حالة الحساب: ${existingPersonLookup.accountStatus}`
                            : " • غير مسجل بالتطبيق بعد"}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Photo Upload with Live Preview */}
                <div className="v22-glass-subtle p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-24 h-28 rounded-2xl bg-slate-200 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
                    {issueForm.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(issueForm.photoUrl)}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-2 text-[#6D898A] dark:text-[#BFE5DF]/60">
                        <Camera className="w-8 h-8 mx-auto mb-1 opacity-50" />
                        <span className="text-[10px]">لا توجد صورة</span>
                      </div>
                    )}
                    {uploadingIssuePhoto && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-right w-full">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                        الصورة الشخصية البيومترية للمواطن
                      </label>
                      <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                        يُفضل خلفية بيضاء وملامح واضحة (الحد الأقصى 3 ميجابايت بصيغ JPG, PNG, WEBP)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <label className="px-3.5 py-2 bg-[#0C4A4E] hover:bg-[#052F31] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white text-xs font-semibold rounded-full cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{issueForm.photoUrl ? "تغيير الصورة" : "رفع صورة شخصية"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handleIssuePhotoUpload}
                          className="hidden"
                          disabled={uploadingIssuePhoto}
                        />
                      </label>
                      {issueForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setIssueForm((prev) => ({ ...prev, photoUrl: "" }))}
                          className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold rounded-full border border-rose-200 dark:border-rose-700/40 transition-colors cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {issueMode === "new" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        الاسم الأول *
                      </label>
                      <input
                        type="text"
                        required
                        value={issueForm.firstName}
                        onChange={(e) => setIssueForm({ ...issueForm, firstName: e.target.value })}
                        placeholder="مثال: محمد"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        اسم الأب *
                      </label>
                      <input
                        type="text"
                        required
                        value={issueForm.fatherName}
                        onChange={(e) => setIssueForm({ ...issueForm, fatherName: e.target.value })}
                        placeholder="مثال: عبد الله"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        اسم الجد
                      </label>
                      <input
                        type="text"
                        value={issueForm.grandfatherName}
                        onChange={(e) => setIssueForm({ ...issueForm, grandfatherName: e.target.value })}
                        placeholder="مثال: أحمد"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        اللقب / اسم العائلة *
                      </label>
                      <input
                        type="text"
                        required
                        value={issueForm.familyName}
                        onChange={(e) => setIssueForm({ ...issueForm, familyName: e.target.value })}
                        placeholder="مثال: الشامي"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        تاريخ الميلاد *
                      </label>
                      <DateInput
                        required
                        value={issueForm.dateOfBirth}
                        onChange={(val) => setIssueForm({ ...issueForm, dateOfBirth: val })}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        محل الميلاد (المدينة / المحافظة التي وُلد فيها)
                      </label>
                      <input
                        type="text"
                        value={issueForm.placeOfBirth}
                        onChange={(e) => setIssueForm({ ...issueForm, placeOfBirth: e.target.value })}
                        placeholder="مثلاً: صنعاء، عدن، تعز..."
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        الجنس *
                      </label>
                      <select
                        required
                        value={issueForm.gender}
                        onChange={(e) =>
                          setIssueForm({ ...issueForm, gender: e.target.value as GenderType | "" })
                        }
                        className={inputCls}
                      >
                        <option value="">اختر الجنس...</option>
                        <option value="Male">ذكر (Male)</option>
                        <option value="Female">أنثى (Female)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        الحالة الاجتماعية *
                      </label>
                      <select
                        required
                        value={issueForm.maritalStatus}
                        onChange={(e) =>
                          setIssueForm({
                            ...issueForm,
                            maritalStatus: e.target.value as MaritalStatusType | "",
                          })
                        }
                        className={inputCls}
                      >
                        <option value="">اختر الحالة الاجتماعية...</option>
                        <option value="Single">أعزب (Single)</option>
                        <option value="Married">متزوج (Married)</option>
                        <option value="Divorced">مطلق (Divorced)</option>
                        <option value="Widowed">أرمل (Widowed)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        فصيلة الدم *
                      </label>
                      <select
                        required
                        value={issueForm.bloodGroup}
                        onChange={(e) => setIssueForm({ ...issueForm, bloodGroup: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">اختر فصيلة الدم...</option>
                        <option value="APositive">A+</option>
                        <option value="ANegative">A-</option>
                        <option value="BPositive">B+</option>
                        <option value="BNegative">B-</option>
                        <option value="ABPositive">AB+</option>
                        <option value="ABNegative">AB-</option>
                        <option value="OPositive">O+</option>
                        <option value="ONegative">O-</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        محافظة السكن الحالي
                      </label>
                      <input
                        type="text"
                        value={issueForm.governorate}
                        onChange={(e) => setIssueForm({ ...issueForm, governorate: e.target.value })}
                        placeholder="مثلاً: أمانة العاصمة، عدن، تعز..."
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        المديرية (السكن الحالي)
                      </label>
                      <input
                        type="text"
                        value={issueForm.district}
                        onChange={(e) => setIssueForm({ ...issueForm, district: e.target.value })}
                        placeholder="مثلاً: السبعين، كريتر، القاهرة..."
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                        تفاصيل العنوان الحالي (الحي / الشارع)
                      </label>
                      <input
                        type="text"
                        value={issueForm.addressDetails}
                        onChange={(e) => setIssueForm({ ...issueForm, addressDetails: e.target.value })}
                        placeholder="الحي، الشارع، رقم المنزل"
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                  <button
                    type="button"
                    onClick={closeIssueModal}
                    className="v22-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>إصدار البطاقة الآن</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 2: Renew ID Card */}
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
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF]">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    تجديد بطاقة شخصية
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
                <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 rounded-2xl p-3.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  يسمح بالتجديد إذا كانت البطاقة منتهية أو يتبقى على انتهائها 90 يوماً أو أقل. سيتم إلغاء سريان البطاقة القديمة تلقائياً وإصدار بطاقة سارية لعشر سنوات قادمة.
                </div>

                {/* Smart Renewal Eligibility Check */}
                {(() => {
                  const nat = renewForm.nationalNumber.trim();
                  if (!nat || nat.length !== 11) return null;
                  const matched = cards.find((c) => c.nationalNumber === nat);
                  if (!matched) return null;
                  const days = getDaysRemaining(matched.expiryDate);
                  const isDisallowed = (matched.status === "Active" || !matched.status) && days > 90;
                  if (isDisallowed) {
                    return (
                      <div className="p-3.5 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 rounded-2xl space-y-2.5">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                          <div className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
                            <p className="font-extrabold">
                              لا يمكن تجديد البطاقة الشخصية حالياً؛ التجديد متاح فقط خلال 3 أشهر (90 يوماً) قبل الانتهاء.
                            </p>
                            <p className="mt-1 font-mono">
                              الأيام المتبقية لسريان البطاقة: <strong>{days} يوماً</strong> (تاريخ الانتهاء:{" "}
                              <span dir="ltr" className="inline-block">
                                {formatDate(matched.expiryDate)}
                              </span>
                              ).
                            </p>
                            <p className="mt-1 opacity-90">
                              إذا كنت ترغب بتحديث الحالة الاجتماعية، العنوان أو الصورة الشخصية، يرجى استخدام خدمة{" "}
                              <strong>تعديل بيانات المواطن</strong>.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            closeRenewModal();
                            handleOpenEditPerson(matched);
                          }}
                          className="v22-coral-btn w-full !py-2"
                        >
                          <UserCheck className="w-4 h-4" />
                          <span>الانتقال لتعديل بيانات المواطن والبطاقة الآن</span>
                        </button>
                      </div>
                    );
                  } else {
                    return (
                      <div className="p-3 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-2xl flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          البطاقة مؤهلة للتجديد (منتهية أو متبقي عليها {days} يوماً). سيتم إصدار بطاقة جديدة صالحة لـ 10 سنوات.
                        </span>
                      </div>
                    );
                  }
                })()}

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    الرقم الوطني للمواطن (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={renewForm.nationalNumber}
                    onChange={(e) => setRenewForm({ ...renewForm, nationalNumber: e.target.value })}
                    placeholder="مثال: 01001000001"
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    تحديث الحالة الاجتماعية *
                  </label>
                  <select
                    required
                    value={renewForm.maritalStatus}
                    onChange={(e) =>
                      setRenewForm({
                        ...renewForm,
                        maritalStatus: e.target.value as MaritalStatusType | "",
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">اختر الحالة الاجتماعية...</option>
                    <option value="Single">أعزب (Single)</option>
                    <option value="Married">متزوج (Married)</option>
                    <option value="Divorced">مطلق (Divorced)</option>
                    <option value="Widowed">أرمل (Widowed)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    محافظة السكن الحالي
                  </label>
                  <input
                    type="text"
                    value={renewForm.governorate}
                    onChange={(e) => setRenewForm({ ...renewForm, governorate: e.target.value })}
                    placeholder="مثلاً: أمانة العاصمة، عدن، تعز..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    المديرية (السكن الحالي)
                  </label>
                  <input
                    type="text"
                    value={renewForm.district}
                    onChange={(e) => setRenewForm({ ...renewForm, district: e.target.value })}
                    placeholder="مثلاً: السبعين، كريتر، القاهرة..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                    تفاصيل العنوان الحالي (الحي / الشارع)
                  </label>
                  <input
                    type="text"
                    value={renewForm.addressDetails}
                    onChange={(e) => setRenewForm({ ...renewForm, addressDetails: e.target.value })}
                    placeholder="الحي، الشارع، رقم المنزل"
                    className={inputCls}
                  />
                </div>

                {/* Photo Upload with Live Preview */}
                <div className="v22-glass-subtle p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-20 h-24 rounded-2xl bg-slate-200 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
                    {renewForm.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(renewForm.photoUrl)}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-2 text-[#6D898A] dark:text-[#BFE5DF]/60">
                        <Camera className="w-6 h-6 mx-auto mb-1 opacity-50" />
                        <span className="text-[9px]">الصورة السابقة</span>
                      </div>
                    )}
                    {uploadingRenewPhoto && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-right w-full">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                        تحديث الصورة الشخصية (اختياري)
                      </label>
                      <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                        يمكنك رفع صورة شخصية حديثة لاعتمادها في البطاقة المجددة
                      </p>
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <label className="px-3.5 py-2 bg-[#0C4A4E] hover:bg-[#052F31] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white text-xs font-semibold rounded-full cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{renewForm.photoUrl ? "تغيير الصورة" : "رفع صورة حديثة"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handleRenewPhotoUpload}
                          className="hidden"
                          disabled={uploadingRenewPhoto}
                        />
                      </label>
                      {renewForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setRenewForm((prev) => ({ ...prev, photoUrl: "" }))}
                          className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold rounded-full border border-rose-200 dark:border-rose-700/40 transition-colors cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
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
                    className="v22-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      (() => {
                        const nat = renewForm.nationalNumber.trim();
                        const matched = cards.find((c) => c.nationalNumber === nat);
                        return Boolean(
                          matched &&
                            (matched.status === "Active" || !matched.status) &&
                            getDaysRemaining(matched.expiryDate) > 90
                        );
                      })()
                    }
                    className="v22-coral-btn !px-5 !py-2"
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

      {/* Modal 3: View Digital National ID Card (Preview) */}
      <AnimatePresence>
        {viewCardModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setViewCardModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/70 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 space-y-6"
            >
              <div className="flex justify-between items-center pb-2 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-sm">
                    البطاقة الشخصية الذكية (معاينة رقمية رسمية)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewCardModal(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Smart ID Card Graphic Canvas */}
              <div className="w-full bg-gradient-to-br from-[#052F31] via-[#0C4A4E] to-[#002233] text-white p-5 rounded-3xl shadow-xl relative overflow-hidden border border-[#E6F1EE]/30">
                <div className="absolute -top-10 -left-10 w-40 h-40 bg-white/5 rounded-full blur-2xl pointer-events-none" />

                {/* Card Header */}
                <div className="flex justify-between items-start border-b border-white/20 pb-3 mb-4">
                  <div>
                    <p className="text-[10px] text-white/70 font-semibold">الجمهورية اليمنية • وزارة الداخلية</p>
                    <p className="text-xs font-bold text-white tracking-wide">مصلحة الأحوال المدنية والسجل المدني</p>
                    <p className="text-[9px] text-[#E6F1EE] font-mono mt-0.5">REPUBLIC OF YEMEN • NATIONAL ID</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex gap-4 items-center">
                  <div className="w-20 h-24 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white/60 text-[10px] shrink-0 overflow-hidden relative shadow-inner">
                    {viewCardModal.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(viewCardModal.photoUrl)}
                        alt={viewCardModal.fullName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                          const fallback = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                          if (fallback) fallback.style.display = "flex";
                        }}
                      />
                    ) : null}
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center text-white/80 ${
                        viewCardModal.photoUrl ? "hidden" : "flex"
                      }`}
                    >
                      <User className="w-8 h-8 mb-1 text-white/70" />
                      <span className="text-[9px]">صورة المواطن</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div>
                      <span className="text-[9px] text-white/60 block">الاسم بالكامل:</span>
                      <span className="font-extrabold text-xs text-white truncate block">
                        {viewCardModal.fullName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] text-white/60 block">الرقم الوطني الدائم:</span>
                      <span className="font-mono font-black text-sm text-emerald-300 tracking-wider block">
                        {viewCardModal.nationalNumber}
                      </span>
                    </div>
                    <div className="flex gap-4 text-[9px] text-white/80 pt-1">
                      <div>
                        <span className="text-white/50 block">الإصدار:</span>
                        <span dir="ltr" className="font-mono inline-block">
                          {formatDate(viewCardModal.issueDate)}
                        </span>
                      </div>
                      <div>
                        <span className="text-white/50 block">الانتهاء:</span>
                        <span dir="ltr" className="font-mono inline-block">
                          {formatDate(viewCardModal.expiryDate)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-4 pt-3 border-t border-white/15 flex justify-between items-center text-[10px]">
                  <div className="font-mono text-white/60 text-[9px]">
                    {viewCardModal.branchName || "فرع مصلحة الأحوال المدنية"}
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-[9px]">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>معتمد ورقمي</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center gap-3 pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <button
                  type="button"
                  onClick={() => {
                    const targetCard = viewCardModal;
                    setViewCardModal(null);
                    setQrModalCard(targetCard);
                  }}
                  className="v22-pill-btn !px-3.5 !py-2 text-xs"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />
                  <span>رمز التحقق (QR)</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="v22-coral-btn !px-4 !py-2"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewCardModal(null)}
                    className="v22-pill-btn !px-3.5 !py-2 text-xs"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 4: Card History */}
      <AnimatePresence>
        {historyModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setHistoryModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[80vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-[#147A77] dark:text-[#BFE5DF]" />
                  <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                    سجل تاريخ بطاقات المواطن ({historyNationalNumber})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryModalOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-3">
                {loadingHistory ? (
                  <div className="py-12 flex justify-center items-center gap-2 text-[#6D898A] dark:text-[#BFE5DF]/70 text-xs">
                    <Loader2 className="w-5 h-5 animate-spin text-[#147A77]" />
                    <span>جاري استرجاع الأرشيف التاريخي...</span>
                  </div>
                ) : historyCards.length === 0 ? (
                  <div className="text-center py-8 text-[#6D898A] dark:text-[#BFE5DF]/70 text-xs">
                    لا توجد بطاقات سابقة مسجلة لهذا الرقم الوطني.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {historyCards.map((hc, idx) => (
                      <div
                        key={hc.id || idx}
                        className="v22-glass-subtle p-4 flex justify-between items-center"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-[#163D42] dark:text-white">
                              {hc.fullName}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                hc.status === "Active"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}
                            >
                              {hc.status === "Active" ? "بطاقة حالية نشطة" : hc.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70 mt-1 font-mono">
                            الإصدار:{" "}
                            <span dir="ltr" className="inline-block">
                              {formatDate(hc.issueDate)}
                            </span>{" "}
                            • الانتهاء:{" "}
                            <span dir="ltr" className="inline-block">
                              {formatDate(hc.expiryDate)}
                            </span>
                          </div>
                        </div>
                        <div className="font-mono text-xs text-[#456A6D] dark:text-[#BFE5DF]">
                          {hc.branchName || "الفرع"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <button
                  type="button"
                  onClick={() => setHistoryModalOpen(false)}
                  className="v22-pill-btn !px-4 !py-2 text-xs"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 5: QR Code Verification Modal */}
      {qrModalCard && (
        <QrCodeModal
          isOpen={!!qrModalCard}
          onClose={() => setQrModalCard(null)}
          title="رمز التحقق للبطاقة الشخصية"
          documentType="البطاقة الشخصية الذكية"
          documentNumber={qrModalCard.nationalNumber}
          holderName={qrModalCard.fullName}
          qrPayload={qrModalCard.qrCodePayload || qrModalCard.nationalNumber}
        />
      )}

      {/* Modal 6: Edit Person Data */}
      <AnimatePresence>
        {editModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeEditModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20 max-h-[90vh] overflow-y-auto space-y-4"
            >
              {/* Header */}
              <div className="flex justify-between items-center pb-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-xl">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#052F31] dark:text-white text-base">
                      تعديل بيانات المواطن والبطاقة الشخصية
                    </h3>
                    <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                      تحديث بيانات القيد المدني للبطاقة السارية (متاح في أي وقت دون التأثير على صلاحية البطاقة)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditPersonSubmit} autoComplete="off" className="space-y-4 pt-1">
                {/* Info Banner */}
                <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-2xl p-3.5 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    تقوم هذه الشاشة بتحديث بيانات المواطن (الحالة الاجتماعية، محل الإقامة، العنوان التفصيلي، فصيلة الدم، والصورة الشخصية) المرتبطة ببطاقته السارية، دون إلغاء البطاقة أو تغيير تاريخ انتهائها.
                  </span>
                </div>

                {/* National Number Search / Input */}
                <div className="v22-glass-subtle p-3.5">
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    الرقم الوطني للمواطن (11 خانة) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={editForm.nationalNumber}
                      onChange={(e) => setEditForm({ ...editForm, nationalNumber: e.target.value })}
                      placeholder="مثال: 01011135650"
                      className={`${inputCls} flex-1 font-mono font-bold`}
                    />
                    <button
                      type="button"
                      onClick={() => handleSearchCitizenForEdit(editForm.nationalNumber)}
                      disabled={searchingCitizenForEdit || editForm.nationalNumber.length !== 11}
                      className="v22-coral-btn !px-4 !py-2"
                    >
                      {searchingCitizenForEdit ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>استرجاع البيانات</span>
                    </button>
                  </div>
                </div>

                {/* Photo Upload with Live Preview */}
                <div className="v22-glass-subtle p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-20 h-24 rounded-2xl bg-slate-200 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 overflow-hidden flex items-center justify-center shrink-0 shadow-inner">
                    {editForm.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(editForm.photoUrl)}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-2 text-[#6D898A] dark:text-[#BFE5DF]/60">
                        <Camera className="w-6 h-6 mx-auto mb-1 opacity-50" />
                        <span className="text-[9px]">لا توجد صورة</span>
                      </div>
                    )}
                    {uploadingEditPhoto && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-right w-full">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                        تحديث الصورة الشخصية البيومترية (اختياري)
                      </label>
                      <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                        يمكنك رفع صورة شخصية حديثة للمواطن لاعتمادها في السجل المدني
                      </p>
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <label className="px-3.5 py-2 bg-[#0C4A4E] hover:bg-[#052F31] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white text-xs font-semibold rounded-full cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{editForm.photoUrl ? "تغيير الصورة" : "رفع صورة حديثة"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handleEditPhotoUpload}
                          className="hidden"
                          disabled={uploadingEditPhoto}
                        />
                      </label>
                      {editForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditForm((prev) => ({ ...prev, photoUrl: "" }))}
                          className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold rounded-full border border-rose-200 dark:border-rose-700/40 transition-colors cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Name Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      الاسم الأول *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      اسم الأب *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.fatherName}
                      onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      اسم الجد *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.grandfatherName}
                      onChange={(e) => setEditForm({ ...editForm, grandfatherName: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      اللقب / العائلة *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.familyName}
                      onChange={(e) => setEditForm({ ...editForm, familyName: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Demographic Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      تاريخ الميلاد *
                    </label>
                    <DateInput
                      required
                      value={editForm.dateOfBirth}
                      onChange={(val) => setEditForm({ ...editForm, dateOfBirth: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      محل الميلاد (المدينة / المحافظة التي وُلد فيها) *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.placeOfBirth}
                      onChange={(e) => setEditForm({ ...editForm, placeOfBirth: e.target.value })}
                      placeholder="مثلاً: صنعاء، عدن، تعز..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      الحالة الاجتماعية *
                    </label>
                    <select
                      required
                      value={editForm.maritalStatus}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          maritalStatus: e.target.value as MaritalStatusType | "",
                        })
                      }
                      className={inputCls}
                    >
                      <option value="">اختر الحالة الاجتماعية...</option>
                      <option value="Single">أعزب (Single)</option>
                      <option value="Married">متزوج (Married)</option>
                      <option value="Divorced">مطلق (Divorced)</option>
                      <option value="Widowed">أرمل (Widowed)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      فصيلة الدم *
                    </label>
                    <select
                      required
                      value={editForm.bloodGroup}
                      onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">اختر فصيلة الدم...</option>
                      <option value="OPositive">O+</option>
                      <option value="ONegative">O-</option>
                      <option value="APositive">A+</option>
                      <option value="ANegative">A-</option>
                      <option value="BPositive">B+</option>
                      <option value="BNegative">B-</option>
                      <option value="ABPositive">AB+</option>
                      <option value="ABNegative">AB-</option>
                    </select>
                  </div>
                </div>

                {/* Address Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      محافظة السكن الحالي *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.governorate}
                      onChange={(e) => setEditForm({ ...editForm, governorate: e.target.value })}
                      placeholder="مثلاً: أمانة العاصمة، عدن..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      المديرية (السكن الحالي) *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.district}
                      onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                      placeholder="مثلاً: السبعين، كريتر..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1">
                      تفاصيل العنوان الحالي (الحي / الشارع) *
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.addressDetails}
                      onChange={(e) => setEditForm({ ...editForm, addressDetails: e.target.value })}
                      placeholder="الحي، الشارع، رقم المنزل"
                      className={inputCls}
                    />
                  </div>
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
                    onClick={closeEditModal}
                    className="v22-pill-btn !px-4 !py-2 text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="v22-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ وتحديث البيانات</span>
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

export default function NationalIdCardsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
          جاري تحميل البطاقات الشخصية...
        </div>
      }
    >
      <IdCardsContent />
    </Suspense>
  );
}
