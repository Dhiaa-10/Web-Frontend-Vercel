import { ApiResponse } from "@/types/api";
import {
  getToken,
  getRefreshToken,
  saveAuthTokens,
  clearAuthStorage,
  isTokenExpired,
  dispatchAuthExpired,
} from "./tokenStorage";
import { translateBackendError } from "@/lib/utils/errorTranslator";

/**
 * Resolves the backend API base URL dynamically:
 * - In the browser: defaults to "" (same-origin) so all `/api/*` and `/uploads/*`
 *   requests route through Next.js `rewrites()` in `next.config.ts` to the
 *   configured backend, avoiding browser CORS issues on Vercel and locally.
 * - If NEXT_PUBLIC_DIRECT_API === "true" and NEXT_PUBLIC_API_BASE_URL is set,
 *   requests are sent directly to that origin instead of the Next.js proxy.
 * - On the server (SSR/Node): uses BACKEND_API_URL, NEXT_PUBLIC_API_BASE_URL,
 *   or falls back to the hosted backend URL.
 */
const DEFAULT_BACKEND_URL = "https://huwiyati-base.runasp.net";
const REFRESH_LOCK_NAME = "hwyati_refresh_token_lock";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    if (
      process.env.NEXT_PUBLIC_DIRECT_API === "true" &&
      process.env.NEXT_PUBLIC_API_BASE_URL
    ) {
      return process.env.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, "");
    }
    return "";
  }

  const serverUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    DEFAULT_BACKEND_URL;
  return serverUrl.replace(/\/+$/, "");
}

class ApiClient {
  private customBaseUrl?: string;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(baseUrl?: string) {
    this.customBaseUrl = baseUrl;
  }

