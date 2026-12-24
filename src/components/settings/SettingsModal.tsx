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
          className="hw-dialog-scrim fixed inset-0 z-[100] flex items-center justify-center p-4"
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
            className="hw-dialog-surface relative w-full max-w-xl overflow-hidden flex flex-col z-10 transition-colors"
          >
            <div className="px-6 py-4 border-b border-[#EAEAEA]/60 dark:border-[#8E8F90]/12 flex items-center justify-between bg-[#F0F5F4]/70 dark:bg-[#212A2D]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] flex items-center justify-center">
                  <Settings className="w-5 h-5 text-[#147A77] dark:text-[#178A86]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#163D42] dark:text-[#F4F7F7]">
                    الإعدادات
                  </h2>
                  <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D]">
                    تخصيص المظهر والتحديث التلقائي للطلبات
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {saveBanner && (
                  <span className="text-xs font-semibold text-[#126B58] dark:text-[#20C373] bg-[#E5F7EE] dark:bg-[#20C373]/12 px-3 py-1 rounded-full border border-[#126B58]/20 dark:border-[#20C373]/25 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>تم الحفظ</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={closeSettings}
                  className="p-2 text-[#2C2C2E] dark:text-white rounded-lg hover:bg-[#E2EAE7]/50 dark:hover:bg-[#283336] transition-colors cursor-pointer"
                  title="إغلاق"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 bg-white dark:bg-[#192022] text-[#163D42] dark:text-[#F4F7F7]">
              <div>
                <label className="block text-xs font-bold text-[#456A6D] dark:text-[#8E9B9D] mb-3">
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
                        ? "border-[#0C4A4E] ring-1 ring-[#0C4A4E]/20 bg-[#F0F5F4]"
                        : "border-[#E2EAE7] dark:border-white/[0.08] hover:border-[#147A77]/45 bg-white dark:bg-[#212A2D]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#192022] border border-[#E2EAE7] dark:border-white/[0.08] text-[#C29B48] dark:text-[#D9B462] flex items-center justify-center">
                        <Sun className="w-5 h-5" />
                      </div>
                      {theme === "light" && (
                        <div className="w-6 h-6 rounded-full bg-[#0C4A4E] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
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
                        ? "border-[#178A86] ring-1 ring-[#178A86]/25 bg-[#F0F5F4] dark:bg-[#212A2D] text-white"
                        : "border-[#E2EAE7] dark:border-white/[0.08] hover:border-[#147A77]/45 bg-white dark:bg-[#212A2D]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-[#F0F5F4] dark:bg-[#283336] border border-[#E2EAE7] dark:border-white/[0.08] text-[#0C4A4E] dark:text-[#F4F7F7] flex items-center justify-center">
                        <Moon className="w-5 h-5" />
                      </div>
                      {theme === "dark" && (
                        <div className="w-6 h-6 rounded-full bg-[#178A86] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#163D42] dark:text-[#F4F7F7]">
                        الوضع الداكن
                      </h4>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12">
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E2EAE7] dark:border-white/[0.08] bg-[#F0F5F4]/60 dark:bg-[#212A2D]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#283336] border border-[#E2EAE7] dark:border-white/[0.08] text-[#0C4A4E] dark:text-[#178A86] flex items-center justify-center shrink-0">
                      <RefreshCw
                        className={`w-5 h-5 ${autoRefreshEnabled ? "animate-spin" : ""}`}
                        style={autoRefreshEnabled ? { animationDuration: "3s" } : undefined}
                      />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#163D42] dark:text-[#F4F7F7]">
                        التحديث التلقائي لصفحات الطلبات
                      </h4>
                      <p className="text-xs text-[#456A6D] dark:text-[#8E9B9D] mt-0.5">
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
                    <div className="w-11 h-6 bg-[#E2EAE7] peer-focus:outline-none rounded-full peer dark:bg-[#283336] peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-[#E2EAE7] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0C4A4E] dark:peer-checked:bg-[#178A86]" />
                  </label>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAEAEA]/60 dark:border-[#8E8F90]/12 flex items-center justify-end bg-[#F0F5F4]/70 dark:bg-[#212A2D] text-xs text-[#456A6D] dark:text-[#8E9B9D]">
              <button
                type="button"
                onClick={closeSettings}
                className="px-5 py-2 rounded-xl bg-[#0C4A4E] hover:bg-[#093A3D] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white text-xs font-bold transition-colors cursor-pointer"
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
