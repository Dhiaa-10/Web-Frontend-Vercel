"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  Sun,
  Moon,
  Sparkles,
  Fingerprint,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { BentoCard, StaggerGrid, StaggerItem } from "@/components/motion";
import { useAuth } from "@/context/AuthContext";
import type { AgencyType, RoleType } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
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

const EASE_V22 = [0.22, 1, 0.36, 1] as const;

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

const AGENCY_ITEMS: ReadonlyArray<{
  key: Exclude<AgencyType, "وزارة الداخلية">;
  subtitle: string;
  icon: React.ReactNode;
  badgeClass: string;
}> = [
  {
    key: "الأحوال المدنية",
    subtitle: "الهوية الوطنية والسجل المدني والوثائق",
    icon: <BadgeAlert className="w-6 h-6" />,
    badgeClass:
      "bg-[#E6F1EE] text-[#0C4A4E] border-[#BFE5DF] dark:bg-[#147A77]/25 dark:text-[#BFE5DF] dark:border-[#BFE5DF]/20",
  },
  {
    key: "الجوازات",
    subtitle: "الهجرة والجوازات وتدقيق وثائق السفر",
    icon: <Plane className="w-6 h-6" />,
    badgeClass:
      "bg-[#E6F1EE] text-[#147A77] border-[#BFE5DF] dark:bg-[#178A86]/25 dark:text-[#BFE5DF] dark:border-[#BFE5DF]/20",
  },
  {
    key: "المرور",
    subtitle: "رخص القيادة والمركبات والمخالفات المرورية",
    icon: <Car className="w-6 h-6" />,
    badgeClass:
      "bg-[#FFF3D8] text-[#9A762D] border-[#FCE1A8] dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
  },
  {
    key: "المستشفيات",
    subtitle: "بلاغات الولادة والوفاة والسجل الصحي",
    icon: <HeartPulse className="w-6 h-6" />,
    badgeClass:
      "bg-[#EAF4FB] text-[#437CA4] border-[#BCE0F7] dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25",
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

type LoginStep = "credentials" | "device_otp";

export default function LoginPage() {
  const router = useRouter();
  const { updateSession } = useAuth();
  const { theme, toggleTheme } = useSettings();
  const { alert } = useNotification();
  const prefersReduced = useReducedMotion();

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

  // Close overlays cleanly with Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsRoleMenuOpen(false);
        setIsAgencyOverlayOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const roleConfig: Record<
    ActiveRoleType,
    { label: string; shortDesc: string; indicatorColor: string }
  > = {
    SUPER_ADMIN: {
      label: "سوبر أدمن",
      shortDesc: "القيادة المركزية وإدارة المنظومة الوطنية",
      indicatorColor: "bg-[#F97316]",
    },
    ADMIN: {
      label: "أدمن",
      shortDesc: "إدارة الفرع والرقابة على الموظفين والطلبات",
      indicatorColor: "bg-[#147A77]",
    },
    EMPLOYEE: {
      label: "موظف",
      shortDesc: "معالجة الطلبات وإصدار واعتماد الوثائق",
      indicatorColor: "bg-[#BFE5DF]",
    },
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
    <div className="v22-canvas min-h-screen flex flex-col items-center justify-center font-arabic p-4 sm:p-6 md:p-10 relative overflow-x-hidden">
      {/* Top Floating Bar: System Badge + Theme Toggle + Role Selector */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-5 z-20">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/75 dark:bg-[#052F31]/80 backdrop-blur-md border border-[#E7EEEB] dark:border-[#BFE5DF]/18 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-bold text-[#163D42] dark:text-[#F1F6F4]">
            بوابة هويتي الموحدة
          </span>
          <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#0C4A4E] dark:text-[#BFE5DF]">
            آمن ومشفّر
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
            className="v22-pill-btn !p-2.5"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 text-[#0C4A4E]" />
            )}
          </button>

          {/* Role Quick-Switcher Dropdown */}
          {step === "credentials" && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRoleMenuOpen((prev) => !prev)}
                className="v22-pill-btn !py-2 !px-4"
                aria-expanded={isRoleMenuOpen}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${roleConfig[role].indicatorColor}`} />
                <span className="text-xs sm:text-sm font-semibold">{roleConfig[role].label}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#6D898A] dark:text-[#BFE5DF]/70 transition-transform duration-200 ${
                    isRoleMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {isRoleMenuOpen && (
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    className="absolute top-full mt-2 left-0 w-48 v22-glass-card !rounded-2xl shadow-xl overflow-hidden py-1.5 z-30 bg-white/95 dark:bg-[#052F31]/95"
                  >
                    {(["SUPER_ADMIN", "ADMIN", "EMPLOYEE"] as const).map((rKey) => {
                      const active = role === rKey;
                      return (
                        <button
                          key={rKey}
                          type="button"
                          onClick={() => handleRoleSelect(rKey)}
                          className={`w-full text-right px-4 py-2.5 text-sm flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                            active
                              ? "bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#052F31] dark:text-white font-bold"
                              : "text-[#163D42] dark:text-[#F1F6F4] hover:bg-[#F1F6F4] dark:hover:bg-[#07383B]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${roleConfig[rKey].indicatorColor}`}
                            />
                            <span>{roleConfig[rKey].label}</span>
                          </span>
                          {active && <CheckCircle2 className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF]" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Main Split Bento Glassmorphic Shell */}
      <main className="w-full max-w-5xl z-10 relative">
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Deep Dark-Teal Luxury Branding Showcase Panel */}
          <StaggerItem className="hidden lg:block lg:col-span-5">
            <BentoCard
              variant="hero"
              className="h-full rounded-3xl p-8 flex flex-col justify-between gap-6"
            >
              {/* Brand Emblem */}
              <div>
                <div className="flex items-center gap-3.5 mb-6">
                  <HwyatiLogo size={54} showText={false} />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-extrabold text-white tracking-tight">
                        منظومة هويتي
                      </h2>
                      <span className="v22-coral-chip !text-[10px] !py-0.5 !px-2">
                        <Sparkles className="w-3 h-3" />
                        <span>V22</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#BFE5DF]/85 font-latin font-medium mt-0.5">
                      Hawiyati Unified Sovereign Portal
                    </p>
                  </div>
                </div>

                <h3 className="text-2xl font-black text-white leading-snug">
                  بوابة الدخول الموحّدة للقطاعات الحكومية
                </h3>
                <p className="text-xs text-[#BFE5DF]/80 leading-relaxed mt-2.5">
                  وصول موثّق ومراقب مركزياً لإدارة الهويات، السجل المدني، الجوازات، المرور، والسجلات الصحية.
                </p>
              </div>

              {/* Dynamic Selected Context Card */}
              <div className="space-y-3">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${role}-${agency}`}
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_V22 }}
                    className="rounded-2xl bg-white/8 border border-[#BFE5DF]/18 p-4 backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-semibold text-[#BFE5DF]/75">
                        الجلسة المحددة حالياً
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#BFE5DF]/15 text-[#BFE5DF] border border-[#BFE5DF]/20">
                        <span className={`w-1.5 h-1.5 rounded-full ${roleConfig[role].indicatorColor}`} />
                        {roleConfig[role].label}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{agency}</p>
                    <p className="text-[11px] text-[#BFE5DF]/75 mt-1 leading-relaxed">
                      {roleConfig[role].shortDesc}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/6 border border-[#BFE5DF]/12 p-3">
                    <Fingerprint className="w-4 h-4 text-[#BFE5DF] mb-1.5" />
                    <p className="text-[11px] font-bold text-white">تحقق الأجهزة</p>
                    <p className="text-[10px] text-[#BFE5DF]/70 mt-0.5">رمز OTP للأجهزة الجديدة</p>
                  </div>
                  <div className="rounded-2xl bg-white/6 border border-[#BFE5DF]/12 p-3">
                    <Shield className="w-4 h-4 text-[#FF6B35] mb-1.5" />
                    <p className="text-[11px] font-bold text-white">حماية الصلاحيات</p>
                    <p className="text-[10px] text-[#BFE5DF]/70 mt-0.5">تطابق الرتبة والجهة</p>
                  </div>
                </div>
              </div>

              {/* Hero Footer */}
              <div className="pt-4 border-t border-[#BFE5DF]/14 flex items-center gap-2 text-[11px] text-[#BFE5DF]/80">
                <ShieldCheck className="w-4 h-4 text-[#BFE5DF] shrink-0" />
                <span>الجمهورية اليمنية • مركز الرقابة والتوثيق الوطني</span>
              </div>
            </BentoCard>
          </StaggerItem>

          {/* Frosted Glass Sign-In Bento Card */}
          <StaggerItem className="lg:col-span-7">
            <BentoCard
              variant="glass"
              className="h-full rounded-3xl overflow-hidden flex flex-col justify-between"
            >
              {/* Subtle top accent gradient */}
              <div className="h-1.5 w-full bg-gradient-to-l from-[#052F31] via-[#147A77] to-[#F97316]" />

              <div className="p-6 sm:p-8 md:p-10 flex-1 flex flex-col justify-center">
                {/* Header */}
                <div className="flex flex-col items-center text-center mb-6">
                  <div className="lg:hidden mb-3.5">
                    <HwyatiLogo size={58} showText={false} />
                  </div>
                  <h1 className="text-2xl sm:text-[1.65rem] font-black text-[#0C4A4E] dark:text-[#F1F6F4] tracking-tight font-latin">
                    Hawiyati
                  </h1>
                  <p className="text-sm text-[#456A6D] dark:text-[#BFE5DF]/80 mt-1 font-medium">
                    {step === "credentials"
                      ? "بوابة تسجيل الدخول الموحدة"
                      : "التحقق من الجهاز الجديد"}
                  </p>
                </div>

                {/* Inline Animated Role Segmented Switcher (Credentials step) */}
                {step === "credentials" && (
                  <div
                    role="tablist"
                    aria-label="اختيار الرتبة الوظيفية"
                    className="v22-glass-subtle p-1.5 rounded-2xl grid grid-cols-3 gap-1.5 mb-5"
                  >
                    {(["SUPER_ADMIN", "ADMIN", "EMPLOYEE"] as const).map((rKey) => {
                      const active = role === rKey;
                      return (
                        <button
                          key={rKey}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => handleRoleSelect(rKey)}
                          className={`relative py-2 px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer z-10 ${
                            active
                              ? "text-white"
                              : "text-[#456A6D] dark:text-[#BFE5DF]/80 hover:text-[#052F31] dark:hover:text-white"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="loginRolePill"
                              transition={{ type: "spring", stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-xl bg-gradient-to-l from-[#0C4A4E] to-[#147A77] shadow-sm -z-10"
                            />
                          )}
                          <span className="inline-flex items-center justify-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                active ? "bg-[#FF6B35]" : roleConfig[rKey].indicatorColor
                              }`}
                            />
                            <span>{roleConfig[rKey].label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Animated Error / Success Banners */}
                <AnimatePresence mode="sync">
                  {errorMessage && (
                    <motion.div
                      key="error-banner"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mb-4 p-3.5 rounded-2xl bg-[#FFF0E7] dark:bg-rose-950/45 border border-[#FACDC0] dark:border-rose-700/50 text-xs font-medium text-[#B76648] dark:text-rose-200 leading-relaxed"
                    >
                      {errorMessage}
                    </motion.div>
                  )}

                  {successMessage && (
                    <motion.div
                      key="success-banner"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mb-4 p-3.5 rounded-2xl bg-[#E5F7EE] dark:bg-[#126B58]/30 border border-[#A8E2C7] dark:border-[#126B58]/70 text-xs font-medium text-[#126B58] dark:text-[#BFE5DF] flex items-start gap-2 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#126B58] dark:text-[#BFE5DF]" />
                      <span>{successMessage}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence mode="wait">
                  {/* ── STEP 1: Credentials Form ── */}
                  {step === "credentials" && (
                    <motion.form
                      key="credentials-form"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: EASE_V22 }}
                      onSubmit={handleLoginSubmit}
                      autoComplete="off"
                      className="space-y-4"
                    >
                      {/* Agency Selector */}
                      {role === "SUPER_ADMIN" ? (
                        <div>
                          <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] mb-1.5">
                            الجهة الحكومية
                          </label>
                          <div className="w-full bg-[#F1F6F4]/90 dark:bg-[#07383B]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/18 rounded-2xl py-3 px-4 flex items-center justify-between gap-2.5 text-[#163D42] dark:text-[#F1F6F4]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#E6F1EE] dark:bg-[#0C4A4E] flex items-center justify-center">
                                <Shield className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF]" />
                              </div>
                              <span className="text-sm font-bold">وزارة الداخلية (نظام شامل)</span>
                            </div>
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#147A77] dark:text-[#BFE5DF]">
                              إشراف عام
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] mb-1.5">
                            الجهة الحكومية
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsAgencyOverlayOpen(true)}
                            className="w-full relative cursor-pointer group text-right bg-[#F1F6F4]/90 dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-2xl py-3 px-4 pe-12 ps-10 focus:outline-none focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] hover:border-[#147A77] dark:hover:border-[#BFE5DF]/40 flex items-center"
                          >
                            <span className="truncate">{agency || "اختر الجهة"}</span>
                            <Building2 className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#BFE5DF]/70 pointer-events-none" />
                            <ChevronDown className="w-4 h-4 absolute start-4 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#BFE5DF]/70 pointer-events-none group-hover:translate-y-[-40%] transition-transform" />
                          </button>
                        </div>
                      )}

                      {/* National Number */}
                      <div>
                        <label
                          htmlFor="nationalNumber"
                          className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] mb-1.5"
                        >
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
                            className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-2xl py-3 px-4 pe-12 focus:outline-none focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm text-[#163D42] dark:text-[#F1F6F4] placeholder-[#6D898A]/65 dark:placeholder-[#93B4B1]/60"
                          />
                          <User className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#BFE5DF]/70 pointer-events-none" />
                        </div>
                      </div>

                      {/* Password */}
                      <div>
                        <label
                          htmlFor="password"
                          className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] mb-1.5"
                        >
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
                            className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/20 rounded-2xl py-3 ps-4 pe-20 focus:outline-none focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-sm text-[#163D42] dark:text-[#F1F6F4] placeholder-[#6D898A]/65 dark:placeholder-[#93B4B1]/60"
                          />
                          <div className="absolute end-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                              aria-pressed={showPassword}
                              title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                              className="p-1 rounded-lg text-[#6D898A] dark:text-[#BFE5DF]/80 hover:text-[#0C4A4E] dark:hover:text-white hover:bg-[#E7EEEB]/70 dark:hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#178A86]/40 transition-colors cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <span
                              className="h-4 w-px bg-[#D7E3DF] dark:bg-[#BFE5DF]/20"
                              aria-hidden="true"
                            />
                            <Lock
                              className="w-5 h-5 text-[#6D898A] dark:text-[#BFE5DF]/70 pointer-events-none"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end mt-2">
                          <a
                            href="#"
                            onClick={async (e) => {
                              e.preventDefault();
                              await alert({
                                title: "إرشادات استعادة كلمة المرور",
                                message:
                                  "لأسباب تتعلق بالسياسات الأمنية للرقابة المركزية، يرجى مراجعة المشرف الإداري في قطاعك أو مسؤول النظام المركزي لتحديث بيانات المرور.",
                                type: "info",
                                confirmText: "حسناً، فهمت",
                              });
                            }}
                            className="text-xs font-medium text-[#147A77] dark:text-[#BFE5DF] hover:text-[#0C4A4E] dark:hover:text-white transition-colors"
                          >
                            نسيت كلمة المرور؟
                          </a>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="v22-coral-btn w-full !py-3.5 !px-6 !text-sm mt-3"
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
                    </motion.form>
                  )}

                  {/* ── STEP 2: Device OTP Verification ── */}
                  {step === "device_otp" && (
                    <motion.form
                      key="device-otp-form"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.26, ease: EASE_V22 }}
                      onSubmit={handleDeviceVerify}
                      autoComplete="off"
                      className="space-y-5"
                    >
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-2xl bg-[#E6F1EE] dark:bg-[#0C4A4E] border border-[#BFE5DF] dark:border-[#BFE5DF]/25 text-[#0C4A4E] dark:text-[#BFE5DF] mx-auto flex items-center justify-center mb-3 shadow-xs">
                          <KeyRound className="w-7 h-7" />
                        </div>
                        <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#BFE5DF]/80 leading-relaxed max-w-sm mx-auto">
                          تم اكتشاف جهاز جديد. أدخل الرمز المُرسل إلى بريدك الإلكتروني المسجّل.
                        </p>
                      </div>

                      {/* OTP input */}
                      <div>
                        <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F1F6F4] mb-1.5">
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
                          className="w-full bg-[#F1F6F4] dark:bg-[#07383B] border border-[#E7EEEB] dark:border-[#BFE5DF]/25 rounded-2xl py-3.5 px-4 text-center text-2xl font-mono font-bold tracking-[0.45em] focus:outline-none focus:border-[#178A86] focus:ring-2 focus:ring-[#178A86]/20 transition-all text-[#163D42] dark:text-[#F1F6F4]"
                        />
                        {/* Dev Helper (disabled temporarily: /api/Test/latest-otp is not exposed on the cloud backend) */}
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || otpCode.length < 6}
                        className="v22-coral-btn w-full !py-3.5 !px-6 !text-sm"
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
                        className="v22-pill-btn w-full !py-2.5 !text-xs"
                      >
                        العودة لتسجيل الدخول
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              {/* Security Notice Footer */}
              <div className="bg-[#F1F6F4]/75 dark:bg-[#042426]/65 py-4 px-6 sm:px-8 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12 flex items-center justify-center gap-2 text-xs text-[#456A6D] dark:text-[#BFE5DF]/75">
                <ShieldCheck className="w-4 h-4 text-[#126B58] dark:text-[#BFE5DF] shrink-0" />
                <p className="text-center">
                  هذه البوابة تخضع لإشراف ورقابة الجهات الحكومية المختصة.
                </p>
              </div>
            </BentoCard>
          </StaggerItem>
        </StaggerGrid>
      </main>

      {/* Animated Agency Selection Overlay */}
      <AnimatePresence>
        {isAgencyOverlayOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="agency-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#031F21]/55 backdrop-blur-md"
          >
            <div
              className="absolute inset-0"
              onClick={() => setIsAgencyOverlayOpen(false)}
            />

            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={
                prefersReduced
                  ? { duration: 0.15 }
                  : { type: "spring", stiffness: 360, damping: 28, mass: 0.85 }
              }
              className="v22-glass-card bg-white/95 dark:bg-[#052F31]/95 rounded-3xl w-full max-w-2xl p-6 sm:p-8 relative shadow-2xl z-10 overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-l from-[#0C4A4E] via-[#178A86] to-[#F97316]" />

              <button
                type="button"
                onClick={() => setIsAgencyOverlayOpen(false)}
                aria-label="إغلاق"
                className="absolute top-5 left-5 text-[#6D898A] dark:text-[#BFE5DF]/75 hover:text-[#163D42] dark:hover:text-white p-2 rounded-full hover:bg-[#F1F6F4] dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-7 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F1EE] dark:bg-[#0C4A4E] text-[#0C4A4E] dark:text-[#BFE5DF] text-[11px] font-bold mb-2.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>القطاعات الحكومية المرتبطة</span>
                </span>
                <h2
                  id="agency-modal-title"
                  className="text-xl sm:text-2xl font-black text-[#0C4A4E] dark:text-[#F1F6F4] mb-1.5"
                >
                  اختيار الجهة الحكومية
                </h2>
                <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#BFE5DF]/80">
                  الرجاء اختيار الجهة التابع لها للمتابعة في النظام
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {AGENCY_ITEMS.map(({ key, subtitle, icon, badgeClass }) => {
                  const isSelected = agency === key;
                  return (
                    <BentoCard
                      key={key}
                      variant="subtle"
                      interactive
                      className={`!rounded-2xl transition-all ${
                        isSelected
                          ? "ring-2 ring-[#178A86] bg-[#E6F1EE]/65 dark:bg-[#0C4A4E]/60 border-[#178A86]/50"
                          : "bg-white/70 dark:bg-[#07383B]/65"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleAgencySelect(key as AgencyType)}
                        className="w-full p-5 flex items-center sm:flex-col sm:text-center gap-4 sm:gap-3 cursor-pointer focus:outline-none rounded-2xl text-right"
                      >
                        <div
                          className={`w-13 h-13 shrink-0 rounded-2xl border ${badgeClass} flex items-center justify-center shadow-2xs`}
                        >
                          {icon}
                        </div>
                        <div className="flex-1 sm:flex-initial">
                          <div className="flex items-center sm:justify-center gap-2">
                            <span className="text-base font-extrabold text-[#163D42] dark:text-[#F1F6F4]">
                              {key}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-[#147A77] dark:text-[#BFE5DF]" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#6D898A] dark:text-[#BFE5DF]/75 mt-1 leading-relaxed">
                            {subtitle}
                          </p>
                        </div>
                      </button>
                    </BentoCard>
                  );
                })}
              </div>

              <div className="mt-7 text-center">
                <button
                  type="button"
                  onClick={() => setIsAgencyOverlayOpen(false)}
                  className="v22-pill-btn !text-xs !px-6 !py-2"
                >
                  إلغاء والعودة
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
