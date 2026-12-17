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
  type AuthExpiredEventDetail,
  getToken,
  getRefreshToken,
  getLastActivity,
  updateLastActivity,
  clearAuthStorage,
  isTokenExpired,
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
  organizationId?: string;
  branchName: string;
  branchId: string;
  jobTitle: string;
  // "login_page" locks navigation to the user's portal; "super_admin_switch" allows cross-portal switching.
  loginSource: "login_page" | "super_admin_switch";
}

export interface LogoutOptions {
  reason?: "manual" | "expired" | "inactivity" | "cross_tab" | "suspended";
  redirect?: boolean;
}

interface AuthContextType {
  user: UserSession;
  isAuthenticated: boolean;
  isInitialized: boolean;
  inactivityWarning: boolean;
  updateSession: (partial: Partial<UserSession>) => void;
  extendSession: () => void;
  logout: (options?: LogoutOptions) => void;
}

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const INACTIVITY_WARNING_MS = 28 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15 * 1000;
const SESSION_CHECK_INTERVAL_MS = 30 * 1000;
const PROACTIVE_REFRESH_BUFFER_SECONDS = 60;

export const EMPTY_USER: UserSession = {
  fullName: "",
  nationalNumber: "",
  role: "NONE",
  agency: "وزارة الداخلية",
  organizationId: "",
  branchName: "",
  branchId: "",
  jobTitle: "",
  loginSource: "login_page",
};

/**
 * Returns true only for SuperAdmin or Civil Registry ("الأحوال المدنية") Branch Admin.
 * Regular employees and admins of any other agency return false.
 */
export function canManageCitizenAccountSuspension(
  user?: Pick<UserSession, "role" | "agency"> | null
): boolean {
  return Boolean(
    user &&
      (user.role === "SUPER_ADMIN" ||
        (user.role === "ADMIN" && user.agency === "الأحوال المدنية"))
  );
}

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

const AuthContext = createContext<AuthContextType>({
  user: EMPTY_USER,
  isAuthenticated: false,
  isInitialized: false,
  inactivityWarning: false,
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

  // Backend AuthController has no server-side revoke/logout endpoint; logout is client-side.
  const logout = useCallback(
    (options?: LogoutOptions) => {
      const reason = options?.reason ?? "manual";
      const shouldRedirect = options?.redirect !== false;

      clearAuthStorage();
      setUser(EMPTY_USER);
      setIsAuthenticated(false);
      setInactivityWarning(false);
      inactivityWarningShownRef.current = false;

      if (reason === "suspended" && !hasNotifiedExpiryRef.current) {
        hasNotifiedExpiryRef.current = true;
        globalNotification.toast.error(
          "تم إيقاف هذا الحساب إدارياً. يرجى مراجعة الإدارة أو أقرب فرع للأحوال المدنية.",
          7000
        );
      } else if (reason === "expired" && !hasNotifiedExpiryRef.current) {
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

  const verifySessionHealth = useCallback(
    async (options?: { isInit?: boolean }) => {
      if (typeof window === "undefined") return;

      const token = getToken();
      const refreshToken = getRefreshToken();
      const storedSession = parseStoredSession(window.localStorage.getItem(AUTH_SESSION_KEY));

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
            logout({
              reason: "expired",
              redirect: !isPublicRoute(pathnameRef.current),
            });
            return;
          }
        }
      }

      hasNotifiedExpiryRef.current = false;
      setUser(storedSession);
      setIsAuthenticated(true);
    },
    [logout, router]
  );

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

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleAuthExpired = (event: Event) => {
      const detail = (event as CustomEvent<AuthExpiredEventDetail>)?.detail;
      logout({
        reason: detail?.reason === "refresh_http_403" ? "suspended" : "expired",
        redirect: !isPublicRoute(pathnameRef.current),
      });
    };

    const handleAuthCleared = () => {
      setUser(EMPTY_USER);
      setIsAuthenticated(false);
      setInactivityWarning(false);
      inactivityWarningShownRef.current = false;
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener("hwyati:auth-cleared", handleAuthCleared);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener("hwyati:auth-cleared", handleAuthCleared);
    };
  }, [logout]);

  // Re-validate session when tab regains focus or restores from BFCache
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

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;

      if (event.key === LAST_ACTIVITY_KEY && event.newValue) {
        inactivityWarningShownRef.current = false;
        setInactivityWarning(false);
        return;
      }

      if (
        event.key === null ||
        event.key === AUTH_TOKEN_KEY ||
        event.key === AUTH_SESSION_KEY
      ) {
        const token = getToken();
        const storedSession = parseStoredSession(window.localStorage.getItem(AUTH_SESSION_KEY));

        if (!token || !storedSession) {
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

        const prev = userRef.current;
        const wasAuthenticated = isAuthenticatedRef.current;
        const identityChanged =
          !wasAuthenticated ||
          prev.nationalNumber !== storedSession.nationalNumber ||
          prev.role !== storedSession.role ||
          prev.agency !== storedSession.agency ||
          prev.organizationId !== storedSession.organizationId ||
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

  const extendSession = useCallback(() => {
    const now = Date.now();
    lastActivityWriteRef.current = now;
    updateLastActivity(now);
    inactivityWarningShownRef.current = false;
    setInactivityWarning(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !isAuthenticated) return;

    if (getLastActivity() === null) {
      updateLastActivity();
    }

    const recordActivity = () => {
      const now = Date.now();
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

  const saveUser = useCallback((newUser: UserSession) => {
    setUser(newUser);
    const hasToken =
      typeof window !== "undefined" && Boolean(getToken());
    const authed = newUser.role !== "NONE" && hasToken;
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
