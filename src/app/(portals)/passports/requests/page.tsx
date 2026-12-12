"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  FileCheck2,
  Search,
  CheckCircle2,
  Clock,
  Printer,
  ShieldCheck,
  AlertCircle,
  FileText,
  RefreshCw,
  X,
  Ban,
  PlusCircle,
  Zap,
} from "lucide-react";
import { passportsService } from "@/lib/api/passportsService";
import { PassportRequest } from "@/types/passports";
import { CreateRequestModal } from "@/components/shared/CreateRequestModal";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { formatDate } from "@/lib/utils";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

export default function PassportRequestsPage() {
  const { user } = useAuth();
  const { toast } = useNotification();
  const prefersReduced = useReducedMotion();
  const [requests, setRequests] = useState<PassportRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<PassportRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [officerNotes, setOfficerNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    if (type === "success") {
      toast.success(message);
    } else {
      toast.error(message);
    }
  };

  // Rejection modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Cancellation modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);

  const openRejectModal = () => {
    setRejectionReason("");
    setRejectError(null);
    setRejectModalOpen(true);
  };

  const closeRejectModal = () => {
    setRejectModalOpen(false);
    setRejectionReason("");
    setRejectError(null);
  };

  const openCancelModal = () => {
    setCancellationReason("");
    setCancelError(null);
    setCancelModalOpen(true);
  };

  const closeCancelModal = () => {
    setCancelModalOpen(false);
    setCancellationReason("");
    setCancelError(null);
  };

  // Create modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);

  useEffect(() => {
    loadRequests();
  }, [statusFilter, urgentOnly]);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res = await passportsService.getPassportRequests({
        search,
        status: statusFilter === "all" ? undefined : statusFilter,
        urgentOnly: urgentOnly ? true : undefined,
      });
      setRequests(res.items);
      if (res.items.length > 0) {
        // Keep selected if exists, else select first
        const found = res.items.find((r) => r.id === selectedRequest?.id);
        setSelectedRequest(found || res.items[0]);
        setOfficerNotes(found?.officerNotes || res.items[0].officerNotes || "");
      } else {
        setSelectedRequest(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (req: PassportRequest) => {
    setSelectedRequest(req);
    setOfficerNotes(req.officerNotes || "");
    setFeedback(null);
  };

  const handleUpdateStatus = async (
    newStatus: "UnderReview" | "Approved" | "Rejected" | "Printed",
    reason?: string
  ) => {
    if (!selectedRequest) return;
    setActionLoading(true);
    try {
      const updated = await passportsService.updatePassportRequestStatus({
        requestId: selectedRequest.id,
        status: newStatus,
        officerNotes: officerNotes.trim() || undefined,
        rejectionReason: reason,
      });

      setSelectedRequest(updated);
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

      let msg = "";
      if (newStatus === "Printed") {
        msg = `تم اعتماد وطباعة جواز السفر للمواطن (${updated.fullName}) وإرسال إشعار فوري لاستلام الجواز.`;
      } else if (newStatus === "Approved") {
        msg = `تم اعتماد طلب الجواز رقم (${updated.requestNumber}) وجدولة الطباعة الآلية.`;
      } else if (newStatus === "UnderReview") {
        msg = `تم فتح المعاملة والبدء في فحص وتدقيق الوثائق.`;
      } else {
        msg = `تم تسجيل رفض الطلب وتوثيق السبب في السجل الأمني للمواطن.`;
      }

      showFeedback(newStatus === "Rejected" ? "error" : "success", msg);
      closeRejectModal();
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.message || "حدث خطأ أثناء تحديث حالة الطلب.";
      setRejectError(errMsg);
      showFeedback("error", errMsg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!selectedRequest) return;
    setActionLoading(true);
    setCancelError(null);
    try {
      const updated = await passportsService.cancelPassportRequest(
        selectedRequest.id,
        cancellationReason.trim() || undefined
      );

      setSelectedRequest(updated);
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showFeedback("success", `تم إلغاء طلب الجواز رقم (${updated.requestNumber}) بنجاح.`);
      closeCancelModal();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "حدث خطأ أثناء إلغاء الطلب.";
      setCancelError(msg);
      showFeedback("error", msg);
    } finally {
      setActionLoading(false);
    }
  };

  const pendingOrReviewCount = requests.filter(
    (r) => r.status === "Pending" || r.status === "UnderReview"
  ).length;
  const approvedOrPrintedCount = requests.filter(
    (r) => r.status === "Approved" || r.status === "Printed"
  ).length;
  const urgentCount = requests.filter((r) => r.urgentPriority).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* V22 Glass Header */}
      <BentoCard className="p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0C4A4E]/10 dark:bg-[#178A86]/20 text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF] mb-2">
            <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
            <span>صلاحيات ضابط الفحص والاعتماد (مستوى 3)</span>
          </div>
          <h1 className="text-2xl font-black text-[#163D42] dark:text-white">
            فحص ومعالجة طلبات الجوازات الواردة
          </h1>
          <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-1">
            تدقيق طلبات الإصدار والتجديد، مطابقة البصمات مع السجل المدني، وطباعة الجوازات الإلكترونية
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setCreateModalOpen(true)}
            className="v22-coral-btn text-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>طلب جواز بالنيابة</span>
          </button>

          <button
            onClick={loadRequests}
            disabled={loading}
            className="v22-pill-btn p-2.5"
            title="تحديث القائمة"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#147A77] dark:text-[#BFE5DF]" : ""}`} />
          </button>
        </div>
      </BentoCard>

      {/* KPI Bento Strip */}
      <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                إجمالي الطلبات المعروضة
              </span>
              <div className="text-2xl font-black text-[#163D42] dark:text-white mt-0.5">
                <AnimatedCounter value={requests.length} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#178A86]/25 text-[#0C4A4E] dark:text-[#BFE5DF]">
              <FileText className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                بانتظار التدقيق والفحص
              </span>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-300 mt-0.5">
                <AnimatedCounter value={pendingOrReviewCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
              <Clock className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                معتمدة أو مطبوعة
              </span>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-300 mt-0.5">
                <AnimatedCounter value={approvedOrPrintedCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="p-4 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-[#456A6D] dark:text-[#BFE5DF]/75">
                معاملات مستعجلة
              </span>
              <div className="text-2xl font-black text-[#EA580C] dark:text-orange-300 mt-0.5">
                <AnimatedCounter value={urgentCount} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-orange-500/12 text-[#EA580C] dark:text-orange-300">
              <Zap className="w-5 h-5" />
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Feedback Banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_V22 }}
            className={`p-4 rounded-2xl border text-xs flex items-center justify-between backdrop-blur-md ${
              feedback.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200"
                : "bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="font-semibold">{feedback.message}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split-View Canvas (Master / Detail) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Right Pane: Requests List (5 cols) */}
        <BentoCard className="lg:col-span-5 rounded-3xl flex flex-col overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6D898A]" />
              <input
                type="text"
                placeholder="البحث برقم الطلب، الاسم، أو الرقم الوطني..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadRequests()}
                className="w-full pl-4 pr-10 py-2.5 bg-white/80 dark:bg-[#07383B]/80 border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 rounded-full text-xs text-[#163D42] dark:text-white focus:outline-none focus:border-[#147A77]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto v22-no-scrollbar pb-0.5">
                {[
                  { label: "الكل", value: "all" },
                  { label: "معلق", value: "Pending" },
                  { label: "قيد المراجعة", value: "UnderReview" },
                  { label: "تم الاعتماد", value: "Approved" },
                  { label: "تمت الطباعة", value: "Printed" },
                  { label: "مرفوض", value: "Rejected" },
                  { label: "ملغي", value: "Cancelled" },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setStatusFilter(tab.value)}
                    aria-pressed={statusFilter === tab.value}
                    className={`v22-pill-btn !px-3 !py-1 !text-[11px] ${
                      statusFilter === tab.value ? "is-active" : ""
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-700 dark:text-rose-300 font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={urgentOnly}
                  onChange={(e) => setUrgentOnly(e.target.checked)}
                  className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                <span>عاجل فقط</span>
              </label>
            </div>
          </div>

          {/* List Items */}
          <div className="divide-y divide-[#0C4A4E]/8 dark:divide-[#BFE5DF]/10 max-h-[640px] overflow-y-auto">
            {loading ? (
              <div className="p-10 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/70 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-[#147A77] dark:text-[#BFE5DF]" />
                <span>جاري تحميل طلبات الجوازات...</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/70">
                لا توجد طلبات تطابق معايير البحث المحددة.
              </div>
            ) : (
              requests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                return (
                  <div
                    key={req.id}
                    onClick={() => handleSelect(req)}
                    className={`p-4 cursor-pointer transition-all border-r-4 ${
                      isSelected
                        ? "bg-[#0C4A4E]/8 dark:bg-[#178A86]/20 border-[#0C4A4E] dark:border-[#BFE5DF]"
                        : "hover:bg-[#E6F1EE]/45 dark:hover:bg-[#0C4A4E]/25 border-transparent"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 overflow-hidden shrink-0">
                          <img
                            src={req.photoUrl}
                            alt={req.fullName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-[#163D42] dark:text-white leading-tight">
                            {req.fullName}
                          </h4>
                          <span className="text-[10px] font-mono text-[#6D898A] dark:text-[#BFE5DF]/70">
                            {req.nationalNumber}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {req.urgentPriority && (
                          <span className="v22-coral-chip !px-2 !py-0.5 !text-[10px] animate-pulse">
                            عاجل
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            req.status === "Printed"
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                              : req.status === "Approved"
                              ? "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25"
                              : req.status === "UnderReview"
                              ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25"
                              : req.status === "Rejected"
                              ? "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25"
                              : req.status === "Cancelled"
                              ? "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/25"
                              : "bg-[#0C4A4E]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20"
                          }`}
                        >
                          {req.status === "Printed"
                            ? "تمت الطباعة"
                            : req.status === "Approved"
                            ? "معتمد"
                            : req.status === "UnderReview"
                            ? "قيد التدقيق"
                            : req.status === "Rejected"
                            ? "مرفوض"
                            : req.status === "Cancelled"
                            ? "ملغي"
                            : "جديد"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 mt-2">
                      <span className="text-[#0C4A4E] dark:text-[#BFE5DF] font-semibold">
                        {req.serviceName}
                      </span>
                      <span className="tabular-nums font-mono">{req.requestNumber}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </BentoCard>

        {/* Left Pane: Inspector & Action Bar (7 cols) */}
        <BentoCard className="lg:col-span-7 rounded-3xl p-6 space-y-6">
          {selectedRequest ? (
            <>
              {/* Inspector Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-16 rounded-2xl overflow-hidden border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 bg-[#F1F6F4] dark:bg-[#07383B] shrink-0 shadow-sm">
                    <img
                      src={selectedRequest.photoUrl}
                      alt={selectedRequest.fullName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-[#163D42] dark:text-white">
                        {selectedRequest.fullName}
                      </h3>
                      {selectedRequest.urgentPriority && (
                        <span className="v22-coral-chip">معاملة مستعجلة</span>
                      )}
                    </div>
                    <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                      {selectedRequest.serviceName} • {selectedRequest.branchName}
                    </p>
                    <p className="text-[11px] font-mono text-[#0C4A4E] dark:text-[#BFE5DF] mt-0.5 font-bold">
                      {selectedRequest.requestNumber}
                    </p>
                  </div>
                </div>

                {/* Status Badging */}
                <div className="text-left">
                  <span
                    className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold border ${
                      selectedRequest.status === "Printed"
                        ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30"
                        : selectedRequest.status === "Approved"
                        ? "bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/30"
                        : selectedRequest.status === "UnderReview"
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30"
                        : selectedRequest.status === "Rejected"
                        ? "bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30"
                        : selectedRequest.status === "Cancelled"
                        ? "bg-slate-500/15 text-slate-800 dark:text-slate-200 border-slate-500/30"
                        : "bg-[#0C4A4E]/10 text-[#0C4A4E] dark:text-[#BFE5DF] border-[#0C4A4E]/20"
                    }`}
                  >
                    الحالة:{" "}
                    {selectedRequest.status === "Cancelled"
                      ? "ملغي"
                      : selectedRequest.status === "Printed"
                      ? "تمت الطباعة"
                      : selectedRequest.status === "Approved"
                      ? "تم الاعتماد"
                      : selectedRequest.status === "UnderReview"
                      ? "قيد التدقيق"
                      : selectedRequest.status === "Rejected"
                      ? "مرفوض"
                      : "جديد"}
                  </span>
                  <div className="text-[10px] text-[#6D898A] dark:text-[#BFE5DF]/65 mt-1">
                    تاريخ التقديم:{" "}
                    <span dir="ltr" className="font-mono">
                      {formatDate(selectedRequest.submissionDate)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cancelled Banner if cancelled */}
              {selectedRequest.status === "Cancelled" && (
                <div className="v22-glass-subtle p-4 rounded-2xl border-slate-500/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-slate-600 text-white shadow-sm">
                      <Ban className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#163D42] dark:text-white">
                        تم إلغاء هذا الطلب
                      </h4>
                      <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75">
                        {selectedRequest.rejectionReason ||
                          "تم إلغاء الطلب بناءً على رغبة المواطن أو بقرار إداري."}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF] bg-slate-500/12 px-2.5 py-1 rounded-full border border-slate-500/20">
                    ملغي
                  </span>
                </div>
              )}

              {/* Civil Registry Biometric Verification Match */}
              <div className="v22-mint-card p-4 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#0C4A4E] text-white shadow-sm">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#052F31] dark:text-white">
                      تطابق سجل الأحوال المدنية والهوية الوطنية
                    </h4>
                    <p className="text-[11px] text-[#0C4A4E] dark:text-[#BFE5DF]">
                      الرقم الوطني المرتبط بالطلب:{" "}
                      <strong className="font-mono">{selectedRequest.nationalNumber}</strong>
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 px-3 py-1 rounded-full border border-emerald-500/30">
                  سجل سليم
                </span>
              </div>

              {/* Details Bento Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="v22-glass-subtle p-4 rounded-2xl space-y-1">
                  <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 text-[11px]">
                    الرقم الوطني للمواطن
                  </span>
                  <p className="font-bold text-[#163D42] dark:text-white font-mono text-sm">
                    {selectedRequest.nationalNumber}
                  </p>
                </div>

                <div className="v22-glass-subtle p-4 rounded-2xl space-y-1">
                  <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 text-[11px]">
                    رقم الجواز السابق
                  </span>
                  <p className="font-bold text-[#163D42] dark:text-white font-mono text-sm">
                    {selectedRequest.previousPassportNumber || "لا يوجد (إصدار أول مرة)"}
                  </p>
                </div>

                <div className="v22-glass-subtle p-4 rounded-2xl space-y-1">
                  <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 text-[11px]">
                    رسوم الخدمة المقررة
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0C4A4E] dark:text-[#BFE5DF] font-mono text-sm">
                      {selectedRequest.fee.toLocaleString("en-US")} ريال يمني
                    </span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      تم السداد إلكترونياً
                    </span>
                  </div>
                </div>

                <div className="v22-glass-subtle p-4 rounded-2xl space-y-1">
                  <span className="text-[#6D898A] dark:text-[#BFE5DF]/70 text-[11px]">
                    الفرع المخصص للاستلام
                  </span>
                  <p className="font-bold text-[#163D42] dark:text-white">
                    {selectedRequest.branchName}
                  </p>
                </div>
              </div>

              {/* Attachments Section */}
              <div>
                <h4 className="text-xs font-bold text-[#163D42] dark:text-white mb-2.5 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                  <span>المرفقات والوثائق الرسمية المرفوعة</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {selectedRequest.attachments.length === 0 ? (
                    <p className="text-xs text-[#6D898A] dark:text-[#BFE5DF]/65 col-span-3 v22-glass-subtle rounded-2xl p-3.5">
                      لا توجد مرفقات مرفوعة مع هذا الطلب.
                    </p>
                  ) : (
                    selectedRequest.attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="v22-glass-subtle v22-interactive p-3 rounded-2xl flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCheck2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
                          <span className="text-xs text-[#163D42] dark:text-white font-semibold truncate">
                            {att.name}
                          </span>
                        </div>
                        {att.fileUrl ? (
                          <a
                            href={att.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-[#0C4A4E] dark:text-[#BFE5DF] hover:underline font-bold shrink-0"
                          >
                            معاينة
                          </a>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Officer Notes Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#163D42] dark:text-[#BFE5DF]">
                  ملاحظات ضابط الفحص والاعتماد ({user?.fullName || "ضابط الجوازات"}):
                </label>
                <textarea
                  rows={2}
                  value={officerNotes}
                  onChange={(e) => setOfficerNotes(e.target.value)}
                  placeholder="أدخل أي ملاحظات فنية أو أمنية حول استيفاء الشروط..."
                  className="w-full p-3.5 rounded-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs focus:outline-none focus:border-[#147A77] bg-white/80 dark:bg-[#07383B]/80 text-[#163D42] dark:text-white resize-none"
                />
              </div>

              {/* Action Buttons (Sequential Lifecycle: Pending -> UnderReview -> Approved -> Printed/Issued) */}
              <div className="pt-3 border-t border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 flex flex-wrap items-center justify-between gap-3">
                {selectedRequest.status === "Cancelled" ? (
                  <div className="w-full v22-glass-subtle flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl">
                    <div className="flex items-center gap-2 text-[#456A6D] dark:text-[#BFE5DF] font-bold text-xs">
                      <Ban className="w-4 h-4 text-slate-500" />
                      <span>تم إلغاء هذا الطلب بواسطة الموظف المختص</span>
                    </div>
                    {selectedRequest.rejectionReason && (
                      <span className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/75 font-mono">
                        سبب الإلغاء: {selectedRequest.rejectionReason}
                      </span>
                    )}
                  </div>
                ) : selectedRequest.status === "Printed" || selectedRequest.status === "Rejected" ? (
                  <div
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-xs font-bold ${
                      selectedRequest.status === "Printed"
                        ? "bg-emerald-500/12 border-emerald-500/25 text-emerald-800 dark:text-emerald-200"
                        : "bg-rose-500/12 border-rose-500/25 text-rose-800 dark:text-rose-200"
                    }`}
                  >
                    <span>
                      {selectedRequest.status === "Printed"
                        ? "تم اعتماد وطباعة الجواز وإصداره رسمياً."
                        : "تم رفض هذا الطلب وتوثيق السبب."}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={openRejectModal}
                        disabled={actionLoading}
                        className="px-4 py-2.5 rounded-full border border-rose-500/35 bg-rose-500/8 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                      >
                        رفض الطلب
                      </button>

                      {(selectedRequest.status === "Pending" ||
                        selectedRequest.status === "UnderReview") && (
                        <button
                          onClick={openCancelModal}
                          disabled={actionLoading}
                          className="px-4 py-2.5 rounded-full border border-rose-500/35 bg-rose-500/8 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>إلغاء المعاملة</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {selectedRequest.status === "Pending" && (
                        <button
                          onClick={() => handleUpdateStatus("UnderReview")}
                          disabled={actionLoading}
                          className="v22-pill-btn is-active !px-5 !py-2.5 text-xs font-bold"
                        >
                          بدء التدقيق والفحص
                        </button>
                      )}

                      {selectedRequest.status === "UnderReview" && (
                        <button
                          onClick={() => handleUpdateStatus("Approved")}
                          disabled={actionLoading}
                          className="v22-pill-btn is-active !px-5 !py-2.5 text-xs font-bold"
                        >
                          اعتماد الطلب
                        </button>
                      )}

                      {selectedRequest.status === "Approved" && (
                        <button
                          onClick={() => handleUpdateStatus("Printed")}
                          disabled={actionLoading}
                          className="v22-coral-btn text-xs"
                        >
                          <Printer className="w-4 h-4" />
                          <span>اعتماد وطباعة الجواز الآن</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="p-14 text-center text-xs text-[#6D898A] dark:text-[#BFE5DF]/65">
              اختر طلباً من القائمة للمعاينة والتدقيق والطباعة.
            </div>
          )}
        </BentoCard>
      </div>

      {/* Reject Modal */}
      <AnimatePresence>
        {rejectModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-[#031F21]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_V22 }}
              className="bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-xl rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20"
            >
              <div className="flex items-center justify-between border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3">
                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>رفض طلب إصدار الجواز</span>
                </h3>
                <button
                  onClick={closeRejectModal}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl text-[#6D898A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80">
                سيتم إشعار المواطن رسمياً بسبب الرفض وتسجيل ذلك في ملف التدقيق الخاص بـ (
                {selectedRequest?.fullName}).
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#163D42] dark:text-[#BFE5DF]">
                  سبب الرفض:
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (rejectError) setRejectError(null);
                  }}
                  placeholder="مثال: الصورة المرفقة لا تطابق المعايير البايومترية، أو عدم وضوح سند السداد..."
                  className="w-full p-3 rounded-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs focus:outline-none focus:border-rose-500 bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                />
              </div>

              {rejectError && (
                <div className="p-3 bg-rose-500/12 border border-rose-500/25 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span className="font-medium">{rejectError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button onClick={closeRejectModal} className="v22-pill-btn text-xs">
                  إلغاء
                </button>
                <button
                  onClick={() =>
                    handleUpdateStatus(
                      "Rejected",
                      rejectionReason || "عدم استيفاء الشروط والوثائق المطلوبة"
                    )
                  }
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-sm cursor-pointer disabled:opacity-50"
                >
                  تأكيد الرفض
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cancel Modal */}
      <AnimatePresence>
        {cancelModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-[#031F21]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_V22 }}
              className="bg-white/95 dark:bg-[#052F31]/95 backdrop-blur-xl rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20"
            >
              <div className="flex items-center justify-between border-b border-[#0C4A4E]/10 dark:border-[#BFE5DF]/12 pb-3">
                <h3 className="text-sm font-bold text-[#163D42] dark:text-white flex items-center gap-2">
                  <Ban className="w-4 h-4 text-rose-500" />
                  <span>إلغاء طلب إصدار الجواز</span>
                </h3>
                <button
                  onClick={closeCancelModal}
                  className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl text-[#6D898A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/80">
                هل أنت متأكد من إلغاء هذا الطلب للمواطن ({selectedRequest?.fullName})؟ لا يمكن التراجع
                عن هذه العملية بعد تأكيدها.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#163D42] dark:text-[#BFE5DF]">
                  سبب الإلغاء (اختياري):
                </label>
                <textarea
                  rows={3}
                  value={cancellationReason}
                  onChange={(e) => {
                    setCancellationReason(e.target.value);
                    if (cancelError) setCancelError(null);
                  }}
                  placeholder="وضح سبب الإلغاء (مثال: طلب المواطن إلغاء المعاملة، أو تكرار الطلب)..."
                  className="w-full p-3 rounded-2xl border border-[#0C4A4E]/15 dark:border-[#BFE5DF]/20 text-xs focus:outline-none focus:border-[#147A77] bg-white dark:bg-[#07383B] text-[#163D42] dark:text-white"
                />
              </div>

              {cancelError && (
                <div className="p-3 bg-rose-500/12 border border-rose-500/25 rounded-2xl flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span className="font-medium">{cancelError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button onClick={closeCancelModal} className="v22-pill-btn text-xs">
                  تراجع
                </button>
                <button
                  onClick={handleCancelRequest}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>تأكيد الإلغاء</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Request on Behalf Modal (M-2) */}
      <CreateRequestModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        portalType="passports"
        onSuccess={(newReq) => {
          loadRequests();
          setFeedback({
            type: "success",
            message: `تم إنشاء طلب الجواز رقم (${newReq.requestNumber}) بنجاح وقيده في النظام.`,
          });
        }}
      />
    </div>
  );
}
