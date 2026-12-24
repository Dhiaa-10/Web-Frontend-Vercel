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
  Fingerprint,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { ServiceIconTile, type DuotoneTone } from "@/components/ui/duotone-icon";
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

type ActiveRoleType = Exclude<RoleType, "NONE">;

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function toBackendRole(role: ActiveRoleType): string {
  if (role === "SUPER_ADMIN") return "SuperAdmin";
  if (role === "ADMIN") return "Admin";
  return "Employee";
}

function getJobTitleForRoleAndAgency(role: ActiveRoleType, agency: AgencyType): string {
  if (role === "SUPER_ADMIN") {
    return "المشرف العام للمنظومة الوطنية";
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
  icon: typeof BadgeAlert;
  tone: DuotoneTone;
}> = [
  {
    key: "الأحوال المدنية",
    subtitle: "الهوية الوطنية والسجل المدني والوثائق",
    icon: BadgeAlert,
    tone: "teal",
  },
  {
    key: "الجوازات",
    subtitle: "الهجرة والجوازات وتدقيق وثائق السفر",
    icon: Plane,
    tone: "teal",
  },
  {
    key: "المرور",
    subtitle: "رخص القيادة والمركبات والمخالفات المرورية",
    icon: Car,
    tone: "gold",
  },
  {
    key: "المستشفيات",
    subtitle: "بلاغات الولادة والوفاة والسجل الصحي",
    icon: HeartPulse,
    tone: "info",
  },
];

type LoginStep = "credentials" | "device_otp";

export default function LoginPage() {
  const router = useRouter();
  const { updateSession } = useAuth();
  const { theme, toggleTheme } = useSettings();
  const { alert } = useNotification();
  const prefersReduced = useReducedMotion();

  const [role, setRole] = useState<ActiveRoleType>("SUPER_ADMIN");
  const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false);
  const [agency, setAgency] = useState<AgencyType>("وزارة الداخلية");
  const [isAgencyOverlayOpen, setIsAgencyOverlayOpen] = useState(false);

  const [step, setStep] = useState<LoginStep>("credentials");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  const [pendingCredentials, setPendingCredentials] = useState<{
    nationalNumber: string;
    password: string;
    role: ActiveRoleType;
    agency: AgencyType;
    organizationId?: string;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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

  const roleConfig: Record<
    ActiveRoleType,
    { label: string; shortDesc: string; indicatorColor: string }
  > = {
    SUPER_ADMIN: {
      label: "المشرف العام",
      shortDesc: "القيادة المركزية وإدارة المنظومة الوطنية",
      indicatorColor: "bg-[#C29B48] dark:bg-[#D9B462]",
    },
    ADMIN: {
      label: "أدمن",
      shortDesc: "إدارة الفرع والرقابة على الموظفين والطلبات",
      indicatorColor: "bg-[#147A77] dark:bg-[#178A86]",
    },
    EMPLOYEE: {
      label: "موظف",
      shortDesc: "معالجة الطلبات وإصدار واعتماد الوثائق",
      indicatorColor: "bg-[#6D898A] dark:bg-[#8E9B9D]",
    },
  };

  const handleRoleSelect = (newRole: ActiveRoleType) => {
    setRole(newRole);
    setIsRoleMenuOpen(false);
    setErrorMessage("");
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

  const completeSession = async (
    result: LoginResult,
    expectedRole?: ActiveRoleType,
    expectedAgency?: AgencyType
  ) => {
    saveAuthTokens(result.accessToken, result.refreshToken, {
      clearMissingRefreshToken: true,
    });
    updateLastActivity();

    const backendRoles = decodeRolesFromToken(result.accessToken);
    const tokenIsSuperAdmin = backendRoles.some((r) => r.toLowerCase() === "superadmin");
    const tokenIsAdmin = backendRoles.some((r) => r.toLowerCase() === "admin");
    const tokenIsEmployee = backendRoles.some((r) => r.toLowerCase() === "employee");

    const selectedRole = expectedRole ?? role;
    const selectedAgency = expectedAgency ?? agency;

    if (selectedRole === "SUPER_ADMIN" && !tokenIsSuperAdmin) {
      clearAuthStorage();
      setErrorMessage("هذا الحساب ليس حساب مشرف عام. يرجى اختيار الرتبة الصحيحة من القائمة.");
      return;
    }
    if (selectedRole === "ADMIN" && !tokenIsAdmin) {
      clearAuthStorage();
      setErrorMessage("هذا الحساب ليس أدمناً. يرجى اختيار الرتبة الصحيحة (موظف / المشرف العام).");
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
        if (res.statusCode === 403) {
          clearAuthStorage();
        }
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

      const loginData = res.data;

      if (!loginData) {
        setErrorMessage("فشل تسجيل الدخول. لم يتم استلام بيانات الجلسة.");
        return;
      }

      if (!loginData.requiresDeviceVerification) {
        if (!loginData.accessToken) {
          clearAuthStorage();
          setErrorMessage("تعذّر استلام رمز الجلسة من الخادم. يرجى المحاولة مجدداً.");
          return;
        }
        await completeSession(loginData, role, agency);
        return;
      }

      setPendingCredentials({
        nationalNumber: currentIdentifier,
        password: currentPassword,
        role,
        agency,
        organizationId,
      });
      setStep("device_otp");
      setSuccessMessage(
        "تم إرسال رمز التحقق إلى بريدك الإلكتروني المسجّل (صالح لمدة 5 دقائق)."
      );
    } catch (err) {
      setErrorMessage("تعذّر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت أو توفر الخدمة.");
      console.error("[Login]", err);
    } finally {
      setIsLoading(false);
    }
  };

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
          if (freshLogin.statusCode === 403) {
            clearAuthStorage();
            setErrorMessage(
              freshLogin.message ||
                "تم إيقاف هذا الحساب إدارياً. يرجى مراجعة أقرب فرع للأحوال المدنية."
            );
            return;
          }
          if (freshLogin.isSuccess && freshLogin.data && !freshLogin.data.requiresDeviceVerification) {
            finalResult = freshLogin.data;
          }
        } catch (err) {
          console.warn("[VerifyDevice] Silent re-login failed, falling back to verify result:", err);
        }
      }

      if (!finalResult.accessToken) {
        clearAuthStorage();
        setErrorMessage("تم التحقق من الجهاز بنجاح، يرجى إعادة تسجيل الدخول لفتح الجلسة.");
        setStep("credentials");
        setOtpCode("");
        setPendingCredentials(null);
        return;
      }

      await completeSession(finalResult, activeRole, activeAgency);
    } catch (err) {
      setErrorMessage("تعذّر التحقق من الرمز. حاول مرة أخرى.");
      console.error("[VerifyDevice]", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="hw-canvas min-h-screen flex flex-col items-center justify-center font-arabic p-4 sm:p-6 md:p-10 relative overflow-x-hidden">
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-5 z-20">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08]">
          <span className="w-2 h-2 rounded-full bg-[#126B58] dark:bg-[#20C373] animate-pulse" />
          <span className="text-[11px] sm:text-xs font-bold text-[#163D42] dark:text-[#F4F7F7]">
            بوابة هويتي الموحدة
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
            className="hw-pill-btn !p-2.5"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-[#D9B462]" />
            ) : (
              <Moon className="w-4 h-4 text-[#2C2C2E]" />
            )}
          </button>

          {step === "credentials" && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRoleMenuOpen((prev) => !prev)}
                className="hw-pill-btn !py-2 !px-4"
                aria-expanded={isRoleMenuOpen}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${roleConfig[role].indicatorColor}`} />
                <span className="text-xs sm:text-sm font-semibold">{roleConfig[role].label}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#2C2C2E] dark:text-white transition-transform duration-200 ${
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
                    className="hw-dialog-surface absolute top-full mt-2 left-0 w-48 !rounded-xl border border-[#E2EAE7] dark:border-white/[0.08] shadow-none overflow-hidden py-1.5 z-30"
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
                              ? "bg-[#F0F5F4] dark:bg-[#212A2D] text-[#0C4A4E] dark:text-white font-bold"
                              : "text-[#163D42] dark:text-[#F4F7F7] hover:bg-[#F0F5F4] dark:hover:bg-[#283336]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${roleConfig[rKey].indicatorColor}`}
                            />
                            <span>{roleConfig[rKey].label}</span>
                          </span>
                          {active && <CheckCircle2 className="w-3.5 h-3.5 text-[#147A77] dark:text-[#178A86]" />}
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

      <main className="w-full max-w-5xl z-10 relative">
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <StaggerItem className="hidden lg:block lg:col-span-5">
            <BentoCard
              variant="hero"
              goldAccent
              className="h-full rounded-xl p-8 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-center gap-3.5 mb-6">
                  <HwyatiLogo size={54} showText={false} iconClassName="text-[#E6F1EE]" />
                  <div>
                    <h2 className="text-xl font-extrabold text-white tracking-tight">
                      منظومة هويتي
                    </h2>
                    <p className="text-xs text-[#BFE5DF]/80 dark:text-[#8E9B9D] font-latin font-medium mt-0.5">
                      Hawiyati National Portal
                    </p>
                  </div>
                </div>

                <h3 className="text-2xl font-black text-white leading-snug">
                  بوابة القطاعات الحكومية
                </h3>
                <p className="text-xs text-[#BFE5DF]/80 dark:text-[#8E9B9D] leading-relaxed mt-2.5">
                  إدارة السجل المدني، الجوازات، المرور، والسجلات الصحية.
                </p>
              </div>

              <div className="space-y-3">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${role}-${agency}`}
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_SMOOTH }}
                    className="rounded-xl bg-white/[0.06] dark:bg-[#212A2D] border border-white/[0.1] dark:border-white/[0.08] p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-semibold text-[#BFE5DF]/75 dark:text-[#8E9B9D]">
                        الجلسة المحددة حالياً
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                          role === "SUPER_ADMIN"
                            ? "hw-gold-badge"
                            : "bg-white/10 dark:bg-[#283336] text-white border border-white/15"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${roleConfig[role].indicatorColor}`} />
                        {roleConfig[role].label}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{agency}</p>
                    <p className="text-[11px] text-[#BFE5DF]/75 dark:text-[#8E9B9D] mt-1 leading-relaxed">
                      {roleConfig[role].shortDesc}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white/[0.06] dark:bg-[#212A2D] border border-white/[0.1] dark:border-white/[0.08] p-3">
                    <Fingerprint className="w-4 h-4 text-[#BFE5DF] dark:text-[#178A86] mb-1.5" />
                    <p className="text-[11px] font-bold text-white">تحقق الأجهزة</p>
                    <p className="text-[10px] text-[#BFE5DF]/70 dark:text-[#8E9B9D] mt-0.5">رمز OTP للأجهزة الجديدة</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] dark:bg-[#212A2D] border border-white/[0.1] dark:border-white/[0.08] p-3">
                    <Shield className="w-4 h-4 text-[#BFE5DF] dark:text-[#178A86] mb-1.5" />
                    <p className="text-[11px] font-bold text-white">حماية الصلاحيات</p>
                    <p className="text-[10px] text-[#BFE5DF]/70 dark:text-[#8E9B9D] mt-0.5">تطابق الرتبة والجهة</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 dark:border-[#8E8F90]/12 flex items-center gap-2 text-[11px] text-[#BFE5DF]/80 dark:text-[#8E9B9D]">
                <ShieldCheck className="w-4 h-4 text-[#D9B462] shrink-0" />
                <span>الجمهورية اليمنية • مركز الرقابة والتوثيق الوطني</span>
              </div>
            </BentoCard>
          </StaggerItem>

          <StaggerItem className="lg:col-span-7">
            <BentoCard
              variant="glass"
              className="h-full rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div className="h-1 w-full bg-[#0C4A4E] dark:bg-[#178A86]" />

              <div className="p-6 sm:p-8 md:p-10 flex-1 flex flex-col justify-center">
                <div className="flex flex-col items-center text-center mb-6">
                  <div className="lg:hidden mb-3.5">
                    <HwyatiLogo size={58} showText={false} />
                  </div>
                  <h1 className="text-2xl sm:text-[1.65rem] font-black text-[#0C4A4E] dark:text-[#F4F7F7] tracking-tight font-latin">
                    Hawiyati
                  </h1>
                  <p className="text-sm text-[#456A6D] dark:text-[#8E9B9D] mt-1 font-medium">
                    {step === "credentials"
                      ? "بوابة تسجيل الدخول الموحدة"
                      : "التحقق من الجهاز الجديد"}
                  </p>
                </div>

                {step === "credentials" && (
                  <div
                    role="tablist"
                    aria-label="اختيار الرتبة الوظيفية"
                    className="hw-segmented w-full grid grid-cols-3 gap-1 mb-5"
                  >
                    {(["SUPER_ADMIN", "ADMIN", "EMPLOYEE"] as const).map((rKey) => {
                      const active = role === rKey;
                      return (
                        <button
                          key={rKey}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-active={active ? "true" : "false"}
                          onClick={() => handleRoleSelect(rKey)}
                          className="hw-pill-btn w-full !py-2 !px-2.5 !text-xs"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              active ? "bg-[#C29B48] dark:bg-[#D9B462]" : roleConfig[rKey].indicatorColor
                            }`}
                          />
                          <span>{roleConfig[rKey].label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <AnimatePresence mode="sync">
                  {errorMessage && (
                    <motion.div
                      key="error-banner"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mb-4 p-3.5 rounded-xl bg-[#FFF0E7] dark:bg-[#FF5A52]/12 border border-[#C8433E]/25 dark:border-[#FF5A52]/25 text-xs font-medium text-[#C8433E] dark:text-[#FF5A52] leading-relaxed"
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
                      className="mb-4 p-3.5 rounded-xl bg-[#E5F7EE] dark:bg-[#20C373]/12 border border-[#126B58]/25 dark:border-[#20C373]/25 text-xs font-medium text-[#126B58] dark:text-[#20C373] flex items-start gap-2 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#126B58] dark:text-[#20C373]" />
                      <span>{successMessage}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence mode="wait">
                  {step === "credentials" && (
                    <motion.form
                      key="credentials-form"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: EASE_SMOOTH }}
                      onSubmit={handleLoginSubmit}
                      autoComplete="off"
                      className="space-y-4"
                    >
                      {role === "SUPER_ADMIN" ? (
                        <div>
                          <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                            الجهة الحكومية
                          </label>
                          <div className="w-full bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] rounded-xl py-3 px-4 flex items-center justify-between gap-2.5 text-[#163D42] dark:text-[#F4F7F7]">
                            <div className="flex items-center gap-2.5">
                              <ServiceIconTile icon={Shield} size="sm" tone="gold" />
                              <span className="text-sm font-bold">وزارة الداخلية</span>
                            </div>
                            <span className="hw-gold-badge">
                              <span className="hw-gold-dot" aria-hidden="true" />
                              <span>إشراف عام</span>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
                            الجهة الحكومية
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsAgencyOverlayOpen(true)}
                            className="hw-filter-input relative cursor-pointer group text-right !py-3 !px-4 !pe-12 !ps-10 text-sm font-semibold flex items-center hover:border-[#147A77] dark:hover:border-white/25"
                          >
                            <span className="truncate">{agency || "اختر الجهة"}</span>
                            <Building2 className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#8E9B9D] pointer-events-none" />
                            <ChevronDown className="w-4 h-4 absolute start-4 top-1/2 -translate-y-1/2 text-[#2C2C2E] dark:text-white pointer-events-none group-hover:translate-y-[-40%] transition-transform" />
                          </button>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="nationalNumber"
                          className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5"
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
                            className="hw-filter-input !py-3 !px-4 !pe-12 text-sm tabular-nums"
                          />
                          <User className="w-5 h-5 absolute end-4 top-1/2 -translate-y-1/2 text-[#6D898A] dark:text-[#8E9B9D] pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="password"
                          className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5"
                        >
                          كلمة المرور
                        </label>
                        <div className="relative">
                          <input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="hw-filter-input !py-3 !ps-4 !pe-20 text-sm"
                          />
                          <div className="absolute end-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                              aria-pressed={showPassword}
                              title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                              className="p-1 rounded-lg text-[#2C2C2E] dark:text-white hover:bg-[#E2EAE7]/60 dark:hover:bg-[#283336] focus:outline-none focus:ring-2 focus:ring-[#178A86]/40 transition-colors cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <span
                              className="h-4 w-px bg-[#EAEAEA] dark:bg-[#8E8F90]/20"
                              aria-hidden="true"
                            />
                            <Lock
                              className="w-5 h-5 text-[#6D898A] dark:text-[#8E9B9D] pointer-events-none"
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
                                title: "استعادة كلمة المرور",
                                message:
                                  "لإعادة تعيين كلمة المرور، يرجى التواصل مع مدير الفرع أو مسؤول النظام.",
                                type: "info",
                                confirmText: "حسناً",
                              });
                            }}
                            className="text-xs font-medium text-[#147A77] dark:text-[#8E9B9D] hover:text-[#0C4A4E] dark:hover:text-white transition-colors"
                          >
                            نسيت كلمة المرور؟
                          </a>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="hw-coral-btn w-full !py-3.5 !px-6 !text-sm mt-3"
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

                  {step === "device_otp" && (
                    <motion.form
                      key="device-otp-form"
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.26, ease: EASE_SMOOTH }}
                      onSubmit={handleDeviceVerify}
                      autoComplete="off"
                      className="space-y-5"
                    >
                      <div className="text-center">
                        <ServiceIconTile icon={KeyRound} tone="teal" size="lg" className="mx-auto mb-3" />
                        <p className="text-xs sm:text-sm text-[#456A6D] dark:text-[#8E9B9D] leading-relaxed max-w-sm mx-auto">
                          أدخل رمز التحقق المكوّن من 6 أرقام المرسل إلى بريدك الإلكتروني.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-semibold text-[#163D42] dark:text-[#F4F7F7] mb-1.5">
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
                          className="hw-filter-input !py-3.5 !px-4 text-center text-2xl font-mono tabular-nums font-bold tracking-[0.45em]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || otpCode.length < 6}
                        className="hw-coral-btn w-full !py-3.5 !px-6 !text-sm"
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
                        className="hw-pill-btn w-full !py-2.5 !text-xs"
                      >
                        العودة لتسجيل الدخول
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              <div className="bg-[#F0F5F4]/80 dark:bg-[#212A2D]/70 py-4 px-6 sm:px-8 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12 flex items-center justify-center gap-2 text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                <ShieldCheck className="w-4 h-4 text-[#C29B48] dark:text-[#D9B462] shrink-0" />
                <p className="text-center">
                  هذه البوابة تخضع لإشراف ورقابة الجهات الحكومية المختصة.
                </p>
              </div>
            </BentoCard>
          </StaggerItem>
        </StaggerGrid>
      </main>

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
            className="hw-dialog-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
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
              className="hw-dialog-surface w-full max-w-2xl p-6 sm:p-8 relative z-10 overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-1 bg-[#0C4A4E] dark:bg-[#178A86]" />

              <button
                type="button"
                onClick={() => setIsAgencyOverlayOpen(false)}
                aria-label="إغلاق"
                className="absolute top-5 left-5 text-[#2C2C2E] dark:text-white p-2 rounded-lg hover:bg-[#F0F5F4] dark:hover:bg-[#283336] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-7 pt-1">
                <h2
                  id="agency-modal-title"
                  className="text-xl sm:text-2xl font-black text-[#163D42] dark:text-[#F4F7F7]"
                >
                  اختيار الجهة الحكومية
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {AGENCY_ITEMS.map(({ key, subtitle, icon: Icon, tone }) => {
                  const isSelected = agency === key;
                  return (
                    <BentoCard
                      key={key}
                      variant="subtle"
                      interactive
                      className={`!rounded-xl transition-colors ${
                        isSelected
                          ? "ring-2 ring-[#147A77] dark:ring-[#178A86] bg-[#F0F5F4] dark:bg-[#283336] border-[#147A77]/40 dark:border-[#178A86]/50"
                          : "bg-white dark:bg-[#212A2D]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleAgencySelect(key as AgencyType)}
                        className="w-full p-5 flex items-center sm:flex-col sm:text-center gap-4 sm:gap-3 cursor-pointer focus:outline-none rounded-xl text-right"
                      >
                        <ServiceIconTile icon={Icon} tone={tone} size="lg" />
                        <div className="flex-1 sm:flex-initial">
                          <div className="flex items-center sm:justify-center gap-2">
                            <span className="text-base font-extrabold text-[#163D42] dark:text-[#F4F7F7]">
                              {key}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-[#147A77] dark:text-[#178A86]" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#6D898A] dark:text-[#8E9B9D] mt-1 leading-relaxed">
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
                  className="hw-dialog-cancel-btn !text-xs !px-6 !py-2"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
