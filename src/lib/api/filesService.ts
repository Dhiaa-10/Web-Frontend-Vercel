import { ApiResponse } from "@/types/api";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { apiClient, getApiBaseUrl } from "./client";
import { getToken } from "./tokenStorage";

class FilesService {
  private get baseUrl() {
    return getApiBaseUrl();
  }

  private async uploadFile(
    endpoint: string,
    fieldName: string,
    file: File,
    defaultError: string,
    isRetry = false
  ): Promise<string> {
    const formData = new FormData();
    formData.append(fieldName, file);

    const token = getToken();

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(translateBackendError(msg));
    }

    if (res.status === 401 && !isRetry) {
      const newToken = await apiClient.refreshToken(token ?? undefined);
      if (newToken) {
        return this.uploadFile(endpoint, fieldName, file, defaultError, true);
      }
      throw new Error(translateBackendError("HTTP 401"));
    }

    const text = await res.text();
    if (!text) {
      throw new Error(
        res.ok ? defaultError : translateBackendError(`HTTP ${res.status}`)
      );
    }

    let data: (ApiResponse<string> & { detail?: string; title?: string }) | null = null;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        translateBackendError(res.ok ? defaultError : `HTTP ${res.status}`)
      );
    }

    if (!res.ok || !data || data.isSuccess === false || !data.data) {
      if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
        const translatedErrors = data.errors
          .map((e) => translateBackendError(e))
          .filter(Boolean);
        throw new Error(translatedErrors.join(" • ") || defaultError);
      }

      const rawMsg = data?.message || data?.detail || data?.title;
      throw new Error(
        rawMsg
          ? translateBackendError(rawMsg)
          : res.ok
          ? defaultError
          : translateBackendError(`HTTP ${res.status}`)
      );
    }

    return data.data;
  }

  /**
   * رفع صورة شخصية للمواطن
   * POST /api/v1/files/upload-photo
   */
  public async uploadPhoto(file: File): Promise<string> {
    return this.uploadFile(
      "/api/v1/files/upload-photo",
      "photo",
      file,
      "فشل رفع الصورة الشخصية، يرجى المحاولة مرة أخرى."
    );
  }

  /**
   * رفع مستند مسحوب ضوئياً (مثل عقد زواج أو تقرير طبي)
   * POST /api/v1/files/upload-document
   */
  public async uploadDocument(file: File): Promise<string> {
    return this.uploadFile(
      "/api/v1/files/upload-document",
      "document",
      file,
      "فشل رفع المستند المرفق، يرجى المحاولة مرة أخرى."
    );
  }

  /**
   * دالة مساعدة لتوليد الرابط الكامل للصورة
   */
  public getFullUrl(relativePath?: string | null): string {
    if (!relativePath || !relativePath.trim()) return "";
    if (
      relativePath.startsWith("http://") ||
      relativePath.startsWith("https://") ||
      relativePath.startsWith("blob:") ||
      relativePath.startsWith("data:")
    ) {
      return relativePath;
    }
    return `${this.baseUrl}${relativePath.startsWith("/") ? "" : "/"}${relativePath}`;
  }
}

export const filesService = new FilesService();
