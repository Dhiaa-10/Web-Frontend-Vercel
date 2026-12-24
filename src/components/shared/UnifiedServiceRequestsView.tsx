"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FileCheck2,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  RefreshCw,
  X,
  Printer,
  Ban,
  PlusCircle,
  AlertCircle,
  Filter,
  RotateCcw,
  Building2,
  ArrowUpDown,
  MessageSquare,
  ShieldCheck,
  ExternalLink,
  Image as ImageIcon,
  CheckSquare,
  Square,
  Layers,
  User,
} from "lucide-react";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import { filesService } from "@/lib/api/filesService";
import { AGENCY_ORGANIZATION_IDS } from "@/lib/constants/portal-config";
import {
  ServiceRequestDto,
  ServiceTypeDto,
  RequestStatus,
  REQUEST_STATUS_LABELS,
  REQUEST_STATUS_COLORS,
} from "@/types/serviceRequests";
import {
  BLOOD_GROUP_BY_NUMBER,
  BLOOD_GROUP_CODE_TO_DISPLAY,
  MARITAL_STATUS_LABELS,
  GENDER_LABELS,
} from "@/types/civilRegistry";
import { CreateRequestModal } from "@/components/shared/CreateRequestModal";
import { DateInput } from "@/components/ui/date-input";
import { ServiceIconTile } from "@/components/ui";
import { useNotification } from "@/context/NotificationContext";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const STATUS_TABS: { key: "all" | RequestStatus; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "Pending", label: "قيد الانتظار" },
  { key: "UnderReview", label: "قيد المراجعة الفنية" },
  { key: "Approved", label: "تم الاعتماد" },
  { key: "Issued", label: "تم الإصدار" },
  { key: "Rejected", label: "مرفوض" },
  { key: "Cancelled", label: "ملغي" },
];

const PREFS_STORAGE_KEY = "huwiyati_app_preferences";

interface ParsedAttachment {
  id: string;
  label: string;
  url: string;
  kind: "image" | "document";
}

interface ParsedDetailField {
  key: string;
  label: string;
  value: string;
}

interface ParsedRequestData {
  citizenNote: string | null;
  photoUrl: string | null;
  attachments: ParsedAttachment[];
  details: ParsedDetailField[];
}

const MARITAL_STATUS_MAP: Record<string | number, string> = {
  1: MARITAL_STATUS_LABELS.Single,
  Single: MARITAL_STATUS_LABELS.Single,
  2: MARITAL_STATUS_LABELS.Married,
  Married: MARITAL_STATUS_LABELS.Married,
  3: MARITAL_STATUS_LABELS.Divorced,
  Divorced: MARITAL_STATUS_LABELS.Divorced,
  4: MARITAL_STATUS_LABELS.Widowed,
  Widowed: MARITAL_STATUS_LABELS.Widowed,
};

const PASSPORT_TYPE_MAP: Record<string | number, string> = {
  1: "جواز سفر عادي",
  Regular: "جواز سفر عادي",
  2: "جواز سفر دبلوماسي",
  Diplomatic: "جواز سفر دبلوماسي",
  3: "جواز سفر خاص",
  Special: "جواز سفر خاص",
};

const GENDER_MAP: Record<string | number, string> = {
  1: GENDER_LABELS.Male,
  Male: GENDER_LABELS.Male,
  2: GENDER_LABELS.Female,
  Female: GENDER_LABELS.Female,
};

const BLOOD_GROUP_MAP: Record<string | number, string> = {
  ...BLOOD_GROUP_BY_NUMBER,
  ...BLOOD_GROUP_CODE_TO_DISPLAY,
};

const DETAIL_LABELS: Record<string, string> = {
  nationalNumber: "الرقم الوطني",
  maritalStatus: "الحالة الاجتماعية",
  governorate: "المحافظة",
  residenceGovernorate: "محافظة السكن الحالي",
  district: "المديرية",
  residenceDirectorate: "مديرية السكن الحالي",
  addressDetails: "العنوان التفصيلي",
  residenceDetails: "تفاصيل العنوان الحالي",
  passportType: "نوع الجواز",
  previousPassportNumber: "رقم الجواز السابق",
  familyNumber: "رقم البطاقة العائلية",
  fatherNationalNumber: "الرقم الوطني للأب",
  motherNationalNumber: "الرقم الوطني للأم",
  firstName: "الاسم الأول",
  fatherName: "اسم الأب",
  grandfatherName: "اسم الجد",
  familyName: "اللقب",
  motherName: "اسم الأم",
  dateOfBirth: "تاريخ الميلاد",
  birthDate: "تاريخ الميلاد",
  placeOfBirth: "مكان الميلاد",
  birthPlace: "محل الميلاد",
  gender: "الجنس",
  bloodGroup: "فصيلة الدم",
  bloodType: "فصيلة الدم",
  nationality: "الجنسية",
  phoneNumber: "رقم الهاتف",
  email: "البريد الإلكتروني",
  deceasedNationalNumber: "الرقم الوطني للمتوفى",
  deathDate: "تاريخ الوفاة",
  placeOfDeath: "مكان الوفاة",
  causeOfDeath: "سبب الوفاة",
  issueDate: "تاريخ الإصدار",
  reason: "السبب",
  requestReason: "سبب الطلب",
  replacementReason: "سبب الاستبدال",
};

const IGNORED_DETAIL_KEYS = new Set([
  "photoUrl",
  "documentUrl",
  "idCardUrl",
  "birthCertificateUrl",
  "medicalReportUrl",
  "passportCopyUrl",
  "marriageContractUrl",
  "attachments",
  "issuingBranchId",
  "hospitalBranchId",
  "familyId",
  "fee",
  "isPaid",
  "paymentStatus",
  "paymentMethod",
  "citizenNote",
  "citizenNotes",
  "note",
  "notes",
  "userNote",
  "applicantNote",
  "remarks",
  "comment",
  "comments",
  "urgentPriority",
  "isUrgent",
  "priority",
]);

