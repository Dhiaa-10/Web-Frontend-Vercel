"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  AUTH_SESSION_KEY,
  AUTH_TOKEN_KEY,
  LAST_ACTIVITY_KEY,
  AUTH_EXPIRED_EVENT,
  getToken,
  getRefreshToken,
  getLastActivity,
  updateLastActivity,
  clearAuthStorage,
  isTokenExpired,
  type AuthExpiredEventDetail,
} from "@/lib/api/tokenStorage";
import { apiClient } from "@/lib/api/client";
import { globalNotification } from "@/context/NotificationContext";

export type RoleType = "SUPER_ADMIN" | "ADMIN" | "EMPLOYEE" | "NONE";
export type AgencyType = "الأحوال المدنية" | "الجوازات" | "المرور" | "المستشفيات" | "وزارة الداخلية";

export interface UserSession {
  fullName: string;
  nationalNumber: string;
  role: RoleType;
  agency: AgencyType;
  branchName: string;
  branchId: string;
  jobTitle: string;
  /**
   * "login_page"        → user authenticated via the login screen
   *                       → portal navigation is LOCKED to their own portal
   * "super_admin_switch" → SuperAdmin jumped into this portal from the admin panel
   *                       → full cross-portal switcher is available
   */
  loginSource: "login_page" | "super_admin_switch";
}

export interface LogoutOptions {
  reason?: "manual" | "expired" | "inactivity" | "cross_tab";
  redirect?: boolean;
}

interface AuthContextType {
  user: UserSession;
  isAuthenticated: boolean;
  isInitialized: boolean;
  inactivityWarning: boolean;
  setRole: (role: RoleType) => void;
  setAgency: (agency: AgencyType) => void;
  updateSession: (partial: Partial<UserSession>) => void;
  extendSession: () => void;
  logout: (options?: LogoutOptions) => void;
}

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const INACTIVITY_WARNING_MS = 28 * 60 * 1000; // Warn at 28 minutes (2 minutes before auto-logout)
const ACTIVITY_THROTTLE_MS = 15 * 1000; // Sync activity to localStorage at most every 15s
const SESSION_CHECK_INTERVAL_MS = 30 * 1000; // Periodic check every 30s
const PROACTIVE_REFRESH_BUFFER_SECONDS = 60; // Refresh JWT proactively in its final 60s

export const EMPTY_USER: UserSession = {
  fullName: "",
  nationalNumber: "",
  role: "NONE",
  agency: "وزارة الداخلية",
  branchName: "",
  branchId: "",
  jobTitle: "",
  loginSource: "login_page",
};

function isPublicRoute(pathname: string | null): boolean {
  if (!pathname) return true;
  return pathname === "/" || pathname === "/login" || pathname.startsWith("/verify");
}

function getDefaultPortalPath(session: UserSession): string {
  if (session.role === "SUPER_ADMIN") return "/admin";
  switch (session.agency) {
    case "الجوازات":
      return "/passports";
    case "المستشفيات":
      return "/hospitals";
    case "المرور":
      return "/traffic";
    case "الأحوال المدنية":
    default:
      return "/civil-registry";
  }
}

function parseStoredSession(raw: string | null): UserSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.role && parsed.role !== "NONE") {
      return parsed as UserSession;
    }
    return null;
  } catch {
    return null;
  }
}

