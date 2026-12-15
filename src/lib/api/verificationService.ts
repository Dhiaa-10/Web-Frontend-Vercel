import { ApiResponse } from "@/types/api";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { getApiBaseUrl } from "./client";

export interface DocumentVerificationResultDto {
  isValid: boolean;
  documentType: string;
  documentNumber: string;
  holderName: string;
  holderPhotoUrl?: string | null;
  status: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  issuingBranchName?: string | null;
  verificationTimestamp: string;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

class VerificationService {
  private get baseUrl() {
    return getApiBaseUrl();
  }

  public extractPayloadToken(input: string, depth = 0): string {
    let trimmed = input.trim();
    if (!trimmed) return "";

    if (/^https?%3A%2F%2F/i.test(trimmed) && depth < 2) {
      trimmed = safeDecodeURIComponent(trimmed).trim();
    }

    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
      try {
        const parsed = new URL(trimmed, "https://placeholder.local");
        const queryPayload = parsed.searchParams.get("payload")?.trim();
        if (queryPayload) {
          return depth < 2
            ? this.extractPayloadToken(queryPayload, depth + 1)
            : queryPayload;
        }

        const pathname = parsed.pathname;
        const verifyIdx = pathname.indexOf("/verify/");
        if (verifyIdx !== -1) {
          const segment = pathname
            .slice(verifyIdx + "/verify/".length)
            .replace(/\/+$/, "");
          if (!segment) return "";
          const decoded = safeDecodeURIComponent(segment).trim();
          if (
            depth < 2 &&
            /^https?:\/\//i.test(decoded) &&
            decoded.includes("/verify")
          ) {
            return this.extractPayloadToken(decoded, depth + 1);
          }
          return decoded;
        }

        if (pathname.replace(/\/+$/, "") === "/verify") {
          return "";
        }
      } catch {
        // Fall through to string-based extraction
      }
    }

    const verifyIdx = trimmed.indexOf("/verify/");
    if (verifyIdx !== -1) {
      const afterVerify = trimmed
        .slice(verifyIdx + "/verify/".length)
        .split(/[?#]/)[0]
        .replace(/\/+$/, "");
      if (!afterVerify) return "";
      const decoded = safeDecodeURIComponent(afterVerify).trim();
      if (
        depth < 2 &&
        /^https?:\/\//i.test(decoded) &&
        decoded.includes("/verify")
      ) {
        return this.extractPayloadToken(decoded, depth + 1);
      }
      return decoded;
    }

    return trimmed;
  }

  public async verifyDocument(payload: string): Promise<DocumentVerificationResultDto> {
    const cleanToken = this.extractPayloadToken(payload);
    if (!cleanToken) {
      throw new Error(translateBackendError("Verification payload cannot be empty."));
    }

    const cleanPayload = encodeURIComponent(cleanToken);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/v1/verification/${cleanPayload}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(translateBackendError(msg));
    }

    const text = await res.text();
    if (!text) {
      if (res.status === 404) {
        throw new Error(translateBackendError("Invalid or unverified document payload."));
      }
      throw new Error(translateBackendError(`HTTP ${res.status}`));
    }

    let data: (ApiResponse<DocumentVerificationResultDto> & { detail?: string; title?: string }) | null = null;
    try {
      data = JSON.parse(text);
    } catch {
      if (res.status === 404) {
        throw new Error(translateBackendError("Invalid or unverified document payload."));
      }
      throw new Error(translateBackendError(`HTTP ${res.status}`));
    }

    if (!res.ok || !data || data.isSuccess === false || !data.data) {
      if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
        const translatedErrors = data.errors
          .map((e) => translateBackendError(e))
          .filter(Boolean);
        throw new Error(translatedErrors.join(" • "));
      }

      const rawMsg = data?.message || data?.detail || data?.title;
      if (rawMsg) {
        throw new Error(translateBackendError(rawMsg));
      }

      if (res.status === 404) {
        throw new Error(translateBackendError("Invalid or unverified document payload."));
      }

      throw new Error(translateBackendError(`HTTP ${res.status}`));
    }

    return data.data;
  }
}

export const verificationService = new VerificationService();
