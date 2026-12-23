"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  X,
  FilePlus2,
  Search,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  RefreshCw,
  Camera,
  Upload,
  Image as ImageIcon,
  FileText,
} from "lucide-react";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { passportsService } from "@/lib/api/passportsService";
import { apiGetActiveBranchesByOrganization, apiGetCitizenAccountStatus } from "@/lib/api/authService";
import { AGENCY_ORGANIZATION_IDS } from "@/lib/constants/portal-config";
import { filesService } from "@/lib/api/filesService";
import { formatDate } from "@/lib/utils";
import {
  ServiceTypeDto,
  ServiceRequestDto,
  CreateServiceRequestCommand,
} from "@/types/serviceRequests";
import { useNotification } from "@/context/NotificationContext";
import { DateInput } from "@/components/ui";
import { evaluateStoredPhotoValidity } from "@/lib/utils";

interface BranchOption {
  id: string;
  name: string;
  governorate?: string;
}

interface FoundCitizenSummary {
  id: string;
  nationalNumber: string;
  fullName: string;
  photoUrl: string;
  photoUpdatedAt?: string | null;
  gender?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  bloodType?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  maritalStatus?: string;
  phoneNumber?: string;
  personStatus?: string;
}

const FALLBACK_BRANCHES: Record<"civil-registry" | "passports", BranchOption[]> = {
  "civil-registry": [
    {
      id: "018f7d9a-2000-7000-8000-000000000001",
      name: "مصلحة الأحوال المدنية - صنعاء (المركز الرئيسي)",
      governorate: "أمانة العاصمة",
    },
    {
      id: "018f7d9a-2000-7000-8000-000000000002",
      name: "مصلحة الأحوال المدنية - عدن",
      governorate: "عدن",
    },
  ],
  passports: [
    {
      id: "018f7d9a-2000-7000-8000-000000000005",
      name: "مصلحة الهجرة والجوازات والجنسية - صنعاء",
      governorate: "أمانة العاصمة",
    },
  ],
};

const MARITAL_DISPLAY_LABELS: Record<string, string> = {
  Single: "أعزب / عزباء",
  Married: "متزوج / متزوجة",
  Divorced: "مطلق / مطلقة",
  Widowed: "أرمل / أرملة",
};

function cleanCitizenValue(val?: string | null): string {
  if (!val) return "";
  const trimmed = val.trim();
  if (!trimmed || trimmed === "—" || trimmed === "غير محدد") return "";
  return trimmed;
}

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

function mapMaritalStatusToCode(val?: string | number | null): string {
  if (val === null || val === undefined) return "";
  const normalized = String(val).trim();
  if (normalized === "1" || normalized === "Single" || normalized === "أعزب" || normalized === "عزباء") {
    return "1";
  }
  if (normalized === "2" || normalized === "Married" || normalized === "متزوج" || normalized === "متزوجة") {
    return "2";
  }
  if (normalized === "3" || normalized === "Divorced" || normalized === "مطلق" || normalized === "مطلقة") {
    return "3";
  }
  if (normalized === "4" || normalized === "Widowed" || normalized === "أرمل" || normalized === "أرملة") {
    return "4";
  }
  return "";
}

function mapPassportTypeToCode(val?: string | number | null): string {
  if (val === null || val === undefined) return "";
  const normalized = String(val).trim();
  if (normalized === "1" || normalized === "Regular") return "1";
  if (normalized === "2" || normalized === "Diplomatic") return "2";
  if (normalized === "3" || normalized === "Special") return "3";
  return "";
}

interface CreateRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newRequest: ServiceRequestDto) => void;
  portalType: "civil-registry" | "passports";
}