export const getProfileForRoleAndAgency = (role: RoleType, agency: AgencyType) => {
  if (role === "NONE") {
    return {
      fullName: "",
      nationalNumber: "",
      agency,
      jobTitle: "",
      branchName: "",
    };
  }

  if (role === "SUPER_ADMIN") {
    return {
      fullName: "ضياء محمد عبدالمجيد السالمي",
      nationalNumber: "01011131317",
      agency: "وزارة الداخلية" as AgencyType,
      jobTitle: "مشرف عام المنظومة الوطنية (سوبر أدمن)",
      branchName: "المركز الوطني لتقنية المعلومات - ديوان الوزارة",
    };
  }

  if (role === "ADMIN") {
    switch (agency) {
      case "الجوازات":
        return {
          fullName: "العميد فؤاد منصور العريقي",
          nationalNumber: "01010025671",
          agency,
          jobTitle: "مدير عام مصلحة الهجرة والجوازات - فرع الأمانة",
          branchName: "الفرع الرئيسي - صنعاء",
        };
      case "المرور":
        return {
          fullName: "العقيد ركن نبيل قاسم الصبري",
          nationalNumber: "01010034890",
          agency,
          jobTitle: "مدير عام الإدارة العامة لمرور أمانة العاصمة",
          branchName: "مرور أمانة العاصمة - الحصبة",
        };
      case "المستشفيات":
        return {
          fullName: "د. عادل محمد الأغبري",
          nationalNumber: "01010041289",
          agency,
          jobTitle: "مدير عام المنظومة الطبية والربط المركزي",
          branchName: "هيئة مستشفى الثورة العام النموذجي - صنعاء",
        };
      default:
        return {
          fullName: "اللواء د. هاشم محمد الوادعي",
          nationalNumber: "01010019842",
          agency: "الأحوال المدنية" as AgencyType,
          jobTitle: "مدير عام الأحوال المدنية والسجل المدني - فرع الأمانة",
          branchName: "فرع عصر - أمانة العاصمة",
        };
    }
  }

  // EMPLOYEE
  switch (agency) {
    case "الجوازات":
      return {
        fullName: "الرائد خالد يحيى العريقي",
        nationalNumber: "01010022334",
        agency,
        jobTitle: "ضابط فحص واعتماد الجوازات - كاونتر 2",
        branchName: "صالة إصدار وتجديد الجوازات",
      };
    case "المرور":
      return {
        fullName: "المساعد نشوان عادل الوجيه",
        nationalNumber: "01010033445",
        agency,
        jobTitle: "ضابط فحص رخص القيادة وكروت الملكية",
        branchName: "وحدة الضبط المروري وإصدار الرخص",
      };
    case "المستشفيات":
      return {
        fullName: "د. مريم عبدالرحمن القاضي",
        nationalNumber: "01010044556",
        agency,
        jobTitle: "طبيبة استقبال ومسؤولة السجل الطبي (EHR)",
        branchName: "العيادات الخارجية والسجل الطبي الموحد",
      };
    default:
      return {
        fullName: "سارة عبد المجيد محمد السالمي",
        nationalNumber: "01011200007",
        agency: "الأحوال المدنية" as AgencyType,
        jobTitle: "موظف كاونتر وتفعيل بيومتري حضوري",
        branchName: "صالة التفعيل الحضوري والتحقق البيومتري",
      };
  }
};