  public get baseUrl(): string {
    return this.customBaseUrl ?? getApiBaseUrl();
  }

  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    const token = getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Executes the actual refresh rotation inside an optional cross-tab lock.
   * Re-checks localStorage inside the lock so if another tab already rotated the
   * single-use refresh token, this tab immediately adopts the fresh JWT without
   * triggering a duplicate rotation (which would fail with HTTP 400).
   */
  private async performLockedRefresh(failedAccessToken?: string): Promise<string | null> {
    const runRefresh = async (): Promise<string | null> => {
      const latestToken = getToken();
      const latestRefreshToken = getRefreshToken();

      // Another tab already rotated the token after our 401
      if (
        failedAccessToken &&
        latestToken &&
        latestToken !== failedAccessToken &&
        !isTokenExpired(latestToken, 10)
      ) {
        return latestToken;
      }

      // Proactive refresh: another tab already refreshed while waiting for the lock
      if (!failedAccessToken && latestToken && !isTokenExpired(latestToken, 30)) {
        return latestToken;
      }

      // Missing tokens (e.g. verify-device session without refresh token, or another tab logged out)
      if (!latestToken || !latestRefreshToken) {
        clearAuthStorage();
        dispatchAuthExpired("missing_refresh_token");
        return null;
      }

      try {
        const res = await fetch(`${this.baseUrl}/api/v1/Auth/refresh-token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            token: latestToken,
            refreshToken: latestRefreshToken,
          }),
        });

        // Backend returns HTTP 400 on invalid/used/revoked/expired refresh token, 404 if user missing.
        // Treat ANY non-2xx response as fatal session expiry unless another tab already stored a fresh token.
        if (!res.ok) {
          const postFailureToken = getToken();
          if (
            postFailureToken &&
            postFailureToken !== latestToken &&
            !isTokenExpired(postFailureToken, 10)
          ) {
            return postFailureToken;
          }
          clearAuthStorage();
          dispatchAuthExpired(`refresh_http_${res.status}`);
          return null;
        }

        const json = await res.json();
        const newAccessToken: string | undefined =
          json?.data?.token || json?.data?.accessToken;
        const newRefreshToken: string | undefined = json?.data?.refreshToken;

        if (json?.isSuccess && newAccessToken) {
          saveAuthTokens(newAccessToken, newRefreshToken);
          return newAccessToken;
        }

        const postFailureToken = getToken();
        if (
          postFailureToken &&
          postFailureToken !== latestToken &&
          !isTokenExpired(postFailureToken, 10)
        ) {
          return postFailureToken;
        }
        clearAuthStorage();
        dispatchAuthExpired("refresh_rejected");
        return null;
      } catch (err) {
        console.error("Token refresh failed:", err);
        const postErrorToken = getToken();
        if (
          postErrorToken &&
          postErrorToken !== latestToken &&
          !isTokenExpired(postErrorToken, 10)
        ) {
          return postErrorToken;
        }
        clearAuthStorage();
        dispatchAuthExpired("refresh_network_error");
        return null;
      }
    };

    // Use Web Locks API when available to serialize single-use refresh rotation across tabs
    if (
      typeof navigator !== "undefined" &&
      "locks" in navigator &&
      navigator.locks &&
      typeof navigator.locks.request === "function"
    ) {
      return navigator.locks.request(REFRESH_LOCK_NAME, async () => runRefresh());
    }

    return runRefresh();
  }

  /**
   * Concurrency-deduplicated & multi-tab-safe refresh token handler.
   * - Within one tab: deduplicates concurrent 401s via `this.refreshPromise`.
   * - Across tabs: serializes via `navigator.locks` and re-checks localStorage
   *   so only one tab rotates the backend's single-use refresh token.
   */
  public async refreshToken(failedAccessToken?: string): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.performLockedRefresh(failedAccessToken).finally(() => {
      this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  private async handleResponse<T>(res: Response): Promise<ApiResponse<T>> {
    const text = await res.text();

    if (!text) {
      // Some DELETE responses return 204 No Content
      if (res.status === 204 || res.ok) {
        return { isSuccess: true, statusCode: res.status, message: "OK", data: undefined as T };
      }
      if (res.status === 401) {
        throw new Error("انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.");
      }
      if (res.status === 403) {
        throw new Error("ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء.");
      }
      throw new Error(translateBackendError(`HTTP ${res.status}`));
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (res.status === 401) {
        throw new Error("انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.");
      }
      throw new Error(translateBackendError(text || `HTTP ${res.status}`));
    }

    if (typeof parsed === "string") {
      if (!res.ok) {
        throw new Error(translateBackendError(parsed || `HTTP ${res.status}`));
      }
      return {
        isSuccess: true,
        statusCode: res.status,
        message: "OK",
        data: parsed as unknown as T,
      };
    }

    if (!parsed || typeof parsed !== "object") {
      if (!res.ok) {
        throw new Error(translateBackendError(`HTTP ${res.status}`));
      }
      return {
        isSuccess: true,
        statusCode: res.status,
        message: "OK",
        data: parsed as T,
      };
    }

    const json = parsed as ApiResponse<T> & { title?: string; detail?: string };

    if (!res.ok || json.isSuccess === false) {
      const msg = json.message || json.detail || json.title || `HTTP ${res.status}`;
      if (json.errors && Array.isArray(json.errors) && json.errors.length > 0) {
        const translatedErrors = json.errors
          .map((err) => translateBackendError(err))
          .filter(Boolean);
        if (/validation failed/i.test(msg) || !msg || msg.startsWith("HTTP")) {
          throw new Error(
            `فشل التحقق من صحة البيانات؛ يرجى استيفاء الحقول المطلوبة: (${translatedErrors.join(" • ")})`
          );
        } else {
          const translatedBase = translateBackendError(msg);
          throw new Error(`${translatedBase} (${translatedErrors.join(" • ")})`);
        }
      }
      throw new Error(translateBackendError(msg));
    }

    return json;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: any,
    isRetry = false
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    const usedToken = getToken();
    const headers = this.getHeaders();

    const init: RequestInit = {
      method,
      headers,
    };
    if (body !== undefined && body !== null) {
      init.body = JSON.stringify(body);
    }

    let res: Response;
    try {
      res = await fetch(url, init);
    } catch (err) {
      throw new Error(
        translateBackendError(err instanceof Error ? err.message : "Failed to fetch")
      );
    }

    const lowerEndpoint = endpoint.toLowerCase();
    const isAuthEndpoint =
      lowerEndpoint.includes("/auth/refresh-token") ||
      lowerEndpoint.includes("/auth/login") ||
      lowerEndpoint.includes("/auth/verify-device");

    if (res.status === 401 && !isRetry && !isAuthEndpoint) {
      const newToken = await this.refreshToken(usedToken ?? undefined);
      if (newToken) {
        return this.request<T>(method, endpoint, body, true);
      }
    } else if (res.status === 401 && isRetry && !isAuthEndpoint) {
      // Backend still rejected the token after refresh; force session expiration
      clearAuthStorage();
      dispatchAuthExpired("unauthorized_after_refresh");
    }

    return this.handleResponse<T>(res);
  }

  public async get<T>(endpoint: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
    let path = endpoint;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          searchParams.append(key, String(value));
        }
      });
      const qs = searchParams.toString();
      if (qs) path += `?${qs}`;
    }

    return this.request<T>("GET", path);
  }

  public async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>("POST", endpoint, body);
  }

  public async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", endpoint, body);
  }

  public async patch<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", endpoint, body);
  }

  public async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", endpoint);
  }
}

export const apiClient = new ApiClient();
