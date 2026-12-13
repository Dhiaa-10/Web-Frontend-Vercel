"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X, Settings, Sun, Moon, Check, RefreshCw } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";

export function SettingsModal() {
  const {
    theme,
    setTheme,
    autoRefreshEnabled,
    setAutoRefreshEnabled,
    autoRefreshInterval,
    isSettingsOpen,
    closeSettings,
  } = useSettings();

  const [saveBanner, setSaveBanner] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSettingsOpen) {
        closeSettings();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsOpen, closeSettings]);

  const showSavedFeedback = () => {
    setSaveBanner(true);
    setTimeout(() => setSaveBanner(false), 2000);
  };

  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#031F21]/60 backdrop-blur-md"
        >
          <div className="absolute inset-0" onClick={closeSettings} />

          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 340, damping: 28, mass: 0.85 }
            }
            className="relative w-full max-w-xl bg-[#FBFBF8] dark:bg-[#052F31] rounded-xl shadow-2xl border border-[#E2EAE7] dark:border-[#BFE5DF]/18 overflow-hidden flex flex-col z-10 transition-colors"
          >
            <div className="px-6 py-4 border-b border-[#E7EEEB] dark:border-[#BFE5DF]/12 flex items-center justify-between bg-[#F1F6F4] dark:bg-[#031F21]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0C4A4E] dark:bg-[#147A77] text-white flex items-center justify-center">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#163D42] dark:text-[#FBFBF8]">
                    الإعدادات
                  </h2>
                  <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75">
                    تخصيص المظهر والتحديث التلقائي للطلبات
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {saveBanner && (
                  <span className="text-xs font-semibold text-[#0C4A4E] dark:text-[#BFE5DF] bg-[#E6F1EE] dark:bg-[#147A77]/30 px-3 py-1 rounded-full border border-[#BFE5DF] dark:border-[#147A77] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>تم الحفظ</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={closeSettings}
                  className="p-2 text-[#6D898A] hover:text-[#163D42] dark:hover:text-white rounded-full hover:bg-[#E7EEEB] dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="إغلاق"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 bg-[#FBFBF8] dark:bg-[#052F31] text-[#163D42] dark:text-[#FBFBF8]">
              <div>
                <label className="block text-xs font-bold text-[#456A6D] dark:text-[#BFE5DF]/80 mb-3">
                  مظهر الواجهة
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTheme("light");
                      showSavedFeedback();
                    }}
                    className={`p-4 rounded-xl border text-start transition-colors cursor-pointer flex flex-col justify-between ${
                      theme === "light"
                        ? "border-[#0C4A4E] ring-2 ring-[#0C4A4E]/20 bg-[#E6F1EE]/60"
                        : "border-[#E2EAE7] dark:border-[#0C4A4E]/45 hover:border-[#147A77]/45 bg-white dark:bg-[#031F21]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#FBFBF8] border border-[#0C4A4E]/15 text-[#0C4A4E] flex items-center justify-center">
                        <Sun className="w-5 h-5" />
                      </div>
                      {theme === "light" && (
                        <div className="w-6 h-6 rounded-full bg-[#0C4A4E] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#BFE5DF]">
                        الوضع الفاتح
                      </h4>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTheme("dark");
                      showSavedFeedback();
                    }}
                    className={`p-4 rounded-xl border text-start transition-colors cursor-pointer flex flex-col justify-between ${
                      theme === "dark"
                        ? "border-[#147A77] ring-2 ring-[#147A77]/30 bg-[#07383B] text-white"
                        : "border-[#E2EAE7] dark:border-[#0C4A4E]/45 hover:border-[#147A77]/45 bg-white dark:bg-[#031F21]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0C4A4E] text-[#BFE5DF] flex items-center justify-center">
                        <Moon className="w-5 h-5" />
                      </div>
                      {theme === "dark" && (
                        <div className="w-6 h-6 rounded-full bg-[#147A77] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#FBFBF8]">
                        الوضع الداكن
                      </h4>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E7EEEB] dark:border-[#0C4A4E]/40">
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E2EAE7] dark:border-[#0C4A4E]/45 bg-white dark:bg-[#031F21]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E6F1EE] dark:bg-[#07383B] text-[#0C4A4E] dark:text-[#BFE5DF] flex items-center justify-center shrink-0">
                      <RefreshCw
                        className={`w-5 h-5 ${autoRefreshEnabled ? "animate-spin" : ""}`}
                        style={autoRefreshEnabled ? { animationDuration: "3s" } : undefined}
                      />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#163D42] dark:text-[#FBFBF8]">
                        التحديث التلقائي لصفحات الطلبات
                      </h4>
                      <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/75 mt-0.5">
                        تحديث قوائم الطلبات والسجلات تلقائياً كل{" "}
                        <span className="font-bold font-numbers tabular-nums">{autoRefreshInterval}</span> ثوانٍ.
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={autoRefreshEnabled}
                      onChange={(e) => {
                        setAutoRefreshEnabled(e.target.checked);
                        showSavedFeedback();
                      }}
                      className="sr-only peer"
                      aria-label="تفعيل التحديث التلقائي كل 5 ثوانٍ"
                    />
                    <div className="w-11 h-6 bg-[#D5E0DD] peer-focus:outline-none rounded-full peer dark:bg-[#0C4A4E]/60 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-[#BFE5DF] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#147A77]" />
                  </label>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#E7EEEB] dark:border-[#BFE5DF]/12 flex items-center justify-end bg-[#F1F6F4]/85 dark:bg-[#031F21]/85 text-xs text-[#456A6D] dark:text-[#BFE5DF]/75">
              <button
                type="button"
                onClick={closeSettings}
                className="px-5 py-2 rounded-lg bg-[#0C4A4E] hover:bg-[#147A77] dark:bg-[#147A77] dark:hover:bg-[#178A86] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