function guessAttachmentKind(url: string): "image" | "document" {
  const clean = url.split("?")[0].toLowerCase();
  if (/\.(png|jpe?g|webp|gif|bmp|svg)$/.test(clean)) {
    return "image";
  }
  return "document";
}

function parseRequestData(requestDataJson?: unknown): ParsedRequestData {
  const result: ParsedRequestData = {
    citizenNote: null,
    photoUrl: null,
    attachments: [],
    details: [],
  };

  if (!requestDataJson) {
    return result;
  }

  let parsed: Record<string, unknown>;
  if (typeof requestDataJson === "string") {
    if (!requestDataJson.trim()) {
      return result;
    }
    try {
      const raw = JSON.parse(requestDataJson);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return result;
      }
      parsed = raw as Record<string, unknown>;
    } catch {
      return result;
    }
  } else if (typeof requestDataJson === "object" && !Array.isArray(requestDataJson)) {
    parsed = requestDataJson as Record<string, unknown>;
  } else {
    return result;
  }

  const noteCandidates = [
    parsed.citizenNote,
    parsed.citizenNotes,
    parsed.applicantNote,
    parsed.userNote,
    parsed.note,
    parsed.notes,
    parsed.remarks,
    parsed.comment,
    parsed.comments,
  ];
  for (const candidate of noteCandidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      result.citizenNote = candidate.trim();
      break;
    }
  }

  // 2. Attachments via filesService.getFullUrl
  const addAttachment = (
    id: string,
    label: string,
    rawUrl: unknown,
    forcedKind?: "image" | "document"
  ) => {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return;
    const fullUrl = filesService.getFullUrl(rawUrl);
    if (!fullUrl) return;
    if (result.attachments.some((a) => a.url === fullUrl)) return;
    result.attachments.push({
      id,
      label,
      url: fullUrl,
      kind: forcedKind ?? guessAttachmentKind(fullUrl),
    });
  };

  if (typeof parsed.photoUrl === "string" && parsed.photoUrl.trim()) {
    const fullPhoto = filesService.getFullUrl(parsed.photoUrl);
    result.photoUrl = fullPhoto || null;
    addAttachment("photoUrl", "الصورة الشخصية للمواطن", parsed.photoUrl, "image");
  }

  addAttachment("documentUrl", "المستند / الوثيقة الرسمية المرفقة", parsed.documentUrl);
  addAttachment("idCardUrl", "صورة البطاقة الشخصية", parsed.idCardUrl);
  addAttachment("birthCertificateUrl", "شهادة الميلاد المرفقة", parsed.birthCertificateUrl);
  addAttachment("medicalReportUrl", "التقرير الطبي المرفق", parsed.medicalReportUrl);
  addAttachment("passportCopyUrl", "صورة الجواز السابق", parsed.passportCopyUrl);
  addAttachment("marriageContractUrl", "عقد الزواج المرفق", parsed.marriageContractUrl);

  if (Array.isArray(parsed.attachments)) {
    parsed.attachments.forEach((item, idx) => {
      if (typeof item === "string") {
        addAttachment(`att-${idx}`, `مرفق رقم ${idx + 1}`, item);
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const urlVal = obj.fileUrl ?? obj.url ?? obj.path;
        const nameVal =
          typeof obj.name === "string" && obj.name.trim()
            ? obj.name.trim()
            : typeof obj.label === "string" && obj.label.trim()
            ? obj.label.trim()
            : `مرفق رقم ${idx + 1}`;
        addAttachment(`att-${idx}`, nameVal, urlVal);
      }
    });
  }

  // 3. Structured detail fields
  for (const [key, rawVal] of Object.entries(parsed)) {
    if (IGNORED_DETAIL_KEYS.has(key)) continue;
    if (rawVal === null || rawVal === undefined || rawVal === "") continue;
    if (typeof rawVal === "object") continue;

    let formattedVal = String(rawVal);
    const lookupKey = typeof rawVal === "number" || typeof rawVal === "string" ? String(rawVal).trim() : formattedVal;
    if (key === "maritalStatus") {
      formattedVal = MARITAL_STATUS_MAP[lookupKey] || formattedVal;
    } else if (key === "passportType") {
      formattedVal = PASSPORT_TYPE_MAP[lookupKey] || formattedVal;
    } else if (key === "gender") {
      formattedVal = GENDER_MAP[lookupKey] || formattedVal;
    } else if (key === "bloodGroup" || key === "bloodType") {
      formattedVal = BLOOD_GROUP_MAP[lookupKey] || formattedVal;
    } else if (key === "dateOfBirth" || key === "birthDate" || key === "deathDate") {
      formattedVal = formatDate(String(rawVal));
    } else if (typeof rawVal === "boolean") {
      formattedVal = rawVal ? "نعم" : "لا";
    }

    result.details.push({
      key,
      label: DETAIL_LABELS[key] || key,
      value: formattedVal,
    });
  }

  return result;
}

function readAutoRefreshPrefs(): { enabled: boolean; intervalSec: number } {
  if (typeof window === "undefined") {
    return { enabled: false, intervalSec: 30 };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { enabled: false, intervalSec: 30 };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const enabled = Boolean(parsed.autoRefreshEnabled);
    const interval = Number(parsed.autoRefreshInterval);
    return {
      enabled,
      intervalSec: Number.isFinite(interval) && interval >= 5 ? interval : 30,
    };
  } catch {
    return { enabled: false, intervalSec: 30 };
  }
}

export interface UnifiedServiceRequestsViewProps {
  portalType: "civil-registry" | "passports";
  title?: string;
  subtitle?: string;
}

