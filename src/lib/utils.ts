import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function pad4(n: number): string {
  return String(n).padStart(4, "0");
}

const DATE_ONLY_OR_MIDNIGHT_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ]00:00:00(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

const DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Formats any date input strictly as `YYYY-MM-DD` using ASCII Latin digits (0-9).
 * Returns "—" for null, undefined, empty, or invalid dates.
 */
export function formatDate(dateStr: string | Date | null | undefined): string {
  if (dateStr === null || dateStr === undefined || dateStr === "") return "—";

  try {
    if (typeof dateStr === "string") {
      const trimmed = dateStr.trim();
      if (!trimmed) return "—";

      // Preserve date-only strings and midnight ISO dates without timezone day-shifting
      const exactMatch = DATE_ONLY_OR_MIDNIGHT_RE.exec(trimmed);
      if (exactMatch) {
        const y = Number(exactMatch[1]);
        const m = Number(exactMatch[2]);
        const d = Number(exactMatch[3]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          return `${pad4(y)}-${pad2(m)}-${pad2(d)}`;
        }
      }

      const parsed = new Date(trimmed);
      if (Number.isNaN(parsed.getTime())) {
        const prefixMatch = DATE_PREFIX_RE.exec(trimmed);
        if (prefixMatch) {
          return `${prefixMatch[1]}-${prefixMatch[2]}-${prefixMatch[3]}`;
        }
        return "—";
      }

      return `${pad4(parsed.getFullYear())}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
    }

    if (dateStr instanceof Date) {
      if (Number.isNaN(dateStr.getTime())) return "—";
      return `${pad4(dateStr.getFullYear())}-${pad2(dateStr.getMonth() + 1)}-${pad2(dateStr.getDate())}`;
    }

    return "—";
  } catch {
    return "—";
  }
}

/**
 * Formats a number using ASCII Latin digits (0-9) regardless of Arabic/English UI locale.
 */
export function formatNumber(
  value: number | null | undefined,
  options?: Intl.NumberFormatOptions
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", options).format(value);
}

/**
 * Formats any date/time input strictly as `YYYY-MM-DD HH:mm` (24-hour, ASCII Latin digits 0-9).
 * Returns "—" for null, undefined, empty, or invalid dates.
 */
export function formatDateTime(dateStr: string | Date | null | undefined): string {
  if (dateStr === null || dateStr === undefined || dateStr === "") return "—";

  try {
    if (typeof dateStr === "string") {
      const trimmed = dateStr.trim();
      if (!trimmed) return "—";

      // Date-only string without time component
      if (/^(\d{4})-(\d{2})-(\d{2})$/.test(trimmed)) {
        return `${trimmed} 00:00`;
      }

      const parsed = new Date(trimmed);
      if (Number.isNaN(parsed.getTime())) return "—";

      return `${pad4(parsed.getFullYear())}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
    }

    if (dateStr instanceof Date) {
      if (Number.isNaN(dateStr.getTime())) return "—";
      return `${pad4(dateStr.getFullYear())}-${pad2(dateStr.getMonth() + 1)}-${pad2(dateStr.getDate())} ${pad2(dateStr.getHours())}:${pad2(dateStr.getMinutes())}`;
    }

    return "—";
  } catch {
    return "—";
  }
}

/**
 * Formats a number using ASCII Latin digits (0-9) regardless of Arabic/English UI locale.
 */
export function formatNumber(
  value: number | null | undefined,
  options?: Intl.NumberFormatOptions
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", options).format(value);
}
