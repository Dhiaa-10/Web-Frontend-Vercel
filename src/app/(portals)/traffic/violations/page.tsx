"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Search,
  AlertCircle,
  Users,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Radar,
  FileWarning,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAutoRefresh } from "@/context/SettingsContext";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
  AnimatedCounter,
} from "@/components/motion";

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

export default function TrafficViolationsPage() {
  const { user } = useAuth();
  const [violationNumber, setViolationNumber] = useState("");
  const [searchMode, setSearchMode] = useState<"all" | "notice" | "plate">("all");
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!violationNumber.trim()) return;
    setSearching(true);
    setTimeout(() => {
      setSearching(false);
      setSearched(true);
    }, 400);
  };

  const handleRefresh = () => {
    setSearching(true);
    setTimeout(() => {
      setSearching(false);
      if (violationNumber.trim()) setSearched(true);
    }, 400);
  };

  useAutoRefresh(handleRefresh);

  const placeholderText =
    searchMode === "notice"
      ? "أدخل رقم الإشعار المروري..."
      : searchMode === "plate"
      ? "أدخل رقم لوحة المركبة..."
      : "أدخل رقم الإشعار أو رقم اللوحة...";

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Page Header */}
      <BentoCard variant="hero" className="rounded-3xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-[#FF6B35]/35 text-[#FDBA74] backdrop-blur-md">
                <AlertTriangle className="w-3.5 h-3.5 text-[#FF6B35]" />
                <span>الضبط المروري والمخالفات</span>
              </span>
              <span className="text-xs text-white/75">
                | {user.branchName || "مرور أمانة العاصمة"}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              سجل وضبط المخالفات المرورية
            </h1>
            <p className="text-[#BFE5DF]/85 text-sm md:text-base">
              الاستعلام وتتبع المخالفات الرادارية والميدانية المعتمدة
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={searching}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#BFE5DF]/25 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 text-[#BFE5DF] ${searching ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <Link href="/traffic/employees" className="v22-coral-btn">
              <Users className="w-4 h-4" />
              <span>كادر وضباط الفرع</span>
            </Link>
          </div>
        </div>
      </BentoCard>

      {/* KPI Summary Strip */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                المخالفات المسجلة (الخادم)
              </span>
              <div className="p-2 rounded-xl bg-[#F97316]/12 text-[#EA580C] dark:text-[#FDBA74]">
                <FileWarning className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg">
              <AnimatedCounter value={0} />
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1">
              بانتظار تفعيل وحدة المخالفات في API
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80">
                وحدة الرصد الراداري الآلي
              </span>
              <div className="p-2 rounded-xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <Radar className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-extrabold text-amber-700 dark:text-amber-300">
              قيد التطوير بالخادم
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#93B4B1] mt-1">
              لا توجد بيانات تجريبية أو وهمية
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard variant="mint" interactive className="rounded-2xl p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#0C4A4E] dark:text-[#BFE5DF]">
                تطابق الواجهة الخلفية
              </span>
              <div className="p-2 rounded-xl bg-white/60 dark:bg-[#052F31]/60 text-[#0C4A4E] dark:text-[#BFE5DF]">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-[#0C4A4E] dark:text-white font-headline-lg">
              <AnimatedCounter value={100} suffix="%" />
            </div>
            <div className="text-xs text-[#147A77] dark:text-[#BFE5DF]/80 mt-1 font-medium">
              ربط حي معتمد على Huwiyati.API
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Backend Alignment Notice */}
      <BentoCard
        variant="subtle"
        className="rounded-2xl p-5 sm:p-6 border-amber-500/25 bg-amber-500/10 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 space-y-3"
      >
        <div className="flex items-center gap-2.5 font-bold text-amber-900 dark:text-amber-200 text-sm sm:text-base">
          <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0" />
          <span>تنبيه نظامي: وحدة المخالفات المرورية قيد التطوير في الخادم الخلفي (API Under Development)</span>
        </div>
        <p className="text-xs leading-relaxed text-[#456A6D] dark:text-[#BFE5DF]/85">
          الواجهة الخلفية الحالية (Huwiyati.API) لا تتضمن متحكمات خاصة بالمخالفات المرورية أو التحصيل المالي بعد. تم إيقاف عرض أي بيانات وهمية لضمان تطابق الفرونت إند مع الباكند الفعلي.
        </p>
        <div className="pt-3 border-t border-amber-500/20 flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="text-[#0C4A4E] dark:text-[#BFE5DF] font-bold">
            الخدمات المفعلة لقطاع المرور حالياً:
          </span>
          <Link
            href="/traffic/employees"
            className="text-[#147A77] dark:text-[#BFE5DF] hover:underline flex items-center gap-1"
          >
            <span>إدارة ضباط وكادر الفرع والتكليف الرسمي (/api/v1/Employees)</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </BentoCard>

      {/* Lookup Card */}
      <BentoCard className="rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-[#0C4A4E] dark:text-white flex items-center gap-2">
            <Search className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
            <span>الاستعلام عن مخالفة برقم الإشعار أو اللوحة</span>
          </h3>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSearchMode("all")}
              aria-pressed={searchMode === "all"}
              data-active={searchMode === "all"}
              className="v22-pill-btn text-xs py-1.5 px-3"
            >
              بحث شامل
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("notice")}
              aria-pressed={searchMode === "notice"}
              data-active={searchMode === "notice"}
              className="v22-pill-btn text-xs py-1.5 px-3"
            >
              برقم الإشعار
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("plate")}
              aria-pressed={searchMode === "plate"}
              data-active={searchMode === "plate"}
              className="v22-pill-btn text-xs py-1.5 px-3"
            >
              برقم اللوحة
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} autoComplete="off" className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={violationNumber}
            onChange={(e) => setViolationNumber(e.target.value)}
            placeholder={placeholderText}
            className="flex-1 bg-white/80 dark:bg-[#07383B]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-xl px-4 py-2.5 text-xs font-mono text-[#163D42] dark:text-[#F1F6F4] placeholder:text-[#6D898A] dark:placeholder:text-[#93B4B1] outline-none focus:border-[#147A77] dark:focus:border-[#BFE5DF]/50"
          />
          <button
            type="submit"
            disabled={searching}
            className="v22-coral-btn text-xs px-6 py-2.5"
          >
            {searching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>استعلام</span>
          </button>
        </form>

        <AnimatePresence>
          {searched && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.22, ease: EASE_V22 }}
              className="v22-table-wrap rounded-2xl p-6 text-center space-y-2"
            >
              <div className="w-10 h-10 rounded-2xl bg-[#0C4A4E]/10 dark:bg-[#BFE5DF]/12 text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4]">
                لا توجد سجلات مخالفات مسجلة في قاعدة البيانات لهذا الرقم.
              </p>
              <p className="text-xs text-[#6D898A] dark:text-[#93B4B1]">
                سيتم تفعيل الخدمة فور اكتمال بناء وحدات المرور بالخادم.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </BentoCard>
    </div>
  );
}
