"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search,
  Plus,
  CheckCircle2,
  Building2,
  Baby,
  HeartCrack,
  X,
  RefreshCw,
  Printer,
  FileText,
  Loader2,
  Eye,
  AlertCircle,
  Clock,
  QrCode,
  UserCheck,
  Inbox,
  ShieldCheck,
  Ban,
  ExternalLink,
  Edit2,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import { filesService } from "@/lib/api/filesService";
import {
  apiGetActiveBranchesByOrganization,
  apiGetCitizenAccountStatus,
  ServiceCenterBranchDto,
} from "@/lib/api/authService";
import { QrCodeModal } from "@/components/shared/QrCodeModal";
import { AGENCY_ORGANIZATION_IDS } from "@/lib/constants/portal-config";
import {
  BirthCertificateDto,
  DeathCertificateDto,
  CitizenCivilRecord,
  IssueBirthCertificateCommand,
  IssueDeathCertificateCommand,
  UpdateChildDataCommand,
  UpdateDeathCertificateCommand,
  BLOOD_GROUP_OPTIONS,
  BLOOD_GROUP_BY_NUMBER,
  BLOOD_GROUP_CODE_TO_DISPLAY,
  GENDER_LABELS,
} from "@/types/civilRegistry";
import {
  ServiceRequestDto,
  REQUEST_STATUS_LABELS,
  REQUEST_STATUS_COLORS,
} from "@/types/serviceRequests";
import {
  formatGenderArabic,
  normalizeBloodGroupCode,
  splitArabicFullName,
} from "@/lib/api/citizenMappers";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { DateInput } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const VITAL_EVENT_SERVICE_CODES = new Set([
  "BIRTH_CERTIFICATE_REGISTRATION",
  "DEATH_CERTIFICATE_REGISTRATION",
]);

const GENDER_VALUE_LABELS: Record<string, string> = {
  "1": GENDER_LABELS.Male,
  Male: GENDER_LABELS.Male,
  "2": GENDER_LABELS.Female,
  Female: GENDER_LABELS.Female,
};

const BLOOD_GROUP_VALUE_LABELS: Record<string, string> = {
  ...BLOOD_GROUP_BY_NUMBER,
  ...BLOOD_GROUP_CODE_TO_DISPLAY,
};

