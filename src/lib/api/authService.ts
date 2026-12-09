/**
 * Huwiyati API — Authentication & User Management Service
 * Wraps /api/v1/Auth, /api/v1/Password, /api/v1/Profile, and /api/v1/users-management
 * endpoints from the ASP.NET Core backend.
 *
 * Response shape from backend:
 *   { isSuccess, statusCode, message, data, errors }
 */

// ─── Shared utilities ──────────────────────────────────────────────────────────

export {
  AUTH_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  AUTH_SESSION_KEY,
  DEVICE_ID_KEY,
  getToken,
  saveToken,
  getRefreshToken,
  saveRefreshToken,
  saveAuthTokens,
  clearAuthStorage,
  getDeviceIdentifier,
  getBrowserDeviceInfo,
} from "./tokenStorage";

import { getToken, getRefreshToken, saveAuthTokens, clearAuthStorage } from "./tokenStorage";
import { apiClient, getApiBaseUrl } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";

/** Low-level fetch helper. Returns the raw backend ApiResponse<T>. */
async function apiFetch<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown
): Promise<{ isSuccess: boolean; statusCode: number; message: string; data?: T; errors?: string[] }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // The backend always returns JSON with { isSuccess, statusCode, message, data?, errors? }
  const json = await res.json();
  if (json.isSuccess === false || !res.ok) {
    if (json.errors && Array.isArray(json.errors) && json.errors.length > 0) {
      const translatedErrors = json.errors.map((e: string) => translateBackendError(e)).filter(Boolean);
      json.message = `فشل التحقق من صحة البيانات؛ يرجى استيفاء الحقول المطلوبة: (${translatedErrors.join(" • ")})`;
    } else if (json.message) {
      json.message = translateBackendError(json.message);
    }
  }
  return json;
}

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface RegisterPayload {
  nationalNumber: string;
  dateOfBirth: string; // ISO date "YYYY-MM-DD"
  phoneNumber: string;
  email: string;
  password: string;
}

export interface RegisterResult {
  userId: string | null;
  nationalNumber: string;
  accountStatus: string;
}

export interface LoginPayload {
  nationalNumber: string;
  password: string;
  requestedRole: string;
  organizationId?: string;
  deviceIdentifier: string;
  deviceName?: string;
  operatingSystem?: string;
}

export interface ServiceCenterBranchDto {
  id: string;
  organizationId: string;
  organizationName: string;
  branchName: string;
  governorate: string;
  district: string;
  addressDetails?: string;
  phoneNumber?: string;
  isActive: boolean;
}

export interface LoginResult {
  userId: string;
  accessToken: string;
  expiration: string;
  refreshToken?: string;
  refreshTokenExpiration?: string;
  nationalNumber: string;
  fullName: string;
  accountStatus: string;
  requiresDeviceVerification: boolean;
  /** Populated from JWT claims after the backend validates the token */
  roles?: string[];
}

export interface GenerateTokenModel {
  token: string;
  expiration: string;
  refreshToken: string;
  refreshTokenExpiration: string;
}

export interface CitizenAccountStatusDto {
  personId: string;
  personFullName: string;
  nationalNumber: string;
  hasRegisteredAccount: boolean;
  userId?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  status?: "PendingActivation" | "Active" | "Suspended" | "Deactivated" | string;
  createdAt?: string | null;
  activatedAt?: string | null;
}

export interface RegisteredUserAccountDto {
  userId: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
  status: "PendingActivation" | "Active" | "Suspended" | "Deactivated" | string;
  createdAt: string;
  activatedAt?: string | null;
}

export interface VerifyOtpPayload {
  userId: string;
  code: string;
}

export interface VerifyDevicePayload {
  nationalNumber: string;
  deviceIdentifier: string;
  code: string;
}

export interface ForgotPasswordPayload {
  nationalNumber: string;
}

export interface VerifyResetPayload {
  nationalNumber: string;
  code: string;
}

export interface ResetPasswordPayload {
  nationalNumber: string;
  code: string;
  newPassword: string;
}

export interface RequestOtpPayload {
  nationalNumber: string;
  password: string;
}

export interface DeactivatePayload {
  nationalNumber: string;
  password: string;
  code: string;
}

export interface ReactivatePayload {
  nationalNumber: string;
  password: string;
  code: string;
}

// ─── API calls ─────────────────────────────────────────────────────────────────

/** POST /api/v1/Auth/register */
export async function apiRegister(payload: RegisterPayload) {
  return apiFetch<RegisterResult>("POST", "/api/v1/Auth/register", payload);
}

/** POST /api/v1/Auth/login */
export async function apiLogin(payload: LoginPayload) {
  return apiFetch<LoginResult>("POST", "/api/v1/Auth/login", payload);
}

/** POST /api/v1/Auth/verify-otp — confirms email OTP after register */
export async function apiVerifyOtp(payload: VerifyOtpPayload) {
  return apiFetch<void>("POST", "/api/v1/Auth/verify-otp", payload);
}

/** POST /api/v1/Auth/verify-device — confirms a new browser/device */
export async function apiVerifyDevice(payload: VerifyDevicePayload) {
  return apiFetch<LoginResult>("POST", "/api/v1/Auth/verify-device", payload);
}

