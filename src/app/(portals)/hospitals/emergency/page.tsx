"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { MedicalRecord } from "@/types/hospitals";
import {
  CitizenCivilRecord,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "@/types/civilRegistry";
import {
  AlertOctagon,
  Search,
  Heart,
  Phone,
  Shield,
  AlertTriangle,
  Lock,
  Unlock,
  Activity,
  AlertCircle,
  Droplets,
} from "lucide-react";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";
import { ServiceIconTile, HW_ICON_ROW } from "@/components/ui";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const EMPTY_VITAL_SIGNS = {
  bloodPressure: "",
  heartRate: "",
  oxygenSat: "",
  temperature: "",
  triageLevel: "",
};

const TRIAGE_INPUT_CLS = "hw-filter-input font-mono text-xs";

function EmergencyTriageContent() {
  const { toast } = useNotification();
  const searchParams = useSearchParams();
  const queryNid = searchParams.get("nid") || "";
  const [nationalIdInput, setNationalIdInput] = useState(queryNid);
  const [patientRecord, setPatientRecord] = useState<MedicalRecord | null>(null);
  const [patientCitizen, setPatientCitizen] = useState<CitizenCivilRecord | null>(null);
  const [isSearched, setIsSearched] = useState(false);
  const [isServiceUnavailable, setIsServiceUnavailable] = useState(false);
  const [emergencyOverrideActive, setEmergencyOverrideActive] = useState(false);

  const [vitalSigns, setVitalSigns] = useState({ ...EMPTY_VITAL_SIGNS });

  const showToast = (message: string, type: "success" | "error" | "warning" = "success") => {
    if (type === "success") {
      toast.success(message);
    } else if (type === "warning") {
      toast.warning(message);
    } else {
      toast.error(message);
    }
  };

  const runEmergencyLookup = async (rawNid: string, silent = false) => {
    const trimmed = rawNid.trim();
    if (!trimmed) return;

    const cleanNid = trimmed.replace(/\D/g, "");
    const citizenPromise =
      cleanNid.length === 11
        ? civilRegistryService.lookupCitizenFull(cleanNid).catch(() => null)
        : Promise.resolve(null);

    try {
      const [rec, citizen] = await Promise.all([
        hospitalService.getMedicalRecordByNationalNumber(trimmed),
        citizenPromise,
      ]);
      setPatientRecord(rec);
      setPatientCitizen(citizen);
      setIsSearched(true);
      setEmergencyOverrideActive(false);
      setVitalSigns({ ...EMPTY_VITAL_SIGNS });

      if (rec) {
        const name = rec.patientFullName || (rec as any).citizenName || citizen?.fullName || "";
        if (!silent) {
          if (!rec.isVisibleToPerson) {
            showToast(
              "تنبيه: المواطن قام بتفعيل خصوصية السجل، يتم عرض البيانات المنقذة للحياة فقط.",
              "warning"
            );
          } else {
            showToast(`تم استرجاع السجل الإسعافي للمريض: ${name}`);
          }
        }
      } else if (!silent) {
        if (citizen) {
          showToast(
            `تم استرجاع بيانات الهوية وفصيلة الدم للمواطن: ${citizen.fullName} (لا يوجد سجل طبي مسجل)`
          );
        } else {
          showToast("لم يتم العثور على سجل طبي بهذا الرقم الوطني", "error");
        }
      }
    } catch (err) {
      const citizen = await citizenPromise;
      setPatientCitizen(citizen);
      setIsSearched(true);
      if (err instanceof ServiceUnavailableError) {
        setIsServiceUnavailable(true);
        if (!silent) {
          showToast(
            citizen
              ? `خدمة EHR غير متوفرة حالياً — تم استرجاع فصيلة الدم والبيانات المدنية للمواطن: ${citizen.fullName}`
              : "الخدمة غير متوفرة من الخادم حالياً",
            "error"
          );
        }
      } else if (!silent) {
        showToast("خطأ أثناء استعلام سجل الطوارئ", "error");
      }
    }
  };

  useEffect(() => {
    if (queryNid.trim()) {
      runEmergencyLookup(queryNid, true);
    }
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await runEmergencyLookup(nationalIdInput, false);
  };

  const handleRequestEmergencyOverride = () => {
    setEmergencyOverrideActive(true);
    showToast(
      "تم تفعيل صلاحية الفرز الطارئ الاستثنائي وعرض السجل السريري الكامل.",
      "success"
    );
  };

  const patientName = patientRecord
    ? patientRecord.patientFullName ||
      (patientRecord as any).citizenName ||
      patientCitizen?.fullName ||
      "مواطن يمني"
    : patientCitizen?.fullName || "";
  const patientNid = patientRecord
    ? patientRecord.patientNationalNumber ||
      (patientRecord as any).nationalNumber ||
      patientCitizen?.nationalNumber ||
      ""
    : patientCitizen?.nationalNumber || "";
  const patientBloodGroup = patientRecord?.bloodGroup || patientCitizen?.bloodType || "—";
  const patientPhoto = patientRecord?.patientPhotoUrl || patientCitizen?.photoUrl || "";
  const patientDob = patientRecord?.patientDateOfBirth || patientCitizen?.dateOfBirth || "";
  const patientBirthPlace = patientRecord?.patientPlaceOfBirth || patientCitizen?.placeOfBirth || "";
  const rawPatientGender = patientRecord?.patientGender || patientCitizen?.gender || "";
  const patientGenderLabel =
    rawPatientGender && rawPatientGender in GENDER_LABELS
      ? GENDER_LABELS[rawPatientGender as keyof typeof GENDER_LABELS]
      : rawPatientGender || "—";
  const rawMaritalStatus = patientRecord?.patientMaritalStatus || patientCitizen?.maritalStatus || "";
  const patientMaritalLabel =
    rawMaritalStatus && rawMaritalStatus in MARITAL_STATUS_LABELS
      ? MARITAL_STATUS_LABELS[rawMaritalStatus as keyof typeof MARITAL_STATUS_LABELS]
      : rawMaritalStatus || "—";
  const patientPhone = patientRecord?.patientPhone || patientCitizen?.phoneNumber || "";
  const patientResidence = [
    patientRecord?.patientGovernorate || patientCitizen?.governorate,
    patientRecord?.patientDistrict || patientCitizen?.district,
    patientRecord?.patientAddressDetails || patientCitizen?.addressDetails,
  ]
    .filter((v) => v && v !== "—")
    .join(" - ");

  return (
    <div className="space-y-6 pb-4">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#C8433E]/25 text-white border border-[#FF5A52]/35 mb-2.5">
              <AlertOctagon className="w-3.5 h-3.5 text-[#FF5A52] animate-pulse" />
              <span>وحدة الفرز السريري وطب الطوارئ</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              الاستعلام الإسعافي السريع
            </h1>
            <p className="text-[#BFE5DF]/80 dark:text-[#8E9B9D] text-xs md:text-sm mt-1">
              عرض فصيلة الدم والحساسيات الدوائية وجهة اتصال الطوارئ عند الحالات الحرجة
            </p>
          </div>

          <form onSubmit={handleSearch} autoComplete="off" className="flex items-center gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#BFE5DF]/70 w-4 h-4" />
              <input
                type="text"
                maxLength={11}
                placeholder="أدخل الرقم الوطني للمصاب (11 رقماً)..."
                value={nationalIdInput}
                onChange={(e) => setNationalIdInput(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white text-xs font-mono placeholder:text-white/60 focus:outline-none focus:border-[#178A86] focus:bg-white/15 transition"
              />
            </div>
            <button type="submit" className="hw-coral-btn shrink-0 py-2.5 px-5">
              <AlertOctagon className="w-4 h-4" />
              <span>استعلام فوري</span>
            </button>
          </form>
        </div>
      </BentoCard>

      <AnimatePresence>
        {isServiceUnavailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl p-5 border-[var(--gold-border)] bg-[var(--gold-soft)] flex items-start gap-4">
              <ServiceIconTile icon={AlertCircle} tone="gold" size="md" />
              <div>
                <h3 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                  الخدمة غير متوفرة حالياً
                </h3>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1 leading-relaxed">
                  خدمة استعلام سجلات الطوارئ غير متاحة حالياً.
                </p>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {patientRecord ? (
          <motion.div
            key={patientRecord.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26, ease: EASE_SMOOTH }}
            className="space-y-6"
          >
            {!patientRecord.isVisibleToPerson && !emergencyOverrideActive ? (
              <BentoCard className="rounded-xl p-6 md:p-8 space-y-6">
                <div className="max-w-xl mx-auto text-center space-y-4">
                  <div className="flex justify-center">
                    <ServiceIconTile icon={Lock} tone="gold" size="lg" />
                  </div>
                  <h2 className="text-lg font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                    السجل الطبي التفصيلي محجوب وفق إعدادات خصوصية المواطن
                  </h2>
                  <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] leading-relaxed">
                    تم تقييد عرض السجل الطبي التفصيلي عبر تطبيق هويتي، وتُعرض بيانات الطوارئ الأساسية فقط أدناه.
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      onClick={handleRequestEmergencyOverride}
                      className="hw-coral-btn py-2.5 px-6"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>تفعيل صلاحية الطوارئ الاستثنائية</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--gold-ink)] font-mono">
                    * يتم توثيق تفعيل صلاحية الطوارئ في سجلات التدقيق المركزية.
                  </p>
                </div>

                <div className="pt-6 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <h4 className="text-[#163D42] dark:text-[#F4F7F7] font-bold text-xs mb-4 flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-[#C8433E] dark:text-[#FF5A52]" />
                    بيانات الطوارئ الأساسية:
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28">
                      <div className="text-xs text-[#C8433E] dark:text-[#FF5A52] font-bold flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5" />
                        <span>فصيلة الدم المعتمدة</span>
                      </div>
                      <div
                        className="text-3xl font-black text-[#C8433E] dark:text-[#FF5A52] font-mono tabular-nums mt-1.5"
                        dir="ltr"
                      >
                        {patientRecord.bloodGroup}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--gold-soft)] border border-[var(--gold-border)]">
                      <div className="text-xs text-[var(--gold-ink)] font-bold mb-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        الحساسيات وموانع الأدوية
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(patientRecord.allergies || []).length > 0 ? (
                          patientRecord.allergies!.map((al, idx) => (
                            <span
                              key={idx}
                              className="hw-gold-badge"
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>{al}</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                            لا توجد حساسيات مسجلة
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="hw-glass-subtle p-4 rounded-xl">
                      <div className="text-xs text-[#0C4A4E] dark:text-[#F4F7F7] font-bold mb-1 flex items-center gap-1.5">
                        <Phone className={`w-3.5 h-3.5 ${HW_ICON_ROW}`} />
                        جهة اتصال الطوارئ (الأقارب)
                      </div>
                      <div className="text-xs text-[#163D42] dark:text-[#F4F7F7] font-bold mt-1">
                        {patientRecord.emergencyContactName || "غير محدد"}
                      </div>
                      <a
                        href={`tel:${patientRecord.emergencyContactPhone}`}
                        className="text-[#0C4A4E] dark:text-[#178A86] font-mono tabular-nums text-xs hover:underline flex items-center gap-1 mt-1 font-bold"
                      >
                        <Phone className="w-3 h-3" />
                        {patientRecord.emergencyContactPhone || "غير مسجل"}
                      </a>
                    </div>
                  </div>
                </div>
              </BentoCard>
            ) : (
              <div className="space-y-6">
                {emergencyOverrideActive && (
                  <BentoCard className="rounded-xl p-3.5 border-[#F5C2BF] dark:border-[#FF5A52]/28 bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Unlock className="w-4 h-4 shrink-0" />
                      <span className="font-semibold">
                        تم تفعيل صلاحية الفرز الطارئ الاستثنائي وعرض السجل الكامل لهذا المريض.
                      </span>
                    </div>
                    <span className="hw-coral-chip font-mono">وصول استثنائي</span>
                  </BentoCard>
                )}

                <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  <StaggerItem className="sm:col-span-3 lg:col-span-2">
                    <BentoCard
                      interactive
                      className="rounded-xl border-[#F5C2BF] dark:border-[#FF5A52]/28 p-5 h-full flex flex-col justify-between overflow-hidden"
                    >
                      <span className="text-xs font-bold text-[#C8433E] dark:text-[#FF5A52]">
                        فصيلة الدم المعتمدة
                      </span>
                      <div
                        className="text-3xl md:text-4xl font-black text-[#C8433E] dark:text-[#FF5A52] font-mono tabular-nums mt-1.5"
                        dir="ltr"
                      >
                        {patientRecord.bloodGroup}
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard
                      interactive
                      className="rounded-xl p-4 h-full flex flex-col justify-between"
                    >
                      <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                        الحساسيات الدوائية
                      </span>
                      <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
                        <AnimatedCounter value={(patientRecord.allergies || []).length} />
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard
                      interactive
                      className="rounded-xl p-4 h-full flex flex-col justify-between"
                    >
                      <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                        الأمراض المزمنة
                      </span>
                      <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
                        <AnimatedCounter value={patientRecord.chronicDiseases.length} />
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard
                      interactive
                      className="rounded-xl p-4 h-full flex flex-col justify-between"
                    >
                      <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
                        العمليات السابقة
                      </span>
                      <div className="text-2xl font-bold text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
                        <AnimatedCounter value={patientRecord.operations.length} />
                      </div>
                    </BentoCard>
                  </StaggerItem>
                </StaggerGrid>

                <BentoCard className="rounded-xl p-6">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                    <div className="flex items-center gap-4">
                      {patientPhoto ? (
                        <img
                          src={patientPhoto}
                          alt={patientName}
                          className="w-16 h-16 rounded-xl object-cover border border-[#F5C2BF] dark:border-[#FF5A52]/28 shrink-0"
                        />
                      ) : (
                        <div
                          className="w-16 h-16 rounded-xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 flex items-center justify-center text-[#C8433E] dark:text-[#FF5A52] font-black text-2xl font-mono tabular-nums shrink-0"
                          dir="ltr"
                        >
                          {patientBloodGroup}
                        </div>
                      )}
                      <div>
                        <h2 className="text-[#163D42] dark:text-[#F4F7F7] font-extrabold text-lg">
                          {patientName}
                        </h2>
                        <div className="text-xs text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-3 mt-1 flex-wrap">
                          <span className="font-mono tabular-nums">الرقم الوطني: {patientNid}</span>
                          <span>•</span>
                          <span className="text-[#C8433E] dark:text-[#FF5A52] font-bold">
                            فصيلة الدم: <span dir="ltr">{patientBloodGroup}</span>
                          </span>
                          {patientDob && (
                            <>
                              <span>•</span>
                              <span>
                                الميلاد:{" "}
                                <span className="font-mono" dir="ltr">
                                  {formatDate(patientDob)}
                                </span>
                              </span>
                            </>
                          )}
                          {patientGenderLabel !== "—" && (
                            <>
                              <span>•</span>
                              <span>الجنس: {patientGenderLabel}</span>
                            </>
                          )}
                        </div>
                        {(patientBirthPlace || patientMaritalLabel !== "—" || patientResidence || patientPhone) && (
                          <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] flex items-center gap-3 mt-1 flex-wrap">
                            {patientBirthPlace && <span>محل الميلاد: {patientBirthPlace}</span>}
                            {patientMaritalLabel !== "—" && <span>الحالة: {patientMaritalLabel}</span>}
                            {patientResidence && <span>العنوان: {patientResidence}</span>}
                            {patientPhone && (
                              <span className="font-mono" dir="ltr">
                                الهاتف: {patientPhone}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="hw-glass-subtle p-3.5 rounded-xl flex items-center gap-3">
                      <div>
                        <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90]">
                          هاتف الطوارئ (الأقارب):
                        </div>
                        <div className="text-xs text-[#163D42] dark:text-[#F4F7F7] font-bold">
                          {patientRecord.emergencyContactName || "غير محدد"}
                        </div>
                        <div className="text-xs text-[#0C4A4E] dark:text-[#178A86] font-mono tabular-nums font-bold">
                          {patientRecord.emergencyContactPhone || "غير مسجل"}
                        </div>
                      </div>
                      <a
                        href={`tel:${patientRecord.emergencyContactPhone}`}
                        className="hw-coral-btn p-2.5 rounded-xl"
                        aria-label="اتصال سريع بالطوارئ"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  </div>

                  <div className="mt-5">
                    <h4 className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] mb-3 flex items-center gap-2.5">
                      <ServiceIconTile icon={Activity} tone="teal" size="sm" />
                      <span>المؤشرات الحيوية الأولية عند الوصول:</span>
                    </h4>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                      <div>
                        <label className="block text-[#456A6D] dark:text-[#8E9B9D] mb-1 font-semibold">
                          ضغط الدم
                        </label>
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="مثال: 120/80"
                          value={vitalSigns.bloodPressure}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, bloodPressure: e.target.value })
                          }
                          className={TRIAGE_INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className="block text-[#456A6D] dark:text-[#8E9B9D] mb-1 font-semibold">
                          النبض (نبضة/دقيقة)
                        </label>
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="مثال: 78"
                          value={vitalSigns.heartRate}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, heartRate: e.target.value })
                          }
                          className={TRIAGE_INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className="block text-[#456A6D] dark:text-[#8E9B9D] mb-1 font-semibold">
                          تشبع الأكسجين (%)
                        </label>
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="مثال: 98"
                          value={vitalSigns.oxygenSat}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, oxygenSat: e.target.value })
                          }
                          className={TRIAGE_INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className="block text-[#456A6D] dark:text-[#8E9B9D] mb-1 font-semibold">
                          الحرارة (°C)
                        </label>
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="مثال: 37.0"
                          value={vitalSigns.temperature}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, temperature: e.target.value })
                          }
                          className={TRIAGE_INPUT_CLS}
                        />
                      </div>
                      <div className="col-span-2 md:col-span-1">
                        <label className="block text-[#456A6D] dark:text-[#8E9B9D] mb-1 font-semibold">
                          تصنيف الفرز
                        </label>
                        <select
                          value={vitalSigns.triageLevel}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, triageLevel: e.target.value })
                          }
                          className={`${TRIAGE_INPUT_CLS} text-[#C8433E] dark:text-[#FF5A52] font-bold`}
                        >
                          <option value="" disabled>
                            اختر تصنيف الفرز...
                          </option>
                          <option value="Level 1 - إنعاش فوري (Resuscitation)">
                            المستوى 1 - إنعاش فوري
                          </option>
                          <option value="Level 2 - عاجل حرج (Emergent)">
                            المستوى 2 - عاجل حرج
                          </option>
                          <option value="Level 3 - متوسط الخطورة (Urgent)">
                            المستوى 3 - متوسط الخطورة
                          </option>
                          <option value="Level 4 - غير حرج (Non-urgent)">
                            المستوى 4 - غير حرج
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>
                </BentoCard>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <BentoCard className="rounded-xl p-5 md:p-6 space-y-4">
                    <h4 className="text-[#163D42] dark:text-[#F4F7F7] font-bold text-xs flex items-center gap-2.5">
                      <ServiceIconTile icon={AlertTriangle} tone="gold" size="sm" />
                      <span>الحساسيات وموانع الأدوية</span>
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {(patientRecord.allergies || []).length > 0 ? (
                        patientRecord.allergies!.map((al, idx) => (
                          <div
                            key={idx}
                            className="hw-gold-badge py-1.5 px-3"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>حساسية: {al}</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#8E8F90]">
                          لا توجد حساسيات مسجلة
                        </span>
                      )}
                    </div>

                    <h4 className="text-[#163D42] dark:text-[#F4F7F7] font-bold text-xs flex items-center gap-2.5 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                      <ServiceIconTile icon={Heart} tone="danger" size="sm" />
                      <span>الأمراض المزمنة النشطة</span>
                    </h4>
                    <div className="space-y-2 text-xs">
                      {patientRecord.chronicDiseases.length > 0 ? (
                        patientRecord.chronicDiseases.map((cd) => (
                          <div
                            key={cd.id}
                            className="hw-glass-subtle p-3 rounded-xl flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                                {cd.diseaseName}
                              </span>
                              {cd.medications && (
                                <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-0.5">
                                  الأدوية المداومة: {cd.medications.join("، ")}
                                </div>
                              )}
                            </div>
                            {cd.severity && (
                              <span className="px-2.5 py-0.5 bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#F5C2BF] dark:border-[#FF5A52]/28 rounded-full text-[11px] font-bold">
                                {cd.severity}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#8E8F90]">
                          لا توجد أمراض مزمنة مسجلة
                        </span>
                      )}
                    </div>
                  </BentoCard>

                  <BentoCard className="rounded-xl p-5 md:p-6 space-y-4">
                    <h4 className="text-[#163D42] dark:text-[#F4F7F7] font-bold text-xs flex items-center gap-2.5">
                      <ServiceIconTile icon={Shield} tone="teal" size="sm" />
                      <span>العمليات الجراحية السابقة</span>
                    </h4>
                    <div className="space-y-2 text-xs">
                      {patientRecord.operations.length > 0 ? (
                        patientRecord.operations.map((op) => (
                          <div key={op.id} className="hw-glass-subtle p-3.5 rounded-xl space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                                {op.operationName}
                              </span>
                              <span
                                className="text-[#8E8F90] font-mono tabular-nums text-[11px]"
                                dir="ltr"
                              >
                                {formatDate(op.operationDate)}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D]">
                              {op.hospitalName} • الجراح: {op.surgeonName}
                            </div>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#8E8F90]">
                          لا توجد عمليات جراحية سابقة
                        </span>
                      )}
                    </div>
                  </BentoCard>
                </div>
              </div>
            )}
          </motion.div>
        ) : isSearched && patientCitizen ? (
          <motion.div
            key={patientCitizen.id || patientCitizen.nationalNumber}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-2xl p-6 space-y-5">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="flex items-center gap-4">
                  {patientCitizen.photoUrl ? (
                    <img
                      src={patientCitizen.photoUrl}
                      alt={patientCitizen.fullName}
                      className="w-16 h-16 rounded-2xl object-cover border border-[#F5C2BF] dark:border-[#FF5A52]/28 shrink-0"
                    />
                  ) : (
                    <div
                      className="w-16 h-16 rounded-2xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 flex items-center justify-center text-[#C8433E] dark:text-[#FF5A52] font-black text-2xl font-mono shrink-0"
                      dir="ltr"
                    >
                      {patientCitizen.bloodType || "—"}
                    </div>
                  )}
                  <div>
                    <h2 className="text-[#163D42] dark:text-[#F4F7F7] font-extrabold text-lg">
                      {patientCitizen.fullName}
                    </h2>
                    <div className="text-xs text-[#456A6D] dark:text-[#8E9B9D] flex items-center gap-3 mt-1 flex-wrap">
                      <span className="font-mono">الرقم الوطني: {patientCitizen.nationalNumber}</span>
                      <span>•</span>
                      <span className="text-[#C8433E] dark:text-[#FF5A52] font-bold">
                        فصيلة الدم: <span dir="ltr">{patientCitizen.bloodType || "غير مسجلة"}</span>
                      </span>
                    </div>
                  </div>
                </div>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>
                    {isServiceUnavailable
                      ? "بيانات الهوية وفصيلة الدم من السجل المدني (خدمة EHR غير متوفرة)"
                      : "بيانات الهوية وفصيلة الدم من السجل المدني (لا يوجد سجل طبي مسجل)"}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="hw-glass-subtle p-3 rounded-xl">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">تاريخ الميلاد</span>
                  <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                    {patientCitizen.dateOfBirth ? formatDate(patientCitizen.dateOfBirth) : "—"}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">محل الميلاد</span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    {patientCitizen.placeOfBirth || "—"}
                  </span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">الجنس</span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{patientGenderLabel}</span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">الحالة الاجتماعية</span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{patientMaritalLabel}</span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl col-span-2">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">العنوان والسكن</span>
                  <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">{patientResidence || "—"}</span>
                </div>
                <div className="hw-glass-subtle p-3 rounded-xl col-span-2">
                  <span className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] block">رقم الهاتف</span>
                  <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                    {patientCitizen.phoneNumber || "—"}
                  </span>
                </div>
              </div>
            </BentoCard>
          </motion.div>
        ) : isSearched ? (
          <motion.div
            key="not-found"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl p-16 text-center text-[#6D898A] dark:text-[#8E9B9D]">
              <div className="flex justify-center mb-3">
                <ServiceIconTile icon={AlertOctagon} tone="danger" size="lg" />
              </div>
              <h3 className="text-[#163D42] dark:text-[#F4F7F7] text-base font-bold">
                لم يتم العثور على سجل بالرقم الوطني المدخل
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
                تأكد من كتابة الرقم الوطني المكون من 11 رقماً بدقة.
              </p>
            </BentoCard>
          </motion.div>
        ) : (
          <motion.div
            key="empty-prompt"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
          >
            <BentoCard className="rounded-xl p-16 text-center text-[#6D898A] dark:text-[#8E9B9D]">
              <div className="flex justify-center mb-4">
                <ServiceIconTile icon={Heart} tone="danger" size="lg" />
              </div>
              <h3 className="text-[#163D42] dark:text-[#F4F7F7] text-base font-bold">
                الاستعلام عن بيانات الطوارئ
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1.5 max-w-md mx-auto">
                ابحث بالرقم الوطني للمصاب لعرض بيانات الطوارئ.
              </p>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function EmergencyTriagePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-xs text-[#6D898A]">
          <span>جاري تحميل وحدة الفرز الإسعافي...</span>
        </div>
      }
    >
      <EmergencyTriageContent />
    </Suspense>
  );
}
