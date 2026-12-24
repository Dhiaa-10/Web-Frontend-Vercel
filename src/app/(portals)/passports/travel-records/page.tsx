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
  MapPin,
} from "lucide-react";
import { DateInput, ServiceIconTile, HW_ICON_CONTROL, HW_ICON_ROW } from "@/components/ui";
import { passportsService } from "@/lib/api/passportsService";
import { filesService } from "@/lib/api/filesService";
import { GENDER_LABELS } from "@/types/civilRegistry";
import {
  PassportRecord,
  TravelRecord,
  TravelMovementType,
} from "@/types/passports";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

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

  const [search, setSearch] = useState("");
  const [movementFilter, setMovementFilter] = useState<"all" | TravelMovementType>("all");
  const [portFilter, setPortFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [scannedPassportNumber, setScannedPassportNumber] = useState("");
  const [activePassport, setActivePassport] = useState<PassportRecord | null>(null);
  const [passportTravelRecords, setPassportTravelRecords] = useState<TravelRecord[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const [movementType, setMovementType] = useState<TravelMovementType | "">("Entry");
  const [selectedPort, setSelectedPort] = useState("");
  const [country, setCountry] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [entryDate, setEntryDate] = useState(() => formatDate(new Date()));
  const [exitDate, setExitDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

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
    setScanMessage("جاري التحقق من بيانات الجواز...");
    setModalError(null);
    try {
      let resolved: PassportRecord | null = await passportsService.getPassportByNumber(passNum.trim());
      if (!resolved) {
        const history = await passportsService.getPassportHistory(passNum.trim());
        if (history.length > 0) {
          resolved = history[0];
        }
      }

      if (resolved) {
        setActivePassport(resolved);
        setScanMessage(null);
        const existingForPass = await passportsService
          .getTravelRecordsByPassport(resolved.passportNumber)
          .catch(() => []);
        setPassportTravelRecords(existingForPass);
      } else {
        setActivePassport(null);
        setPassportTravelRecords([]);
        setScanMessage("لم يتم العثور على جواز سفر مطابق.");
      }
    } catch {
      setActivePassport(null);
      setPassportTravelRecords([]);
      setScanMessage("تعذر التحقق من بيانات الجواز.");
    } finally {
      setIsScanning(false);
    }
  };

  const resetMovementForm = () => {
    setMovementType("Entry");
    setSelectedPort("");
    setCountry("");
    setFlightNumber("");
    setEntryDate(formatDate(new Date()));
    setExitDate("");
    setModalError(null);
  };

  const openMovementModal = () => {
    setModalError(null);
    setScanMessage(null);
    setEntryDate(formatDate(new Date()));
    setExitDate("");
    setMovementType("Entry");
    setIsModalOpen(true);
  };

  const closeMovementModal = () => {
    setIsModalOpen(false);
    setModalError(null);
    setScanMessage(null);
  };

  const handleClearSelectedPassport = () => {
    setActivePassport(null);
    setPassportTravelRecords([]);
    setScannedPassportNumber("");
    setScanMessage(null);
    setModalError(null);
  };

  const existingRecordsForActivePassport = useMemo(() => {
    if (!activePassport) return [];
    const byId = new Map<string, TravelRecord>();
    for (const r of records) {
      if (r.passportNumber === activePassport.passportNumber) {
        byId.set(r.id, r);
      }
    }
    for (const r of passportTravelRecords) {
      byId.set(r.id, r);
    }
    return Array.from(byId.values());
  }, [activePassport, records, passportTravelRecords]);

  const travelRuleViolations = useMemo(() => {
    if (!activePassport) return [];
    const violations: string[] = [];

    if (activePassport.status !== "Active") {
      violations.push("يمكن فقط تسجيل حركة سفر لجواز سفر نشط وسارٍ.");
    }

    const cleanEntry = entryDate.trim();
    const cleanExit = exitDate.trim();

    if (cleanEntry) {
      const issueStr = formatDate(activePassport.issueDate);
      const expiryStr = formatDate(activePassport.expiryDate);
      if (issueStr !== "—" && expiryStr !== "—" && (cleanEntry < issueStr || cleanEntry > expiryStr)) {
        violations.push(
          `تاريخ الدخول (${cleanEntry}) خارج فترة صلاحية الجواز (${issueStr} إلى ${expiryStr}).`
        );
      }
    }

    if (cleanEntry && cleanExit && cleanExit < cleanEntry) {
      violations.push("تاريخ المغادرة يجب أن يكون مماثلاً أو لاحقاً لتاريخ الدخول.");
    }

    const openTrip = existingRecordsForActivePassport.find((r) => !r.exitDate);
    if (openTrip) {
      violations.push(
        `يوجد سجل سفر مفتوح حالياً لهذا الجواز (تاريخ الدخول: ${formatDate(
          openTrip.entryDate || openTrip.timestamp
        )}، الوجهة: ${openTrip.destinationOrOriginCountry}). لا يمكن إضافة رحلة جديدة مع وجود رحلة مفتوحة.`
      );
    }

    if (cleanEntry) {
      const newEnd = cleanExit || "9999-12-31";
      const overlapping = existingRecordsForActivePassport.find((r) => {
        if (!r.exitDate) return false; // Already reported as open trip above
        const recStart = formatDate(r.entryDate || r.timestamp);
        const recEnd = formatDate(r.exitDate);
        if (recStart === "—" || recEnd === "—") return false;
        return cleanEntry <= recEnd && recStart <= newEnd;
      });

      if (overlapping) {
        violations.push(
          `تتداخل التواريخ المدخلة مع سجل سفر مسجل مسبقاً (${overlapping.destinationOrOriginCountry}: ${formatDate(
            overlapping.entryDate || overlapping.timestamp
          )} إلى ${formatDate(overlapping.exitDate)}).`
        );
      }
    }

    return violations;
  }, [activePassport, entryDate, exitDate, existingRecordsForActivePassport]);

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePassport) {
      setModalError("يرجى مسح أو اختيار جواز السفر أولاً.");
      return;
    }
    if (!movementType || !selectedPort || !country || !entryDate.trim()) {
      setModalError("يرجى اختيار نوع الحركة والمنفذ الحدودي والدولة وتاريخ الدخول قبل الاعتماد.");
      return;
    }
    if (!branchId) {
      setModalError("لم يتم تحديد فرع الجوازات في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }
    if (travelRuleViolations.length > 0) {
      setModalError(travelRuleViolations[0]);
      return;
    }

    setSubmitting(true);
    setModalError(null);

    try {
      const cleanExitDate = exitDate.trim() ? exitDate.trim() : null;
      await passportsService.addTravelRecord({
        passportNumber: activePassport.passportNumber,
        issuingBranchId: branchId,
        country,
        entryDate: entryDate.trim(),
        exitDate: cleanExitDate,
      });

      setMovementAlert({
        type: "success",
        text: cleanExitDate
          ? `تم تسجيل حركة السفر (رحلة مكتملة من ${entryDate.trim()} إلى ${cleanExitDate}) للجواز رقم ${activePassport.passportNumber} بنجاح عبر ${selectedPort}.`
          : `تم تسجيل حركة القدوم (رحلة مفتوحة بتاريخ ${entryDate.trim()}) للجواز رقم ${activePassport.passportNumber} بنجاح عبر ${selectedPort}.`,
      });

      resetMovementForm();
      handleClearSelectedPassport();
      setIsModalOpen(false);

      await loadTravelRecords();
    } catch (err: unknown) {
      console.error(err);
      const message =
        err instanceof Error ? err.message : "حدث خطأ أثناء تسجيل حركة العبور.";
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
      <BentoCard className="p-6 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="hw-gold-badge mb-2">
            <span className="hw-gold-dot" />
            <span>نظام الرقابة بالمنافذ الحدودية والجوازات</span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7]">
            سجلات السفر والمنافذ البرية والجوية
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
            متابعة حركات الدخول والمغادرة عبر المنافذ والتحقق من صلاحية الجوازات والتنبيهات الأمنية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadTravelRecords}
            disabled={loading}
            className="hw-pill-btn text-xs"
            title="تحديث البيانات"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loading ? "animate-spin text-[#147A77] dark:text-[#178A86]" : HW_ICON_CONTROL
              }`}
            />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={openMovementModal}
            className="hw-coral-btn text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل حركة سفر جديدة</span>
          </button>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="p-5 rounded-xl h-full flex flex-col justify-between overflow-hidden"
          >
            <div>
              <span className="hw-gold-accent-line mb-3" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                  إجمالي حركات العبور
                </span>
                <span className="hw-gold-badge">
                  <span className="hw-gold-dot" />
                  <span>سجل المنافذ</span>
                </span>
              </div>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-1.5 tabular-nums">
              <AnimatedCounter value={records.length} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              حركات القدوم (دخول)
            </span>
            <div className="text-2xl font-bold text-[#126B58] dark:text-[#20C373] mt-1.5 tabular-nums">
              <AnimatedCounter value={entryCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              حركات المغادرة (خروج)
            </span>
            <div className="text-2xl font-bold text-[#0C4A4E] dark:text-[#F4F7F7] mt-1.5 tabular-nums">
              <AnimatedCounter value={exitCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              تنبيهات أمنية مرصودة
            </span>
            <div className="text-2xl font-bold text-[#C8433E] dark:text-[#FF5A52] mt-1.5 tabular-nums">
              <AnimatedCounter value={flaggedCount} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <AnimatePresence>
        {movementAlert && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
              movementAlert.type === "success"
                ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 border-[#A8E2C7] dark:border-[#20C373]/28 text-[#126B58] dark:text-[#20C373]"
                : "bg-[#FCECEB] dark:bg-[#FF5A52]/12 border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[#C8433E] dark:text-[#FF5A52] font-bold"
            }`}
          >
            <div className="flex items-center gap-3">
              {movementAlert.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <ShieldAlert className="w-6 h-6 shrink-0" />
              )}
              <span>{movementAlert.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMovementAlert(null)}
              aria-label="إغلاق"
              className={`p-1.5 rounded-lg hover:bg-[#F0F5F4] dark:hover:bg-[#283336] text-xs font-semibold cursor-pointer ${HW_ICON_CONTROL}`}
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <BentoCard className="rounded-xl">
        <div className="p-5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ServiceIconTile icon={Compass} tone="teal" size="sm" />
              <div>
                <h2 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                  سجل العبور عبر المنافذ
                </h2>
                <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5 tabular-nums">
                  عرض <span className="font-mono font-bold">{filteredRecords.length}</span> من أصل{" "}
                  <span className="font-mono font-bold">{records.length}</span> حركة عبور مسجلة
                </p>
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="hw-pill-btn !py-1.5 !px-3 text-xs self-start sm:self-auto"
              >
                <X className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
                <span>مسح الفلاتر</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="relative md:col-span-6 lg:col-span-4">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E8F90] pointer-events-none" />
              <input
                type="text"
                placeholder="بحث بالاسم، رقم الجواز، الرقم الوطني، أو البلد..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="hw-filter-input pr-10 pl-4"
              />
            </div>

            <div className="relative md:col-span-6 lg:col-span-2">
              <MapPin className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8F90] pointer-events-none" />
              <select
                value={portFilter}
                onChange={(e) => setPortFilter(e.target.value)}
                aria-label="تصفية حسب المنفذ الحدودي"
                className="hw-filter-input pr-8 pl-3 font-medium"
              >
                <option value="all">جميع المنافذ الحدودية</option>
                {uniquePorts.map((port) => (
                  <option key={port} value={port}>
                    {port}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5 lg:col-span-3">
              <DateInput
                value={dateFilter}
                onChange={setDateFilter}
                aria-label="تصفية حسب التاريخ"
                inputClassName="rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08] py-1.5 text-xs"
              />
            </div>

            <div className="md:col-span-7 lg:col-span-3 flex flex-wrap items-center justify-start md:justify-end gap-2">
              <div className="hw-segmented">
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
                    data-active={movementFilter === tab.value}
                    aria-pressed={movementFilter === tab.value}
                    className="hw-pill-btn !py-1 !px-2.5 text-[11px]"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[11px] text-[#C8433E] dark:text-[#FF5A52] font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                  className="rounded border-[#F5C2BF] text-[#C8433E] focus:ring-[#FF5A52]"
                />
                <span>تنبيهات فقط</span>
              </label>
            </div>
          </div>
        </div>

        <div className="hw-table-wrap rounded-none rounded-b-xl border-0 shadow-none">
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
                  <td colSpan={8} className="py-12 text-center text-[#6D898A] dark:text-[#8E9B9D]">
                    جاري تحميل سجلات السفر...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#6D898A] dark:text-[#8E9B9D]">
                    {hasActiveFilters
                      ? "لا توجد سجلات مطابقة لمعايير البحث والتصفية المحددة."
                      : "لا توجد حركات عبور مسجلة حالياً."}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr
                    key={r.id}
                    className={r.isFlagged ? "bg-[#FCECEB]/60 dark:bg-[#FF5A52]/10" : ""}
                  >
                    <td className="py-3.5 px-5 font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                      <div>{r.fullName}</div>
                      {r.nationalNumber && (
                        <div className="text-[10px] font-mono tabular-nums text-[#8E8F90]" dir="ltr">
                          {r.nationalNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                      <span dir="ltr">{r.passportNumber}</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          !r.exitDate
                            ? "bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#A8E2C7] dark:border-[#20C373]/28"
                            : "bg-[#EAF4FB] dark:bg-[#5BA8D6]/12 text-[#437CA4] dark:text-[#5BA8D6] border-[#C5DFEF] dark:border-[#5BA8D6]/28"
                        }`}
                      >
                        {!r.exitDate ? (
                          <ArrowDownLeft className="w-3 h-3" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3" />
                        )}
                        <span>{!r.exitDate ? "قدوم (رحلة مفتوحة)" : "مغادرة (مكتملة)"}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#8E9B9D]">
                      {r.portName}
                    </td>
                    <td className="py-3.5 px-5 text-[#163D42] dark:text-[#F4F7F7]">
                      <div>{r.destinationOrOriginCountry}</div>
                      {r.flightOrVehicleNumber && (
                        <div className="text-[10px] text-[#8E8F90] font-mono">
                          {r.flightOrVehicleNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-[#8E8F90] tabular-nums font-mono">
                      <div dir="ltr">دخول: {formatDate(r.entryDate || r.timestamp)}</div>
                      <div
                        dir="ltr"
                        className={`text-[10px] mt-0.5 ${
                          r.exitDate
                            ? "text-[#8E8F90]"
                            : "text-[#126B58] dark:text-[#20C373] font-semibold"
                        }`}
                      >
                        {r.exitDate ? `مغادرة: ${formatDate(r.exitDate)}` : "مغادرة: مفتوحة"}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-[#456A6D] dark:text-[#8E9B9D]">
                      {r.officerName}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {r.isFlagged ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#F5C2BF] dark:border-[#FF5A52]/28">
                          <ShieldAlert className="w-3 h-3" />
                          <span>حظر أمني</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#A8E2C7] dark:border-[#20C373]/28">
                          <CheckCircle2 className="w-3 h-3" />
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

      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 hw-dialog-scrim z-50 flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-2xl w-full space-y-5 my-auto max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5">
                <div className="flex items-center gap-3">
                  <ServiceIconTile icon={Plane} tone="teal" size="md" />
                  <div>
                    <h3 className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      تسجيل حركة سفر جديدة
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#8E9B9D]">
                      فحص جواز السفر والتحقق الأمني وتوثيق حركة الدخول أو المغادرة
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeMovementModal}
                  aria-label="إغلاق"
                  className={`p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition ${HW_ICON_CONTROL}`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!activePassport ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-2">
                      <QrCode className={`w-4 h-4 text-[#147A77] ${HW_ICON_ROW}`} />
                      <span>1. فحص وثيقة السفر</span>
                    </span>
                  </div>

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
                      placeholder="أدخل رقم الجواز أو الرقم الوطني"
                      className="hw-filter-input flex-1 font-mono font-bold"
                    />
                    <button
                      type="button"
                      disabled={isScanning || !scannedPassportNumber.trim()}
                      onClick={() => handleScanPassport(scannedPassportNumber)}
                      data-active="true"
                      className="hw-pill-btn !px-5 text-xs shrink-0 disabled:opacity-50"
                    >
                      {isScanning ? "جاري الفحص..." : "فحص"}
                    </button>
                  </div>

                  {scanMessage && (
                    <p className="text-[11px] font-semibold text-[var(--gold-ink)] bg-[var(--gold-soft)] border border-[var(--gold-border)] rounded-xl px-3.5 py-2">
                      {scanMessage}
                    </p>
                  )}

                  {availablePassports.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D] block">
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
                        className="hw-filter-input font-medium"
                      >
                        <option value="" disabled>
                          اختر جواز سفر للفحص...
                        </option>
                        {availablePassports.map((p) => (
                          <option key={p.id} value={p.passportNumber}>
                            {p.fullName} - {p.passportNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="hw-glass-subtle rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-2.5">
                    <div className="flex items-center gap-2">
                      {activePassport.isWatchlistBanned ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCECEB] dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[11px] font-black">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>ممنوع من السفر - مطلوب قضائياً</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5F7EE] dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-[#A8E2C7] dark:border-[#20C373]/28 text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>آمن للسفر (سجل سليم)</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleClearSelectedPassport}
                      className="text-[11px] font-bold text-[#147A77] dark:text-[#178A86] hover:underline cursor-pointer"
                    >
                      تغيير الجواز
                    </button>
                  </div>

                  {activePassport.isWatchlistBanned && activePassport.watchlistReason && (
                    <div className="p-3 rounded-xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[#C8433E] dark:text-[#FF5A52] text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{activePassport.watchlistReason}</span>
                    </div>
                  )}

                  <div className="flex items-start gap-4">
                    <div className="w-16 h-20 rounded-xl border border-[#E2EAE7] dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#192022] shrink-0 flex items-center justify-center">
                      {activePassport.photoUrl ? (
                        <img
                          src={filesService.getFullUrl(activePassport.photoUrl)}
                          alt={activePassport.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-[#8E8F90]" />
                      )}
                    </div>

                    <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="col-span-2 sm:col-span-3">
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          الاسم الكامل:
                        </span>
                        <p className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-sm">
                          {activePassport.fullName}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          رقم الجواز:
                        </span>
                        <p className="font-mono tabular-nums font-bold text-[#0C4A4E] dark:text-[#F4F7F7]" dir="ltr">
                          {activePassport.passportNumber}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          الرقم الوطني:
                        </span>
                        <p className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {activePassport.nationalNumber}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          تاريخ الإصدار:
                        </span>
                        <p className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {formatDate(activePassport.issueDate)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          تاريخ الانتهاء:
                        </span>
                        <p className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {formatDate(activePassport.expiryDate)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          حالة الجواز:
                        </span>
                        <p
                          className={`font-bold ${
                            activePassport.status === "Active"
                              ? "text-[#126B58] dark:text-[#20C373]"
                              : "text-[#C8433E] dark:text-[#FF5A52]"
                          }`}
                        >
                          {activePassport.status === "Active"
                            ? "ساري المفعول"
                            : activePassport.status === "Expired"
                            ? "منتهي الصلاحية"
                            : "ملغي"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          تاريخ الميلاد:
                        </span>
                        <p className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                          {formatDate(activePassport.dateOfBirth)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          محل الميلاد:
                        </span>
                        <p className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {activePassport.placeOfBirth || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          الجنس:
                        </span>
                        <p className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {activePassport.gender ? GENDER_LABELS[activePassport.gender] : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          اسم الأم:
                        </span>
                        <p className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {activePassport.motherName || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          نوع الجواز وفرع الإصدار:
                        </span>
                        <p className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {activePassport.passportTypeLabel} • {activePassport.issuingBranchName}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                          محل السكن:
                        </span>
                        <p className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {[activePassport.governorate, activePassport.district].filter(Boolean).join(" - ") || "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePassport && travelRuleViolations.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--gold-soft)] border border-[var(--gold-border)] text-[#163D42] dark:text-[#F4F7F7] text-xs space-y-1.5">
                  <div className="font-bold flex items-center gap-2 text-[var(--gold-ink)]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>تنبيهات التحقق من قواعد السفر:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed">
                    {travelRuleViolations.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <form onSubmit={handleRecordMovement} autoComplete="off" className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      نوع الحركة *
                    </label>
                    <div className="hw-segmented grid grid-cols-2 w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setMovementType("Entry");
                          setExitDate("");
                        }}
                        data-active={movementType === "Entry"}
                        aria-pressed={movementType === "Entry"}
                        className="hw-pill-btn !py-2 !px-2 text-xs font-bold"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        <span>قدوم (مفتوحة)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMovementType("Exit");
                          if (!exitDate) {
                            setExitDate(entryDate || formatDate(new Date()));
                          }
                        }}
                        data-active={movementType === "Exit"}
                        aria-pressed={movementType === "Exit"}
                        className="hw-pill-btn !py-2 !px-2 text-xs font-bold"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>مغادرة (مكتملة)</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      المنفذ الحدودي *
                    </label>
                    <select
                      required
                      value={selectedPort}
                      onChange={(e) => setSelectedPort(e.target.value)}
                      className="hw-filter-input font-medium"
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

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      تاريخ الدخول *
                    </label>
                    <DateInput
                      required
                      value={entryDate}
                      min={
                        activePassport && formatDate(activePassport.issueDate) !== "—"
                          ? formatDate(activePassport.issueDate)
                          : undefined
                      }
                      max={
                        activePassport && formatDate(activePassport.expiryDate) !== "—"
                          ? formatDate(activePassport.expiryDate)
                          : undefined
                      }
                      onChange={(val) => {
                        setEntryDate(val);
                        setModalError(null);
                      }}
                      aria-label="تاريخ الدخول"
                      inputClassName="rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08] py-1.5 text-xs"
                    />
                    {activePassport && (
                      <p className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                        يجب أن يكون ضمن صلاحية الجواز ({formatDate(activePassport.issueDate)} إلى{" "}
                        {formatDate(activePassport.expiryDate)})
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        تاريخ المغادرة (اختياري)
                      </label>
                      {exitDate && (
                        <button
                          type="button"
                          onClick={() => {
                            setExitDate("");
                            setMovementType("Entry");
                            setModalError(null);
                          }}
                          className="text-[10px] font-bold text-[#147A77] dark:text-[#178A86] hover:underline cursor-pointer"
                        >
                          مسح (رحلة مفتوحة)
                        </button>
                      )}
                    </div>
                    <DateInput
                      value={exitDate}
                      min={entryDate || undefined}
                      onChange={(val) => {
                        setExitDate(val);
                        setMovementType(val ? "Exit" : "Entry");
                        setModalError(null);
                      }}
                      aria-label="تاريخ المغادرة"
                      inputClassName="rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08] py-1.5 text-xs"
                    />
                    <p className="text-[10px] text-[#6D898A] dark:text-[#8E9B9D]">
                      اتركه فارغاً لتسجيل رحلة مفتوحة (بدون تاريخ مغادرة).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      {movementType === "Entry" ? "بلد القدوم *" : "وجهة السفر (المقصد) *"}
                    </label>
                    <select
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="hw-filter-input font-medium"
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

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                      رقم الرحلة / المركبة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={flightNumber}
                      onChange={(e) => setFlightNumber(e.target.value)}
                      placeholder="مثال: IY-601 أو لوحة رقم 12345"
                      className="hw-filter-input font-mono font-bold"
                    />
                  </div>
                </div>

                {modalError && (
                  <div className="p-3 rounded-xl bg-[#FCECEB] dark:bg-[#FF5A52]/12 border border-[#F5C2BF] dark:border-[#FF5A52]/28 text-[#C8433E] dark:text-[#FF5A52] text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                    ضابط المنفذ:{" "}
                    <strong className="text-[#163D42] dark:text-[#F4F7F7]">
                      {user?.fullName || "ضابط الجوازات المناوب"}
                    </strong>
                  </span>

                  <div className="flex items-center gap-2.5 justify-end">
                    <button
                      type="button"
                      onClick={closeMovementModal}
                      className="hw-dialog-cancel-btn text-xs"
                    >
                      إلغاء
                    </button>

                    <button
                      type="submit"
                      disabled={submitting || !activePassport || !movementType || !selectedPort || !country || !entryDate.trim()}
                      className={
                        activePassport?.isWatchlistBanned
                          ? "px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-[#C8433E] hover:bg-[#a93430] dark:bg-[#FF5A52] dark:hover:bg-[#e14b44] text-white disabled:opacity-50 cursor-pointer"
                          : "hw-coral-btn text-xs disabled:opacity-50"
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