const AuthContext = createContext<AuthContextType>({
  user: EMPTY_USER,
  isAuthenticated: false,
  isInitialized: false,
  inactivityWarning: false,
  setRole: () => {},
  setAgency: () => {},
  updateSession: () => {},
  extendSession: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<UserSession>(EMPTY_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [inactivityWarning, setInactivityWarning] = useState<boolean>(false);

  // Refs to keep event listeners fresh without tearing them down on every state change
  const userRef = useRef<UserSession>(EMPTY_USER);
  const isAuthenticatedRef = useRef<boolean>(false);
  const pathnameRef = useRef<string | null>(pathname);
  const hasNotifiedExpiryRef = useRef<boolean>(false);
  const inactivityWarningShownRef = useRef<boolean>(false);
  const lastActivityWriteRef = useRef<number>(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  /**
   * Complete client-side logout (Backend AuthController has no server-side revoke/logout endpoint).
   * Clears accessToken, refreshToken, authSession, and lastActivity, resets React state,
   * and redirects via router.replace("/login").
   */
  const logout = useCallback(
    (options?: LogoutOptions) => {
      const reason = options?.reason ?? "manual";
      const shouldRedirect = options?.redirect !== false;

      clearAuthStorage();
      setUser(EMPTY_USER);
      setIsAuthenticated(false);
      setInactivityWarning(false);
      inactivityWarningShownRef.current = false;

      if (reason === "expired" && !hasNotifiedExpiryRef.current) {
        hasNotifiedExpiryRef.current = true;
        globalNotification.toast.error("انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً", 6000);
      } else if (reason === "inactivity" && !hasNotifiedExpiryRef.current) {
        hasNotifiedExpiryRef.current = true;
        globalNotification.toast.warning(
          "تم تسجيل خروجك تلقائياً بعد 30 دقيقة من عدم النشاط حفاظاً على أمن الجلسة.",
          7000
        );
      } else if (reason === "cross_tab" && !isPublicRoute(pathnameRef.current)) {
        globalNotification.toast.info("تم إنهاء الجلسة من نافذة أخرى.", 5000);
      }

      if (shouldRedirect && pathnameRef.current !== "/login") {
        router.replace("/login");
      }
    },
    [router]
  );

  /**
   * Validates the current stored session, inactivity window, and JWT expiry.
   * Attempts a silent multi-tab-safe refresh if the JWT is expired or near expiry.
   */
  const verifySessionHealth = useCallback(
    async (options?: { isInit?: boolean }) => {
      if (typeof window === "undefined") return;

      const token = getToken();
      const refreshToken = getRefreshToken();
      const storedSession = parseStoredSession(window.localStorage.getItem(AUTH_SESSION_KEY));

      // No valid stored session or missing access token
      if (!token || !storedSession) {
        if (isAuthenticatedRef.current) {
          clearAuthStorage();
          setUser(EMPTY_USER);
          setIsAuthenticated(false);
          setInactivityWarning(false);
          if (!isPublicRoute(pathnameRef.current)) {
            router.replace("/login");
          }
        } else if (!isPublicRoute(pathnameRef.current)) {
          clearAuthStorage();
          setUser(EMPTY_USER);
          setIsAuthenticated(false);
          router.replace("/login");
        } else if (options?.isInit) {
          // Clean up any orphaned partial keys on initial mount
          if (token || refreshToken || window.localStorage.getItem(AUTH_SESSION_KEY)) {
            clearAuthStorage();
          }
          setUser(EMPTY_USER);
          setIsAuthenticated(false);
        }
        return;
      }

      // Check 30-minute inactivity timeout (shared across all tabs)
      const lastActivity = getLastActivity();
      if (lastActivity !== null) {
        const elapsed = Date.now() - lastActivity;
        if (elapsed >= INACTIVITY_TIMEOUT_MS) {
          logout({
            reason: "inactivity",
            redirect: !isPublicRoute(pathnameRef.current),
          });
          return;
        }
        if (elapsed >= INACTIVITY_WARNING_MS && !inactivityWarningShownRef.current) {
          inactivityWarningShownRef.current = true;
          setInactivityWarning(true);
          globalNotification.toast.warning(
            "تنبيه أمني: سيتم تسجيل خروجك تلقائياً خلال دقيقتين بسبب عدم النشاط.",
            10000
          );
        } else if (elapsed < INACTIVITY_WARNING_MS && inactivityWarningShownRef.current) {
          inactivityWarningShownRef.current = false;
          setInactivityWarning(false);
        }
      } else {
        updateLastActivity();
      }

      // Check JWT expiration — proactively refresh if expired or within buffer window
      if (isTokenExpired(token, PROACTIVE_REFRESH_BUFFER_SECONDS)) {
        if (!refreshToken) {
          // Session has no refresh token (e.g. verify-device) and JWT is expired
          if (isTokenExpired(token, 0)) {
            logout({
              reason: "expired",
              redirect: !isPublicRoute(pathnameRef.current),
            });
            return;
          }
        } else {
          const freshToken = await apiClient.refreshToken();
          if (!freshToken) {
            // apiClient.refreshToken() already cleared storage and dispatched AUTH_EXPIRED_EVENT;
            // ensure state and redirect are strictly enforced here too.
            logout({
              reason: "expired",
              redirect: !isPublicRoute(pathnameRef.current),
            });
            return;
          }
        }
      }

      // Token and session are healthy
      hasNotifiedExpiryRef.current = false;
      setUser(storedSession);
      setIsAuthenticated(true);
    },
    [logout, router]
  );

  // 1. Initial session hydration + JWT expiry verification on mount
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        await verifySessionHealth({ isInit: true });
      } catch (e) {
        console.error("Failed to initialize auth session:", e);
        clearAuthStorage();
        if (!cancelled) {
          setUser(EMPTY_USER);
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) {
          setIsInitialized(true);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [verifySessionHealth]);

  // 2. Listen to global `hwyati:auth-expired` event dispatched by apiClient
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleAuthExpired = (_event: Event) => {
      const detail = (_event as CustomEvent<AuthExpiredEventDetail>).detail;
      if (detail?.reason) {
        console.info("[Auth] Session expired:", detail.reason);
      }
      logout({
        reason: "expired",
        redirect: !isPublicRoute(pathnameRef.current),
      });
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, [logout]);

  // 3. Re-validate token & session on visibilitychange, window focus, and pageshow (BFCache guard)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void verifySessionHealth();
      }
    };

    const handleFocus = () => {
      void verifySessionHealth();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || !isPublicRoute(pathnameRef.current)) {
        void verifySessionHealth();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [verifySessionHealth]);

  // 4. Cross-Tab Sync via `window.addEventListener("storage", ...)`
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;

      // Another tab recorded user activity — clear any local inactivity warning
      if (event.key === LAST_ACTIVITY_KEY && event.newValue) {
        inactivityWarningShownRef.current = false;
        setInactivityWarning(false);
        return;
      }

      // Auth token, session, or full storage changed in another tab
      if (
        event.key === null ||
        event.key === AUTH_TOKEN_KEY ||
        event.key === AUTH_SESSION_KEY
      ) {
        const token = getToken();
        const storedSession = parseStoredSession(window.localStorage.getItem(AUTH_SESSION_KEY));

        if (!token || !storedSession) {
          // Another tab logged out or cleared the session
          if (isAuthenticatedRef.current) {
            setUser(EMPTY_USER);
            setIsAuthenticated(false);
            setInactivityWarning(false);
            inactivityWarningShownRef.current = false;

            if (!isPublicRoute(pathnameRef.current)) {
              globalNotification.toast.info("تم تسجيل الخروج من الجلسة في نافذة أخرى.", 5000);
              router.replace("/login");
            }
          }
          return;
        }

        // Another tab logged in or switched user/role/agency
        const prev = userRef.current;
        const wasAuthenticated = isAuthenticatedRef.current;
        const identityChanged =
          !wasAuthenticated ||
          prev.nationalNumber !== storedSession.nationalNumber ||
          prev.role !== storedSession.role ||
          prev.agency !== storedSession.agency ||
          prev.branchId !== storedSession.branchId;

        hasNotifiedExpiryRef.current = false;
        inactivityWarningShownRef.current = false;
        setInactivityWarning(false);
        setUser(storedSession);
        setIsAuthenticated(true);

        if (identityChanged) {
          const targetPortal = getDefaultPortalPath(storedSession);
          if (pathnameRef.current === "/login" || pathnameRef.current === "/") {
            router.replace(targetPortal);
          } else if (wasAuthenticated && !isPublicRoute(pathnameRef.current)) {
            globalNotification.toast.info("تم تحديث الجلسة بحساب مختلف في نافذة أخرى.", 5000);
            if (!pathnameRef.current?.startsWith(targetPortal)) {
              router.replace(targetPortal);
            }
          }
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [router]);

  // 5. 30-Minute Inactivity Auto-Logout + Cross-Tab Activity Tracking + Periodic Health Check
  const extendSession = useCallback(() => {
    const now = Date.now();
    lastActivityWriteRef.current = now;
    updateLastActivity(now);
    inactivityWarningShownRef.current = false;
    setInactivityWarning(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated) return;

    // Seed initial activity timestamp when becoming authenticated
    if (getLastActivity() === null) {
      updateLastActivity();
    }

    const recordActivity = () => {
      const now = Date.now();
      // Immediately clear warning banner on any user interaction
      if (inactivityWarningShownRef.current) {
        inactivityWarningShownRef.current = false;
        setInactivityWarning(false);
        lastActivityWriteRef.current = now;
        updateLastActivity(now);
        return;
      }

      if (now - lastActivityWriteRef.current >= ACTIVITY_THROTTLE_MS) {
        lastActivityWriteRef.current = now;
        updateLastActivity(now);
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      "mousemove",
      "keydown",
      "click",
      "touchstart",
      "scroll",
      "mousedown",
    ];

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, recordActivity, { passive: true });
    });

    const intervalId = window.setInterval(() => {
      void verifySessionHealth();
    }, SESSION_CHECK_INTERVAL_MS);

    return () => {
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, recordActivity);
      });
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, verifySessionHealth]);

  // ── Session Mutators ────────────────────────────────────────────────────────

  const saveUser = useCallback((newUser: UserSession) => {
    setUser(newUser);
    const authed = newUser.role !== "NONE";
    setIsAuthenticated(authed);
    if (authed) {
      hasNotifiedExpiryRef.current = false;
      inactivityWarningShownRef.current = false;
      setInactivityWarning(false);
      lastActivityWriteRef.current = Date.now();
      updateLastActivity();
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(newUser));
      } catch (e) {
        console.error("Failed to save auth session", e);
      }
    }
  }, []);

  const setRole = useCallback(
    (newRole: RoleType) => {
      const profile = getProfileForRoleAndAgency(newRole, userRef.current.agency);
      const updated: UserSession = {
        ...userRef.current,
        role: newRole,
        fullName: profile.fullName,
        nationalNumber: profile.nationalNumber,
        jobTitle: profile.jobTitle,
        branchName: profile.branchName,
        agency: profile.agency,
      };
      saveUser(updated);
    },
    [saveUser]
  );

  const setAgency = useCallback(
    (newAgency: AgencyType) => {
      const profile = getProfileForRoleAndAgency(userRef.current.role, newAgency);
      const updated: UserSession = {
        ...userRef.current,
        agency: newAgency,
        fullName: profile.fullName,
        nationalNumber: profile.nationalNumber,
        jobTitle: profile.jobTitle,
        branchName: profile.branchName,
      };
      saveUser(updated);
    },
    [saveUser]
  );

  const updateSession = useCallback(
    (partial: Partial<UserSession>) => {
      const updated = { ...userRef.current, ...partial };
      saveUser(updated);
    },
    [saveUser]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isInitialized,
        inactivityWarning,
        setRole,
        setAgency,
        updateSession,
        extendSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
