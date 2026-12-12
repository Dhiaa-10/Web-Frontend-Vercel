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
  Zap,
  Filter,
  RotateCcw,
  Building2,
  Calendar,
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
import { CreateRequestModal } from "@/components/shared/CreateRequestModal";
import { useNotification } from "@/context/NotificationContext";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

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
  urgentPriority: boolean;
  photoUrl: string | null;
  attachments: ParsedAttachment[];
  details: ParsedDetailField[];
}

const MARITAL_STATUS_MAP: Record<number, string> = {
  1: "أعزب / عزباء",
  2: "متزوج / متزوجة",
  3: "مطلق / مطلقة",
  4: "أرمل / أرملة",
};

const PASSPORT_TYPE_MAP: Record<number, string> = {
  1: "جواز سفر عادي",
  2: "جواز سفر دبلوماسي",
  3: "جواز سفر خاص",
};

const GENDER_MAP: Record<number, string> = {
  1: "ذكر",
  2: "أنثى",
};

const BLOOD_GROUP_MAP: Record<number, string> = {
  1: "A+",
  2: "A-",
  3: "B+",
  4: "B-",
  5: "AB+",
  6: "AB-",
  7: "O+",
  8: "O-",
};

const DETAIL_LABELS: Record<string, string> = {
  nationalNumber: "الرقم الوطني",
  maritalStatus: "الحالة الاجتماعية",
  governorate: "المحافظة",
  district: "المديرية",
  addressDetails: "العنوان التفصيلي",
  passportType: "نوع الجواز",
  previousPassportNumber: "رقم الجواز السابق",
  familyNumber: "رقم البطاقة العائلية",
  fatherNationalNumber: "الرقم الوطني للأب",
  motherNationalNumber: "الرقم الوطني للأم",
  firstName: "اسم المولود",
  dateOfBirth: "تاريخ الميلاد",
  placeOfBirth: "مكان الميلاد",
  gender: "الجنس",
  bloodGroup: "فصيلة الدم",
  deceasedNationalNumber: "الرقم الوطني للمتوفى",
  deathDate: "تاريخ الوفاة",
  placeOfDeath: "مكان الوفاة",
  causeOfDeath: "سبب الوفاة",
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

function parseRequestData(
  requestDataJson?: string | null,
  serviceTypeCode?: string | null
): ParsedRequestData {
  const result: ParsedRequestData = {
    citizenNote: null,
    urgentPriority: Boolean(serviceTypeCode?.toUpperCase().includes("URGENT")),
    photoUrl: null,
    attachments: [],
    details: [],
  };

  if (!requestDataJson || !requestDataJson.trim()) {
    return result;
  }

  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(requestDataJson);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return result;
    }
    parsed = raw as Record<string, unknown>;
  } catch {
    return result;
  }

  // 1. Citizen note from mobile app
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

  // 2. Urgent / Priority flag
  if (
    parsed.urgentPriority === true ||
    parsed.isUrgent === true ||
    parsed.priority === "urgent" ||
    parsed.priority === "high" ||
    parsed.priority === 1
  ) {
    result.urgentPriority = true;
  }

  // 3. Attachments via filesService.getFullUrl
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

  // 4. Structured detail fields
  for (const [key, rawVal] of Object.entries(parsed)) {
    if (IGNORED_DETAIL_KEYS.has(key)) continue;
    if (rawVal === null || rawVal === undefined || rawVal === "") continue;
    if (typeof rawVal === "object") continue;

    let formattedVal = String(rawVal);
    if (key === "maritalStatus" && typeof rawVal === "number") {
      formattedVal = MARITAL_STATUS_MAP[rawVal] || formattedVal;
    } else if (key === "passportType" && typeof rawVal === "number") {
      formattedVal = PASSPORT_TYPE_MAP[rawVal] || formattedVal;
    } else if (key === "gender" && typeof rawVal === "number") {
      formattedVal = GENDER_MAP[rawVal] || formattedVal;
    } else if (key === "bloodGroup" && typeof rawVal === "number") {
      formattedVal = BLOOD_GROUP_MAP[rawVal] || formattedVal;
    } else if (key === "dateOfBirth" || key === "deathDate") {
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
      ? "استقبال وفحص وتوثيق مرفقات طلبات الجوازات الإلكترونية، الاعتماد، والإصدار المباشر."
      : "مراجعة وتدقيق معاملات المواطنين الواردة من التطبيق أو الفرع، توثيق المرفقات، والاعتماد والإصدار.";

  // Data state
  const [requests, setRequests] = useState<ServiceRequestDto[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceTypeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Powerful Filter State
  const [searchKeyword, setSearchKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [urgentOnly, setUrgentOnly] = useState<boolean>(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);

  // Auto-refresh preferences from localStorage
  const [autoRefresh, setAutoRefresh] = useState<{ enabled: boolean; intervalSec: number }>(() =>
    readAutoRefreshPrefs()
  );

  // Review Drawer / Modal State
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequestDto | null>(null);
  const [optionalNote, setOptionalNote] = useState("");
  const [verifiedAttachmentIds, setVerifiedAttachmentIds] = useState<Record<string, boolean>>({});
  const [previewAttachment, setPreviewAttachment] = useState<ParsedAttachment | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Reject / Cancel inline panels
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");

  // Create Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const fetchRequests = useCallback(async (isManualOrAuto = false) => {
    if (isManualOrAuto) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await serviceRequestsService.getBranchServiceRequests({
        pageNumber: 1,
        pageSize: 200,
      });
      setRequests(res.items || []);
    } catch (err) {
      console.error("[UnifiedServiceRequestsView] Failed to fetch requests:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load initial requests & service types
  useEffect(() => {
    fetchRequests(false);

    const orgKey = portalType === "passports" ? "الجوازات" : "الأحوال المدنية";
    const orgId = AGENCY_ORGANIZATION_IDS[orgKey];
    serviceRequestsService
      .getServiceTypes(orgId)
      .then((types) => setServiceTypes(types || []))
      .catch(() => setServiceTypes([]));
  }, [fetchRequests, portalType]);

  // Sync auto-refresh preference from localStorage & listen for changes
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

  // Pre-parse requestDataJson for all items once
  const parsedById = useMemo(() => {
    const map = new Map<string, ParsedRequestData>();
    for (const req of requests) {
      map.set(req.id, parseRequestData(req.requestDataJson, req.serviceTypeCode));
    }
    return map;
  }, [requests]);

  // Dynamic filter options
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

  // KPI & tab counts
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
    let urgent = 0;
    for (const req of requests) {
      if (counts[req.status] !== undefined) {
        counts[req.status] += 1;
      }
      if (parsedById.get(req.id)?.urgentPriority) {
        urgent += 1;
      }
    }
    return { ...counts, urgent };
  }, [requests, parsedById]);

  // Filtered & sorted requests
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
      if (urgentOnly && !parsed?.urgentPriority) return false;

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
    urgentOnly,
  ]);

  const activeFiltersCount =
    (searchKeyword.trim() ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (serviceTypeFilter !== "all" ? 1 : 0) +
    (branchFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (urgentOnly ? 1 : 0) +
    (sortOrder !== "newest" ? 1 : 0);

  const resetFilters = () => {
    setSearchKeyword("");
    setStatusFilter("all");
    setServiceTypeFilter("all");
    setBranchFilter("all");
    setDateFrom("");
    setDateTo("");
    setSortOrder("newest");
    setUrgentOnly(false);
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
      const msg = "يرجى كتابة سبب الرفض ليظهر للمواطن.";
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
      parseRequestData(selectedRequest.requestDataJson, selectedRequest.serviceTypeCode)
    : null;

  const allAttachmentsVerified =
    !selectedParsed ||
    selectedParsed.attachments.length === 0 ||
    selectedParsed.attachments.every((a) => verifiedAttachmentIds[a.id]);

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-[#0F2F33] dark:text-white tracking-tight flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#0C4A4E]/10 dark:bg-teal-500/15 text-[#0C4A4E] dark:text-teal-300 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </span>
            <span>{title || defaultTitle}</span>
          </h1>
          <p className="text-xs md:text-sm text-[#4A6B6F] dark:text-[#8FB0AA] mt-1.5">
            {subtitle || defaultSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {autoRefresh.enabled && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/40">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>تحديث تلقائي ({autoRefresh.intervalSec}ث)</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => fetchRequests(true)}
            disabled={refreshing || loading}
            className="v22-pill-btn !px-4 !py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="v22-coral-btn !px-5 !py-2.5 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>تقديم طلب جديد</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("all")}
            className={`p-4 cursor-pointer transition-all ${
              statusFilter === "all" ? "ring-2 ring-[#0C4A4E] dark:ring-teal-400" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-[#4A6B6F] dark:text-[#8FB0AA]">
              إجمالي الطلبات
            </div>
            <div className="text-2xl font-black text-[#0F2F33] dark:text-white mt-1 font-mono">
              <AnimatedCounter value={statusCounts.all} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Pending")}
            className={`p-4 cursor-pointer transition-all ${
              statusFilter === "Pending" ? "ring-2 ring-amber-500" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
              قيد الانتظار
            </div>
            <div className="text-2xl font-black text-amber-800 dark:text-amber-200 mt-1 font-mono">
              <AnimatedCounter value={statusCounts.Pending} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("UnderReview")}
            className={`p-4 cursor-pointer transition-all ${
              statusFilter === "UnderReview" ? "ring-2 ring-sky-500" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
              قيد المراجعة
            </div>
            <div className="text-2xl font-black text-sky-800 dark:text-sky-200 mt-1 font-mono">
              <AnimatedCounter value={statusCounts.UnderReview} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Approved")}
            className={`p-4 cursor-pointer transition-all ${
              statusFilter === "Approved" ? "ring-2 ring-blue-500" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
              تم الاعتماد
            </div>
            <div className="text-2xl font-black text-blue-800 dark:text-blue-200 mt-1 font-mono">
              <AnimatedCounter value={statusCounts.Approved} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setStatusFilter("Issued")}
            className={`p-4 cursor-pointer transition-all ${
              statusFilter === "Issued" ? "ring-2 ring-emerald-500" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              تم الإصدار
            </div>
            <div className="text-2xl font-black text-emerald-800 dark:text-emerald-200 mt-1 font-mono">
              <AnimatedCounter value={statusCounts.Issued} />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard
            onClick={() => setUrgentOnly((prev) => !prev)}
            className={`p-4 cursor-pointer transition-all ${
              urgentOnly ? "ring-2 ring-rose-500 bg-rose-50/40 dark:bg-rose-950/20" : ""
            }`}
          >
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" />
              <span>طلبات عاجلة</span>
            </div>
            <div className="text-2xl font-black text-rose-800 dark:text-rose-200 mt-1 font-mono">
              <AnimatedCounter value={statusCounts.urgent} />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Powerful Filtering Bar */}
      <BentoCard className="p-4 md:p-5 space-y-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/10 pb-3.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const count = statusCounts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? "bg-[#0C4A4E] text-white shadow-sm"
                    : "bg-[#F3F7F6] dark:bg-[#05292B] text-[#355A5E] dark:text-[#A9C9C4] hover:bg-[#E7EEEB] dark:hover:bg-[#0B3B3E]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white dark:bg-[#031F21] text-[#0F2F33] dark:text-teal-200"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + Primary Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#6B8C90] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="بحث برقم الطلب، اسم المواطن، الرقم الوطني، أو ملاحظة المواطن..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
            />
          </div>

          <div className="md:col-span-3">
            <div className="relative">
              <Layers className="w-3.5 h-3.5 text-[#6B8C90] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={serviceTypeFilter}
                onChange={(e) => setServiceTypeFilter(e.target.value)}
                className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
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
              <ArrowUpDown className="w-3.5 h-3.5 text-[#6B8C90] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
                className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="oldest">الأقدم أولاً</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                showAdvancedFilters || branchFilter !== "all" || dateFrom || dateTo || urgentOnly
                  ? "bg-[#0C4A4E]/10 dark:bg-teal-500/15 border-[#0C4A4E]/30 text-[#0C4A4E] dark:text-teal-300"
                  : "bg-[#F7FAFA] dark:bg-[#031F21] border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-[#355A5E] dark:text-[#A9C9C4]"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>فلاتر متقدمة</span>
            </button>
          </div>
        </div>

        {/* Advanced Filters Row */}
        <AnimatePresence>
          {showAdvancedFilters && (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: EASE_V22 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/10">
                <div>
                  <label className="block text-[11px] font-bold text-[#4A6B6F] dark:text-[#8FB0AA] mb-1">
                    الفرع / الموقع
                  </label>
                  <div className="relative">
                    <Building2 className="w-3.5 h-3.5 text-[#6B8C90] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={branchFilter}
                      onChange={(e) => setBranchFilter(e.target.value)}
                      className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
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
                  <label className="block text-[11px] font-bold text-[#4A6B6F] dark:text-[#8FB0AA] mb-1">
                    من تاريخ
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[#6B8C90] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      dir="ltr"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs font-mono text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4A6B6F] dark:text-[#8FB0AA] mb-1">
                    إلى تاريخ
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[#6B8C90] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      dir="ltr"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-xs font-mono text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
                    />
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setUrgentOnly((prev) => !prev)}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      urgentOnly
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-[#F7FAFA] dark:bg-[#031F21] border-[#DCE7E5] dark:border-[#BFE5DF]/15 text-[#355A5E] dark:text-[#A9C9C4]"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>العاجل فقط</span>
                  </button>

                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      title="إعادة ضبط الفلاتر"
                      className="py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>مسح</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Filter Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4A6B6F] dark:text-[#8FB0AA]">
          <span>
            عرض <strong className="font-mono text-[#0F2F33] dark:text-white">{filteredRequests.length}</strong>{" "}
            من أصل <strong className="font-mono text-[#0F2F33] dark:text-white">{requests.length}</strong> طلب
          </span>
          {activeFiltersCount > 0 && !showAdvancedFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إعادة ضبط الفلاتر ({activeFiltersCount})</span>
            </button>
          )}
        </div>
      </BentoCard>

      {/* Requests Table */}
      <BentoCard className="overflow-hidden">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-[#4A6B6F] dark:text-[#8FB0AA]">
            <RefreshCw className="w-7 h-7 animate-spin text-[#0C4A4E] dark:text-teal-400" />
            <p className="text-sm font-bold">جاري تحميل طلبات الخدمة...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F3F7F6] dark:bg-[#05292B] flex items-center justify-center text-[#6B8C90]">
              <FileText className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#0F2F33] dark:text-white">
              لا توجد طلبات مطابقة للبحث
            </h3>
            <p className="text-xs text-[#4A6B6F] dark:text-[#8FB0AA] max-w-md">
              جرّب تعديل معايير الفلترة أو البحث بكلمة أخرى أو إعادة ضبط الفلاتر.
            </p>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="v22-pill-btn !px-4 !py-2 text-xs font-bold mt-2 cursor-pointer"
              >
                إعادة ضبط الفلاتر
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F7FAFA] dark:bg-[#031F21] border-b border-[#E7EEEB] dark:border-[#BFE5DF]/10 text-[11px] font-bold text-[#4A6B6F] dark:text-[#8FB0AA]">
                  <th className="py-3.5 px-4">رقم الطلب</th>
                  <th className="py-3.5 px-4">المواطن</th>
                  <th className="py-3.5 px-4">نوع الخدمة</th>
                  <th className="py-3.5 px-4">الفرع</th>
                  <th className="py-3.5 px-4">تاريخ التقديم</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EEEB] dark:divide-[#BFE5DF]/10 text-xs">
                {filteredRequests.map((req) => {
                  const parsed = parsedById.get(req.id);
                  const statusStyle =
                    REQUEST_STATUS_COLORS[req.status] || REQUEST_STATUS_COLORS.Pending;
                  const statusLabel = REQUEST_STATUS_LABELS[req.status] || req.status;

                  return (
                    <tr
                      key={req.id}
                      onClick={() => handleOpenReview(req)}
                      className="hover:bg-[#F7FAFA]/80 dark:hover:bg-[#05292B]/60 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#0F2F33] dark:text-white">
                            {req.requestNumber}
                          </span>
                          {parsed?.urgentPriority && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                              <Zap className="w-2.5 h-2.5" />
                              عاجل
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {parsed?.photoUrl ? (
                            <img
                              src={parsed.photoUrl}
                              alt={req.personFullName}
                              className="w-8 h-8 rounded-full object-cover border border-[#DCE7E5] shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#0C4A4E]/10 dark:bg-teal-500/15 text-[#0C4A4E] dark:text-teal-300 flex items-center justify-center shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#0F2F33] dark:text-white flex items-center gap-1.5">
                              <span>{req.personFullName}</span>
                              {parsed?.citizenNote && (
                                <span
                                  title="يحتوي على ملاحظة من المواطن"
                                  className="inline-flex items-center text-amber-600 dark:text-amber-400"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6B8C90] font-mono">
                              {req.nationalNumber}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#163D42] dark:text-[#D5ECE8]">
                          {req.serviceTypeName}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-[#4A6B6F] dark:text-[#8FB0AA]">
                        {req.branchName}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[#4A6B6F] dark:text-[#8FB0AA] whitespace-nowrap">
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
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0C4A4E]/10 hover:bg-[#0C4A4E] text-[#0C4A4E] hover:text-white dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500 dark:hover:text-[#031F21] font-bold text-[11px] transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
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

      {/* Review Drawer / Modal */}
      <AnimatePresence>
        {selectedRequest && selectedParsed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              transition={{ duration: 0.2, ease: EASE_V22 }}
              className="bg-white dark:bg-[#042426] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15 flex items-center justify-between gap-4 bg-[#F7FAFA] dark:bg-[#031F21]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#0C4A4E] text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-black text-[#0F2F33] dark:text-white">
                        مراجعة الطلب{" "}
                        <span className="font-mono text-[#0C4A4E] dark:text-teal-300">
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
                      {selectedParsed.urgentPriority && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                          <Zap className="w-3 h-3" />
                          أولوية عاجلة
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#4A6B6F] dark:text-[#8FB0AA] mt-0.5">
                      {selectedRequest.serviceTypeName} • {selectedRequest.branchName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="p-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                {/* Citizen Info Card */}
                <div className="p-4 rounded-2xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#E7EEEB] dark:border-[#BFE5DF]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {selectedParsed.photoUrl ? (
                      <img
                        src={selectedParsed.photoUrl}
                        alt={selectedRequest.personFullName}
                        className="w-14 h-14 rounded-2xl object-cover border border-[#DCE7E5]"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#0C4A4E]/10 dark:bg-teal-500/15 text-[#0C4A4E] dark:text-teal-300 flex items-center justify-center">
                        <User className="w-6 h-6" />
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-black text-[#0F2F33] dark:text-white">
                        {selectedRequest.personFullName}
                      </div>
                      <div className="text-[11px] text-[#4A6B6F] dark:text-[#8FB0AA] font-mono mt-0.5">
                        الرقم الوطني: {selectedRequest.nationalNumber}
                      </div>
                      <div className="text-[11px] text-[#6B8C90] font-mono mt-0.5">
                        تاريخ التقديم:{" "}
                        {formatDateTime(
                          selectedRequest.submissionDate || selectedRequest.createdAt
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Citizen's Note from Mobile App (Prominently Displayed) */}
                {selectedParsed.citizenNote && (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/50 space-y-1.5">
                    <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200 text-xs">
                      <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>ملاحظة المواطن المرفقة من التطبيق</span>
                    </div>
                    <p className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed whitespace-pre-wrap">
                      {selectedParsed.citizenNote}
                    </p>
                  </div>
                )}

                {/* Request Data Details */}
                {selectedParsed.details.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-black text-[#0F2F33] dark:text-white text-xs">
                      بيانات الطلب المسجلة
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedParsed.details.map((field) => (
                        <div
                          key={field.key}
                          className="p-3 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#E7EEEB] dark:border-[#BFE5DF]/10 flex items-center justify-between gap-2"
                        >
                          <span className="text-[#4A6B6F] dark:text-[#8FB0AA] font-semibold">
                            {field.label}:
                          </span>
                          <span className="font-bold text-[#0F2F33] dark:text-white font-mono">
                            {field.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Attachments & Verification ("توثيق المرفقات") */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-[#0F2F33] dark:text-white text-xs flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#0C4A4E] dark:text-teal-300" />
                      <span>المرفقات والوثائق ({selectedParsed.attachments.length})</span>
                    </h3>
                    {selectedParsed.attachments.length > 0 && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          allAttachmentsVerified
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {allAttachmentsVerified
                          ? "تم توثيق جميع المرفقات"
                          : "يرجى فحص وتوثيق المرفقات"}
                      </span>
                    )}
                  </div>

                  {selectedParsed.attachments.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-[#F7FAFA] dark:bg-[#031F21] border border-dashed border-[#DCE7E5] dark:border-[#BFE5DF]/20 text-center text-[#6B8C90]">
                      لا توجد مستندات مرفقة مع هذا الطلب.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedParsed.attachments.map((att) => {
                        const isVerified = Boolean(verifiedAttachmentIds[att.id]);
                        return (
                          <div
                            key={att.id}
                            className={`p-3 rounded-2xl border transition-all flex flex-col gap-2.5 ${
                              isVerified
                                ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700/50"
                                : "bg-[#F7FAFA] dark:bg-[#031F21] border-[#DCE7E5] dark:border-[#BFE5DF]/15"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {att.kind === "image" ? (
                                  <ImageIcon className="w-4 h-4 text-[#0C4A4E] dark:text-teal-300 shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-[#0C4A4E] dark:text-teal-300 shrink-0" />
                                )}
                                <span className="font-bold text-[#0F2F33] dark:text-white truncate">
                                  {att.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleViewAttachment(att)}
                                  className="px-2.5 py-1 rounded-lg bg-[#0C4A4E] text-white text-[11px] font-bold hover:bg-[#09383B] flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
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
                                  className="p-1.5 rounded-lg border border-[#DCE7E5] dark:border-[#BFE5DF]/20 text-[#4A6B6F] dark:text-[#8FB0AA] hover:bg-white dark:hover:bg-[#05292B]"
                                  title="فتح في نافذة جديدة"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>

                            {att.kind === "image" && (
                              <button
                                type="button"
                                onClick={() => handleViewAttachment(att)}
                                className="w-full h-28 rounded-xl overflow-hidden border border-[#E7EEEB] dark:border-[#BFE5DF]/10 bg-white dark:bg-[#021718] cursor-pointer"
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
                                  ? "bg-emerald-600 text-white"
                                  : "bg-white dark:bg-[#042426] border border-[#DCE7E5] dark:border-[#BFE5DF]/20 text-[#355A5E] dark:text-[#A9C9C4] hover:border-emerald-500"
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

                {/* Rejection / Cancellation Reason Display if already Rejected/Cancelled */}
                {selectedRequest.rejectionReason &&
                  (selectedRequest.status === "Rejected" ||
                    selectedRequest.status === "Cancelled") && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 space-y-1">
                      <div className="font-bold text-rose-800 dark:text-rose-200">
                        {selectedRequest.status === "Cancelled" ? "سبب الإلغاء:" : "سبب الرفض:"}
                      </div>
                      <p className="text-rose-900 dark:text-rose-100">
                        {selectedRequest.rejectionReason}
                      </p>
                    </div>
                  )}

                {/* Optional Arabic Note (Empty by default) */}
                {selectedRequest.status !== "Issued" &&
                  selectedRequest.status !== "Rejected" &&
                  selectedRequest.status !== "Cancelled" &&
                  !isRejecting &&
                  !isCancelling && (
                    <div className="space-y-1.5">
                      <label className="block font-bold text-[#355A5E] dark:text-[#A9C9C4]">
                        ملاحظة إضافية (اختياري):
                      </label>
                      <textarea
                        rows={2}
                        value={optionalNote}
                        onChange={(e) => setOptionalNote(e.target.value)}
                        placeholder="أضف ملاحظة باللغة العربية عند الحاجة..."
                        className="w-full rounded-2xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#DCE7E5] dark:border-[#BFE5DF]/15 p-3 text-xs text-[#0F2F33] dark:text-white focus:outline-none focus:border-[#0C4A4E]"
                      />
                    </div>
                  )}

                {/* Reject Form */}
                {isRejecting && (
                  <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 space-y-2.5">
                    <label className="block font-bold text-rose-800 dark:text-rose-200">
                      سبب رفض الطلب (مطلوب):
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="اكتب سبب الرفض بوضوح ليظهر للمواطن..."
                      className="w-full rounded-xl bg-white dark:bg-[#031F21] border border-rose-300 dark:border-rose-700/50 p-2.5 text-xs text-rose-950 dark:text-rose-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                {/* Cancel Form (with Citizen's Note prominently displayed) */}
                {isCancelling && (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 space-y-3">
                    {selectedParsed.citizenNote && (
                      <div className="p-3 rounded-xl bg-white/80 dark:bg-[#031F21] border border-amber-300 dark:border-amber-700/50 space-y-1">
                        <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>ملاحظة المواطن من التطبيق:</span>
                        </div>
                        <p className="text-xs text-[#0F2F33] dark:text-white">
                          {selectedParsed.citizenNote}
                        </p>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label className="block font-bold text-amber-900 dark:text-amber-200">
                        سبب إلغاء الطلب (اختياري):
                      </label>
                      <textarea
                        rows={2}
                        value={cancellationReason}
                        onChange={(e) => setCancellationReason(e.target.value)}
                        placeholder="اكتب سبب إلغاء الطلب..."
                        className="w-full rounded-xl bg-white dark:bg-[#031F21] border border-amber-300 dark:border-amber-700/50 p-2.5 text-xs text-amber-950 dark:text-amber-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                )}

                {/* Status History */}
                {selectedRequest.statusHistory && selectedRequest.statusHistory.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/10">
                    <h3 className="font-black text-[#0F2F33] dark:text-white text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#6B8C90]" />
                      <span>سجل تغييرات الحالة</span>
                    </h3>
                    <div className="space-y-1.5">
                      {selectedRequest.statusHistory.map((h) => (
                        <div
                          key={h.id}
                          className="p-2.5 rounded-xl bg-[#F7FAFA] dark:bg-[#031F21] border border-[#E7EEEB] dark:border-[#BFE5DF]/10 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0F2F33] dark:text-white">
                              {REQUEST_STATUS_LABELS[h.status] || h.status}
                            </span>
                            {h.note && (
                              <span className="text-[#4A6B6F] dark:text-[#8FB0AA]">
                                — {h.note}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[#6B8C90]">
                            {formatDateTime(h.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {modalError && (
                  <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold">{modalError}</span>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="px-6 py-4 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15 bg-[#F7FAFA] dark:bg-[#031F21] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="v22-pill-btn !px-4 !py-2 text-xs font-bold cursor-pointer"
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
                        className="v22-pill-btn !px-4 !py-2 text-xs font-bold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange("Rejected")}
                        disabled={actionLoading}
                        className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
                        className="v22-pill-btn !px-4 !py-2 text-xs font-bold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRequest}
                        disabled={actionLoading}
                        className="px-5 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
                              className="px-4 py-2 rounded-full border border-amber-300 dark:border-amber-700/50 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>إلغاء</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsRejecting(true)}
                              className="px-4 py-2 rounded-full border border-rose-300 dark:border-rose-700/50 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold text-xs cursor-pointer"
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
                          className="v22-coral-btn !px-5 !py-2 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
                          className="px-5 py-2 rounded-full bg-[#126B58] hover:bg-[#0C4A4E] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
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

      {/* Attachment Lightbox Preview Modal */}
      <AnimatePresence>
        {previewAttachment && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setPreviewAttachment(null)}
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#042426] rounded-3xl shadow-2xl border border-[#DCE7E5] dark:border-[#BFE5DF]/15 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15 flex items-center justify-between">
                <span className="font-bold text-sm text-[#0F2F33] dark:text-white">
                  {previewAttachment.label}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewAttachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v22-pill-btn !px-3 !py-1.5 text-xs font-bold flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح في تبويب جديد</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(null)}
                    className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-100 dark:bg-[#021718]">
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

      {/* Create New Request Modal */}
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
