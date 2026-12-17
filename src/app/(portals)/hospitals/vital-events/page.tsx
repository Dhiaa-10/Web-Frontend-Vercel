"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import {
  apiGetActiveBranchesByOrganization,
  apiGetCitizenAccountStatus,
  ServiceCenterBranchDto,
} from "@/lib/api/authService";
import { AGENCY_ORGANIZATION_IDS } from "@/lib/constants/portal-config";
import { ServiceTypeDto } from "@/types/serviceRequests";
import {
  VitalEvent,
  CitizenCivilRecord,
  FamilyMemberDto,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "@/types/civilRegistry";
import { useAuth } from "@/context/AuthContext";
import {
  Send,
  UserCheck,
  Activity,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Printer,
  Clock,
  Heart,
  Shield,
  Search,
  Baby,
  RefreshCw,
  QrCode,
} from "lucide-react";
import { QrCodeModal } from "@/components/shared/QrCodeModal";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { DateInput } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const INPUT_CLS =
  "w-full px-3.5 py-2.5 bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] focus:outline-none focus:ring-2 focus:ring-[#147A77] text-xs transition";

function CitizenPreviewStrip({
  citizen,
  accent = "teal",
}: {
  citizen: CitizenCivilRecord;
  accent?: "teal" | "rose";
}) {
  const dob = citizen.dateOfBirth ? formatDate(citizen.dateOfBirth) : "—";
  const genderLabel =
    citizen.gender && citizen.gender in GENDER_LABELS
      ? GENDER_LABELS[citizen.gender as keyof typeof GENDER_LABELS]
      : citizen.gender || "—";
  const maritalLabel =
    citizen.maritalStatus && citizen.maritalStatus in MARITAL_STATUS_LABELS
      ? MARITAL_STATUS_LABELS[citizen.maritalStatus as keyof typeof MARITAL_STATUS_LABELS]
      : citizen.maritalStatus || "—";
  const residence = [citizen.governorate, citizen.district, citizen.addressDetails]
    .filter((v) => v && v !== "—")
    .join(" - ");

  return (
    <div
      className={`mt-2 p-2.5 rounded-xl border text-[11px] flex items-start gap-2.5 ${
        accent === "rose"
          ? "bg-rose-500/8 border-rose-500/20 text-[#163D42] dark:text-[#F1F6F4]"
          : "bg-[#0C4A4E]/5 dark:bg-[#BFE5DF]/8 border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-[#163D42] dark:text-[#F1F6F4]"
      }`}
    >
      {citizen.photoUrl && (
        <img
          src={citizen.photoUrl}
          alt={citizen.fullName}
          className="w-9 h-9 rounded-lg object-cover border border-[#0C4A4E]/15 shrink-0"
        />
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 flex-1 min-w-0">
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">الميلاد: </span>
          <span className="font-mono font-semibold" dir="ltr">
            {dob}
          </span>
        </div>
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">محل الميلاد: </span>
          <span className="font-semibold">{citizen.placeOfBirth || "—"}</span>
        </div>
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">الجنس: </span>
          <span className="font-semibold">{genderLabel}</span>
        </div>
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">فصيلة الدم: </span>
          <span className="font-mono font-bold text-rose-700 dark:text-rose-300" dir="ltr">
            {citizen.bloodType || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">الحالة الاجتماعية: </span>
          <span className="font-semibold">{maritalLabel}</span>
        </div>
        <div>
          <span className="text-[#6D898A] dark:text-[#93B4B1]">الهاتف: </span>
          <span className="font-mono font-semibold" dir="ltr">
            {citizen.phoneNumber || "—"}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-3 truncate">
          <span className="text-[#6D898A] dark:text-[#93B4B1]">العنوان: </span>
          <span className="font-semibold">{residence || "—"}</span>
        </div>
      </div>
    </div>
  );
}

const EMPTY_BIRTH_FORM = {
  fatherNationalId: "",
  motherNationalId: "",
  childFullName: "",
  dateOfBirth: "",
  gender: "",
  bloodGroup: "",
  birthWeight: "",
  deliveryType: "",
  doctorName: "",
  hospitalName: "",
  governorate: "",
  district: "",
  addressDetails: "",
  notes: "",
};

const EMPTY_DEATH_FORM = {
  deceasedNationalId: "",
  deathDate: "",
  causeOfDeath: "",
  department: "",
  certifyingDoctor: "",
  hospitalName: "",
  governorate: "",
  district: "",
  notes: "",
};

export default function HospitalVitalEventsPage() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const [activeTab, setActiveTab] = useState<"birth" | "death" | "history">("birth");
  const [recentEvents, setRecentEvents] = useState<VitalEvent[]>([]);
  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");
  const [civilBranches, setCivilBranches] = useState<ServiceCenterBranchDto[]>([]);
  const [targetCivilBranchId, setTargetCivilBranchId] = useState<string>("");
  const [civilServiceTypes, setCivilServiceTypes] = useState<ServiceTypeDto[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // API bloodGroup codes are 1-based (1=O+ .. 8=AB-)
  const [birthForm, setBirthForm] = useState({ ...EMPTY_BIRTH_FORM });
  const [fatherName, setFatherName] = useState<string>("");
  const [motherName, setMotherName] = useState<string>("");
  const [fatherCitizen, setFatherCitizen] = useState<CitizenCivilRecord | null>(null);
  const [motherCitizen, setMotherCitizen] = useState<CitizenCivilRecord | null>(null);
  const [fatherFamily, setFatherFamily] = useState<{ id: string; familyNumber: string } | null>(null);
  const [fatherFamilyWives, setFatherFamilyWives] = useState<FamilyMemberDto[]>([]);
  const [isLookingUpFather, setIsLookingUpFather] = useState(false);
  const [isLookingUpMother, setIsLookingUpMother] = useState(false);

  const [deathForm, setDeathForm] = useState({ ...EMPTY_DEATH_FORM });
  const [deceasedName, setDeceasedName] = useState<string>("");
  const [qrModalEvent, setQrModalEvent] = useState<VitalEvent | null>(null);
  const [deceasedCitizen, setDeceasedCitizen] = useState<CitizenCivilRecord | null>(null);
  const [isLookingUpDeceased, setIsLookingUpDeceased] = useState(false);

  const resetBirthForm = () => {
    setBirthForm({ ...EMPTY_BIRTH_FORM });
    setFatherName("");
    setMotherName("");
    setFatherCitizen(null);
    setMotherCitizen(null);
    setFatherFamily(null);
    setFatherFamilyWives([]);
  };

  const resetDeathForm = () => {
    setDeathForm({ ...EMPTY_DEATH_FORM });
    setDeceasedName("");
    setDeceasedCitizen(null);
  };

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "success") {
      toast.success(message);
    } else {
      toast.error(message);
    }
  };

  const [refreshingEvents, setRefreshingEvents] = useState(false);

  const loadRecentEvents = async () => {
    setRefreshingEvents(true);
    try {
      const res = await civilRegistryService.getVitalEvents({ pageSize: 50 });
      setRecentEvents(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshingEvents(false);
    }
  };

  useAutoRefresh(loadRecentEvents);

  useEffect(() => {
    loadRecentEvents();
    const civilOrgId = AGENCY_ORGANIZATION_IDS["الأحوال المدنية"];
    Promise.all([
      apiGetActiveBranchesByOrganization(civilOrgId).catch(() => null),
      serviceRequestsService.getServiceTypes(civilOrgId).catch(() => []),
    ]).then(([branchesRes, types]) => {
      if (branchesRes?.isSuccess && branchesRes.data && branchesRes.data.length > 0) {
        setCivilBranches(branchesRes.data);
        setTargetCivilBranchId(branchesRes.data[0].id);
      }
      if (Array.isArray(types)) {
        setCivilServiceTypes(types);
      }
    });
  }, []);

  const displayedEvents = useMemo(() => {
    if (!user || user.role === "SUPER_ADMIN" || viewScope === "all" || !user.branchId) {
      return recentEvents;
    }
    const branchId = user.branchId.toLowerCase();
    const branchName = user.branchName?.trim().toLowerCase();
    return recentEvents.filter(
      (ev) =>
        (ev.hospitalBranchId && ev.hospitalBranchId.toLowerCase() === branchId) ||
        (branchName && ev.hospitalName && ev.hospitalName.trim().toLowerCase() === branchName)
    );
  }, [recentEvents, user, viewScope]);

  const birthCount = useMemo(
    () => displayedEvents.filter((e) => e.eventType === "Birth").length,
    [displayedEvents]
  );
  const deathCount = useMemo(
    () => displayedEvents.filter((e) => e.eventType === "Death").length,
    [displayedEvents]
  );

  const handleLookupMother = async (nid: string) => {
    const cleanNid = nid.replace(/\D/g, "");
    setBirthForm((prev) => ({ ...prev, motherNationalId: cleanNid }));
    if (cleanNid.length === 11) {
      setIsLookingUpMother(true);
      try {
        const [citizen, statusRes] = await Promise.all([
          civilRegistryService.lookupCitizenFull(cleanNid).catch(() => null),
          apiGetCitizenAccountStatus(cleanNid).catch(() => null),
        ]);
        const resolvedName =
          citizen?.fullName || (statusRes?.isSuccess ? statusRes.data?.personFullName : "");
        setMotherCitizen(citizen);
        setMotherName(resolvedName || "رقم غير مسجل في السجل المدني");
        if (citizen) {
          setBirthForm((prev) => ({
            ...prev,
            governorate: prev.governorate || citizen.governorate || "",
            district: prev.district || citizen.district || "",
            addressDetails: prev.addressDetails || citizen.addressDetails || "",
            hospitalName: prev.hospitalName || user.branchName || "",
            doctorName: prev.doctorName || user.fullName || "",
          }));
        }
      } catch (err) {
        console.error("Error looking up mother:", err);
      } finally {
        setIsLookingUpMother(false);
      }
    } else {
      setMotherName("");
      setMotherCitizen(null);
    }
  };
  const handleLookupFather = async (nid: string) => {
    const cleanNid = nid.replace(/\D/g, "");
    setBirthForm((prev) => ({ ...prev, fatherNationalId: cleanNid }));
    if (cleanNid.length === 11) {
      setIsLookingUpFather(true);
      try {
        const [citizen, statusRes, families] = await Promise.all([
          civilRegistryService.lookupCitizenFull(cleanNid).catch(() => null),
          apiGetCitizenAccountStatus(cleanNid).catch(() => null),
          civilRegistryService.getFamilies().catch(() => []),
        ]);
        const resolvedName =
          citizen?.fullName || (statusRes?.isSuccess ? statusRes.data?.personFullName : "");
        setFatherCitizen(citizen);
        setFatherName(resolvedName || "رقم غير مسجل في السجل المدني");

        if (citizen) {
          setBirthForm((prev) => ({
            ...prev,
            governorate: citizen.governorate || prev.governorate,
            district: citizen.district || prev.district,
            addressDetails: citizen.addressDetails || prev.addressDetails,
            hospitalName: prev.hospitalName || user.branchName || "",
            doctorName: prev.doctorName || user.fullName || "",
          }));
        }

        const fam = families.find((f) => f.headOfFamilyNationalNumber?.trim() === cleanNid);
        setFatherFamily(fam ? { id: fam.id, familyNumber: fam.familyNumber } : null);

        if (fam) {
          const familyDetails = await civilRegistryService.getFamilyById(fam.id).catch(() => null);
          const activeWives = (familyDetails?.members || []).filter(
            (m) => m.relationshipType === "Wife" && m.status === "Active"
          );
          setFatherFamilyWives(activeWives);
          if (activeWives.length === 1 && !birthForm.motherNationalId) {
            await handleLookupMother(activeWives[0].nationalNumber);
          }
        } else {
          setFatherFamilyWives([]);
        }
      } catch (err) {
        console.error("Error looking up father or family:", err);
      } finally {
        setIsLookingUpFather(false);
      }
    } else {
      setFatherName("");
      setFatherCitizen(null);
      setFatherFamily(null);
      setFatherFamilyWives([]);
    }
  };

  const handleLookupDeceased = async (nid: string) => {
    const cleanNid = nid.replace(/\D/g, "");
    setDeathForm((prev) => ({ ...prev, deceasedNationalId: cleanNid }));
    if (cleanNid.length === 11) {
      setIsLookingUpDeceased(true);
      try {
        const [citizen, statusRes] = await Promise.all([
          civilRegistryService.lookupCitizenFull(cleanNid).catch(() => null),
          apiGetCitizenAccountStatus(cleanNid).catch(() => null),
        ]);
        const resolvedName =
          citizen?.fullName || (statusRes?.isSuccess ? statusRes.data?.personFullName : "");
        setDeceasedCitizen(citizen);
        setDeceasedName(resolvedName || "رقم غير مسجل في السجل المدني");
        if (citizen) {
          setDeathForm((prev) => ({
            ...prev,
            governorate: citizen.governorate || prev.governorate,
            district: citizen.district || prev.district,
            hospitalName: prev.hospitalName || user.branchName || "",
            certifyingDoctor: prev.certifyingDoctor || user.fullName || "",
          }));
        }
      } catch (err) {
        console.error("Error looking up deceased:", err);
      } finally {
        setIsLookingUpDeceased(false);
      }
    } else {
      setDeceasedName("");
      setDeceasedCitizen(null);
    }
  };

  const handleSubmitBirth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !birthForm.fatherNationalId ||
      !birthForm.motherNationalId ||
      !birthForm.childFullName ||
      !birthForm.gender ||
      !birthForm.dateOfBirth ||
      birthForm.bloodGroup === "" ||
      !birthForm.governorate.trim() ||
      !birthForm.district.trim() ||
      !birthForm.addressDetails.trim()
    ) {
      showToast("يرجى ملء كافة بيانات المولود والأبوين والعنوان المطلوبة", "error");
      return;
    }
    if (!user.branchId) {
      showToast("لم يتم تحديد فرع المستشفى من الجلسة الحالية. يرجى تسجيل الدخول مجدداً.", "error");
      return;
    }

    const civilIssuingBranchId =
      targetCivilBranchId || civilBranches[0]?.id || "018f7d9a-2000-7000-8000-000000000001";

    let resolvedFamilyId = fatherFamily?.id;
    if (!resolvedFamilyId) {
      const families = await civilRegistryService.getFamilies().catch(() => []);
      const match = families.find(
        (f) => f.headOfFamilyNationalNumber?.trim() === birthForm.fatherNationalId.trim()
      );
      if (match) resolvedFamilyId = match.id;
    }

    if (!resolvedFamilyId) {
      showToast(
        "لم يتم العثور على قيد عائلي نشط للأب. يشترط السجل المدني وجود بطاقة عائلية سارية لإصدار بلاغ الولادة.",
        "error"
      );
      return;
    }

    const birthServiceType = civilServiceTypes.find(
      (s) => s.code === "BIRTH_CERTIFICATE_REGISTRATION"
    );
    if (!birthServiceType) {
      showToast("خدمة تسجيل المواليد غير مهيّأة حالياً.", "error");
      return;
    }

    try {
      setIsSubmitting(true);
      await serviceRequestsService.createRequestOnBehalf({
        nationalNumber: birthForm.fatherNationalId.trim(),
        serviceTypeId: birthServiceType.id,
        branchId: civilIssuingBranchId,
        requestDataJson: {
          fatherNationalNumber: birthForm.fatherNationalId.trim(),
          motherNationalNumber: birthForm.motherNationalId.trim(),
          firstName: birthForm.childFullName.trim(),
          dateOfBirth: birthForm.dateOfBirth,
          placeOfBirth: birthForm.hospitalName.trim() || user.branchName || "المستشفى",
          gender: birthForm.gender === "ذكر" ? 1 : 2,
          bloodGroup: Number(birthForm.bloodGroup),
          governorate: birthForm.governorate.trim(),
          district: birthForm.district.trim(),
          addressDetails: birthForm.addressDetails.trim(),
          hospitalBranchId: user.branchId,
          familyId: resolvedFamilyId,
          issuingBranchId: civilIssuingBranchId,
          doctorName: birthForm.doctorName.trim() || undefined,
          birthWeight: birthForm.birthWeight ? Number(birthForm.birthWeight) : undefined,
          deliveryType: birthForm.deliveryType || undefined,
          notes: birthForm.notes.trim() || undefined,
        },
      });

      const targetBranchName =
        civilBranches.find((b) => b.id === civilIssuingBranchId)?.branchName || "الأحوال المدنية";
      showToast(
        `تم إرسال بلاغ الولادة كطلب رسمي إلى (${targetBranchName}) للمراجعة والاعتماد وإصدار شهادة الميلاد للمولود: ${birthForm.childFullName}.`
      );
      resetBirthForm();
      loadRecentEvents();
      setActiveTab("history");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل إرسال بلاغ الولادة للأحوال المدنية";
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitDeath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !deathForm.deceasedNationalId ||
      !deathForm.deathDate ||
      !deathForm.causeOfDeath.trim() ||
      !deathForm.governorate.trim() ||
      !deathForm.district.trim()
    ) {
      showToast("يرجى تعبئة كافة الحقول المطلوبة الخاصة بواقعة الوفاة", "error");
      return;
    }
    if (!user.branchId) {
      showToast("لم يتم تحديد فرع المستشفى من الجلسة الحالية. يرجى تسجيل الدخول مجدداً.", "error");
      return;
    }

    const civilIssuingBranchId =
      targetCivilBranchId || civilBranches[0]?.id || "018f7d9a-2000-7000-8000-000000000001";
    const deathServiceType = civilServiceTypes.find(
      (s) => s.code === "DEATH_CERTIFICATE_REGISTRATION"
    );
    if (!deathServiceType) {
      showToast("خدمة تسجيل الوفيات غير مهيّأة حالياً.", "error");
      return;
    }

    try {
      setIsSubmitting(true);
      const placeParts = [
        deathForm.hospitalName.trim() || user.branchName || "",
        deathForm.department.trim(),
      ].filter(Boolean);

      await serviceRequestsService.createRequestOnBehalf({
        nationalNumber: deathForm.deceasedNationalId.trim(),
        serviceTypeId: deathServiceType.id,
        branchId: civilIssuingBranchId,
        requestDataJson: {
          nationalNumber: deathForm.deceasedNationalId.trim(),
          hospitalBranchId: user.branchId,
          issuingBranchId: civilIssuingBranchId,
          deathDate: deathForm.deathDate,
          placeOfDeath: placeParts.join(" - ") || "المستشفى",
          causeOfDeath: deathForm.causeOfDeath.trim(),
          governorate: deathForm.governorate.trim(),
          district: deathForm.district.trim(),
          certifyingDoctor: deathForm.certifyingDoctor.trim() || undefined,
          notes: deathForm.notes.trim() || undefined,
        },
      });

      const targetBranchName =
        civilBranches.find((b) => b.id === civilIssuingBranchId)?.branchName || "الأحوال المدنية";
      showToast(
        `تم إرسال إخطار الوفاة كطلب رسمي إلى (${targetBranchName}) لاعتماده وإصدار شهادة الوفاة للمواطن (${deathForm.deceasedNationalId}).`
      );
      resetDeathForm();
      loadRecentEvents();
      setActiveTab("history");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل إرسال إخطار الوفاة للأحوال المدنية";
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-4">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md mb-2.5 text-[#BFE5DF] text-xs font-bold">
              <Shield className="w-3.5 h-3.5 text-emerald-300" />
              <span>الربط الشبكي المباشر مع مصلحة الأحوال المدنية والسجل المدني</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              تسجيل وتوثيق الوقائع الحيوية بالمستشفى
            </h1>
            <p className="text-[#BFE5DF]/80 text-xs md:text-sm mt-1">
              إدخال وقائع الميلاد وإخطارات الوفاة إلكترونياً وتوثيقها فورياً في قواعد بيانات الهوية الوطنية
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadRecentEvents}
              disabled={refreshingEvents}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث الوقائع الحيوية"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${refreshingEvents ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("birth")}
              className="hw-coral-btn text-xs"
            >
              <Baby className="w-4 h-4" />
              <span>بلاغ ولادة جديد</span>
            </button>
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="rounded-xl border border-[#147A77]/30 dark:border-[#BFE5DF]/25 shadow-none p-5 h-full flex flex-col justify-between"
          >
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
              إجمالي الوقائع المعروضة
            </span>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-white tabular-nums mt-1.5">
              <AnimatedCounter value={displayedEvents.length} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
              وقائع الميلاد المعتمدة
            </span>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1.5">
              <AnimatedCounter value={birthCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
              إخطارات الوفاة المسجلة
            </span>
            <div className="text-2xl font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-1.5">
              <AnimatedCounter value={deathCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
              فروع الأحوال المتصلة
            </span>
            <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-1.5">
              <AnimatedCounter value={civilBranches.length} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-2.5 flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setActiveTab("birth")}
          data-active={activeTab === "birth"}
          className="hw-pill-btn text-xs"
        >
          <Heart className="w-4 h-4 text-rose-500" />
          <span>تسجيل واقعة ميلاد جديدة</span>
        </button>

        <button
          onClick={() => setActiveTab("death")}
          data-active={activeTab === "death"}
          className="hw-pill-btn text-xs"
        >
          <Activity className="w-4 h-4 text-amber-500" />
          <span>تسجيل واقعة وفاة رسمية</span>
        </button>

        <button
          onClick={() => setActiveTab("history")}
          data-active={activeTab === "history"}
          className="hw-pill-btn text-xs"
        >
          <FileText className="w-4 h-4" />
          <span>الوقائع المعتمدة بالسجل المدني ({displayedEvents.length})</span>
        </button>
      </BentoCard>

      <AnimatePresence mode="wait">
        {activeTab === "birth" && (
          <motion.div
            key="vital-birth"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-6 md:p-7">
              <div className="flex items-center gap-3 pb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 flex items-center justify-center">
                  <Baby className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[#163D42] dark:text-white font-extrabold text-base">
                    استمارة بلاغ ولادة إلكتروني
                  </h3>
                  <p className="text-[#456A6D] dark:text-[#BFE5DF]/75 text-xs">
                    إرسال بلاغ الولادة إلى السجل المدني لإصدار قيد وشهادة الميلاد
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitBirth} autoComplete="off" className="space-y-5 text-xs">
                <div className="hw-glass-subtle grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-xl">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الرقم الوطني للأب * (11 رقماً)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        maxLength={11}
                        placeholder="مثال: 01010000001"
                        value={birthForm.fatherNationalId}
                        onChange={(e) => handleLookupFather(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      />
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6D898A] w-4 h-4" />
                    </div>
                    {isLookingUpFather && (
                      <div className="mt-1.5 text-xs text-[#6D898A] dark:text-[#93B4B1] flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        <span>جارٍ الاستعلام عن بيانات الأب وقيد العائلة...</span>
                      </div>
                    )}
                    {fatherName && !isLookingUpFather && (
                      <div className="mt-2 space-y-1.5">
                        <div className="text-xs text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center gap-1 font-bold">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>اسم الأب المسجل: {fatherName}</span>
                        </div>
                        {fatherCitizen && <CitizenPreviewStrip citizen={fatherCitizen} />}
                        {fatherFamily ? (
                          <div className="space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                قيد العائلة مرتبط تلقائياً: بطاقة العائلة رقم ({fatherFamily.familyNumber})
                              </span>
                            </div>
                            {fatherFamilyWives.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                                  الزوجات المسجلات بالقيد:
                                </span>
                                {fatherFamilyWives.map((wife) => (
                                  <button
                                    key={wife.id}
                                    type="button"
                                    onClick={() => handleLookupMother(wife.nationalNumber)}
                                    className="px-2.5 py-0.5 rounded-full bg-[#0C4A4E]/10 hover:bg-[#0C4A4E]/20 dark:bg-[#BFE5DF]/15 dark:hover:bg-[#BFE5DF]/25 text-[#0C4A4E] dark:text-[#BFE5DF] text-[11px] font-bold transition cursor-pointer"
                                  >
                                    {wife.fullName} ({wife.nationalNumber})
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25 text-xs font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>تنبيه: لا يوجد قيد عائلي نشط مسجل لهذا الأب بالسجل المدني</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الرقم الوطني للأم * (11 رقماً)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        maxLength={11}
                        placeholder="مثال: 01010000002"
                        value={birthForm.motherNationalId}
                        onChange={(e) => handleLookupMother(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      />
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6D898A] w-4 h-4" />
                    </div>
                    {isLookingUpMother && (
                      <div className="mt-1.5 text-xs text-[#6D898A] dark:text-[#93B4B1] flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        <span>جارٍ الاستعلام عن بيانات الأم...</span>
                      </div>
                    )}
                    {motherName && !isLookingUpMother && (
                      <div className="mt-2 space-y-1.5">
                        <div className="text-xs text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center gap-1 font-bold">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>اسم الأم المسجل: {motherName}</span>
                        </div>
                        {motherCitizen && <CitizenPreviewStrip citizen={motherCitizen} />}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      اسم المولود (رباعي متبوعاً بلقب العائلة) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="الاسم الرباعي مع اللقب"
                      value={birthForm.childFullName}
                      onChange={(e) => setBirthForm({ ...birthForm, childFullName: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الجنس *
                    </label>
                    <select
                      required
                      value={birthForm.gender}
                      onChange={(e) => setBirthForm({ ...birthForm, gender: e.target.value })}
                      className={INPUT_CLS}
                    >
                      <option value="" disabled>اختر الجنس...</option>
                      <option value="ذكر">ذكر</option>
                      <option value="أنثى">أنثى</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      تاريخ الولادة *
                    </label>
                    <DateInput
                      required
                      value={birthForm.dateOfBirth}
                      onChange={(val) => setBirthForm({ ...birthForm, dateOfBirth: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الوزن عند الولادة (كغم)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="مثال: 3.2"
                      value={birthForm.birthWeight}
                      onChange={(e) => setBirthForm({ ...birthForm, birthWeight: e.target.value })}
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      نوع الولادة
                    </label>
                    <select
                      value={birthForm.deliveryType}
                      onChange={(e) => setBirthForm({ ...birthForm, deliveryType: e.target.value })}
                      className={INPUT_CLS}
                    >
                      <option value="">اختر نوع الولادة...</option>
                      <option value="ولادة طبيعية">ولادة طبيعية</option>
                      <option value="عملية قيصرية">عملية قيصرية</option>
                      <option value="ولادة مبكرة">ولادة مبكرة (حضانة)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الطبيب المشرف / المولّد
                    </label>
                    <input
                      type="text"
                      placeholder={user.fullName || "اسم الطبيب المشرف"}
                      value={birthForm.doctorName}
                      onChange={(e) => setBirthForm({ ...birthForm, doctorName: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      محل الميلاد (المستشفى / مركز التوليد) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={user.branchName || "اسم المستشفى أو مركز التوليد"}
                      value={birthForm.hospitalName}
                      onChange={(e) => setBirthForm({ ...birthForm, hospitalName: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      فصيلة دم المولود *
                    </label>
                    <select
                      required
                      value={birthForm.bloodGroup}
                      onChange={(e) => setBirthForm({ ...birthForm, bloodGroup: e.target.value })}
                      className={INPUT_CLS}
                    >
                      <option value="" disabled>اختر فصيلة الدم...</option>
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
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      محافظة السكن الحالي *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: أمانة العاصمة، عدن، تعز..."
                      value={birthForm.governorate}
                      onChange={(e) => setBirthForm({ ...birthForm, governorate: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      المديرية (السكن الحالي) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: السبعين"
                      value={birthForm.district}
                      onChange={(e) => setBirthForm({ ...birthForm, district: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      تفاصيل العنوان الحالي (الحي / الشارع) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: حي حدة - شارع بيروت"
                      value={birthForm.addressDetails}
                      onChange={(e) => setBirthForm({ ...birthForm, addressDetails: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    ملاحظات سريرية وصحية إضافية
                  </label>
                  <textarea
                    rows={2}
                    value={birthForm.notes}
                    onChange={(e) => setBirthForm({ ...birthForm, notes: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>

                {civilBranches.length > 0 && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                    <label className="block text-emerald-900 dark:text-emerald-200 font-bold mb-1.5">
                      فرع الأحوال المدنية المستلم للطلب *
                    </label>
                    <select
                      value={targetCivilBranchId}
                      onChange={(e) => setTargetCivilBranchId(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {civilBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.branchName} ({b.governorate})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="hw-coral-btn py-3 px-6 text-xs"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال البلاغ كطلب رسمي للأحوال المدنية</span>
                  </button>
                </div>
              </form>
            </BentoCard>
          </motion.div>
        )}

        {activeTab === "death" && (
          <motion.div
            key="vital-death"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-6 md:p-7">
              <div className="flex items-center gap-3 pb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 mb-6">
                <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[#163D42] dark:text-white font-extrabold text-base">
                    استمارة إخطار وإعلان وفاة رسمي
                  </h3>
                  <p className="text-[#456A6D] dark:text-[#BFE5DF]/75 text-xs">
                    إرسال بلاغ الوفاة الطبي إلى السجل المدني لإصدار شهادة الوفاة.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitDeath} autoComplete="off" className="space-y-5 text-xs">
                <div className="p-3.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 text-rose-900 dark:text-rose-200 leading-relaxed flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    تنبيه رسمي: عند اعتماد بلاغ الوفاة وإصدار شهادة الوفاة من مصلحة الأحوال المدنية، يتم تلقائياً تحويل سجل المواطن إلى متوفى، وإيقاف البطاقة الشخصية وجواز السفر، وتعليق الحساب الرقمي وإلغاء جميع الجلسات والأجهزة الموثوقة، وإيقاف الحساب الوظيفي وسحب أي صلاحيات إدارية مرتبطة به.
                  </span>
                </div>

                <div className="hw-glass-subtle p-4 rounded-xl">
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    الرقم الوطني للمتوفى * (11 رقماً)
                  </label>
                  <div className="relative max-w-md">
                    <input
                      type="text"
                      required
                      maxLength={11}
                      placeholder="أدخل الرقم الوطني للمتوفى (11 رقماً)..."
                      value={deathForm.deceasedNationalId}
                      onChange={(e) => handleLookupDeceased(e.target.value)}
                      className={`${INPUT_CLS} font-mono`}
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6D898A] w-4 h-4" />
                  </div>
                  {isLookingUpDeceased && (
                    <div className="mt-1.5 text-xs text-[#6D898A] dark:text-[#93B4B1] flex items-center gap-1 font-medium">
                      <Clock className="w-3.5 h-3.5 animate-spin" />
                      <span>جارٍ الاستعلام عن بيانات المتوفى من السجل المدني...</span>
                    </div>
                  )}
                  {deceasedName && !isLookingUpDeceased && (
                    <div className="mt-2 space-y-1.5">
                      <div className="text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-bold">
                        <UserCheck className="w-4 h-4" />
                        <span>اسم المتوفى المسجل: {deceasedName}</span>
                      </div>
                      {deceasedCitizen && (
                        <CitizenPreviewStrip citizen={deceasedCitizen} accent="rose" />
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      تاريخ الوفاة المعلن *
                    </label>
                    <DateInput
                      required
                      value={deathForm.deathDate}
                      onChange={(val) => setDeathForm({ ...deathForm, deathDate: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      القسم / الجناح بالمستشفى
                    </label>
                    <input
                      type="text"
                      placeholder="مثال: العناية المركزة، الطوارئ..."
                      value={deathForm.department}
                      onChange={(e) => setDeathForm({ ...deathForm, department: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    السبب المباشر للوفاة *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="السبب السريري المباشر بحسب التقرير الطبي..."
                    value={deathForm.causeOfDeath}
                    onChange={(e) => setDeathForm({ ...deathForm, causeOfDeath: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الطبيب المعتمد لشهادة الوفاة
                    </label>
                    <input
                      type="text"
                      placeholder={user.fullName || "اسم الطبيب المعتمد"}
                      value={deathForm.certifyingDoctor}
                      onChange={(e) => setDeathForm({ ...deathForm, certifyingDoctor: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      المستشفى / مكان الوفاة
                    </label>
                    <input
                      type="text"
                      placeholder={user.branchName || "اسم المستشفى"}
                      value={deathForm.hospitalName}
                      onChange={(e) => setDeathForm({ ...deathForm, hospitalName: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      محافظة السكن الحالي / موقع الوفاة *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: أمانة العاصمة، عدن، تعز..."
                      value={deathForm.governorate}
                      onChange={(e) => setDeathForm({ ...deathForm, governorate: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      المديرية (السكن الحالي / موقع الوفاة) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: السبعين"
                      value={deathForm.district}
                      onChange={(e) => setDeathForm({ ...deathForm, district: e.target.value })}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    ملاحظات وتفاصيل التقرير الطبي
                  </label>
                  <textarea
                    rows={2}
                    value={deathForm.notes}
                    onChange={(e) => setDeathForm({ ...deathForm, notes: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>

                {civilBranches.length > 0 && (
                  <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25">
                    <label className="block text-rose-900 dark:text-rose-200 font-bold mb-1.5">
                      فرع الأحوال المدنية المستلم لإخطار الوفاة *
                    </label>
                    <select
                      value={targetCivilBranchId}
                      onChange={(e) => setTargetCivilBranchId(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {civilBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.branchName} ({b.governorate})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="hw-coral-btn py-3 px-6 text-xs"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال إخطار الوفاة كطلب رسمي للأحوال المدنية</span>
                  </button>
                </div>
              </form>
            </BentoCard>
          </motion.div>
        )}

        {activeTab === "history" && (
          <motion.div
            key="vital-history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-[#163D42] dark:text-white font-extrabold text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                  سجل الوقائع الحيوية المعتمدة في السجل المدني
                </h3>
                {user?.role !== "SUPER_ADMIN" && (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setViewScope("branch")}
                      data-active={viewScope === "branch"}
                      className="hw-pill-btn text-xs py-1.5 px-3.5"
                    >
                      مستشفانا فقط
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewScope("all")}
                      data-active={viewScope === "all"}
                      className="hw-pill-btn text-xs py-1.5 px-3.5"
                    >
                      كافة المستشفيات
                    </button>
                  </div>
                )}
              </div>

              <div className="hw-table-wrap">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr>
                      <th className="p-3.5">رقم الإخطار</th>
                      <th className="p-3.5">نوع الواقعة</th>
                      <th className="p-3.5">اسم المعني</th>
                      <th className="p-3.5">تاريخ الواقعة</th>
                      <th className="p-3.5">مكان الواقعة</th>
                      <th className="p-3.5">حالة الاعتماد</th>
                      <th className="p-3.5">المشرف المعتمد</th>
                      <th className="p-3.5 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#163D42] dark:text-[#F1F6F4]">
                    {displayedEvents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="p-10 text-center text-[#6D898A] dark:text-[#93B4B1]"
                        >
                          لا توجد وقائع حيوية معتمدة للعرض حالياً.
                        </td>
                      </tr>
                    ) : (
                      displayedEvents.map((ev) => (
                        <tr key={ev.id}>
                          <td className="p-3.5 font-mono tabular-nums text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                            {ev.certificateNumber}
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                ev.eventType === "Birth"
                                  ? "bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] border-[#0C4A4E]/20 dark:border-[#BFE5DF]/20"
                                  : ev.eventType === "Death"
                                  ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                              }`}
                            >
                              {ev.eventType === "Birth" ? (
                                <>
                                  <Baby className="w-3.5 h-3.5" />
                                  <span>ميلاد</span>
                                </>
                              ) : ev.eventType === "Death" ? (
                                <>
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>وفاة</span>
                                </>
                              ) : (
                                ev.eventType
                              )}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-[#163D42] dark:text-white">
                            {ev.subjectName}
                          </td>
                          <td
                            className="p-3.5 font-mono tabular-nums text-[#6D898A] dark:text-[#93B4B1]"
                            dir="ltr"
                          >
                            {formatDate(ev.eventDate)}
                          </td>
                          <td className="p-3.5 text-[#456A6D] dark:text-[#BFE5DF]/85">
                            {ev.placeOfEvent}
                          </td>
                          <td className="p-3.5">
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>موثق بالسجل المدني</span>
                            </span>
                          </td>
                          <td className="p-3.5 text-[#6D898A] dark:text-[#93B4B1]">
                            {ev.approvedByOfficer || "النظام الآلي الموحد"}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {(ev.verificationUrl || ev.qrCodePayload) && (
                                <button
                                  type="button"
                                  onClick={() => setQrModalEvent(ev)}
                                  className="hw-pill-btn text-[11px] py-1 px-2.5"
                                  title="فحص رمز QR والتحقق الرسمي"
                                >
                                  <QrCode className="w-3 h-3 text-[#147A77] dark:text-[#BFE5DF]" />
                                  <span>QR</span>
                                </button>
                              )}
                              <button
                                onClick={() => window.print()}
                                className="hw-pill-btn text-[11px] py-1 px-3"
                              >
                                <Printer className="w-3 h-3 text-[#147A77] dark:text-[#BFE5DF]" />
                                <span>طباعة إخطار</span>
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
          </motion.div>
        )}
      </AnimatePresence>

      {qrModalEvent && (
        <QrCodeModal
          isOpen={!!qrModalEvent}
          onClose={() => setQrModalEvent(null)}
          title={qrModalEvent.eventType === "Death" ? "رمز التحقق لشهادة الوفاة" : "رمز التحقق لشهادة الميلاد"}
          documentType={qrModalEvent.eventType === "Death" ? "شهادة وفاة رسمية" : "شهادة ميلاد رسمية"}
          documentNumber={qrModalEvent.certificateNumber}
          holderName={qrModalEvent.subjectName}
          qrPayload={qrModalEvent.verificationUrl || qrModalEvent.qrCodePayload || qrModalEvent.certificateNumber}
        />
      )}
    </div>
  );
}
