"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { useAuth } from "@/context/AuthContext";
import {
  MedicalRecord,
  AddDiagnosisDto,
  AddOperationDto,
  AddChronicDiseaseDto,
} from "@/types/hospitals";
import {
  CitizenCivilRecord,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "@/types/civilRegistry";
import {
  Search,
  User,
  Activity,
  Heart,
  Shield,
  AlertTriangle,
  Plus,
  Eye,
  EyeOff,
  Phone,
  Calendar,
  Printer,
  Crosshair,
  X,
  Check,
  AlertCircle,
  Loader2,
  RefreshCw,
  Droplets,
  Pill,
} from "lucide-react";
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

interface DiagnosisFormState {
  diagnosisName: string;
  doctorName: string;
  hospitalName: string;
  icdCode: string;
  description: string;
  treatmentPlan: string;
  status: "Active" | "Resolved" | "UnderObservation" | "";
}

const EMPTY_DIAGNOSIS_FORM: DiagnosisFormState = {
  diagnosisName: "",
  doctorName: "",
  hospitalName: "",
  icdCode: "",
  description: "",
  treatmentPlan: "",
  status: "",
};

interface OperationFormState {
  operationName: string;
  surgeonName: string;
  hospitalName: string;
  operationDate: string;
  anesthesiaType: string;
  complications: string;
  notes: string;
}

const EMPTY_OPERATION_FORM: OperationFormState = {
  operationName: "",
  surgeonName: "",
  hospitalName: "",
  operationDate: "",
  anesthesiaType: "",
  complications: "",
  notes: "",
};

interface ChronicFormState {
  diseaseName: string;
  diagnosedDate: string;
  treatingDoctor: string;
  severity: "Mild" | "Moderate" | "Severe" | "";
  status: "Active" | "Managed" | "Controlled" | "";
}

const EMPTY_CHRONIC_FORM: ChronicFormState = {
  diseaseName: "",
  diagnosedDate: "",
  treatingDoctor: "",
  severity: "",
  status: "",
};

const MODAL_INPUT_CLS =
  "w-full px-3.5 py-2.5 bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] focus:ring-2 focus:ring-[#147A77] focus:outline-none text-xs transition";

function MedicalRecordsContent() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const searchParams = useSearchParams();
  const queryNid = searchParams.get("nid") || "";
  const [searchQuery, setSearchQuery] = useState(queryNid);
  const [allRecords, setAllRecords] = useState<MedicalRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [patientCitizen, setPatientCitizen] = useState<CitizenCivilRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isServiceUnavailable, setIsServiceUnavailable] = useState(false);
  const [activeTab, setActiveTab] = useState<"diagnoses" | "operations" | "chronic">("diagnoses");
  const [modalError, setModalError] = useState<string | null>(null);

  const [showAddDiagnosisModal, setShowAddDiagnosisModal] = useState(false);
  const [showAddOperationModal, setShowAddOperationModal] = useState(false);
  const [showAddChronicModal, setShowAddChronicModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  const [diagnosisForm, setDiagnosisForm] = useState<DiagnosisFormState>({ ...EMPTY_DIAGNOSIS_FORM });
  const [operationForm, setOperationForm] = useState<OperationFormState>({ ...EMPTY_OPERATION_FORM });
  const [chronicForm, setChronicForm] = useState<ChronicFormState>({ ...EMPTY_CHRONIC_FORM });
  const [medicationsInput, setMedicationsInput] = useState("");

  const openAddDiagnosisModal = () => {
    setDiagnosisForm({
      ...EMPTY_DIAGNOSIS_FORM,
      doctorName: user.fullName || "",
      hospitalName: selectedRecord?.hospitalName || user.branchName || "",
    });
    setModalError(null);
    setShowAddDiagnosisModal(true);
  };

  const closeAddDiagnosisModal = () => {
    setShowAddDiagnosisModal(false);
    setDiagnosisForm({ ...EMPTY_DIAGNOSIS_FORM });
    setModalError(null);
  };

  const openAddOperationModal = () => {
    setOperationForm({
      ...EMPTY_OPERATION_FORM,
      surgeonName: user.fullName || "",
      hospitalName: selectedRecord?.hospitalName || user.branchName || "",
    });
    setModalError(null);
    setShowAddOperationModal(true);
  };

  const closeAddOperationModal = () => {
    setShowAddOperationModal(false);
    setOperationForm({ ...EMPTY_OPERATION_FORM });
    setModalError(null);
  };

  const openAddChronicModal = () => {
    setChronicForm({
      ...EMPTY_CHRONIC_FORM,
      treatingDoctor: user.fullName || "",
    });
    setMedicationsInput("");
    setModalError(null);
    setShowAddChronicModal(true);
  };

  const closeAddChronicModal = () => {
    setShowAddChronicModal(false);
    setChronicForm({ ...EMPTY_CHRONIC_FORM });
    setMedicationsInput("");
    setModalError(null);
  };

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "success") {
      toast.success(message);
      setModalError(null);
    } else {
      toast.error(message);
      setModalError(message);
    }
  };

  const loadRecords = async () => {
    try {
      setIsLoading(true);
      const data = await hospitalService.getMedicalRecords();
      setAllRecords(data);
      if (data.length > 0 && !queryNid.trim()) {
        setSelectedRecord((prev) => prev ?? data[0]);
      }
    } catch (err) {
      if (err instanceof ServiceUnavailableError) {
        setIsServiceUnavailable(true);
      } else {
        console.error(err);
        showToast("حدث خطأ أثناء تحميل السجلات الطبية", "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const runSearchByNid = async (rawNid: string, silent = false) => {
    const trimmed = rawNid.trim();
    if (!trimmed) {
      loadRecords();
      return;
    }

    const isElevenDigits = /^\d{11}$/.test(trimmed);
    const citizenPromise = isElevenDigits
      ? civilRegistryService.lookupCitizenFull(trimmed).catch(() => null)
      : Promise.resolve(null);

    try {
      const [rec, citizen] = await Promise.all([
        hospitalService.getMedicalRecordByNationalNumber(trimmed),
        citizenPromise,
      ]);
      setPatientCitizen(citizen);
      if (rec) {
        setSelectedRecord(rec);
        if (!silent) {
          showToast(`تم العثور على الملف الطبي للمواطن: ${rec.patientFullName}`);
        }
      } else if (!silent) {
        if (citizen) {
          showToast(`تم استرجاع البيانات المدنية للمواطن: ${citizen.fullName} (لا يوجد سجل طبي مسجل)`);
        } else {
          showToast("لم يتم العثور على سجل طبي بهذا الرقم الوطني", "error");
        }
      }
    } catch (err) {
      const citizen = await citizenPromise;
      setPatientCitizen(citizen);
      if (err instanceof ServiceUnavailableError) {
        setIsServiceUnavailable(true);
        if (!silent) {
          showToast(
            citizen
              ? `خدمة السجلات الطبية غير متوفرة حالياً — تم استرجاع البيانات المدنية للمواطن: ${citizen.fullName}`
              : "الخدمة غير متوفرة من الخادم حالياً",
            "error"
          );
        }
      } else if (!silent) {
        showToast("خطأ أثناء البحث", "error");
      }
    }
  };

  useEffect(() => {
    loadRecords();
    if (queryNid.trim()) {
      runSearchByNid(queryNid, true);
    }
  }, []);

  useEffect(() => {
    const nid = selectedRecord?.patientNationalNumber || (selectedRecord as any)?.nationalNumber || "";
    if (!nid || !/^\d{11}$/.test(nid.trim())) return;
    let active = true;
    civilRegistryService
      .lookupCitizenFull(nid.trim())
      .then((c) => {
        if (active && c) setPatientCitizen(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedRecord?.id]);

  useAutoRefresh(loadRecords);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await runSearchByNid(searchQuery, false);
  };

  const handleToggleVisibility = async () => {
    if (!selectedRecord) return;
    try {
      const updated = await hospitalService.toggleRecordVisibility({
        recordId: selectedRecord.id,
        isVisible: !selectedRecord.isVisibleToPerson,
      });
      setSelectedRecord(updated);
      showToast(
        updated.isVisibleToPerson
          ? "تم فتح إتاحة السجل للمواطن عبر تطبيق هويتي بنجاح"
          : "تم حظر إتاحة السجل الطبي عن المواطن (سري للمستشفيات فقط)"
      );
      setAllRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch {
      showToast("فشل تحديث خصوصية السجل", "error");
    }
  };

  const handleAddDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !diagnosisForm.diagnosisName.trim()) return;
    if (!diagnosisForm.status) {
      showToast("يرجى اختيار الحالة السريرية للتشخيص", "error");
      return;
    }
    try {
      const payload: AddDiagnosisDto = {
        patientNationalNumber: selectedRecord.patientNationalNumber,
        diagnosisName: diagnosisForm.diagnosisName.trim(),
        doctorName: diagnosisForm.doctorName.trim() || user.fullName || "",
        hospitalName: diagnosisForm.hospitalName.trim() || user.branchName || "",
        icdCode: diagnosisForm.icdCode.trim() || undefined,
        description: diagnosisForm.description.trim() || undefined,
        treatmentPlan: diagnosisForm.treatmentPlan.trim() || undefined,
        status: diagnosisForm.status,
      };
      const updated = await hospitalService.addDiagnosis(payload);
      setSelectedRecord(updated);
      setAllRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      closeAddDiagnosisModal();
      showToast("تم توثيق التشخيص السريري وإضافته للسجل الطبي الموحد بنجاح");
    } catch {
      showToast("فشل إضافة التشخيص الطبي", "error");
    }
  };

  const handleAddOperation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !operationForm.operationName.trim()) return;
    if (!operationForm.operationDate) {
      showToast("يرجى تحديد تاريخ إجراء العملية", "error");
      return;
    }
    try {
      const payload: AddOperationDto = {
        patientNationalNumber: selectedRecord.patientNationalNumber,
        operationName: operationForm.operationName.trim(),
        surgeonName: operationForm.surgeonName.trim(),
        hospitalName: operationForm.hospitalName.trim() || user.branchName || "",
        operationDate: operationForm.operationDate,
        anesthesiaType: operationForm.anesthesiaType || undefined,
        complications: operationForm.complications.trim() || undefined,
        notes: operationForm.notes.trim() || undefined,
      };
      const updated = await hospitalService.addOperation(payload);
      setSelectedRecord(updated);
      setAllRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      closeAddOperationModal();
      showToast("تم توثيق العملية الجراحية وإرفاقها بملف المريض بنجاح");
    } catch {
      showToast("فشل إضافة العملية الجراحية", "error");
    }
  };

  const handleAddChronic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !chronicForm.diseaseName.trim()) return;
    if (!chronicForm.diagnosedDate || !chronicForm.status || !chronicForm.severity) {
      showToast("يرجى استكمال تاريخ التشخيص وشدة وحالة المرض المزمن", "error");
      return;
    }
    try {
      const meds = medicationsInput
        .split(",")
        .map((m) => m.trim())
        .filter((m) => m.length > 0);
      const payload: AddChronicDiseaseDto = {
        patientNationalNumber: selectedRecord.patientNationalNumber,
        diseaseName: chronicForm.diseaseName.trim(),
        diagnosedDate: chronicForm.diagnosedDate,
        treatingDoctor: chronicForm.treatingDoctor.trim() || undefined,
        severity: chronicForm.severity,
        status: chronicForm.status,
        medications: meds,
      };
      const updated = await hospitalService.addChronicDisease(payload);
      setSelectedRecord(updated);
      setAllRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      closeAddChronicModal();
      showToast("تم قيد المرض المزمن والبروتوكول العلاجي بنجاح");
    } catch {
      showToast("فشل قيد المرض المزمن", "error");
    }
  };

  const patientName = selectedRecord
    ? selectedRecord.patientFullName ||
      (selectedRecord as any).citizenName ||
      patientCitizen?.fullName ||
      "مواطن يمني"
    : patientCitizen?.fullName || "";
  const patientNid = selectedRecord
    ? selectedRecord.patientNationalNumber ||
      (selectedRecord as any).nationalNumber ||
      patientCitizen?.nationalNumber ||
      ""
    : patientCitizen?.nationalNumber || "";
  const patientPhoto = selectedRecord?.patientPhotoUrl || patientCitizen?.photoUrl || "";
  const patientDob = selectedRecord?.patientDateOfBirth || patientCitizen?.dateOfBirth || "";
  const patientBirthPlace = selectedRecord?.patientPlaceOfBirth || patientCitizen?.placeOfBirth || "";
  const rawPatientGender = selectedRecord?.patientGender || patientCitizen?.gender || "";
  const patientGenderLabel =
    rawPatientGender && rawPatientGender in GENDER_LABELS
      ? GENDER_LABELS[rawPatientGender as keyof typeof GENDER_LABELS]
      : rawPatientGender || "—";
  const rawMaritalStatus = selectedRecord?.patientMaritalStatus || patientCitizen?.maritalStatus || "";
  const patientMaritalLabel =
    rawMaritalStatus && rawMaritalStatus in MARITAL_STATUS_LABELS
      ? MARITAL_STATUS_LABELS[rawMaritalStatus as keyof typeof MARITAL_STATUS_LABELS]
      : rawMaritalStatus || "—";
  const patientBloodGroup = selectedRecord?.bloodGroup || patientCitizen?.bloodType || "—";
  const patientPhone = selectedRecord?.patientPhone || patientCitizen?.phoneNumber || "";
  const patientResidence = [
    selectedRecord?.patientGovernorate || patientCitizen?.governorate,
    selectedRecord?.patientDistrict || patientCitizen?.district,
    selectedRecord?.patientAddressDetails || patientCitizen?.addressDetails,
  ]
    .filter((v) => v && v !== "—")
    .join(" - ");

  return (
    <div className="space-y-6 pb-4">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/20 backdrop-blur-md mb-2.5 text-[#BFE5DF] text-xs font-bold">
              <Activity className="w-3.5 h-3.5 text-emerald-300" />
              <span>السجل الصحي الإلكتروني الموحد</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              ملف السجل الطبي الموحد للمواطن
            </h1>
            <p className="text-[#BFE5DF]/80 text-xs md:text-sm mt-1">
              مراجعة التاريخ السريري وفصيلة الدم والحساسيات والعمليات السابقة للأطباء المصرح لهم
            </p>
          </div>

          <form onSubmit={handleSearch} autoComplete="off" className="flex items-center gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#BFE5DF]/70 w-4 h-4" />
              <input
                type="text"
                placeholder="ابحث بالرقم الوطني أو اسم المريض..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-white/10 border border-white/20 rounded-full text-white text-xs placeholder:text-[#BFE5DF]/65 focus:outline-none focus:border-[#BFE5DF]/60 focus:bg-white/15 transition font-mono"
              />
            </div>
            <button type="submit" className="hw-coral-btn shrink-0 py-2.5 px-5">
              <span>بحث</span>
            </button>
            <button
              type="button"
              onClick={loadRecords}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60 shrink-0"
              title="تحديث السجلات الطبية"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </form>
        </div>

        {allRecords.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/15 flex items-center gap-2 overflow-x-auto hw-no-scrollbar text-xs pb-1">
            <span className="text-[#BFE5DF] font-bold shrink-0 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-emerald-300" />
              سجلات للمعاينة السريعة:
            </span>
            {allRecords.map((rec) => {
              const name = rec.patientFullName || (rec as any).citizenName;
              const isSelected = selectedRecord?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  onClick={() => setSelectedRecord(rec)}
                  className={`px-3.5 py-1.5 rounded-full border transition shrink-0 flex items-center gap-1.5 cursor-pointer text-xs font-bold backdrop-blur-md ${
                    isSelected
                      ? "bg-white text-[#052F31] border-white"
                      : "bg-white/10 text-white/90 border-white/15 hover:bg-white/20"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#147A77]" />
                  <span>{name}</span>
                  <span className="opacity-80 font-mono" dir="ltr">
                    ({rec.bloodGroup})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </BentoCard>

      <AnimatePresence>
        {isServiceUnavailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl p-5 border border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 shadow-none flex items-start gap-4">
              <div className="p-2.5 bg-amber-500/15 rounded-xl text-amber-700 dark:text-amber-300 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  الخدمة غير متوفرة حالياً
                </h3>
                <p className="text-xs text-amber-800/90 dark:text-amber-200/80 mt-1 leading-relaxed">
                  خدمة السجلات الطبية غير متاحة حالياً.
                </p>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      {selectedRecord ? (
        <>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StaggerItem className="sm:col-span-3 lg:col-span-2">
              <BentoCard
                interactive
                className="rounded-xl border border-[#147A77]/30 dark:border-[#BFE5DF]/25 shadow-none p-5 h-full flex flex-col justify-between"
              >
                <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/85">
                  التشخيصات السريرية
                </span>
                <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-white tabular-nums mt-1.5">
                  <AnimatedCounter value={selectedRecord.diagnoses.length} />
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem>
              <BentoCard
                interactive
                className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
              >
                <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                  العمليات الجراحية
                </span>
                <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-1.5">
                  <AnimatedCounter value={selectedRecord.operations.length} />
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem>
              <BentoCard
                interactive
                className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
              >
                <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                  الأمراض المزمنة
                </span>
                <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-1.5">
                  <AnimatedCounter value={selectedRecord.chronicDiseases.length} />
                </div>
              </BentoCard>
            </StaggerItem>

            <StaggerItem>
              <BentoCard
                interactive
                className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-4 h-full flex flex-col justify-between"
              >
                <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                  الحساسيات المسجلة
                </span>
                <div className="text-2xl font-bold text-[#163D42] dark:text-white tabular-nums mt-1.5">
                  <AnimatedCounter value={(selectedRecord.allergies || []).length} />
                </div>
              </BentoCard>
            </StaggerItem>
          </StaggerGrid>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-1 space-y-5">
              <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-5 relative overflow-hidden">
                <div className="flex items-center gap-3 pb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  {patientPhoto ? (
                    <img
                      src={patientPhoto}
                      alt={patientName}
                      className="w-14 h-14 rounded-xl object-cover border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 flex items-center justify-center font-bold text-xl shrink-0">
                      {patientName.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-[#163D42] dark:text-white font-extrabold text-base truncate">
                      {patientName}
                    </h3>
                    <div className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 flex items-center gap-1 mt-0.5">
                      <Shield className="w-3 h-3 text-[#147A77] dark:text-[#BFE5DF]" />
                      <span className="font-mono tabular-nums tracking-wider">{patientNid}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="hw-glass-subtle p-2.5 rounded-xl">
                    <span className="text-[#6D898A] dark:text-[#93B4B1] block">تاريخ الميلاد</span>
                    <span className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                      {patientDob ? formatDate(patientDob) : "—"}
                    </span>
                  </div>
                  <div className="hw-glass-subtle p-2.5 rounded-xl">
                    <span className="text-[#6D898A] dark:text-[#93B4B1] block">الجنس</span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientGenderLabel}</span>
                  </div>
                  <div className="hw-glass-subtle p-2.5 rounded-xl">
                    <span className="text-[#6D898A] dark:text-[#93B4B1] block">محل الميلاد</span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientBirthPlace || "—"}</span>
                  </div>
                  <div className="hw-glass-subtle p-2.5 rounded-xl">
                    <span className="text-[#6D898A] dark:text-[#93B4B1] block">الحالة الاجتماعية</span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientMaritalLabel}</span>
                  </div>
                  <div className="hw-glass-subtle p-2.5 rounded-xl col-span-2">
                    <span className="text-[#6D898A] dark:text-[#93B4B1] block">العنوان والسكن</span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientResidence || "—"}</span>
                  </div>
                  {patientPhone && (
                    <div className="hw-glass-subtle p-2.5 rounded-xl col-span-2">
                      <span className="text-[#6D898A] dark:text-[#93B4B1] block">هاتف المواطن</span>
                      <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]" dir="ltr">
                        {patientPhone}
                      </span>
                    </div>
                  )}
                  {(selectedRecord.hospitalName || selectedRecord.admissionDate || selectedRecord.dischargeDate) && (
                    <div className="hw-glass-subtle p-2.5 rounded-xl col-span-2 space-y-0.5">
                      <span className="text-[#6D898A] dark:text-[#93B4B1] block">بيانات المنشأة والتنويم</span>
                      <div className="font-bold text-[#163D42] dark:text-white">
                        {selectedRecord.hospitalName || "—"}
                      </div>
                      {(selectedRecord.admissionDate || selectedRecord.dischargeDate) && (
                        <div className="font-mono text-[10px] text-[#6D898A] dark:text-[#93B4B1]" dir="ltr">
                          {selectedRecord.admissionDate ? `دخول: ${formatDate(selectedRecord.admissionDate)}` : ""}
                          {selectedRecord.admissionDate && selectedRecord.dischargeDate ? " • " : ""}
                          {selectedRecord.dischargeDate ? `خروج: ${formatDate(selectedRecord.dischargeDate)}` : ""}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <div className="text-xs text-rose-700 dark:text-rose-300 font-bold flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    فصيلة الدم المعتمدة
                  </div>
                  <div
                    className="text-3xl font-black text-rose-900 dark:text-rose-200 font-mono tabular-nums mt-1"
                    dir="ltr"
                  >
                    {patientBloodGroup}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>الحساسيات المعروفة والموانع:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedRecord.allergies || []).length > 0 ? (
                      selectedRecord.allergies!.map((allergy, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25 rounded-full text-xs font-semibold"
                        >
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{allergy}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                        لا توجد حساسيات مسجلة
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 text-xs space-y-2">
                  <div className="text-[#6D898A] dark:text-[#93B4B1] font-semibold">
                    جهة الاتصال في الطوارئ:
                  </div>
                  <div className="hw-glass-subtle p-3 rounded-lg space-y-1">
                    <div className="text-[#163D42] dark:text-white font-bold">
                      {selectedRecord.emergencyContactName || "غير محدد"}
                    </div>
                    <div className="text-[#0C4A4E] dark:text-[#BFE5DF] font-mono tabular-nums flex items-center gap-1 font-bold">
                      <Phone className="w-3 h-3" />
                      <span>{selectedRecord.emergencyContactPhone || "غير مسجل"}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#163D42] dark:text-white">
                      ظهور السجل للمواطن:
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        selectedRecord.isVisibleToPerson
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                      }`}
                    >
                      {selectedRecord.isVisibleToPerson ? "متاح في هويتي" : "سري / محجوب"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mb-3 leading-relaxed">
                    عرض السجل والتقارير الطبية للمواطن في تطبيق هويتي.
                  </p>
                  <button
                    onClick={handleToggleVisibility}
                    className={`w-full py-2.5 px-3 rounded-full font-bold text-xs transition flex items-center justify-center gap-2 border cursor-pointer ${
                      selectedRecord.isVisibleToPerson
                        ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25"
                        : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                    }`}
                  >
                    {selectedRecord.isVisibleToPerson ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        <span>حظر العرض عن المواطن</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>إتاحة السجل للمواطن في تطبيقه</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3">
                  <button
                    onClick={() => setShowPrintModal(true)}
                    className="hw-pill-btn w-full justify-center py-2.5"
                  >
                    <Printer className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                    <span>طباعة تقرير طبي معتمد</span>
                  </button>
                </div>
              </BentoCard>
            </div>

            <div className="lg:col-span-3 space-y-4">
              <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-2.5 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setActiveTab("diagnoses")}
                    data-active={activeTab === "diagnoses"}
                    className="hw-pill-btn text-xs"
                  >
                    <Activity className="w-4 h-4" />
                    <span>التشخيصات والزيارات ({selectedRecord.diagnoses.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("operations")}
                    data-active={activeTab === "operations"}
                    className="hw-pill-btn text-xs"
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>العمليات الجراحية ({selectedRecord.operations.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("chronic")}
                    data-active={activeTab === "chronic"}
                    className="hw-pill-btn text-xs"
                  >
                    <Heart className="w-4 h-4" />
                    <span>الأمراض المزمنة ({selectedRecord.chronicDiseases.length})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {activeTab === "diagnoses" && (
                    <button onClick={openAddDiagnosisModal} className="hw-coral-btn py-2 px-4 text-xs">
                      <Plus className="w-4 h-4" />
                      <span>إضافة تشخيص طبي</span>
                    </button>
                  )}
                  {activeTab === "operations" && (
                    <button onClick={openAddOperationModal} className="hw-coral-btn py-2 px-4 text-xs">
                      <Plus className="w-4 h-4" />
                      <span>تسجيل عملية جراحية</span>
                    </button>
                  )}
                  {activeTab === "chronic" && (
                    <button onClick={openAddChronicModal} className="hw-coral-btn py-2 px-4 text-xs">
                      <Plus className="w-4 h-4" />
                      <span>قيد مرض مزمن</span>
                    </button>
                  )}
                </div>
              </BentoCard>

              <AnimatePresence mode="wait">
                {activeTab === "diagnoses" && (
                  <motion.div
                    key="tab-diagnoses"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_SMOOTH }}
                    className="space-y-3"
                  >
                    {selectedRecord.diagnoses.length > 0 ? (
                      selectedRecord.diagnoses.map((diag) => (
                        <BentoCard key={diag.id} interactive className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-5 space-y-3">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold">
                                <Activity className="w-4 h-4" />
                              </div>
                              <div>
                                <h4 className="text-[#163D42] dark:text-white font-bold text-sm flex items-center gap-2 flex-wrap">
                                  {diag.diagnosisName || (diag as any).conditionName}
                                  {diag.icdCode && (
                                    <span className="text-[11px] font-mono px-2 py-0.5 bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 text-[#0C4A4E] dark:text-[#BFE5DF] rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 font-bold">
                                      ICD-10: {diag.icdCode}
                                    </span>
                                  )}
                                </h4>
                                <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span>المستشفى: {diag.hospitalName || selectedRecord.hospitalName}</span>
                                  <span>•</span>
                                  <span>الطبيب: {diag.doctorName}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs px-2.5 py-1 rounded-full font-bold border ${
                                  diag.status === "Active"
                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                                    : diag.status === "Resolved"
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                    : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25"
                                }`}
                              >
                                {diag.status === "Active"
                                  ? "نشط / قيد العلاج"
                                  : diag.status === "Resolved"
                                  ? "تم الشفاء"
                                  : "تحت الملاحظة"}
                              </span>
                              <span className="text-xs text-[#6D898A] dark:text-[#93B4B1] font-mono tabular-nums flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span dir="ltr">
                                  {formatDate(diag.diagnosedAt || (diag as any).diagnosisDate)}
                                </span>
                              </span>
                            </div>
                          </div>

                          <div className="hw-glass-subtle p-3.5 rounded-xl space-y-2 text-xs">
                            <div>
                              <span className="text-[#6D898A] dark:text-[#93B4B1] font-bold">
                                التفاصيل السريرية:{" "}
                              </span>
                              <span className="text-[#163D42] dark:text-[#F1F6F4]">
                                {diag.description}
                              </span>
                            </div>
                            {diag.treatmentPlan && (
                              <div className="pt-2 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                                <span className="text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
                                  الخطة العلاجية والدوائية:{" "}
                                </span>
                                <span className="text-[#456A6D] dark:text-[#E6F1EE]">
                                  {diag.treatmentPlan}
                                </span>
                              </div>
                            )}
                          </div>
                        </BentoCard>
                      ))
                    ) : (
                      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-12 text-center text-[#6D898A] dark:text-[#93B4B1]">
                        <Activity className="w-8 h-8 mx-auto mb-2 opacity-60" />
                        <p className="text-sm font-semibold">
                          لا توجد تشخيصات مسجلة لهذا المريض حتى الآن.
                        </p>
                      </BentoCard>
                    )}
                  </motion.div>
                )}

                {activeTab === "operations" && (
                  <motion.div
                    key="tab-operations"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_SMOOTH }}
                    className="space-y-3"
                  >
                    {selectedRecord.operations.length > 0 ? (
                      selectedRecord.operations.map((op) => (
                        <BentoCard key={op.id} interactive className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-5 space-y-3">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold">
                                <Crosshair className="w-4 h-4" />
                              </div>
                              <div>
                                <h4 className="text-[#163D42] dark:text-white font-bold text-sm">
                                  {op.operationName}
                                </h4>
                                <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span>المستشفى: {op.hospitalName}</span>
                                  <span>•</span>
                                  <span>الجراح المشرف: {op.surgeonName}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-xs px-2.5 py-1 bg-[#0C4A4E]/8 dark:bg-[#BFE5DF]/10 text-[#163D42] dark:text-[#BFE5DF] rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 font-bold">
                                {op.anesthesiaType || "تخدير جراحي"}
                              </span>
                              <span className="text-xs text-[#6D898A] dark:text-[#93B4B1] font-mono tabular-nums flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span dir="ltr">{formatDate(op.operationDate)}</span>
                              </span>
                            </div>
                          </div>

                          {(op.complications || op.notes) && (
                            <div className="hw-glass-subtle p-3.5 rounded-xl space-y-2 text-xs">
                              {op.complications && (
                                <div>
                                  <span className="text-[#6D898A] dark:text-[#93B4B1] font-bold">
                                    المضاعفات / الملاحظات الجراحية:{" "}
                                  </span>
                                  <span className="text-[#163D42] dark:text-[#F1F6F4]">
                                    {op.complications}
                                  </span>
                                </div>
                              )}
                              {op.notes && (
                                <div className="pt-2 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                                  <span className="text-rose-700 dark:text-rose-300 font-bold">
                                    ملاحظات ما بعد الجراحة:{" "}
                                  </span>
                                  <span className="text-[#456A6D] dark:text-[#E6F1EE]">
                                    {op.notes}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </BentoCard>
                      ))
                    ) : (
                      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-12 text-center text-[#6D898A] dark:text-[#93B4B1]">
                        <Crosshair className="w-8 h-8 mx-auto mb-2 opacity-60" />
                        <p className="text-sm font-semibold">
                          لا توجد عمليات جراحية مسجلة لهذا المريض.
                        </p>
                      </BentoCard>
                    )}
                  </motion.div>
                )}

                {activeTab === "chronic" && (
                  <motion.div
                    key="tab-chronic"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_SMOOTH }}
                    className="space-y-3"
                  >
                    {selectedRecord.chronicDiseases.length > 0 ? (
                      selectedRecord.chronicDiseases.map((cd) => (
                        <BentoCard key={cd.id} interactive className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-5 space-y-3">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
                                <Heart className="w-4 h-4" />
                              </div>
                              <div>
                                <h4 className="text-[#163D42] dark:text-white font-bold text-sm">
                                  {cd.diseaseName}
                                </h4>
                                <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span>
                                    تاريخ التشخيص:{" "}
                                    <span dir="ltr" className="font-mono tabular-nums">
                                      {formatDate(cd.diagnosedDate)}
                                    </span>
                                  </span>
                                  {cd.treatingDoctor && (
                                    <>
                                      <span>•</span>
                                      <span>الطبيب المتابع: {cd.treatingDoctor}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {cd.severity && (
                                <span
                                  className={`text-xs px-2.5 py-1 rounded-full font-bold border ${
                                    cd.severity === "Severe"
                                      ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                                      : cd.severity === "Moderate"
                                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                                      : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25"
                                  }`}
                                >
                                  درجة المرض:{" "}
                                  {cd.severity === "Severe"
                                    ? "شديد"
                                    : cd.severity === "Moderate"
                                    ? "متوسط"
                                    : "خفيف"}
                                </span>
                              )}
                              <span
                                className={`text-xs px-2.5 py-1 rounded-full font-bold border ${
                                  cd.status === "Active"
                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                }`}
                              >
                                {cd.status === "Active" ? "نشط" : "مستقر / تحت السيطرة"}
                              </span>
                            </div>
                          </div>

                          {cd.medications && cd.medications.length > 0 && (
                            <div className="hw-glass-subtle p-3.5 rounded-xl space-y-2 text-xs">
                              <span className="text-amber-800 dark:text-amber-300 font-bold">
                                الأدوية المداومة والجرعات:
                              </span>
                              <div className="flex flex-wrap gap-2 mt-1">
                                {cd.medications.map((med, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/80 dark:bg-[#052F31]/80 text-[#163D42] dark:text-[#F1F6F4] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-full text-xs font-medium"
                                  >
                                    <Pill className="w-3 h-3 text-amber-700 dark:text-amber-300 shrink-0" />
                                    <span>{med}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </BentoCard>
                      ))
                    ) : (
                      <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-12 text-center text-[#6D898A] dark:text-[#93B4B1]">
                        <Heart className="w-8 h-8 mx-auto mb-2 opacity-60" />
                        <p className="text-sm font-semibold">
                          لا توجد أمراض مزمنة مسجلة لهذا المريض.
                        </p>
                      </BentoCard>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </>
      ) : patientCitizen ? (
        <BentoCard className="rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
            <div className="flex items-center gap-3.5">
              {patientCitizen.photoUrl ? (
                <img
                  src={patientCitizen.photoUrl}
                  alt={patientCitizen.fullName}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#0C4A4E]/15 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center font-bold text-lg shrink-0">
                  {patientCitizen.fullName.slice(0, 2)}
                </div>
              )}
              <div>
                <h3 className="text-base font-extrabold text-[#163D42] dark:text-white">
                  {patientCitizen.fullName}
                </h3>
                <div className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 font-mono">
                  الرقم الوطني: {patientCitizen.nationalNumber}
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25">
              {isServiceUnavailable
                ? "تم استرجاع الهوية المدنية — خدمة EHR غير متوفرة حالياً"
                : "تم استرجاع الهوية المدنية — لا يوجد ملف سريري مسجل"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">تاريخ الميلاد</span>
              <span className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                {patientCitizen.dateOfBirth ? formatDate(patientCitizen.dateOfBirth) : "—"}
              </span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">محل الميلاد</span>
              <span className="font-bold text-[#163D42] dark:text-white">{patientCitizen.placeOfBirth || "—"}</span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">الجنس</span>
              <span className="font-bold text-[#163D42] dark:text-white">{patientGenderLabel}</span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">فصيلة الدم</span>
              <span className="font-mono font-bold text-rose-700 dark:text-rose-300" dir="ltr">
                {patientCitizen.bloodType || "—"}
              </span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">الحالة الاجتماعية</span>
              <span className="font-bold text-[#163D42] dark:text-white">{patientMaritalLabel}</span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">رقم الهاتف</span>
              <span className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                {patientCitizen.phoneNumber || "—"}
              </span>
            </div>
            <div className="hw-glass-subtle p-3 rounded-2xl col-span-2">
              <span className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] block">العنوان والسكن</span>
              <span className="font-bold text-[#163D42] dark:text-white">{patientResidence || "—"}</span>
            </div>
          </div>
        </BentoCard>
      ) : (
        <BentoCard className="rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 shadow-none p-16 text-center text-[#6D898A] dark:text-[#93B4B1]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-10 h-10 animate-spin text-[#147A77]" />
              <p className="text-xs">جاري تحميل السجلات...</p>
            </div>
          ) : isServiceUnavailable ? (
            <div className="flex flex-col items-center justify-center gap-2">
              <AlertCircle className="w-12 h-12 text-amber-600 dark:text-amber-400 mb-2" />
              <h3 className="text-[#163D42] dark:text-white text-base font-bold">
                الخدمة غير متوفرة حالياً
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 max-w-md">
                خدمة السجلات الطبية غير متاحة حالياً.
              </p>
            </div>
          ) : (
            <div>
              <AlertCircle className="w-12 h-12 mx-auto mb-3 text-[#147A77] dark:text-[#BFE5DF]" />
              <h3 className="text-[#163D42] dark:text-white text-base font-bold">
                لا يوجد مريض محدد
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
                ابحث بالرقم الوطني للمريض لعرض السجل الطبي.
              </p>
            </div>
          )}
        </BentoCard>
      )}

      <AnimatePresence>
        {showAddDiagnosisModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl max-w-lg w-full shadow-2xl overflow-hidden text-xs"
            >
              <div className="hw-hero-card rounded-none border-0 p-5 flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2 text-white">
                  <Activity className="w-5 h-5 text-emerald-300" />
                  <span>إضافة تشخيص سريري جديد</span>
                </h3>
                <button
                  onClick={closeAddDiagnosisModal}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddDiagnosis} autoComplete="off" className="p-6 space-y-4">
                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    اسم الحالة المرضية / التشخيص *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: التهاب الشعب الهوائية الحاد"
                    value={diagnosisForm.diagnosisName}
                    onChange={(e) => setDiagnosisForm({ ...diagnosisForm, diagnosisName: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      رمز التصنيف الدولي (ICD-10)
                    </label>
                    <input
                      type="text"
                      placeholder="مثال: J20.9"
                      value={diagnosisForm.icdCode || ""}
                      onChange={(e) => setDiagnosisForm({ ...diagnosisForm, icdCode: e.target.value })}
                      className={`${MODAL_INPUT_CLS} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الحالة السريرية *
                    </label>
                    <select
                      required
                      value={diagnosisForm.status}
                      onChange={(e) =>
                        setDiagnosisForm({
                          ...diagnosisForm,
                          status: e.target.value as "Active" | "Resolved" | "UnderObservation" | "",
                        })
                      }
                      className={MODAL_INPUT_CLS}
                    >
                      <option value="" disabled>اختر الحالة السريرية...</option>
                      <option value="Active">نشط / قيد العلاج</option>
                      <option value="UnderObservation">تحت الملاحظة</option>
                      <option value="Resolved">تم الشفاء</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الطبيب المشرف *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={user.fullName || "اسم الطبيب المشرف"}
                      value={diagnosisForm.doctorName}
                      onChange={(e) => setDiagnosisForm({ ...diagnosisForm, doctorName: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      المستشفى / المنشأة *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={user.branchName || "اسم المستشفى أو المركز الصحي"}
                      value={diagnosisForm.hospitalName}
                      onChange={(e) => setDiagnosisForm({ ...diagnosisForm, hospitalName: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    الوصف السريري والأعراض *
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="وصف الأعراض، الفحص السريري، نتائج الفحوصات الأولية..."
                    value={diagnosisForm.description}
                    onChange={(e) => setDiagnosisForm({ ...diagnosisForm, description: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    الخطة العلاجية والوصفة الطبية
                  </label>
                  <textarea
                    rows={2}
                    placeholder="الأدوية، الجرعات، التوصيات الطبية والمتابعة..."
                    value={diagnosisForm.treatmentPlan || ""}
                    onChange={(e) => setDiagnosisForm({ ...diagnosisForm, treatmentPlan: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="button"
                    onClick={closeAddDiagnosisModal}
                    className="hw-pill-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button type="submit" className="hw-coral-btn text-xs">
                    <Check className="w-4 h-4" />
                    <span>حفظ وإدراج في السجل</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddOperationModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl max-w-lg w-full shadow-2xl overflow-hidden text-xs"
            >
              <div className="hw-hero-card rounded-none border-0 p-5 flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2 text-white">
                  <Crosshair className="w-5 h-5 text-rose-300" />
                  <span>تسجيل عملية جراحية أو تداخل طبي</span>
                </h3>
                <button
                  onClick={closeAddOperationModal}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddOperation} autoComplete="off" className="p-6 space-y-4">
                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    اسم العملية الجراحية *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: استئصال الزائدة الدودية بالمنظار"
                    value={operationForm.operationName}
                    onChange={(e) => setOperationForm({ ...operationForm, operationName: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الجراح المسؤول *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={user.fullName || "اسم الجراح المشرف"}
                      value={operationForm.surgeonName}
                      onChange={(e) => setOperationForm({ ...operationForm, surgeonName: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      نوع التخدير
                    </label>
                    <select
                      value={operationForm.anesthesiaType}
                      onChange={(e) => setOperationForm({ ...operationForm, anesthesiaType: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    >
                      <option value="" disabled>اختر نوع التخدير...</option>
                      <option value="تخدير كلي">تخدير كلي</option>
                      <option value="تخدير نصفي (Spinal)">تخدير نصفي</option>
                      <option value="تخدير موضعي (Local)">تخدير موضعي</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      تاريخ إجراء العملية *
                    </label>
                    <DateInput
                      required
                      value={operationForm.operationDate}
                      onChange={(val) => setOperationForm({ ...operationForm, operationDate: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      المستشفى *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={user.branchName || "اسم المستشفى"}
                      value={operationForm.hospitalName}
                      onChange={(e) => setOperationForm({ ...operationForm, hospitalName: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    المضاعفات الملحوظة (إن وجدت)
                  </label>
                  <input
                    type="text"
                    placeholder="اذكر المضاعفات إن وجدت"
                    value={operationForm.complications || ""}
                    onChange={(e) => setOperationForm({ ...operationForm, complications: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    تقرير العملية وملاحظات النقاهة
                  </label>
                  <textarea
                    rows={2}
                    placeholder="ملاحظات بعد التدخل الجراحي..."
                    value={operationForm.notes || ""}
                    onChange={(e) => setOperationForm({ ...operationForm, notes: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="button"
                    onClick={closeAddOperationModal}
                    className="hw-pill-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button type="submit" className="hw-coral-btn text-xs">
                    <Check className="w-4 h-4" />
                    <span>توثيق العملية في السجل</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddChronicModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl max-w-lg w-full shadow-2xl overflow-hidden text-xs"
            >
              <div className="hw-hero-card rounded-none border-0 p-5 flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2 text-white">
                  <Heart className="w-5 h-5 text-amber-300" />
                  <span>قيد مرض مزمن ومتابعة علاجية</span>
                </h3>
                <button
                  onClick={closeAddChronicModal}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddChronic} autoComplete="off" className="p-6 space-y-4">
                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    اسم المرض المزمن *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: ارتفاع ضغط الدم الأساسي"
                    value={chronicForm.diseaseName}
                    onChange={(e) => setChronicForm({ ...chronicForm, diseaseName: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      شدة المرض *
                    </label>
                    <select
                      required
                      value={chronicForm.severity}
                      onChange={(e) =>
                        setChronicForm({
                          ...chronicForm,
                          severity: e.target.value as "Mild" | "Moderate" | "Severe" | "",
                        })
                      }
                      className={MODAL_INPUT_CLS}
                    >
                      <option value="" disabled>اختر شدة المرض...</option>
                      <option value="Mild">خفيف</option>
                      <option value="Moderate">متوسط</option>
                      <option value="Severe">شديد</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      حالة المرض الحالية *
                    </label>
                    <select
                      required
                      value={chronicForm.status}
                      onChange={(e) =>
                        setChronicForm({
                          ...chronicForm,
                          status: e.target.value as "Active" | "Managed" | "Controlled" | "",
                        })
                      }
                      className={MODAL_INPUT_CLS}
                    >
                      <option value="" disabled>اختر حالة المرض...</option>
                      <option value="Active">نشط</option>
                      <option value="Controlled">مستقر / تحت السيطرة</option>
                      <option value="Managed">قيد الإدارة السريرية</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      تاريخ التشخيص *
                    </label>
                    <DateInput
                      required
                      value={chronicForm.diagnosedDate}
                      onChange={(val) => setChronicForm({ ...chronicForm, diagnosedDate: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                      الطبيب المتابع
                    </label>
                    <input
                      type="text"
                      placeholder={user.fullName || "اسم الطبيب المتابع"}
                      value={chronicForm.treatingDoctor}
                      onChange={(e) => setChronicForm({ ...chronicForm, treatingDoctor: e.target.value })}
                      className={MODAL_INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#163D42] dark:text-[#BFE5DF] font-bold mb-1">
                    الأدوية المداومة (مفصولة بفاصلة)
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: أملوديبين 5 ملجم، كونكور 2.5 ملجم"
                    value={medicationsInput}
                    onChange={(e) => setMedicationsInput(e.target.value)}
                    className={MODAL_INPUT_CLS}
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <button
                    type="button"
                    onClick={closeAddChronicModal}
                    className="hw-pill-btn text-xs"
                  >
                    إلغاء
                  </button>
                  <button type="submit" className="hw-coral-btn text-xs">
                    <Check className="w-4 h-4" />
                    <span>حفظ وتثبيت في السجل</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPrintModal && selectedRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#031F21]/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="hw-hero-card rounded-none border-0 p-5 flex items-center justify-between shrink-0">
                <h3 className="font-bold text-sm flex items-center gap-2 text-white">
                  <Printer className="w-4 h-4 text-emerald-300" />
                  <span>معاينة تقرير السجل الطبي الإلكتروني المعتمد</span>
                </h3>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="text-white/75 hover:text-white cursor-pointer p-1 rounded-full hover:bg-white/10 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-xs text-[#163D42] dark:text-[#F1F6F4]">
                <div className="flex items-center justify-between border-b-2 border-[#0C4A4E] dark:border-[#BFE5DF]/30 pb-3">
                  <div className="text-right">
                    <div className="font-bold text-sm text-[#052F31] dark:text-white">
                      الجمهورية اليمنية
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      وزارة الصحة العامة والسكان
                    </div>
                    <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                      المنظومة الوطنية الموحدة (هويتي)
                    </div>
                  </div>
                  <div className="text-center font-bold text-base text-[#052F31] dark:text-[#BFE5DF]">
                    تقرير الحالة والسجل الطبي الإلكتروني الموحد
                  </div>
                  <div className="text-left text-[11px] text-[#6D898A] dark:text-[#93B4B1] font-mono">
                    <div>
                      تاريخ الإصدار: <span dir="ltr">{formatDate(new Date())}</span>
                    </div>
                    <div>رقم الوثيقة: MED-{patientNid.slice(-6)}</div>
                  </div>
                </div>

                <div className="hw-glass-subtle grid grid-cols-1 sm:grid-cols-3 gap-2 p-3.5 rounded-lg">
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">اسم المريض: </span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientName}</span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">الرقم الوطني: </span>
                    <span className="font-mono font-bold text-[#163D42] dark:text-white">
                      {patientNid}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">فصيلة الدم: </span>
                    <span
                      className="font-mono font-bold text-rose-700 dark:text-rose-300"
                      dir="ltr"
                    >
                      {patientBloodGroup}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">تاريخ الميلاد: </span>
                    <span className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                      {patientDob ? formatDate(patientDob) : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">الجنس: </span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientGenderLabel}</span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">محل الميلاد: </span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientBirthPlace || "—"}</span>
                  </div>
                  <div>
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">الحالة الاجتماعية: </span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientMaritalLabel}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#6D898A] dark:text-[#93B4B1]">العنوان: </span>
                    <span className="font-bold text-[#163D42] dark:text-white">{patientResidence || "—"}</span>
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] border-b border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 pb-1 mb-1">
                    الحساسيات وموانع الأدوية:
                  </h5>
                  <p className="text-[#456A6D] dark:text-[#E6F1EE]">
                    {(selectedRecord.allergies || []).length > 0
                      ? selectedRecord.allergies!.join("، ")
                      : "لا توجد حساسيات مسجلة بحسب الفحوصات المتوفرة."}
                  </p>
                </div>

                <div>
                  <h5 className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] border-b border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 pb-1 mb-1">
                    أحدث التشخيصات السريرية:
                  </h5>
                  <ul className="list-disc list-inside space-y-1 text-[#456A6D] dark:text-[#E6F1EE]">
                    {selectedRecord.diagnoses.map((d, i) => (
                      <li key={i}>
                        <span className="font-semibold text-[#163D42] dark:text-white">
                          {d.diagnosisName || (d as any).conditionName}
                        </span>{" "}
                        (
                        <span dir="ltr" className="font-mono">
                          {formatDate(d.diagnosedAt || (d as any).diagnosisDate)}
                        </span>
                        ) - المشرف: {d.doctorName}
                      </li>
                    ))}
                  </ul>
                </div>

                {selectedRecord.chronicDiseases.length > 0 && (
                  <div>
                    <h5 className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] border-b border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 pb-1 mb-1">
                      الأمراض المزمنة والأدوية المستمرة:
                    </h5>
                    <ul className="list-disc list-inside space-y-1 text-[#456A6D] dark:text-[#E6F1EE]">
                      {selectedRecord.chronicDiseases.map((c, i) => (
                        <li key={i}>
                          <span className="font-semibold text-[#163D42] dark:text-white">
                            {c.diseaseName}
                          </span>{" "}
                          {c.medications && `- الأدوية: ${c.medications.join("، ")}`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedRecord.operations.length > 0 && (
                  <div>
                    <h5 className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] border-b border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 pb-1 mb-1">
                      التدخلات الجراحية السابقة:
                    </h5>
                    <ul className="list-disc list-inside space-y-1 text-[#456A6D] dark:text-[#E6F1EE]">
                      {selectedRecord.operations.map((o, i) => (
                        <li key={i}>
                          <span className="font-semibold text-[#163D42] dark:text-white">
                            {o.operationName}
                          </span>{" "}
                          (
                          <span dir="ltr" className="font-mono">
                            {formatDate(o.operationDate)}
                          </span>
                          ) - الجراح: {o.surgeonName}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t border-[#0C4A4E]/15 dark:border-[#BFE5DF]/15 flex justify-between items-center text-[10px] text-[#6D898A] dark:text-[#93B4B1]">
                  <span>وثيقة معتمدة وموقعة إلكترونياً من المركز الوطني للمعلومات الصحية</span>
                  <span className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                    موثّق عبر نظام هويتي الصحي
                  </span>
                </div>
              </div>

              <div className="p-4 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex items-center justify-end gap-2 bg-[#F1F6F4]/70 dark:bg-[#042426]/60">
                <button onClick={() => setShowPrintModal(false)} className="hw-pill-btn text-xs">
                  إغلاق
                </button>
                <button
                  onClick={() => {
                    window.print();
                    setShowPrintModal(false);
                  }}
                  className="hw-coral-btn text-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>إرسال لأمر الطباعة</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MedicalRecordsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-xs text-[#6D898A]">
          <Loader2 className="w-6 h-6 animate-spin text-[#147A77] ml-2" />
          <span>جاري تحميل السجلات الطبية...</span>
        </div>
      }
    >
      <MedicalRecordsContent />
    </Suspense>
  );
}
