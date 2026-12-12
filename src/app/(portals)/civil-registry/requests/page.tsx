"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FileCheck,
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
  CreditCard,
  Sparkles,
} from "lucide-react";
import { civilRegistryService } from "@/lib/api/civilRegistryService";
import { filesService } from "@/lib/api/filesService";
import { CivilServiceRequest } from "@/types/civilRegistry";
import { CreateRequestModal } from "@/components/shared/CreateRequestModal";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

const STATUS_TABS = [
  { key: "all", label: "الكل" },
  { key: "Pending", label: "قيد الانتظار" },
  { key: "UnderReview", label: "قيد المراجعة" },
  { key: "Approved", label: "معتمد" },
  { key: "Issued", label: "تم الإصدار" },
  { key: "Rejected", label: "مرفوض" },
  { key: "Cancelled", label: "ملغي" },
];

export default function CivilRequestsPage() {
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [requests, setRequests] = useState<CivilServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");

  // Review Modal state
  const [selectedRequest, setSelectedRequest] = useState<CivilServiceRequest | null>(null);
  const [officerNotes, setOfficerNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const showNotification = (
    type: "success" | "error" | "info",
    message: string
  ) => {
    if (type === "success") {
      toast.success(message);
      setModalError(null);
    } else if (type === "error") {
      toast.error(message);
      setModalError(message);
    } else {
      toast.info(message);
    }
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await civilRegistryService.getServiceRequests({
        search: searchTerm,
        status: statusFilter,
        serviceCode: serviceFilter,
        page: 1,
        pageSize: 50,
      });
      setRequests(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [searchTerm, statusFilter, serviceFilter]);

  const handleOpenReview = (req: CivilServiceRequest) => {
    setSelectedRequest(req);
    setOfficerNotes(req.officerNotes || "");
    setRejectionReason(req.rejectionReason || "");
    setIsRejecting(false);
    setIsCancelling(false);
    setCancellationReason("");
    setModalError(null);
  };

  const handleStartReview = async () => {
    if (!selectedRequest || actionLoading) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const updated = await civilRegistryService.updateRequestStatus({
        requestId: selectedRequest.id,
        status: "UnderReview",
        officerNotes: officerNotes || "تم استلام المعاملة والبدء في فحص وتدقيق البيانات ومطابقة البصمة.",
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRequest(updated);
      showNotification("info", `تم بدء فحص الطلب رقم ${updated.requestNumber}.`);
    } catch (err: any) {
      showNotification("error", err?.message || "فشل تحديث حالة الطلب إلى قيد المراجعة.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest || actionLoading) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const updated = await civilRegistryService.updateRequestStatus({
        requestId: selectedRequest.id,
        status: "Approved",
        officerNotes: officerNotes || "تمت المراجعة والاعتماد واستيفاء كافة الشروط الرسمية.",
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRequest(updated);
      showNotification("success", `تم اعتماد الطلب رقم ${updated.requestNumber} بنجاح.`);
    } catch (err: any) {
      showNotification("error", err?.message || "فشلت عملية الاعتماد.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleIssue = async () => {
    if (!selectedRequest || actionLoading) return;
    setActionLoading(true);
    setModalError(null);
    try {
      const updated = await civilRegistryService.updateRequestStatus({
        requestId: selectedRequest.id,
        status: "Issued",
        officerNotes: officerNotes || "تم إصدار وطباعة الوثيقة الرسمية والكرت الذكي بنجاح.",
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRequest(updated);
      showNotification("success", `تم إصدار وطباعة وثيقة الطلب رقم ${updated.requestNumber} بنجاح.`);
    } catch (err: any) {
      showNotification("error", err?.message || "فشلت عملية الإصدار والطباعة.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || actionLoading) return;
    if (!rejectionReason.trim()) {
      showNotification("error", "يرجى كتابة سبب الرفض لتوضيحه للمواطن.");
      return;
    }

    setActionLoading(true);
    setModalError(null);
    try {
      const updated = await civilRegistryService.updateRequestStatus({
        requestId: selectedRequest.id,
        status: "Rejected",
        rejectionReason,
        officerNotes,
      });

      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRequest(updated);
      setIsRejecting(false);
      showNotification("info", `تم رفض الطلب رقم ${updated.requestNumber}.`);
    } catch (err: any) {
      showNotification("error", err?.message || "فشلت عملية الرفض.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!selectedRequest) return;
    setActionLoading(true);
    try {
      const updated = await civilRegistryService.cancelRequest(
        selectedRequest.id,
        cancellationReason.trim() || undefined
      );

      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRequest(updated);
      setIsCancelling(false);
      setCancellationReason("");
      showNotification("info", `تم إلغاء الطلب رقم ${updated.requestNumber} بنجاح.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشلت عملية إلغاء الطلب.";
      showNotification("error", msg);
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = requests.filter(
    (r) => r.status === "Pending" || r.status === "UnderReview"
  ).length;
  const approvedCount = requests.filter((r) => r.status === "Approved").length;
  const issuedCount = requests.filter((r) => r.status === "Issued").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Hero Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#BFE5DF]/25 text-[#BFE5DF] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#FF6B35] animate-pulse" />
              <span>السجل المدني المركزي</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              مراجعة الطلبات والوثائق (Service Requests Review)
            </h1>
            <p className="text-sm text-[#BFE5DF]/85">
              فحص ومراجعة طلبات إصدار وتجديد البطاقات الشخصية والوثائق العائلية واعتمادها للطباعة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchRequests}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث الطلبات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="v22-coral-btn !px-5 !py-2.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>طلب جديد بالنيابة</span>
            </button>
          </div>
        </div>
      </BentoCard>

      {/* KPI Bento Strip */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                إجمالي الطلبات المعروضة
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-1">
                <AnimatedCounter value={requests.length} locale="ar-YE" />
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#E6F1EE] dark:bg-[#147A77]/25 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                بانتظار الفحص والمراجعة
              </span>
              <div className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">
                <AnimatedCounter value={pendingCount} locale="ar-YE" />
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                معتمدة وجاهزة للإصدار
              </span>
              <div className="text-2xl font-black text-sky-700 dark:text-sky-300 mt-1">
                <AnimatedCounter value={approvedCount} locale="ar-YE" />
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
                وثائق صادرة ومكتملة
              </span>
              <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                <AnimatedCounter value={issuedCount} locale="ar-YE" />
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* V22 Filters & Pill Tabs */}
      <BentoCard className="p-5 rounded-3xl space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              data-active={statusFilter === tab.key}
              className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              بحث سريع
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#BFE5DF]/60" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث برقم الطلب، اسم المواطن، أو الرقم الوطني..."
                className="w-full bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[#456A6D] dark:text-[#BFE5DF]/80">
              نوع الخدمة
            </label>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="w-full bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl px-4 py-2.5 text-sm text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77] cursor-pointer"
            >
              <option value="all">جميع الخدمات</option>
              <option value="NATIONAL_ID_RENEWAL">تجديد بطاقة شخصية</option>
              <option value="FAMILY_CARD_RENEWAL">تجديد بطاقة عائلية</option>
              <option value="BIRTH_CERTIFICATE_REGISTRATION">تسجيل شهادة ميلاد</option>
              <option value="DEATH_CERTIFICATE_REGISTRATION">تسجيل شهادة وفاة</option>
            </select>
          </div>
        </div>
      </BentoCard>

      {/* Requests Table */}
      <div className="v22-table-wrap">
        {loading ? (
          <div className="py-20 flex justify-center items-center gap-3">
            <RefreshCw className="w-8 h-8 text-[#147A77] animate-spin" />
            <span className="text-sm font-medium text-[#6D898A] dark:text-[#BFE5DF]/75">
              جاري تحميل الطلبات...
            </span>
          </div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center text-[#6D898A] dark:text-[#BFE5DF]/70">
            <FileText className="w-12 h-12 mx-auto mb-2 opacity-45 text-[#147A77]" />
            <h4 className="text-sm font-bold text-[#163D42] dark:text-white">
              لا توجد طلبات تطابق معايير البحث
            </h4>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr>
                  <th className="py-4 px-6">رقم الطلب</th>
                  <th className="py-4 px-6">مقدم الطلب</th>
                  <th className="py-4 px-6">الخدمة المطلوبة</th>
                  <th className="py-4 px-6">تاريخ التقديم</th>
                  <th className="py-4 px-6">الحالة</th>
                  <th className="py-4 px-6 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-4 px-6 font-mono font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                      {req.requestNumber}
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 shrink-0 relative flex items-center justify-center">
                          {req.personPhoto ? (
                            <img
                              src={filesService.getFullUrl(req.personPhoto)}
                              alt={req.personFullName}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                const fb = e.currentTarget.parentElement?.querySelector(".fallback-table-avatar");
                                if (fb) fb.classList.remove("hidden");
                              }}
                            />
                          ) : null}
                          <div
                            className={`fallback-table-avatar w-full h-full flex items-center justify-center bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#052F31] dark:text-[#BFE5DF] text-xs font-bold ${
                              req.personPhoto ? "hidden" : ""
                            }`}
                          >
                            {req.personFullName?.trim().charAt(0) || "م"}
                          </div>
                        </div>
                        <div>
                          <div className="font-bold text-[#163D42] dark:text-white">
                            {req.personFullName}
                          </div>
                          <div className="font-mono text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                            {req.personNationalNumber}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div className="font-semibold text-[#163D42] dark:text-[#E6F1EE]">
                        {req.serviceName}
                      </div>
                      <div className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/70">
                        {req.branchName}
                      </div>
                    </td>

                    <td className="py-4 px-6 font-mono text-[#6D898A] dark:text-[#BFE5DF]/75">
                      <span dir="ltr" className="inline-block">
                        {formatDate(req.submissionDate)}
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          req.status === "Issued"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40"
                            : req.status === "Approved"
                            ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-700/40"
                            : req.status === "UnderReview"
                            ? "bg-sky-50 text-[#0C4A4E] border-sky-200 dark:bg-sky-950/50 dark:text-[#BFE5DF] dark:border-sky-700/40"
                            : req.status === "Rejected"
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/40"
                            : req.status === "Cancelled"
                            ? "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700/50"
                            : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/40"
                        }`}
                      >
                        {req.status === "Issued"
                          ? "تم الإصدار والطباعة"
                          : req.status === "Approved"
                          ? "معتمد"
                          : req.status === "UnderReview"
                          ? "قيد المراجعة"
                          : req.status === "Rejected"
                          ? "مرفوض"
                          : req.status === "Cancelled"
                          ? "ملغي"
                          : "قيد الانتظار"}
                      </span>
                    </td>

                    <td className="py-4 px-6 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenReview(req)}
                        className="v22-pill-btn !px-3.5 !py-1.5 text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>فحص ومراجعة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal with AnimatePresence */}
      <AnimatePresence>
        {selectedRequest && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
            onClick={() => setSelectedRequest(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#031F21]/65 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: prefersReduced ? 0.01 : 0.24, ease: EASE_V22 }}
              onClick={(e) => e.stopPropagation()}
              className="v22-glass-card !bg-white/95 dark:!bg-[#052F31]/95 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E7EEEB] dark:border-[#BFE5DF]/20"
            >
              <div className="flex items-center justify-between p-6 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#E6F1EE] dark:bg-[#147A77]/30 text-[#052F31] dark:text-[#BFE5DF] flex items-center justify-center">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#052F31] dark:text-white">
                      مراجعة الطلب: {selectedRequest.requestNumber}
                    </h3>
                    <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/75">
                      {selectedRequest.serviceName} - {selectedRequest.branchName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5 text-xs">
                {/* Applicant Card */}
                <div className="v22-glass-subtle p-4 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[#E7EEEB] dark:border-[#BFE5DF]/20 bg-slate-200 dark:bg-[#07383B] shrink-0 relative flex items-center justify-center">
                    {selectedRequest.personPhoto ? (
                      <img
                        src={filesService.getFullUrl(selectedRequest.personPhoto)}
                        alt={selectedRequest.personFullName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          const fb = e.currentTarget.parentElement?.querySelector(".fallback-modal-avatar");
                          if (fb) fb.classList.remove("hidden");
                        }}
                      />
                    ) : null}
                    <div
                      className={`fallback-modal-avatar w-full h-full flex items-center justify-center bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#052F31] dark:text-[#BFE5DF] font-bold text-lg ${
                        selectedRequest.personPhoto ? "hidden" : ""
                      }`}
                    >
                      {selectedRequest.personFullName?.trim().charAt(0) || "م"}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#163D42] dark:text-white">
                      {selectedRequest.personFullName}
                    </h4>
                    <div className="font-mono text-[#6D898A] dark:text-[#BFE5DF]/75 mt-0.5">
                      الرقم الوطني: {selectedRequest.personNationalNumber}
                    </div>
                  </div>
                </div>

                {/* Status Specific Guidance Notice */}
                {selectedRequest.status === "Approved" && (
                  <div className="p-4 bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-700/40 rounded-2xl space-y-1.5">
                    <div className="flex items-center gap-2 text-[#052F31] dark:text-[#BFE5DF] font-bold">
                      <CheckCircle2 className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF] shrink-0" />
                      <span>الطلب معتمد إدارياً وجاهز للتنفيذ والإصدار</span>
                    </div>
                    <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80 leading-relaxed">
                      تم استيفاء الشروط واعتماد الطلب. لتطبيق التعديلات فعلياً في قاعدة البيانات وتحديث بيانات المواطن وإصدار البطاقة الجديدة، يرجى النقر على زر <strong>"إصدار وطباعة الوثيقة الرسمية"</strong> أدناه.
                    </p>
                  </div>
                )}

                {selectedRequest.status === "Issued" && (
                  <div className="p-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/40 rounded-2xl space-y-2">
                    <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>تم تطبيق التعديلات وإصدار الوثيقة رسمياً</span>
                    </div>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300/90 leading-relaxed">
                      تم ترحيل البيانات وتحديث سجل المواطن وتوليد البطاقة الجديدة بنجاح في قاعدة البيانات. يمكنك مراجعة البطاقة في شاشة إدارة البطاقات الشخصية.
                    </p>
                    <div className="pt-1">
                      <Link
                        href="/civil-registry/id-cards"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors shadow-xs"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>الانتقال لإدارة البطاقات الشخصية</span>
                      </Link>
                    </div>
                  </div>
                )}

                {/* Request Submitted Data Details */}
                {selectedRequest.requestData && Object.keys(selectedRequest.requestData).length > 0 && (
                  <div className="v22-glass-subtle p-4 space-y-2.5">
                    <h4 className="font-bold text-[#163D42] dark:text-[#BFE5DF] text-xs flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#147A77]" />
                      <span>البيانات المقدمة في الطلب:</span>
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                      {selectedRequest.requestData.governorate && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">محافظة السكن الحالي:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">{selectedRequest.requestData.governorate}</span>
                        </div>
                      )}
                      {selectedRequest.requestData.district && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">المديرية (السكن الحالي):</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">{selectedRequest.requestData.district}</span>
                        </div>
                      )}
                      {selectedRequest.requestData.addressDetails && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">تفاصيل العنوان الحالي:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">{selectedRequest.requestData.addressDetails}</span>
                        </div>
                      )}
                      {selectedRequest.requestData.maritalStatus !== undefined && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">الحالة الاجتماعية:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">
                            {Number(selectedRequest.requestData.maritalStatus) === 1
                              ? "أعزب"
                              : Number(selectedRequest.requestData.maritalStatus) === 2
                              ? "متزوج"
                              : Number(selectedRequest.requestData.maritalStatus) === 3
                              ? "مطلق"
                              : Number(selectedRequest.requestData.maritalStatus) === 4
                              ? "أرمل"
                              : "غير محدد"}
                          </span>
                        </div>
                      )}
                      {selectedRequest.requestData.familyNumber && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">رقم البطاقة العائلية:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white font-mono">{selectedRequest.requestData.familyNumber}</span>
                        </div>
                      )}
                      {selectedRequest.requestData.firstName && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">اسم المولود:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">{selectedRequest.requestData.firstName}</span>
                        </div>
                      )}
                      {selectedRequest.requestData.dateOfBirth && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">تاريخ الميلاد:</span>
                          <span dir="ltr" className="font-semibold text-[#163D42] dark:text-white font-mono inline-block">
                            {formatDate(selectedRequest.requestData.dateOfBirth)}
                          </span>
                        </div>
                      )}
                      {selectedRequest.requestData.deathDate && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">تاريخ الوفاة:</span>
                          <span dir="ltr" className="font-semibold text-[#163D42] dark:text-white font-mono inline-block">
                            {formatDate(selectedRequest.requestData.deathDate)}
                          </span>
                        </div>
                      )}
                      {selectedRequest.requestData.causeOfDeath && (
                        <div className="bg-white/80 dark:bg-[#07383B]/80 p-2.5 rounded-xl border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                          <span className="text-[#6D898A] dark:text-[#BFE5DF]/65 block text-[10px]">سبب الوفاة:</span>
                          <span className="font-semibold text-[#163D42] dark:text-white">{selectedRequest.requestData.causeOfDeath}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Attachments Section */}
                <div>
                  <h4 className="font-bold text-[#163D42] dark:text-[#BFE5DF] mb-2">
                    المرفقات والوثائق المقدمة:
                  </h4>
                  <div className="space-y-2">
                    {selectedRequest.attachments.length === 0 ? (
                      <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/65 v22-glass-subtle p-3">
                        لا توجد مرفقات مرفوعة مع هذا الطلب.
                      </p>
                    ) : (
                      selectedRequest.attachments.map((att, idx) => (
                        <div
                          key={idx}
                          className="p-3 v22-glass-subtle flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF]" />
                            <span className="font-semibold text-[#163D42] dark:text-white">{att.name}</span>
                          </div>
                          {att.fileUrl ? (
                            <a
                              href={att.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#147A77] dark:text-[#BFE5DF] hover:underline font-bold"
                            >
                              معاينة الوثيقة
                            </a>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Officer Notes Input */}
                <div>
                  <label className="block font-bold text-[#163D42] dark:text-[#BFE5DF] mb-1.5">
                    ملاحظات الضابط المختص:
                  </label>
                  <textarea
                    rows={2}
                    value={officerNotes}
                    onChange={(e) => setOfficerNotes(e.target.value)}
                    placeholder="اكتب أي توجيهات أو ملاحظات إدارية..."
                    className="w-full bg-[#F1F6F4]/80 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl p-2.5 text-xs text-[#163D42] dark:text-[#F1F6F4] focus:outline-none focus:border-[#147A77]"
                  />
                </div>

                {/* Rejection Field */}
                {isRejecting && (
                  <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 rounded-2xl space-y-2">
                    <label className="block font-bold text-rose-800 dark:text-rose-200">
                      سبب الرفض (سيظهر في تطبيق المواطن):
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="وضح سبب رفض الطلب بالتفصيل..."
                      className="w-full bg-white dark:bg-[#031F21] border border-rose-300 dark:border-rose-700/50 rounded-xl p-2 text-xs text-rose-900 dark:text-rose-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                {/* Cancellation Field */}
                {isCancelling && (
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 rounded-2xl space-y-2">
                    <label className="block font-bold text-amber-900 dark:text-amber-200">
                      سبب إلغاء الطلب (اختياري):
                    </label>
                    <textarea
                      rows={2}
                      value={cancellationReason}
                      onChange={(e) => setCancellationReason(e.target.value)}
                      placeholder="اكتب سبب إلغاء الطلب إن وجد..."
                      className="w-full bg-white dark:bg-[#031F21] border border-amber-300 dark:border-amber-700/50 rounded-xl p-2 text-xs text-amber-950 dark:text-amber-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                {/* Status info if cancelled */}
                {selectedRequest.status === "Cancelled" && (
                  <div className="p-3.5 bg-slate-100 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-2xl space-y-1">
                    <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold">
                      <Ban className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      <span>تم إلغاء هذا الطلب بواسطة الموظف المختص</span>
                    </div>
                    {selectedRequest.rejectionReason && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        سبب الإلغاء: {selectedRequest.rejectionReason}
                      </p>
                    )}
                  </div>
                )}

                {modalError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/40 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-medium">{modalError}</span>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="p-6 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/15 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="v22-pill-btn !px-4 !py-2 text-xs"
                >
                  إغلاق
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {!isRejecting && !isCancelling ? (
                    <>
                      {(selectedRequest.status === "Pending" ||
                        selectedRequest.status === "UnderReview") && (
                        <button
                          type="button"
                          onClick={() => setIsCancelling(true)}
                          className="px-4 py-2 border border-rose-300 dark:border-rose-700/50 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-full font-bold flex items-center gap-1.5 transition-all text-xs cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>إلغاء المعاملة</span>
                        </button>
                      )}

                      {selectedRequest.status !== "Issued" &&
                        selectedRequest.status !== "Rejected" &&
                        selectedRequest.status !== "Cancelled" && (
                          <button
                            type="button"
                            onClick={() => setIsRejecting(true)}
                            className="px-4 py-2 border border-rose-200 dark:border-rose-700/50 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-full font-bold text-xs cursor-pointer"
                          >
                            رفض الطلب
                          </button>
                        )}

                      {selectedRequest.status === "Pending" && (
                        <button
                          type="button"
                          onClick={handleStartReview}
                          disabled={actionLoading}
                          className="v22-coral-btn !px-5 !py-2"
                        >
                          {actionLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>بدء التدقيق والفحص</span>
                        </button>
                      )}

                      {selectedRequest.status === "UnderReview" && (
                        <button
                          type="button"
                          onClick={handleApprove}
                          disabled={actionLoading}
                          className="v22-coral-btn !px-6 !py-2"
                        >
                          {actionLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>اعتماد الطلب</span>
                        </button>
                      )}

                      {selectedRequest.status === "Approved" && (
                        <button
                          type="button"
                          onClick={handleIssue}
                          disabled={actionLoading}
                          className="px-6 py-2 bg-[#126B58] hover:bg-[#0C4A4E] text-white rounded-full font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer text-xs"
                        >
                          {actionLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <Printer className="w-4 h-4" />
                          )}
                          <span>إصدار وطباعة الوثيقة الرسمية</span>
                        </button>
                      )}

                      {selectedRequest.status === "Issued" && (
                        <div className="px-5 py-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-full font-bold flex items-center gap-1.5 text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>تمت الطباعة والإصدار بنجاح</span>
                        </div>
                      )}

                      {selectedRequest.status === "Cancelled" && (
                        <div className="px-5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full font-bold flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 text-xs">
                          <Ban className="w-4 h-4 text-slate-500" />
                          <span>طلب ملغي</span>
                        </div>
                      )}
                    </>
                  ) : isCancelling ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsCancelling(false)}
                        className="v22-pill-btn !px-4 !py-2 text-xs"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRequest}
                        disabled={actionLoading}
                        className="px-6 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-full font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 text-xs cursor-pointer"
                      >
                        {actionLoading ? (
                          <RefreshCw className="w-4 h-4 animate-spin text-rose-400" />
                        ) : (
                          <Ban className="w-4 h-4 text-rose-400" />
                        )}
                        <span>تأكيد إلغاء الطلب</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsRejecting(false)}
                        className="v22-pill-btn !px-4 !py-2 text-xs"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={handleReject}
                        disabled={actionLoading}
                        className="px-6 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 text-xs cursor-pointer"
                      >
                        {actionLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                        <span>تأكيد الرفض وإشعار المواطن</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Request on Behalf Modal (M-2) */}
      <CreateRequestModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        portalType="civil-registry"
        onSuccess={(newReq) => {
          fetchRequests();
          showNotification(
            "success",
            `تم تقديم الطلب رقم (${newReq.requestNumber}) بنجاح وقيده في السجل المدني.`
          );
        }}
      />
    </div>
  );
}
