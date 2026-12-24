"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface DateInputProps {
  /** ISO date string "YYYY-MM-DD" or "" when empty */
  value: string;
  /** Called with "YYYY-MM-DD" when a valid full date is entered/selected, or "" when cleared/incomplete */
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  /** Minimum selectable ISO date "YYYY-MM-DD" */
  min?: string;
  /** Maximum selectable ISO date "YYYY-MM-DD" */
  max?: string;
  minYear?: number;
  maxYear?: number;
  id?: string;
  name?: string;
  className?: string;
  /** Optional class overrides for the inner input container */
  inputClassName?: string;
  /** Accessible label fallback when no visible label prop is provided */
  "aria-label"?: string;
  /** Show clear button when a value is present (default: true) */
  clearable?: boolean;
}

const ARABIC_MONTHS = [
  "01 - يناير",
  "02 - فبراير",
  "03 - مارس",
  "04 - أبريل",
  "05 - مايو",
  "06 - يونيو",
  "07 - يوليو",
  "08 - أغسطس",
  "09 - سبتمبر",
  "10 - أكتوبر",
  "11 - نوفمبر",
  "12 - ديسمبر",
];

const WEEKDAYS_AR = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

function normalizeDigits(raw: string): string {
  // Convert Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to Latin 0-9
  return raw
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

function daysInMonth(year: number, month: number): number {
  if (!year || !month || month < 1 || month > 12) return 31;
  return new Date(year, month, 0).getDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function pad4(n: number): string {
  return String(n).padStart(4, "0");
}

function parseIsoParts(value: string): { year: string; month: string; day: string } {
  if (!value) return { year: "", month: "", day: "" };
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return { year: "", month: "", day: "" };
  return { year: match[1], month: match[2], day: match[3] };
}

function buildIso(year: string, month: string, day: string): string {
  if (year.length !== 4 || month.length === 0 || day.length === 0) return "";
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return "";
  if (y < 1000 || y > 9999 || m < 1 || m > 12) return "";
  const maxD = daysInMonth(y, m);
  if (d < 1 || d > maxD) return "";
  return `${pad4(y)}-${pad2(m)}-${pad2(d)}`;
}

function getTodayIso(): string {
  const now = new Date();
  return `${pad4(now.getFullYear())}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function DateInput({
  value,
  onChange,
  label,
  required = false,
  disabled = false,
  error,
  helperText,
  min,
  max,
  minYear,
  maxYear,
  id,
  name,
  className,
  inputClassName,
  "aria-label": ariaLabel,
  clearable = true,
}: DateInputProps) {
  const generatedId = useId();
  const baseId = id || generatedId;
  const prefersReduced = useReducedMotion();

  const initialParts = parseIsoParts(value);
  const [year, setYear] = useState(initialParts.year);
  const [month, setMonth] = useState(initialParts.month);
  const [day, setDay] = useState(initialParts.day);
  const [open, setOpen] = useState(false);

  const lastEmittedRef = useRef<string>(value || "");
  const containerRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);

  const now = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState<number>(() =>
    initialParts.year ? Number(initialParts.year) : now.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    initialParts.month ? Number(initialParts.month) : now.getMonth() + 1
  );

  // Sync external `value` changes (e.g. form reset to "" or editing an existing record)
  useEffect(() => {
    const normalizedVal = value || "";
    if (normalizedVal === lastEmittedRef.current) return;
    lastEmittedRef.current = normalizedVal;
    const parts = parseIsoParts(normalizedVal);
    setYear(parts.year);
    setMonth(parts.month);
    setDay(parts.day);
    if (parts.year && parts.month) {
      setViewYear(Number(parts.year));
      setViewMonth(Number(parts.month));
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const effectiveMinYear = useMemo(() => {
    if (minYear !== undefined) return minYear;
    if (min && /^\d{4}/.test(min)) return Number(min.slice(0, 4));
    return 1920;
  }, [minYear, min]);

  const effectiveMaxYear = useMemo(() => {
    if (maxYear !== undefined) return maxYear;
    if (max && /^\d{4}/.test(max)) return Number(max.slice(0, 4));
    return now.getFullYear() + 15;
  }, [maxYear, max, now]);

  const yearOptions = useMemo(() => {
    const lo = Math.min(effectiveMinYear, viewYear);
    const hi = Math.max(effectiveMaxYear, viewYear);
    const arr: number[] = [];
    for (let y = hi; y >= lo; y--) arr.push(y);
    return arr;
  }, [effectiveMinYear, effectiveMaxYear, viewYear]);

  const emitChange = (nextY: string, nextM: string, nextD: string) => {
    let clampedD = nextD;
    if (nextY.length === 4 && nextM.length >= 1 && nextD.length >= 1) {
      const yNum = Number(nextY);
      const mNum = Number(nextM);
      const dNum = Number(nextD);
      if (mNum >= 1 && mNum <= 12 && dNum >= 1) {
        const maxD = daysInMonth(yNum, mNum);
        if (dNum > maxD) {
          clampedD = pad2(maxD);
          setDay(clampedD);
        }
      }
    }

    const iso = buildIso(nextY, nextM, clampedD);
    if (iso !== lastEmittedRef.current) {
      lastEmittedRef.current = iso;
      onChange(iso);
    }
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = normalizeDigits(e.target.value).slice(0, 4);
    setYear(digits);
    if (digits.length === 4) {
      const yNum = Number(digits);
      if (yNum >= 1000 && yNum <= 9999) {
        setViewYear(yNum);
      }
    }
    emitChange(digits, month, day);
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let digits = normalizeDigits(e.target.value).slice(0, 2);
    if (digits.length === 2) {
      const mNum = Number(digits);
      if (mNum === 0) digits = "01";
      else if (mNum > 12) digits = "12";
      setViewMonth(Number(digits));
      yearRef.current?.focus();
      yearRef.current?.select();
    }
    setMonth(digits);
    emitChange(year, digits, day);
  };

  const handleDayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let digits = normalizeDigits(e.target.value).slice(0, 2);
    if (digits.length === 2) {
      const dNum = Number(digits);
      const yNum = year.length === 4 ? Number(year) : 2024;
      const mNum = month ? Number(month) : 1;
      const maxD = daysInMonth(yNum, mNum >= 1 && mNum <= 12 ? mNum : 1);
      if (dNum === 0) digits = "01";
      else if (dNum > maxD) digits = pad2(maxD);
      monthRef.current?.focus();
      monthRef.current?.select();
    }
    setDay(digits);
    emitChange(year, month, digits);
  };

  const handleMonthBlur = () => {
    if (month.length === 1) {
      const mNum = Math.max(1, Math.min(12, Number(month)));
      const padded = pad2(mNum);
      setMonth(padded);
      setViewMonth(mNum);
      emitChange(year, padded, day);
    }
  };

  const handleDayBlur = () => {
    if (day.length === 1) {
      const yNum = year.length === 4 ? Number(year) : 2024;
      const mNum = month ? Number(month) : 1;
      const maxD = daysInMonth(yNum, mNum >= 1 && mNum <= 12 ? mNum : 1);
      const dNum = Math.max(1, Math.min(maxD, Number(day)));
      const padded = pad2(dNum);
      setDay(padded);
      emitChange(year, month, padded);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    const cleaned = text
      .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

    let rawY: string;
    let rawM: string;
    let rawD: string;

    // Accept both ISO (YYYY-MM-DD) and DD/MM/YYYY pasted dates
    const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(cleaned);
    if (isoMatch) {
      rawY = isoMatch[1];
      rawM = isoMatch[2];
      rawD = isoMatch[3];
    } else {
      const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(cleaned);
      if (!dmyMatch) return;
      rawD = dmyMatch[1];
      rawM = dmyMatch[2];
      rawY = dmyMatch[3];
    }

    e.preventDefault();
    const nextY = rawY;
    const mNum = Math.max(1, Math.min(12, Number(rawM)));
    const maxD = daysInMonth(Number(nextY), mNum);
    const dNum = Math.max(1, Math.min(maxD, Number(rawD)));
    const nextM = pad2(mNum);
    const nextD = pad2(dNum);
    setYear(nextY);
    setMonth(nextM);
    setDay(nextD);
    setViewYear(Number(nextY));
    setViewMonth(mNum);
    emitChange(nextY, nextM, nextD);
  };

  const handleSegmentKeyDown = (
    segment: "day" | "month" | "year",
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    const input = e.currentTarget;
    if (e.key === "ArrowRight") {
      if (input.selectionStart === input.value.length) {
        if (segment === "day") {
          e.preventDefault();
          monthRef.current?.focus();
          monthRef.current?.select();
        } else if (segment === "month") {
          e.preventDefault();
          yearRef.current?.focus();
          yearRef.current?.select();
        }
      }
    } else if (e.key === "ArrowLeft") {
      if (input.selectionStart === 0) {
        if (segment === "year") {
          e.preventDefault();
          monthRef.current?.focus();
          monthRef.current?.select();
        } else if (segment === "month") {
          e.preventDefault();
          dayRef.current?.focus();
          dayRef.current?.select();
        }
      }
    } else if (e.key === "Backspace" && input.value === "") {
      if (segment === "year") {
        e.preventDefault();
        monthRef.current?.focus();
      } else if (segment === "month") {
        e.preventDefault();
        dayRef.current?.focus();
      }
    } else if (e.key === "-" || e.key === "/") {
      e.preventDefault();
      if (segment === "day") {
        handleDayBlur();
        monthRef.current?.focus();
        monthRef.current?.select();
      } else if (segment === "month") {
        handleMonthBlur();
        yearRef.current?.focus();
        yearRef.current?.select();
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const delta = e.key === "ArrowUp" ? 1 : -1;
      if (segment === "year") {
        const cur = year.length === 4 ? Number(year) : now.getFullYear();
        const next = Math.max(effectiveMinYear, Math.min(effectiveMaxYear, cur + delta));
        const nextStr = pad4(next);
        setYear(nextStr);
        setViewYear(next);
        emitChange(nextStr, month, day);
      } else if (segment === "month") {
        const cur = month ? Number(month) : 1;
        const next = ((cur - 1 + delta + 12) % 12) + 1;
        const nextStr = pad2(next);
        setMonth(nextStr);
        setViewMonth(next);
        emitChange(year, nextStr, day);
      } else if (segment === "day") {
        const yNum = year.length === 4 ? Number(year) : now.getFullYear();
        const mNum = month ? Number(month) : now.getMonth() + 1;
        const maxD = daysInMonth(yNum, mNum);
        const cur = day ? Number(day) : 1;
        const next = ((cur - 1 + delta + maxD) % maxD) + 1;
        const nextStr = pad2(next);
        setDay(nextStr);
        emitChange(year, month, nextStr);
      }
    }
  };

  const handleClear = () => {
    if (disabled) return;
    setYear("");
    setMonth("");
    setDay("");
    lastEmittedRef.current = "";
    onChange("");
    dayRef.current?.focus();
  };

  const selectCalendarDate = (y: number, m: number, d: number) => {
    const iso = `${pad4(y)}-${pad2(m)}-${pad2(d)}`;
    if (min && iso < min) return;
    if (max && iso > max) return;
    const nextY = pad4(y);
    const nextM = pad2(m);
    const nextD = pad2(d);
    setYear(nextY);
    setMonth(nextM);
    setDay(nextD);
    setViewYear(y);
    setViewMonth(m);
    lastEmittedRef.current = iso;
    onChange(iso);
    setOpen(false);
  };

  const handleToggleCalendar = () => {
    if (disabled) return;
    if (!open) {
      if (year.length === 4 && Number(year) >= 1000) setViewYear(Number(year));
      if (month && Number(month) >= 1 && Number(month) <= 12) setViewMonth(Number(month));
    }
    setOpen((prev) => !prev);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => Math.max(effectiveMinYear, y - 1));
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => Math.min(effectiveMaxYear, y + 1));
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth - 1, 1).getDay();
    const totalDays = daysInMonth(viewYear, viewMonth);
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = useMemo(() => getTodayIso(), []);
  const currentIso = buildIso(year, month, day);
  const hasAnyText = Boolean(year || month || day);

  return (
    <div ref={containerRef} className={cn("relative w-full space-y-1.5 text-right", className)}>
      {label && (
        <label
          htmlFor={`${baseId}-day`}
          className="block text-sm font-medium text-[#163D42] dark:text-[#F4F7F7] select-none"
        >
          {label}
          {required && <span className="text-[#C8433E] dark:text-[#FF5A52] ms-1">*</span>}
        </label>
      )}

      {name && <input type="hidden" name={name} value={currentIso} />}

      <div
        dir="ltr"
        className={cn(
          "flex items-center justify-between gap-1 w-full rounded-xl border bg-[#F0F5F4]/80 dark:bg-[#212A2D] px-3 py-2 text-sm text-[#163D42] dark:text-[#F4F7F7] transition-all duration-200",
          "focus-within:outline-none focus-within:ring-2 focus-within:ring-[#178A86]/25 focus-within:border-[#178A86] dark:focus-within:border-[#178A86]",
          disabled
            ? "bg-[#F0F5F4] dark:bg-[#192022] text-[#8E8F90] cursor-not-allowed border-[#E2EAE7] dark:border-white/[0.06]"
            : error
            ? "border-[#C8433E] dark:border-[#FF5A52] focus-within:border-[#C8433E] dark:focus-within:border-[#FF5A52] focus-within:ring-[#C8433E]/20 dark:focus-within:ring-[#FF5A52]/20 bg-[#FFF0E7]/40 dark:bg-[#FF5A52]/10"
            : "border-[#E2EAE7] dark:border-white/[0.08] hover:border-[#147A77]/50 dark:hover:border-white/20",
          inputClassName
        )}
      >
        {/* Strictly LTR segments: DD / MM / YYYY */}
        <div className="flex items-center gap-0.5 font-mono tabular-nums min-w-0">
          <input
            ref={dayRef}
            id={`${baseId}-day`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            required={required}
            value={day}
            onChange={handleDayChange}
            onBlur={handleDayBlur}
            onKeyDown={(e) => handleSegmentKeyDown("day", e)}
            onPaste={handlePaste}
            placeholder="DD"
            aria-label={ariaLabel ? `${ariaLabel} - اليوم (DD)` : "اليوم (DD)"}
            maxLength={2}
            className="w-[2.1rem] !bg-transparent border-0 text-center text-sm text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A]/70 dark:placeholder:text-[#8E9B9D]/60 focus:outline-none disabled:cursor-not-allowed"
          />
          <span className="text-[#6D898A] dark:text-[#8E9B9D] select-none font-bold">/</span>
          <input
            ref={monthRef}
            id={`${baseId}-month`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            required={required}
            value={month}
            onChange={handleMonthChange}
            onBlur={handleMonthBlur}
            onKeyDown={(e) => handleSegmentKeyDown("month", e)}
            onPaste={handlePaste}
            placeholder="MM"
            aria-label="الشهر (MM)"
            maxLength={2}
            className="w-[2.1rem] !bg-transparent border-0 text-center text-sm text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A]/70 dark:placeholder:text-[#8E9B9D]/60 focus:outline-none disabled:cursor-not-allowed"
          />
          <span className="text-[#6D898A] dark:text-[#8E9B9D] select-none font-bold">/</span>
          <input
            ref={yearRef}
            id={`${baseId}-year`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            required={required}
            value={year}
            onChange={handleYearChange}
            onKeyDown={(e) => handleSegmentKeyDown("year", e)}
            onPaste={handlePaste}
            placeholder="YYYY"
            aria-label="السنة (YYYY)"
            maxLength={4}
            className="w-[3.2rem] !bg-transparent border-0 text-center text-sm text-[#163D42] dark:text-[#F4F7F7] placeholder:text-[#6D898A]/70 dark:placeholder:text-[#8E9B9D]/60 focus:outline-none disabled:cursor-not-allowed"
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {clearable && hasAnyText && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              title="مسح التاريخ"
              aria-label="مسح التاريخ"
              className="p-1 rounded-lg hover:bg-[#E2EAE7]/60 dark:hover:bg-[#283336] text-[#2C2C2E] dark:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggleCalendar}
            title="اختر من التقويم"
            aria-label="فتح التقويم"
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              open
                ? "bg-[#178A86]/15 text-[#147A77] dark:bg-[#178A86]/25 dark:text-white"
                : "text-[#2C2C2E] dark:text-white hover:bg-[#E2EAE7]/60 dark:hover:bg-[#283336]",
              disabled && "pointer-events-none opacity-50"
            )}
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && !disabled && (
          <motion.div
            dir="rtl"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] as const }}
            className="absolute z-50 mt-1.5 right-0 w-72 rounded-2xl border border-[#E2EAE7] dark:border-white/[0.08] bg-white dark:bg-[#192022] p-3.5 shadow-none"
          >
            <div className="flex items-center justify-between gap-1.5 mb-2.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="الشهر السابق"
                className="p-1.5 rounded-lg border border-[#E2EAE7] dark:border-white/[0.08] text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 flex-1 min-w-0">
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  dir="ltr"
                  aria-label="اختيار السنة"
                  className="w-[4.6rem] rounded-lg border border-[#E2EAE7] dark:border-white/[0.08] bg-[#F0F5F4] dark:bg-[#212A2D] px-1.5 py-1 text-xs font-mono font-semibold text-[#163D42] dark:text-[#F4F7F7] focus:outline-none focus:border-[#178A86]"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  aria-label="اختيار الشهر"
                  className="flex-1 min-w-0 rounded-lg border border-[#E2EAE7] dark:border-white/[0.08] bg-[#F0F5F4] dark:bg-[#212A2D] px-1.5 py-1 text-xs font-medium text-[#163D42] dark:text-[#F4F7F7] focus:outline-none focus:border-[#178A86]"
                >
                  {ARABIC_MONTHS.map((labelText, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {labelText}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="الشهر التالي"
                className="p-1.5 rounded-lg border border-[#E2EAE7] dark:border-white/[0.08] text-[#2C2C2E] dark:text-white hover:bg-[#F0F5F4] dark:hover:bg-[#283336]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1 text-center">
              {WEEKDAYS_AR.map((wd) => (
                <div key={wd} className="text-[11px] font-semibold text-[#6D898A] dark:text-[#8E9B9D] py-0.5">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center font-mono tabular-nums">
              {calendarCells.map((d, idx) => {
                if (d === null) return <div key={`empty-${idx}`} />;
                const cellIso = `${pad4(viewYear)}-${pad2(viewMonth)}-${pad2(d)}`;
                const isSelected = cellIso === currentIso;
                const isToday = cellIso === todayIso;
                const isDisabled =
                  (min !== undefined && cellIso < min) ||
                  (max !== undefined && cellIso > max);

                return (
                  <button
                    key={cellIso}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => selectCalendarDate(viewYear, viewMonth, d)}
                    className={cn(
                      "h-8 w-full rounded-lg text-xs font-medium transition-colors",
                      isSelected
                        ? "bg-[#0C4A4E] dark:bg-[#178A86] text-white font-bold"
                        : isToday
                        ? "border border-[#C29B48] dark:border-[#D9B462] text-[#0C4A4E] dark:text-[#D9B462] hover:bg-[#F0F5F4] dark:hover:bg-[#283336]"
                        : "text-[#163D42] dark:text-[#F4F7F7] hover:bg-[#F0F5F4] dark:hover:bg-[#283336]",
                      isDisabled && "opacity-30 cursor-not-allowed hover:bg-transparent"
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    (min !== undefined && todayIso < min) ||
                    (max !== undefined && todayIso > max)
                  }
                  onClick={() => {
                    const t = new Date();
                    selectCalendarDate(t.getFullYear(), t.getMonth() + 1, t.getDate());
                  }}
                  className="font-semibold text-[#147A77] dark:text-[#178A86] hover:underline disabled:opacity-40 disabled:no-underline"
                >
                  اليوم
                </button>
                {clearable && hasAnyText && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClear();
                      setOpen(false);
                    }}
                    className="text-[#6D898A] dark:text-[#8E9B9D] hover:text-[#C8433E] dark:hover:text-[#FF5A52]"
                  >
                    مسح
                  </button>
                )}
              </div>
              <span dir="ltr" className="font-mono tabular-nums text-[11px] text-[#6D898A] dark:text-[#8E9B9D]">
                {currentIso ? `${day}/${month}/${year}` : "DD/MM/YYYY"}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error ? (
        <p className="text-xs text-[#C8433E] dark:text-[#FF5A52] font-medium">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">{helperText}</p>
      ) : null}
    </div>
  );
}
