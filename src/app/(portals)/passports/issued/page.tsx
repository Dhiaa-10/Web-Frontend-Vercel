"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  BookOpenCheck,
  Search,
  ShieldAlert,
  Building2,
  QrCode,
  Eye,
  RefreshCw,
  X,
  Printer,
  CheckCircle2,
  PlusCircle,
  History,
  RotateCcw,
  AlertCircle,
  Upload,
  Camera,
  Loader2,
  User,
} from "lucide-react";
import { passportsService } from "@/lib/api/passportsService";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { PassportRecord, PassportType } from "@/types/passports";
import {
  CitizenCivilRecord,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "@/types/civilRegistry";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import { QrCodeModal } from "@/components/shared/QrCodeModal";
import { RemainingDurationBadge } from "@/components/shared/RemainingDurationBadge";
import { formatDate, evaluateStoredPhotoValidity } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";
import { ServiceIconTile, HW_ICON_CONTROL, HW_ICON_ROW } from "@/components/ui";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

function CitizenDossierPreview({
  citizen,
  existingPassport,
}: {
  citizen: CitizenCivilRecord;
  existingPassport?: PassportRecord | null;
}) {
  const addressParts = [citizen.governorate, citizen.district, citizen.addressDetails].filter(Boolean);
  const genderLabel = citizen.gender ? GENDER_LABELS[citizen.gender] : "";
  const maritalLabel = citizen.maritalStatus
    ? MARITAL_STATUS_LABELS[citizen.maritalStatus]
    : "";

  return (
    <div className="hw-mint-card rounded-2xl p-3.5 space-y-2.5 text-xs border border-[#147A77]/20 dark:border-white/[0.08]">
      <div className="flex items-center justify-between gap-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-[#126B58] dark:text-[#20C373] shrink-0" />
          <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
            {citizen.fullName || citizen.nationalNumber}
          </span>
        </div>
        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] text-[#0C4A4E] dark:text-[#F4F7F7] border border-[#EAEAEA] dark:border-white/[0.08] shrink-0">
          {citizen.nationalNumber}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">تاريخ الميلاد</span>
          <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
            {formatDate(citizen.dateOfBirth)}
          </span>
        </div>
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">محل الميلاد</span>
          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
            {citizen.placeOfBirth || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">الجنس / الفصيلة</span>
          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
            {[genderLabel, citizen.bloodType].filter(Boolean).join(" • ") || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">الحالة الاجتماعية</span>
          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
            {maritalLabel || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">اسم الأم</span>
          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
            {citizen.motherName || "—"}
          </span>
        </div>
        <div>
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">رقم الهاتف</span>
          <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
            {citizen.phoneNumber || "—"}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-3">
          <span className="text-[#456A6D] dark:text-[#8E9B9D] block text-[10px]">محل السكن والعنوان</span>
          <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
            {addressParts.length > 0 ? addressParts.join(" - ") : "—"}
          </span>
        </div>
      </div>

      {existingPassport && (
        <div className="pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#456A6D] dark:text-[#8E9B9D]">
            آخر جواز مسجل:{" "}
            <strong className="font-mono text-[#0C4A4E] dark:text-[#F4F7F7]">
              {existingPassport.passportNumber}
            </strong>{" "}
            ({existingPassport.passportTypeLabel})
          </span>
          <span className="font-mono text-[10px] text-[#456A6D] dark:text-[#8E8F9D]" dir="ltr">
            ينتهي: {formatDate(existingPassport.expiryDate)}
          </span>
        </div>
      )}
    </div>
  );
}

interface PassportActionFormState {
  nationalNumber: string;
  passportType: PassportType | "";
  photoUrl: string;
}

const EMPTY_PASSPORT_FORM: PassportActionFormState = {
  nationalNumber: "",
  passportType: "",
  photoUrl: "",
};

export default function IssuedPassportsPage() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [passports, setPassports] = useState<PassportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewScope, setViewScope] = useState<"branch" | "all">("branch");
  const [selectedPassport, setSelectedPassport] = useState<PassportRecord | null>(null);
  const [ePassportModalOpen, setEPassportModalOpen] = useState(false);
  const [qrModalPassport, setQrModalPassport] = useState<PassportRecord | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const [issueForm, setIssueForm] = useState<PassportActionFormState>({ ...EMPTY_PASSPORT_FORM });
  const [issueCitizen, setIssueCitizen] = useState<CitizenCivilRecord | null>(null);
  const [issueExistingPassport, setIssueExistingPassport] = useState<PassportRecord | null>(null);
  const [issueLookupLoading, setIssueLookupLoading] = useState(false);

  const [renewForm, setRenewForm] = useState<PassportActionFormState>({ ...EMPTY_PASSPORT_FORM });
  const [renewCitizen, setRenewCitizen] = useState<CitizenCivilRecord | null>(null);
  const [renewExistingPassport, setRenewExistingPassport] = useState<PassportRecord | null>(null);
  const [renewLookupLoading, setRenewLookupLoading] = useState(false);

  const [issueLookupPassport, setIssueLookupPassport] = useState<PassportRecord | null>(null);
  const [renewLookupPassport, setRenewLookupPassport] = useState<PassportRecord | null>(null);

  const openIssueModal = () => {
    setIssueForm({ ...EMPTY_PASSPORT_FORM });
    setIssueLookupPassport(null);
    setIssueCitizen(null);
    setIssueExistingPassport(null);
    setIssueLookupLoading(false);
    setModalError(null);
    setAlertFeedback(null);
    setIssueModalOpen(true);
  };

  const closeIssueModal = () => {
    setIssueModalOpen(false);
    setIssueForm({ ...EMPTY_PASSPORT_FORM });
    setIssueLookupPassport(null);
    setIssueCitizen(null);
    setIssueExistingPassport(null);
    setIssueLookupLoading(false);
    setModalError(null);
  };

  const openRenewModal = () => {
    setRenewForm({ ...EMPTY_PASSPORT_FORM });
    setRenewLookupPassport(null);
    setRenewCitizen(null);
    setRenewExistingPassport(null);
    setRenewLookupLoading(false);
    setModalError(null);
    setAlertFeedback(null);
    setRenewModalOpen(true);
  };

  const closeRenewModal = () => {
    setRenewModalOpen(false);
    setRenewForm({ ...EMPTY_PASSPORT_FORM });
    setRenewLookupPassport(null);
    setRenewCitizen(null);
    setRenewExistingPassport(null);
    setRenewLookupLoading(false);
    setModalError(null);
  };

  const handleLookupForIssue = async (nidOverride?: string) => {
    const nid = (nidOverride ?? issueForm.nationalNumber).trim();
    if (!nid || nid.length !== 11) {
      setModalError("يرجى إدخال رقم وطني صحيح مكون من 11 خانة لاسترجاع البيانات.");
      return;
    }
    setIssueLookupLoading(true);
    setModalError(null);
    try {
      const [citizen, history] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(nid),
        passportsService.getPassportHistory(nid).catch(() => []),
      ]);
      const existing =
        history.find((p) => p.status === "Active") ||
        history[0] ||
        passports.find((p) => p.nationalNumber === nid) ||
        null;
      setIssueExistingPassport(existing);

      if (citizen) {
        setIssueCitizen(citizen);
        setIssueForm((prev) => ({
          ...prev,
          nationalNumber: nid,
        }));
        toast.info(`تم استرجاع بيانات المواطن: ${citizen.fullName || nid}`);
      } else if (existing) {
        setIssueCitizen({
          id: existing.personId,
          nationalNumber: existing.nationalNumber,
          firstName: "",
          fatherName: "",
          grandfatherName: "",
          familyName: "",
          fullName: existing.fullName,
          motherName: existing.motherName,
          dateOfBirth: existing.dateOfBirth,
          placeOfBirth: existing.placeOfBirth || "",
          gender: existing.gender,
          nationality: existing.nationality || "",
          maritalStatus: (existing.maritalStatus as CitizenCivilRecord["maritalStatus"]) || "",
          bloodType: existing.bloodGroup || "",
          governorate: existing.governorate || "",
          district: existing.district || "",
          addressDetails: existing.addressDetails || "",
          photoUrl: existing.photoUrl,
          rawPhotoUrl: existing.rawPhotoUrl,
          personStatus: "Active",
          accountStatus: "Active",
          phoneNumber: "",
          email: "",
          biometricRegistered: true,
          createdAt: existing.createdAt,
        });
        setIssueForm((prev) => ({
          ...prev,
          nationalNumber: nid,
        }));
        toast.info(`تم استرجاع بيانات المواطن من سجل الجوازات: ${existing.fullName}`);
      } else {
        setIssueCitizen(null);
        setModalError("لم يتم العثور على قيد مواطن مطابق لهذا الرقم الوطني في السجل المدني.");
      }
    } catch {
      setModalError("تعذر استرجاع بيانات المواطن من الخادم.");
    } finally {
      setIssueLookupLoading(false);
    }
  };

  const handleLookupForRenew = async (nidOverride?: string) => {
    const nid = (nidOverride ?? renewForm.nationalNumber).trim();
    if (!nid || nid.length !== 11) {
      setModalError("يرجى إدخال رقم وطني صحيح مكون من 11 خانة لاسترجاع البيانات.");
      return;
    }
    setRenewLookupLoading(true);
    setModalError(null);
    try {
      const [citizen, history] = await Promise.all([
        civilRegistryService.searchCitizenByNationalId(nid),
        passportsService.getPassportHistory(nid).catch(() => []),
      ]);
      const existing =
        history.find((p) => p.status === "Active") ||
        history[0] ||
        passports.find((p) => p.nationalNumber === nid) ||
        null;
      setRenewExistingPassport(existing);

      if (citizen || existing) {
        const resolvedCitizen: CitizenCivilRecord | null = citizen
          ? citizen
          : existing
          ? {
              id: existing.personId,
              nationalNumber: existing.nationalNumber,
              firstName: "",
              fatherName: "",
              grandfatherName: "",
              familyName: "",
              fullName: existing.fullName,
              motherName: existing.motherName,
              dateOfBirth: existing.dateOfBirth,
              placeOfBirth: existing.placeOfBirth || "",
              gender: existing.gender,
              nationality: existing.nationality || "",
              maritalStatus: (existing.maritalStatus as CitizenCivilRecord["maritalStatus"]) || "",
              bloodType: existing.bloodGroup || "",
              governorate: existing.governorate || "",
              district: existing.district || "",
              addressDetails: existing.addressDetails || "",
              photoUrl: existing.photoUrl,
              rawPhotoUrl: existing.rawPhotoUrl,
              personStatus: "Active",
              accountStatus: "Active",
              phoneNumber: "",
              email: "",
              biometricRegistered: true,
              createdAt: existing.createdAt,
            }
          : null;
        setRenewCitizen(resolvedCitizen);
        setRenewForm((prev) => ({
          ...prev,
          nationalNumber: nid,
          passportType: prev.passportType || existing?.passportType || "",
        }));
        toast.info(
          `تم استرجاع البيانات: ${resolvedCitizen?.fullName || existing?.fullName || nid}`
        );
      } else {
        setRenewCitizen(null);
        setModalError("لم يتم العثور على قيد مواطن أو جواز سابق لهذا الرقم الوطني.");
      }
    } catch {
      setModalError("تعذر استرجاع بيانات المواطن والجواز السابق من الخادم.");
    } finally {
      setRenewLookupLoading(false);
    }
  };

  const openRenewFromPassport = (pass: PassportRecord) => {
    setRenewForm({
      nationalNumber: pass.nationalNumber,
      passportType: pass.passportType,
      photoUrl: "",
    });
    setRenewLookupPassport(pass);
    setRenewExistingPassport(pass);
    setRenewCitizen(null);
    setModalError(null);
    setAlertFeedback(null);
    setRenewModalOpen(true);
    void handleLookupForRenew(pass.nationalNumber);
  };

  const [uploadingIssuePhoto, setUploadingIssuePhoto] = useState(false);
  const [uploadingRenewPhoto, setUploadingRenewPhoto] = useState(false);

  const handleIssuePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingIssuePhoto(true);
    try {
      const path = await filesService.uploadPhoto(file);
      setIssueForm((prev) => ({ ...prev, photoUrl: path }));
      setModalError(null);
      setAlertFeedback({ type: "success", message: "تم رفع صورة الجواز الشخصية بنجاح." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.";
      setAlertFeedback({ type: "error", message: msg });
    } finally {
      setUploadingIssuePhoto(false);
    }
  };

  const handleRenewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingRenewPhoto(true);
    try {
      const path = await filesService.uploadPhoto(file);
      setRenewForm((prev) => ({ ...prev, photoUrl: path }));
      setModalError(null);
      setAlertFeedback({ type: "success", message: "تم رفع الصورة الشخصية المحدثة للجواز بنجاح." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.";
      setAlertFeedback({ type: "error", message: msg });
    } finally {
      setUploadingRenewPhoto(false);
    }
  };

  const [historyNationalNumber, setHistoryNationalNumber] = useState("");
  const [historyRecords, setHistoryRecords] = useState<PassportRecord[]>([]);
  const [historyCitizen, setHistoryCitizen] = useState<CitizenCivilRecord | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showAlertFeedback = (type: "success" | "error", message: string) => {
    setAlertFeedback({ type, message });
    if (type === "success") {
      toast.success(message);
      setModalError(null);
    } else {
      toast.error(message);
      setModalError(message);
    }
  };

  const branchId = user?.branchId || "";

  const loadPassports = async () => {
    setLoading(true);
    try {
      const items = await passportsService.getPassports(
        search,
        statusFilter === "all" ? undefined : statusFilter
      );
      setPassports(items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPassports();
  }, [statusFilter]);

  useAutoRefresh(loadPassports);

  useEffect(() => {
    if (!issueModalOpen) return;
    const nn = issueForm.nationalNumber.trim();
    if (nn.length !== 11) {
      setIssueLookupPassport(null);
      return;
    }
    const localMatch = passports.find((p) => p.nationalNumber === nn) ?? null;
    setIssueLookupPassport(localMatch);

    let cancelled = false;
    passportsService
      .getPassportHistory(nn)
      .then((records) => {
        if (!cancelled && records.length > 0) {
          const latest = [...records].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];
          setIssueLookupPassport(latest);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [issueModalOpen, issueForm.nationalNumber, passports]);

  useEffect(() => {
    if (!renewModalOpen) return;
    const nn = renewForm.nationalNumber.trim();
    if (nn.length !== 11) {
      setRenewLookupPassport(null);
      return;
    }
    const localMatch = passports.find((p) => p.nationalNumber === nn) ?? null;
    setRenewLookupPassport(localMatch);

    let cancelled = false;
    passportsService
      .getPassportHistory(nn)
      .then((records) => {
        if (!cancelled && records.length > 0) {
          const latest = [...records].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];
          setRenewLookupPassport(latest);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [renewModalOpen, renewForm.nationalNumber, passports]);

  const issuePhotoValidity = React.useMemo(
    () => evaluateStoredPhotoValidity(issueLookupPassport?.photoUrl, issueLookupPassport?.photoUpdatedAt),
    [issueLookupPassport?.photoUrl, issueLookupPassport?.photoUpdatedAt]
  );
  const issuePhotoRequired =
    issuePhotoValidity.isExpired || Boolean(issueLookupPassport && !issuePhotoValidity.hasPhoto);

  const renewPhotoValidity = React.useMemo(
    () => evaluateStoredPhotoValidity(renewLookupPassport?.photoUrl, renewLookupPassport?.photoUpdatedAt),
    [renewLookupPassport?.photoUrl, renewLookupPassport?.photoUpdatedAt]
  );
  const renewPhotoRequired =
    renewPhotoValidity.isExpired || Boolean(renewLookupPassport && !renewPhotoValidity.hasPhoto);

  const branchPassports = React.useMemo(() => {
    if (!user || user.role === "SUPER_ADMIN" || viewScope === "all" || !user.branchId) {
      return passports;
    }
    const userBranchId = user.branchId.toLowerCase();
    const userBranchName = user.branchName?.trim().toLowerCase();
    return passports.filter(
      (p) =>
        (p.issuingBranchId && p.issuingBranchId.toLowerCase() === userBranchId) ||
        (userBranchName && p.issuingBranchName && p.issuingBranchName.trim().toLowerCase() === userBranchName)
    );
  }, [passports, user, viewScope]);

  const handleInspect = async (pass: PassportRecord) => {
    setSelectedPassport(pass);
    setEPassportModalOpen(true);
    try {
      const enriched = await passportsService.getPassportById(pass.id);
      if (enriched) {
        setSelectedPassport((prev) => (prev && prev.id === pass.id ? enriched : prev));
      }
    } catch {
      // keep initial record
    }
  };

  const handleOpenHistory = async (nationalNumber: string) => {
    setHistoryNationalNumber(nationalNumber);
    setHistoryCitizen(null);
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const [records, citizen] = await Promise.all([
        passportsService.getPassportHistory(nationalNumber),
        civilRegistryService.searchCitizenByNationalId(nationalNumber).catch(() => null),
      ]);
      setHistoryRecords(records);
      setHistoryCitizen(citizen);
    } catch (err) {
      console.error(err);
      setHistoryRecords([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.nationalNumber.trim()) return;
    if (!issueForm.passportType) {
      showAlertFeedback("error", "يرجى اختيار نوع الجواز المطلوب.");
      return;
    }
    if (!branchId) {
      showAlertFeedback("error", "لم يتم تحديد فرع الجوازات في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }

    const uploadedPhoto = issueForm.photoUrl.trim();
    if (
      uploadedPhoto &&
      issueLookupPassport?.photoUrl &&
      filesService.getFullUrl(uploadedPhoto) === filesService.getFullUrl(issueLookupPassport.photoUrl)
    ) {
      showAlertFeedback(
        "error",
        "لا يمكن إعادة استخدام نفس الصورة السابقة؛ يرجى رفع صورة شخصية جديدة ومختلفة."
      );
      return;
    }
    if (issuePhotoRequired && !uploadedPhoto) {
      showAlertFeedback(
        "error",
        issueLookupPassport && !issuePhotoValidity.hasPhoto
          ? "لا توجد صورة شخصية محفوظة للمواطن؛ يرجى رفع صورة شخصية جديدة."
          : "انتهت صلاحية الصورة الشخصية المحفوظة (تجاوزت 5 سنوات و6 أشهر أو تفتقر لتاريخ تحديث صالح). يرجى رفع صورة شخصية جديدة."
      );
      return;
    }

    setActionLoading(true);
    setModalError(null);
    setAlertFeedback(null);
    try {
      const newPass = await passportsService.issuePassport({
        nationalNumber: issueForm.nationalNumber.trim(),
        passportType: issueForm.passportType,
        photoUrl: uploadedPhoto || null,
        issuingBranchId: branchId,
      });

      showAlertFeedback(
        "success",
        `تم إصدار جواز السفر الإلكتروني بنجاح برقم: (${newPass?.passportNumber || "جديد"}) للمواطن: ${newPass?.personFullName || ""}`
      );
      closeIssueModal();
      await loadPassports();
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "فشل إصدار جواز السفر. تأكد من صحة الرقم الوطني وعدم وجود جواز سارٍ";
      showAlertFeedback("error", msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewForm.nationalNumber.trim()) return;
    if (!renewForm.passportType) {
      showAlertFeedback("error", "يرجى اختيار نوع الجواز المطلوب.");
      return;
    }
    if (!branchId) {
      showAlertFeedback("error", "لم يتم تحديد فرع الجوازات في الجلسة الحالية. يرجى إعادة تسجيل الدخول.");
      return;
    }

    const uploadedPhoto = renewForm.photoUrl.trim();
    if (
      uploadedPhoto &&
      renewLookupPassport?.photoUrl &&
      filesService.getFullUrl(uploadedPhoto) === filesService.getFullUrl(renewLookupPassport.photoUrl)
    ) {
      showAlertFeedback(
        "error",
        "لا يمكن إعادة استخدام نفس الصورة السابقة؛ يرجى رفع صورة شخصية جديدة ومختلفة."
      );
      return;
    }
    if (renewPhotoRequired && !uploadedPhoto) {
      showAlertFeedback(
        "error",
        renewLookupPassport && !renewPhotoValidity.hasPhoto
          ? "لا توجد صورة شخصية محفوظة للمواطن؛ يرجى رفع صورة شخصية جديدة لإتمام التجديد."
          : "انتهت صلاحية الصورة الشخصية المحفوظة (تجاوزت 5 سنوات و6 أشهر أو تفتقر لتاريخ تحديث صالح). يرجى رفع صورة شخصية جديدة لإتمام التجديد."
      );
      return;
    }

    setActionLoading(true);
    setModalError(null);
    setAlertFeedback(null);
    try {
      const renewedPass = await passportsService.renewPassport({
        nationalNumber: renewForm.nationalNumber.trim(),
        issuingBranchId: branchId,
        passportType: renewForm.passportType,
        photoUrl: uploadedPhoto || null,
      });

      showAlertFeedback(
        "success",
        `تم تجديد جواز السفر بنجاح برقم جديد: (${renewedPass?.passportNumber || ""}) للمواطن: ${renewedPass?.personFullName || ""}`
      );
      closeRenewModal();
      await loadPassports();
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "فشل تجديد جواز السفر. تأكد من وجود سجل للجواز سابقاً";
      showAlertFeedback("error", msg);
    } finally {
      setActionLoading(false);
    }
  };

  const activeCount = branchPassports.filter((p) => p.status === "Active").length;
  const expiredOrCanceledCount = branchPassports.filter((p) => p.status !== "Active").length;
  const bannedCount = branchPassports.filter((p) => p.isWatchlistBanned).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BentoCard className="p-6 rounded-xl border border-[#EAEAEA] dark:border-white/[0.08] shadow-none flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full hw-gold-badge text-xs font-bold mb-2">
            <span className="hw-gold-dot" />
            <span>السجل العام للجوازات الإلكترونية الصادرة</span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7]">
            سجل الجوازات الإلكترونية المعتمدة
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-1">
            {user?.role !== "SUPER_ADMIN"
              ? "الأرشيف الرسمي المعتمد لجوازات السفر الصادرة من هذا الفرع"
              : "الأرشيف الموحد لكافة جوازات السفر الصادرة من جميع فروع الجمهورية والمنافذ الرسمية"}
          </p>
          {user?.role !== "SUPER_ADMIN" && user?.branchName && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#126B58]/10 dark:bg-[#20C373]/15 border border-[#126B58]/20 dark:border-[#20C373]/25 text-[#126B58] dark:text-[#20C373] text-xs font-bold mt-2.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {viewScope === "branch"
                  ? `نطاق العرض محدد بجوازات فرع: ${user.branchName}`
                  : "نطاق العرض: كافة فروع مصلحة الهجرة والجوازات"}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button onClick={openIssueModal} className="hw-coral-btn text-xs">
            <PlusCircle className="w-4 h-4" />
            <span>إصدار جواز سفر جديد</span>
          </button>

          <button onClick={openRenewModal} className="hw-pill-btn text-xs">
            <RotateCcw className={`w-4 h-4 ${HW_ICON_CONTROL}`} />
            <span>تجديد جواز سفر</span>
          </button>

          <button
            onClick={loadPassports}
            disabled={loading}
            className="hw-pill-btn text-xs"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${HW_ICON_CONTROL} ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StaggerItem className="sm:col-span-3 lg:col-span-2">
          <BentoCard
            interactive
            className="relative overflow-hidden p-5 rounded-xl border border-[#147A77]/25 dark:border-white/[0.08] shadow-none h-full flex flex-col justify-between"
          >
            <span aria-hidden="true" className="hw-gold-accent-line" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                إجمالي الجوازات بالنطاق
              </span>
              <span className="hw-gold-badge text-[10px]">معتمد</span>
            </div>
            <div className="text-3xl md:text-4xl font-black text-[#163D42] dark:text-[#F4F7F7] tabular-nums mt-1.5">
              <AnimatedCounter value={branchPassports.length} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              جوازات سارية المفعول
            </span>
            <div className="text-2xl font-bold text-[#126B58] dark:text-[#20C373] tabular-nums mt-1.5">
              <AnimatedCounter value={activeCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              منتهية أو ملغاة
            </span>
            <div className="text-2xl font-bold text-[#C29B48] dark:text-[#D9B462] tabular-nums mt-1.5">
              <AnimatedCounter value={expiredOrCanceledCount} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            interactive
            className="p-4 rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none h-full flex flex-col justify-between"
          >
            <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#8E9B9D]">
              مدرجة بقائمة الحظر
            </span>
            <div className="text-2xl font-bold text-[#C8433E] dark:text-[#FF5A52] tabular-nums mt-1.5">
              <AnimatedCounter value={bannedCount} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <AnimatePresence>
        {alertFeedback && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_SMOOTH }}
            className={`p-4 rounded-xl shadow-none flex items-center justify-between text-xs font-semibold border ${
              alertFeedback.type === "success"
                ? "bg-[#126B58]/10 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border-[#126B58]/20 dark:border-[#20C373]/25"
                : "bg-[#C8433E]/10 dark:bg-[#FF5A52]/12 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/20 dark:border-[#FF5A52]/25"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {alertFeedback.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" />
              )}
              <span>
                {typeof alertFeedback.message === "string"
                  ? alertFeedback.message
                  : "تمت العملية بنجاح"}
              </span>
            </div>
            <button
              onClick={() => setAlertFeedback(null)}
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X className={`w-4 h-4 ${HW_ICON_CONTROL}`} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <BentoCard variant="subtle" className="hw-filter-bar !rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="relative w-full lg:w-80">
          <Search className={`w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 ${HW_ICON_CONTROL} opacity-60 pointer-events-none`} />
          <input
            type="text"
            placeholder="البحث برقم الجواز، الاسم، أو الرقم الوطني..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadPassports()}
            className="hw-filter-input w-full !pr-10 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto overflow-x-auto hw-no-scrollbar text-xs">
          {user?.role !== "SUPER_ADMIN" && (
            <div className="hw-segmented">
              <button
                type="button"
                onClick={() => setViewScope("branch")}
                aria-pressed={viewScope === "branch"}
                data-active={viewScope === "branch"}
                className="hw-pill-btn !py-1 !px-3 text-xs"
              >
                فرعنا فقط
              </button>
              <button
                type="button"
                onClick={() => setViewScope("all")}
                aria-pressed={viewScope === "all"}
                data-active={viewScope === "all"}
                className="hw-pill-btn !py-1 !px-3 text-xs"
              >
                كافة الفروع
              </button>
            </div>
          )}

          {[
            { label: "كافة الجوازات", value: "all" },
            { label: "سارية المفعول", value: "Active" },
            { label: "منتهية الصلاحية", value: "Expired" },
            { label: "ملغاة أو تالفة", value: "Canceled" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              aria-pressed={statusFilter === tab.value}
              data-active={statusFilter === tab.value}
              className="hw-pill-btn !py-1.5 !px-3.5 text-xs"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </BentoCard>

      {loading ? (
        <BentoCard className="py-16 rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none text-center text-xs text-[#456A6D] dark:text-[#8E9B9D] flex flex-col items-center gap-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[#147A77] dark:text-[#4ECDC4]" />
          <span>جاري تحميل سجلات الجوازات...</span>
        </BentoCard>
      ) : branchPassports.length === 0 ? (
        <BentoCard className="py-16 rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none text-center text-xs text-[#456A6D] dark:text-[#8E9B9D]">
          {user?.role !== "SUPER_ADMIN"
            ? "لا توجد جوازات صادرة من هذا الفرع مطابقة لمعايير البحث."
            : "لا توجد جوازات مطابقة لمعايير البحث."}
        </BentoCard>
      ) : (
        <StaggerGrid
          key={`${statusFilter}-${viewScope}-${branchPassports.length}`}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {branchPassports.map((pass) => (
            <StaggerItem key={pass.id}>
              <BentoCard
                interactive
                className="rounded-xl border border-[#EAEAEA]/70 dark:border-white/[0.08] shadow-none p-5 h-full flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3.5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-14 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#EAEAEA] dark:border-white/[0.08] overflow-hidden shrink-0 relative flex items-center justify-center">
                        {pass.photoUrl ? (
                          <img
                            src={filesService.getFullUrl(pass.photoUrl)}
                            alt={pass.fullName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                              const fallback = (e.target as HTMLElement)
                                .nextElementSibling as HTMLElement;
                              if (fallback) fallback.style.display = "flex";
                            }}
                          />
                        ) : null}
                        <div
                          className={`w-full h-full flex flex-col items-center justify-center bg-[#0C4A4E]/8 dark:bg-[#212A2D] text-[#0C4A4E] dark:text-[#F4F7F7] font-bold text-xs ${
                            pass.photoUrl ? "hidden" : "flex"
                          }`}
                        >
                          {pass.fullName ? pass.fullName.trim().charAt(0) : "ج"}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] group-hover:text-[#0C4A4E] dark:group-hover:text-[#4ECDC4] transition-colors">
                          {pass.fullName}
                        </h4>
                        <p className="text-[11px] font-mono tabular-nums text-[#0C4A4E] dark:text-[#4ECDC4] font-bold mt-0.5">
                          {pass.passportNumber}
                        </p>
                        <p className="text-[10px] text-[#456A6D] dark:text-[#8E8F90] font-mono tabular-nums">
                          رقم وطني: {pass.nationalNumber}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                        pass.status === "Active"
                          ? "bg-[#126B58]/12 dark:bg-[#20C373]/15 text-[#126B58] dark:text-[#20C373] border-[#126B58]/25 dark:border-[#20C373]/25"
                          : pass.status === "Expired"
                          ? "bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#C29B48] dark:text-[#D9B462] border-[#C29B48]/25 dark:border-[#D9B462]/25"
                          : "bg-[#C8433E]/12 dark:bg-[#FF5A52]/15 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/25 dark:border-[#FF5A52]/25"
                      }`}
                    >
                      {pass.status === "Active"
                        ? "ساري"
                        : pass.status === "Expired"
                        ? "منتهي"
                        : "ملغي"}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                        نوع الجواز:
                      </span>
                      {pass.passportTypeLabel?.includes("دبلوماسي") ||
                      pass.passportTypeLabel?.includes("خاص") ? (
                        <span className="hw-gold-badge text-[10px]">
                          {pass.passportTypeLabel}
                        </span>
                      ) : (
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {pass.passportTypeLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                        فرع الإصدار:
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {pass.issuingBranchName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                        تاريخ الانتهاء:
                      </span>
                      <span className="font-mono tabular-nums text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                        {formatDate(pass.expiryDate)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#456A6D] dark:text-[#8E9B9D] text-[11px]">
                        المدة المتبقية:
                      </span>
                      <RemainingDurationBadge
                        expiryDate={pass.expiryDate}
                        status={pass.status}
                      />
                    </div>

                    {pass.isWatchlistBanned && (
                      <div className="mt-2 p-2.5 rounded-xl bg-[#C8433E]/12 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/25 text-[#C8433E] dark:text-[#FF5A52] text-[11px] font-bold flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>مدرج بقائمة حظر السفر</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 mt-4 flex items-center justify-between">
                  <button
                    onClick={() => handleOpenHistory(pass.nationalNumber)}
                    className="text-[11px] text-[#0C4A4E] dark:text-[#4ECDC4] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                  >
                    <History className={`w-3.5 h-3.5 ${HW_ICON_ROW}`} />
                    <span>سجل الجوازات</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openRenewFromPassport(pass)}
                      className="hw-pill-btn !p-2"
                      title="تجديد جواز السفر مع تعبئة البيانات"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
                    </button>

                    <button
                      onClick={() => setQrModalPassport(pass)}
                      className="hw-pill-btn !p-2"
                      title="فحص رمز QR والتحقق الرسمي"
                    >
                      <QrCode className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
                    </button>

                    <button
                      onClick={() => handleInspect(pass)}
                      data-active="true"
                      className="hw-pill-btn !px-3.5 !py-1.5 text-xs font-bold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>
                  </div>
                </div>
              </BentoCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      <AnimatePresence>
        {issueModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-2.5">
                  <ServiceIconTile icon={BookOpenCheck} tone="teal" size="md" />
                  <div>
                    <h3 className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      إصدار جواز سفر إلكتروني جديد
                    </h3>
                    <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                      إصدار جواز سفر معتمد لمواطن مقيد في الأحوال المدنية
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeIssueModal}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition-colors"
                >
                  <X className={`w-5 h-5 ${HW_ICON_CONTROL}`} />
                </button>
              </div>

              <form onSubmit={handleIssueSubmit} autoComplete="off" className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الرقم الوطني للمواطن (11 خانة) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={11}
                      placeholder="مثال: 01011135650"
                      value={issueForm.nationalNumber}
                      onChange={(e) => {
                        const val = normalizeDigits(e.target.value).slice(0, 11);
                        const prev = issueForm.nationalNumber.trim();
                        setIssueForm({ ...issueForm, nationalNumber: val });
                        if (issueCitizen && val !== issueCitizen.nationalNumber) {
                          setIssueCitizen(null);
                          setIssueExistingPassport(null);
                        }
                        if (val.length === 11 && val !== prev) {
                          void handleLookupForIssue(val);
                        }
                      }}
                      className="hw-filter-input flex-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={issueLookupLoading || issueForm.nationalNumber.trim().length !== 11}
                      onClick={() => handleLookupForIssue()}
                      data-active="true"
                      className="hw-pill-btn !px-4 text-xs shrink-0 disabled:opacity-50"
                    >
                      {issueLookupLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>استرجاع البيانات</span>
                    </button>
                  </div>
                </div>

                {issueCitizen && (
                  <CitizenDossierPreview
                    citizen={issueCitizen}
                    existingPassport={issueExistingPassport}
                  />
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    نوع الجواز المطلوب *
                  </label>
                  <select
                    required
                    value={issueForm.passportType}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, passportType: e.target.value as PassportType | "" })
                    }
                    className="hw-filter-input w-full text-xs"
                  >
                    <option value="" disabled>
                      اختر نوع الجواز...
                    </option>
                    <option value="Regular">جواز سفر عادي</option>
                    <option value="Diplomatic">جواز سفر دبلوماسي</option>
                    <option value="Special">جواز سفر خاص / مهمة</option>
                  </select>
                </div>

                <div className="hw-glass-subtle rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-20 h-24 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#EAEAEA] dark:border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                    {issueForm.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(issueForm.photoUrl)}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : issueLookupPassport?.photoUrl ? (
                      <>
                        <img
                          src={filesService.getFullUrl(issueLookupPassport.photoUrl)}
                          alt="الصورة المحفوظة"
                          className="w-full h-full object-cover opacity-85"
                        />
                        <span className="absolute bottom-0 inset-x-0 bg-[#121718]/75 text-[9px] text-center text-white py-0.5">
                          محفوظة
                        </span>
                      </>
                    ) : (
                      <div className="text-center p-2 text-[#456A6D] dark:text-[#8E8F90]">
                        <Camera className="w-6 h-6 mx-auto mb-1 opacity-60" />
                        <span className="text-[9px]">لا توجد صورة</span>
                      </div>
                    )}
                    {uploadingIssuePhoto && (
                      <div className="absolute inset-0 bg-[#121718]/60 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-right w-full">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        الصورة الشخصية البيومترية للجواز{" "}
                        {issuePhotoRequired ? (
                          <span className="text-[#C8433E] dark:text-[#FF5A52]">* (مطلوب صورة جديدة)</span>
                        ) : (
                          <span className="font-normal text-[#456A6D] dark:text-[#8E9B9D]">
                            (اختياري عند توفر صورة حديثة)
                          </span>
                        )}
                      </label>
                      <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                        تُعتمد الصورة المحفوظة تلقائياً إذا كانت أحدث من 5 سنوات و6 أشهر؛ وإذا تجاوزت هذه المدة أو كانت مفقودة يجب رفع صورة جديدة (حد أقصى 3 ميجابايت).
                      </p>
                      {!issueForm.photoUrl && issuePhotoValidity.isKnownValid && (
                        <p className="text-[11px] font-semibold mt-1 text-[#126B58] dark:text-[#20C373]">
                          الصورة المحفوظة سارية (تحديث:{" "}
                          <span dir="ltr" className="font-mono">
                            {issuePhotoValidity.updatedAtFormatted}
                          </span>
                          ، صالحة حتى{" "}
                          <span dir="ltr" className="font-mono">
                            {issuePhotoValidity.validUntilFormatted}
                          </span>
                          ) — سيتم اعتمادها تلقائياً عند عدم رفع صورة جديدة.
                        </p>
                      )}
                      {!issueForm.photoUrl && issuePhotoValidity.isExpired && (
                        <p className="text-[11px] font-bold mt-1 text-[#C8433E] dark:text-[#FF5A52]">
                          {issuePhotoValidity.updatedAtFormatted
                            ? `الصورة المحفوظة منتهية الصلاحية (تحديث: ${issuePhotoValidity.updatedAtFormatted} — أقدم من 5 سنوات و6 أشهر) — يلزم رفع صورة شخصية جديدة ومختلفة.`
                            : "الصورة المحفوظة تفتقر إلى تاريخ تحديث صالح (بلا تاريخ تحديث) — يلزم رفع صورة شخصية جديدة ومختلفة."}
                        </p>
                      )}
                      {!issueForm.photoUrl && issueLookupPassport && !issuePhotoValidity.hasPhoto && (
                        <p className="text-[11px] font-medium mt-1 text-[#C29B48] dark:text-[#D9B462]">
                          لا توجد صورة ظاهرة في سجل الجوازات؛ إذا لم تتوفر صورة حديثة في السجل المدني فيجب رفع صورة جديدة.
                        </p>
                      )}
                      {issueForm.photoUrl && (
                        <p className="text-[11px] font-semibold mt-1 text-[#126B58] dark:text-[#20C373]">
                          سيتم إرسال الصورة الجديدة المرفوعة وتحديث تاريخ صلاحية الصورة تلقائياً.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <label data-active="true" className="hw-pill-btn !px-3.5 !py-1.5 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{issueForm.photoUrl ? "تغيير الصورة" : "رفع الصورة الشخصية"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handleIssuePhotoUpload}
                          className="hidden"
                          disabled={uploadingIssuePhoto}
                        />
                      </label>
                      {issueForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setIssueForm((prev) => ({ ...prev, photoUrl: "" }))}
                          className="px-3 py-1.5 bg-[#C8433E]/12 dark:bg-[#FF5A52]/15 text-[#C8433E] dark:text-[#FF5A52] hover:bg-[#C8433E]/20 text-xs font-semibold rounded-xl border border-[#C8433E]/25 dark:border-[#FF5A52]/25 transition-colors cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#147A77]/10 dark:bg-[#212A2D] border border-[#147A77]/20 dark:border-white/[0.08] text-[#163D42] dark:text-[#8E9B9D] text-[11px] leading-relaxed">
                  مدة صلاحية الجواز 6 سنوات بعد التحقق من السجل المدني والقيد الأمني.
                </div>

                {modalError && (
                  <div className="p-3 bg-[#C8433E]/12 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button type="button" onClick={closeIssueModal} className="hw-dialog-cancel-btn text-xs">
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="hw-coral-btn text-xs"
                  >
                    {actionLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <BookOpenCheck className="w-4 h-4" />
                    )}
                    <span>تأكيد الإصدار الآلي</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {renewModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-lg w-full space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-2.5">
                  <ServiceIconTile icon={RotateCcw} tone="gold" size="md" />
                  <div>
                    <h3 className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      تجديد جواز سفر
                    </h3>
                    <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                      إصدار جواز سفر إلكتروني مجدد لمدة 6 سنوات
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeRenewModal}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition-colors"
                >
                  <X className={`w-5 h-5 ${HW_ICON_CONTROL}`} />
                </button>
              </div>

              <form onSubmit={handleRenewSubmit} autoComplete="off" className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    الرقم الوطني للمواطن *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={11}
                      placeholder="مثال: 01001000001"
                      value={renewForm.nationalNumber}
                      onChange={(e) => {
                        const val = normalizeDigits(e.target.value).slice(0, 11);
                        const prev = renewForm.nationalNumber.trim();
                        setRenewForm({ ...renewForm, nationalNumber: val });
                        if (renewCitizen && val !== renewCitizen.nationalNumber) {
                          setRenewCitizen(null);
                          setRenewExistingPassport(null);
                        }
                        if (val.length === 11 && val !== prev) {
                          void handleLookupForRenew(val);
                        }
                      }}
                      className="hw-filter-input flex-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={renewLookupLoading || renewForm.nationalNumber.trim().length !== 11}
                      onClick={() => handleLookupForRenew()}
                      data-active="true"
                      className="hw-pill-btn !px-4 text-xs shrink-0 disabled:opacity-50"
                    >
                      {renewLookupLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>استرجاع البيانات</span>
                    </button>
                  </div>
                </div>

                {renewCitizen && (
                  <CitizenDossierPreview
                    citizen={renewCitizen}
                    existingPassport={renewExistingPassport}
                  />
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                    نوع الجواز *
                  </label>
                  <select
                    required
                    value={renewForm.passportType}
                    onChange={(e) =>
                      setRenewForm({ ...renewForm, passportType: e.target.value as PassportType | "" })
                    }
                    className="hw-filter-input w-full text-xs"
                  >
                    <option value="" disabled>
                      اختر نوع الجواز...
                    </option>
                    <option value="Regular">جواز سفر عادي</option>
                    <option value="Diplomatic">جواز سفر دبلوماسي</option>
                    <option value="Special">جواز سفر خاص / مهمة</option>
                  </select>
                </div>

                <div className="hw-glass-subtle rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-20 h-24 rounded-lg bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#EAEAEA] dark:border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                    {renewForm.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(renewForm.photoUrl)}
                        alt="الصورة الشخصية"
                        className="w-full h-full object-cover"
                      />
                    ) : renewLookupPassport?.photoUrl ? (
                      <>
                        <img
                          src={filesService.getFullUrl(renewLookupPassport.photoUrl)}
                          alt="الصورة المحفوظة"
                          className="w-full h-full object-cover opacity-85"
                        />
                        <span className="absolute bottom-0 inset-x-0 bg-[#121718]/75 text-[9px] text-center text-white py-0.5">
                          محفوظة
                        </span>
                      </>
                    ) : (
                      <div className="text-center p-2 text-[#456A6D] dark:text-[#8E8F90]">
                        <Camera className="w-6 h-6 mx-auto mb-1 opacity-60" />
                        <span className="text-[9px]">الصورة السابقة</span>
                      </div>
                    )}
                    {uploadingRenewPhoto && (
                      <div className="absolute inset-0 bg-[#121718]/60 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-right w-full">
                    <div>
                      <label className="block text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        تحديث الصورة الشخصية للجواز{" "}
                        {renewPhotoRequired ? (
                          <span className="text-[#C8433E] dark:text-[#FF5A52]">* (مطلوب صورة جديدة)</span>
                        ) : (
                          <span className="font-normal text-[#456A6D] dark:text-[#8E9B9D]">
                            (اختياري إذا كانت الصورة المحفوظة حديثة)
                          </span>
                        )}
                      </label>
                      <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                        تُعتمد الصورة المحفوظة إذا كانت أحدث من 5 سنوات و6 أشهر؛ وفي حال تجاوزت هذه المدة أو كانت مفقودة يجب رفع صورة جديدة ومختلفة.
                      </p>
                      {!renewForm.photoUrl && renewPhotoValidity.isKnownValid && (
                        <p className="text-[11px] font-semibold mt-1 text-[#126B58] dark:text-[#20C373]">
                          الصورة المحفوظة سارية (تحديث:{" "}
                          <span dir="ltr" className="font-mono">
                            {renewPhotoValidity.updatedAtFormatted}
                          </span>
                          ، صالحة حتى{" "}
                          <span dir="ltr" className="font-mono">
                            {renewPhotoValidity.validUntilFormatted}
                          </span>
                          ) — سيتم اعتمادها تلقائياً عند عدم رفع صورة جديدة.
                        </p>
                      )}
                      {!renewForm.photoUrl && renewPhotoValidity.isExpired && (
                        <p className="text-[11px] font-bold mt-1 text-[#C8433E] dark:text-[#FF5A52]">
                          {renewPhotoValidity.updatedAtFormatted
                            ? `الصورة المحفوظة منتهية الصلاحية (تحديث: ${renewPhotoValidity.updatedAtFormatted} — أقدم من 5 سنوات و6 أشهر) — يجب رفع صورة شخصية جديدة ومختلفة.`
                            : "الصورة المحفوظة تفتقر إلى تاريخ تحديث صالح (بلا تاريخ تحديث) — يجب رفع صورة شخصية جديدة ومختلفة."}
                        </p>
                      )}
                      {!renewForm.photoUrl && renewLookupPassport && !renewPhotoValidity.hasPhoto && (
                        <p className="text-[11px] font-medium mt-1 text-[#C29B48] dark:text-[#D9B462]">
                          لا توجد صورة ظاهرة في سجل الجوازات؛ إذا لم تتوفر صورة حديثة في السجل المدني فيجب رفع صورة جديدة.
                        </p>
                      )}
                      {renewForm.photoUrl && (
                        <p className="text-[11px] font-semibold mt-1 text-[#126B58] dark:text-[#20C373]">
                          سيتم إرسال الصورة الجديدة المرفوعة وتحديث تاريخ صلاحية الصورة تلقائياً.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <label data-active="true" className="hw-pill-btn !px-3.5 !py-1.5 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{renewForm.photoUrl ? "تغيير الصورة" : "رفع صورة حديثة"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handleRenewPhotoUpload}
                          className="hidden"
                          disabled={uploadingRenewPhoto}
                        />
                      </label>
                      {renewForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setRenewForm((prev) => ({ ...prev, photoUrl: "" }))}
                          className="px-3 py-1.5 bg-[#C8433E]/12 dark:bg-[#FF5A52]/15 text-[#C8433E] dark:text-[#FF5A52] hover:bg-[#C8433E]/20 text-xs font-semibold rounded-xl border border-[#C8433E]/25 dark:border-[#FF5A52]/25 transition-colors cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border border-[#C29B48]/25 dark:border-[#D9B462]/25 text-[#163D42] dark:text-[#F4F7F7] text-[11px] leading-relaxed">
                  <span className="font-bold text-[#C29B48] dark:text-[#D9B462]">تنبيه: </span>
                  يؤدي التجديد إلى إلغاء الجواز السابق تلقائياً وإصدار رقم وثيقة جديد.
                </div>

                {modalError && (
                  <div className="p-3 bg-[#C8433E]/12 dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/25 rounded-xl flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                  <button type="button" onClick={closeRenewModal} className="hw-dialog-cancel-btn text-xs">
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="hw-coral-btn text-xs"
                  >
                    {actionLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span>تأكيد التجديد والإصدار</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {historyModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 max-w-2xl w-full space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3">
                <div className="flex items-center gap-2.5">
                  <ServiceIconTile icon={History} tone="teal" size="md" />
                  <div>
                    <h3 className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-base">
                      سجل جوازات المواطن التاريخي
                    </h3>
                    <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] font-mono">
                      الرقم الوطني: {historyNationalNumber}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setHistoryModalOpen(false)}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition-colors"
                >
                  <X className={`w-5 h-5 ${HW_ICON_CONTROL}`} />
                </button>
              </div>

              {historyLoading ? (
                <div className="py-12 text-center text-xs text-[#456A6D] dark:text-[#8E9B9D] flex flex-col items-center gap-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#147A77] dark:text-[#4ECDC4]" />
                  <span>جاري استعلام السجل التاريخي للجوازات...</span>
                </div>
              ) : historyRecords.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                  لا توجد سجلات سابقة مسجلة لهذا الرقم الوطني.
                </div>
              ) : (
                <div className="space-y-3">
                  {historyCitizen && (
                    <CitizenDossierPreview citizen={historyCitizen} />
                  )}
                  {historyRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="hw-glass-subtle p-4 rounded-xl flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono font-bold text-sm text-[#0C4A4E] dark:text-[#4ECDC4]">
                            {rec.passportNumber}
                          </span>
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                              rec.status === "Active"
                                ? "bg-[#126B58]/12 dark:bg-[#20C373]/15 text-[#126B58] dark:text-[#20C373] border-[#126B58]/25 dark:border-[#20C373]/25"
                                : rec.status === "Expired"
                                ? "bg-[#C29B48]/12 dark:bg-[#D9B462]/15 text-[#C29B48] dark:text-[#D9B462] border-[#C29B48]/25 dark:border-[#D9B462]/25"
                                : "bg-[#C8433E]/12 dark:bg-[#FF5A52]/15 text-[#C8433E] dark:text-[#FF5A52] border-[#C8433E]/25 dark:border-[#FF5A52]/25"
                            }`}
                          >
                            {rec.status === "Active"
                              ? "ساري المفعول"
                              : rec.status === "Expired"
                              ? "منتهي الصلاحية"
                              : "ملغي"}
                          </span>
                        </div>
                        <div className="text-xs text-[#163D42] dark:text-[#F4F7F7] space-y-0.5">
                          <p className="font-semibold">{rec.fullName}</p>
                          <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                            {rec.passportTypeLabel} • {rec.issuingBranchName}
                          </p>
                        </div>
                      </div>

                      <div className="text-left text-xs font-mono tabular-nums text-[#456A6D] dark:text-[#8E8F90]">
                        <div>
                          إصدار: <span dir="ltr">{formatDate(rec.issueDate)}</span>
                        </div>
                        <div>
                          انتهاء: <span dir="ltr">{formatDate(rec.expiryDate)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <button
                  onClick={() => setHistoryModalOpen(false)}
                  className="hw-dialog-cancel-btn text-xs"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {ePassportModalOpen && selectedPassport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hw-dialog-scrim"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: EASE_SMOOTH }}
              className="hw-dialog-surface p-6 sm:p-8 max-w-2xl w-full space-y-6 relative overflow-hidden max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-4 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] flex items-center justify-center p-1.5 border border-[#C29B48]/35 dark:border-[#D9B462]/30">
                    <HwyatiLogo size={28} showText={false} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        جواز سفر إلكتروني يمني
                      </h3>
                      <span className="hw-gold-badge text-[10px]">رسمي</span>
                    </div>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                      REPUBLIC OF YEMEN • PASSPORT • مصلحة الهجرة والجوازات
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setEPassportModalOpen(false)}
                  className="p-1.5 hover:bg-[#F0F5F4] dark:hover:bg-[#283336] rounded-xl cursor-pointer transition-colors"
                >
                  <X className={`w-5 h-5 ${HW_ICON_CONTROL}`} />
                </button>
              </div>

              <div className="bg-[#F6F8F7] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7] rounded-2xl p-6 border border-[#C29B48]/35 dark:border-[#D9B462]/30 relative z-10 space-y-5 overflow-hidden">
                <span aria-hidden="true" className="hw-gold-accent-line" />
                <div className="flex items-center justify-between border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3 gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-[#0C4A4E] dark:text-[#F4F7F7]">
                      الجمهورية اليمنية • REPUBLIC OF YEMEN
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1.5">
                      <span className="hw-gold-badge text-[9px] font-mono tracking-wider">
                        PASSPORT TYPE: {selectedPassport.passportType.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D]">رقم الجواز / Passport No.</div>
                    <div className="text-base font-black font-mono tabular-nums text-[#0C4A4E] dark:text-[#4ECDC4]">
                      {selectedPassport.passportNumber}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  <div className="w-32 h-40 rounded-xl border border-[#EAEAEA] dark:border-white/[0.08] overflow-hidden bg-[#FFFFFF] dark:bg-[#192022] shrink-0 relative flex items-center justify-center">
                    {selectedPassport.photoUrl ? (
                      <img
                        src={filesService.getFullUrl(selectedPassport.photoUrl)}
                        alt={selectedPassport.fullName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                          const fallback = (e.target as HTMLElement)
                            .nextElementSibling as HTMLElement;
                          if (fallback) fallback.style.display = "flex";
                        }}
                      />
                    ) : null}
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center bg-[#F0F5F4] dark:bg-[#283336] text-[#456A6D] dark:text-[#8E9B9D] text-xs ${
                        selectedPassport.photoUrl ? "hidden" : "flex"
                      }`}
                    >
                      <User className="w-12 h-12 text-[#456A6D] dark:text-[#8E8F90] mb-1" />
                      <span className="text-[10px] font-semibold">صورة رسمية</span>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 bg-[#121718]/75 text-[9px] text-center text-[#F4F7F7] py-0.5 font-mono">
                      YEM-BIO-CHIP
                    </div>
                  </div>

                  <div className="flex-1 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        الاسم الكامل / Full Name
                      </span>
                      <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] text-sm">
                        {selectedPassport.fullName}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        اسم الأم / Mother Name
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedPassport.motherName || "—"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        تاريخ الميلاد / Date of Birth
                      </span>
                      <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                        {formatDate(selectedPassport.dateOfBirth)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        محل الميلاد / Place of Birth
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedPassport.placeOfBirth || "—"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        الرقم الوطني / National ID
                      </span>
                      <span className="font-mono font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedPassport.nationalNumber}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">الجنس / Sex</span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedPassport.gender === "Male"
                          ? "ذكر / M"
                          : selectedPassport.gender === "Female"
                          ? "أنثى / F"
                          : "—"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        تاريخ الإصدار / Date of Issue
                      </span>
                      <span className="font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7]" dir="ltr">
                        {formatDate(selectedPassport.issueDate)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        تاريخ الانتهاء / Date of Expiry
                      </span>
                      <span className="font-mono font-bold text-[#126B58] dark:text-[#20C373]" dir="ltr">
                        {formatDate(selectedPassport.expiryDate)}
                      </span>
                    </div>

                    <div className="col-span-2">
                      <span className="text-[10px] text-[#456A6D] dark:text-[#8E9B9D] block">
                        جهة الإصدار / Authority
                      </span>
                      <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedPassport.issuingBranchName} - مصلحة الهجرة والجوازات
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-[#FFFFFF] dark:bg-[#192022] rounded-xl border border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
                  <span className="font-mono font-bold text-[#0C4A4E] dark:text-[#4ECDC4]" dir="ltr">
                    YEM • {selectedPassport.passportNumber}
                  </span>
                  <span className="font-mono text-[#456A6D] dark:text-[#8E8F90]" dir="ltr">
                    ID: {selectedPassport.nationalNumber}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 relative z-10 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                  الجهة المصدرة: {selectedPassport.issuingBranchName}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      const target = selectedPassport;
                      setEPassportModalOpen(false);
                      setQrModalPassport(target);
                    }}
                    className="hw-pill-btn !px-3.5 !py-2 text-xs font-bold"
                  >
                    <QrCode className={`w-3.5 h-3.5 ${HW_ICON_CONTROL}`} />
                    <span>رمز QR</span>
                  </button>
                  <button
                    onClick={() => window.print()}
                    data-active="true"
                    className="hw-pill-btn !px-4 !py-2 text-xs font-bold"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة الشهادة الرقمية</span>
                  </button>
                  <button
                    onClick={() => setEPassportModalOpen(false)}
                    className="hw-dialog-cancel-btn text-xs"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {qrModalPassport && (
        <QrCodeModal
          isOpen={!!qrModalPassport}
          onClose={() => setQrModalPassport(null)}
          title="رمز التحقق لجواز السفر الإلكتروني"
          documentType={`جواز سفر يمني (${qrModalPassport.passportTypeLabel})`}
          documentNumber={qrModalPassport.passportNumber}
          holderName={qrModalPassport.fullName}
          qrPayload={
            qrModalPassport.verificationUrl ||
            qrModalPassport.qrPayload ||
            qrModalPassport.passportNumber
          }
        />
      )}
    </div>
  );
}