/** POST /api/v1/Password/forgot-password */
export async function apiForgotPassword(payload: ForgotPasswordPayload) {
  return apiFetch<void>("POST", "/api/v1/Password/forgot-password", payload);
}

/** POST /api/v1/Password/verify-reset-code */
export async function apiVerifyResetCode(payload: VerifyResetPayload) {
  return apiFetch<void>("POST", "/api/v1/Password/verify-reset-code", payload);
}

/** POST /api/v1/Password/reset-password */
export async function apiResetPassword(payload: ResetPasswordPayload) {
  return apiFetch<void>("POST", "/api/v1/Password/reset-password", payload);
}

/** POST /api/v1/Profile/request-otp — resend OTP for deactivated accounts */
export async function apiRequestOtp(payload: RequestOtpPayload) {
  return apiFetch<void>("POST", "/api/v1/Profile/request-otp", payload);
}

/** POST /api/v1/Profile/deactivate-account */
export async function apiDeactivateAccount(payload: DeactivatePayload) {
  return apiFetch<void>("POST", "/api/v1/Profile/deactivate-account", payload);
}

/** POST /api/v1/Profile/reactivate-account */
export async function apiReactivateAccount(payload: ReactivatePayload) {
  return apiFetch<void>("POST", "/api/v1/Profile/reactivate-account", payload);
}

/**
 * POST /api/v1/Auth/refresh-token
 * Rotates the refresh token and returns a fresh JWT access token.
 */
export async function apiRefreshToken(): Promise<string | null> {
  return apiClient.refreshToken();
}

/**
 * GET /api/v1/users-management/citizen-status/{nationalNumber}
 * Retrieves citizen online account registration and activation status (Employee, Admin).
 */
export async function apiGetCitizenAccountStatus(nationalNumber: string) {
  return apiClient.get<CitizenAccountStatusDto>(
    `/api/v1/users-management/citizen-status/${encodeURIComponent(nationalNumber.trim())}`
  );
}

/**
 * POST /api/v1/users-management/activate-citizen
 * Staff-initiated manual activation of a registered citizen account.
 */
export async function apiActivateCitizenAccount(nationalNumber: string) {
  return apiClient.post<CitizenAccountStatusDto>(
    "/api/v1/users-management/activate-citizen",
    { nationalNumber: nationalNumber.trim() }
  );
}

/**
 * GET /api/v1/users-management/all-users
 * Retrieves all platform user accounts for SuperAdmin administration.
 */
export async function apiGetAllUserAccounts() {
  return apiClient.get<RegisteredUserAccountDto[]>("/api/v1/users-management/all-users");
}

/**
 * GET /api/v1/service-centers-lookup/organizations
 * Retrieves all active government organizations (accessible to all authenticated roles).
 */
export async function apiGetActiveOrganizations() {
  return apiClient.get<{ id: string; name: string }[]>(
    "/api/v1/service-centers-lookup/organizations"
  );
}

/**
 * GET /api/v1/service-centers-lookup?organizationId={id}
 * Retrieves all active service centers/branches for a specific organization (accessible to all authenticated roles).
 */
export async function apiGetActiveBranchesByOrganization(organizationId: string) {
  return apiClient.get<ServiceCenterBranchDto[]>(
    "/api/v1/service-centers-lookup",
    { organizationId: organizationId.trim() }
  );
}

/**
 * GET /api/v1/service-centers-lookup/{id}
 * Retrieves active organization and branch details for any authenticated user (Citizen, Employee, Admin, SuperAdmin).
 */
export async function apiGetActiveBranchById(branchId: string) {
  return apiClient.get<ServiceCenterBranchDto>(
    `/api/v1/service-centers-lookup/${encodeURIComponent(branchId.trim())}`
  );
}

/**
 * Decode a JWT payload safely (supports base64url and UTF-8 claims such as Arabic names).
 */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder("utf-8").decode(bytes);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Decode the roles claim from a JWT without a library.
 * Returns an empty array if the token is missing or malformed.
 */
export function decodeRolesFromToken(token: string): string[] {
  const payload = decodeJwtPayload(token);
  if (!payload) return [];
  const roleClaim =
    payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ||
    payload["role"] ||
    payload["roles"] ||
    payload["Role"];
  if (!roleClaim) return [];
  return Array.isArray(roleClaim) ? (roleClaim as string[]) : [String(roleClaim)];
}

/**
 * Decode the BranchId claim from a JWT without a library.
 * Returns null if the token is missing, malformed, or has no branch ID.
 */
export function decodeBranchIdFromToken(token: string): string | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const val = payload["BranchId"] || payload["branchId"] || payload["branch_id"];
  return typeof val === "string" && val.trim() ? val.trim() : null;
}

/**
 * Decode the OrganizationId claim from a JWT without a library.
 * Returns null if the token is missing, malformed, or has no organization ID.
 */
export function decodeOrganizationIdFromToken(token: string): string | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const val = payload["OrganizationId"] || payload["organizationId"] || payload["organization_id"];
  return typeof val === "string" && val.trim() ? val.trim() : null;
}

