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
  Calendar,
  User,
  CreditCard,
  RefreshCw,
  Sparkles,
  Camera,
  Upload,
  Image as ImageIcon,
  Trash2,
  FileText,
} from "lucide-react";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { apiGetActiveBranchesByOrganization, apiGetCitizenAccountStatus } from "@/lib/api/authService";
import { AGENCY_ORGANIZATION_IDS } from "@/lib/constants/portal-config";
import { filesService } from "@/lib/api/filesService";
import {
  ServiceTypeDto,
  ServiceRequestDto,
  CreateServiceRequestCommand,
} from "@/types/serviceRequests";
import { CitizenCivilRecord } from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { DateInput } from "@/components/ui";

interface BranchOption {
  id: string;
  name: string;
  governorate?: string;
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
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();

  // Loading & service type data
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [serviceTypes, setServiceTypes] = useState<ServiceTypeDto[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>(FALLBACK_BRANCHES[portalType]);
  const [hospitalBranches, setHospitalBranches] = useState<BranchOption[]>([]);

  // Form base values
  const [nationalNumber, setNationalNumber] = useState("");
  const [selectedServiceTypeId, setSelectedServiceTypeId] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");

  // Citizen search state
  const [searchingCitizen, setSearchingCitizen] = useState(false);
  const [foundCitizen, setFoundCitizen] = useState<CitizenCivilRecord | null>(null);
  const [citizenSearched, setCitizenSearched] = useState(false);

  // Dynamic fields
  // 1. National ID Renewal
  const [maritalStatus, setMaritalStatus] = useState<string>("");
  const [governorate, setGovernorate] = useState("");
  const [district, setDistrict] = useState("");
  const [addressDetails, setAddressDetails] = useState("");

  // 2. Passport Renewal
  const [passportType, setPassportType] = useState<string>("");
  const [previousPassportNumber, setPreviousPassportNumber] = useState("");
  const [urgentPriority, setUrgentPriority] = useState(false);

  // 3. Family Card Renewal
  const [familyNumber, setFamilyNumber] = useState("");

  // 4. Birth Certificate Registration
  const [fatherNationalNumber, setFatherNationalNumber] = useState("");
  const [motherNationalNumber, setMotherNationalNumber] = useState("");
  const [childFirstName, setChildFirstName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [childGender, setChildGender] = useState<string>("");
  const [childBloodGroup, setChildBloodGroup] = useState<string>("");
  const [hospitalBranchId, setHospitalBranchId] = useState("");

  // 5. Death Certificate Registration
  const [deceasedNationalNumber, setDeceasedNationalNumber] = useState("");
  const [deathDate, setDeathDate] = useState("");
  const [placeOfDeath, setPlaceOfDeath] = useState("");
  const [causeOfDeath, setCauseOfDeath] = useState("");

  // Photos and attachments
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
    setUrgentPriority(false);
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
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "فشل رفع الصورة الشخصية.");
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
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "فشل رفع المستند.");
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

