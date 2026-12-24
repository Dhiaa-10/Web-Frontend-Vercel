"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  LayoutDashboard,
  Building2,
  ShieldAlert,
  Users,
  LogOut,
  Menu,
  X,
  FileCheck2,
  UserCheck,
  ScrollText,
  Plane,
  BookOpenCheck,
  BarChart3,
  Layers,
  Car,
  CreditCard,
  Clock,
  Settings,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { HwyatiLogo } from "@/components/ui/hwyati-logo";
import { ServiceIconTile } from "@/components/ui/duotone-icon";
import { IntroSplash, PageTransition } from "@/components/motion";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { useNotification } from "@/context/NotificationContext";
import { SettingsModal } from "@/components/settings/SettingsModal";
import {
  getToken,
  getRefreshToken,
  isTokenExpired,
  decodeRolesFromToken,
  decodeOrganizationIdFromToken,
  decodeBranchIdFromToken,
  apiGetActiveBranchById,
} from "@/lib/api/authService";
import {
  PORTAL_TO_AGENCY,
  PortalType,
  resolveAgencyFromOrganization,
  getPortalPathForUser,
} from "@/lib/constants/portal-config";

export interface UnifiedPortalLayoutProps {
  portalType: PortalType;
  portalTitle: string;
  portalSubtitle: string;
  children: React.ReactNode;
}

const ADMIN_ONLY_SEGMENTS = ["/employees", "/reports"];
const SIDEBAR_COLLAPSED_KEY = "hwyati_sidebar_collapsed";
const INTRO_SPLASH_SESSION_KEY = "hwyati_intro_seen";
const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function isAdminOnlyRoute(pathname: string, portalType: PortalType): boolean {
  if (portalType === "admin") return false;
  return ADMIN_ONLY_SEGMENTS.some(
    (seg) => pathname === `/${portalType}${seg}` || pathname.startsWith(`/${portalType}${seg}/`)
  );
}

