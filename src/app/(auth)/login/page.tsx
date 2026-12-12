"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Shield,
  Lock,
  User,
  Building2,
  Car,
  Plane,
  HeartPulse,
  BadgeAlert,
  ArrowLeft,
  ChevronDown,
  X,
  ShieldCheck,
  Loader2,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { useAuth } from "@/context/AuthContext";
import type { AgencyType, RoleType } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import {
  apiLogin,
  apiVerifyDevice,
  apiGetActiveBranchById,
  saveAuthTokens,
  clearAuthStorage,
  updateLastActivity,
  getDeviceIdentifier,
  getBrowserDeviceInfo,
  decodeRolesFromToken,
  decodeBranchIdFromToken,
  decodeOrganizationIdFromToken,
  type LoginResult,
} from "@/lib/api/authService";
import { employeesService } from "@/lib/api/employeesService";
import { serviceRequestsService } from "@/lib/api/serviceRequestsService";
import {
  getOrganizationIdForAgency,
  resolveAgencyFromOrganization,
  getPortalPathForUser,
} from "@/lib/constants/portal-config";

// ─── Helpers ──────────────────────────────────────────────────────────────────

type ActiveRoleType = Exclude<RoleType, "NONE">;

/** Map frontend role type to backend role string expected by FluentValidation */
function toBackendRole(role: ActiveRoleType): string {
  if (role === "SUPER_ADMIN") return "SuperAdmin";
  if (role === "ADMIN") return "Admin";
  return "Employee";
}

