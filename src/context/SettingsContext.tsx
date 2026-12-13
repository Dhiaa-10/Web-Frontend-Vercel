"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";

export type ThemeMode = "light" | "dark";

interface SettingsContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  autoRefreshEnabled: boolean;
  setAutoRefreshEnabled: (val: boolean) => void;
  autoRefreshInterval: number;

  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  toggleSettings: () => void;
}

const AUTO_REFRESH_SECONDS = 5;

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [autoRefreshEnabled, setAutoRefreshEnabledState] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const applyThemeToDOM = useCallback((t: ThemeMode) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (t === "dark") {
      root.classList.add("dark");
      root.setAttribute("data-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "light");
    }
  }, []);

  const applyArabicRtlToDOM = useCallback(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.setAttribute("lang", "ar");
    root.setAttribute("dir", "rtl");
    if (document.body) {
      document.body.style.direction = "rtl";
      document.body.style.textAlign = "right";
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    applyArabicRtlToDOM();

    const storedTheme = window.localStorage.getItem("hwyati_theme") as ThemeMode | null;
    if (storedTheme === "dark" || storedTheme === "light") {
      setThemeState(storedTheme);
      applyThemeToDOM(storedTheme);
    } else {
      setThemeState("light");
      applyThemeToDOM("light");
    }

    const storedAutoRefresh = window.localStorage.getItem("hwyati_auto_refresh_enabled");
    if (storedAutoRefresh !== null) {
      setAutoRefreshEnabledState(storedAutoRefresh === "true");
    }
  }, [applyThemeToDOM, applyArabicRtlToDOM]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    applyThemeToDOM(newTheme);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("hwyati_theme", newTheme);
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const setAutoRefreshEnabled = (val: boolean) => {
    setAutoRefreshEnabledState(val);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("hwyati_auto_refresh_enabled", String(val));
      try {
        const raw = window.localStorage.getItem("huwiyati_app_preferences");
        const prev = raw ? JSON.parse(raw) : {};
        window.localStorage.setItem(
          "huwiyati_app_preferences",
          JSON.stringify({
            ...prev,
            autoRefreshEnabled: val,
            autoRefreshInterval: AUTO_REFRESH_SECONDS,
          })
        );
      } catch {
        return;
      }
    }
  };

  const openSettings = () => setIsSettingsOpen(true);
  const closeSettings = () => setIsSettingsOpen(false);
  const toggleSettings = () => setIsSettingsOpen((prev) => !prev);

  return (
    <SettingsContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        autoRefreshEnabled,
        setAutoRefreshEnabled,
        autoRefreshInterval: AUTO_REFRESH_SECONDS,
        isSettingsOpen,
        openSettings,
        closeSettings,
        toggleSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}

export function useAutoRefresh(onRefresh: () => void | Promise<void>) {
  const { autoRefreshEnabled, autoRefreshInterval } = useSettings();
  const callbackRef = useRef(onRefresh);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const intervalMs = Math.max(5, autoRefreshInterval) * 1000;
    const id = setInterval(() => {
      void callbackRef.current();
    }, intervalMs);
    return () => clearInterval(id);
  }, [autoRefreshEnabled, autoRefreshInterval]);
}
