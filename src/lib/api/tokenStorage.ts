export const AUTH_TOKEN_KEY = "hwyati_auth_token";
export const REFRESH_TOKEN_KEY = "hwyati_refresh_token";
export const AUTH_SESSION_KEY = "hwyati_auth_session";
export const DEVICE_ID_KEY = "hwyati_device_id";
export const LAST_ACTIVITY_KEY = "hwyati_last_activity";

export const AUTH_EXPIRED_EVENT = "hwyati:auth-expired";

export interface AuthExpiredEventDetail {
  reason?: string;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } catch (err) {
      console.warn("Failed to persist auth token:", err);
    }
  }
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveRefreshToken(refreshToken: string): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    } catch (err) {
      console.warn("Failed to persist refresh token:", err);
    }
  }
}

export function removeRefreshToken(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      return;
    }
  }
}

/**
 * Persists both JWT and Refresh Token.
 * When `clearMissingRefreshToken` is true (e.g. fresh login/verify-device),
 * removes any stale refresh token from a previous session if none was returned.
 */
export function saveAuthTokens(
  accessToken: string,
  refreshToken?: string | null,
  options?: { clearMissingRefreshToken?: boolean }
): void {
  saveToken(accessToken);
  if (refreshToken) {
    saveRefreshToken(refreshToken);
  } else if (options?.clearMissingRefreshToken) {
    removeRefreshToken();
  }
}

export function getLastActivity(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function updateLastActivity(timestamp: number = Date.now()): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
    } catch {
      return;
    }
  }
}

export function clearLastActivity(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(LAST_ACTIVITY_KEY);
    } catch {
      return;
    }
  }
}

export function clearAuthStorage(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
      window.localStorage.removeItem(AUTH_SESSION_KEY);
      window.localStorage.removeItem(LAST_ACTIVITY_KEY);
      window.dispatchEvent(new CustomEvent("hwyati:auth-cleared"));
    } catch {
      return;
    }
  }
}

export function decodeJwtPayload(token: string | null | undefined): Record<string, unknown> | null {
  if (!token || typeof token !== "string") return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2 || !parts[1]) return null;

    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4;
    if (pad === 2) base64 += "==";
    else if (pad === 3) base64 += "=";
    else if (pad === 1) return null;

    const binary =
      typeof atob === "function"
        ? atob(base64)
        : Buffer.from(base64, "base64").toString("binary");

    // Decode UTF-8 safely so Arabic claims (e.g. fullName) never corrupt
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const jsonString =
      typeof TextDecoder !== "undefined"
        ? new TextDecoder("utf-8").decode(bytes)
        : decodeURIComponent(
            Array.from(bytes)
              .map((b) => `%${b.toString(16).padStart(2, "0")}`)
              .join("")
          );

    const parsed = JSON.parse(jsonString);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function getTokenExpiryMs(token: string | null | undefined): number | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const exp = payload.exp;
  if (typeof exp !== "number" || !Number.isFinite(exp)) return null;
  return exp * 1000;
}

/**
 * Checks whether a JWT access token is missing, invalid, or expired
 * (optionally accounting for a clock-skew/proactive refresh buffer in seconds).
 */
export function isTokenExpired(
  token: string | null | undefined,
  bufferSeconds: number = 30
): boolean {
  if (!token) return true;
  const expiryMs = getTokenExpiryMs(token);
  if (expiryMs === null) return true;
  return Date.now() >= expiryMs - bufferSeconds * 1000;
}

export function dispatchAuthExpired(reason?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AuthExpiredEventDetail>(AUTH_EXPIRED_EVENT, {
      detail: { reason },
    })
  );
}

// Persists a unique browser device ID, replacing any older test-trusted-device-* value.
export function getDeviceIdentifier(_nationalNumber?: string): string {
  if (typeof window === "undefined") return "server-side";

  let id = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!id || id.startsWith("test-trusted-device-")) {
    id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `web-${crypto.randomUUID()}`
        : `web-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getBrowserDeviceInfo(): { deviceName: string; operatingSystem: string } {
  if (typeof navigator === "undefined") {
    return { deviceName: "Huwiyati Web Portal", operatingSystem: "Web" };
  }

  const ua = navigator.userAgent || "";
  let os = navigator.platform || "Web";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  return {
    deviceName: `${browser} (${os})`,
    operatingSystem: os,
  };
}