function getJobTitleForRoleAndAgency(role: ActiveRoleType, agency: AgencyType): string {
  if (role === "SUPER_ADMIN") {
    return "مشرف عام المنظومة الوطنية (سوبر أدمن)";
  }
  if (role === "ADMIN") {
    switch (agency) {
      case "الجوازات":
        return "مدير عام فرع الهجرة والجوازات";
      case "الأحوال المدنية":
        return "مدير فرع الأحوال المدنية";
      case "المرور":
        return "مدير إدارة المرور";
      case "المستشفيات":
        return "مدير عام المستشفى";
      default:
        return "مدير الفرع";
    }
  }
  switch (agency) {
    case "الجوازات":
      return "موظف فحص واعتماد الجوازات";
    case "الأحوال المدنية":
      return "موظف كاونتر وتفعيل بيومتري حضوري";
    case "المرور":
      return "موظف الرخص والمخالفات";
    case "المستشفيات":
      return "مسؤول السجل الطبي والمواليد";
    default:
      return "موظف مختص";
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

type LoginStep = "credentials" | "device_otp";

export default function LoginPage() {
  const router = useRouter();
  const { updateSession } = useAuth();
  const { alert } = useNotification();

  // UI State
  const [role, setRole] = useState<ActiveRoleType>("SUPER_ADMIN");
  const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false);
  const [agency, setAgency] = useState<AgencyType>("وزارة الداخلية");
  const [isAgencyOverlayOpen, setIsAgencyOverlayOpen] = useState(false);

  // Step: "credentials" or "device_otp"
  const [step, setStep] = useState<LoginStep>("credentials");

  // Form fields — strictly empty by default (no unwanted auto-fill)
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  // Pending device verification data
  const [pendingCredentials, setPendingCredentials] = useState<{
    nationalNumber: string;
    password: string;
    role: ActiveRoleType;
    agency: AgencyType;
    organizationId?: string;
  } | null>(null);

  // Loading / error
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const roleConfig: Record<ActiveRoleType, { label: string; indicatorColor: string }> = {
    SUPER_ADMIN: { label: "سوبر أدمن", indicatorColor: "bg-[#052F31]" },
    ADMIN: { label: "أدمن", indicatorColor: "bg-[#0C4A4E]" },
    EMPLOYEE: { label: "موظف", indicatorColor: "bg-[#147A77]" },
  };

  const handleRoleSelect = (newRole: ActiveRoleType) => {
    setRole(newRole);
    setIsRoleMenuOpen(false);
    setErrorMessage("");
    // Keep identifier and password intact without auto-fill
    if (newRole === "SUPER_ADMIN") {
      setAgency("وزارة الداخلية");
    } else if (agency === "وزارة الداخلية") {
      setAgency("الأحوال المدنية");
    }
  };

  const handleAgencySelect = (selected: AgencyType) => {
    setAgency(selected);
    setIsAgencyOverlayOpen(false);
  };

  /** Complete the session after a successful authentication */
  const completeSession = async (
    result: LoginResult,
    expectedRole?: ActiveRoleType,
    expectedAgency?: AgencyType
  ) => {
    // Persist JWT and Refresh Token (and clear any stale refresh token if omitted)
    saveAuthTokens(result.accessToken, result.refreshToken, {
      clearMissingRefreshToken: true,
    });
    updateLastActivity();

    // Decode actual backend roles from token
    const backendRoles = decodeRolesFromToken(result.accessToken);
    const tokenIsSuperAdmin = backendRoles.some((r) => r.toLowerCase() === "superadmin");
    const tokenIsAdmin = backendRoles.some((r) => r.toLowerCase() === "admin");
    const tokenIsEmployee = backendRoles.some((r) => r.toLowerCase() === "employee");

    // ── STRICT ROLE CHECK ──────────────────────────────────────────────────────
    const selectedRole = expectedRole ?? role;
    const selectedAgency = expectedAgency ?? agency;

    if (selectedRole === "SUPER_ADMIN" && !tokenIsSuperAdmin) {
      clearAuthStorage();
      setErrorMessage("هذا الحساب ليس سوبر أدمن. يرجى اختيار الرتبة الصحيحة من القائمة.");
      return;
    }
    if (selectedRole === "ADMIN" && !tokenIsAdmin) {
      clearAuthStorage();
      setErrorMessage("هذا الحساب ليس أدمناً. يرجى اختيار الرتبة الصحيحة (موظف / سوبر أدمن).");
      return;
    }
    if (selectedRole === "EMPLOYEE" && !tokenIsEmployee) {
      clearAuthStorage();
      setErrorMessage("هذا الحساب ليس حساب موظف. يرجى اختيار الرتبة الصحيحة.");
      return;
    }

    const resolvedRole: RoleType = selectedRole;
    let resolvedAgency: AgencyType = "وزارة الداخلية";
    let actualOrgId = "";
    let actualOrgName = "";
    let actualBranchName = "";
    let actualBranchId = "";

    if (resolvedRole === "SUPER_ADMIN") {
      resolvedAgency = "وزارة الداخلية";
      actualBranchName = "المركز الوطني لتقنية المعلومات - ديوان الوزارة";
      actualBranchId = "22222222-bbbb-cccc-dddd-000000000001";
    } else {
      // ── 1. EXTRACT AUTHORITATIVE CLAIMS FROM JWT ─────────────────────────────
      actualBranchId = decodeBranchIdFromToken(result.accessToken) || "";
      actualOrgId = decodeOrganizationIdFromToken(result.accessToken) || "";

      // Fallback lookup if token came from an endpoint without BranchId claim
      if (!actualBranchId && resolvedRole === "ADMIN") {
        try {
          const empRes = await employeesService.getEmployees();
          if (empRes.isSuccess) {
            const loginNationalNumber = result.nationalNumber || identifier.trim();
            const myRecord = empRes.employees.find(
              (e) => e.nationalNumber === loginNationalNumber
            );
            actualBranchName = myRecord?.branchName || empRes.branchName || "";
            actualBranchId = myRecord?.branchId || empRes.branchId || "";
            actualOrgName = myRecord?.organizationName || empRes.organizationName || "";
          }
        } catch (e) {
          console.warn("[Login] Could not fetch admin branch record:", e);
        }
      } else if (!actualBranchId && resolvedRole === "EMPLOYEE") {
        try {
          const requestsRes = await serviceRequestsService.getBranchServiceRequests({ pageSize: 1 });
          const firstReq = requestsRes.items?.[0];
          if (firstReq) {
            actualBranchName = firstReq.branchName || "";
            actualBranchId = firstReq.branchId || "";
          }
        } catch (e) {
          console.warn("[Login] Could not fetch branch requests for employee:", e);
        }
      }

      // ── 2. FETCH LIVE BRANCH & ORGANIZATION FROM SERVICE-CENTERS-LOOKUP ──────
      if (actualBranchId) {
        try {
          const branchRes = await apiGetActiveBranchById(actualBranchId);
          if (branchRes.isSuccess && branchRes.data) {
            actualBranchName = branchRes.data.branchName || actualBranchName;
            actualOrgId = branchRes.data.organizationId || actualOrgId;
            actualOrgName = branchRes.data.organizationName || actualOrgName;
          }
        } catch (e) {
          console.warn("[Login] Could not fetch active branch details:", e);
        }
      }

      // ── 3. STRICT ORGANIZATION & AGENCY VERIFICATION ─────────────────────────
      const detectedAgency = resolveAgencyFromOrganization(actualOrgId, actualOrgName);
      const expectedOrgId = getOrganizationIdForAgency(selectedAgency);

      const orgIdMismatch =
        Boolean(expectedOrgId) &&
        Boolean(actualOrgId) &&
        actualOrgId.toLowerCase() !== expectedOrgId!.toLowerCase();

      if (!actualBranchId || !detectedAgency || detectedAgency !== selectedAgency || orgIdMismatch) {
        clearAuthStorage();
        setErrorMessage(
          detectedAgency
            ? `تم رفض الوصول: هذا الحساب تابع لجهة «${detectedAgency}» ولا يملك صلاحية الدخول إلى بوابة «${selectedAgency}».`
            : "تم رفض الوصول: تعذّر التحقق من انتماء هذا الحساب للجهة الحكومية المختارة."
        );
        return;
      }

      resolvedAgency = detectedAgency;
    }

    const actualJobTitle = getJobTitleForRoleAndAgency(selectedRole, resolvedAgency);

    // Update AuthContext session with verified live data
    updateSession({
      fullName: result.fullName || result.nationalNumber,
      nationalNumber: result.nationalNumber,
      role: resolvedRole,
      agency: resolvedAgency,
      organizationId: actualOrgId,
      branchName: actualBranchName,
      branchId: actualBranchId,
      jobTitle: actualJobTitle,
      loginSource: "login_page",
    });

    setPendingCredentials(null);
    const targetUrl = getPortalPathForUser(resolvedRole, resolvedAgency);
    router.replace(targetUrl);
  };

  // ── Step 1: Login with credentials ──────────────────────────────────────────

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    // Fallback to DOM input values in case browser autofill or password manager filled inputs directly
    const form = e.currentTarget;
    const elements = form.elements as HTMLFormControlsCollection;
    const nationalNumberInput = elements.namedItem("nationalNumber") as HTMLInputElement | null;
    const passwordInput = elements.namedItem("password") as HTMLInputElement | null;

    const currentIdentifier = identifier.trim() || nationalNumberInput?.value.trim() || "";
    const currentPassword = password.trim() || passwordInput?.value.trim() || "";

    if (!currentIdentifier) {
      setErrorMessage("يرجى إدخال رقم الهوية الوطنية");
      return;
    }
    if (!currentPassword) {
      setErrorMessage("يرجى إدخال كلمة المرور");
      return;
    }

    if (currentIdentifier !== identifier) setIdentifier(currentIdentifier);
    if (currentPassword !== password) setPassword(currentPassword);

    setIsLoading(true);
    try {
      const deviceId = getDeviceIdentifier();
      const { deviceName, operatingSystem } = getBrowserDeviceInfo();
      const requestedBackendRole = toBackendRole(role);
      const organizationId =
        requestedBackendRole === "SuperAdmin"
          ? undefined
          : getOrganizationIdForAgency(agency);

      const res = await apiLogin({
        nationalNumber: currentIdentifier,
        password: currentPassword,
        requestedRole: requestedBackendRole,
        organizationId,
        deviceIdentifier: deviceId,
        deviceName,
        operatingSystem,
      });

      if (!res.isSuccess) {
        // Ensure ALL backend messages and validation errors are translated to formal Arabic
        const rawMessage = res.message ?? "";
        const translatedErrors = (res.errors ?? [])
          .map((item) => translateBackendError(item))
          .filter(Boolean);

        if (rawMessage.includes("not affiliated with the selected organization")) {
          setErrorMessage(
            `تم رفض الوصول: هذا الحساب غير تابع لجهة «${agency}». يرجى اختيار الجهة الصحيحة.`
          );
          return;
        }

        const translatedBase = rawMessage
          ? translateBackendError(rawMessage)
          : "فشل تسجيل الدخول. تحقق من بياناتك.";

        if (
          translatedErrors.length > 0 &&
          !translatedBase.includes(translatedErrors[0])
        ) {
          setErrorMessage(`${translatedBase} (${translatedErrors.join(" • ")})`);
        } else {
          setErrorMessage(translatedBase);
        }
        return;
      }

      const loginData = res.data!;

      // Case A: trusted device → direct login
      if (!loginData.requiresDeviceVerification) {
        await completeSession(loginData, role, agency);
        return;
      }

      // Case B: new device → show OTP step
      setPendingCredentials({
        nationalNumber: currentIdentifier,
        password: currentPassword,
        role,
        agency,
        organizationId,
      });
      setStep("device_otp");
      setSuccessMessage(
        "جهاز جديد! تم إرسال رمز التحقق إلى بريدك الإلكتروني المسجّل. أدخله أدناه خلال 5 دقائق."
      );
    } catch (err) {
      setErrorMessage("تعذّر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت أو توفر الخدمة.");
      console.error("[Login]", err);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step 2: Verify device OTP ────────────────────────────────────────────────

  const handleDeviceVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!otpCode.trim() || otpCode.length < 6) {
      setErrorMessage("أدخل الرمز المكوّن من 6 أرقام.");
      return;
    }

    setIsLoading(true);
    try {
      const deviceId = getDeviceIdentifier();
      const targetNationalNumber = pendingCredentials?.nationalNumber || identifier.trim();
      const res = await apiVerifyDevice({
        nationalNumber: targetNationalNumber,
        deviceIdentifier: deviceId,
        code: otpCode.trim(),
      });

      if (!res.isSuccess || !res.data) {
        const translatedErrors = (res.errors ?? [])
          .map((item) => translateBackendError(item))
          .filter(Boolean);
        const translatedBase = res.message
          ? translateBackendError(res.message)
          : "رمز التحقق غير صحيح أو منتهي الصلاحية.";

        if (
          translatedErrors.length > 0 &&
          !translatedBase.includes(translatedErrors[0])
        ) {
          setErrorMessage(`${translatedBase} (${translatedErrors.join(" • ")})`);
        } else {
          setErrorMessage(translatedBase);
        }
        return;
      }

      // Device is now trusted in the backend. Re-authenticate silently via /Auth/login
      // so we obtain a complete JWT carrying OrganizationId, BranchId, exact Role, and RefreshToken.
      let finalResult = res.data;
      const activeRole = pendingCredentials?.role ?? role;
      const activeAgency = pendingCredentials?.agency ?? agency;

      if (pendingCredentials) {
        try {
          const { deviceName, operatingSystem } = getBrowserDeviceInfo();
          const freshLogin = await apiLogin({
            nationalNumber: pendingCredentials.nationalNumber,
            password: pendingCredentials.password,
            requestedRole: toBackendRole(activeRole),
            organizationId: pendingCredentials.organizationId,
            deviceIdentifier: deviceId,
            deviceName,
            operatingSystem,
          });
          if (freshLogin.isSuccess && freshLogin.data && !freshLogin.data.requiresDeviceVerification) {
            finalResult = freshLogin.data;
          }
        } catch (err) {
          console.warn("[VerifyDevice] Silent re-login failed, falling back to verify result:", err);
        }
      }

      await completeSession(finalResult, activeRole, activeAgency);
    } catch (err) {
      setErrorMessage("تعذّر التحقق من الرمز. حاول مرة أخرى.");
      console.error("[VerifyDevice]", err);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="bg-[#FBFBF8] min-h-screen flex flex-col items-center justify-center font-sans text-[#163D42] p-4 md:p-10 relative overflow-x-hidden">
      {/* Background Decorative Gradient Blobs */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden flex justify-center items-center opacity-40">
        <div className="absolute w-[800px] h-[800px] bg-[#0C4A4E]/5 rounded-full blur-3xl -top-1/4 -right-1/4"></div>
        <div className="absolute w-[600px] h-[600px] bg-[#147A77]/5 rounded-full blur-3xl bottom-0 -left-1/4"></div>
      </div>

      {/* Role Selector — top left corner */}
      {step === "credentials" && (
        <div className="absolute top-6 left-6 z-20">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsRoleMenuOpen(!isRoleMenuOpen)}
              className="bg-white border border-[#E7EEEB] rounded-full py-2 px-4 flex items-center gap-2 shadow-xs hover:bg-[#F1F6F4] transition-colors cursor-pointer"
            >
              <div className={`w-3 h-3 rounded-full ${roleConfig[role].indicatorColor}`}></div>
              <span className="text-sm font-medium text-[#163D42]">{roleConfig[role].label}</span>
              <ChevronDown className="w-4 h-4 text-[#6D898A]" />
            </button>

            {isRoleMenuOpen && (
              <div className="absolute top-full mt-2 left-0 w-44 bg-white border border-[#E7EEEB] rounded-xl shadow-lg overflow-hidden py-1 z-30 animate-in fade-in slide-in-from-top-2">
                <button
                  type="button"
                  onClick={() => handleRoleSelect("SUPER_ADMIN")}
                  className="w-full text-right px-4 py-2.5 hover:bg-[#F1F6F4] text-sm text-[#163D42] flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="w-2.5 h-2.5 rounded-full bg-[#052F31]"></div>
                  <span>سوبر أدمن</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSelect("ADMIN")}
                  className="w-full text-right px-4 py-2.5 hover:bg-[#F1F6F4] text-sm text-[#163D42] flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="w-2.5 h-2.5 rounded-full bg-[#0C4A4E]"></div>
                  <span>أدمن</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSelect("EMPLOYEE")}
                  className="w-full text-right px-4 py-2.5 hover:bg-[#F1F6F4] text-sm text-[#163D42] flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="w-2.5 h-2.5 rounded-full bg-[#147A77]"></div>
                  <span>موظف</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Login Card */}
      <main className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#E7EEEB] overflow-hidden z-10 relative">
        {/* Accent top stripe */}
        <div className="h-2 w-full bg-[#0C4A4E]"></div>

        <div className="p-8">
          {/* Header */}
          <div className="flex flex-col items-center mb-8">
            <HwyatiLogo size={64} showText={false} className="mb-4" />
            <h1 className="text-2xl font-bold text-[#0C4A4E] text-center tracking-tight font-arabic">
              Hawiyati
            </h1>
            <p className="text-sm text-[#456A6D] text-center mt-1">
              {step === "credentials"
                ? "بوابة تسجيل الدخول الموحدة"
                : "التحقق من الجهاز الجديد"}
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-[#FFF0E7] border border-[#FACDC0] text-xs text-[#B76648]">
              {errorMessage}
            </div>
          )}

          {/* Success Banner */}
          {successMessage && (
            <div className="mb-4 p-3 rounded-lg bg-[#E5F7EE] border border-[#A8E2C7] text-xs text-[#126B58] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#126B58]" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* ── STEP 1: Credentials Form ── */}
          {step === "credentials" && (
            <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-4">
              {/* Agency Selector */}
              {role === "SUPER_ADMIN" ? (
                <div>
                  <label className="block text-sm font-medium text-[#163D42] mb-1.5">
                    الجهة الحكومية
                  </label>
                  <div className="w-full bg-[#F1F6F4] border border-[#E7EEEB] rounded-xl py-3 px-4 flex items-center gap-2.5 text-[#163D42]">
                    <Shield className="w-5 h-5 text-[#0C4A4E]" />
                    <span className="text-sm font-semibold">وزارة الداخلية (نظام شامل)</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-[#163D42] mb-1.5">
                    الجهة الحكومية
                  </label>
                  <div
                    onClick={() => setIsAgencyOverlayOpen(true)}
                    className="relative cursor-pointer group"
                  >
                    <input
                      readOnly
                      type="text"
                      value={agency}
                      placeholder="اختر الجهة"
                      className="w-full bg-[#F1F6F4] border border-[#E7EEEB] rounded-xl py-3 px-4 pe-12 ps-10 focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm text-[#163D42] cursor-pointer group-hover:border-[#147A77]"
                    />
                    <Building2 className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A]" />
                    <ChevronDown className="w-4 h-4 absolute start-4 top-1/2 -translate-y-1/2 text-[#6D898A]" />
                  </div>
                </div>
              )}

              {/* National Number */}
              <div>
                <label htmlFor="nationalNumber" className="block text-sm font-medium text-[#163D42] mb-1.5">
                  رقم الهوية الوطنية
                </label>
                <div className="relative">
                  <input
                    id="nationalNumber"
                    name="nationalNumber"
                    type="text"
                    required
                    autoComplete="off"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="أدخل رقم الهوية"
                    className="w-full bg-[#F1F6F4] border border-[#E7EEEB] rounded-xl py-3 px-4 pe-12 focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm text-[#163D42] placeholder-[#6D898A]/60"
                  />
                  <User className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A] pointer-events-none" />
                </div>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#163D42] mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#F1F6F4] border border-[#E7EEEB] rounded-xl py-3 ps-4 pe-20 focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm text-[#163D42] placeholder-[#6D898A]/60"
                  />
                  <div className="absolute end-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      aria-pressed={showPassword}
                      title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      className="p-1 rounded-lg text-[#6D898A] hover:text-[#0C4A4E] hover:bg-[#E7EEEB]/70 focus:outline-none focus:ring-2 focus:ring-[#178A86]/40 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <span className="h-4 w-px bg-[#D7E3DF]" aria-hidden="true" />
                    <Lock className="w-5 h-5 text-[#6D898A] pointer-events-none" aria-hidden="true" />
                  </div>
                </div>
                <div className="flex justify-end mt-1.5">
                  <a
                    href="#"
                    onClick={async (e) => {
                      e.preventDefault();
                      await alert({
                        title: "إرشادات استعادة كلمة المرور",
                        message: "لأسباب تتعلق بالسياسات الأمنية للرقابة المركزية، يرجى مراجعة المشرف الإداري في قطاعك أو مسؤول النظام المركزي لتحديث بيانات المرور.",
                        type: "info",
                        confirmText: "حسناً، فهمت",
                      });
                    }}
                    className="text-xs text-[#147A77] hover:text-[#0C4A4E] transition-colors"
                  >
                    نسيت كلمة المرور؟
                  </a>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#0C4A4E] text-white rounded-xl py-3.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#052F31] transition-all active:scale-[0.98] mt-6 shadow-sm cursor-pointer disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <>
                    <span>تسجيل الدخول</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ── STEP 2: Device OTP Verification ── */}
          {step === "device_otp" && (
            <form onSubmit={handleDeviceVerify} autoComplete="off" className="space-y-5">
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E6F1EE] text-[#0C4A4E] mx-auto flex items-center justify-center mb-3">
                  <KeyRound className="w-7 h-7" />
                </div>
                <p className="text-xs text-[#456A6D] leading-relaxed">
                  تم اكتشاف جهاز جديد. أدخل الرمز المُرسل إلى بريدك الإلكتروني المسجّل.
                </p>
              </div>

              {/* OTP input */}
              <div>
                <label className="block text-sm font-medium text-[#163D42] mb-1.5">
                  رمز التحقق (6 أرقام)
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  autoComplete="off"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full bg-[#F1F6F4] border border-[#E7EEEB] rounded-xl py-3 px-4 text-center text-2xl font-mono tracking-widest focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-[#163D42]"
                />
                {/* Dev Helper (disabled temporarily: /api/Test/latest-otp is not exposed on the cloud backend) */}
              </div>

              <button
                type="submit"
                disabled={isLoading || otpCode.length < 6}
                className="w-full bg-[#0C4A4E] text-white rounded-xl py-3.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#052F31] transition-all active:scale-[0.98] shadow-sm cursor-pointer disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد الجهاز والدخول</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setOtpCode("");
                  setPendingCredentials(null);
                  setErrorMessage("");
                  setSuccessMessage("");
                  clearAuthStorage();
                }}
                className="w-full text-xs text-[#6D898A] hover:text-[#0C4A4E] transition-colors py-2"
              >
                العودة لتسجيل الدخول
              </button>
            </form>
          )}
        </div>

        {/* Security Notice Footer */}
        <div className="bg-[#F1F6F4] py-4 px-8 border-t border-[#E7EEEB] flex items-center justify-center gap-2 text-xs text-[#456A6D]">
          <ShieldCheck className="w-4 h-4 text-[#126B58] shrink-0" />
          <p className="text-center">هذه البوابة تخضع لإشراف ورقابة الجهات الحكومية المختصة.</p>
        </div>
      </main>

      {/* Agency Selection Overlay */}
      {isAgencyOverlayOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 glassmorphism-overlay animate-in fade-in duration-200">
          <div className="glass-panel rounded-2xl w-full max-w-2xl p-8 relative shadow-2xl animate-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setIsAgencyOverlayOpen(false)}
              className="absolute top-5 left-5 text-[#6D898A] hover:text-[#163D42] p-1.5 rounded-full hover:bg-[#F1F6F4] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-[#0C4A4E] mb-2 font-arabic">اختيار الجهة الحكومية</h2>
              <p className="text-sm text-[#456A6D]">
                الرجاء اختيار الجهة التابع لها للمتابعة في النظام
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {(
                [
                  { key: "المرور", icon: <Car className="w-7 h-7" />, color: "bg-[#FFF3D8] text-[#9A762D]" },
                  { key: "الجوازات", icon: <Plane className="w-7 h-7" />, color: "bg-[#E6F1EE] text-[#147A77]" },
                  { key: "الأحوال المدنية", icon: <BadgeAlert className="w-7 h-7" />, color: "bg-[#E6F1EE] text-[#0C4A4E]" },
                  { key: "المستشفيات", icon: <HeartPulse className="w-7 h-7" />, color: "bg-[#EAF4FB] text-[#437CA4]" },
                ] as const
              ).map(({ key, icon, color }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleAgencySelect(key as AgencyType)}
                  className="agency-card glass-panel rounded-xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#178A86]"
                >
                  <div
                    className={`w-14 h-14 rounded-2xl ${color} flex items-center justify-center group-hover:scale-110 transition-transform`}
                  >
                    {icon}
                  </div>
                  <span className="text-base font-bold text-[#163D42]">{key}</span>
                </button>
              ))}
            </div>

            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setIsAgencyOverlayOpen(false)}
                className="text-xs text-[#456A6D] hover:text-[#0C4A4E] transition-colors py-2 px-5 rounded-full border border-transparent hover:border-[#E7EEEB] cursor-pointer"
              >
                إلغاء والعودة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
