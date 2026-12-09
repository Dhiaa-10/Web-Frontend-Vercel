/**
 * Token and Device Storage Utilities for Hwyati Frontend
 */

export const AUTH_TOKEN_KEY = "hwyati_auth_token";
export const REFRESH_TOKEN_KEY = "hwyati_refresh_token";
export const AUTH_SESSION_KEY = "hwyati_auth_session";
export const DEVICE_ID_KEY = "hwyati_device_id";

/** Reads the JWT access token from localStorage */
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(AUTH_TOKEN_KEY);
}

/** Persists the JWT access token to localStorage */
export function saveToken(token: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
}

/** Reads the refresh token stored in localStorage */
export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

/** Persists the refresh token to localStorage */
export function saveRefreshToken(refreshToken: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

/** Persists both JWT and Refresh Token */
export function saveAuthTokens(accessToken: string, refreshToken?: string): void {
  saveToken(accessToken);
  if (refreshToken) {
    saveRefreshToken(refreshToken);
  }
}

/** Removes all auth data from localStorage (logout) */
export function clearAuthStorage(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_SESSION_KEY);
    window.dispatchEvent(new CustomEvent("hwyati:auth-cleared"));
  }
}

/**
 * Returns a stable, unique device identifier per browser/device (persisted in localStorage).
 * Replaces legacy "test-trusted-device-*" placeholders so each browser/device is verified independently.
 */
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

/** Detects a human-readable browser and OS label for trusted-device management */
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
