"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  UserCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  CreditCard,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { CitizenCivilRecord } from "@/types/civilRegistry";
import {
  apiGetCitizenAccountStatus,
  CitizenAccountStatusDto,
} from "@/lib/api/authService";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";

function ActivationsContent() {
  const searchParams = useSearchParams();
  const initialNid = searchParams.get("nid") || "";
  const { user } = useAuth();
  const { toast } = useNotification();

  const [nationalIdSearch, setNationalIdSearch] = useState(initialNid);
  const [searching, setSearching] = useState(false);
  const [citizen, setCitizen] = useState<CitizenCivilRecord | null>(null);
  const [hasIdCard, setHasIdCard] = useState<boolean>(false);
  const [accountInfo, setAccountInfo] = useState<CitizenAccountStatusDto | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Activation state
  const [activating, setActivating] = useState(false);

  const showNotification = (
    type: "success" | "error" | "info",
    message: string
  ) => {
    if (type === "success") {
      toast.success(message);
    } else if (type === "error") {
      toast.error(message);
    } else {
      toast.info(message);
    }
  };

  const handleSearch = async (nidToSearch?: string) => {
    const q = (nidToSearch || nationalIdSearch).trim();
    if (!q) {
      showNotification("error", "يرجى إدخال الرقم الوطني للمواطن (11 خانة).");
      return;
    }

    setSearching(true);
    setNotFound(false);
    setCitizen(null);
    setHasIdCard(false);
    setAccountInfo(null);

    try {
      const [found, accountRes] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(q).catch(() => null),
        apiGetCitizenAccountStatus(q).catch(() => null),
      ]);

      const acc = accountRes && accountRes.isSuccess && accountRes.data ? accountRes.data : null;
      if (acc) {
        setAccountInfo(acc);
      }

      if (found) {
        setHasIdCard(true);
        found.accountStatus = acc?.hasRegisteredAccount
          ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
          : ("PendingActivation" as const);
        setCitizen(found);
      } else if (acc) {
        setHasIdCard(false);
        const fallbackCitizen: CitizenCivilRecord = {
          id: acc.personId || acc.userId || "",
          nationalNumber: acc.nationalNumber,
          firstName: acc.personFullName?.split(" ")[0] || "",
          fatherName: acc.personFullName?.split(" ")[1] || "",
          grandfatherName: acc.personFullName?.split(" ")[2] || "",
          familyName: acc.personFullName?.split(" ")[3] || "",
          fullName: acc.personFullName || "مواطن مسجل",
          motherName: "غير مسجل",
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
          accountStatus: acc.hasRegisteredAccount
            ? ((acc.status as CitizenCivilRecord["accountStatus"]) || "PendingActivation")
            : ("PendingActivation" as const),
          phoneNumber: acc.phoneNumber || "",
          email: acc.email || "",
          biometricRegistered: true,
          createdAt: acc.createdAt || new Date().toISOString(),
        };
        setCitizen(fallbackCitizen);
      } else {
        setNotFound(true);
      }
    } catch (err) {
      console.error(err);
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (initialNid) {
      handleSearch(initialNid);
    }
  }, [initialNid]);

  // Confirm Activation
  const handleActivateCitizen = async () => {
    if (!citizen) return;
    if (!accountInfo?.hasRegisteredAccount) {
      showNotification("error", "المواطن لم يقم بإنشاء حساب في تطبيق هويتي بعد.");
      return;
    }

    setActivating(true);
    try {
      const res = await civilRegistryService.activateAccount({
        nationalNumber: citizen.nationalNumber,
        branchId: user?.branchId || "",
        officerUserId: user?.nationalNumber || "",
        biometricMatched: true,
      });

      setCitizen((prev) =>
        prev ? { ...prev, ...(res.citizen?.nationalNumber ? res.citizen : {}), accountStatus: "Active" } : prev
      );
      setAccountInfo((prev) =>
        prev
          ? {
              ...prev,
              status: "Active",
              activatedAt: new Date().toISOString(),
            }
          : prev
      );
      showNotification("success", res.message);
    } catch (err: any) {
      showNotification("error", err.message || "فشلت عملية التفعيل.");
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">


      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#052F31]"></span>
          <span className="text-xs font-bold text-[#052F31] uppercase tracking-wider">
            بوابة التحقق الحضوري الميداني
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-[#052F31]">
          تفعيل حسابات المواطنين (In-Person Account Activation)
        </h1>
        <p className="text-sm text-[#41484d] mt-1">
          التحقق من بيانات المواطن الحاضر في الفرع بالرقم الوطني لتفعيل دخوله إلى تطبيق هويتي الرقمي.
        </p>
      </div>

      {/* Search Bar (Stitch Screen 02) */}
      <div className="bg-white rounded-2xl border border-[#e0e3e5] p-6 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full relative">
            <label className="block text-xs font-bold text-[#052F31] mb-1.5">
              رقم الهوية الوطنية للمواطن (11 رقماً)
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={11}
                value={nationalIdSearch}
                onChange={(e) => setNationalIdSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="أدخل الرقم الوطني للمواطن (11 رقماً)..."
                className="w-full bg-[#f7f9fb] border border-[#c0c7ce] rounded-xl px-4 py-3.5 text-base font-mono font-bold text-[#191c1e] placeholder:text-slate-400 focus:outline-none focus:border-[#0C4A4E] focus:ring-1 focus:ring-[#0C4A4E] transition-all"
              />
              <span className="absolute left-4 top-3.5 text-xs text-slate-400 font-mono">
                {nationalIdSearch.length}/11
              </span>
            </div>
          </div>

          <button
            onClick={() => handleSearch()}
            disabled={searching}
            className="w-full md:w-auto bg-[#052F31] hover:bg-[#0C4A4E] text-white px-8 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50"
          >
            {searching ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <Search className="w-5 h-5" />
            )}
            <span>بحث عن السجل المدني</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="space-y-6">
          {notFound ? (
            <div className="bg-white rounded-2xl border border-dashed border-rose-200 p-12 text-center">
              <XCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">
                لم يتم العثور على سجل بالرقم الوطني المدخل
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تأكد من كتابة الرقم الوطني بشكل صحيح أو مراجعة قيود إصدار البطاقة الأولى.
              </p>
            </div>
          ) : citizen ? (
            <>
              {/* Profile Card */}
              <div className="bg-white rounded-2xl border border-[#e0e3e5] p-6 shadow-xs relative">
                {/* Status Badge */}
                <div className="absolute top-6 left-6">
                  {!accountInfo?.hasRegisteredAccount ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>بدون حساب رقمي</span>
                    </span>
                  ) : accountInfo.status === "Active" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>الحساب مفعل ونشط</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs animate-pulse">
                      <Clock className="w-3.5 h-3.5" />
                      <span>غير مفعل - بانتظار التحقق</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-6">
                  {/* Photo */}
                  <div className="w-32 h-40 rounded-xl overflow-hidden border-2 border-slate-200 shadow-sm shrink-0 bg-slate-100 relative flex items-center justify-center">
                    {citizen.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(citizen.photoUrl)}
                        alt={citizen.fullName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          const fallback = e.currentTarget.parentElement?.querySelector(".fallback-photo-placeholder");
                          if (fallback) fallback.classList.remove("hidden");
                        }}
                      />
                    ) : null}
                    <div
                      className={`fallback-photo-placeholder w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-2 text-center ${
                        citizen.photoUrl ? "hidden" : ""
                      }`}
                    >
                      <UserCheck className="w-10 h-10 text-slate-300 mb-1" />
                      <span className="text-[11px] font-medium text-slate-400 leading-tight">
                        لا توجد صورة مسجلة
                      </span>
                    </div>
                  </div>

                  {/* Info Table */}
                  <div className="flex-1 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#052F31]">
                        {citizen.fullName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        الرقم الوطني الموحد:{" "}
                        <strong className="font-mono text-[#0C4A4E]">
                          {citizen.nationalNumber}
                        </strong>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-xs pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500 block">اسم الأم:</span>
                        <strong className="text-slate-800">{citizen.motherName}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">تاريخ ومحل الميلاد:</span>
                        <strong className="text-slate-800">
                          <span dir="ltr" className="font-mono inline-block">{formatDate(citizen.dateOfBirth)}</span> ({citizen.placeOfBirth})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">الجنسية والحالة الاجتماعية:</span>
                        <strong className="text-slate-800">
                          {citizen.nationality} - {citizen.maritalStatus === "Married" ? "متزوج" : "أعزب"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">فصيلة الدم:</span>
                        <strong className="text-rose-700 font-mono font-bold">
                          {citizen.bloodType}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">محل الإقامة الحالي:</span>
                        <strong className="text-slate-800">
                          {citizen.governorate} - {citizen.district}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">رقم هاتف التواصل:</span>
                        <strong className="font-mono text-slate-800">
                          {citizen.phoneNumber}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Account Status Card from Identity */}
              <div className="bg-white rounded-2xl border border-[#e0e3e5] p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-[#052F31]" />
                    <h4 className="text-sm font-bold text-[#052F31]">
                      حالة الحساب الرقمي في تطبيق هويتي
                    </h4>
                  </div>
                  {accountInfo?.hasRegisteredAccount ? (
                    accountInfo.status === "Active" ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>مفعل ونشط</span>
                      </span>
                    ) : accountInfo.status === "PendingActivation" ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold animate-pulse">
                        <Clock className="w-3.5 h-3.5" />
                        <span>بانتظار التفعيل الحضوري</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{accountInfo.status}</span>
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>غير مسجل عبر التطبيق</span>
                    </span>
                  )}
                </div>

                {accountInfo?.hasRegisteredAccount ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-slate-500 block">البريد الإلكتروني المسجل:</span>
                      <strong className="text-slate-800 font-mono">
                        {accountInfo.email || "غير مسجل"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">رقم هاتف التطبيق:</span>
                      <strong className="text-slate-800 font-mono">
                        {accountInfo.phoneNumber || "غير مسجل"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">تاريخ التسجيل / التفعيل:</span>
                      <strong className="text-slate-800 font-mono">
                        {accountInfo.activatedAt ? (
                          <>
                            مفعل: <span dir="ltr" className="inline-block">{formatDate(accountInfo.activatedAt)}</span>
                          </>
                        ) : accountInfo.createdAt ? (
                          <>
                            مسجل: <span dir="ltr" className="inline-block">{formatDate(accountInfo.createdAt)}</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-amber-700 bg-amber-50/60 p-3 rounded-xl border border-amber-200">
                    لم يقم المواطن بإنشاء حساب إلكتروني عبر تطبيق هويتي حتى الآن. يمكن تفعيل حسابه بعد أن يكمل التسجيل الأولي من التطبيق، أو يتم تفعيله مسبقاً وسيرتبط حسابه تلقائياً عند التسجيل.
                  </p>
                )}
              </div>

              {/* Missing National ID Card Shortcut (prevents duplicate identities) */}
              {!hasIdCard && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <CreditCard className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">هذا المواطن مقيد في السجل المدني ولا يملك بطاقة شخصية سارية بعد.</p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        لتجنب إنشاء رقم وطني ثانٍ، أصدر له البطاقة الشخصية على نفس رقمه الوطني ({citizen.nationalNumber}).
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/civil-registry/id-cards?nid=${encodeURIComponent(citizen.nationalNumber)}`}
                    className="px-4 py-2.5 rounded-xl bg-[#0C4A4E] hover:bg-[#052F31] text-white text-xs font-bold shrink-0 text-center transition-colors"
                  >
                    إصدار بطاقة شخصية بنفس الرقم الوطني
                  </Link>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 pt-2">
                {!accountInfo?.hasRegisteredAccount ? (
                  <div className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3 text-slate-700 text-xs font-bold">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                    <span>
                      يجب على المواطن أولاً التسجيل برقم هويته ({citizen.nationalNumber}) عبر تطبيق هويتي، ثم تفعيله هنا.
                    </span>
                  </div>
                ) : accountInfo.status !== "Active" ? (
                  <button
                    onClick={handleActivateCitizen}
                    disabled={activating}
                    className="flex-1 bg-[#005539] hover:bg-[#003c27] text-white py-4 px-6 rounded-xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 cursor-pointer"
                  >
                    {activating ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      <UserCheck className="w-5 h-5" />
                    )}
                    <span>تفعيل الحساب الرقمي للمواطن (موافق)</span>
                  </button>
                ) : (
                  <div className="w-full p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-xs font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>
                      هذا الحساب مفعل بالفعل ومصرح له بالدخول لخدمات تطبيق هويتي.
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-[#e0e3e5] p-12 text-center">
              <UserCheck className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-base font-bold text-slate-700">
                أدخل الرقم الوطني للمواطن لبدء عملية التفعيل
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                يقوم النظام بالتحقق التلقائي من السجل المدني وبيانات الحساب الرقمي للمواطن لتفعيل حسابه.
              </p>
            </div>
          )}
      </div>
    </div>
  );
}

export default function CivilRegistryActivationsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-slate-500">جاري التحميل...</div>}>
      <ActivationsContent />
    </Suspense>
  );
}
