"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Search,
  AlertCircle,
  Users,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  BentoCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/motion";

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export default function TrafficViolationsPage() {
  const { user } = useAuth();
  const [violationNumber, setViolationNumber] = useState("");
  const [searchMode, setSearchMode] = useState<"all" | "notice" | "plate">("all");
  const [searched, setSearched] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!violationNumber.trim()) return;
    setSearched(true);
  };

  const placeholderText =
    searchMode === "notice"
      ? "أدخل رقم الإشعار المروري..."
      : searchMode === "plate"
      ? "أدخل رقم لوحة المركبة..."
      : "أدخل رقم الإشعار أو رقم اللوحة...";

  return (
    <div className="space-y-6 sm:space-y-8">
      <BentoCard variant="hero" className="rounded-xl p-6 md:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-[#E2EAE7] backdrop-blur-md">
                <AlertTriangle className="w-3.5 h-3.5 text-[#D9B462]" />
                <span>الضبط المروري والمخالفات</span>
              </span>
              <span className="text-xs text-white/75">
                | {user.branchName || "فرع المرور"}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white font-headline-lg">
              سجل وضبط المخالفات المرورية
            </h1>
            <p className="text-white/75 text-sm md:text-base">
              الاستعلام وتتبع المخالفات الرادارية والميدانية المعتمدة
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/traffic/employees" className="hw-coral-btn">
              <Users className="w-4 h-4" />
              <span>كادر وضباط الفرع</span>
            </Link>
          </div>
        </div>
      </BentoCard>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StaggerItem>
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              سجل المخالفات والإشعارات
            </span>
            <div className="text-lg font-extrabold text-[#9A762D] dark:text-[#D9B462]">
              غير مفعّلة حالياً
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] mt-1">
              الاستعلام برقم الإشعار أو اللوحة
            </div>
          </BentoCard>
        </StaggerItem>

        <StaggerItem>
          <BentoCard interactive className="rounded-xl p-5 h-full flex flex-col justify-between">
            <span className="text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-2 block">
              وحدة الرصد الراداري الآلي
            </span>
            <div className="text-lg font-extrabold text-[#9A762D] dark:text-[#D9B462]">
              غير مفعّلة حالياً
            </div>
            <div className="text-xs text-[#6D898A] dark:text-[#8E8F90] mt-1">
              المخالفات الميدانية والرادارية
            </div>
          </BentoCard>
        </StaggerItem>
      </StaggerGrid>

      <BentoCard
        variant="subtle"
        className="rounded-xl p-5 sm:p-6 border-[#C29B48]/25 dark:border-[#D9B462]/20 space-y-3"
      >
        <div className="flex items-center gap-2.5 font-bold text-[#163D42] dark:text-[#F4F7F7] text-sm sm:text-base">
          <AlertCircle className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
          <span>خدمة المخالفات المرورية غير مفعّلة حالياً في هذه البوابة.</span>
        </div>
        <div className="pt-3 border-t border-[#EAEAEA]/70 dark:border-[#8E8F90]/12 flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="text-[#456A6D] dark:text-[#8E9B9D] font-bold">
            الخدمات المتاحة حالياً:
          </span>
          <Link
            href="/traffic/employees"
            className="text-[#147A77] dark:text-[#178A86] hover:underline flex items-center gap-1"
          >
            <span>إدارة كادر وضباط الفرع</span>
            <ExternalLink className="w-3 h-3 text-[#2C2C2E] dark:text-white" />
          </Link>
        </div>
      </BentoCard>

      <BentoCard className="rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-[#163D42] dark:text-[#F4F7F7] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
            <span>الاستعلام عن مخالفة برقم الإشعار أو اللوحة</span>
          </h3>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSearchMode("all")}
              aria-pressed={searchMode === "all"}
              data-active={searchMode === "all"}
              className="hw-pill-btn text-xs py-1.5 px-3"
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("notice")}
              aria-pressed={searchMode === "notice"}
              data-active={searchMode === "notice"}
              className="hw-pill-btn text-xs py-1.5 px-3"
            >
              برقم الإشعار
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("plate")}
              aria-pressed={searchMode === "plate"}
              data-active={searchMode === "plate"}
              className="hw-pill-btn text-xs py-1.5 px-3"
            >
              برقم اللوحة
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} autoComplete="off" className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={violationNumber}
            onChange={(e) => {
              setViolationNumber(e.target.value);
              if (searched) setSearched(false);
            }}
            placeholder={placeholderText}
            className="hw-filter-input flex-1 px-4 py-2.5 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={!violationNumber.trim()}
            className="hw-coral-btn text-xs px-6 py-2.5 disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            <span>استعلام</span>
          </button>
        </form>

        <AnimatePresence>
          {searched && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="hw-glass-subtle rounded-xl p-6 text-center space-y-2"
            >
              <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#283336] border border-[#2C2C2E]/10 dark:border-white/[0.08] text-[#2C2C2E] dark:text-[#8E8F90] flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5 text-[#C29B48] dark:text-[#D9B462]" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7]">
                خدمة الاستعلام عن المخالفات المرورية غير مفعّلة حالياً في هذه البوابة.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </BentoCard>
    </div>
  );
}
