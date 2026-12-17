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

/** Formats a date as YYYY-MM-DD using ASCII Latin digits (0-9). */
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

/** Formats a date/time as YYYY-MM-DD HH:mm (24-hour, ASCII Latin digits 0-9). */
export function formatDateTime(dateStr: string | Date | null | undefined): string {
  if (dateStr === null || dateStr === undefined || dateStr === "") return "—";

  try {
    if (typeof dateStr === "string") {
      const trimmed = dateStr.trim();
      if (!trimmed) return "—";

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

/** Formats a number using ASCII Latin digits (0-9). */
export function formatNumber(
  value: number | null | undefined,
  options?: Intl.NumberFormatOptions
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", options).format(value);
}

export interface StoredPhotoValidity {
  hasPhoto: boolean;
  hasTimestamp: boolean;
  isKnownValid: boolean;
  isExpired: boolean;
  updatedAtFormatted: string | null;
  validUntilFormatted: string | null;
}

function addYearsAndMonths(date: Date, years: number, months: number): Date {
  const targetMonthZero = date.getMonth() + months;
  const normalized = new Date(date.getFullYear() + years, targetMonthZero, 1);
  const maxDay = new Date(normalized.getFullYear(), normalized.getMonth() + 1, 0).getDate();
  return new Date(
    normalized.getFullYear(),
    normalized.getMonth(),
    Math.min(date.getDate(), maxDay),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
}

/** Evaluates stored photo validity against the backend 5-year 6-month freshness rule. */
export function evaluateStoredPhotoValidity(
  photoUrl?: string | null,
  photoUpdatedAt?: string | null
): StoredPhotoValidity {
  const hasPhoto = Boolean(photoUrl && photoUrl.trim());
  if (!hasPhoto) {
    return {
      hasPhoto: false,
      hasTimestamp: false,
      isKnownValid: false,
      isExpired: false,
      updatedAtFormatted: null,
      validUntilFormatted: null,
    };
  }

  if (photoUpdatedAt === undefined) {
    return {
      hasPhoto: true,
      hasTimestamp: false,
      isKnownValid: false,
      isExpired: false,
      updatedAtFormatted: null,
      validUntilFormatted: null,
    };
  }

  if (photoUpdatedAt === null || photoUpdatedAt === "") {
    return {
      hasPhoto: true,
      hasTimestamp: false,
      isKnownValid: false,
      isExpired: true,
      updatedAtFormatted: null,
      validUntilFormatted: null,
    };
  }

  const updated = new Date(photoUpdatedAt);
  if (Number.isNaN(updated.getTime())) {
    return {
      hasPhoto: true,
      hasTimestamp: false,
      isKnownValid: false,
      isExpired: true,
      updatedAtFormatted: null,
      validUntilFormatted: null,
    };
  }

  const validUntil = addYearsAndMonths(updated, 5, 6);
  const isKnownValid = Date.now() <= validUntil.getTime();
  return {
    hasPhoto: true,
    hasTimestamp: true,
    isKnownValid,
    isExpired: !isKnownValid,
    updatedAtFormatted: formatDate(updated),
    validUntilFormatted: formatDate(validUntil),
  };
}

/**
 * Calculates whole days remaining until `expiryDate`.
 * Returns `0` for missing, invalid, or already-expired dates.
 */
export function getDaysRemaining(expiryDate?: string | null): number {
  if (!expiryDate) return 0;
  const trimmed = expiryDate.trim();
  if (!trimmed) return 0;

  let expiry: Date;
  const exactMatch = DATE_ONLY_OR_MIDNIGHT_RE.exec(trimmed);
  if (exactMatch) {
    const y = Number(exactMatch[1]);
    const m = Number(exactMatch[2]);
    const d = Number(exactMatch[3]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return 0;
    expiry = new Date(y, m - 1, d);
  } else {
    expiry = new Date(trimmed);
  }

  if (Number.isNaN(expiry.getTime())) return 0;

  const today = new Date();
  expiry.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffMs = expiry.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}
