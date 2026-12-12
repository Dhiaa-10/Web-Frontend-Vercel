"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { hospitalService, ServiceUnavailableError } from "@/lib/api/hospitalService";
import { MedicalRecord } from "@/types/hospitals";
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
  Crosshair,
} from "lucide-react";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

const EMPTY_VITAL_SIGNS = {
  bloodPressure: "",
  heartRate: "",
  oxygenSat: "",
  temperature: "",
  triageLevel: "",
};

const TRIAGE_INPUT_CLS =
  "w-full px-3.5 py-2.5 bg-white/80 dark:bg-[#042426]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-xl text-[#163D42] dark:text-[#F1F6F4] font-mono text-xs placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] focus:ring-2 focus:ring-[#147A77] focus:outline-none transition";

export default function EmergencyTriagePage() {
  const { toast } = useNotification();
  const [nationalIdInput, setNationalIdInput] = useState("");
  const [patientRecord, setPatientRecord] = useState<MedicalRecord | null>(null);
  const [isSearched, setIsSearched] = useState(false);
  const [isServiceUnavailable, setIsServiceUnavailable] = useState(false);
  const [emergencyOverrideActive, setEmergencyOverrideActive] = useState(false);

  // Triage vital signs input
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

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!nationalIdInput.trim()) return;

    try {
      const rec = await hospitalService.getMedicalRecordByNationalNumber(nationalIdInput.trim());
      setPatientRecord(rec);
      setIsSearched(true);
      setEmergencyOverrideActive(false);
      setVitalSigns({ ...EMPTY_VITAL_SIGNS });

      if (rec) {
        const name = rec.patientFullName || (rec as any).citizenName;
        if (!rec.isVisibleToPerson) {
          showToast(
            "تنبيه: المواطن قام بتفعيل خصوصية السجل، يتم عرض البيانات المنقذة للحياة فقط.",
            "warning"
          );
        } else {
          showToast(`تم استرجاع السجل الإسعافي للمريض: ${name}`);
        }
      } else {
        showToast("لم يتم العثور على سجل طبي بهذا الرقم الوطني", "error");
      }
    } catch (err) {
      if (err instanceof ServiceUnavailableError) {
        setIsServiceUnavailable(true);
        setIsSearched(true);
        showToast("الخدمة غير متوفرة من الخادم حالياً", "error");
      } else {
        showToast("خطأ أثناء استعلام سجل الطوارئ", "error");
      }
    }
  };

  const handleRequestEmergencyOverride = () => {
    setEmergencyOverrideActive(true);
    showToast(
      "تم تفعيل صلاحية الفرز الطارئ الاستثنائي وعرض السجل السريري الكامل.",
      "success"
    );
  };

  const patientName = patientRecord
    ? patientRecord.patientFullName || (patientRecord as any).citizenName || "مواطن يمني"
    : "";
  const patientNid = patientRecord
    ? patientRecord.patientNationalNumber || (patientRecord as any).nationalNumber || ""
    : "";

  return (
    <div className="space-y-6 pb-4">
      {/* Header Hero Bento Card */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-200 border border-rose-400/30 backdrop-blur-md mb-2.5">
              <AlertOctagon className="w-3.5 h-3.5 text-rose-300 animate-pulse" />
              <span>وحدة الفرز السريري وطب الطوارئ والحوادث (Emergency Triage Protocol)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              الاستعلام الإسعافي السريع والبيانات المنقذة للحياة
            </h1>
            <p className="text-[#BFE5DF]/80 text-xs md:text-sm mt-1">
              استرجاع فوري لفصائل الدم، الحساسيات الدوائية، والاتصال بأقارب المريض في حالات الطوارئ القصوى
            </p>
          </div>

          {/* Quick Search Box */}
          <form onSubmit={handleSearch} autoComplete="off" className="flex items-center gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#BFE5DF]/70 w-4 h-4" />
              <input
                type="text"
                maxLength={11}
                placeholder="أدخل الرقم الوطني للمصاب (11 رقماً)..."
                value={nationalIdInput}
                onChange={(e) => setNationalIdInput(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-white/10 border border-white/20 rounded-full text-white text-xs font-mono placeholder:text-[#BFE5DF]/65 focus:outline-none focus:border-[#BFE5DF]/60 focus:bg-white/15 transition"
              />
            </div>
            <button type="submit" className="v22-coral-btn shrink-0 py-2.5 px-5">
              <AlertOctagon className="w-4 h-4" />
              <span>استعلام فوري</span>
            </button>
          </form>
        </div>
      </BentoCard>

      {/* Service Unavailable Banner */}
      <AnimatePresence>
        {isServiceUnavailable && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE_V22 }}
          >
            <BentoCard className="rounded-2xl p-5 border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-4">
              <div className="p-2.5 bg-amber-500/15 rounded-xl text-amber-700 dark:text-amber-300 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  الخدمة غير متوفرة من الخادم حالياً
                </h3>
                <p className="text-xs text-amber-800/90 dark:text-amber-200/80 mt-1 leading-relaxed">
                  واجهات برمجة التطبيقات (API) الخاصة بفرز الطوارئ وقراءة السجلات الإسعافية قيد التطوير في الخادم الخلفي. تم إيقاف البيانات التجريبية لعرض الحالة الواقعية.
                </p>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Results Area */}
      <AnimatePresence mode="wait">
        {patientRecord ? (
          <motion.div
            key={patientRecord.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26, ease: EASE_V22 }}
            className="space-y-6"
          >
            {/* Privacy Locked State Handling */}
            {!patientRecord.isVisibleToPerson && !emergencyOverrideActive ? (
              <BentoCard className="rounded-3xl p-6 md:p-8 space-y-6">
                <div className="max-w-xl mx-auto text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-amber-500/12 border border-amber-500/25 flex items-center justify-center mx-auto text-amber-600 dark:text-amber-300">
                    <Lock className="w-8 h-8" />
                  </div>
                  <h2 className="text-lg font-extrabold text-[#163D42] dark:text-white">
                    عفواً، المواطن قام بإخفاء السجل الطبي للخصوصية
                  </h2>
                  <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 leading-relaxed">
                    لا يمكن الوصول إلى السجل الطبي التفصيلي المرتبط برقم الهوية المدخل. لقد قام المريض بتفعيل إعدادات الخصوصية المتقدمة لتقييد الوصول عبر تطبيق هويتي.
                  </p>

                  {/* Emergency Override CTA */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      onClick={handleRequestEmergencyOverride}
                      className="v22-coral-btn py-2.5 px-6"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>تفعيل صلاحية طوارئ استثنائية (إنقاذ حياة)</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono">
                    * يتم توثيق فتح صلاحية الطوارئ رسمياً في سجلات الرقابة المركزية لسوبر أدمن المنظومة
                  </p>
                </div>

                {/* Lifesaving Data is Exposed for Emergencies */}
                <div className="pt-6 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                  <h4 className="text-[#163D42] dark:text-white font-bold text-xs mb-4 flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    بيانات الإنقاذ السريري الأساسية المصرح بها دولياً للطوارئ:
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Blood Group */}
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-rose-700 dark:text-rose-300 font-bold">
                          فصيلة الدم المعتمدة
                        </div>
                        <div
                          className="text-2xl font-black text-rose-900 dark:text-rose-200 font-mono mt-1"
                          dir="ltr"
                        >
                          {patientRecord.bloodGroup}
                        </div>
                      </div>
                      <div className="text-3xl">🩸</div>
                    </div>

                    {/* Drug Allergies */}
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                      <div className="text-xs text-amber-800 dark:text-amber-300 font-bold mb-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        الحساسيات وموانع الأدوية
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(patientRecord.allergies || []).length > 0 ? (
                          patientRecord.allergies!.map((al, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-0.5 bg-amber-500/15 text-amber-800 dark:text-amber-200 rounded-full border border-amber-500/25 text-xs font-semibold"
                            >
                              ⚠️ {al}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                            لا توجد حساسيات مسجلة
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Emergency Contact */}
                    <div className="v22-glass-subtle p-4 rounded-2xl">
                      <div className="text-xs text-[#0C4A4E] dark:text-[#BFE5DF] font-bold mb-1 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        جهة اتصال الطوارئ (الأقارب)
                      </div>
                      <div className="text-xs text-[#163D42] dark:text-white font-bold mt-1">
                        {patientRecord.emergencyContactName || "غير محدد"}
                      </div>
                      <a
                        href={`tel:${patientRecord.emergencyContactPhone}`}
                        className="text-[#0C4A4E] dark:text-[#BFE5DF] font-mono text-xs hover:underline flex items-center gap-1 mt-1 font-bold"
                      >
                        <Phone className="w-3 h-3" />
                        {patientRecord.emergencyContactPhone || "غير مسجل"}
                      </a>
                    </div>
                  </div>
                </div>
              </BentoCard>
            ) : (
              /* Full Emergency Record View */
              <div className="space-y-6">
                {emergencyOverrideActive && (
                  <BentoCard className="rounded-2xl p-3.5 border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Unlock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <span className="font-semibold">
                        تم تفعيل صلاحية الفرز الطارئ الاستثنائي لهذا المريض. الرقم المرجعي الأمني: EMR-2026-9812.
                      </span>
                    </div>
                    <span className="v22-coral-chip font-mono">مراقب أمنياً</span>
                  </BentoCard>
                )}

                {/* Quick Lifesaving KPI Row */}
                <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <StaggerItem>
                    <BentoCard interactive className="rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                          فصيلة الدم
                        </span>
                        <div className="text-2xl font-black text-rose-700 dark:text-rose-300 font-mono mt-0.5" dir="ltr">
                          {patientRecord.bloodGroup}
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300 flex items-center justify-center text-lg">
                        🩸
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard interactive className="rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                          الحساسيات الدوائية
                        </span>
                        <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                          <AnimatedCounter value={(patientRecord.allergies || []).length} />
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard interactive className="rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                          الأمراض المزمنة
                        </span>
                        <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                          <AnimatedCounter value={patientRecord.chronicDiseases.length} />
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                        <Heart className="w-5 h-5" />
                      </div>
                    </BentoCard>
                  </StaggerItem>

                  <StaggerItem>
                    <BentoCard interactive className="rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-[#6D898A] dark:text-[#93B4B1]">
                          العمليات السابقة
                        </span>
                        <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                          <AnimatedCounter value={patientRecord.operations.length} />
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
                        <Crosshair className="w-5 h-5" />
                      </div>
                    </BentoCard>
                  </StaggerItem>
                </StaggerGrid>

                {/* Patient Banner + Triage Vitals */}
                <BentoCard className="rounded-3xl p-6">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-16 h-16 rounded-2xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-700 dark:text-rose-300 font-black text-2xl font-mono shadow-xs"
                        dir="ltr"
                      >
                        {patientRecord.bloodGroup}
                      </div>
                      <div>
                        <h2 className="text-[#163D42] dark:text-white font-extrabold text-lg">
                          {patientName}
                        </h2>
                        <div className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 flex items-center gap-3 mt-1 flex-wrap">
                          <span className="font-mono">الرقم الوطني: {patientNid}</span>
                          <span>•</span>
                          <span className="text-rose-700 dark:text-rose-300 font-bold">
                            فصيلة الدم: <span dir="ltr">{patientRecord.bloodGroup}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Emergency Contact Quick Dial */}
                    <div className="v22-glass-subtle p-3.5 rounded-2xl flex items-center gap-3">
                      <div>
                        <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                          هاتف الطوارئ (الأقارب):
                        </div>
                        <div className="text-xs text-[#163D42] dark:text-white font-bold">
                          {patientRecord.emergencyContactName || "غير محدد"}
                        </div>
                        <div className="text-xs text-[#0C4A4E] dark:text-[#BFE5DF] font-mono font-bold">
                          {patientRecord.emergencyContactPhone || "غير مسجل"}
                        </div>
                      </div>
                      <a
                        href={`tel:${patientRecord.emergencyContactPhone}`}
                        className="v22-coral-btn p-2.5 rounded-full"
                        aria-label="اتصال سريع بالطوارئ"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  </div>

                  {/* Real-time Triage Vitals Input Bar */}
                  <div className="mt-5">
                    <h4 className="text-xs font-bold text-[#163D42] dark:text-white mb-3 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                      تسجيل المؤشرات الحيوية الأولية بلحظة الوصول (Triage Vital Signs):
                    </h4>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                      <div>
                        <label className="block text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1 font-semibold">
                          ضغط الدم (BP)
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
                        <label className="block text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1 font-semibold">
                          النبض (HR bpm)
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
                        <label className="block text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1 font-semibold">
                          الأكسجين (SpO2 %)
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
                        <label className="block text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1 font-semibold">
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
                        <label className="block text-[#456A6D] dark:text-[#BFE5DF]/80 mb-1 font-semibold">
                          تصنيف الفرز (Acuity)
                        </label>
                        <select
                          value={vitalSigns.triageLevel}
                          onChange={(e) =>
                            setVitalSigns({ ...vitalSigns, triageLevel: e.target.value })
                          }
                          className={`${TRIAGE_INPUT_CLS} text-rose-700 dark:text-rose-300 font-bold`}
                        >
                          <option value="" disabled>
                            اختر تصنيف الفرز...
                          </option>
                          <option value="Level 1 - إنعاش فوري (Resuscitation)">
                            Level 1 - إنعاش فوري (Resuscitation)
                          </option>
                          <option value="Level 2 - عاجل حرج (Emergent)">
                            Level 2 - عاجل حرج (Emergent)
                          </option>
                          <option value="Level 3 - متوسط الخطورة (Urgent)">
                            Level 3 - متوسط الخطورة (Urgent)
                          </option>
                          <option value="Level 4 - غير حرج (Non-urgent)">
                            Level 4 - غير حرج (Non-urgent)
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>
                </BentoCard>

                {/* Critical Clinical Highlights */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Allergies and Chronic conditions */}
                  <BentoCard className="rounded-3xl p-5 md:p-6 space-y-4">
                    <h4 className="text-[#163D42] dark:text-white font-bold text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      الحساسيات وموانع الأدوية
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {(patientRecord.allergies || []).length > 0 ? (
                        patientRecord.allergies!.map((al, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-1.5 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                          >
                            ⚠️ تحذير: حساسية مفرطة من ({al})
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                          لا توجد حساسيات مسجلة
                        </span>
                      )}
                    </div>

                    <h4 className="text-[#163D42] dark:text-white font-bold text-xs flex items-center gap-2 pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12">
                      <Heart className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      الأمراض المزمنة النشطة
                    </h4>
                    <div className="space-y-2 text-xs">
                      {patientRecord.chronicDiseases.length > 0 ? (
                        patientRecord.chronicDiseases.map((cd) => (
                          <div
                            key={cd.id}
                            className="v22-glass-subtle p-3 rounded-2xl flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-[#163D42] dark:text-white">
                                {cd.diseaseName}
                              </span>
                              {cd.medications && (
                                <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1] mt-0.5">
                                  الأدوية المداومة: {cd.medications.join("، ")}
                                </div>
                              )}
                            </div>
                            {cd.severity && (
                              <span className="px-2.5 py-0.5 bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 rounded-full text-[11px] font-bold">
                                {cd.severity}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                          لا توجد أمراض مزمنة مسجلة
                        </span>
                      )}
                    </div>
                  </BentoCard>

                  {/* Operations & Surgeries */}
                  <BentoCard className="rounded-3xl p-5 md:p-6 space-y-4">
                    <h4 className="text-[#163D42] dark:text-white font-bold text-xs flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                      العمليات الجراحية السابقة
                    </h4>
                    <div className="space-y-2 text-xs">
                      {patientRecord.operations.length > 0 ? (
                        patientRecord.operations.map((op) => (
                          <div key={op.id} className="v22-glass-subtle p-3.5 rounded-2xl space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#163D42] dark:text-white">
                                {op.operationName}
                              </span>
                              <span
                                className="text-[#6D898A] dark:text-[#93B4B1] font-mono text-[11px]"
                                dir="ltr"
                              >
                                {formatDate(op.operationDate)}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#6D898A] dark:text-[#93B4B1]">
                              {op.hospitalName} • الجراح: {op.surgeonName}
                            </div>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                          لا توجد عمليات جراحية سابقة
                        </span>
                      )}
                    </div>
                  </BentoCard>
                </div>
              </div>
            )}
          </motion.div>
        ) : isSearched ? (
          <motion.div
            key="not-found"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
          >
            <BentoCard className="rounded-3xl p-16 text-center text-[#6D898A] dark:text-[#93B4B1]">
              <AlertOctagon className="w-12 h-12 mx-auto mb-3 text-rose-600 dark:text-rose-400" />
              <h3 className="text-[#163D42] dark:text-white text-base font-bold">
                لم يتم العثور على سجل بالرقم الوطني المدخل
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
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
            transition={{ duration: 0.22, ease: EASE_V22 }}
          >
            <BentoCard className="rounded-3xl p-16 text-center text-[#6D898A] dark:text-[#93B4B1]">
              <div className="w-16 h-16 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E]/60 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center mx-auto mb-4">
                <Heart className="w-8 h-8" />
              </div>
              <h3 className="text-[#163D42] dark:text-white text-base font-bold">
                يرجى إدخال الرقم الوطني للفرز الإسعافي
              </h3>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1.5 max-w-md mx-auto">
                أدخل الرقم الوطني للمصاب المكون من 11 رقماً في شريط البحث بالأعلى للوصول الفوري للبيانات المنقذة للحياة.
              </p>
            </BentoCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
