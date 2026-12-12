"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  RefreshCw,
  Compass,
  User,
  X,
  Plus,
  Calendar,
  MapPin,
} from "lucide-react";
import { passportsService } from "@/lib/api/passportsService";
import {
  PassportRecord,
  TravelRecord,
  TravelMovementType,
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

const BORDER_PORTS = [
  { name: "مطار صنعاء الدولي", label: "مطار صنعاء الدولي (جوي)" },
  { name: "مطار عدن الدولي", label: "مطار عدن الدولي (جوي)" },
  { name: "منفذ الوديعة البري", label: "منفذ الوديعة البري (بري)" },
  { name: "منفذ شحن البري", label: "منفذ شحن البري (بري)" },
  { name: "ميناء عدن البحري", label: "ميناء عدن البحري (بحري)" },
];

const COUNTRIES = [
  "المملكة العربية السعودية",
  "جمهورية مصر العربية",
  "المملكة الأردنية الهاشمية",
  "الإمارات العربية المتحدة",
  "الجمهورية التركية",
  "سلطنة عمان",
  "ماليزيا",
  "الهند",
];

export default function TravelRecordsAndPortsPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();

  const [records, setRecords] = useState<TravelRecord[]>([]);
  const [availablePassports, setAvailablePassports] = useState<PassportRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Table Filters
  const [search, setSearch] = useState("");
  const [movementFilter, setMovementFilter] = useState<"all" | TravelMovementType>("all");
  const [portFilter, setPortFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  // Modal & Scanner state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [scannedPassportNumber, setScannedPassportNumber] = useState("");
  const [activePassport, setActivePassport] = useState<PassportRecord | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  // Travel Movement Form state
  const [movementType, setMovementType] = useState<TravelMovementType | "">("");
  const [selectedPort, setSelectedPort] = useState("");
  const [country, setCountry] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Page-level feedback banner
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
        passportsService.getTravelRecords({ pageSize: 200 }),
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
      const res = await passportsService.getTravelRecords({ pageSize: 200 });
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
    setModalError(null);
    try {
      const p = await passportsService.getPassportByNumber(passNum.trim());
      if (p) {
        setActivePassport(p);
        setScanMessage(null);
      } else {
        const history = await passportsService.getPassportHistory(passNum.trim());
        if (history.length > 0) {
          setActivePassport(history[0]);
          setScanMessage(null);
        } else {
          setActivePassport(null);
          setScanMessage("لم يتم العثور على جواز سفر مطابق في قاعدة البيانات الحية.");
        }
      }
    } catch {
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
    setModalError(null);
  };

  const openMovementModal = () => {
    setModalError(null);
    setScanMessage(null);
    setIsModalOpen(true);
  };

  const closeMovementModal = () => {
    setIsModalOpen(false);
    setModalError(null);
    setScanMessage(null);
  };

  const handleClearSelectedPassport = () => {
    setActivePassport(null);
    setScannedPassportNumber("");
    setScanMessage(null);
    setModalError(null);
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePassport) {
      setModalError("يرجى مسح أو اختيار جواز السفر أولاً.");
      return;
    }
    if (!movementType || !selectedPort || !country) {
      setModalError("يرجى اختيار نوع الحركة والمنفذ الحدودي والدولة قبل الاعتماد.");
      return;
    }
    if (!branchId) {
      setModalError("لم يتم تحديد فرع الجوازات في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }

    setSubmitting(true);
    setModalError(null);

    try {
      const todayDate = formatDate(new Date());
      await passportsService.addTravelRecord({
        passportNumber: activePassport.passportNumber,
        issuingBranchId: branchId,
        country,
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
      handleClearSelectedPassport();
      setIsModalOpen(false);

      await loadTravelRecords();
    } catch (err: unknown) {
      console.error(err);
      const message =
        err instanceof Error ? err.message : "حدث خطأ أثناء تسجيل حركة العبور في الخادم.";
      setModalError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const uniquePorts = useMemo(() => {
    const portSet = new Set<string>(BORDER_PORTS.map((p) => p.name));
    records.forEach((r) => {
      if (r.portName) portSet.add(r.portName);
    });
    return Array.from(portSet);
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (movementFilter !== "all" && r.movementType !== movementFilter) return false;
      if (flaggedOnly && !r.isFlagged) return false;
      if (portFilter !== "all" && r.portName !== portFilter) return false;
      if (dateFilter && formatDate(r.timestamp) !== dateFilter) return false;
      if (q) {
        const matches =
          r.fullName.toLowerCase().includes(q) ||
          r.passportNumber.toLowerCase().includes(q) ||
          r.nationalNumber.includes(q) ||
          r.portName.toLowerCase().includes(q) ||
          r.destinationOrOriginCountry.toLowerCase().includes(q) ||
          (r.flightOrVehicleNumber?.toLowerCase().includes(q) ?? false);
        if (!matches) return false;
      }
      return true;
    });
  }, [records, search, movementFilter, flaggedOnly, portFilter, dateFilter]);

  const hasActiveFilters =
    search.trim() !== "" ||
    movementFilter !== "all" ||
    portFilter !== "all" ||
    dateFilter !== "" ||
    flaggedOnly;

  const clearFilters = () => {
    setSearch("");
    setMovementFilter("all");
    setPortFilter("all");
    setDateFilter("");
    setFlaggedOnly(false);
  };

  const entryCount = records.filter((r) => r.movementType === "Entry").length;
  const exitCount = records.filter((r) => r.movementType === "Exit").length;
  const flaggedCount = records.filter((r) => r.isFlagged).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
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
            متابعة حركات الدخول والمغادرة عبر المنافذ، التحقق من صلاحية الجواز، وكشف التنبيهات الأمنية لحظياً
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadTravelRecords}
            disabled={loading}
            className="v22-pill-btn text-xs"
            title="تحديث البيانات"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loading ? "animate-spin text-[#147A77] dark:text-[#BFE5DF]" : ""
              }`}
            />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={openMovementModal}
            className="v22-coral-btn text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل حركة سفر جديدة</span>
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
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5 tabular-nums">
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
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300 mt-0.5 tabular-nums">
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
              <div className="text-2xl font-black text-[#EA580C] dark:text-orange-300 mt-0.5 tabular-nums">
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
              <div className="text-2xl font-black text-rose-600 dark:text-rose-300 mt-0.5 tabular-nums">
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
                <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span>{movementAlert.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMovementAlert(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary View: Search, Filters & Live Travel Records Table */}
      <BentoCard className="rounded-3xl overflow-hidden">
        <div className="p-5 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                <span>سجل العبور اللحظي عبر المنافذ</span>
              </h2>
              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70 mt-0.5">
                عرض <span className="font-mono font-bold">{filteredRecords.length}</span> من أصل{" "}
                <span className="font-mono font-bold">{records.length}</span> حركة عبور مسجلة
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="v22-pill-btn !py-1.5 !px-3 text-xs self-start sm:self-auto"
              >
                <X className="w-3.5 h-3.5" />
                <span>مسح الفلاتر</span>
              </button>
            )}
          </div>

          {/* Search & Filters Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="relative md:col-span-4">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A]" />
              <input
                type="text"
                placeholder="بحث بالاسم، رقم الجواز، الرقم الوطني، أو البلد..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-4 pr-10 py-2 rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
              />
            </div>

            {/* Port Filter */}
            <div className="relative md:col-span-3">
              <MapPin className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-[#6D898A] pointer-events-none" />
              <select
                value={portFilter}
                onChange={(e) => setPortFilter(e.target.value)}
                aria-label="تصفية حسب المنفذ الحدودي"
                className="w-full pr-8 pl-3 py-2 rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
              >
                <option value="all">جميع المنافذ الحدودية</option>
                {uniquePorts.map((port) => (
                  <option key={port} value={port}>
                    {port}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Filter */}
            <div className="relative md:col-span-2">
              <Calendar className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-[#6D898A] pointer-events-none" />
              <input
                type="date"
                dir="ltr"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="تصفية حسب التاريخ"
                className="w-full pr-8 pl-3 py-2 rounded-full border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-mono focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white"
              />
            </div>

            {/* Movement Type & Flagged Only */}
            <div className="md:col-span-3 flex flex-wrap items-center justify-start md:justify-end gap-2">
              <div className="flex items-center gap-1 bg-white/60 dark:bg-[#052F31]/70 border border-[#0C4A4E]/12 dark:border-[#BFE5DF]/18 p-1 rounded-full">
                {(
                  [
                    { label: "الكل", value: "all" },
                    { label: "قدوم", value: "Entry" },
                    { label: "مغادرة", value: "Exit" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setMovementFilter(tab.value)}
                    aria-pressed={movementFilter === tab.value}
                    className={`v22-pill-btn !border-0 !py-1 !px-2.5 text-[11px] ${
                      movementFilter === tab.value ? "is-active" : "!bg-transparent"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-700 dark:text-rose-300 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                  className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                <span>تنبيهات فقط</span>
              </label>
            </div>
          </div>
        </div>

        {/* Table */}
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
                  <td colSpan={8} className="py-12 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
                    جاري تحميل سجلات السفر...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
                    {hasActiveFilters
                      ? "لا توجد سجلات مطابقة لمعايير البحث والتصفية المحددة."
                      : "لا توجد حركات عبور مسجلة حالياً."}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr
                    key={r.id}
                    className={r.isFlagged ? "bg-rose-500/8 dark:bg-rose-500/12" : ""}
                  >
                    <td className="py-3.5 px-5 font-semibold text-[#163D42] dark:text-white">
                      <div>{r.fullName}</div>
                      {r.nationalNumber && (
                        <div className="text-[10px] font-mono text-[#6D898A] dark:text-[#BFE5DF]/65" dir="ltr">
                          {r.nationalNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      <span dir="ltr">{r.passportNumber}</span>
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
                        <span>{r.movementType === "Entry" ? "قدوم" : "مغادرة"}</span>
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

      {/* Modal: Record New Travel Movement & Passport Scanner */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-[#031F21]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_V22 }}
              className="bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-xl rounded-3xl p-6 max-w-2xl w-full space-y-5 shadow-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 my-auto max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
                    <Plane className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#163D42] dark:text-white text-base">
                      تسجيل حركة سفر جديدة
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
                      مسح جواز السفر، التحقق الأمني، وتوثيق حركة الدخول أو المغادرة
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeMovementModal}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl text-[#6D898A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Step 1: Passport Lookup OR Single Selected Passport Summary Card */}
              {!activePassport ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                      <span>1. فحص وثيقة السفر</span>
                    </span>
                    <span className="text-[10px] bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/20 px-2.5 py-0.5 rounded-full font-bold">
                      e-MRZ / QR
                    </span>
                  </div>

                  {/* Manual Passport Number / National Number Input */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      autoComplete="off"
                      value={scannedPassportNumber}
                      onChange={(e) => setScannedPassportNumber(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleScanPassport(scannedPassportNumber);
                        }
                      }}
                      placeholder="أدخل رقم الجواز أو الرقم الوطني (مثال: 05001000001)"
                      className="w-full px-4 py-2.5 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-full text-xs font-mono font-bold focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={isScanning || !scannedPassportNumber.trim()}
                      onClick={() => handleScanPassport(scannedPassportNumber)}
                      className="v22-pill-btn is-active !px-5 text-xs shrink-0 disabled:opacity-50"
                    >
                      {isScanning ? "جاري الفحص..." : "فحص"}
                    </button>
                  </div>

                  {scanMessage && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3.5 py-2">
                      {scanMessage}
                    </p>
                  )}

                  {/* Quick Select Dropdown for Active Passports */}
                  {availablePassports.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80 block">
                        أو اختيار سريع من الجوازات النشطة المسجلة بالنظام:
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const num = e.target.value;
                          if (num) {
                            setScannedPassportNumber(num);
                            handleScanPassport(num);
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                      >
                        <option value="" disabled>
                          اختر جواز سفر للفحص...
                        </option>
                        {availablePassports.map((p) => (
                          <option key={p.id} value={p.passportNumber}>
                            {p.fullName} — {p.passportNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                /* ONE Clean Selected Passport Summary Card */
                <div className="v22-glass-subtle rounded-2xl p-4 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-2.5">
                    <div className="flex items-center gap-2">
                      {activePassport.isWatchlistBanned ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35 text-[11px] font-black">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span>ممنوع من السفر - مطلوب قضائياً</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>آمن للسفر (سجل سليم)</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleClearSelectedPassport}
                      className="text-[11px] font-bold text-[#147A77] dark:text-[#BFE5DF] hover:underline cursor-pointer"
                    >
                      تغيير الجواز
                    </button>
                  </div>

                  {activePassport.isWatchlistBanned && activePassport.watchlistReason && (
                    <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>{activePassport.watchlistReason}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-4">
                    <div className="w-16 h-20 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 overflow-hidden bg-[#F1F6F4] dark:bg-[#07383B] shrink-0 flex items-center justify-center">
                      {activePassport.photoUrl ? (
                        <img
                          src={activePassport.photoUrl}
                          alt={activePassport.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-[#6D898A] dark:text-[#BFE5DF]/60" />
                      )}
                    </div>

                    <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="col-span-2 sm:col-span-3">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65">
                          الاسم الكامل:
                        </span>
                        <p className="font-bold text-[#163D42] dark:text-white text-sm">
                          {activePassport.fullName}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65">
                          رقم الجواز:
                        </span>
                        <p className="font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]" dir="ltr">
                          {activePassport.passportNumber}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65">
                          الرقم الوطني:
                        </span>
                        <p className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                          {activePassport.nationalNumber}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65">
                          تاريخ الانتهاء:
                        </span>
                        <p className="font-mono font-bold text-[#163D42] dark:text-white" dir="ltr">
                          {formatDate(activePassport.expiryDate)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Movement Details Form */}
              <form onSubmit={handleRecordMovement} autoComplete="off" className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Movement Type Toggle */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      نوع الحركة *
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
                      onChange={(e) => setSelectedPort(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                    >
                      <option value="" disabled>
                        اختر المنفذ الحدودي...
                      </option>
                      {BORDER_PORTS.map((port) => (
                        <option key={port.name} value={port.name}>
                          {port.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Country */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      {movementType === "Entry" ? "بلد القدوم *" : "وجهة السفر (المقصد) *"}
                    </label>
                    <select
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-medium focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                    >
                      <option value="" disabled>
                        اختر الدولة...
                      </option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Flight / Vehicle number */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                      رقم الرحلة / المركبة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={flightNumber}
                      onChange={(e) => setFlightNumber(e.target.value)}
                      placeholder="مثال: IY-601 أو لوحة رقم 12345"
                      className="w-full p-2.5 rounded-xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs font-mono font-bold focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                    />
                  </div>
                </div>

                {modalError && (
                  <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75">
                    ضابط المنفذ:{" "}
                    <strong className="text-[#163D42] dark:text-white">
                      {user?.fullName || "ضابط الجوازات المناوب"}
                    </strong>
                  </span>

                  <div className="flex items-center gap-2.5 justify-end">
                    <button
                      type="button"
                      onClick={closeMovementModal}
                      className="v22-pill-btn text-xs"
                    >
                      إلغاء
                    </button>

                    <button
                      type="submit"
                      disabled={submitting || !activePassport || !movementType || !selectedPort || !country}
                      className={
                        activePassport?.isWatchlistBanned
                          ? "px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 cursor-pointer"
                          : "v22-coral-btn text-xs disabled:opacity-50"
                      }
                    >
                      {activePassport?.isWatchlistBanned ? (
                        <>
                          <ShieldAlert className="w-4 h-4" />
                          <span>تنفيذ إجراء المنع والتحفظ</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{submitting ? "جاري الاعتماد..." : "اعتماد العبور وختم الجواز"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