export function UnifiedServiceRequestsView({
  portalType,
  title,
  subtitle,
}: UnifiedServiceRequestsViewProps) {
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();

  const defaultTitle =
    portalType === "passports"
      ? "إدارة طلبات جوازات السفر"
      : "إدارة طلبات السجل المدني";
  const defaultSubtitle =
    portalType === "passports"
      ? "مراجعة واعتماد وإصدار طلبات الجوازات"
      : "مراجعة واعتماد معاملات السجل المدني";

  const [requests, setRequests] = useState<ServiceRequestDto[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceTypeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchKeyword, setSearchKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);

  const [autoRefresh, setAutoRefresh] = useState<{ enabled: boolean; intervalSec: number }>(() =>
    readAutoRefreshPrefs()
  );

  const [selectedRequest, setSelectedRequest] = useState<ServiceRequestDto | null>(null);
  const [optionalNote, setOptionalNote] = useState("");
  const [verifiedAttachmentIds, setVerifiedAttachmentIds] = useState<Record<string, boolean>>({});
  const [previewAttachment, setPreviewAttachment] = useState<ParsedAttachment | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");

  const [createModalOpen, setCreateModalOpen] = useState(false);

  const fetchRequests = useCallback(async (isManualOrAuto = false) => {
    if (isManualOrAuto) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const items = await serviceRequestsService.getAllBranchServiceRequests({
        pageSize: 200,
      });
      setRequests(items);
    } catch (err) {
      console.error("[UnifiedServiceRequestsView] Failed to fetch requests:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests(false);

    const orgKey = portalType === "passports" ? "الجوازات" : "الأحوال المدنية";
    const orgId = AGENCY_ORGANIZATION_IDS[orgKey];
    serviceRequestsService
      .getServiceTypes(orgId)
      .then((types) => setServiceTypes(types || []))
      .catch(() => setServiceTypes([]));
  }, [fetchRequests, portalType]);

  useEffect(() => {
    const syncPrefs = () => setAutoRefresh(readAutoRefreshPrefs());
    syncPrefs();
    window.addEventListener("storage", syncPrefs);
    window.addEventListener("focus", syncPrefs);
    return () => {
      window.removeEventListener("storage", syncPrefs);
      window.removeEventListener("focus", syncPrefs);
    };
  }, []);

  useEffect(() => {
    if (!autoRefresh.enabled) return;
    const id = window.setInterval(() => {
      fetchRequests(true);
    }, autoRefresh.intervalSec * 1000);
    return () => window.clearInterval(id);
  }, [autoRefresh.enabled, autoRefresh.intervalSec, fetchRequests]);

  const parsedById = useMemo(() => {
    const map = new Map<string, ParsedRequestData>();
    for (const req of requests) {
      map.set(req.id, parseRequestData(req.requestDataJson));
    }
    return map;
  }, [requests]);

  const branchOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const req of requests) {
      if (req.branchId && req.branchName) {
        seen.set(req.branchId, req.branchName);
      } else if (req.branchName) {
        seen.set(req.branchName, req.branchName);
      }
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [requests]);

  const serviceTypeOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const st of serviceTypes) {
      if (st.code) {
        seen.set(st.code, st.name);
      }
    }
    for (const req of requests) {
      if (req.serviceTypeCode && !seen.has(req.serviceTypeCode)) {
        seen.set(req.serviceTypeCode, req.serviceTypeName || req.serviceTypeCode);
      }
    }
    return Array.from(seen.entries()).map(([code, name]) => ({ code, name }));
  }, [serviceTypes, requests]);

  const statusCounts = useMemo(() => {
    const counts: Record<"all" | RequestStatus, number> = {
      all: requests.length,
      Pending: 0,
      UnderReview: 0,
      Approved: 0,
      Issued: 0,
      Rejected: 0,
      Cancelled: 0,
    };
    for (const req of requests) {
      if (counts[req.status] !== undefined) {
        counts[req.status] += 1;
      }
    }
    return counts;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    const list = requests.filter((req) => {
      if (statusFilter !== "all" && req.status !== statusFilter) return false;

      if (serviceTypeFilter !== "all" && req.serviceTypeCode !== serviceTypeFilter) {
        return false;
      }

      if (branchFilter !== "all") {
        if (req.branchId !== branchFilter && req.branchName !== branchFilter) {
          return false;
        }
      }

      const parsed = parsedById.get(req.id);

      if (fromTime !== null || toTime !== null) {
        const rawDate = req.submissionDate || req.createdAt;
        const reqTime = rawDate ? new Date(rawDate).getTime() : NaN;
        if (Number.isNaN(reqTime)) return false;
        if (fromTime !== null && reqTime < fromTime) return false;
        if (toTime !== null && reqTime > toTime) return false;
      }

      if (kw) {
        const haystack = [
          req.requestNumber,
          req.personFullName,
          req.nationalNumber,
          req.serviceTypeName,
          req.branchName,
          parsed?.citizenNote || "",
          ...(parsed?.details.map((d) => d.value) || []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(kw)) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      const ta = new Date(a.submissionDate || a.createdAt).getTime() || 0;
      const tb = new Date(b.submissionDate || b.createdAt).getTime() || 0;
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });

    return list;
  }, [
    requests,
    parsedById,
    searchKeyword,
    statusFilter,
    serviceTypeFilter,
    branchFilter,
    dateFrom,
    dateTo,
    sortOrder,
  ]);

  const activeFiltersCount =
    (searchKeyword.trim() ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (serviceTypeFilter !== "all" ? 1 : 0) +
    (branchFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (sortOrder !== "newest" ? 1 : 0);

  const resetFilters = () => {
    setSearchKeyword("");
    setStatusFilter("all");
    setServiceTypeFilter("all");
    setBranchFilter("all");
    setDateFrom("");
    setDateTo("");
    setSortOrder("newest");
  };

  // Automatic Pending -> UnderReview transition when opening a Pending request or viewing its attachment
  const transitionPendingToUnderReview = useCallback(
    async (req: ServiceRequestDto): Promise<ServiceRequestDto> => {
      if (req.status !== "Pending") return req;
      try {
        const updated = await serviceRequestsService.changeRequestStatus({
          serviceRequestId: req.id,
          newStatus: "UnderReview",
        });
        setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setSelectedRequest((curr) => (curr?.id === updated.id ? updated : curr));
        toast.info(`تم تحويل الطلب رقم ${updated.requestNumber} إلى قيد المراجعة الفنية.`);
        return updated;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "فشل تحويل الطلب إلى قيد المراجعة.";
        toast.error(msg);
        setModalError(msg);
        return req;
      }
    },
    [toast]
  );

  const handleOpenReview = async (req: ServiceRequestDto) => {
    setSelectedRequest(req);
    setOptionalNote("");
    setVerifiedAttachmentIds({});
    setPreviewAttachment(null);
    setIsRejecting(false);
    setRejectionReason("");
    setIsCancelling(false);
    setCancellationReason("");
    setModalError(null);

    if (req.status === "Pending") {
      await transitionPendingToUnderReview(req);
    }
  };

  const handleViewAttachment = async (att: ParsedAttachment) => {
    if (selectedRequest && selectedRequest.status === "Pending") {
      await transitionPendingToUnderReview(selectedRequest);
    }
    setPreviewAttachment(att);
  };

  const toggleAttachmentVerified = (attId: string) => {
    setVerifiedAttachmentIds((prev) => ({
      ...prev,
      [attId]: !prev[attId],
    }));
  };

  const handleStatusChange = async (newStatus: "Approved" | "Rejected" | "Issued") => {
    if (!selectedRequest || actionLoading) return;

    if (newStatus === "Rejected" && !rejectionReason.trim()) {
      const msg = "يرجى إدخال سبب الرفض.";
      setModalError(msg);
      toast.error(msg);
      return;
    }

    setActionLoading(true);
    setModalError(null);

    try {
      const trimmedNote = optionalNote.trim();
      const updated = await serviceRequestsService.changeRequestStatus({
        serviceRequestId: selectedRequest.id,
        newStatus,
        note: trimmedNote || undefined,
        rejectionReason: newStatus === "Rejected" ? rejectionReason.trim() : undefined,
      });

      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRequest(updated);
      setIsRejecting(false);
      setRejectionReason("");
      setOptionalNote("");

      const statusMessages: Record<"Approved" | "Rejected" | "Issued", string> = {
        Approved: `تم اعتماد الطلب رقم ${updated.requestNumber} بنجاح.`,
        Rejected: `تم رفض الطلب رقم ${updated.requestNumber} وإبلاغ المواطن بالسبب.`,
        Issued: `تم إصدار الوثيقة للطلب رقم ${updated.requestNumber} بنجاح.`,
      };
      toast.success(statusMessages[newStatus]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل تحديث حالة الطلب.";
      setModalError(msg);
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!selectedRequest || actionLoading) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const updated = await serviceRequestsService.cancelRequestOnBehalf({
        serviceRequestId: selectedRequest.id,
        reason: cancellationReason.trim() || undefined,
      });
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRequest(updated);
      setIsCancelling(false);
      setCancellationReason("");
      toast.success(`تم إلغاء الطلب رقم ${updated.requestNumber}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل إلغاء الطلب.";
      setModalError(msg);
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const selectedParsed = selectedRequest
    ? parsedById.get(selectedRequest.id) ??
      parseRequestData(selectedRequest.requestDataJson)
    : null;

  const allAttachmentsVerified =
    !selectedParsed ||
    selectedParsed.attachments.length === 0 ||
    selectedParsed.attachments.every((a) => verifiedAttachmentIds[a.id]);

  const isAdvancedActive =
    showAdvancedFilters || branchFilter !== "all" || Boolean(dateFrom) || Boolean(dateTo);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-[#163D42] dark:text-[#F4F7F7] tracking-tight flex items-center gap-3">
            <span className="relative shrink-0">
              <ServiceIconTile icon={FileCheck2} tone="teal" size="md" />
              <span className="hw-gold-dot absolute -top-0.5 -right-0.5" />
            </span>
            <span>{title || defaultTitle}</span>
          </h1>
          <p className="text-xs md:text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1.5">
            {subtitle || defaultSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {autoRefresh.enabled && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-[#20C373]/12 text-[#126B58] dark:text-[#20C373] border border-emerald-200/80 dark:border-[#20C373]/25 tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[#126B58] dark:bg-[#20C373] animate-pulse" />
              <span>تحديث تلقائي ({autoRefresh.intervalSec}ث)</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => fetchRequests(true)}
            disabled={refreshing || loading}
            className="hw-pill-btn !px-4 !py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#2C2C2E] dark:text-white ${refreshing ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="hw-coral-btn !px-5 !py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>تقديم طلب جديد</span>
          </button>
        </div>
      </div>

      <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StaggerItem>
          <BentoCard
            variant="hero"
            onClick={() => setStatusFilter("all")}
            className={`relative overflow-hidden h-full p-5 cursor-pointer flex flex-col justify-between transition-colors ${
              statusFilter === "all" ? "ring-1 ring-[#C29B48]/70 dark:ring-[#D9B462]/70" : ""
            }`}
          >
            <span className="hw-gold-accent-line absolute top-0 inset-x-0 rounded-none" />
            <div className="text-xs font-bold text-[#BFE5DF] flex items-center justify-between gap-2">
              <span>إجمالي الطلبات</span>
              <span className="hw-gold-dot shrink-0" />
            </div>
            <div className="text-4xl font-black text-white mt-2 font-mono tabular-nums tracking-tight">
              <AnimatedCounter value={statusCounts.all} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Pending")}
            className={`relative overflow-hidden h-full p-4 cursor-pointer transition-colors ${
              statusFilter === "Pending"
                ? "ring-1 ring-[#C29B48]/70 dark:ring-[#D9B462]/70 border-[#C29B48]/50 dark:border-[#D9B462]/50"
                : ""
            }`}
          >
            <div className="text-[11px] font-bold text-[#9A762D] dark:text-[#D9B462] flex items-center justify-between gap-1.5">
              <span>قيد الانتظار</span>
              <span className="hw-gold-dot shrink-0" />
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-1.5 font-mono tabular-nums">
              <AnimatedCounter value={statusCounts.Pending} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("UnderReview")}
            className={`relative overflow-hidden h-full p-4 cursor-pointer transition-colors ${
              statusFilter === "UnderReview"
                ? "ring-1 ring-[#C29B48]/65 dark:ring-[#D9B462]/65 border-[#C29B48]/50 dark:border-[#D9B462]/50"
                : ""
            }`}
          >
            <div className="text-[11px] font-bold text-[#437CA4] dark:text-[#60A5FA] flex items-center justify-between gap-1.5">
              <span>قيد المراجعة</span>
              {statusFilter === "UnderReview" && <span className="hw-gold-dot shrink-0" />}
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-1.5 font-mono tabular-nums">
              <AnimatedCounter value={statusCounts.UnderReview} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Approved")}
            className={`h-full p-4 cursor-pointer transition-colors ${
              statusFilter === "Approved"
                ? "ring-1 ring-[#147A77]/70 dark:ring-[#178A86]/70 border-[#147A77]/50 dark:border-[#178A86]/50"
                : ""
            }`}
          >
            <div className="text-[11px] font-bold text-[#147A77] dark:text-[#4DB6AC]">
              تم الاعتماد
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-1.5 font-mono tabular-nums">
              <AnimatedCounter value={statusCounts.Approved} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Issued")}
            className={`h-full p-4 cursor-pointer transition-colors ${
              statusFilter === "Issued"
                ? "ring-1 ring-[#126B58]/70 dark:ring-[#20C373]/70 border-[#126B58]/50 dark:border-[#20C373]/50"
                : ""
            }`}
          >
            <div className="text-[11px] font-bold text-[#126B58] dark:text-[#20C373]">
              تم الإصدار
            </div>
            <div className="text-2xl font-black text-[#163D42] dark:text-[#F4F7F7] mt-1.5 font-mono tabular-nums">
              <AnimatedCounter value={statusCounts.Issued} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard className="relative z-20 p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 pb-3.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const count = statusCounts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                data-active={active}
                onClick={() => setStatusFilter(tab.key)}
                className="hw-pill-btn !px-3.5 !py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#F0F5F4] dark:bg-[#212A2D] text-[#163D42] dark:text-[#F4F7F7]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#2C2C2E] dark:text-white absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="بحث برقم الطلب أو الاسم أو الرقم الوطني..."
              className="w-full hw-filter-input pr-10 pl-4 py-2.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-xs text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A] dark:placeholder:text-[#8E8F90] focus:outline-none focus:border-[#147A77]"
            />
          </div>

          <div className="md:col-span-3">
            <div className="relative">
              <Layers className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={serviceTypeFilter}
                onChange={(e) => setServiceTypeFilter(e.target.value)}
                className="w-full hw-filter-input pr-9 pl-3 py-2.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-xs text-[#163D42] dark:text-[#F4F7F7] focus:outline-none focus:border-[#147A77]"
              >
                <option value="all">جميع أنواع الخدمات</option>
                {serviceTypeOptions.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
                className="w-full hw-filter-input pr-9 pl-3 py-2.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-xs text-[#163D42] dark:text-[#F4F7F7] focus:outline-none focus:border-[#147A77]"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="oldest">الأقدم أولاً</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-2">
            <button
              type="button"
              data-active={isAdvancedActive}
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className="hw-pill-btn w-full !py-2.5 !px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Filter className={`w-3.5 h-3.5 ${isAdvancedActive ? "text-white" : "text-[#2C2C2E] dark:text-white"}`} />
              <span>فلاتر متقدمة</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showAdvancedFilters && (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, height: 0, overflow: "hidden" }}
              animate={{ opacity: 1, height: "auto", transitionEnd: { overflow: "visible" } }}
              exit={{ opacity: 0, height: 0, overflow: "hidden" }}
              transition={{ duration: 0.2, ease: EASE_SMOOTH }}
              className="overflow-visible"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                <div>
                  <label className="block text-[11px] font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-1">
                    الفرع / الموقع
                  </label>
                  <div className="relative">
                    <Building2 className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={branchFilter}
                      onChange={(e) => setBranchFilter(e.target.value)}
                      className="w-full hw-filter-input pr-9 pl-3 py-2 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-xs text-[#163D42] dark:text-[#F4F7F7] focus:outline-none focus:border-[#147A77]"
                    >
                      <option value="all">جميع الفروع</option>
                      {branchOptions.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="requests-date-from-day"
                    className="block text-[11px] font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-1"
                  >
                    من تاريخ
                  </label>
                  <DateInput
                    id="requests-date-from"
                    value={dateFrom}
                    onChange={setDateFrom}
                    aria-label="من تاريخ"
                    inputClassName="hw-filter-input rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08] py-1 text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="requests-date-to-day"
                    className="block text-[11px] font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-1"
                  >
                    إلى تاريخ
                  </label>
                  <DateInput
                    id="requests-date-to"
                    value={dateTo}
                    onChange={setDateTo}
                    aria-label="إلى تاريخ"
                    inputClassName="hw-filter-input rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08] py-1 text-xs"
                  />
                </div>

                {activeFiltersCount > 0 && (
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={resetFilters}
                      title="إعادة ضبط الفلاتر"
                      className="hw-pill-btn !px-3.5 !py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                      <span>مسح الفلاتر</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#456A6D] dark:text-[#8E9B9D]">
          <span>
            عرض <strong className="font-mono tabular-nums text-[#163D42] dark:text-[#F4F7F7]">{filteredRequests.length}</strong>{" "}
            من أصل <strong className="font-mono tabular-nums text-[#163D42] dark:text-[#F4F7F7]">{requests.length}</strong> طلب
          </span>
          {activeFiltersCount > 0 && !showAdvancedFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="hw-pill-btn !px-3 !py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
              <span>إعادة ضبط الفلاتر ({activeFiltersCount})</span>
            </button>
          )}
        </div>
      </BentoCard>

      <BentoCard className="overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-[#456A6D] dark:text-[#8E9B9D]">
            <RefreshCw className="w-7 h-7 animate-spin text-[#147A77] dark:text-[#178A86]" />
            <p className="text-sm font-bold">جاري تحميل طلبات الخدمة...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] flex items-center justify-center text-[#2C2C2E] dark:text-[#8E8F90]">
              <FileText className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
              لا توجد طلبات مطابقة للبحث
            </h3>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="hw-pill-btn !px-4 !py-2 text-xs font-bold mt-2 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F0F5F4] dark:bg-[#212A2D] border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 text-[11px] font-bold text-[#456A6D] dark:text-[#8E9B9D]">
                  <th className="py-3.5 px-4">رقم الطلب</th>
                  <th className="py-3.5 px-4">المواطن</th>
                  <th className="py-3.5 px-4">نوع الخدمة</th>
                  <th className="py-3.5 px-4">الفرع</th>
                  <th className="py-3.5 px-4">تاريخ التقديم</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]/70 dark:divide-[#8E8F90]/12 text-xs">
                {filteredRequests.map((req) => {
                  const parsed = parsedById.get(req.id);
                  const statusStyle =
                    REQUEST_STATUS_COLORS[req.status] || REQUEST_STATUS_COLORS.Pending;
                  const statusLabel = REQUEST_STATUS_LABELS[req.status] || req.status;

                  return (
                    <tr
                      key={req.id}
                      onClick={() => handleOpenReview(req)}
                      className="hover:bg-[#F0F5F4]/80 dark:hover:bg-[#283336]/60 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono tabular-nums font-bold text-[#163D42] dark:text-[#F4F7F7]">
                          {req.requestNumber}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {parsed?.photoUrl ? (
                            <img
                              src={parsed.photoUrl}
                              alt={req.personFullName}
                              className="w-8 h-8 rounded-full object-cover border border-[#E2EAE7] dark:border-white/[0.08] shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-[#147A77] dark:text-white flex items-center justify-center shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-1.5">
                              <span>{req.personFullName}</span>
                              {parsed?.citizenNote && (
                                <span
                                  title="يحتوي على ملاحظة من المواطن"
                                  className="inline-flex items-center text-[#C29B48] dark:text-white"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] font-mono tabular-nums">
                              {req.nationalNumber}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                          {req.serviceTypeName}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-[#456A6D] dark:text-[#8E9B9D]">
                        {req.branchName}
                      </td>

                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#6D898A] dark:text-[#8E8F90] whitespace-nowrap">
                        {formatDate(req.submissionDate || req.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusStyle.badge}`}
                        >
                          {statusLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenReview(req);
                          }}
                          className="hw-pill-btn !px-3.5 !py-1.5 !rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                          <span>مراجعة</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </BentoCard>

      <AnimatePresence>
        {selectedRequest && selectedParsed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 hw-dialog-scrim">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              transition={{ duration: 0.2, ease: EASE_SMOOTH }}
              className="hw-dialog-surface rounded-2xl shadow-none dark:border-white/[0.08] w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between gap-4 bg-white dark:bg-[#192022]">
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <ServiceIconTile icon={ShieldCheck} tone="teal" size="md" />
                    <span className="hw-gold-dot absolute -top-0.5 -right-0.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-black text-[#163D42] dark:text-[#F4F7F7]">
                        مراجعة الطلب{" "}
                        <span className="font-mono tabular-nums text-[#0C4A4E] dark:text-[#D9B462]">
                          #{selectedRequest.requestNumber}
                        </span>
                      </h2>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          (
                            REQUEST_STATUS_COLORS[selectedRequest.status] ||
                            REQUEST_STATUS_COLORS.Pending
                          ).badge
                        }`}
                      >
                        {REQUEST_STATUS_LABELS[selectedRequest.status] ||
                          selectedRequest.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
                      {selectedRequest.serviceTypeName} • {selectedRequest.branchName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  aria-label="إغلاق"
                  className="p-2 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] text-[#2C2C2E] dark:text-white cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                <div className="p-4 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {selectedParsed.photoUrl ? (
                      <img
                        src={selectedParsed.photoUrl}
                        alt={selectedRequest.personFullName}
                        className="w-14 h-14 rounded-xl object-cover border border-[#E2EAE7] dark:border-white/[0.08]"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] text-[#147A77] dark:text-white flex items-center justify-center">
                        <User className="w-6 h-6" />
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-black text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedRequest.personFullName}
                      </div>
                      <div className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] font-mono tabular-nums mt-0.5">
                        الرقم الوطني: {selectedRequest.nationalNumber}
                      </div>
                      <div className="text-[11px] text-[#6D898A] dark:text-[#8E8F90] font-mono tabular-nums mt-0.5">
                        تاريخ التقديم:{" "}
                        {formatDateTime(
                          selectedRequest.submissionDate || selectedRequest.createdAt
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {selectedParsed.citizenNote && (
                  <div className="p-4 rounded-xl bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border border-[#C29B48]/30 dark:border-[#D9B462]/25 space-y-1.5">
                    <div className="flex items-center gap-2 font-black text-[#7D5E1F] dark:text-[#D9B462] text-xs">
                      <MessageSquare className="w-4 h-4 text-[#C29B48] dark:text-white" />
                      <span>ملاحظة المواطن المرفقة من التطبيق</span>
                    </div>
                    <p className="text-xs text-[#163D42] dark:text-[#F4F7F7] leading-relaxed whitespace-pre-wrap">
                      {selectedParsed.citizenNote}
                    </p>
                  </div>
                )}

                {selectedParsed.details.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-black text-[#163D42] dark:text-[#F4F7F7] text-xs">
                      بيانات الطلب المسجلة
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedParsed.details.map((field) => (
                        <div
                          key={field.key}
                          className="p-3 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] flex items-center justify-between gap-2"
                        >
                          <span className="text-[#456A6D] dark:text-[#8E9B9D] font-semibold">
                            {field.label}:
                          </span>
                          <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] font-mono tabular-nums">
                            {field.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-[#163D42] dark:text-[#F4F7F7] text-xs flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#147A77] dark:text-white" />
                      <span>المرفقات والوثائق ({selectedParsed.attachments.length})</span>
                    </h3>
                    {selectedParsed.attachments.length > 0 && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          allAttachmentsVerified
                            ? "bg-emerald-50 text-[#126B58] border-emerald-200/80 dark:bg-[#20C373]/12 dark:text-[#20C373] dark:border-[#20C373]/25"
                            : "bg-[#C29B48]/10 text-[#9A762D] border-[#C29B48]/30 dark:bg-[#D9B462]/12 dark:text-[#D9B462] dark:border-[#D9B462]/25"
                        }`}
                      >
                        {allAttachmentsVerified
                          ? "تم توثيق المرفقات"
                          : "مرفقات غير موثقة"}
                      </span>
                    )}
                  </div>

                  {selectedParsed.attachments.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-dashed border-[#E2EAE7] dark:border-white/[0.08] text-center text-[#6D898A] dark:text-[#8E9B9D]">
                      لا توجد مستندات مرفقة مع هذا الطلب.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedParsed.attachments.map((att) => {
                        const isVerified = Boolean(verifiedAttachmentIds[att.id]);
                        return (
                          <div
                            key={att.id}
                            className={`p-3 rounded-xl border transition-all flex flex-col gap-2.5 ${
                              isVerified
                                ? "bg-emerald-50/50 dark:bg-[#20C373]/8 border-emerald-300/80 dark:border-[#20C373]/30"
                                : "bg-[#F0F5F4] dark:bg-[#212A2D] border-[#E2EAE7] dark:border-white/[0.08]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {att.kind === "image" ? (
                                  <ImageIcon className="w-4 h-4 text-[#147A77] dark:text-white shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-[#147A77] dark:text-white shrink-0" />
                                )}
                                <span className="font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
                                  {att.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleViewAttachment(att)}
                                  className="hw-coral-btn !px-2.5 !py-1 !rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3 text-white" />
                                  <span>معاينة</span>
                                </button>
                                <a
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    if (selectedRequest.status === "Pending") {
                                      transitionPendingToUnderReview(selectedRequest);
                                    }
                                  }}
                                  className="p-1.5 rounded-lg border border-[#E2EAE7] dark:border-white/[0.08] bg-white dark:bg-[#192022] text-[#2C2C2E] dark:text-white hover:bg-[#E6F1EE] dark:hover:bg-[#283336] transition-colors"
                                  title="فتح في نافذة جديدة"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                                </a>
                              </div>
                            </div>

                            {att.kind === "image" && (
                              <button
                                type="button"
                                onClick={() => handleViewAttachment(att)}
                                className="w-full h-28 rounded-xl overflow-hidden border border-[#E2EAE7] dark:border-white/[0.08] bg-white dark:bg-[#192022] cursor-pointer"
                              >
                                <img
                                  src={att.url}
                                  alt={att.label}
                                  className="w-full h-full object-contain"
                                />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleAttachmentVerified(att.id)}
                              className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                isVerified
                                  ? "bg-[#126B58] dark:bg-[#20C373] text-white dark:text-[#121718]"
                                  : "bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] text-[#163D42] dark:text-[#F4F7F7] hover:border-[#126B58] dark:hover:border-[#20C373]"
                              }`}
                            >
                              {isVerified ? (
                                <>
                                  <CheckSquare className="w-3.5 h-3.5" />
                                  <span>تم توثيق المرفق</span>
                                </>
                              ) : (
                                <>
                                  <Square className="w-3.5 h-3.5" />
                                  <span>توثيق المرفق</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {selectedRequest.rejectionReason &&
                  (selectedRequest.status === "Rejected" ||
                    selectedRequest.status === "Cancelled") && (
                    <div className="p-3.5 rounded-xl bg-rose-50/90 dark:bg-[#FF5A52]/12 border border-rose-200/80 dark:border-[#FF5A52]/25 space-y-1">
                      <div className="font-bold text-[#C8433E] dark:text-[#FF5A52]">
                        {selectedRequest.status === "Cancelled" ? "سبب الإلغاء:" : "سبب الرفض:"}
                      </div>
                      <p className="text-[#163D42] dark:text-[#F4F7F7]">
                        {selectedRequest.rejectionReason}
                      </p>
                    </div>
                  )}

                {selectedRequest.status !== "Issued" &&
                  selectedRequest.status !== "Rejected" &&
                  selectedRequest.status !== "Cancelled" &&
                  !isRejecting &&
                  !isCancelling && (
                    <div className="space-y-1.5">
                      <label className="block font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        ملاحظة إضافية (اختياري):
                      </label>
                      <textarea
                        rows={2}
                        value={optionalNote}
                        onChange={(e) => setOptionalNote(e.target.value)}
                        placeholder="ملاحظة إضافية..."
                        className="w-full hw-filter-input rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] p-3 text-xs text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A] dark:placeholder:text-[#8E8F90] focus:outline-none focus:border-[#147A77]"
                      />
                    </div>
                  )}

                {isRejecting && (
                  <div className="p-4 rounded-xl bg-rose-50/90 dark:bg-[#FF5A52]/12 border border-rose-200/80 dark:border-[#FF5A52]/25 space-y-2.5">
                    <label className="block font-bold text-[#C8433E] dark:text-[#FF5A52]">
                      سبب رفض الطلب (مطلوب):
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="أدخل سبب الرفض..."
                      className="w-full rounded-xl bg-white dark:bg-[#192022] border border-rose-300 dark:border-[#FF5A52]/35 p-2.5 text-xs text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A] dark:placeholder:text-[#8E8F90] focus:outline-none focus:border-[#C8433E] dark:focus:border-[#FF5A52]"
                    />
                  </div>
                )}

                {isCancelling && (
                  <div className="p-4 rounded-xl bg-[#C29B48]/10 dark:bg-[#D9B462]/12 border border-[#C29B48]/30 dark:border-[#D9B462]/25 space-y-3">
                    {selectedParsed.citizenNote && (
                      <div className="p-3 rounded-xl bg-white dark:bg-[#192022] border border-[#C29B48]/30 dark:border-[#D9B462]/25 space-y-1">
                        <div className="text-[11px] font-bold text-[#9A762D] dark:text-[#D9B462] flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-[#C29B48] dark:text-white" />
                          <span>ملاحظة المواطن من التطبيق:</span>
                        </div>
                        <p className="text-xs text-[#163D42] dark:text-[#F4F7F7]">
                          {selectedParsed.citizenNote}
                        </p>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label className="block font-bold text-[#9A762D] dark:text-[#D9B462]">
                        سبب إلغاء الطلب (اختياري):
                      </label>
                      <textarea
                        rows={2}
                        value={cancellationReason}
                        onChange={(e) => setCancellationReason(e.target.value)}
                        placeholder="اكتب سبب إلغاء الطلب..."
                        className="w-full rounded-xl bg-white dark:bg-[#192022] border border-[#C29B48]/40 dark:border-[#D9B462]/30 p-2.5 text-xs text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A] dark:placeholder:text-[#8E8F90] focus:outline-none focus:border-[#C29B48] dark:focus:border-[#D9B462]"
                      />
                    </div>
                  </div>
                )}

                {selectedRequest.statusHistory && selectedRequest.statusHistory.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12">
                    <h3 className="font-black text-[#163D42] dark:text-[#F4F7F7] text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#6D898A] dark:text-white" />
                      <span>سجل تغييرات الحالة</span>
                    </h3>
                    <div className="space-y-1.5">
                      {selectedRequest.statusHistory.map((h) => (
                        <div
                          key={h.id}
                          className="p-2.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#163D42] dark:text-[#F4F7F7]">
                              {REQUEST_STATUS_LABELS[h.status] || h.status}
                            </span>
                            {h.note && (
                              <span className="text-[#456A6D] dark:text-[#8E9B9D]">
                                - {h.note}
                              </span>
                            )}
                          </div>
                          <span className="font-mono tabular-nums text-[#6D898A] dark:text-[#8E8F90]">
                            {formatDateTime(h.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {modalError && (
                  <div className="p-3 rounded-xl bg-rose-50/90 dark:bg-[#FF5A52]/12 border border-rose-200/80 dark:border-[#FF5A52]/25 flex items-center gap-2 text-xs text-[#C8433E] dark:text-[#FF5A52]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">{modalError}</span>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 bg-white dark:bg-[#192022] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="hw-dialog-cancel-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {isRejecting ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRejecting(false);
                          setModalError(null);
                        }}
                        className="hw-dialog-cancel-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange("Rejected")}
                        disabled={actionLoading}
                        className="px-5 py-2 rounded-xl bg-[#C8433E] hover:bg-[#AE3530] dark:bg-[#D9433C] dark:hover:bg-[#E6514A] text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {actionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                        <span>تأكيد الرفض</span>
                      </button>
                    </>
                  ) : isCancelling ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCancelling(false);
                          setModalError(null);
                        }}
                        className="hw-dialog-cancel-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRequest}
                        disabled={actionLoading}
                        className="hw-coral-btn !px-5 !py-2 !rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {actionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                        <span>تأكيد الإلغاء</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {selectedRequest.status !== "Issued" &&
                        selectedRequest.status !== "Rejected" &&
                        selectedRequest.status !== "Cancelled" && (
                          <>
                            <button
                              type="button"
                              onClick={() => setIsCancelling(true)}
                              className="px-4 py-2 rounded-xl border border-[#C29B48]/40 dark:border-[#D9B462]/35 text-[#9A762D] dark:text-[#D9B462] hover:bg-[#C29B48]/10 dark:hover:bg-[#D9B462]/12 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>إلغاء</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsRejecting(true)}
                              className="px-4 py-2 rounded-xl border border-rose-300 dark:border-[#FF5A52]/35 text-[#C8433E] dark:text-[#FF5A52] hover:bg-rose-50 dark:hover:bg-[#FF5A52]/12 font-bold text-xs cursor-pointer"
                            >
                              رفض
                            </button>
                          </>
                        )}

                      {(selectedRequest.status === "Pending" ||
                        selectedRequest.status === "UnderReview") && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange("Approved")}
                          disabled={actionLoading}
                          className="hw-coral-btn !px-5 !py-2 !rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          {actionLoading ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>اعتماد</span>
                        </button>
                      )}

                      {(selectedRequest.status === "UnderReview" ||
                        selectedRequest.status === "Approved") && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange("Issued")}
                          disabled={actionLoading}
                          className="px-5 py-2 rounded-xl bg-[#126B58] hover:bg-[#0C4A4E] dark:bg-[#20C373] dark:hover:bg-[#19A962] text-white dark:text-[#121718] font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          {actionLoading ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Printer className="w-3.5 h-3.5" />
                          )}
                          <span>إصدار</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewAttachment && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 hw-dialog-scrim"
            onClick={() => setPreviewAttachment(null)}
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="hw-dialog-surface rounded-2xl shadow-none dark:border-white/[0.08] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex items-center justify-between">
                <span className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                  {previewAttachment.label}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewAttachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hw-pill-btn !px-3 !py-1.5 text-xs font-bold flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#2C2C2E] dark:text-white" />
                    <span>فتح في تبويب جديد</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(null)}
                    aria-label="إغلاق"
                    className="p-1.5 rounded-xl hover:bg-[#F0F5F4] dark:hover:bg-[#283336] text-[#2C2C2E] dark:text-white cursor-pointer transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-[#F0F5F4] dark:bg-[#121718]">
                {previewAttachment.kind === "image" ? (
                  <img
                    src={previewAttachment.url}
                    alt={previewAttachment.label}
                    className="max-w-full max-h-[72vh] object-contain rounded-xl"
                  />
                ) : (
                  <iframe
                    src={previewAttachment.url}
                    title={previewAttachment.label}
                    className="w-full h-[72vh] rounded-xl bg-white"
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CreateRequestModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        portalType={portalType}
        onSuccess={(newReq) => {
          setRequests((prev) => [newReq, ...prev]);
          setCreateModalOpen(false);
        }}
      />
    </div>
  );
}