function parseVitalRequestPayload(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    if (!raw.trim()) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function isVitalEventServiceRequest(req: ServiceRequestDto): boolean {
  const code = req.serviceTypeCode?.trim().toUpperCase();
  if (code && VITAL_EVENT_SERVICE_CODES.has(code)) return true;
  const payload = parseVitalRequestPayload(req.requestDataJson);
  return Boolean(
    payload.fatherNationalNumber ||
      payload.motherNationalNumber ||
      payload.deathDate ||
      payload.firstName
  );
}

const createEmptyBirthForm = () => ({
  firstName: "",
  gender: "",
  bloodGroup: "",
  dateOfBirth: "",
  placeOfBirth: "",
  fatherNationalNumber: "",
  motherNationalNumber: "",
  governorate: "",
  district: "",
  addressDetails: "",
});

const createEmptyDeathForm = () => ({
  nationalNumber: "",
  deathDate: "",
  placeOfDeath: "",
  causeOfDeath: "",
});

const createEmptyEditBirthForm = () => ({
  firstName: "",
  bloodGroup: "",
  placeOfBirth: "",
  governorate: "",
  district: "",
  addressDetails: "",
});

const createEmptyEditDeathForm = () => ({
  deathDate: "",
  placeOfDeath: "",
  causeOfDeath: "",
});

function cleanVitalField(val?: string | null): string {
  if (!val) return "";
  const trimmed = val.trim();
  if (trimmed === "—" || trimmed === "-" || trimmed === "غير محدد") return "";
  return trimmed;
}

function normalizeVitalDate(val?: string | null): string {
  if (!val || val === "—") return "";
  const formatted = formatDate(val);
  return formatted === "—" ? "" : formatted;
}

function toBloodGroupNumberString(val: unknown): string {
  const code = normalizeBloodGroupCode(val);
  if (!code) return "";
  const opt = BLOOD_GROUP_OPTIONS.find((o) => o.code === code);
  return opt ? String(opt.num) : "";
}

function VitalEventsContent() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"birth" | "death" | "requests">(
    initialTabParam === "requests" ? "requests" : initialTabParam === "death" ? "death" : "birth"
  );

  const [birthCertificates, setBirthCertificates] = useState<BirthCertificateDto[]>([]);
  const [deathCertificates, setDeathCertificates] = useState<DeathCertificateDto[]>([]);
  const [vitalRequests, setVitalRequests] = useState<ServiceRequestDto[]>([]);
  const [requestStatusFilter, setRequestStatusFilter] = useState<
    "all" | "actionable" | "Issued" | "closed"
  >("all");
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequestDto | null>(null);
  const [requestNote, setRequestNote] = useState("");
  const [isRejectingRequest, setIsRejectingRequest] = useState(false);
  const [requestRejectionReason, setRequestRejectionReason] = useState("");
  const [isCancellingRequest, setIsCancellingRequest] = useState(false);
  const [requestCancelReason, setRequestCancelReason] = useState("");
  const [requestActionLoading, setRequestActionLoading] = useState(false);
  const [requestModalError, setRequestModalError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");
  const [hospitalBranches, setHospitalBranches] = useState<ServiceCenterBranchDto[]>([]);
  const [selectedHospitalBranchId, setSelectedHospitalBranchId] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  const [birthModalOpen, setBirthModalOpen] = useState(false);
  const [deathModalOpen, setDeathModalOpen] = useState(false);
  const [selectedBirth, setSelectedBirth] = useState<BirthCertificateDto | null>(null);
  const [selectedDeath, setSelectedDeath] = useState<DeathCertificateDto | null>(null);
  const [qrModalCert, setQrModalCert] = useState<{
    title: string;
    documentType: string;
    documentNumber: string;
    holderName: string;
    qrPayload: string;
  } | null>(null);
  const [deceasedLookup, setDeceasedLookup] = useState<{
    fullName: string;
    accountStatus?: string | null;
  } | null>(null);
  const [lookingUpDeceased, setLookingUpDeceased] = useState(false);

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
  const branchHospitalDefault =
    selectedHospitalBranchId || hospitalBranches[0]?.id || "018f7d9a-2000-7000-8000-000000000003";

  const [birthForm, setBirthForm] = useState(createEmptyBirthForm);
  const [fatherFamily, setFatherFamily] = useState<{ id: string; familyNumber: string } | null>(null);
  const [fatherCitizen, setFatherCitizen] = useState<CitizenCivilRecord | null>(null);
  const [motherCitizen, setMotherCitizen] = useState<CitizenCivilRecord | null>(null);
  const [deceasedCitizen, setDeceasedCitizen] = useState<CitizenCivilRecord | null>(null);
  const [isLookingUpFather, setIsLookingUpFather] = useState(false);
  const [isLookingUpMother, setIsLookingUpMother] = useState(false);

  const openBirthModal = () => {
    setBirthForm(createEmptyBirthForm());
    setFatherFamily(null);
    setFatherCitizen(null);
    setMotherCitizen(null);
    setModalError(null);
    setBirthModalOpen(true);
  };

  const closeBirthModal = () => {
    setBirthModalOpen(false);
    setBirthForm(createEmptyBirthForm());
    setFatherFamily(null);
    setFatherCitizen(null);
    setMotherCitizen(null);
    setModalError(null);
  };

  const openDeathModal = () => {
    setDeathForm(createEmptyDeathForm());
    setDeceasedLookup(null);
    setDeceasedCitizen(null);
    setLookingUpDeceased(false);
    setModalError(null);
    setDeathModalOpen(true);
  };

  const closeDeathModal = () => {
    setDeathModalOpen(false);
    setDeathForm(createEmptyDeathForm());
    setDeceasedLookup(null);
    setDeceasedCitizen(null);
    setLookingUpDeceased(false);
    setModalError(null);
  };

  const handleLookupDeceasedCivil = async (nid: string) => {
    setDeathForm((prev) => ({ ...prev, nationalNumber: nid }));
    if (nid.trim().length === 11) {
      setLookingUpDeceased(true);
      try {
        const [citizen, statusRes] = await Promise.all([
          civilRegistryService.searchCitizenByNationalId(nid.trim()).catch(() => null),
          apiGetCitizenAccountStatus(nid.trim()).catch(() => null),
        ]);
        setDeceasedCitizen(citizen);
        const fullName =
          citizen?.fullName || (statusRes?.isSuccess ? statusRes.data?.personFullName : "") || "";
        setDeceasedLookup(
          fullName
            ? {
                fullName,
                accountStatus: statusRes?.isSuccess ? statusRes.data?.status : null,
              }
            : null
        );
      } catch {
        setDeceasedLookup(null);
        setDeceasedCitizen(null);
      } finally {
        setLookingUpDeceased(false);
      }
    } else {
      setDeceasedLookup(null);
      setDeceasedCitizen(null);
    }
  };

  const handleLookupFatherCivil = async (nid: string) => {
    setBirthForm((prev) => ({ ...prev, fatherNationalNumber: nid }));
    const q = nid.trim();
    if (q.length === 11) {
      setIsLookingUpFather(true);
      try {
        const [families, citizen] = await Promise.all([
          civilRegistryService.getFamilies().catch(() => []),
          civilRegistryService.searchCitizenByNationalId(q).catch(() => null),
        ]);
        const fam = families.find((f) => f.headOfFamilyNationalNumber?.trim() === q);
        setFatherFamily(fam ? { id: fam.id, familyNumber: fam.familyNumber } : null);
        setFatherCitizen(citizen);
        if (citizen) {
          setBirthForm((prev) => {
            if (prev.fatherNationalNumber.trim() !== q) return prev;
            return {
              ...prev,
              governorate: prev.governorate || citizen.governorate || "",
              district: prev.district || citizen.district || "",
              addressDetails: prev.addressDetails || citizen.addressDetails || "",
            };
          });
        }
      } catch (e) {
        console.error("Error looking up family:", e);
      } finally {
        setIsLookingUpFather(false);
      }
    } else {
      setFatherFamily(null);
      setFatherCitizen(null);
    }
  };

  const handleLookupMotherCivil = async (nid: string) => {
    setBirthForm((prev) => ({ ...prev, motherNationalNumber: nid }));
    const q = nid.trim();
    if (q.length === 11) {
      setIsLookingUpMother(true);
      try {
        const citizen = await civilRegistryService.searchCitizenByNationalId(q).catch(() => null);
        setMotherCitizen(citizen);
        if (citizen) {
          setBirthForm((prev) => {
            if (prev.motherNationalNumber.trim() !== q) return prev;
            return {
              ...prev,
              governorate: prev.governorate || citizen.governorate || "",
              district: prev.district || citizen.district || "",
              addressDetails: prev.addressDetails || citizen.addressDetails || "",
            };
          });
        }
      } finally {
        setIsLookingUpMother(false);
      }
    } else {
      setMotherCitizen(null);
    }
  };

  const [deathForm, setDeathForm] = useState(createEmptyDeathForm);

  const [editingBirth, setEditingBirth] = useState<BirthCertificateDto | null>(null);
  const [editBirthForm, setEditBirthForm] = useState(createEmptyEditBirthForm);
  const [loadingEditBirth, setLoadingEditBirth] = useState(false);
  const dirtyBirthEditFieldsRef = React.useRef<Set<keyof ReturnType<typeof createEmptyEditBirthForm>>>(
    new Set()
  );

  const [editingDeath, setEditingDeath] = useState<DeathCertificateDto | null>(null);
  const [editDeathForm, setEditDeathForm] = useState(createEmptyEditDeathForm);
  const [loadingEditDeath, setLoadingEditDeath] = useState(false);
  const dirtyDeathEditFieldsRef = React.useRef<Set<keyof ReturnType<typeof createEmptyEditDeathForm>>>(
    new Set()
  );

  const updateEditBirthField = (
    field: keyof ReturnType<typeof createEmptyEditBirthForm>,
    value: string
  ) => {
    dirtyBirthEditFieldsRef.current.add(field);
    setEditBirthForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateEditDeathField = (
    field: keyof ReturnType<typeof createEmptyEditDeathForm>,
    value: string
  ) => {
    dirtyDeathEditFieldsRef.current.add(field);
    setEditDeathForm((prev) => ({ ...prev, [field]: value }));
  };

  const closeEditBirthModal = () => {
    setEditingBirth(null);
    setEditBirthForm(createEmptyEditBirthForm());
    setLoadingEditBirth(false);
    dirtyBirthEditFieldsRef.current.clear();
    setModalError(null);
  };

  const closeEditDeathModal = () => {
    setEditingDeath(null);
    setEditDeathForm(createEmptyEditDeathForm());
    setLoadingEditDeath(false);
    dirtyDeathEditFieldsRef.current.clear();
    setModalError(null);
  };

  const openEditBirthModal = (b: BirthCertificateDto) => {
    setModalError(null);
    dirtyBirthEditFieldsRef.current.clear();
    setEditingBirth(b);

    const initialFirstName =
      cleanVitalField((b as { firstName?: string }).firstName) ||
      splitArabicFullName(b.childFullName).firstName;
    const initialBlood = toBloodGroupNumberString(b.bloodGroup ?? b.bloodType);

    setEditBirthForm({
      firstName: initialFirstName,
      bloodGroup: initialBlood,
      placeOfBirth: cleanVitalField(b.placeOfBirth),
      governorate: cleanVitalField(b.governorate),
      district: cleanVitalField(b.district),
      addressDetails: cleanVitalField(b.addressDetails),
    });

    setLoadingEditBirth(true);
    Promise.all([
      civilRegistryService.getBirthCertificateById(b.id).catch(() => null),
      b.childNationalNumber
        ? civilRegistryService.searchCitizenByNationalId(b.childNationalNumber).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([detail, childCitizen]) => {
        const mergedFirst =
          cleanVitalField((detail as { firstName?: string } | null)?.firstName) ||
          cleanVitalField(childCitizen?.firstName) ||
          splitArabicFullName(detail?.childFullName || childCitizen?.fullName || "").firstName;
        const mergedBlood =
          toBloodGroupNumberString(detail?.bloodGroup ?? detail?.bloodType) ||
          toBloodGroupNumberString(childCitizen?.bloodGroup ?? childCitizen?.bloodType);
        const mergedPlace =
          cleanVitalField(detail?.placeOfBirth) || cleanVitalField(childCitizen?.placeOfBirth);
        const mergedGov =
          cleanVitalField(detail?.governorate) || cleanVitalField(childCitizen?.governorate);
        const mergedDist =
          cleanVitalField(detail?.district) || cleanVitalField(childCitizen?.district);
        const mergedAddr =
          cleanVitalField(detail?.addressDetails) || cleanVitalField(childCitizen?.addressDetails);

        const dirty = dirtyBirthEditFieldsRef.current;
        setEditBirthForm((prev) => ({
          firstName: dirty.has("firstName") ? prev.firstName : mergedFirst || prev.firstName,
          bloodGroup: dirty.has("bloodGroup") ? prev.bloodGroup : mergedBlood || prev.bloodGroup,
          placeOfBirth: dirty.has("placeOfBirth")
            ? prev.placeOfBirth
            : mergedPlace || prev.placeOfBirth,
          governorate: dirty.has("governorate")
            ? prev.governorate
            : mergedGov || prev.governorate,
          district: dirty.has("district") ? prev.district : mergedDist || prev.district,
          addressDetails: dirty.has("addressDetails")
            ? prev.addressDetails
            : mergedAddr || prev.addressDetails,
        }));
      })
      .finally(() => {
        setLoadingEditBirth(false);
      });
  };

  const openEditDeathModal = (d: DeathCertificateDto) => {
    setModalError(null);
    dirtyDeathEditFieldsRef.current.clear();
    setEditingDeath(d);
    setEditDeathForm({
      deathDate: normalizeVitalDate(d.deathDate),
      placeOfDeath: cleanVitalField(d.placeOfDeath),
      causeOfDeath: cleanVitalField(d.causeOfDeath),
    });

    setLoadingEditDeath(true);
    civilRegistryService
      .getDeathCertificateById(d.id)
      .then((detail) => {
        if (!detail) return;
        const dirty = dirtyDeathEditFieldsRef.current;
        setEditDeathForm((prev) => ({
          deathDate: dirty.has("deathDate")
            ? prev.deathDate
            : normalizeVitalDate(detail.deathDate) || prev.deathDate,
          placeOfDeath: dirty.has("placeOfDeath")
            ? prev.placeOfDeath
            : cleanVitalField(detail.placeOfDeath) || prev.placeOfDeath,
          causeOfDeath: dirty.has("causeOfDeath")
            ? prev.causeOfDeath
            : cleanVitalField(detail.causeOfDeath) || prev.causeOfDeath,
        }));
      })
      .catch(() => {})
      .finally(() => {
        setLoadingEditDeath(false);
      });
  };

  const handleEditBirthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBirth) return;
    if (!editBirthForm.firstName.trim()) {
      showNotification("error", "يرجى إدخال الاسم الأول للمولود.");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const cmd: UpdateChildDataCommand = {
        birthCertificateId: editingBirth.id,
        firstName: editBirthForm.firstName.trim(),
        bloodGroup: editBirthForm.bloodGroup ? Number(editBirthForm.bloodGroup) : undefined,
        placeOfBirth: editBirthForm.placeOfBirth.trim() || undefined,
        governorate: editBirthForm.governorate.trim() || undefined,
        district: editBirthForm.district.trim() || undefined,
        addressDetails: editBirthForm.addressDetails.trim() || undefined,
      };
      await civilRegistryService.updateChildData(cmd);
      const updatedDetail = await civilRegistryService
        .getBirthCertificateById(editingBirth.id)
        .catch(() => null);
      if (updatedDetail) {
        setBirthCertificates((prev) =>
          prev.map((item) => (item.id === editingBirth.id ? updatedDetail : item))
        );
        setSelectedBirth((curr) => (curr?.id === editingBirth.id ? updatedDetail : curr));
      } else {
        await fetchData();
      }
      closeEditBirthModal();
      showNotification("success", "تم تحديث بيانات شهادة الميلاد بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تحديث بيانات شهادة الميلاد.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditDeathSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeath) return;
    if (!editDeathForm.deathDate) {
      showNotification("error", "يرجى تحديد تاريخ الوفاة بصيغة YYYY-MM-DD.");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const cmd: UpdateDeathCertificateCommand = {
        deathCertificateId: editingDeath.id,
        deathDate: editDeathForm.deathDate,
        placeOfDeath: editDeathForm.placeOfDeath.trim() || undefined,
        causeOfDeath: editDeathForm.causeOfDeath.trim() || undefined,
      };
      await civilRegistryService.updateDeathCertificate(cmd);
      const updatedDetail = await civilRegistryService
        .getDeathCertificateById(editingDeath.id)
        .catch(() => null);
      if (updatedDetail) {
        setDeathCertificates((prev) =>
          prev.map((item) => (item.id === editingDeath.id ? updatedDetail : item))
        );
        setSelectedDeath((curr) => (curr?.id === editingDeath.id ? updatedDetail : curr));
      } else {
        await fetchData();
      }
      closeEditDeathModal();
      showNotification("success", "تم تحديث بيانات شهادة الوفاة بنجاح.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تحديث بيانات شهادة الوفاة.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [births, deaths, allRequests] = await Promise.all([
        civilRegistryService.getBirthCertificates(),
        civilRegistryService.getDeathCertificates(),
        serviceRequestsService.getAllBranchServiceRequests({ pageSize: 200 }).catch(() => []),
      ]);
      setBirthCertificates(births);
      setDeathCertificates(deaths);
      setVitalRequests(allRequests.filter(isVitalEventServiceRequest));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر تحميل سجلات الوقائع الحيوية.";
      showNotification("error", msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    apiGetActiveBranchesByOrganization(AGENCY_ORGANIZATION_IDS["المستشفيات"])
      .then((res) => {
        if (res.isSuccess && res.data && res.data.length > 0) {
          setHospitalBranches(res.data);
          setSelectedHospitalBranchId(res.data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useAutoRefresh(fetchData);

  const branchBirths = React.useMemo(() => {
    if (!user || user.role === "SUPER_ADMIN" || viewScope === "all" || user.agency === "الأحوال المدنية") {
      return birthCertificates;
    }
    const userBranchId = user.branchId?.toLowerCase();
    return birthCertificates.filter((b) => b.hospitalBranchId?.toLowerCase() === userBranchId);
  }, [birthCertificates, user, viewScope]);

  const branchDeaths = React.useMemo(() => {
    if (!user || user.role === "SUPER_ADMIN" || viewScope === "all" || !user.branchId) {
      return deathCertificates;
    }
    const userBranchId = user.branchId.toLowerCase();
    const userBranchName = user.branchName?.trim().toLowerCase();
    return deathCertificates.filter(
      (d) =>
        (d.issuingBranchId && d.issuingBranchId.toLowerCase() === userBranchId) ||
        (userBranchName && d.issuingBranchName && d.issuingBranchName.trim().toLowerCase() === userBranchName)
    );
  }, [deathCertificates, user, viewScope]);

  const filteredBirths = branchBirths.filter((b) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      b.certificateNumber.toLowerCase().includes(q) ||
      b.childFullName.toLowerCase().includes(q) ||
      b.childNationalNumber.includes(q) ||
      b.fatherNationalNumber.includes(q) ||
      b.fatherFullName.toLowerCase().includes(q)
    );
  });

  const filteredDeaths = branchDeaths.filter((d) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      d.certificateNumber.toLowerCase().includes(q) ||
      d.fullName.toLowerCase().includes(q) ||
      d.nationalNumber.includes(q)
    );
  });

  const hospitalBranchNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const hb of hospitalBranches) {
      map.set(hb.id.toLowerCase(), hb.branchName);
    }
    return map;
  }, [hospitalBranches]);

  const branchVitalRequests = useMemo(() => {
    const list =
      !user || user.role === "SUPER_ADMIN" || viewScope === "all" || !user.branchId
        ? vitalRequests
        : vitalRequests.filter((req) => {
            const userBranchId = user.branchId!.toLowerCase();
            const userBranchName = user.branchName?.trim().toLowerCase();
            const payload = parseVitalRequestPayload(req.requestDataJson);
            const payloadBranchId =
              typeof payload.issuingBranchId === "string"
                ? payload.issuingBranchId.trim().toLowerCase()
                : "";
            const reqBranchId = req.branchId?.trim().toLowerCase() || payloadBranchId;
            const matchesId = Boolean(reqBranchId && reqBranchId === userBranchId);
            const matchesName = Boolean(
              userBranchName &&
                req.branchName &&
                req.branchName.trim().toLowerCase() === userBranchName
            );
            return (!reqBranchId && !req.branchName) || matchesId || matchesName;
          });

    return [...list].sort((a, b) => {
      const ta = new Date(a.submissionDate || a.createdAt).getTime() || 0;
      const tb = new Date(b.submissionDate || b.createdAt).getTime() || 0;
      return tb - ta;
    });
  }, [vitalRequests, user, viewScope]);

  const actionableVitalRequests = useMemo(
    () =>
      branchVitalRequests.filter(
        (r) => r.status === "Pending" || r.status === "UnderReview" || r.status === "Approved"
      ),
    [branchVitalRequests]
  );

  const filteredVitalRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return branchVitalRequests.filter((req) => {
      if (
        requestStatusFilter === "actionable" &&
        req.status !== "Pending" &&
        req.status !== "UnderReview" &&
        req.status !== "Approved"
      ) {
        return false;
      }
      if (requestStatusFilter === "Issued" && req.status !== "Issued") {
        return false;
      }
      if (
        requestStatusFilter === "closed" &&
        req.status !== "Rejected" &&
        req.status !== "Cancelled"
      ) {
        return false;
      }

      if (!q) return true;
      const payload = parseVitalRequestPayload(req.requestDataJson);
      const hospitalId =
        typeof payload.hospitalBranchId === "string" ? payload.hospitalBranchId.toLowerCase() : "";
      const hospitalName = hospitalBranchNameById.get(hospitalId) || "";
      const haystack = [
        req.requestNumber,
        req.personFullName,
        req.nationalNumber,
        req.serviceTypeName,
        req.branchName,
        hospitalName,
        typeof payload.firstName === "string" ? payload.firstName : "",
        typeof payload.fatherNationalNumber === "string" ? payload.fatherNationalNumber : "",
        typeof payload.motherNationalNumber === "string" ? payload.motherNationalNumber : "",
        typeof payload.placeOfBirth === "string" ? payload.placeOfBirth : "",
        typeof payload.placeOfDeath === "string" ? payload.placeOfDeath : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [branchVitalRequests, requestStatusFilter, searchTerm, hospitalBranchNameById]);

  const handleOpenVitalRequest = async (req: ServiceRequestDto) => {
    setSelectedRequest(req);
    setRequestNote("");
    setIsRejectingRequest(false);
    setRequestRejectionReason("");
    setIsCancellingRequest(false);
    setRequestCancelReason("");
    setRequestModalError(null);

    if (req.status === "Pending") {
      setRequestActionLoading(true);
      try {
        const updated = await serviceRequestsService.changeRequestStatus({
          serviceRequestId: req.id,
          newStatus: "UnderReview",
        });
        setVitalRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setSelectedRequest((curr) => (curr?.id === updated.id ? updated : curr));
        toast.info(`تم تحويل الطلب رقم ${updated.requestNumber} إلى قيد المراجعة الفنية.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "فشل تحويل الطلب إلى قيد المراجعة.";
        setRequestModalError(msg);
        toast.error(msg);
      } finally {
        setRequestActionLoading(false);
      }
    }
  };

  const handleVitalRequestStatusChange = async (newStatus: "Approved" | "Rejected" | "Issued") => {
    if (!selectedRequest || requestActionLoading) return;

    if (newStatus === "Rejected" && !requestRejectionReason.trim()) {
      const msg = "يرجى إدخال سبب الرفض.";
      setRequestModalError(msg);
      toast.error(msg);
      return;
    }

    setRequestActionLoading(true);
    setRequestModalError(null);

    try {
      const updated = await serviceRequestsService.changeRequestStatus({
        serviceRequestId: selectedRequest.id,
        newStatus,
        note: requestNote.trim() || undefined,
        rejectionReason: newStatus === "Rejected" ? requestRejectionReason.trim() : undefined,
      });

      setVitalRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRequest(updated);
      setIsRejectingRequest(false);
      setRequestRejectionReason("");
      setRequestNote("");

      if (newStatus === "Issued") {
        toast.success(`تم اعتماد وإصدار الوثيقة الرسمية للطلب رقم ${updated.requestNumber} بنجاح.`);
        await fetchData();
      } else if (newStatus === "Approved") {
        toast.success(`تم اعتماد الطلب رقم ${updated.requestNumber} بنجاح. يمكنك الآن إصدار الشهادة.`);
      } else {
        toast.success(`تم رفض الطلب رقم ${updated.requestNumber}.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل تحديث حالة الطلب.";
      setRequestModalError(msg);
      toast.error(msg);
    } finally {
      setRequestActionLoading(false);
    }
  };

  const handleCancelVitalRequest = async () => {
    if (!selectedRequest || requestActionLoading) return;
    setRequestActionLoading(true);
    setRequestModalError(null);
    try {
      const updated = await serviceRequestsService.cancelRequestOnBehalf({
        serviceRequestId: selectedRequest.id,
        reason: requestCancelReason.trim() || undefined,
      });
      setVitalRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRequest(updated);
      setIsCancellingRequest(false);
      setRequestCancelReason("");
      toast.success(`تم إلغاء الطلب رقم ${updated.requestNumber}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل إلغاء الطلب.";
      setRequestModalError(msg);
      toast.error(msg);
    } finally {
      setRequestActionLoading(false);
    }
  };

  const handleBirthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchCivilRegistryDefault) {
      showNotification("error", "لم يتم تحديد فرع الأحوال المدنية في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }
    if (!birthForm.firstName.trim() || !birthForm.fatherNationalNumber.trim() || !birthForm.motherNationalNumber.trim()) {
      showNotification("error", "يرجى ملء اسم المولود والرقم الوطني للأب والرقم الوطني للأم.");
      return;
    }
    if (!birthForm.dateOfBirth) {
      showNotification("error", "يرجى تحديد تاريخ الميلاد بصيغة YYYY-MM-DD.");
      return;
    }
    if (birthForm.gender === "") {
      showNotification("error", "يرجى اختيار جنس المولود.");
      return;
    }
    if (birthForm.bloodGroup === "") {
      showNotification("error", "يرجى اختيار فصيلة الدم.");
      return;
    }

    setSubmitting(true);
    try {
      let targetFamilyId = fatherFamily?.id;
      if (!targetFamilyId) {
        const families = await civilRegistryService.getFamilies().catch(() => []);
        const match = families.find(
          (f) => f.headOfFamilyNationalNumber?.trim() === birthForm.fatherNationalNumber.trim()
        );
        if (match) {
          targetFamilyId = match.id;
        }
      }

      if (!targetFamilyId) {
        showNotification(
          "error",
          "لم يتم العثور على قيد عائلي نشط لرب الأسرة (الأب). يشترط السجل المدني وجود بطاقة عائلية سارية لإضافة المولود إليها."
        );
        setSubmitting(false);
        return;
      }

      const cmd: IssueBirthCertificateCommand = {
        fatherNationalNumber: birthForm.fatherNationalNumber.trim(),
        motherNationalNumber: birthForm.motherNationalNumber.trim(),
        firstName: birthForm.firstName.trim(),
        dateOfBirth: birthForm.dateOfBirth,
        placeOfBirth: birthForm.placeOfBirth.trim(),
        gender: Number(birthForm.gender),
        bloodGroup: Number(birthForm.bloodGroup),
        governorate: birthForm.governorate.trim(),
        district: birthForm.district.trim(),
        addressDetails: birthForm.addressDetails.trim(),
        hospitalBranchId: branchHospitalDefault,
        familyId: targetFamilyId,
        issuingBranchId: branchCivilRegistryDefault,
      };

      const created = await civilRegistryService.issueBirthCertificate(cmd);
      setBirthCertificates((prev) => [created, ...prev]);
      closeBirthModal();
      showNotification("success", `تم إصدار شهادة الميلاد وتوليد الرقم الوطني [${created.childNationalNumber}] بنجاح.`);
      setSelectedBirth(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إصدار شهادة الميلاد.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeathSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchCivilRegistryDefault) {
      showNotification("error", "لم يتم تحديد فرع الأحوال المدنية في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }
    if (!deathForm.nationalNumber.trim()) {
      showNotification("error", "يرجى إدخال الرقم الوطني للمتوفى.");
      return;
    }
    if (!deathForm.deathDate) {
      showNotification("error", "يرجى تحديد تاريخ الوفاة بصيغة YYYY-MM-DD.");
      return;
    }

    setSubmitting(true);
    try {
      const cmd: IssueDeathCertificateCommand = {
        nationalNumber: deathForm.nationalNumber.trim(),
        hospitalBranchId: branchHospitalDefault,
        issuingBranchId: branchCivilRegistryDefault,
        deathDate: deathForm.deathDate,
        placeOfDeath: deathForm.placeOfDeath.trim(),
        causeOfDeath: deathForm.causeOfDeath.trim(),
      };

      const created = await civilRegistryService.issueDeathCertificate(cmd);
      setDeathCertificates((prev) => [created, ...prev]);
      closeDeathModal();
      showNotification(
        "success",
        `تم قيد واقعة الوفاة وإصدار الشهادة رقم [${created.certificateNumber}] وتعليق الحساب والوثائق والصلاحيات المرتبطة تلقائياً.`
      );
      setSelectedDeath(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية تسجيل شهادة الوفاة.";
      showNotification("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "hw-filter-input w-full text-xs";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="hw-gold-dot" />
              <span>مصلحة الأحوال المدنية والسجل المدني • {user?.branchName || "الفرع المركزي"}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              توثيق الوقائع الحيوية
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              إصدار وقيد شهادات الميلاد والوفاة الرسمية.
            </p>
            {user?.role !== "SUPER_ADMIN" && user?.branchName && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold mt-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>
                  {user.agency === "الأحوال المدنية"
                    ? `الفرع المعتمد للتوثيق والاعتماد: ${user.branchName}`
                    : `نطاق العرض محدد بوقائع فرع: ${user.branchName}`}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user?.role !== "SUPER_ADMIN" && (
              <div className="hw-segmented">
                <button
                  type="button"
                  onClick={() => setViewScope("branch")}
                  data-active={viewScope === "branch"}
                  aria-pressed={viewScope === "branch"}
                  className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                >
                  فرعنا فقط
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope("all")}
                  data-active={viewScope === "all"}
                  aria-pressed={viewScope === "all"}
                  className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                >
                  كافة الفروع
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            {activeTab === "death" ? (
              <button
                type="button"
                onClick={openDeathModal}
                className="hw-coral-btn !px-5 !py-2.5"
              >
                <Plus className="w-4 h-4" />
                <span>قيد واقعة وفاة رسمية</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openBirthModal}
                className="hw-coral-btn !px-5 !py-2.5"
              >
                <Plus className="w-4 h-4" />
                <span>إصدار شهادة ميلاد رسمية</span>
              </button>
            )}
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <StaggerItem className="md:col-span-4">
          <BentoCard interactive className="hw-gold-accent-line p-6 rounded-xl h-full flex flex-col justify-between border-[#E2EAE7] dark:border-white/[0.08] shadow-none">
            <span className="text-sm font-bold text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-2">
              <span className="hw-gold-dot" />
              <span>إجمالي الوقائع الحيوية</span>
            </span>
            <div className="text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-2 tabular-nums">
              <AnimatedCounter value={branchBirths.length + branchDeaths.length} locale="en-US" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="md:col-span-3">
          <BentoCard
            interactive
            onClick={() => setActiveTab("requests")}
            className={`p-5 rounded-xl h-full flex flex-col justify-between shadow-none cursor-pointer transition-colors ${
              actionableVitalRequests.length > 0
                ? "border-[#C29B48]/40 dark:border-[#D9B462]/35 bg-[#C29B48]/[0.06] dark:bg-[#D9B462]/[0.07]"
                : "border-[#E2EAE7] dark:border-white/[0.08]"
            }`}
          >
            <span className="text-xs font-semibold text-[#8A6A24] dark:text-[#D9B462] flex items-center gap-1.5">
              <Inbox className="w-3.5 h-3.5" />
              <span>طلبات واردة بانتظار الاعتماد</span>
            </span>
            <div className="text-2xl font-extrabold text-[#8A6A24] dark:text-[#D9B462] mt-2 tabular-nums">
              <AnimatedCounter value={actionableVitalRequests.length} locale="en-US" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="md:col-span-3">
          <BentoCard
            interactive
            onClick={() => setActiveTab("birth")}
            className="p-5 rounded-xl h-full flex flex-col justify-between border-[#E2EAE7] dark:border-white/[0.08] shadow-none cursor-pointer"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              شهادات الميلاد المسجلة
            </span>
            <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-300 mt-2 tabular-nums">
              <AnimatedCounter value={branchBirths.length} locale="en-US" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem className="md:col-span-2">
          <BentoCard
            interactive
            onClick={() => setActiveTab("death")}
            className="p-5 rounded-xl h-full flex flex-col justify-between border-[#E2EAE7] dark:border-white/[0.08] shadow-none cursor-pointer"
          >
            <span className="text-xs font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              شهادات الوفاة المقيدة
            </span>
            <div className="text-2xl font-extrabold text-[#C8433E] dark:text-[#FF5A52] mt-2 tabular-nums">
              <AnimatedCounter value={branchDeaths.length} locale="en-US" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {activeTab !== "requests" && actionableVitalRequests.length > 0 && (
        <div className="p-4 rounded-xl bg-[#C29B48]/[0.08] dark:bg-[#D9B462]/[0.10] border border-[#C29B48]/30 dark:border-[#D9B462]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#163D42] dark:text-[#F4F7F7]">
            <div className="w-8 h-8 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#C29B48]/30 dark:border-[#D9B462]/30 flex items-center justify-center shrink-0">
              <Inbox className="w-4 h-4 text-[#C29B48] dark:text-[#D9B462]" />
            </div>
            <span className="font-bold">
              يوجد{" "}
              <span className="font-mono tabular-nums text-[#8A6A24] dark:text-[#D9B462]">
                {actionableVitalRequests.length}
              </span>{" "}
              طلب تسجيل ميلاد أو وفاة وارد من المستشفيات بانتظار المراجعة والاعتماد.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("requests")}
            className="hw-coral-btn !px-4 !py-2 text-xs shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>عرض ومراجعة الطلبات الواردة</span>
          </button>
        </div>
      )}

      <BentoCard className="hw-filter-bar p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-none">
        <div className="hw-segmented flex-wrap w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab("birth")}
            data-active={activeTab === "birth"}
            aria-pressed={activeTab === "birth"}
            className="hw-pill-btn !px-4 !py-2 text-xs tabular-nums"
          >
            <Baby className="w-4 h-4" />
            <span>شهادات الميلاد المسجلة ({branchBirths.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("death")}
            data-active={activeTab === "death"}
            aria-pressed={activeTab === "death"}
            className="hw-pill-btn !px-4 !py-2 text-xs tabular-nums"
          >
            <HeartCrack className="w-4 h-4" />
            <span>شهادات الوفاة المسجلة ({branchDeaths.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("requests")}
            data-active={activeTab === "requests"}
            aria-pressed={activeTab === "requests"}
            className="hw-pill-btn !px-4 !py-2 text-xs tabular-nums"
          >
            <Inbox className="w-4 h-4" />
            <span>طلبات التسجيل الواردة ({branchVitalRequests.length})</span>
            {actionableVitalRequests.length > 0 && (
              <span className="hw-gold-badge !px-1.5 !py-0.5 text-[10px] font-mono tabular-nums">
                <span className="hw-gold-dot" />
                {actionableVitalRequests.length}
              </span>
            )}
          </button>
        </div>

        <div className="relative w-full md:w-96">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C2C2E] dark:text-white opacity-70 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              activeTab === "requests"
                ? "بحث برقم الطلب، اسم المولود، اسم الأب، أو الرقم الوطني..."
                : activeTab === "birth"
                ? "بحث برقم الشهادة، الرقم الوطني للطفل، أو اسم الطفل..."
                : "بحث برقم شهادة الوفاة، الرقم الوطني للمتوفى، أو الاسم..."
            }
            className="hw-filter-input w-full !pr-11 !pl-4 text-xs"
          />
        </div>
      </BentoCard>

      {activeTab === "birth" && (
        <div className="hw-table-wrap">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#456A6D] dark:text-[#8E9B9D]">
              <Loader2 className="w-8 h-8 animate-spin text-[#147A77] dark:text-[#178A86]" />
              <p className="text-xs">جاري تحميل شهادات الميلاد...</p>
            </div>
          ) : filteredBirths.length === 0 ? (
            <div className="py-16 text-center text-[#456A6D] dark:text-[#8E9B9D]">
              <Baby className="w-12 h-12 mx-auto opacity-40 mb-2 text-[#147A77] dark:text-[#8E8F90]" />
              <p className="font-semibold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                لا توجد شهادات ميلاد مسجلة مطابقة للبحث
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr>
                    <th className="py-3.5 px-4">رقم الشهادة</th>
                    <th className="py-3.5 px-4">اسم المولود</th>
                    <th className="py-3.5 px-4">الرقم الوطني الممنوح</th>
                    <th className="py-3.5 px-4">اسم الأب ورقم هويته</th>
                    <th className="py-3.5 px-4">تاريخ الميلاد</th>
                    <th className="py-3.5 px-4">المستشفى</th>
                    <th className="py-3.5 px-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBirths.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                        {b.certificateNumber}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        <div className="flex items-center gap-2">
                          <Baby className="w-4 h-4 text-[#147A77] dark:text-white shrink-0" />
                          <span>{b.childFullName}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              b.gender === "Female"
                                ? "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25"
                                : "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:border-sky-400/25"
                            }`}
                          >
                            {b.gender === "Female" ? "أنثى" : "ذكر"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#126B58] dark:text-[#20C373]">
                        {b.childNationalNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">{b.fatherFullName}</div>
                        <div className="font-mono tabular-nums text-[10px] text-[#456A6D] dark:text-[#8E8F90]">
                          {b.fatherNationalNumber}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                        <span dir="ltr" className="inline-block">
                          {formatDate(b.dateOfBirth)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                        {b.hospitalName || "غير محدد"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setQrModalCert({
                                title: "رمز التحقق لشهادة الميلاد",
                                documentType: "شهادة ميلاد رسمية",
                                documentNumber: b.certificateNumber,
                                holderName: b.childFullName,
                                qrPayload: b.verificationUrl || b.qrCodePayload || b.certificateNumber,
                              })
                            }
                            className="hw-pill-btn !p-1.5"
                            title="فحص رمز QR والتحقق الرسمي"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBirthModal(b)}
                            className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/15 dark:bg-[#20C373]/12 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373] border border-emerald-500/20 dark:border-[#20C373]/25 rounded-full font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                            title="تعديل بيانات المولود وشهادة الميلاد"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedBirth(b)}
                            className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                            <span>عرض الشهادة</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "death" && (
        <div className="hw-table-wrap">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#456A6D] dark:text-[#8E9B9D]">
              <Loader2 className="w-8 h-8 animate-spin text-[#C8433E] dark:text-[#FF5A52]" />
              <p className="text-xs">جاري تحميل شهادات الوفاة...</p>
            </div>
          ) : filteredDeaths.length === 0 ? (
            <div className="py-16 text-center text-[#456A6D] dark:text-[#8E9B9D]">
              <HeartCrack className="w-12 h-12 mx-auto opacity-40 mb-2 text-[#C8433E] dark:text-[#8E8F90]" />
              <p className="font-semibold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                لا توجد وقائع وفاة مسجلة مطابقة للبحث
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr>
                    <th className="py-3.5 px-4">رقم الشهادة</th>
                    <th className="py-3.5 px-4">اسم المتوفى</th>
                    <th className="py-3.5 px-4">الرقم الوطني</th>
                    <th className="py-3.5 px-4">تاريخ الوفاة</th>
                    <th className="py-3.5 px-4">مكان وسبب الوفاة</th>
                    <th className="py-3.5 px-4">جهة الإصدار</th>
                    <th className="py-3.5 px-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDeaths.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {d.certificateNumber}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        <div className="flex items-center gap-2">
                          <HeartCrack className="w-4 h-4 text-[#C8433E] dark:text-white shrink-0" />
                          <span>{d.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                        {d.nationalNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#C8433E] dark:text-[#FF5A52] font-semibold">
                        <span dir="ltr" className="inline-block">
                          {formatDate(d.deathDate)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                        <div>{d.placeOfDeath || "غير محدد"}</div>
                        <div className="text-[10px] text-[#456A6D] dark:text-[#8E8F90]">
                          {d.causeOfDeath || "غير محدد"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                        {d.issuingBranchName || "فرع الأحوال المدنية"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setQrModalCert({
                                title: "رمز التحقق لشهادة الوفاة",
                                documentType: "شهادة وفاة رسمية",
                                documentNumber: d.certificateNumber,
                                holderName: d.fullName,
                                qrPayload: d.verificationUrl || d.qrCodePayload || d.certificateNumber,
                              })
                            }
                            className="hw-pill-btn !p-1.5"
                            title="فحص رمز QR والتحقق الرسمي"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditDeathModal(d)}
                            className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/15 dark:bg-[#20C373]/12 dark:hover:bg-[#20C373]/20 text-[#126B58] dark:text-[#20C373] border border-emerald-500/20 dark:border-[#20C373]/25 rounded-full font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                            title="تعديل بيانات شهادة الوفاة"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedDeath(d)}
                            className="hw-pill-btn !px-3.5 !py-1.5 text-xs"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                            <span>عرض الشهادة</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="hw-segmented flex-wrap">
            {[
              { key: "all" as const, label: `الكل (${branchVitalRequests.length})` },
              {
                key: "actionable" as const,
                label: `بانتظار المراجعة والاعتماد (${actionableVitalRequests.length})`,
              },
              {
                key: "Issued" as const,
                label: `تم الإصدار (${branchVitalRequests.filter((r) => r.status === "Issued").length})`,
              },
              {
                key: "closed" as const,
                label: `مرفوض / ملغي (${
                  branchVitalRequests.filter(
                    (r) => r.status === "Rejected" || r.status === "Cancelled"
                  ).length
                })`,
              },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setRequestStatusFilter(pill.key)}
                data-active={requestStatusFilter === pill.key}
                aria-pressed={requestStatusFilter === pill.key}
                className="hw-pill-btn !px-3.5 !py-1.5 text-xs tabular-nums"
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="hw-table-wrap">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#456A6D] dark:text-[#8E9B9D]">
                <Loader2 className="w-8 h-8 animate-spin text-[#147A77] dark:text-[#178A86]" />
                <p className="text-xs">جاري تحميل طلبات المواليد والوفيات الواردة...</p>
              </div>
            ) : filteredVitalRequests.length === 0 ? (
              <div className="py-16 text-center text-[#456A6D] dark:text-[#8E9B9D]">
                <Inbox className="w-12 h-12 mx-auto opacity-40 mb-2 text-[#147A77] dark:text-[#8E8F90]" />
                <p className="font-semibold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                  لا توجد طلبات تسجيل ميلاد أو وفاة واردة مطابقة للبحث
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr>
                      <th className="py-3.5 px-4">رقم الطلب</th>
                      <th className="py-3.5 px-4">نوع الواقعة</th>
                      <th className="py-3.5 px-4">بيانات المعني / المولود</th>
                      <th className="py-3.5 px-4">المستشفى / جهة الإرسال</th>
                      <th className="py-3.5 px-4">الفرع المستلم</th>
                      <th className="py-3.5 px-4">تاريخ الإرسال</th>
                      <th className="py-3.5 px-4">الحالة</th>
                      <th className="py-3.5 px-4 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVitalRequests.map((req) => {
                      const payload = parseVitalRequestPayload(req.requestDataJson);
                      const isBirthReq =
                        req.serviceTypeCode?.trim().toUpperCase() ===
                          "BIRTH_CERTIFICATE_REGISTRATION" || Boolean(payload.firstName);
                      const hospitalId =
                        typeof payload.hospitalBranchId === "string"
                          ? payload.hospitalBranchId.toLowerCase()
                          : "";
                      const hospitalName =
                        hospitalBranchNameById.get(hospitalId) ||
                        (typeof payload.placeOfBirth === "string" && payload.placeOfBirth) ||
                        (typeof payload.placeOfDeath === "string" && payload.placeOfDeath) ||
                        "مستشفى معتمد";
                      const childFirstName =
                        typeof payload.firstName === "string" ? payload.firstName.trim() : "";
                      const childGenderLabel =
                        payload.gender !== undefined && payload.gender !== null
                          ? GENDER_VALUE_LABELS[String(payload.gender).trim()]
                          : undefined;
                      const statusStyle =
                        REQUEST_STATUS_COLORS[req.status] || REQUEST_STATUS_COLORS.Pending;
                      const statusLabel = REQUEST_STATUS_LABELS[req.status] || req.status;

                      return (
                        <tr
                          key={req.id}
                          onClick={() => handleOpenVitalRequest(req)}
                          className="cursor-pointer hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                            {req.requestNumber}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                isBirthReq
                                  ? "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:border-sky-400/25"
                                  : "bg-rose-500/10 text-[#C8433E] border-rose-500/20 dark:bg-[#FF5A52]/12 dark:text-[#FF5A52] dark:border-[#FF5A52]/25"
                              }`}
                            >
                              {isBirthReq ? (
                                <>
                                  <Baby className="w-3.5 h-3.5" />
                                  <span>تسجيل ميلاد</span>
                                </>
                              ) : (
                                <>
                                  <HeartCrack className="w-3.5 h-3.5" />
                                  <span>تسجيل وفاة</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {isBirthReq ? (
                              <div>
                                <div className="font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                                  <span>{childFirstName || "مولود جديد"}</span>
                                  {childGenderLabel && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#163D42]/[0.06] dark:bg-[#212A2D] text-[#0C4A4E] dark:text-[#F4F7F7] border border-[#163D42]/12 dark:border-white/[0.08] font-bold">
                                      {childGenderLabel}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                                  الأب: {req.personFullName || "—"} (
                                  <span className="font-mono tabular-nums">
                                    {req.nationalNumber ||
                                      String(payload.fatherNationalNumber || "—")}
                                  </span>
                                  )
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                                  {req.personFullName || "مواطن"}
                                </div>
                                <div className="font-mono tabular-nums text-[11px] text-[#456A6D] dark:text-[#8E8F90]">
                                  {req.nationalNumber || String(payload.nationalNumber || "—")}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                            {hospitalName}
                          </td>
                          <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                            {req.branchName || "فرع الأحوال المدنية"}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                            <span dir="ltr" className="inline-block">
                              {formatDate(req.submissionDate || req.createdAt)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusStyle.badge}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenVitalRequest(req);
                              }}
                              className="hw-coral-btn !px-3.5 !py-1.5 text-[11px]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>
                                {req.status === "Issued" ||
                                req.status === "Rejected" ||
                                req.status === "Cancelled"
                                  ? "عرض التفاصيل"
                                  : "مراجعة واعتماد"}
                              </span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {birthModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeBirthModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <Baby className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                    إصدار شهادة ميلاد رسمية جديدة
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeBirthModal}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleBirthSubmit} autoComplete="off" className="space-y-4 pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      اسم المولود الأول *
                    </label>
                    <input
                      type="text"
                      required
                      value={birthForm.firstName}
                      onChange={(e) => setBirthForm({ ...birthForm, firstName: e.target.value })}
                      placeholder="مثال: محمد، سارة..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      الجنس *
                    </label>
                    <select
                      required
                      value={birthForm.gender}
                      onChange={(e) => setBirthForm({ ...birthForm, gender: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">اختر الجنس...</option>
                      <option value="1">ذكر</option>
                      <option value="2">أنثى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      الرقم الوطني للأب (11 خانة) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={birthForm.fatherNationalNumber}
                      onChange={(e) => handleLookupFatherCivil(e.target.value)}
                      placeholder="01001000001"
                      className={`${inputCls} font-mono`}
                    />
                    {isLookingUpFather && (
                      <div className="mt-1 text-[11px] text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3 animate-spin" />
                        <span>جارٍ التحقق من قيد العائلة...</span>
                      </div>
                    )}
                    {fatherCitizen && !isLookingUpFather && (
                      <div className="mt-1 text-[11px] text-[#0C4A4E] dark:text-[#F4F7F7] font-semibold">
                        الأب: {fatherCitizen.fullName}
                        {fatherCitizen.governorate ? ` • ${fatherCitizen.governorate}` : ""}
                      </div>
                    )}
                    {fatherFamily && !isLookingUpFather && (
                      <div className="mt-1 text-[11px] text-[#126B58] dark:text-[#20C373] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>قيد العائلة مرتبط: بطاقة العائلة رقم ({fatherFamily.familyNumber})</span>
                      </div>
                    )}
                    {!fatherFamily && !isLookingUpFather && birthForm.fatherNationalNumber.trim().length === 11 && (
                      <div className="mt-1 text-[11px] text-[#8A6A24] dark:text-[#D9B462] font-medium flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>تنبيه: لا يوجد قيد عائلي نشط مسجل لهذا الأب</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      الرقم الوطني للأم (11 خانة) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={birthForm.motherNationalNumber}
                      onChange={(e) => handleLookupMotherCivil(e.target.value)}
                      placeholder="01001000002"
                      className={`${inputCls} font-mono`}
                    />
                    {isLookingUpMother && (
                      <div className="mt-1 text-[11px] text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3 animate-spin" />
                        <span>جارٍ التحقق من بيانات الأم...</span>
                      </div>
                    )}
                    {motherCitizen && !isLookingUpMother && (
                      <div className="mt-1 text-[11px] text-[#126B58] dark:text-[#20C373] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>الأم: {motherCitizen.fullName}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      تاريخ الميلاد *
                    </label>
                    <DateInput
                      required
                      value={birthForm.dateOfBirth}
                      onChange={(val) => setBirthForm({ ...birthForm, dateOfBirth: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      محل الميلاد
                    </label>
                    <input
                      type="text"
                      value={birthForm.placeOfBirth}
                      onChange={(e) => setBirthForm({ ...birthForm, placeOfBirth: e.target.value })}
                      placeholder="مثلاً: صنعاء، عدن، تعز..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      فصيلة الدم *
                    </label>
                    <select
                      required
                      value={birthForm.bloodGroup}
                      onChange={(e) => setBirthForm({ ...birthForm, bloodGroup: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">اختر فصيلة الدم...</option>
                      <option value="1">O+</option>
                      <option value="2">O-</option>
                      <option value="3">A+</option>
                      <option value="4">A-</option>
                      <option value="5">B+</option>
                      <option value="6">B-</option>
                      <option value="7">AB+</option>
                      <option value="8">AB-</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      محافظة السكن الحالي
                    </label>
                    <input
                      type="text"
                      value={birthForm.governorate}
                      onChange={(e) => setBirthForm({ ...birthForm, governorate: e.target.value })}
                      placeholder="مثلاً: أمانة العاصمة، عدن، تعز..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      المديرية (السكن الحالي)
                    </label>
                    <input
                      type="text"
                      value={birthForm.district}
                      onChange={(e) => setBirthForm({ ...birthForm, district: e.target.value })}
                      placeholder="مثلاً: السبعين، كريتر، القاهرة..."
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      تفاصيل العنوان الحالي (الحي / الشارع) *
                    </label>
                    <input
                      type="text"
                      required
                      value={birthForm.addressDetails}
                      onChange={(e) => setBirthForm({ ...birthForm, addressDetails: e.target.value })}
                      placeholder="الحي، الشارع، رقم المنزل"
                      className={inputCls}
                    />
                  </div>
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={closeBirthModal}
                    className="hw-dialog-cancel-btn"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ وإصدار الوثيقة</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deathModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeDeathModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-md w-full p-6"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <HeartCrack className="w-5 h-5 text-[#C8433E] dark:text-[#FF5A52]" />
                  </div>
                  <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                    قيد واقعة وفاة رسمية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeDeathModal}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleDeathSubmit} autoComplete="off" className="space-y-4 pt-4">
                <div className="bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl p-3.5 text-xs text-[#C8433E] dark:text-[#FF5A52] leading-relaxed">
                  تنبيه هام: يؤدي قيد الوفاة وإصدار الشهادة إلى تحويل حالة المواطن إلى متوفى، وإيقاف البطاقة الشخصية وجواز السفر، وتعليق الحساب الرقمي وإلغاء جميع الجلسات والأجهزة الموثوقة، وإيقاف الحساب الوظيفي وسحب الصلاحيات الإدارية تلقائياً.
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    الرقم الوطني للمتوفى (11 خانة) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    value={deathForm.nationalNumber}
                    onChange={(e) => handleLookupDeceasedCivil(e.target.value)}
                    placeholder="01001000005"
                    className={`${inputCls} font-mono`}
                  />
                  {lookingUpDeceased && (
                    <div className="mt-1.5 text-[11px] text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3 animate-spin" />
                      <span>جارٍ استرجاع بيانات المواطن...</span>
                    </div>
                  )}
                  {(deceasedLookup || deceasedCitizen) && !lookingUpDeceased && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-[11px] space-y-0.5">
                      <div className="font-bold text-[#C8433E] dark:text-[#FF5A52] flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {deceasedCitizen?.fullName || deceasedLookup?.fullName}
                          {deceasedLookup?.accountStatus
                            ? ` (حالة الحساب: ${deceasedLookup.accountStatus})`
                            : ""}
                        </span>
                      </div>
                      {deceasedCitizen && (
                        <div className="text-[#456A6D] dark:text-[#8E9B9D]">
                          {deceasedCitizen.dateOfBirth && (
                            <span>
                              الميلاد:{" "}
                              <span dir="ltr" className="font-mono inline-block">
                                {formatDate(deceasedCitizen.dateOfBirth)}
                              </span>
                            </span>
                          )}
                          {deceasedCitizen.gender && ` • ${formatGenderArabic(deceasedCitizen.gender)}`}
                          {deceasedCitizen.governorate && ` • ${deceasedCitizen.governorate}`}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    تاريخ الوفاة *
                  </label>
                  <DateInput
                    required
                    value={deathForm.deathDate}
                    onChange={(val) => setDeathForm({ ...deathForm, deathDate: val })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    مكان الوفاة
                  </label>
                  <input
                    type="text"
                    value={deathForm.placeOfDeath}
                    onChange={(e) => setDeathForm({ ...deathForm, placeOfDeath: e.target.value })}
                    placeholder="مثلاً: المستشفى أو المدينة"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    سبب الوفاة
                  </label>
                  <input
                    type="text"
                    value={deathForm.causeOfDeath}
                    onChange={(e) => setDeathForm({ ...deathForm, causeOfDeath: e.target.value })}
                    placeholder="مثلاً: طبيعية / توقف القلب..."
                    className={inputCls}
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={closeDeathModal}
                    className="hw-dialog-cancel-btn"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-[#C8433E] hover:bg-[#B03530] dark:bg-[#FF5A52] dark:hover:bg-[#E84D46] text-white dark:text-[#121718] rounded-full font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تأكيد وقيد الوفاة</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedBirth && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setSelectedBirth(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                    شهادة ميلاد رسمية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBirth(null)}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 my-4 border-2 border-dashed border-[#C29B48]/45 dark:border-[#D9B462]/35 rounded-xl bg-[#F0F5F4]/80 dark:bg-[#212A2D]/70 space-y-5">
                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                    الجمهورية اليمنية • وزارة الداخلية
                  </p>
                  <p className="text-xs font-extrabold text-[#0C4A4E] dark:text-[#F4F7F7]">
                    مصلحة الأحوال المدنية والسجل المدني
                  </p>
                  <h2 className="text-xl font-black text-[#163D42] dark:text-[#F4F7F7] pt-1">
                    شـهـادة مـيـلاد
                  </h2>
                  <p className="font-mono text-xs font-bold text-[#456A6D] dark:text-[#8E8F90]">
                    رقم القيد: {selectedBirth.certificateNumber}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs pt-2">
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      اسم المولود بالكامل:
                    </span>
                    <span className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedBirth.childFullName}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      الرقم الوطني الدائم:
                    </span>
                    <span className="font-mono font-bold text-sm text-[#126B58] dark:text-[#20C373]">
                      {selectedBirth.childNationalNumber}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      اسم الأب ورقم هويته:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedBirth.fatherFullName} ({selectedBirth.fatherNationalNumber})
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      اسم الأم ورقم هويتها:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedBirth.motherFullName} ({selectedBirth.motherNationalNumber})
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      تاريخ ومكان الميلاد:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      <span dir="ltr" className="font-mono inline-block">
                        {formatDate(selectedBirth.dateOfBirth)}
                      </span>{" "}
                      - {selectedBirth.placeOfBirth}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      المستشفى المُبلغ:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedBirth.hospitalName || "غير محدد"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-[10px] text-[#456A6D] dark:text-[#8E8F90] pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <span>
                    تاريخ التحرير:{" "}
                    <span dir="ltr" className="font-mono inline-block">
                      {formatDate(selectedBirth.issueDate)}
                    </span>
                  </span>
                  <span>
                    رقم المرجع:{" "}
                    <span dir="ltr" className="font-mono inline-block">
                      {selectedBirth.id.substring(0, 12)}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedBirth;
                    setSelectedBirth(null);
                    setQrModalCert({
                      title: "رمز التحقق لشهادة الميلاد",
                      documentType: "شهادة ميلاد رسمية",
                      documentNumber: target.certificateNumber,
                      holderName: target.childFullName,
                      qrPayload: target.verificationUrl || target.qrCodePayload || target.certificateNumber,
                    });
                  }}
                  className="hw-pill-btn !px-3.5 !py-2.5 text-xs"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                  <span>رمز التحقق (QR)</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedBirth;
                      setSelectedBirth(null);
                      openEditBirthModal(target);
                    }}
                    className="hw-pill-btn !px-4 !py-2.5 text-xs"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#126B58] dark:text-[#20C373]" />
                    <span>تعديل البيانات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="hw-coral-btn !px-5 !py-2.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة الشهادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBirth(null)}
                    className="hw-dialog-cancel-btn"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedDeath && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setSelectedDeath(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[#C8433E] dark:text-[#FF5A52]" />
                  </div>
                  <h3 className="font-extrabold text-[#C8433E] dark:text-[#FF5A52] text-base">
                    شهادة وفاة رسمية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeath(null)}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 my-4 border-2 border-dashed border-rose-500/35 dark:border-[#FF5A52]/30 rounded-xl bg-rose-500/[0.04] dark:bg-[#FF5A52]/[0.06] space-y-5">
                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                    الجمهورية اليمنية • وزارة الداخلية
                  </p>
                  <p className="text-xs font-extrabold text-[#0C4A4E] dark:text-[#F4F7F7]">
                    مصلحة الأحوال المدنية والسجل المدني
                  </p>
                  <h2 className="text-xl font-black text-[#C8433E] dark:text-[#FF5A52] pt-1">
                    شـهـادة وفـاة
                  </h2>
                  <p className="font-mono text-xs font-bold text-[#456A6D] dark:text-[#8E8F90]">
                    رقم القيد: {selectedDeath.certificateNumber}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs pt-2">
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      اسم المتوفى بالكامل:
                    </span>
                    <span className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedDeath.fullName}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      الرقم الوطني:
                    </span>
                    <span className="font-mono font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedDeath.nationalNumber}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      تاريخ الوفاة:
                    </span>
                    <span dir="ltr" className="font-semibold font-mono text-[#C8433E] dark:text-[#FF5A52] inline-block">
                      {formatDate(selectedDeath.deathDate)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      مكان الوفاة:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedDeath.placeOfDeath || "غير محدد"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] sm:col-span-2">
                    <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">
                      سبب الوفاة:
                    </span>
                    <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      {selectedDeath.causeOfDeath || "غير محدد"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-[10px] text-[#456A6D] dark:text-[#8E8F90] pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <span>
                    تاريخ التحرير:{" "}
                    <span dir="ltr" className="font-mono inline-block">
                      {formatDate(selectedDeath.issueDate)}
                    </span>
                  </span>
                  <span>
                    رقم المرجع:{" "}
                    <span dir="ltr" className="font-mono inline-block">
                      {selectedDeath.id.substring(0, 12)}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDeath;
                    setSelectedDeath(null);
                    setQrModalCert({
                      title: "رمز التحقق لشهادة الوفاة",
                      documentType: "شهادة وفاة رسمية",
                      documentNumber: target.certificateNumber,
                      holderName: target.fullName,
                      qrPayload: target.verificationUrl || target.qrCodePayload || target.certificateNumber,
                    });
                  }}
                  className="hw-pill-btn !px-3.5 !py-2.5 text-xs"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                  <span>رمز التحقق (QR)</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedDeath;
                      setSelectedDeath(null);
                      openEditDeathModal(target);
                    }}
                    className="hw-pill-btn !px-4 !py-2.5 text-xs"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#126B58] dark:text-[#20C373]" />
                    <span>تعديل البيانات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="hw-coral-btn !px-5 !py-2.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة الشهادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDeath(null)}
                    className="hw-dialog-cancel-btn"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedRequest && (() => {
          const payload = parseVitalRequestPayload(selectedRequest.requestDataJson);
          const isBirthReq =
            selectedRequest.serviceTypeCode?.trim().toUpperCase() ===
              "BIRTH_CERTIFICATE_REGISTRATION" || Boolean(payload.firstName);
          const hospitalId =
            typeof payload.hospitalBranchId === "string"
              ? payload.hospitalBranchId.toLowerCase()
              : "";
          const hospitalName =
            hospitalBranchNameById.get(hospitalId) ||
            (typeof payload.placeOfBirth === "string" && payload.placeOfBirth) ||
            (typeof payload.placeOfDeath === "string" && payload.placeOfDeath) ||
            "مستشفى معتمد";
          const statusStyle =
            REQUEST_STATUS_COLORS[selectedRequest.status] || REQUEST_STATUS_COLORS.Pending;
          const statusLabel =
            REQUEST_STATUS_LABELS[selectedRequest.status] || selectedRequest.status;
          const docUrl =
            typeof payload.documentUrl === "string" && payload.documentUrl.trim()
              ? filesService.getFullUrl(payload.documentUrl)
              : null;

          const detailRows: { label: string; value: string }[] = isBirthReq
            ? [
                {
                  label: "الاسم الأول للمولود",
                  value: String(payload.firstName || "—"),
                },
                {
                  label: "الجنس",
                  value:
                    GENDER_VALUE_LABELS[String(payload.gender ?? "").trim()] ||
                    String(payload.gender || "—"),
                },
                {
                  label: "فصيلة الدم",
                  value:
                    BLOOD_GROUP_VALUE_LABELS[String(payload.bloodGroup ?? "").trim()] ||
                    String(payload.bloodGroup || "—"),
                },
                {
                  label: "تاريخ الميلاد",
                  value: payload.dateOfBirth ? formatDate(String(payload.dateOfBirth)) : "—",
                },
                {
                  label: "مكان الميلاد",
                  value: String(payload.placeOfBirth || "—"),
                },
                {
                  label: "المستشفى المُبلغ",
                  value: hospitalName,
                },
                {
                  label: "اسم الأب المسجل",
                  value: selectedRequest.personFullName || "—",
                },
                {
                  label: "الرقم الوطني للأب",
                  value: String(
                    payload.fatherNationalNumber || selectedRequest.nationalNumber || "—"
                  ),
                },
                {
                  label: "الرقم الوطني للأم",
                  value: String(payload.motherNationalNumber || "—"),
                },
                {
                  label: "العنوان (المحافظة - المديرية)",
                  value:
                    [payload.governorate, payload.district, payload.addressDetails]
                      .filter(Boolean)
                      .map(String)
                      .join(" - ") || "—",
                },
              ]
            : [
                {
                  label: "اسم المتوفى",
                  value: selectedRequest.personFullName || "—",
                },
                {
                  label: "الرقم الوطني للمتوفى",
                  value: String(payload.nationalNumber || selectedRequest.nationalNumber || "—"),
                },
                {
                  label: "تاريخ الوفاة",
                  value: payload.deathDate ? formatDate(String(payload.deathDate)) : "—",
                },
                {
                  label: "مكان الوفاة",
                  value: String(payload.placeOfDeath || "—"),
                },
                {
                  label: "سبب الوفاة",
                  value: String(payload.causeOfDeath || "غير محدد"),
                },
                {
                  label: "المستشفى المُبلغ",
                  value: hospitalName,
                },
              ];

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
              onClick={() => setSelectedRequest(null)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
            >
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
                transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
                onClick={(e) => e.stopPropagation()}
                className="hw-dialog-surface rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                          {isBirthReq
                            ? "مراجعة واعتماد طلب تسجيل ميلاد"
                            : "مراجعة واعتماد إخطار وفاة"}{" "}
                          <span className="font-mono tabular-nums text-[#147A77] dark:text-[#178A86]">
                            #{selectedRequest.requestNumber}
                          </span>
                        </h3>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusStyle.badge}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                        الفرع المستلم: {selectedRequest.branchName || "فرع الأحوال المدنية"} • تاريخ
                        الإرسال:{" "}
                        {formatDateTime(selectedRequest.submissionDate || selectedRequest.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRequest(null)}
                    className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {detailRows.map((row) => (
                      <div
                        key={row.label}
                        className="p-3 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] flex items-center justify-between gap-2"
                      >
                        <span className="text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                          {row.label}:
                        </span>
                        <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] font-mono tabular-nums text-left">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  {docUrl && (
                    <div className="p-3.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        <FileText className="w-4 h-4 text-[#147A77] dark:text-white" />
                        <span>المستند المرفق مع البلاغ</span>
                      </div>
                      <a
                        href={docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hw-pill-btn !px-3 !py-1.5 text-[11px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                        <span>فتح المرفق</span>
                      </a>
                    </div>
                  )}

                  {selectedRequest.rejectionReason &&
                    (selectedRequest.status === "Rejected" ||
                      selectedRequest.status === "Cancelled") && (
                      <div className="p-3.5 rounded-xl bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 space-y-1">
                        <div className="font-bold text-[#C8433E] dark:text-[#FF5A52]">
                          {selectedRequest.status === "Cancelled" ? "سبب الإلغاء:" : "سبب الرفض:"}
                        </div>
                        <p className="text-[#163D42] dark:text-[#F4F7F7]">
                          {selectedRequest.rejectionReason}
                        </p>
                      </div>
                    )}

                  {selectedRequest.status !== "Issued" &&
                    selectedRequest.status !== "Rejected" &&
                    selectedRequest.status !== "Cancelled" &&
                    !isRejectingRequest &&
                    !isCancellingRequest && (
                      <div className="space-y-1.5">
                        <label className="block font-bold text-[#163D42] dark:text-[#F4F7F7]">
                          ملاحظة المراجع (اختياري):
                        </label>
                        <textarea
                          rows={2}
                          value={requestNote}
                          onChange={(e) => setRequestNote(e.target.value)}
                          placeholder="أضف ملاحظة اعتماد أو تدقيق..."
                          className={inputCls}
                        />
                      </div>
                    )}

                  {isRejectingRequest && (
                    <div className="p-4 rounded-xl bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 space-y-2">
                      <label className="block font-bold text-[#C8433E] dark:text-[#FF5A52]">
                        سبب رفض الطلب (مطلوب):
                      </label>
                      <textarea
                        rows={2}
                        value={requestRejectionReason}
                        onChange={(e) => setRequestRejectionReason(e.target.value)}
                        placeholder="أدخل سبب الرفض..."
                        className="hw-filter-input w-full text-xs !border-rose-500/35 dark:!border-[#FF5A52]/35"
                      />
                    </div>
                  )}

                  {isCancellingRequest && (
                    <div className="p-4 rounded-xl bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border border-[#C29B48]/28 dark:border-[#D9B462]/30 space-y-2">
                      <label className="block font-bold text-[#8A6A24] dark:text-[#D9B462]">
                        سبب إلغاء الطلب (اختياري):
                      </label>
                      <textarea
                        rows={2}
                        value={requestCancelReason}
                        onChange={(e) => setRequestCancelReason(e.target.value)}
                        placeholder="اكتب سبب إلغاء الطلب..."
                        className="hw-filter-input w-full text-xs !border-[#C29B48]/35 dark:!border-[#D9B462]/35"
                      />
                    </div>
                  )}

                  {requestModalError && (
                    <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="font-medium">{requestModalError}</span>
                    </div>
                  )}
                </div>

                <div className="px-6 py-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRequest(null)}
                    className="hw-dialog-cancel-btn"
                  >
                    إغلاق
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {isRejectingRequest ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsRejectingRequest(false);
                            setRequestModalError(null);
                          }}
                          className="hw-dialog-cancel-btn"
                        >
                          تراجع
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVitalRequestStatusChange("Rejected")}
                          disabled={requestActionLoading}
                          className="px-5 py-2 rounded-full bg-[#C8433E] hover:bg-[#B03530] dark:bg-[#FF5A52] dark:hover:bg-[#E84D46] text-white dark:text-[#121718] font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          {requestActionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          <span>تأكيد الرفض</span>
                        </button>
                      </>
                    ) : isCancellingRequest ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCancellingRequest(false);
                            setRequestModalError(null);
                          }}
                          className="hw-dialog-cancel-btn"
                        >
                          تراجع
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelVitalRequest}
                          disabled={requestActionLoading}
                          className="px-5 py-2 rounded-full bg-[#0C4A4E] hover:bg-[#147A77] text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          {requestActionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          <span>تأكيد الإلغاء</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {selectedRequest.status !== "Issued" &&
                          selectedRequest.status !== "Rejected" &&
                          selectedRequest.status !== "Cancelled" && (
                            <>
                              <button
                                type="button"
                                onClick={() => setIsCancellingRequest(true)}
                                className="px-4 py-2 rounded-full bg-[#C29B48]/10 hover:bg-[#C29B48]/18 dark:bg-[#D9B462]/12 dark:hover:bg-[#D9B462]/20 border border-[#C29B48]/28 dark:border-[#D9B462]/30 text-[#8A6A24] dark:text-[#D9B462] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>إلغاء</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setIsRejectingRequest(true)}
                                className="px-4 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/15 dark:bg-[#FF5A52]/12 dark:hover:bg-[#FF5A52]/20 border border-rose-500/20 dark:border-[#FF5A52]/25 text-[#C8433E] dark:text-[#FF5A52] font-bold text-xs cursor-pointer transition-colors"
                              >
                                رفض
                              </button>
                            </>
                          )}

                        {(selectedRequest.status === "Pending" ||
                          selectedRequest.status === "UnderReview") && (
                          <button
                            type="button"
                            onClick={() => handleVitalRequestStatusChange("Approved")}
                            disabled={requestActionLoading}
                            className="hw-coral-btn !px-5 !py-2 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                          >
                            {requestActionLoading ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>اعتماد</span>
                          </button>
                        )}

                        {(selectedRequest.status === "UnderReview" ||
                          selectedRequest.status === "Approved") && (
                          <button
                            type="button"
                            onClick={() => handleVitalRequestStatusChange("Issued")}
                            disabled={requestActionLoading}
                            className="px-5 py-2 rounded-full bg-[#126B58] hover:bg-[#0C4A4E] dark:bg-[#20C373] dark:hover:bg-[#19AE64] text-white dark:text-[#121718] font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                          >
                            {requestActionLoading ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Printer className="w-3.5 h-3.5" />
                            )}
                            <span>إصدار الشهادة</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {editingBirth && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeEditBirthModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <Edit2 className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      تعديل بيانات شهادة الميلاد والمولود
                    </h3>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E8F90] font-mono">
                      {editingBirth.certificateNumber} • {editingBirth.childFullName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEditBirthModal}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditBirthSubmit} autoComplete="off" className="space-y-4 pt-4">
                {loadingEditBirth && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#147A77] dark:text-[#8E9B9D]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري جلب البيانات السابقة للشهادة...</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      الاسم الأول للمولود *
                    </label>
                    <input
                      type="text"
                      required
                      value={editBirthForm.firstName}
                      onChange={(e) => updateEditBirthField("firstName", e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      فصيلة الدم
                    </label>
                    <select
                      value={editBirthForm.bloodGroup}
                      onChange={(e) => updateEditBirthField("bloodGroup", e.target.value)}
                      className={inputCls}
                    >
                      <option value="">اختر فصيلة الدم...</option>
                      {BLOOD_GROUP_OPTIONS.map((bg) => (
                        <option key={bg.num} value={String(bg.num)}>
                          {bg.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      محل الميلاد
                    </label>
                    <input
                      type="text"
                      value={editBirthForm.placeOfBirth}
                      onChange={(e) => updateEditBirthField("placeOfBirth", e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      محافظة السكن
                    </label>
                    <input
                      type="text"
                      value={editBirthForm.governorate}
                      onChange={(e) => updateEditBirthField("governorate", e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      المديرية
                    </label>
                    <input
                      type="text"
                      value={editBirthForm.district}
                      onChange={(e) => updateEditBirthField("district", e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                      تفاصيل العنوان
                    </label>
                    <input
                      type="text"
                      value={editBirthForm.addressDetails}
                      onChange={(e) => updateEditBirthField("addressDetails", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={closeEditBirthModal}
                    className="hw-dialog-cancel-btn"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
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

      <AnimatePresence>
        {editingDeath && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={closeEditDeathModal}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl max-w-md w-full p-6"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#2C2C2E]/15 dark:border-[#8E8F90]/25 text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center shrink-0">
                    <Edit2 className="w-5 h-5 text-[#C8433E] dark:text-[#FF5A52]" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      تعديل بيانات شهادة الوفاة
                    </h3>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E8F90] font-mono">
                      {editingDeath.certificateNumber} • {editingDeath.fullName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEditDeathModal}
                  className="p-1.5 rounded-full text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditDeathSubmit} autoComplete="off" className="space-y-4 pt-4">
                {loadingEditDeath && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#147A77] dark:text-[#8E9B9D]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري جلب البيانات السابقة للشهادة...</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    تاريخ الوفاة *
                  </label>
                  <DateInput
                    required
                    value={editDeathForm.deathDate}
                    onChange={(val) => updateEditDeathField("deathDate", val)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    مكان الوفاة
                  </label>
                  <input
                    type="text"
                    value={editDeathForm.placeOfDeath}
                    onChange={(e) => updateEditDeathField("placeOfDeath", e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-1">
                    سبب الوفاة
                  </label>
                  <input
                    type="text"
                    value={editDeathForm.causeOfDeath}
                    onChange={(e) => updateEditDeathField("causeOfDeath", e.target.value)}
                    className={inputCls}
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 dark:bg-[#FF5A52]/12 border border-rose-500/20 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button
                    type="button"
                    onClick={closeEditDeathModal}
                    className="hw-dialog-cancel-btn"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="hw-coral-btn !px-5 !py-2"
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

      {qrModalCert && (
        <QrCodeModal
          isOpen={!!qrModalCert}
          onClose={() => setQrModalCert(null)}
          title={qrModalCert.title}
          documentType={qrModalCert.documentType}
          documentNumber={qrModalCert.documentNumber}
          holderName={qrModalCert.holderName}
          qrPayload={qrModalCert.qrPayload}
        />
      )}
    </div>
  );
}

export default function VitalEventsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#456A6D] dark:text-[#8E9B9D]">
          جاري تحميل الوقائع الحيوية...
        </div>
      }
    >
      <VitalEventsContent />
    </Suspense>
  );
}
