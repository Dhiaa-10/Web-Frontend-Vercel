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

class VerificationService {
  private get baseUrl() {
    return getApiBaseUrl();
  }

  /**
   * استخراج رمز الـ Payload النظيف حتى لو تم تمرير رابط كامل
   */
  public extractPayloadToken(input: string): string {
    const trimmed = input.trim();
    if (trimmed.includes("/verify/")) {
      return trimmed.split("/verify/").pop()?.split("?")[0] || trimmed;
    }
    return trimmed;
  }

  /**
   * التحقق من وثيقة عبر الـ QR Payload أو التوكن
   * GET /api/v1/verification/{payload}
   */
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
