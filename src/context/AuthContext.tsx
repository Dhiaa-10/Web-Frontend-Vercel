"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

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
  /**
   * "login_page"        → user authenticated via the login screen
   *                       → portal navigation is LOCKED to their own portal
   * "super_admin_switch" → SuperAdmin jumped into this portal from the admin panel
   *                       → full cross-portal switcher is available
   */
  loginSource: "login_page" | "super_admin_switch";
}

interface AuthContextType {
  user: UserSession;
  isAuthenticated: boolean;
  isInitialized: boolean;
  updateSession: (partial: Partial<UserSession>) => void;
  logout: () => void;
}

const STORAGE_KEY = "hwyati_auth_session";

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

const AuthContext = createContext<AuthContextType>({
  user: EMPTY_USER,
  isAuthenticated: false,
  isInitialized: false,
  updateSession: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession>(EMPTY_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const loadSession = () => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        const token = window.localStorage.getItem("hwyati_auth_token");
        if (stored && token) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.role && parsed.role !== "NONE") {
            setUser(parsed);
            setIsAuthenticated(true);
          } else {
            setUser(EMPTY_USER);
            setIsAuthenticated(false);
          }
        } else {
          setUser(EMPTY_USER);
          setIsAuthenticated(false);
        }
      } catch (e) {
        console.error("Failed to load auth session", e);
        setUser(EMPTY_USER);
        setIsAuthenticated(false);
      } finally {
        setIsInitialized(true);
      }
    };

    loadSession();

    const handleAuthCleared = () => {
      setUser(EMPTY_USER);
      setIsAuthenticated(false);
    };

    window.addEventListener("hwyati:auth-cleared", handleAuthCleared);
    window.addEventListener("storage", loadSession);
    return () => {
      window.removeEventListener("hwyati:auth-cleared", handleAuthCleared);
      window.removeEventListener("storage", loadSession);
    };
  }, []);

  const saveUser = (newUser: UserSession) => {
    setUser(newUser);
    const hasToken =
      typeof window !== "undefined" && Boolean(window.localStorage.getItem("hwyati_auth_token"));
    const authed = newUser.role !== "NONE" && hasToken;
    setIsAuthenticated(authed);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
      } catch (e) {
        console.error("Failed to save auth session", e);
      }
    }
  };

  const updateSession = (partial: Partial<UserSession>) => {
    const updated = { ...user, ...partial };
    saveUser(updated);
  };

  const logout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem("hwyati_auth_token");
      window.localStorage.removeItem("hwyati_refresh_token");
    }
    setUser(EMPTY_USER);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isInitialized,
        updateSession,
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
