"use client";

import React, { useState, useEffect } from "react";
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
  FileCheck,
  User,
  Clock,
  Car,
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

export default function TravelRecordsAndPortsPage() {
  const { user } = useAuth();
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
        passportsService.getTravelRecords({ search, movementType: movementFilter === "all" ? undefined : movementFilter }),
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


  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0C4A4E] mb-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
            نظام الرقابة بالمنافذ الحدودية والجوازات - صلاحيات ضابط المنفذ (مستوى 3)
          </div>
          <h1 className="text-2xl font-bold text-[#052F31]">
            سجلات السفر والمنافذ البرية والجوية
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            التحقق من صلاحية الجواز، كشف قوائم المنع من السفر لحظياً، وتسجيل حركات الدخول والمغادرة
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadTravelRecords}
            disabled={loading}
            className="p-2 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition-colors shadow-sm"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0C4A4E]" : ""}`} />
          </button>
        </div>
      </div>

      {/* Movement Result Banner */}
      {movementAlert && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center justify-between animate-fade-in ${
            movementAlert.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-rose-100 border-rose-400 text-rose-950 font-bold"
          }`}
        >
          <div className="flex items-center gap-3">
            {movementAlert.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 animate-bounce" />
            )}
            <span>{movementAlert.text}</span>
          </div>
          <button
            onClick={() => setMovementAlert(null)}
            className="text-xs text-gray-500 hover:text-black font-semibold"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Scanner & Traveler Profile Section (Bento Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Scanner Card (Left 4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-[#052F31] flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#0C4A4E]" />
                ماسح الجوازات الإلكتروني
              </h3>
              <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-bold">
                e-MRZ / QR
              </span>
            </div>

            {/* Live Passports Selector */}
            <div>
              <label className="text-[11px] font-bold text-gray-600 block mb-1.5">
                الجوازات النشطة المسجلة بالنظام (اختيار سريع):
              </label>
              <div className="grid grid-cols-1 gap-1.5 text-xs max-h-40 overflow-y-auto pr-1">
                {availablePassports.length === 0 ? (
                  <p className="text-[11px] text-gray-400 p-2">لا توجد جوازات مسجلة حالياً.</p>
                ) : (
                  availablePassports.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setScannedPassportNumber(p.passportNumber);
                        handleScanPassport(p.passportNumber);
                      }}
                      className={`p-2 rounded-xl text-right border transition-all ${
                        scannedPassportNumber === p.passportNumber
                          ? "border-[#0C4A4E] bg-blue-50/70 text-[#052F31] font-bold"
                          : "border-gray-200 hover:bg-gray-50 text-gray-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="truncate max-w-[170px]">{p.fullName}</span>
                        <span className="font-mono text-[10px] text-gray-500">{p.passportNumber}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Manual Passport Number Search */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-600">أو إدخال رقم الجواز أو الرقم الوطني يدوياً:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoComplete="off"
                  value={scannedPassportNumber}
                  onChange={(e) => setScannedPassportNumber(e.target.value)}
                  placeholder="مثال: 05001000001 أو 01011135650"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-[#0C4A4E]"
                />
                <button
                  type="button"
                  onClick={() => handleScanPassport(scannedPassportNumber)}
                  className="px-3 py-2 bg-[#052F31] text-white rounded-xl text-xs font-bold hover:bg-[#0C4A4E] transition-colors"
                >
                  فحص
                </button>
              </div>
            </div>

            {/* Scanner Visual Frame */}
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center bg-gray-50/50 flex flex-col items-center justify-center relative overflow-hidden group">
              {isScanning ? (
                <div className="py-4 space-y-2">
                  <div className="w-12 h-12 border-4 border-[#0C4A4E] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-[#0C4A4E] font-bold animate-pulse">
                    جاري المسح وفحص القوائم...
                  </p>
                </div>
              ) : (
                <>
                  <Camera className="w-8 h-8 text-gray-400 mb-2 group-hover:text-[#0C4A4E] transition-colors" />
                  <p className="text-xs text-gray-500">
                    ضع جواز السفر أو رمز الاستجابة السريعة أمام القارئ
                  </p>
                  <button
                    type="button"
                    onClick={() => handleScanPassport(scannedPassportNumber)}
                    className="mt-3 px-4 py-1.5 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold transition-all"
                  >
                    إعادة المسح الضوئي
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Citizen Traveler Data Card (Right 8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col justify-between">
          <div>
            {/* Header & Watchlist Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4 mb-5">
              <div>
                <h3 className="text-base font-bold text-[#052F31]">
                  بيانات المسافر وصلاحية وثيقة السفر
                </h3>
                <p className="text-xs text-gray-500">
                  الفحص الأمني الموحد وقاعدة بيانات الهجرة والجوازات
                </p>
              </div>

              {activePassport ? (
                activePassport.isWatchlistBanned ? (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 animate-pulse text-xs font-black">
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    <span>ممنوع من السفر - مطلوب قضائياً</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>آمن للسفر (سجل سليم)</span>
                  </div>
                )
              ) : null}
            </div>

            {activePassport ? (
              <div className="space-y-5">
                {activePassport.isWatchlistBanned && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">تنبيه أمني عاجل صادر من الجهات القضائية المختصة:</div>
                      <div className="mt-0.5">{activePassport.watchlistReason}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {/* Photo */}
                  <div className="w-28 h-36 rounded-xl border border-gray-200 overflow-hidden bg-gray-100 shrink-0 shadow-sm relative flex items-center justify-center">
                    {activePassport.photoUrl ? (
                      <img
                        src={activePassport.photoUrl}
                        alt={activePassport.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-400 gap-1 p-2 text-center">
                        <User className="w-8 h-8 text-gray-300" />
                        <span className="text-[10px]">صورة رسمية</span>
                      </div>
                    )}
                  </div>

                  {/* Grid details */}
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">الاسم الرباعي للمسافر:</span>
                      <p className="font-bold text-gray-900 text-sm mt-0.5">
                        {activePassport.fullName}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">رقم جواز السفر:</span>
                      <p className="font-bold text-[#052F31] font-mono text-sm mt-0.5">
                        {activePassport.passportNumber}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">الرقم الوطني:</span>
                      <p className="font-bold text-gray-800 font-mono mt-0.5">
                        {activePassport.nationalNumber}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">تاريخ الانتهاء:</span>
                      <p className="font-bold text-gray-800 font-mono mt-0.5">
                        <span dir="ltr">{formatDate(activePassport.expiryDate)}</span>
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">جهة الإصدار:</span>
                      <p className="font-bold text-gray-800 mt-0.5">
                        {activePassport.issuingBranchName}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-gray-400 text-[10px]">نوع الجواز:</span>
                      <p className="font-bold text-[#0C4A4E] mt-0.5">
                        {activePassport.passportTypeLabel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-10 text-center text-xs text-gray-400">
                قم بمسح الجواز أو اختيار مسافر لعرض ملفه الأمني.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Movement Recording Form (Stitch Screen 15) */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-5">
          <div className="p-2 rounded-xl bg-[#0C4A4E]/10 text-[#0C4A4E]">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#052F31]">تسجيل حركة العبور وختم الجواز</h3>
            <p className="text-xs text-gray-500">
              تسجيل خروج أو قدوم المسافر وتوثيق بيانات الرحلة والمنفذ
            </p>
          </div>
        </div>

        <form onSubmit={handleRecordMovement} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Movement Type Toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">نوع الحركة:</label>
              <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMovementType("Exit")}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                    movementType === "Exit"
                      ? "bg-[#052F31] text-white shadow-sm"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>مغادرة (خروج)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMovementType("Entry")}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                    movementType === "Entry"
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>قدوم (دخول)</span>
                </button>
              </div>
            </div>

            {/* Port Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">المنفذ الحدودي *</label>
              <select
                required
                value={selectedPort}
                onChange={(e) => {
                  setSelectedPort(e.target.value);
                  setPortType(e.target.value.includes("مطار") ? "Airport" : "LandPort");
                }}
                className="w-full p-2.5 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:border-[#0C4A4E] bg-white"
              >
                <option value="" disabled>اختر المنفذ الحدودي...</option>
                <option value="مطار صنعاء الدولي">مطار صنعاء الدولي (جوي)</option>
                <option value="مطار عدن الدولي">مطار عدن الدولي (جوي)</option>
                <option value="منفذ الوديعة البري">منفذ الوديعة البري (بري)</option>
                <option value="منفذ شحن البري">منفذ شحن البري (بري)</option>
                <option value="ميناء عدن البحري">ميناء عدن البحري (بحري)</option>
              </select>
            </div>

            {/* Destination/Origin Country */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">
                {movementType === "Entry" ? "بلد القدوم *" : "وجهة السفر (المقصد) *"}
              </label>
              <select
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:border-[#0C4A4E] bg-white"
              >
                <option value="" disabled>اختر الدولة...</option>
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
              <label className="text-xs font-bold text-gray-700">رقم الرحلة / المركبة:</label>
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="مثال: IY-601 أو لوحة رقم 12345"
                className="w-full p-2.5 rounded-xl border border-gray-200 text-xs font-mono font-bold focus:outline-none focus:border-[#0C4A4E] bg-white"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-[11px] text-gray-500">
              ضابط المنفذ المعتمد: <strong>{user?.fullName || "ضابط الجوازات المناوب"}</strong> • التوثيق أوتوماتيكي ومربوط بالغرفة المركزية
            </div>

            <button
              type="submit"
              disabled={submitting || !activePassport || !movementType || !selectedPort || !country}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 ${
                activePassport?.isWatchlistBanned
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-[#052F31] hover:bg-[#0C4A4E] text-white"
              } disabled:opacity-50`}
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
      </div>

      {/* Live Travel Records Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gray-50/50">
          <div>
            <h3 className="text-sm font-bold text-[#052F31] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#0C4A4E]" />
              سجل العبور اللحظي عبر المنافذ
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              كافة حركات السفر المسجلة حديثاً في منظومة الجوازات
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="البحث بالاسم أو رقم الجواز..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadTravelRecords()}
                className="pl-4 pr-9 py-2 rounded-xl border border-gray-200 text-xs w-full sm:w-56 focus:outline-none focus:border-[#0C4A4E] bg-white"
              />
            </div>

            <select
              value={movementFilter}
              onChange={(e) => setMovementFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none bg-white"
            >
              <option value="all">كل الحركات</option>
              <option value="Entry">دخول (قدوم)</option>
              <option value="Exit">خروج (مغادرة)</option>
            </select>

            <label className="flex items-center gap-1.5 text-xs text-rose-700 font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <span>تنبيهات أمنية فقط</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-gray-100/70 text-gray-700 font-bold border-b border-gray-200">
                <th className="py-3 px-5">اسم المسافر</th>
                <th className="py-3 px-5">رقم الجواز</th>
                <th className="py-3 px-5">نوع الحركة</th>
                <th className="py-3 px-5">المنفذ الحدودي</th>
                <th className="py-3 px-5">البلد والرحلة</th>
                <th className="py-3 px-5">الوقت والتاريخ</th>
                <th className="py-3 px-5">ضابط المنفذ</th>
                <th className="py-3 px-5 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400">
                    جاري تحميل سجلات السفر...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400">
                    لا توجد حركات عبور مسجلة.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr
                    key={r.id}
                    className={`hover:bg-[#F1F6F4] transition-colors ${
                      r.isFlagged ? "bg-rose-50/40" : ""
                    }`}
                  >
                    <td className="py-3 px-5 font-semibold text-gray-900">{r.fullName}</td>
                    <td className="py-3 px-5 font-mono font-bold text-[#052F31]">
                      {r.passportNumber}
                    </td>
                    <td className="py-3 px-5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          r.movementType === "Entry"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-blue-50 text-blue-800 border border-blue-200"
                        }`}
                      >
                        {r.movementType === "Entry" ? (
                          <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3 text-blue-600" />
                        )}
                        {r.movementType === "Entry" ? "قدوم" : "مغادرة"}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-gray-700">{r.portName}</td>
                    <td className="py-3 px-5 text-gray-700">
                      <div>{r.destinationOrOriginCountry}</div>
                      {r.flightOrVehicleNumber && (
                        <div className="text-[10px] text-gray-400 font-mono">
                          {r.flightOrVehicleNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-5 text-gray-500 tabular-nums font-mono" dir="ltr">
                      {formatDateTime(r.timestamp)}
                    </td>
                    <td className="py-3 px-5 text-gray-600">{r.officerName}</td>
                    <td className="py-3 px-5 text-center">
                      {r.isFlagged ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                          <ShieldAlert className="w-3 h-3 text-rose-600" />
                          حظر أمني
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          نظامي
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