export function CreateRequestModal({
  isOpen,
  onClose,
  onSuccess,
  portalType,
}: CreateRequestModalProps) {
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();

  const [loadingInitial, setLoadingInitial] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [serviceTypes, setServiceTypes] = useState<ServiceTypeDto[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>(FALLBACK_BRANCHES[portalType]);
  const [hospitalBranches, setHospitalBranches] = useState<BranchOption[]>([]);

  const [nationalNumber, setNationalNumber] = useState("");
  const [selectedServiceTypeId, setSelectedServiceTypeId] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");

  const [searchingCitizen, setSearchingCitizen] = useState(false);
  const [foundCitizen, setFoundCitizen] = useState<FoundCitizenSummary | null>(null);
  const [citizenSearched, setCitizenSearched] = useState(false);

  const [maritalStatus, setMaritalStatus] = useState<string>("");
  const [governorate, setGovernorate] = useState("");
  const [district, setDistrict] = useState("");
  const [addressDetails, setAddressDetails] = useState("");

  const [passportType, setPassportType] = useState<string>("");
  const [previousPassportNumber, setPreviousPassportNumber] = useState("");

  const [familyNumber, setFamilyNumber] = useState("");

  const [fatherNationalNumber, setFatherNationalNumber] = useState("");
  const [motherNationalNumber, setMotherNationalNumber] = useState("");
  const [childFirstName, setChildFirstName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [childGender, setChildGender] = useState<string>("");
  const [childBloodGroup, setChildBloodGroup] = useState<string>("");
  const [hospitalBranchId, setHospitalBranchId] = useState("");

  const [deceasedNationalNumber, setDeceasedNationalNumber] = useState("");
  const [deathDate, setDeathDate] = useState("");
  const [placeOfDeath, setPlaceOfDeath] = useState("");
  const [causeOfDeath, setCauseOfDeath] = useState("");

  const [photoUrl, setPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [documentUrl, setDocumentUrl] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const resetAllFields = () => {
    setErrorMsg(null);
    setNationalNumber("");
    setSelectedServiceTypeId("");
    setSelectedBranchId("");
    setFoundCitizen(null);
    setCitizenSearched(false);
    setSearchingCitizen(false);
    setMaritalStatus("");
    setGovernorate("");
    setDistrict("");
    setAddressDetails("");
    setPassportType("");
    setPreviousPassportNumber("");
    setFamilyNumber("");
    setFatherNationalNumber("");
    setMotherNationalNumber("");
    setChildFirstName("");
    setDateOfBirth("");
    setPlaceOfBirth("");
    setChildGender("");
    setChildBloodGroup("");
    setHospitalBranchId("");
    setDeceasedNationalNumber("");
    setDeathDate("");
    setPlaceOfDeath("");
    setCauseOfDeath("");
    setPhotoUrl("");
    setUploadingPhoto(false);
    setDocumentUrl("");
    setUploadingDoc(false);
  };

  const handleClose = () => {
    resetAllFields();
    onClose();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const url = await filesService.uploadPhoto(file);
      setPhotoUrl(url);
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingDoc(true);
    setErrorMsg(null);
    try {
      const url = await filesService.uploadDocument(file);
      setDocumentUrl(url);
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : "فشل رفع المستند.");
    } finally {
      setUploadingDoc(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      resetAllFields();
      return;
    }

    resetAllFields();

    const loadData = async () => {
      setLoadingInitial(true);
      setErrorMsg(null);
      try {
        const targetOrgId =
          portalType === "passports"
            ? AGENCY_ORGANIZATION_IDS["الجوازات"]
            : AGENCY_ORGANIZATION_IDS["الأحوال المدنية"];

        const [allTypes, branchesRes, hospitalsRes] = await Promise.all([
          serviceRequestsService.getServiceTypes(targetOrgId).catch(() => []),
          apiGetActiveBranchesByOrganization(targetOrgId).catch(() => null),
          portalType === "civil-registry"
            ? apiGetActiveBranchesByOrganization(AGENCY_ORGANIZATION_IDS["المستشفيات"]).catch(() => null)
            : Promise.resolve(null),
        ]);

        const filteredTypes =
          portalType === "passports"
            ? allTypes.filter((t) => t.code.includes("PASSPORT") || t.name.includes("جواز"))
            : allTypes.filter((t) => !t.code.includes("PASSPORT") && !t.name.includes("جواز"));

        setServiceTypes(filteredTypes);

        const liveBranches = branchesRes?.isSuccess ? (branchesRes.data ?? []) : [];
        if (liveBranches.length > 0) {
          const mapped: BranchOption[] = liveBranches.map((b) => ({
            id: b.id,
            name: b.branchName,
            governorate: b.governorate,
          }));
          setBranches(mapped);
        } else {
          setBranches(FALLBACK_BRANCHES[portalType]);
        }

        const liveHospitals = hospitalsRes?.isSuccess ? (hospitalsRes.data ?? []) : [];
        if (liveHospitals.length > 0) {
          setHospitalBranches(
            liveHospitals.map((h) => ({ id: h.id, name: h.branchName, governorate: h.governorate }))
          );
        }
      } catch (err) {
        console.warn("Failed to load initial dropdown data:", err);
      } finally {
        setLoadingInitial(false);
      }
    };

    loadData();
  }, [isOpen, portalType]);

  const selectedService = serviceTypes.find((s) => s.id === selectedServiceTypeId);

  const storedPhotoValidity = evaluateStoredPhotoValidity(
    foundCitizen?.photoUrl,
    foundCitizen?.photoUpdatedAt
  );
  const isStoredPhotoMissing = Boolean(
    foundCitizen && !storedPhotoValidity.hasPhoto && foundCitizen.photoUpdatedAt !== undefined
  );
  const isPhotoRequired = storedPhotoValidity.isExpired || isStoredPhotoMissing;

  const isSameAsStoredPhoto = (candidateUrl: string): boolean => {
    const trimmedCandidate = candidateUrl.trim();
    const trimmedStored = foundCitizen?.photoUrl?.trim() || "";
    if (!trimmedCandidate || !trimmedStored) return false;
    return filesService.getFullUrl(trimmedCandidate) === filesService.getFullUrl(trimmedStored);
  };

  const handleSearchCitizen = async (nidOverride?: string) => {
    const nat = (nidOverride ?? nationalNumber).trim();
    if (!nat || nat.length !== 11) {
      const msg = "يرجى إدخال رقم وطني صحيح مكون من 11 رقماً.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setSearchingCitizen(true);
    setErrorMsg(null);
    try {
      const [cardCitizen, statusRes, passportHistory, familiesList] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(nat).catch(() => null),
        apiGetCitizenAccountStatus(nat).catch(() => null),
        portalType === "passports"
          ? passportsService.getPassportHistory(nat).catch(() => [])
          : Promise.resolve([]),
        portalType === "civil-registry"
          ? civilRegistryService.getFamilies().catch(() => [])
          : Promise.resolve([]),
      ]);

      const latestPassport =
        passportHistory.length > 0
          ? [...passportHistory].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )[0]
          : null;

      let resolved: FoundCitizenSummary | null = cardCitizen
        ? {
            id: cardCitizen.id,
            nationalNumber: cardCitizen.nationalNumber,
            fullName: cardCitizen.fullName,
            photoUrl: cardCitizen.photoUrl || latestPassport?.photoUrl || "",
            photoUpdatedAt:
              cardCitizen.photoUpdatedAt !== undefined
                ? cardCitizen.photoUpdatedAt
                : latestPassport?.photoUpdatedAt ?? null,
            gender: cardCitizen.gender,
            dateOfBirth: cardCitizen.dateOfBirth,
            placeOfBirth: cardCitizen.placeOfBirth,
            bloodType: cardCitizen.bloodType,
            governorate: cardCitizen.governorate,
            district: cardCitizen.district,
            addressDetails: cardCitizen.addressDetails,
            maritalStatus: cardCitizen.maritalStatus,
            phoneNumber: cardCitizen.phoneNumber,
            personStatus: cardCitizen.personStatus,
          }
        : null;
      if (!resolved && latestPassport) {
        resolved = {
          id: latestPassport.personId,
          nationalNumber: latestPassport.nationalNumber,
          fullName: latestPassport.fullName,
          photoUrl: latestPassport.photoUrl || "",
          photoUpdatedAt: latestPassport.photoUpdatedAt ?? null,
          gender: latestPassport.gender,
          dateOfBirth: latestPassport.dateOfBirth,
          placeOfBirth: latestPassport.placeOfBirth,
          bloodType: latestPassport.bloodGroup,
          governorate: latestPassport.governorate,
          district: latestPassport.district,
          addressDetails: latestPassport.addressDetails,
          maritalStatus: latestPassport.maritalStatus,
        };
      }
      if (!resolved && statusRes?.isSuccess && statusRes.data) {
        const acc = statusRes.data;
        resolved = {
          id: acc.personId,
          nationalNumber: acc.nationalNumber,
          fullName: acc.personFullName,
          photoUrl: "",
          photoUpdatedAt: undefined,
          phoneNumber: acc.phoneNumber ?? undefined,
        };
      }

      setFoundCitizen(resolved);
      setCitizenSearched(true);

      if (resolved) {
        if (resolved.gender === "Female") {
          setMotherNationalNumber(resolved.nationalNumber);
        } else {
          setFatherNationalNumber(resolved.nationalNumber);
        }
        setDeceasedNationalNumber(resolved.nationalNumber);

        const gov = cleanCitizenValue(resolved.governorate);
        const dist = cleanCitizenValue(resolved.district);
        const addr = cleanCitizenValue(resolved.addressDetails);
        if (gov) setGovernorate(gov);
        if (dist) setDistrict(dist);
        if (addr) setAddressDetails(addr);

        const maritalCode = mapMaritalStatusToCode(resolved.maritalStatus);
        if (maritalCode) setMaritalStatus(maritalCode);

        if (latestPassport) {
          if (latestPassport.passportNumber) {
            setPreviousPassportNumber(latestPassport.passportNumber);
          }
          const pTypeCode = mapPassportTypeToCode(latestPassport.passportType);
          if (pTypeCode) setPassportType(pTypeCode);
        }

        if (familiesList.length > 0) {
          const matchedFamily = familiesList.find(
            (f) => f.headOfFamilyNationalNumber?.trim() === nat
          );
          if (matchedFamily?.familyNumber) {
            setFamilyNumber(matchedFamily.familyNumber);
          }
        }
      }
    } catch (err: unknown) {
      setFoundCitizen(null);
      setCitizenSearched(true);
      const msg = err instanceof Error ? err.message : "لم يتم العثور على المواطن في السجل المدني.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSearchingCitizen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const natNum = nationalNumber.trim();
    if (!natNum || natNum.length !== 11) {
      const msg = "الرقم الوطني للمواطن مطلوب ويجب أن يتكون من 11 رقماً.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!selectedServiceTypeId) {
      const msg = "يرجى اختيار نوع الخدمة.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!selectedBranchId) {
      const msg = "يرجى اختيار الفرع المنفذ.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    let requestDataJson: Record<string, unknown> | null = null;
    const sCode = selectedService?.code || "";
    const uploadedPhotoUrl = photoUrl.trim();

    if (sCode === "NATIONAL_ID_RENEWAL" || sCode === "PASSPORT_RENEWAL") {
      if (uploadedPhotoUrl && isSameAsStoredPhoto(uploadedPhotoUrl)) {
        const msg =
          "لا يمكن إعادة إرسال نفس الصورة المحفوظة؛ يرجى رفع صورة شخصية جديدة ومختلفة أو إزالة الصورة للاعتماد التلقائي على الصورة السارية.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      if ((storedPhotoValidity.isExpired || isStoredPhotoMissing) && !uploadedPhotoUrl) {
        const msg = isStoredPhotoMissing
          ? "لا توجد صورة شخصية محفوظة للمواطن في السجل. يرجى رفع صورة شخصية جديدة."
          : "انتهت صلاحية الصورة الشخصية المحفوظة (تجاوزت 5 سنوات و6 أشهر أو تفتقر لتاريخ تحديث صالح). يرجى رفع صورة شخصية جديدة.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
    }

    if (sCode === "NATIONAL_ID_RENEWAL") {
      if (!maritalStatus) {
        setErrorMsg("يرجى اختيار الحالة الاجتماعية.");
        return;
      }
      requestDataJson = {
        nationalNumber: natNum,
        maritalStatus: Number(maritalStatus),
        governorate: governorate.trim(),
        district: district.trim(),
        addressDetails: addressDetails.trim(),
        photoUrl: uploadedPhotoUrl || undefined,
        documentUrl: documentUrl || undefined,
        issuingBranchId: selectedBranchId,
      };
    } else if (sCode === "PASSPORT_RENEWAL") {
      if (!passportType) {
        setErrorMsg("يرجى اختيار نوع جواز السفر.");
        return;
      }
      requestDataJson = {
        nationalNumber: natNum,
        passportType: Number(passportType),
        previousPassportNumber: previousPassportNumber.trim() || undefined,
        photoUrl: uploadedPhotoUrl || undefined,
        documentUrl: documentUrl || undefined,
        issuingBranchId: selectedBranchId,
      };
    } else if (sCode === "FAMILY_CARD_RENEWAL") {
      if (!familyNumber.trim()) {
        setErrorMsg("يرجى إدخال رقم البطاقة العائلية المراد تجديدها.");
        return;
      }
      requestDataJson = {
        familyNumber: familyNumber.trim(),
        documentUrl: documentUrl || undefined,
        issuingBranchId: selectedBranchId,
      };
    } else if (sCode === "BIRTH_CERTIFICATE_REGISTRATION") {
      if (!fatherNationalNumber.trim() || fatherNationalNumber.trim().length !== 11) {
        setErrorMsg("الرقم الوطني للأب مطلوب (11 رقماً).");
        return;
      }
      if (!motherNationalNumber.trim() || motherNationalNumber.trim().length !== 11) {
        setErrorMsg("الرقم الوطني للأم مطلوب (11 رقماً).");
        return;
      }
      if (!childFirstName.trim()) {
        setErrorMsg("اسم المولود الأول مطلوب.");
        return;
      }
      if (!dateOfBirth) {
        setErrorMsg("تاريخ ميلاد المولود مطلوب.");
        return;
      }
      if (!childGender) {
        setErrorMsg("يرجى اختيار جنس المولود.");
        return;
      }
      if (!childBloodGroup) {
        setErrorMsg("يرجى اختيار فصيلة دم المولود.");
        return;
      }
      if (!hospitalBranchId) {
        setErrorMsg("يرجى اختيار مستشفى الولادة.");
        return;
      }

      const families = await civilRegistryService.getFamilies().catch(() => []);
      const fatherFamily = families.find(
        (f) => f.headOfFamilyNationalNumber?.trim() === fatherNationalNumber.trim()
      );
      if (!fatherFamily) {
        setErrorMsg("لم يتم العثور على قيد عائلي نشط للأب. يشترط وجود بطاقة عائلية سارية لربط المولود.");
        return;
      }

      requestDataJson = {
        fatherNationalNumber: fatherNationalNumber.trim(),
        motherNationalNumber: motherNationalNumber.trim(),
        firstName: childFirstName.trim(),
        dateOfBirth,
        placeOfBirth: placeOfBirth.trim(),
        gender: Number(childGender),
        bloodGroup: Number(childBloodGroup),
        governorate: governorate.trim(),
        district: district.trim(),
        addressDetails: addressDetails.trim(),
        hospitalBranchId,
        familyId: fatherFamily.id,
        documentUrl: documentUrl || undefined,
        issuingBranchId: selectedBranchId,
      };
    } else if (sCode === "DEATH_CERTIFICATE_REGISTRATION") {
      if (!deceasedNationalNumber.trim() || deceasedNationalNumber.trim().length !== 11) {
        setErrorMsg("الرقم الوطني للمتوفى مطلوب (11 رقماً).");
        return;
      }
      if (!deathDate) {
        setErrorMsg("تاريخ الوفاة مطلوب.");
        return;
      }

      requestDataJson = {
        nationalNumber: deceasedNationalNumber.trim(),
        deathDate,
        placeOfDeath: placeOfDeath.trim(),
        causeOfDeath: causeOfDeath.trim(),
        hospitalBranchId: hospitalBranchId || undefined,
        documentUrl: documentUrl || undefined,
        issuingBranchId: selectedBranchId,
      };
    }

    setSubmitting(true);
    try {
      const command: CreateServiceRequestCommand = {
        nationalNumber: natNum,
        personId: foundCitizen?.id,
        serviceTypeId: selectedServiceTypeId,
        branchId: selectedBranchId,
        requestDataJson: requestDataJson ?? undefined,
      };

      const result = await serviceRequestsService.createRequestOnBehalf(command);
      toast.success(`تم تقديم طلب الخدمة بنجاح برقم: ${result.requestNumber || ""}`);
      resetAllFields();
      onSuccess(result);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل إنشاء طلب الخدمة.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderPhotoUploadSection = (title: string, uploadLabel: string, hintText: string) => {
    const hasUploadedNew = Boolean(photoUrl.trim());
    const storedUrl = foundCitizen?.photoUrl?.trim() || "";

    return (
      <div className="md:col-span-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 mt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="font-bold text-slate-700 dark:text-[#E6F1EE] flex items-center gap-1.5 text-xs">
            <Camera className="w-4 h-4 text-[#0C4A4E]" />
            <span>{title}</span>
            {isPhotoRequired ? (
              <span className="text-rose-600 font-bold">* (مطلوب صورة جديدة)</span>
            ) : (
              <span className="font-normal text-[11px] text-slate-500">
                (اختياري إذا كانت الصورة المحفوظة سارية)
              </span>
            )}
          </label>

          {storedPhotoValidity.isKnownValid && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              صورة محفوظة سارية (&lt; 5 سنوات و6 أشهر)
            </span>
          )}
          {storedPhotoValidity.isExpired && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
              <AlertCircle className="w-3 h-3" />
              الصورة المحفوظة منتهية الصلاحية
            </span>
          )}
        </div>

        <div className="flex items-start gap-4">
          <div className="relative w-16 h-20 rounded-lg overflow-hidden border border-slate-300 bg-white flex items-center justify-center shrink-0">
            {hasUploadedNew ? (
              <>
                <img
                  src={filesService.getFullUrl(photoUrl)}
                  alt="الصورة الجديدة"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0 inset-x-0 bg-emerald-700/85 text-[9px] text-center text-white py-0.5 font-bold">
                  جديدة
                </span>
              </>
            ) : storedUrl ? (
              <>
                <img
                  src={filesService.getFullUrl(storedUrl)}
                  alt="الصورة المحفوظة في السجل"
                  className="w-full h-full object-cover opacity-90"
                />
                <span className="absolute bottom-0 inset-x-0 bg-slate-900/70 text-[9px] text-center text-white py-0.5">
                  محفوظة
                </span>
              </>
            ) : (
              <ImageIcon className="w-6 h-6 text-slate-300" />
            )}
          </div>

          <div className="space-y-1.5 flex-1">
            {hasUploadedNew ? (
              <p className="text-[11px] text-emerald-700 font-semibold">
                تم رفع صورة جديدة — سيتم إرفاقها مع الطلب وتحديث تاريخ صلاحية الصورة تلقائياً.
              </p>
            ) : storedPhotoValidity.isKnownValid ? (
              <p className="text-[11px] text-emerald-700 font-semibold leading-relaxed">
                الصورة المحفوظة سارية (تحديث:{" "}
                <span dir="ltr" className="font-mono">
                  {storedPhotoValidity.updatedAtFormatted}
                </span>
                ، صالحة حتى{" "}
                <span dir="ltr" className="font-mono">
                  {storedPhotoValidity.validUntilFormatted}
                </span>
                ) — سيتم اعتمادها تلقائياً عند إرسال الطلب دون رفع صورة جديدة.
              </p>
            ) : storedPhotoValidity.isExpired ? (
              <p className="text-[11px] text-rose-700 font-bold leading-relaxed">
                {storedPhotoValidity.updatedAtFormatted
                  ? `الصورة المحفوظة منتهية الصلاحية (تحديث: ${storedPhotoValidity.updatedAtFormatted} — أقدم من 5 سنوات و6 أشهر). `
                  : "الصورة المحفوظة تفتقر إلى تاريخ تحديث صالح. "}
                يجب رفع صورة شخصية جديدة ومختلفة؛ لن يقبل النظام إعادة استخدام الصورة السابقة.
              </p>
            ) : foundCitizen && !storedPhotoValidity.hasPhoto ? (
              <p className="text-[11px] text-amber-700 font-semibold leading-relaxed">
                لا توجد صورة شخصية محفوظة ظاهرة في السجل؛ يرجى رفع صورة شخصية حديثة إذا لم تتوفر صورة سارية في القيد المدني.
              </p>
            ) : (
              <p className="text-[11px] text-slate-600 leading-relaxed">
                تُعتمد الصورة المحفوظة تلقائياً إذا كانت أحدث من 5 سنوات و6 أشهر؛ وبخلاف ذلك يلزم رفع صورة حديثة.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 dark:text-[#E6F1EE] transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#0C4A4E]" />
                <span>
                  {uploadingPhoto ? "جاري الرفع..." : hasUploadedNew ? "تغيير الصورة الجديدة" : uploadLabel}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              {hasUploadedNew && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl("")}
                  className="text-[11px] text-rose-600 hover:underline font-semibold"
                >
                  إزالة الصورة الجديدة
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-400">{hintText}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md"
        >
          <div className="absolute inset-0" onClick={handleClose} />
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 340, damping: 28, mass: 0.85 }
            }
            className="relative z-10 bg-white dark:bg-[#052F31] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#E2EAE7] dark:border-[#BFE5DF]/18"
          >
            <div className="flex items-center justify-between p-6 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/12 sticky top-0 bg-white dark:bg-[#052F31] z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0C4A4E] dark:bg-[#178A86] text-white flex items-center justify-center">
                  <FilePlus2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                    إنشاء طلب خدمة بالنيابة عن مواطن
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#BFE5DF]/70">
                    تسجيل طلب جديد في النظام
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="p-6 space-y-6 text-xs">
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-800 font-semibold animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-3 p-4 bg-[#f7f9fb] dark:bg-[#07383B]/60 border border-slate-200 dark:border-[#BFE5DF]/15 rounded-xl">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#052F31] flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#0C4A4E]" />
                <span>الرقم الوطني للمواطن</span>
                <span className="text-rose-500">*</span>
              </label>
              {foundCitizen && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  تم التحقق من السجل
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  maxLength={11}
                  value={nationalNumber}
                  onChange={(e) => {
                    const val = normalizeDigits(e.target.value).slice(0, 11);
                    const prev = nationalNumber.trim();
                    setNationalNumber(val);
                    setCitizenSearched(false);
                    setFoundCitizen(null);
                    if (val.length === 11 && val !== prev) {
                      void handleSearchCitizen(val);
                    }
                  }}
                  placeholder="أدخل الرقم الوطني للمواطن (11 رقماً)..."
                  className="w-full bg-white border border-slate-300 rounded-lg pr-4 pl-4 py-2.5 font-mono tabular-nums text-sm text-[#191c1e] focus:outline-none focus:border-[#0C4A4E]"
                />
              </div>

              <button
                type="button"
                onClick={() => handleSearchCitizen()}
                disabled={searchingCitizen || nationalNumber.length !== 11}
                className="px-4 py-2.5 bg-[#0C4A4E] hover:bg-[#052F31] text-white rounded-lg font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                {searchingCitizen ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>تحقق</span>
              </button>
            </div>

            {foundCitizen && (
              <div className="p-3 bg-white dark:bg-[#052F31] border border-emerald-200 dark:border-emerald-700/40 rounded-xl space-y-2.5 animate-fade-in">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-12 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 border border-emerald-200 dark:border-emerald-700/50 flex items-center justify-center font-bold overflow-hidden shrink-0">
                      {cleanCitizenValue(foundCitizen.photoUrl) ? (
                        <img
                          src={filesService.getFullUrl(foundCitizen.photoUrl)}
                          alt={foundCitizen.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-emerald-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-800 dark:text-[#F1F6F4] text-sm truncate">
                        {foundCitizen.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#BFE5DF]/75 font-mono tabular-nums">
                        الرقم الوطني: {foundCitizen.nationalNumber} • الحالة:{" "}
                        <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          {foundCitizen.personStatus === "Deceased" ? "متوفى" : "سجل نشط"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {storedPhotoValidity.isKnownValid && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      صورة سارية
                    </span>
                  )}
                  {storedPhotoValidity.isExpired && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                      <AlertCircle className="w-3 h-3" />
                      صورة منتهية (&gt; 5.5 سنة)
                    </span>
                  )}
                  {isStoredPhotoMissing && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                      <AlertCircle className="w-3 h-3" />
                      لا توجد صورة محفوظة
                    </span>
                  )}
                </div>

                {(cleanCitizenValue(foundCitizen.dateOfBirth) ||
                  cleanCitizenValue(foundCitizen.placeOfBirth) ||
                  cleanCitizenValue(foundCitizen.governorate) ||
                  cleanCitizenValue(foundCitizen.bloodType) ||
                  cleanCitizenValue(foundCitizen.phoneNumber)) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-[#BFE5DF]/12 text-[11px]">
                    {cleanCitizenValue(foundCitizen.dateOfBirth) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          تاريخ الميلاد
                        </span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-[#F1F6F4]" dir="ltr">
                          {formatDate(foundCitizen.dateOfBirth)}
                        </span>
                      </div>
                    )}
                    {cleanCitizenValue(foundCitizen.placeOfBirth) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          محل الميلاد
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-[#F1F6F4]">
                          {foundCitizen.placeOfBirth}
                        </span>
                      </div>
                    )}
                    {cleanCitizenValue(foundCitizen.bloodType) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          فصيلة الدم
                        </span>
                        <span className="font-mono font-bold text-rose-700 dark:text-rose-300" dir="ltr">
                          {foundCitizen.bloodType}
                        </span>
                      </div>
                    )}
                    {cleanCitizenValue(foundCitizen.governorate) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          السكن الحالي
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-[#F1F6F4]">
                          {foundCitizen.governorate}
                          {cleanCitizenValue(foundCitizen.district)
                            ? ` - ${foundCitizen.district}`
                            : ""}
                        </span>
                      </div>
                    )}
                    {foundCitizen.maritalStatus && cleanCitizenValue(foundCitizen.maritalStatus) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          الحالة الاجتماعية
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-[#F1F6F4]">
                          {MARITAL_DISPLAY_LABELS[foundCitizen.maritalStatus] || foundCitizen.maritalStatus}
                        </span>
                      </div>
                    )}
                    {cleanCitizenValue(foundCitizen.phoneNumber) && (
                      <div>
                        <span className="text-slate-400 dark:text-[#BFE5DF]/60 block text-[10px]">
                          الهاتف
                        </span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-[#F1F6F4]" dir="ltr">
                          {foundCitizen.phoneNumber}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {citizenSearched && !foundCitizen && (
              <p className="text-[11px] text-amber-700 font-semibold">
                لم يتم العثور على سجل سابق بالرقم الوطني، سيتم تسجيل الطلب مباشرة وربطه بهذا الرقم.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="font-bold text-[#41484d] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#0C4A4E]" />
                <span>نوع الخدمة المطلوبة</span>
                <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedServiceTypeId}
                onChange={(e) => setSelectedServiceTypeId(e.target.value)}
                className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#191c1e] focus:outline-none focus:border-[#0C4A4E]"
              >
                <option value="">اختر نوع الخدمة...</option>
                {serviceTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-bold text-[#41484d] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0C4A4E]" />
                <span>فرع التنفيذ والإصدار</span>
                <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#191c1e] focus:outline-none focus:border-[#0C4A4E]"
              >
                <option value="">اختر الفرع المنفذ...</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 border border-slate-200 dark:border-[#BFE5DF]/15 rounded-xl space-y-4 bg-white dark:bg-[#07383B]/45">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#BFE5DF]/12 pb-2">
              <FileText className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF]" />
              <h4 className="font-bold text-[#052F31] dark:text-[#F1F6F4]">
                بيانات المعاملة الإضافية ({selectedService?.name || "تفاصيل الخدمة"})
              </h4>
            </div>

            {selectedService?.code === "NATIONAL_ID_RENEWAL" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    الحالة الاجتماعية <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={maritalStatus}
                    onChange={(e) => setMaritalStatus(e.target.value)}
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  >
                    <option value="">اختر الحالة الاجتماعية...</option>
                    <option value="1">أعزب</option>
                    <option value="2">متزوج</option>
                    <option value="3">مطلق</option>
                    <option value="4">أرمل</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">محافظة السكن الحالي</label>
                  <input
                    type="text"
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    placeholder="أدخل المحافظة"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">المديرية</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="أدخل المديرية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">العنوان الحالي</label>
                  <input
                    type="text"
                    value={addressDetails}
                    onChange={(e) => setAddressDetails(e.target.value)}
                    placeholder="الحي، الشارع، رقم المنزل"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                {renderPhotoUploadSection(
                  "الصورة الشخصية للمعاملة",
                  "رفع صورة حديثة",
                  "خلفية بيضاء، ملامح واضحة، دقة لا تقل عن 600×600 بكسل."
                )}
              </div>
            )}

            {selectedService?.code === "PASSPORT_RENEWAL" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    نوع جواز السفر <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={passportType}
                    onChange={(e) => setPassportType(e.target.value)}
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  >
                    <option value="">اختر نوع الجواز...</option>
                    <option value="1">جواز سفر عادي</option>
                    <option value="2">جواز سفر دبلوماسي</option>
                    <option value="3">جواز سفر خاص</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    رقم الجواز السابق (إن وجد)
                  </label>
                  <input
                    type="text"
                    value={previousPassportNumber}
                    onChange={(e) => setPreviousPassportNumber(e.target.value)}
                    placeholder="رقم الجواز السابق"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>

                {renderPhotoUploadSection(
                  "الصورة الشخصية للجواز",
                  "رفع صورة جواز حديثة",
                  "معايير ICAO: خلفية بيضاء نقية، الوجه بالكامل مكشوف، دقة عالية."
                )}
              </div>
            )}

            {selectedService?.code === "FAMILY_CARD_RENEWAL" && (
              <div className="space-y-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    رقم البطاقة العائلية السابقة
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={familyNumber}
                    onChange={(e) => setFamilyNumber(e.target.value)}
                    placeholder="رقم البطاقة العائلية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {selectedService?.code === "BIRTH_CERTIFICATE_REGISTRATION" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    الرقم الوطني للأب <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={fatherNationalNumber}
                    onChange={(e) => setFatherNationalNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="11 رقماً"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    الرقم الوطني للأم <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={motherNationalNumber}
                    onChange={(e) => setMotherNationalNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="11 رقماً"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    اسم المولود <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={childFirstName}
                    onChange={(e) => setChildFirstName(e.target.value)}
                    placeholder="الاسم الأول للمولود"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    تاريخ الميلاد <span className="text-rose-500">*</span>
                  </label>
                  <DateInput
                    required
                    value={dateOfBirth}
                    onChange={(val) => setDateOfBirth(val)}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    جنس المولود <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={childGender}
                    onChange={(e) => setChildGender(e.target.value)}
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  >
                    <option value="">اختر الجنس...</option>
                    <option value="1">ذكر</option>
                    <option value="2">أنثى</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    فصيلة الدم <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={childBloodGroup}
                    onChange={(e) => setChildBloodGroup(e.target.value)}
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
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

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    محل الميلاد
                  </label>
                  <input
                    type="text"
                    value={placeOfBirth}
                    onChange={(e) => setPlaceOfBirth(e.target.value)}
                    placeholder="أدخل محل الميلاد"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    مستشفى الولادة <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={hospitalBranchId}
                    onChange={(e) => setHospitalBranchId(e.target.value)}
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  >
                    <option value="">اختر مستشفى الولادة...</option>
                    {hospitalBranches.length > 0 ? (
                      hospitalBranches.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="018f7d9a-2000-7000-8000-000000000003">
                          مستشفى الثورة العام النموذجي
                        </option>
                        <option value="018f7d9a-2000-7000-8000-000000000004">
                          مستشفى الجمهوري التعليمي
                        </option>
                      </>
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">محافظة السكن الحالي</label>
                  <input
                    type="text"
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    placeholder="أدخل المحافظة"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">المديرية</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="أدخل المديرية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1 md:col-span-2">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    العنوان الحالي
                  </label>
                  <input
                    type="text"
                    value={addressDetails}
                    onChange={(e) => setAddressDetails(e.target.value)}
                    placeholder="الحي، الشارع، رقم المنزل"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>
              </div>
            )}

            {selectedService?.code === "DEATH_CERTIFICATE_REGISTRATION" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    الرقم الوطني للمتوفى <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={deceasedNationalNumber}
                    onChange={(e) => setDeceasedNationalNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="11 رقماً"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    تاريخ الوفاة <span className="text-rose-500">*</span>
                  </label>
                  <DateInput
                    required
                    value={deathDate}
                    onChange={(val) => setDeathDate(val)}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">مكان الوفاة</label>
                  <input
                    type="text"
                    value={placeOfDeath}
                    onChange={(e) => setPlaceOfDeath(e.target.value)}
                    placeholder="أدخل مكان الوفاة"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">سبب الوفاة</label>
                  <input
                    type="text"
                    value={causeOfDeath}
                    onChange={(e) => setCauseOfDeath(e.target.value)}
                    placeholder="أدخل سبب الوفاة"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#BFE5DF]/80">
                <FileText className="w-4 h-4 text-[#0C4A4E]" />
                <span>مرفق داعم للمعاملة (اختياري):</span>
                {documentUrl && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم رفع المرفق</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 dark:text-[#E6F1EE]">
                  <Upload className="w-3.5 h-3.5 text-[#0C4A4E]" />
                  <span>{uploadingDoc ? "جاري الرفع..." : documentUrl ? "تغيير المرفق" : "رفع مستند / PDF"}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleDocumentUpload}
                    disabled={uploadingDoc}
                    className="hidden"
                  />
                </label>
                {documentUrl && (
                  <button
                    type="button"
                    onClick={() => setDocumentUrl("")}
                    className="text-rose-600 hover:underline text-[11px]"
                  >
                    إزالة
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-[#BFE5DF]/12 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="px-4 py-2 border border-slate-300 dark:border-[#BFE5DF]/20 text-slate-600 dark:text-[#BFE5DF] rounded-xl font-bold hover:bg-slate-50 dark:hover:bg-[#07383B] transition-colors cursor-pointer"
            >
              إلغاء
            </button>

            <button
              type="submit"
              disabled={submitting || loadingInitial}
              className="px-6 py-2.5 bg-[#052F31] hover:bg-[#0C4A4E] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white rounded-lg font-bold flex items-center gap-2 transition-colors active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري إنشاء الطلب...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>إرسال الطلب</span>
                </>
              )}
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
