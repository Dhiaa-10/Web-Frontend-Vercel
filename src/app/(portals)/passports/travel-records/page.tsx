"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Plane,
  QrCode,
  Search,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  RefreshCw,
  Compass,
  User,
  X,
} from "lucide-react";
import { passportsService } from "@/lib/api/passportsService";
import {
  PassportRecord,
  TravelRecord,
  TravelMovementType,
  BorderPortType,
} from "@/types/passports";
import { useAuth } from "@/context/AuthContext";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

export default function TravelRecordsAndPortsPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [records, setRecords] = useState<TravelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [movementFilter, setMovementFilter] = useState("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  // Available live passports for quick selection
  const [availablePassports, setAvailablePassports] = useState<PassportRecord[]>([]);

  // Scanner & Active Traveler state
  const [scannedPassportNumber, setScannedPassportNumber] = useState("");
  const [activePassport, setActivePassport] = useState<PassportRecord | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  // Travel Form state
  const [movementType, setMovementType] = useState<TravelMovementType | "">("");
  const [selectedPort, setSelectedPort] = useState("");
  const [portType, setPortType] = useState<BorderPortType>("Airport");
  const [country, setCountry] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [securityNotes, setSecurityNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [movementAlert, setMovementAlert] = useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  const branchId = user?.branchId || "";

  useEffect(() => {
    initData();
  }, []);

  const initData = async () => {
    setLoading(true);
    try {
      const [passportsList, travelRes] = await Promise.all([
        passportsService.getPassports(),
        passportsService.getTravelRecords({
          search,
          movementType: movementFilter === "all" ? undefined : movementFilter,
        }),
      ]);
      setAvailablePassports(passportsList);
      setRecords(travelRes.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadTravelRecords = async () => {
    setLoading(true);
    try {
      const res = await passportsService.getTravelRecords({
        search,
        movementType: movementFilter === "all" ? undefined : movementFilter,
        isFlagged: flaggedOnly ? true : undefined,
      });
      setRecords(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleScanPassport = async (passNum: string) => {
    if (!passNum.trim()) return;
    setIsScanning(true);
    setScanMessage("جاري فحص قاعدة البيانات والشريحة الإلكترونية...");
    try {
      const p = await passportsService.getPassportByNumber(passNum.trim());
      if (p) {
        setActivePassport(p);
        setScanMessage(null);
      } else {
        // Try searching history by national number
        const history = await passportsService.getPassportHistory(passNum.trim());
        if (history.length > 0) {
          setActivePassport(history[0]);
          setScanMessage(null);
        } else {
          setActivePassport(null);
          setScanMessage("لم يتم العثور على جواز سفر مطابق في قاعدة البيانات الحية.");
        }
      }
    } catch (err) {
      setActivePassport(null);
      setScanMessage("فشل قراءة بيانات الجواز من الخادم.");
    } finally {
      setIsScanning(false);
    }
  };

  const resetMovementForm = () => {
    setMovementType("");
    setSelectedPort("");
    setCountry("");
    setFlightNumber("");
    setSecurityNotes("");
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePassport) return;
    if (!movementType || !selectedPort || !country) {
      setMovementAlert({
        type: "danger",
        text: "يرجى اختيار نوع الحركة والمنفذ الحدودي والدولة قبل الاعتماد.",
      });
      return;
    }
    if (!branchId) {
      setMovementAlert({
        type: "danger",
        text: "لم يتم تحديد فرع الجوازات في الجلسة الحالية. يرجى إعادة تسجيل الدخول.",
      });
      return;
    }

    setSubmitting(true);
    setMovementAlert(null);

    try {
      const todayDate = formatDate(new Date());
      await passportsService.addTravelRecord({
        passportNumber: activePassport.passportNumber,
        issuingBranchId: branchId,
        country: country,
        entryDate: todayDate,
        exitDate: movementType === "Exit" ? todayDate : null,
      });

      setMovementAlert({
        type: "success",
        text: `تم تسجيل حركة ال${
          movementType === "Entry" ? "دخول" : "مغادرة"
        } للجواز رقم ${activePassport.passportNumber} بنجاح عبر ${selectedPort}.`,
      });

      resetMovementForm();

      // Refresh records list
      await loadTravelRecords();
    } catch (err: any) {
      console.error(err);
      setMovementAlert({
        type: "danger",
        text: err?.message || "حدث خطأ أثناء تسجيل حركة العبور في الخادم.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const entryCount = records.filter((r) => r.movementType === "Entry").length;
  const exitCount = records.filter((r) => r.movementType === "Exit").length;
  const flaggedCount = records.filter((r) => r.isFlagged).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Glass Header */}
      <BentoCard className="p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/25 text-xs font-bold text-amber-800 dark:text-amber-300 mb-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            <span>نظام الرقابة بالمنافذ الحدودية والجوازات - صلاحيات ضابط المنفذ (مستوى 3)</span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-white">
            سجلات السفر والمنافذ البرية والجوية
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
            التحقق من صلاحية الجواز، كشف قوائم المنع من السفر لحظياً، وتسجيل حركات الدخول والمغادرة
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={loadTravelRecords}
            disabled={loading}
            className="v22-pill-btn text-xs"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#147A77] dark:text-[#BFE5DF]" : ""}`} />
            <span>تحديث السجل</span>
          </button>
        </div>
      </BentoCard>

      {/* KPI Bento Strip */}
      <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                إجمالي حركات العبور
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                <AnimatedCounter value={records.length} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
              <Compass className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                حركات القدوم (دخول)
              </span>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300 mt-0.5">
                <AnimatedCounter value={entryCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                حركات المغادرة (خروج)
              </span>
              <div className="text-2xl font-black text-[#EA580C] dark:text-orange-300 mt-0.5">
                <AnimatedCounter value={exitCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-orange-500/12 text-[#EA580C] dark:text-orange-300">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                تنبيهات أمنية مرصودة
              </span>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-300 mt-0.5">
                <AnimatedCounter value={flaggedCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Movement Result Banner */}
      <AnimatePresence>
        {movementAlert && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className={`p-4 rounded-2xl border text-xs flex items-center justify-between backdrop-blur-md ${
              movementAlert.type === "success"
                ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                : "bg-rose-500/15 border-rose-500/35 text-rose-950 dark:text-rose-200 font-bold"
            }`}
          >
            <div className="flex items-center gap-3">
              {movementAlert.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 animate-bounce" />
              )}
              <span>{movementAlert.text}</span>
            </div>
            <button
              onClick={() => setMovementAlert(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scanner & Traveler Profile Section (Bento Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Scanner Card (4 cols) */}
        <BentoCard className="lg:col-span-4 rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3">
              <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                <span>ماسح الجوازات الإلكتروني</span>
              </h3>
              <span className="text-[10px] bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/20 px-2.5 py-0.5 rounded-full font-bold">
                e-MRZ / QR
              </span>
            </div>

            {/* Live Passports Selector */}
            <div>
              <label className="text-[11px] font-bold text-[#456A6D] dark:text-[#BFE5DF]/80 block mb-1.5">
                الجوازات النشطة المسجلة بالنظام (اختيار سريع):
              </label>
              <div className="grid grid-cols-1 gap-1.5 text-xs max-h-40 overflow-y-auto pr-1">
                {availablePassports.length === 0 ? (
                  <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/60 p-2">
                    لا توجد جوازات مسجلة حالياً.
                  </p>
                ) : (
                  availablePassports.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setScannedPassportNumber(p.passportNumber);
                        handleScanPassport(p.passportNumber);
                      }}
                      className={`p-2.5 rounded-2xl text-right border transition-all cursor-pointer ${
                        scannedPassportNumber === p.passportNumber
                          ? "border-[#0C4A4E] dark:border-[#BFE5DF] bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#163D42] dark:text-white font-bold"
                          : "border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 hover:bg-[#E6F1EE]/60 dark:hover:bg-[#0C4A4E]/30 text-[#163D42] dark:text-[#BFE5DF]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate max-w-[170px]">{p.fullName}</span>
                        <span className="font-mono text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                          {p.passportNumber}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Manual Passport Number Search */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                أو إدخال رقم الجواز أو الرقم الوطني يدوياً:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  value={scannedPassportNumber}
                  onChange={(e) => setScannedPassportNumber(e.target.value)}
                  placeholder="مثال: 05001000001 أو 01011135650"
                  className="w-full px-3.5 py-2 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-full text-xs font-mono font-bold focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => handleScanPassport(scannedPassportNumber)}
                  className="v22-pill-btn is-active !px-4 text-xs"
                >
                  فحص
                </button>
              </div>
            </div>

            {scanMessage && (
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                {scanMessage}
              </p>
            )}

            {/* Scanner Visual Frame */}
            <div className="v22-glass-subtle border-2 border-dashed border-[#0C4A4E]/20 dark:border-[#BFE5DF]/25 rounded-2xl p-6 text-center flex flex-col items-center justify-center relative overflow-hidden group">
              {isScanning ? (
                <div className="py-4 space-y-2">
                  <div className="w-12 h-12 border-4 border-[#147A77] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-[#0C4A4E] dark:text-[#BFE5DF] font-bold animate-pulse">
                    جاري المسح وفحص القوائم...
                  </p>
                </div>
              ) : (
                <>
                  <Camera className="w-8 h-8 text-[#6D898A] dark:text-[#BFE5DF]/65 mb-2 group-hover:text-[#147A77] dark:group-hover:text-[#BFE5DF] transition-colors" />
                  <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75">
                    ضع جواز السفر أو رمز الاستجابة السريعة أمام القارئ
                  </p>
                  <button
                    type="button"
                    onClick={() => handleScanPassport(scannedPassportNumber)}
                    className="v22-pill-btn mt-3 !px-4 !py-1.5 text-xs"
                  >
                    إعادة المسح الضوئي
                  </button>
                </>
              )}
            </div>
          </div>
        </BentoCard>

        {/* Citizen Traveler Data Card (8 cols) */}
        <BentoCard className="lg:col-span-8 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            {/* Header & Watchlist Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-4 mb-5">
              <div>
                <h3 className="text-base font-bold text-[#163D42] dark:text-white">
                  بيانات المسافر وصلاحية وثيقة السفر
                </h3>
                <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70">
                  الفحص الأمني الموحد وقاعدة بيانات الهجرة والجوازات
                </p>
              </div>

              {activePassport ? (
                activePassport.isWatchlistBanned ? (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35 animate-pulse text-xs font-black">
                    <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>ممنوع من السفر - مطلوب قضائياً</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 text-xs font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>آمن للسفر (سجل سليم)</span>
                  </div>
                )
              ) : null}
            </div>

            {activePassport ? (
              <div className="space-y-5">
                {activePassport.isWatchlistBanned && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">تنبيه أمني عاجل صادر من الجهات القضائية المختصة:</div>
                      <div className="mt-0.5">{activePassport.watchlistReason}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {/* Photo */}
                  <div className="w-28 h-36 rounded-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 overflow-hidden bg-[#F1F6F4] dark:bg-[#07383B] shrink-0 shadow-sm relative flex items-center justify-center">
                    {activePassport.photoUrl ? (
                      <img
                        src={activePassport.photoUrl}
                        alt={activePassport.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-[#6D898A] dark:text-[#BFE5DF]/60 gap-1 p-2 text-center">
                        <User className="w-8 h-8 opacity-50" />
                        <span className="text-[10px]">صورة رسمية</span>
                      </div>
                    )}
                  </div>

                  {/* Grid details */}
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        الاسم الرباعي للمسافر:
                      </span>
                      <p className="font-bold text-[#163D42] dark:text-white text-sm mt-0.5">
                        {activePassport.fullName}
                      </p>
                    </div>

                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        رقم جواز السفر:
                      </span>
                      <p className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] font-mono text-sm mt-0.5">
                        {activePassport.passportNumber}
                      </p>
                    </div>

                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        الرقم الوطني:
                      </span>
                      <p className="font-bold text-[#163D42] dark:text-white font-mono mt-0.5">
                        {activePassport.nationalNumber}
                      </p>
                    </div>

                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        تاريخ الانتهاء:
                      </span>
                      <p className="font-bold text-[#163D42] dark:text-white font-mono mt-0.5">
                        <span dir="ltr">{formatDate(activePassport.expiryDate)}</span>
                      </p>
                    </div>

                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        جهة الإصدار:
                      </span>
                      <p className="font-bold text-[#163D42] dark:text-white mt-0.5">
                        {activePassport.issuingBranchName}
                      </p>
                    </div>

                    <div className="v22-glass-subtle p-3.5 rounded-2xl">
                      <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 text-[10px]">
                        نوع الجواز:
                      </span>
                      <p className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mt-0.5">
                        {activePassport.passportTypeLabel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/65">
                قم بمسح الجواز أو اختيار مسافر لعرض ملفه الأمني.
              </div>
            )}
          </div>
        </BentoCard>
      </div>

      {/* Movement Recording Form */}
      <BentoCard className="rounded-3xl p-6">
        <div className="flex items-center gap-3 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5 mb-5">
          <div className="p-2.5 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#163D42] dark:text-white">
              تسجيل حركة العبور وختم الجواز
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70">
              تسجيل خروج أو قدوم المسافر وتوثيق بيانات الرحلة والمنفذ
            </p>
          </div>
        </div>

        <form onSubmit={handleRecordMovement} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Movement Type Toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                نوع الحركة:
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-white/60 dark:bg-[#052F31]/70 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/18 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setMovementType("Exit")}
                  aria-pressed={movementType === "Exit"}
                  className={`v22-pill-btn !border-0 !py-2 !px-2 text-xs font-bold ${
                    movementType === "Exit" ? "is-active" : "!bg-transparent"
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>مغادرة</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMovementType("Entry")}
                  aria-pressed={movementType === "Entry"}
                  className={`py-2 px-2 rounded-full text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    movementType === "Entry"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-[#456A6D] dark:text-[#BFE5DF]/80 hover:text-[#163D42] dark:hover:text-white"
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>قدوم</span>
                </button>
              </div>
            </div>

            {/* Port Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                المنفذ الحدودي *
              </label>
              <select
                required
                value={selectedPort}
                onChange={(e) => {
                  setSelectedPort(e.target.value);
                  setPortType(e.target.value.includes("مطار") ? "Airport" : "LandPort");
                }}
                className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B] text-[#163D42] dark:text-white"
              >
                <option value="" disabled>
                  اختر المنفذ الحدودي...
                </option>
                <option value="مطار صنعاء الدولي">مطار صنعاء الدولي (جوي)</option>
                <option value="مطار عدن الدولي">مطار عدن الدولي (جوي)</option>
                <option value="منفذ الوديعة البري">منفذ الوديعة البري (بري)</option>
                <option value="منفذ شحن البري">منفذ شحن البري (بري)</option>
                <option value="ميناء عدن البحري">ميناء عدن البحري (بحري)</option>
              </select>
            </div>

            {/* Destination/Origin Country */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                {movementType === "Entry" ? "بلد القدوم *" : "وجهة السفر (المقصد) *"}
              </label>
              <select
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B] text-[#163D42] dark:text-white"
              >
                <option value="" disabled>
                  اختر الدولة...
                </option>
                <option value="المملكة العربية السعودية">المملكة العربية السعودية</option>
                <option value="جمهورية مصر العربية">جمهورية مصر العربية</option>
                <option value="المملكة الأردنية الهاشمية">المملكة الأردنية الهاشمية</option>
                <option value="الإمارات العربية المتحدة">الإمارات العربية المتحدة</option>
                <option value="الجمهورية التركية">الجمهورية التركية</option>
                <option value="سلطنة عمان">سلطنة عمان</option>
                <option value="ماليزيا">ماليزيا</option>
                <option value="الهند">الهند</option>
              </select>
            </div>

            {/* Flight / Vehicle number */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                رقم الرحلة / المركبة:
              </label>
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="مثال: IY-601 أو لوحة رقم 12345"
                className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-mono font-bold focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B] text-[#163D42] dark:text-white"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75">
              ضابط المنفذ المعتمد:{" "}
              <strong className="text-[#163D42] dark:text-white">
                {user?.fullName || "ضابط الجوازات المناوب"}
              </strong>{" "}
              • التوثيق أوتوماتيكي ومربوط بالغرفة المركزية
            </div>

            <button
              type="submit"
              disabled={submitting || !activePassport || !movementType || !selectedPort || !country}
              className={
                activePassport?.isWatchlistBanned
                  ? "px-6 py-2.5 rounded-full text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 cursor-pointer"
                  : "v22-coral-btn text-xs"
              }
            >
              {activePassport?.isWatchlistBanned ? (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  <span>تنفيذ إجراء المنع والتحفظ الفوري</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد العبور وختم الجواز الإلكتروني</span>
                </>
              )}
            </button>
          </div>
        </form>
      </BentoCard>

      {/* Live Travel Records Table */}
      <BentoCard className="rounded-3xl overflow-hidden">
        <div className="p-5 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
              <span>سجل العبور اللحظي عبر المنافذ</span>
            </h3>
            <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
              كافة حركات السفر المسجلة حديثاً في منظومة الجوازات
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A]" />
              <input
                type="text"
                placeholder="البحث بالاسم أو رقم الجواز..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadTravelRecords()}
                className="pl-4 pr-10 py-2 rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs w-full sm:w-56 focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { label: "كل الحركات", value: "all" },
                { label: "قدوم", value: "Entry" },
                { label: "مغادرة", value: "Exit" },
              ].map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setMovementFilter(tab.value)}
                  aria-pressed={movementFilter === tab.value}
                  className={`v22-pill-btn !py-1.5 !px-3 text-xs ${
                    movementFilter === tab.value ? "is-active" : ""
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300 font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <span>تنبيهات أمنية فقط</span>
            </label>

            <button
              type="button"
              onClick={loadTravelRecords}
              className="v22-pill-btn !py-1.5 !px-3.5 text-xs"
            >
              تطبيق
            </button>
          </div>
        </div>

        <div className="v22-table-wrap rounded-none border-0 shadow-none">
          <table className="w-full text-right text-xs">
            <thead>
              <tr>
                <th className="py-3.5 px-5">اسم المسافر</th>
                <th className="py-3.5 px-5">رقم الجواز</th>
                <th className="py-3.5 px-5">نوع الحركة</th>
                <th className="py-3.5 px-5">المنفذ الحدودي</th>
                <th className="py-3.5 px-5">البلد والرحلة</th>
                <th className="py-3.5 px-5">الوقت والتاريخ</th>
                <th className="py-3.5 px-5">ضابط المنفذ</th>
                <th className="py-3.5 px-5 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
                    جاري تحميل سجلات السفر...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
                    لا توجد حركات عبور مسجلة.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr
                    key={r.id}
                    className={r.isFlagged ? "bg-rose-500/8 dark:bg-rose-500/12" : ""}
                  >
                    <td className="py-3.5 px-5 font-semibold text-[#163D42] dark:text-white">
                      {r.fullName}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {r.passportNumber}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          r.movementType === "Entry"
                            ? "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/25"
                        }`}
                      >
                        {r.movementType === "Entry" ? (
                          <ArrowDownLeft className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                        )}
                        {r.movementType === "Entry" ? "قدوم" : "مغادرة"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {r.portName}
                    </td>
                    <td className="py-3.5 px-5 text-[#163D42] dark:text-white">
                      <div>{r.destinationOrOriginCountry}</div>
                      {r.flightOrVehicleNumber && (
                        <div className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 font-mono">
                          {r.flightOrVehicleNumber}
                        </div>
                      )}
                    </td>
                    <td
                      className="py-3.5 px-5 text-[#6D898A] dark:text-[#BFE5DF]/75 tabular-nums font-mono"
                      dir="ltr"
                    >
                      {formatDateTime(r.timestamp)}
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#BFE5DF]/80">
                      {r.officerName}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {r.isFlagged ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/30">
                          <ShieldAlert className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                          <span>حظر أمني</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>نظامي</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </BentoCard>
    </div>
  );
}