        // Filter service types according to the portal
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
  }, [isOpen, portalType, user?.branchId]);

  const selectedService = serviceTypes.find((s) => s.id === selectedServiceTypeId);

  const handleSearchCitizen = async () => {
    if (!nationalNumber.trim() || nationalNumber.trim().length !== 11) {
      const msg = "يرجى إدخال رقم وطني صحيح مكون من 11 رقماً.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setSearchingCitizen(true);
    setErrorMsg(null);
    try {
      const [cardCitizen, statusRes] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(nationalNumber.trim()).catch(() => null),
        apiGetCitizenAccountStatus(nationalNumber.trim()).catch(() => null),
      ]);

      let resolved: CitizenCivilRecord | null = cardCitizen;
      if (!resolved && statusRes?.isSuccess && statusRes.data) {
        const acc = statusRes.data;
        resolved = {
          id: acc.personId,
          nationalNumber: acc.nationalNumber,
          firstName: acc.personFullName?.split(" ")[0] || "",
          fatherName: acc.personFullName?.split(" ")[1] || "",
          grandfatherName: acc.personFullName?.split(" ")[2] || "",
          familyName: acc.personFullName?.split(" ")[3] || "",
          fullName: acc.personFullName,
          motherName: "—",
          dateOfBirth: "—",
          placeOfBirth: "—",
          gender: "Male",
          nationality: "يمني",
          maritalStatus: "Single",
          bloodType: "—",
          governorate: "—",
          district: "—",
          addressDetails: "",
          photoUrl: "",
          personStatus: "Active",
          accountStatus: (acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation",
          phoneNumber: acc.phoneNumber || "",
          email: acc.email || "",
          biometricRegistered: true,
          createdAt: acc.createdAt || "",
        };
      }

      setFoundCitizen(resolved);
      setCitizenSearched(true);
      if (resolved) {
        setFatherNationalNumber(resolved.nationalNumber);
        setDeceasedNationalNumber(resolved.nationalNumber);
        if (resolved.photoUrl && !photoUrl) {
          setPhotoUrl(resolved.photoUrl);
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

    // Build dynamic requestDataJson according to serviceTypeCode
    let requestDataJson: Record<string, unknown> | null = null;
    const sCode = selectedService?.code || "";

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
        photoUrl: photoUrl || undefined,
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
        photoUrl: photoUrl || undefined,
        documentUrl: documentUrl || undefined,
        urgentPriority,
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
            className="relative z-10 bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-2xl rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/18"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/12 sticky top-0 bg-white/90 dark:bg-[#052F31]/90 backdrop-blur-xl z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0C4A4E] to-[#052F31] dark:from-[#178A86] dark:to-[#0C4A4E] text-white flex items-center justify-center shadow-sm">
                  <FilePlus2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#052F31] dark:text-[#F1F6F4]">
                    إنشاء طلب خدمة بالنيابة عن مواطن (Create Request on Behalf)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#BFE5DF]/70">
                    تقديم وقيد معاملة جديدة مباشرة في النظام المركزي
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

        {/* Modal Form */}
        <form onSubmit={handleSubmit} autoComplete="off" className="p-6 space-y-6 text-xs">
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-800 font-semibold animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Citizen Lookup */}
          <div className="space-y-3 p-4 bg-[#f7f9fb] dark:bg-[#07383B]/60 border border-slate-200 dark:border-[#BFE5DF]/15 rounded-2xl">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#052F31] flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#0C4A4E]" />
                <span>بيانات المواطن صاحب الطلب (National ID)</span>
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
                    setNationalNumber(e.target.value.replace(/\D/g, ""));
                    setCitizenSearched(false);
                    setFoundCitizen(null);
                  }}
                  placeholder="أدخل الرقم الوطني للمواطن (11 رقماً)..."
                  className="w-full bg-white border border-slate-300 rounded-lg pr-4 pl-4 py-2.5 font-mono text-sm text-[#191c1e] focus:outline-none focus:border-[#0C4A4E]"
                />
              </div>

              <button
                type="button"
                onClick={handleSearchCitizen}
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

            {/* Found Citizen Card */}
            {foundCitizen && (
              <div className="p-3 bg-white border border-emerald-200 rounded-lg flex items-center gap-3 animate-fade-in">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold shrink-0">
                  <User className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <div className="font-bold text-slate-800 dark:text-[#F1F6F4] text-sm">
                    {foundCitizen.fullName}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    الرقم الوطني: {foundCitizen.nationalNumber} • الحالة:{" "}
                    <span className="text-emerald-700 font-semibold">سجل نشط</span>
                  </div>
                </div>
              </div>
            )}

            {citizenSearched && !foundCitizen && (
              <p className="text-[11px] text-amber-700 font-semibold">
                لم يتم العثور على سجل سابق بالرقم الوطني، سيتم تسجيل الطلب مباشرة وربطه بهذا الرقم.
              </p>
            )}
          </div>

          {/* Section 2: Service & Branch Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="font-bold text-[#41484d] flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#0C4A4E]" />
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
                    {st.name} ({st.code})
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

          {/* Section 3: Dynamic Fields Based on Service */}
          <div className="p-4 border border-slate-200 dark:border-[#BFE5DF]/15 rounded-2xl space-y-4 bg-white dark:bg-[#07383B]/45">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#BFE5DF]/12 pb-2">
              <Sparkles className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF]" />
              <h4 className="font-bold text-[#052F31] dark:text-[#F1F6F4]">
                بيانات المعاملة الإضافية ({selectedService?.name || "تفاصيل الخدمة"})
              </h4>
            </div>

            {/* A. National ID Renewal Form */}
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
                    <option value="1">أعزب (Single)</option>
                    <option value="2">متزوج (Married)</option>
                    <option value="3">مطلق (Divorced)</option>
                    <option value="4">أرمل (Widowed)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">محافظة السكن الحالي</label>
                  <input
                    type="text"
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    placeholder="مثلاً: أمانة العاصمة، عدن، تعز، أو مدينة الإقامة الحالية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">المديرية (السكن الحالي)</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="مثلاً: السبعين، كريتر، القاهرة..."
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">تفاصيل العنوان الحالي (الحي / الشارع)</label>
                  <input
                    type="text"
                    value={addressDetails}
                    onChange={(e) => setAddressDetails(e.target.value)}
                    placeholder="الحي، الشارع، رقم المنزل"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                {/* Biometric Photo Upload */}
                <div className="md:col-span-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 mt-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-[#E6F1EE] flex items-center gap-1.5 text-xs">
                      <Camera className="w-4 h-4 text-[#0C4A4E]" />
                      <span>الصورة الشخصية للمعاملة (Biometric Photo)</span>
                    </label>
                    {foundCitizen?.photoUrl && photoUrl !== foundCitizen.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoUrl(foundCitizen.photoUrl)}
                        className="text-[11px] text-[#0C4A4E] hover:underline font-semibold"
                      >
                        استخدام صورة السجل المدني
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-16 h-20 rounded-lg overflow-hidden border border-slate-300 bg-white flex items-center justify-center shrink-0">
                      {photoUrl ? (
                        <img
                          src={filesService.getFullUrl(photoUrl)}
                          alt="صورة المعاملة"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-300" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 dark:text-[#E6F1EE] shadow-xs transition-all">
                        <Upload className="w-3.5 h-3.5 text-[#0C4A4E]" />
                        <span>{uploadingPhoto ? "جاري الرفع..." : "رفع صورة حديثة"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                          className="hidden"
                        />
                      </label>
                      {photoUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoUrl("")}
                          className="block text-[11px] text-rose-600 hover:underline"
                        >
                          إزالة الصورة
                        </button>
                      )}
                      <p className="text-[10px] text-slate-400">
                        خلفية بيضاء، ملامح واضحة، دقة لا تقل عن 600×600 بكسل.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* B. Passport Renewal Form */}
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
                    <option value="1">جواز سفر عادي (Regular)</option>
                    <option value="2">جواز سفر دبلوماسي (Diplomatic)</option>
                    <option value="3">جواز سفر خاص (Special)</option>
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
                    placeholder="مثال: 08451234"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>

                {/* Biometric Photo Upload for Passport */}
                <div className="md:col-span-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 mt-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-[#E6F1EE] flex items-center gap-1.5 text-xs">
                      <Camera className="w-4 h-4 text-[#0C4A4E]" />
                      <span>الصورة الشخصية للجواز (Biometric Passport Photo)</span>
                    </label>
                    {foundCitizen?.photoUrl && photoUrl !== foundCitizen.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoUrl(foundCitizen.photoUrl)}
                        className="text-[11px] text-[#0C4A4E] hover:underline font-semibold"
                      >
                        استخدام صورة السجل المدني
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-16 h-20 rounded-lg overflow-hidden border border-slate-300 bg-white flex items-center justify-center shrink-0">
                      {photoUrl ? (
                        <img
                          src={filesService.getFullUrl(photoUrl)}
                          alt="صورة المعاملة"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-300" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 dark:text-[#E6F1EE] shadow-xs transition-all">
                        <Upload className="w-3.5 h-3.5 text-[#0C4A4E]" />
                        <span>{uploadingPhoto ? "جاري الرفع..." : "رفع صورة جواز حديثة"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                          className="hidden"
                        />
                      </label>
                      {photoUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoUrl("")}
                          className="block text-[11px] text-rose-600 hover:underline"
                        >
                          إزالة الصورة
                        </button>
                      )}
                      <p className="text-[10px] text-slate-400">
                        معايير ICAO: خلفية بيضاء نقية، الوجه بالكامل مكشوف، دقة عالية.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={urgentPriority}
                      onChange={(e) => setUrgentPriority(e.target.checked)}
                      className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-bold text-rose-700">
                      معاملة مستعجلة (تسريع إجراءات التدقيق والطباعة)
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* C. Family Card Renewal Form */}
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
                    placeholder="مثال: FAM-0102030"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* D. Birth Certificate Registration Form */}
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
                    <option value="1">ذكر (Male)</option>
                    <option value="2">أنثى (Female)</option>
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
                    محل الميلاد (المدينة / المحافظة التي وُلد فيها)
                  </label>
                  <input
                    type="text"
                    value={placeOfBirth}
                    onChange={(e) => setPlaceOfBirth(e.target.value)}
                    placeholder="مثلاً: صنعاء، عدن، تعز..."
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
                    placeholder="مثلاً: أمانة العاصمة، عدن، تعز، أو مدينة الإقامة الحالية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">المديرية (السكن الحالي)</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="مثلاً: السبعين، كريتر، القاهرة..."
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1 md:col-span-2">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">
                    تفاصيل العنوان الحالي (الحي / الشارع)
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

            {/* E. Death Certificate Registration Form */}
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
                    placeholder="مثال: مستشفى الثورة"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-slate-700 dark:text-[#E6F1EE]">سبب الوفاة</label>
                  <input
                    type="text"
                    value={causeOfDeath}
                    onChange={(e) => setCauseOfDeath(e.target.value)}
                    placeholder="مثال: سكتة قلبية / طبيعية"
                    className="w-full bg-[#f7f9fb] border border-slate-300 rounded-lg p-2 text-xs"
                  />
                </div>
              </div>
            )}

            {/* Shared Document Attachment Upload */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#BFE5DF]/80">
                <FileText className="w-4 h-4 text-[#0C4A4E]" />
                <span>مرفق داعم للمعاملة (اختياري):</span>
                {documentUrl && (
                  <span className="text-emerald-700 font-bold">✓ تم رفع المرفق</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 dark:text-[#E6F1EE] shadow-xs">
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

          {/* Modal Footer Actions */}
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
              className="px-6 py-2.5 bg-[#052F31] hover:bg-[#0C4A4E] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white rounded-xl font-bold shadow-md flex items-center gap-2 transition-all active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري إنشاء الطلب...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>إرسال وإنشاء الطلب بالنيابة</span>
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