function getUserInitials(fullName?: string): string {
  const cleaned = (fullName || "")
    .replace(
      /^(م\.|د\.|العقيد\s+ركن|العقيد|العميد|المقدم|الرائد|النقيب|الملازم\s+أول|الملازم|المساعد|اللواء\s+د\.|اللواء|القاضي)\s+/,
      ""
    )
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}.${parts[parts.length - 1][0]}`;
  }
  return parts[0]?.[0] || "م";
}

export function UnifiedPortalLayout({
  portalType,
  portalTitle,
  portalSubtitle,
  children,
}: UnifiedPortalLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();

  const {
    user,
    logout,
    isAuthenticated,
    isInitialized,
    inactivityWarning,
    extendSession,
    updateSession,
  } = useAuth();
  const { openSettings } = useSettings();
  const { confirm } = useNotification();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hoveredNavHref, setHoveredNavHref] = useState<string | null>(null);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (saved === "true") {
      setSidebarCollapsed(true);
    }
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      }
      return next;
    });
  };

  // Compute authoritative redirect target synchronously so unauthorized children never render.
  // Combines strict JWT role/organization/sub-route guards with real token & expiry checks (back-button guard).
  const getUnauthorizedRedirect = (): { target: string; expired?: boolean } | null => {
    if (!isInitialized) return null;

    const token = getToken();
    const refreshToken = getRefreshToken();
    if (!isAuthenticated || user.role === "NONE" || !user.role || !token) {
      return { target: "/login" };
    }

    // Expired JWT with no refresh token cannot recover; force login immediately
    if (isTokenExpired(token, 0) && !refreshToken) {
      return { target: "/login", expired: true };
    }

    // Verify JWT role claim matches the session role to prevent localStorage tampering
    const tokenRoles = decodeRolesFromToken(token).map((r) => r.toLowerCase());
    if (tokenRoles.length > 0) {
      if (user.role === "SUPER_ADMIN" && !tokenRoles.includes("superadmin")) return { target: "/login" };
      if (user.role === "ADMIN" && !tokenRoles.includes("admin")) return { target: "/login" };
      if (user.role === "EMPLOYEE" && !tokenRoles.includes("employee")) return { target: "/login" };
    }

    if (user.role === "SUPER_ADMIN") {
      return portalType === "admin" ? null : { target: "/admin" };
    }

    // Operational roles (ADMIN / EMPLOYEE) cannot enter /admin
    if (portalType === "admin") {
      return { target: getPortalPathForUser(user.role, user.agency) };
    }

    // Verify JWT OrganizationId claim (when present) matches both session agency and current portalType
    const tokenOrgId = decodeOrganizationIdFromToken(token);
    const tokenAgency = tokenOrgId ? resolveAgencyFromOrganization(tokenOrgId) : null;
    const effectiveAgency = tokenAgency ?? user.agency;
    const expectedAgency = PORTAL_TO_AGENCY[portalType];

    if (effectiveAgency !== expectedAgency) {
      return { target: getPortalPathForUser(user.role, effectiveAgency) };
    }

    // Operational EMPLOYEE cannot access ADMIN-only pages (/employees, /reports)
    if (user.role === "EMPLOYEE" && isAdminOnlyRoute(pathname, portalType)) {
      return { target: `/${portalType}` };
    }

    return null;
  };

  const guardDecision = getUnauthorizedRedirect();
  const redirectTarget = guardDecision?.target ?? null;
  const redirectExpired = Boolean(guardDecision?.expired);

  useEffect(() => {
    if (!isInitialized || !redirectTarget) return;
    if (redirectTarget === "/login") {
      logout({
        reason: redirectExpired ? "expired" : "manual",
        redirect: true,
      });
    } else {
      router.replace(redirectTarget);
    }
  }, [isInitialized, redirectTarget, redirectExpired, logout, router]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isInitialized || !isAuthenticated || redirectTarget) return;
    if (window.sessionStorage.getItem(INTRO_SPLASH_SESSION_KEY) === "1") return;

    window.sessionStorage.setItem(INTRO_SPLASH_SESSION_KEY, "1");
    setShowWelcomeSplash(true);
    const timer = window.setTimeout(() => {
      setShowWelcomeSplash(false);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [isInitialized, isAuthenticated, redirectTarget]);

  useEffect(() => {
    if (
      !isAuthenticated ||
      !isInitialized ||
      redirectTarget ||
      user.role === "SUPER_ADMIN" ||
      user.role === "NONE"
    ) {
      return;
    }
    let isMounted = true;

    async function syncLiveBranch() {
      try {
        const token = getToken();
        const targetBranchId = (token && decodeBranchIdFromToken(token)) || user.branchId;
        if (!targetBranchId) return;

        const res = await apiGetActiveBranchById(targetBranchId);
        if (!isMounted || !res.isSuccess || !res.data) return;

        const liveAgency = resolveAgencyFromOrganization(
          res.data.organizationId,
          res.data.organizationName
        );
        const expectedAgency = PORTAL_TO_AGENCY[portalType];

        if (liveAgency && liveAgency !== expectedAgency) {
          router.replace(getPortalPathForUser(user.role, liveAgency));
          return;
        }

        if (
          res.data.branchName !== user.branchName ||
          res.data.id !== user.branchId ||
          res.data.organizationId !== user.organizationId
        ) {
          updateSession({
            branchName: res.data.branchName,
            branchId: res.data.id,
            organizationId: res.data.organizationId,
            ...(liveAgency ? { agency: liveAgency } : {}),
          });
        }
      } catch (err) {
        console.warn("[UnifiedPortalLayout] Branch sync error:", err);
      }
    }

    syncLiveBranch();

    return () => {
      isMounted = false;
    };
  }, [
    isAuthenticated,
    isInitialized,
    redirectTarget,
    user.role,
    user.branchName,
    user.branchId,
    user.organizationId,
    portalType,
    updateSession,
    router,
  ]);

  const handleLogout = async () => {
    const isConfirmed = await confirm({
      title: "تسجيل الخروج",
      message: "هل تريد إنهاء الجلسة وتسجيل الخروج؟",
      type: "danger",
      icon: <LogOut className="w-6 h-6 text-[#C8433E] dark:text-[#FF5A52]" />,
      confirmText: "تسجيل الخروج",
      cancelText: "إلغاء",
    });

    if (!isConfirmed) return;

    logout({ reason: "manual", redirect: true });
  };

  const getNavItems = () => {
    if (user.role === "SUPER_ADMIN") {
      return [
        {
          label: "لوحة التحكم",
          href: "/admin",
          icon: LayoutDashboard,
          active: pathname === "/admin",
        },
        {
          label: "الهيئات والفروع",
          href: "/admin/agencies",
          icon: Building2,
          active: pathname.startsWith("/admin/agencies"),
        },
        {
          label: "مدراء الفروع",
          href: "/admin/admins",
          icon: UserCheck,
          active: pathname.startsWith("/admin/admins"),
        },
        {
          label: "المواطنون",
          href: "/admin/citizens",
          icon: BookOpenCheck,
          active: pathname.startsWith("/admin/citizens"),
        },
        {
          label: "المستخدمون",
          href: "/admin/users",
          icon: Users,
          active: pathname.startsWith("/admin/users"),
        },
      ];
    }

    if (user.role === "ADMIN") {
      if (portalType === "passports") {
        return [
          {
            label: "لوحة التحكم",
            href: "/passports",
            icon: LayoutDashboard,
            active: pathname === "/passports",
          },
          {
            label: "طلبات الجوازات",
            href: "/passports/requests",
            icon: FileCheck2,
            active: pathname.startsWith("/passports/requests"),
          },
          {
            label: "الجوازات المصدرة",
            href: "/passports/issued",
            icon: BookOpenCheck,
            active: pathname.startsWith("/passports/issued"),
          },
          {
            label: "سجلات السفر",
            href: "/passports/travel-records",
            icon: Plane,
            active: pathname.startsWith("/passports/travel-records"),
          },
          {
            label: "التقارير",
            href: "/passports/reports",
            icon: BarChart3,
            active: pathname === "/passports/reports",
          },
          {
            label: "الموظفون",
            href: "/passports/employees",
            icon: Users,
            active: pathname === "/passports/employees",
          },
        ];
      }

      if (portalType === "traffic") {
        return [
          {
            label: "لوحة التحكم",
            href: "/traffic",
            icon: LayoutDashboard,
            active: pathname === "/traffic",
          },
          {
            label: "الموظفون",
            href: "/traffic/employees",
            icon: Users,
            active: pathname === "/traffic/employees",
          },
          {
            label: "التقارير",
            href: "/traffic/reports",
            icon: BarChart3,
            active: pathname === "/traffic/reports",
          },
          {
            label: "المخالفات",
            href: "/traffic/violations",
            icon: Car,
            active: pathname === "/traffic/violations",
          },
          {
            label: "رخص القيادة",
            href: "/traffic/licenses",
            icon: FileCheck2,
            active: pathname === "/traffic/licenses",
          },
          {
            label: "المركبات",
            href: "/traffic/vehicles",
            icon: BookOpenCheck,
            active: pathname === "/traffic/vehicles",
          },
        ];
      }

      if (portalType === "hospitals") {
        return [
          {
            label: "لوحة التحكم",
            href: "/hospitals",
            icon: LayoutDashboard,
            active: pathname === "/hospitals",
          },
          {
            label: "الكادر الطبي",
            href: "/hospitals/employees",
            icon: Users,
            active: pathname === "/hospitals/employees",
          },
          {
            label: "التقارير",
            href: "/hospitals/reports",
            icon: BarChart3,
            active: pathname === "/hospitals/reports",
          },
          {
            label: "السجل الطبي",
            href: "/hospitals/records",
            icon: FileCheck2,
            active: pathname === "/hospitals/records",
          },
          {
            label: "الوقائع الحيوية",
            href: "/hospitals/vital-events",
            icon: ScrollText,
            active: pathname === "/hospitals/vital-events",
          },
          {
            label: "الطوارئ",
            href: "/hospitals/emergency",
            icon: ShieldAlert,
            active: pathname === "/hospitals/emergency",
          },
        ];
      }

      return [
        {
          label: "لوحة التحكم",
          href: "/civil-registry",
          icon: LayoutDashboard,
          active: pathname === "/civil-registry",
        },
        {
          label: "طلبات الخدمة",
          href: "/civil-registry/requests",
          icon: FileCheck2,
          active: pathname.startsWith("/civil-registry/requests"),
        },
        {
          label: "التفعيلات",
          href: "/civil-registry/activations",
          icon: UserCheck,
          active: pathname.startsWith("/civil-registry/activations"),
        },
        {
          label: "البطاقات",
          href: "/civil-registry/id-cards",
          icon: CreditCard,
          active: pathname.startsWith("/civil-registry/id-cards"),
        },
        {
          label: "القيود العائلية",
          href: "/civil-registry/families",
          icon: Users,
          active: pathname.startsWith("/civil-registry/families"),
        },
        {
          label: "الوقائع الحيوية",
          href: "/civil-registry/vital-events",
          icon: ScrollText,
          active: pathname.startsWith("/civil-registry/vital-events"),
        },
        {
          label: "التقارير",
          href: "/civil-registry/reports",
          icon: BarChart3,
          active: pathname === "/civil-registry/reports",
        },
        {
          label: "الموظفون",
          href: "/civil-registry/employees",
          icon: Users,
          active: pathname === "/civil-registry/employees",
        },
      ];
    }

    if (portalType === "passports") {
      return [
        {
          label: "لوحة التحكم",
          href: "/passports",
          icon: LayoutDashboard,
          active: pathname === "/passports",
        },
        {
          label: "طلبات الجوازات",
          href: "/passports/requests",
          icon: FileCheck2,
          active: pathname.startsWith("/passports/requests"),
        },
        {
          label: "الجوازات المصدرة",
          href: "/passports/issued",
          icon: BookOpenCheck,
          active: pathname.startsWith("/passports/issued"),
        },
        {
          label: "سجلات السفر",
          href: "/passports/travel-records",
          icon: Plane,
          active: pathname.startsWith("/passports/travel-records"),
        },
      ];
    }

    if (portalType === "traffic") {
      return [
        {
          label: "لوحة التحكم",
          href: "/traffic",
          icon: LayoutDashboard,
          active: pathname === "/traffic",
        },
        {
          label: "المخالفات",
          href: "/traffic/violations",
          icon: Car,
          active: pathname === "/traffic/violations",
        },
        {
          label: "رخص القيادة",
          href: "/traffic/licenses",
          icon: FileCheck2,
          active: pathname === "/traffic/licenses",
        },
        {
          label: "المركبات",
          href: "/traffic/vehicles",
          icon: BookOpenCheck,
          active: pathname.startsWith("/traffic/vehicles"),
        },
      ];
    }

    if (portalType === "hospitals") {
      return [
        {
          label: "لوحة التحكم",
          href: "/hospitals",
          icon: LayoutDashboard,
          active: pathname === "/hospitals",
        },
        {
          label: "السجل الطبي",
          href: "/hospitals/records",
          icon: FileCheck2,
          active: pathname.startsWith("/hospitals/records"),
        },
        {
          label: "الطوارئ",
          href: "/hospitals/emergency",
          icon: ShieldAlert,
          active: pathname === "/hospitals/emergency",
        },
        {
          label: "الوقائع الحيوية",
          href: "/hospitals/vital-events",
          icon: ScrollText,
          active: pathname === "/hospitals/vital-events",
        },
      ];
    }

    return [
      {
        label: "لوحة التحكم",
        href: "/civil-registry",
        icon: LayoutDashboard,
        active: pathname === "/civil-registry",
      },
      {
        label: "التفعيلات",
        href: "/civil-registry/activations",
        icon: UserCheck,
        active: pathname.startsWith("/civil-registry/activations"),
      },
      {
        label: "طلبات الخدمة",
        href: "/civil-registry/requests",
        icon: FileCheck2,
        active: pathname.startsWith("/civil-registry/requests"),
      },
      {
        label: "البطاقات",
        href: "/civil-registry/id-cards",
        icon: CreditCard,
        active: pathname.startsWith("/civil-registry/id-cards"),
      },
      {
        label: "القيود العائلية",
        href: "/civil-registry/families",
        icon: Users,
        active: pathname.startsWith("/civil-registry/families"),
      },
      {
        label: "الوقائع الحيوية",
        href: "/civil-registry/vital-events",
        icon: ScrollText,
        active: pathname.startsWith("/civil-registry/vital-events"),
      },
    ];
  };

  const navItems = getNavItems();

  if (!isInitialized) {
    return <IntroSplash message="جارٍ التحقق من صلاحيات الجلسة..." />;
  }

  const hasLiveToken = typeof window !== "undefined" && Boolean(getToken());
  if (!isAuthenticated || user.role === "NONE" || !user.role || !hasLiveToken || redirectTarget) {
    return null;
  }

  const currentPeriod = new Intl.DateTimeFormat("ar-YE", {
    calendar: "gregory",
    month: "long",
    year: "numeric",
    numberingSystem: "latn",
  }).format(new Date());

  const roleLabel =
    user.role === "SUPER_ADMIN"
      ? "المشرف العام"
      : user.role === "ADMIN"
      ? "أدمن المؤسسة"
      : "موظف مختص";

  const branchDisplay =
    user.role === "SUPER_ADMIN"
      ? "الإشراف والرقابة المركزية"
      : user.branchName || user.agency || "";

  const userInitials = getUserInitials(user.fullName);

  const desktopPaddingClass = sidebarCollapsed ? "md:pr-[114px]" : "md:pr-[308px]";

  return (
    <div className="hw-canvas min-h-screen flex flex-col antialiased font-sans overflow-x-hidden">
      <AnimatePresence>
        {showWelcomeSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.1 : 0.25, ease: EASE_SMOOTH }}
            className="fixed inset-0 z-[200]"
          >
            <IntroSplash
              compact
              message={portalTitle}
              subtitle={`${portalSubtitle} - ${currentPeriod}`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <header className="md:hidden flex justify-between items-center w-full px-4 h-16 sticky top-0 z-40 bg-[#0B282A] dark:bg-[#151B1D] text-white border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <HwyatiLogo size={38} showText={false} iconClassName="text-[#E6F1EE]" />
            <div className="min-w-0">
              <span className="font-bold text-sm text-white block truncate">{portalTitle}</span>
              <span className="text-[10px] text-[#8E9B9D] block truncate">{user.fullName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openSettings}
            className="p-2 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="الإعدادات"
            title="الإعدادات والتفضيلات"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg text-[#FF5A52] hover:text-white hover:bg-[#FF5A52]/15 transition-colors cursor-pointer"
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-[55] hw-dialog-scrim"
          />
        )}
      </AnimatePresence>

      <aside
        className={`hw-sidebar fixed z-[60] bg-[#0B282A] dark:bg-[#151B1D] border border-white/[0.08] shadow-none text-white flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          top-0 bottom-0 w-72 right-0
          md:top-4 md:bottom-4 md:rounded-2xl md:right-4
          ${sidebarCollapsed ? "md:w-[82px]" : "md:w-[272px]"}
          ${mobileMenuOpen ? "translate-x-0" : "translate-x-full md:translate-x-0"}`}
      >
        <div
          className={`relative flex items-center border-b border-[#8E8F90]/15 transition-all duration-300 ${
            sidebarCollapsed ? "md:flex-col md:gap-3 md:px-3 md:py-5 p-5" : "justify-between gap-3 p-5"
          }`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? "md:justify-center" : ""}`}>
            <div className="flex items-center justify-center shrink-0">
              <HwyatiLogo size={40} showText={false} iconClassName="text-[#E6F1EE]" />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? "md:hidden" : ""}`}>
              <h1 className="text-sm font-extrabold text-white tracking-tight truncate">
                {portalTitle}
              </h1>
              <p className="text-[11px] text-[#8E9B9D] font-medium truncate mt-0.5">
                {portalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? "توسيع القائمة الجانبية" : "طيّ القائمة إلى شريط أيقونات"}
            aria-label={sidebarCollapsed ? "توسيع القائمة الجانبية" : "طيّ القائمة"}
            className="hidden md:flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white transition-all cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelRightOpen className="w-4 h-4" />
            ) : (
              <PanelRightClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav
          className={`flex-1 py-4 flex flex-col gap-1.5 px-3 ${
            sidebarCollapsed ? "md:overflow-visible overflow-y-auto" : "overflow-y-auto hw-no-scrollbar"
          }`}
        >
          {!sidebarCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-bold text-[#8E8F90]/80 uppercase tracking-wider">
              القائمة
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const showTooltip = sidebarCollapsed && hoveredNavHref === item.href;

            return (
              <div
                key={item.href}
                className="relative"
                onMouseEnter={() => setHoveredNavHref(item.href)}
                onMouseLeave={() => setHoveredNavHref(null)}
              >
                <Link
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={item.label}
                  className={`relative flex items-center rounded-xl text-sm font-medium transition-colors duration-200 ${
                    sidebarCollapsed
                      ? "md:justify-center md:px-0 md:py-3 px-3.5 py-2.5 gap-3"
                      : "gap-3 px-3.5 py-2.5"
                  } ${
                    item.active
                      ? "text-white font-bold"
                      : "text-[#8E9B9D] hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="activePortalNav"
                      transition={
                        prefersReduced
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                      className="absolute inset-0 rounded-xl bg-[#147A77] dark:bg-[#178A86] border border-white/12"
                    />
                  )}

                  <Icon
                    className={`relative z-10 w-5 h-5 shrink-0 transition-colors ${
                      item.active ? "text-white" : "text-[#8E8F90]"
                    }`}
                  />
                  <span
                    className={`relative z-10 truncate ${
                      sidebarCollapsed ? "md:hidden" : ""
                    }`}
                  >
                    {item.label}
                  </span>
                  {item.active && (
                    <span
                      className={`relative z-10 hw-gold-dot shrink-0 ${
                        sidebarCollapsed ? "md:absolute md:top-2 md:end-2 ms-auto" : "ms-auto"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </Link>

                <AnimatePresence>
                  {showTooltip && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 8, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 6, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                      className="hidden md:flex items-center gap-2 pointer-events-none absolute top-1/2 -translate-y-1/2 z-[80] whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold shadow-none border border-white/[0.08] bg-[#192022] text-[#F4F7F7] right-[calc(100%+14px)]"
                    >
                      <span>{item.label}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>
      </aside>

      <main
        className={`flex-1 min-h-screen flex flex-col transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${desktopPaddingClass}`}
      >
        <div className="sticky top-16 md:top-0 z-30 px-4 md:px-8 pt-3 md:pt-4">
          <header className="hw-glass-card rounded-2xl px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ServiceIconTile icon={Layers} size="sm" tone="teal" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-extrabold text-[#163D42] dark:text-[#F4F7F7] truncate">
                    {portalTitle}
                  </h2>
                  <span className="hidden sm:inline-block text-[11px] font-medium text-[#6D898A] dark:text-[#8E9B9D] tabular-nums shrink-0">
                    {currentPeriod}
                  </span>
                </div>
                <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] truncate">
                  {portalSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 ms-auto">
              {branchDisplay && (
                <div
                  title={branchDisplay}
                  className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08] text-xs max-w-[260px]"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#147A77] dark:text-[#8E9B9D] shrink-0" />
                  <span className="font-semibold text-[#163D42] dark:text-[#F4F7F7] truncate">
                    {branchDisplay}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2.5 px-2.5 py-1 rounded-xl bg-[#F0F5F4] dark:bg-[#212A2D] border border-[#E2EAE7] dark:border-white/[0.08]">
                <div className="w-8 h-8 rounded-full bg-[#0C4A4E] dark:bg-[#178A86] border border-white/15 flex items-center justify-center font-bold text-white text-xs shrink-0">
                  {userInitials}
                </div>
                <div className="hidden sm:block min-w-0 max-w-[180px]">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#163D42] dark:text-[#F4F7F7] truncate">
                      {user.fullName}
                    </p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-md font-bold shrink-0 ${
                        user.role === "SUPER_ADMIN"
                          ? "hw-gold-badge"
                          : user.role === "ADMIN"
                          ? "bg-white dark:bg-[#283336] text-[#0C4A4E] dark:text-[#F4F7F7] border border-[#E2EAE7] dark:border-white/[0.08]"
                          : "bg-white dark:bg-[#283336] text-[#456A6D] dark:text-[#8E9B9D] border border-[#E2EAE7] dark:border-white/[0.08]"
                      }`}
                    >
                      {roleLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#8E9B9D] truncate">
                    {user.jobTitle || branchDisplay}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openSettings}
                title="الإعدادات والتفضيلات"
                aria-label="الإعدادات والتفضيلات"
                className="hw-pill-btn !px-3 !py-2 text-xs"
              >
                <Settings className="w-4 h-4 text-[#2C2C2E] dark:text-white" />
                <span className="hidden xl:inline">الإعدادات</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#C8433E] dark:text-[#FF5A52] bg-[#FFF0E7]/70 dark:bg-[#FF5A52]/10 hover:bg-[#FFF0E7] dark:hover:bg-[#FF5A52]/18 border border-[#C8433E]/20 dark:border-[#FF5A52]/25 transition-colors active:scale-[0.98] cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">خروج</span>
              </button>
            </div>
          </header>
        </div>

        {inactivityWarning && (
          <div className="px-4 md:px-8 pt-3">
            <div
              role="alert"
              className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#192022] border border-[#C29B48]/35 dark:border-[#D9B462]/30 shadow-none px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#163D42] dark:text-[#F4F7F7]"
            >
              <span
                className="hw-gold-accent-line absolute top-0 inset-x-0 rounded-none"
                aria-hidden="true"
              />
              <div className="flex items-center gap-2.5 font-semibold">
                <span className="hw-gold-badge inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[#C29B48] dark:text-[#D9B462]" />
                  <span>تنبيه الجلسة</span>
                </span>
                <span>
                  سيتم تسجيل خروجك تلقائياً خلال دقيقتين بسبب عدم النشاط.
                </span>
              </div>
              <button
                type="button"
                onClick={extendSession}
                className="px-3.5 py-1.5 rounded-xl bg-[#0C4A4E] hover:bg-[#093A3D] dark:bg-[#178A86] dark:hover:bg-[#147A77] text-white font-bold transition-colors cursor-pointer"
              >
                الاستمرار في الجلسة
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 p-4 md:p-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </div>
      </main>

      <SettingsModal />
    </div>
  );
}
