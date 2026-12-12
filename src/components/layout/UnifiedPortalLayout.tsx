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
const SIDEBAR_COLLAPSED_KEY = "hwyati_v22_sidebar_collapsed";
const INTRO_SPLASH_SESSION_KEY = "hwyati_v22_intro_seen";
const EASE_V22 = [0.22, 1, 0.36, 1] as const;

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
  const { language, openSettings } = useSettings();
  const { confirm } = useNotification();
  const isRtl = language === "ar";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hoveredNavHref, setHoveredNavHref] = useState<string | null>(null);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(false);

  // Restore sidebar rail state from localStorage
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

    // Expired JWT with no refresh token cannot recover — force login immediately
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

  // Strict Role, Agency, Token-Validity, and Sub-Route Boundary Guard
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

  // Quick 650ms first-visit-per-session welcome splash once authorized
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

  // Dynamically sync and verify live branch details from backend lookup when authorized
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
      title: "تسجيل الخروج من البوابة",
      message: "هل أنت متأكد من رغبتك في إنهاء الجلسة وتسجيل الخروج من بوابة المنظومة؟",
      type: "danger",
      icon: <LogOut className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
      confirmText: "تأكيد تسجيل الخروج",
      cancelText: "البقاء في البوابة",
    });

    if (!isConfirmed) return;

    logout({ reason: "manual", redirect: true });
  };

  // Determine navigation items based on Role and PortalType
  const getNavItems = () => {
    // 1. Super Admin Level
    if (user.role === "SUPER_ADMIN") {
      return [
        {
          label: "لوحة القيادة المركزية",
          href: "/admin",
          icon: LayoutDashboard,
          active: pathname === "/admin",
        },
        {
          label: "إدارة الهيئات والفروع",
          href: "/admin/agencies",
          icon: Building2,
          active: pathname.startsWith("/admin/agencies"),
        },
        {
          label: "تكليف وإدارة مدراء الفروع",
          href: "/admin/admins",
          icon: UserCheck,
          active: pathname.startsWith("/admin/admins"),
        },
        {
          label: "السجل المركزي للمواطنين",
          href: "/admin/citizens",
          icon: BookOpenCheck,
          active: pathname.startsWith("/admin/citizens"),
        },
        {
          label: "حسابات المستخدمين الرقمية",
          href: "/admin/users",
          icon: Users,
          active: pathname.startsWith("/admin/users"),
        },
      ];
    }

    // 2. Agency Admin (Level 2 - Branch / Agency Director)
    if (user.role === "ADMIN") {
      if (portalType === "passports") {
        return [
          {
            label: "لوحة تحكم ومؤشرات الفرع",
            href: "/passports",
            icon: LayoutDashboard,
            active: pathname === "/passports",
          },
          {
            label: "معالجة طلبات الجوازات",
            href: "/passports/requests",
            icon: FileCheck2,
            active: pathname.startsWith("/passports/requests"),
          },
          {
            label: "سجل الجوازات الإلكترونية والإصدار",
            href: "/passports/issued",
            icon: BookOpenCheck,
            active: pathname.startsWith("/passports/issued"),
          },
          {
            label: "الرقابة بالمنافذ وسجلات السفر",
            href: "/passports/travel-records",
            icon: Plane,
            active: pathname.startsWith("/passports/travel-records"),
          },
          {
            label: "تقارير وإحصائيات السفر",
            href: "/passports/reports",
            icon: BarChart3,
            active: pathname === "/passports/reports",
          },
          {
            label: "إدارة ضباط وموظفي الفرع",
            href: "/passports/employees",
            icon: Users,
            active: pathname === "/passports/employees",
          },
        ];
      }

      if (portalType === "traffic") {
        return [
          {
            label: "لوحة تحكم ومؤشرات المرور",
            href: "/traffic",
            icon: LayoutDashboard,
            active: pathname === "/traffic",
          },
          {
            label: "إدارة ضباط ودوريات المرور",
            href: "/traffic/employees",
            icon: Users,
            active: pathname === "/traffic/employees",
          },
          {
            label: "تقارير الحوادث والمخالفات",
            href: "/traffic/reports",
            icon: BarChart3,
            active: pathname === "/traffic/reports",
          },
          {
            label: "إدارة المركبات والمخالفات",
            href: "/traffic/violations",
            icon: Car,
            active: pathname === "/traffic/violations",
          },
          {
            label: "رخص القيادة الذكية",
            href: "/traffic/licenses",
            icon: FileCheck2,
            active: pathname === "/traffic/licenses",
          },
          {
            label: "سجل المركبات والملكيات",
            href: "/traffic/vehicles",
            icon: BookOpenCheck,
            active: pathname === "/traffic/vehicles",
          },
        ];
      }

      if (portalType === "hospitals") {
        return [
          {
            label: "لوحة تحكم ومؤشرات المستشفى",
            href: "/hospitals",
            icon: LayoutDashboard,
            active: pathname === "/hospitals",
          },
          {
            label: "إدارة الأطباء والكادر الطبي",
            href: "/hospitals/employees",
            icon: Users,
            active: pathname === "/hospitals/employees",
          },
          {
            label: "تقارير وإحصائيات المستشفى",
            href: "/hospitals/reports",
            icon: BarChart3,
            active: pathname === "/hospitals/reports",
          },
          {
            label: "السجل الطبي الموحد (EHR)",
            href: "/hospitals/records",
            icon: FileCheck2,
            active: pathname === "/hospitals/records",
          },
          {
            label: "تسجيل الوقائع الحيوية",
            href: "/hospitals/vital-events",
            icon: ScrollText,
            active: pathname === "/hospitals/vital-events",
          },
          {
            label: "طوارئ وفرز سريع",
            href: "/hospitals/emergency",
            icon: ShieldAlert,
            active: pathname === "/hospitals/emergency",
          },
        ];
      }

      // Civil Registry Admin
      return [
        {
          label: "لوحة تحكم ومؤشرات الفرع",
          href: "/civil-registry",
          icon: LayoutDashboard,
          active: pathname === "/civil-registry",
        },
        {
          label: "معالجة الطلبات والمعاملات",
          href: "/civil-registry/requests",
          icon: FileCheck2,
          active: pathname.startsWith("/civil-registry/requests"),
        },
        {
          label: "التفعيل البيومتري والحضوري",
          href: "/civil-registry/activations",
          icon: UserCheck,
          active: pathname.startsWith("/civil-registry/activations"),
        },
        {
          label: "إدارة البطاقات الشخصية",
          href: "/civil-registry/id-cards",
          icon: CreditCard,
          active: pathname.startsWith("/civil-registry/id-cards"),
        },
        {
          label: "القيود والبطاقات العائلية",
          href: "/civil-registry/families",
          icon: Users,
          active: pathname.startsWith("/civil-registry/families"),
        },
        {
          label: "توثيق الوقائع الحيوية",
          href: "/civil-registry/vital-events",
          icon: ScrollText,
          active: pathname.startsWith("/civil-registry/vital-events"),
        },
        {
          label: "التقارير والإحصائيات الرسمية",
          href: "/civil-registry/reports",
          icon: BarChart3,
          active: pathname === "/civil-registry/reports",
        },
        {
          label: "إدارة موظفي الفرع والصلاحيات",
          href: "/civil-registry/employees",
          icon: Users,
          active: pathname === "/civil-registry/employees",
        },
      ];
    }

    // 3. Operational Officer (Level 3 - Operations & Frontline)
    if (portalType === "passports") {
      return [
        {
          label: "لوحة تحكم الجوازات",
          href: "/passports",
          icon: LayoutDashboard,
          active: pathname === "/passports",
        },
        {
          label: "معالجة طلبات الجوازات",
          href: "/passports/requests",
          icon: FileCheck2,
          active: pathname.startsWith("/passports/requests"),
        },
        {
          label: "سجل الجوازات الإلكترونية المعتمدة",
          href: "/passports/issued",
          icon: BookOpenCheck,
          active: pathname.startsWith("/passports/issued"),
        },
        {
          label: "الرقابة بالمنافذ وسجلات السفر",
          href: "/passports/travel-records",
          icon: Plane,
          active: pathname.startsWith("/passports/travel-records"),
        },
      ];
    }

    if (portalType === "traffic") {
      return [
        {
          label: "لوحة تحكم ومؤشرات المرور",
          href: "/traffic",
          icon: LayoutDashboard,
          active: pathname === "/traffic",
        },
        {
          label: "المركبات وقيد المخالفات",
          href: "/traffic/violations",
          icon: Car,
          active: pathname === "/traffic/violations",
        },
        {
          label: "رخص القيادة الذكية",
          href: "/traffic/licenses",
          icon: FileCheck2,
          active: pathname === "/traffic/licenses",
        },
        {
          label: "سجل المركبات والملكيات",
          href: "/traffic/vehicles",
          icon: BookOpenCheck,
          active: pathname.startsWith("/traffic/vehicles"),
        },
      ];
    }

    if (portalType === "hospitals") {
      return [
        {
          label: "لوحة تحكم ومؤشرات المستشفى",
          href: "/hospitals",
          icon: LayoutDashboard,
          active: pathname === "/hospitals",
        },
        {
          label: "السجل الطبي الموحد (EHR)",
          href: "/hospitals/records",
          icon: FileCheck2,
          active: pathname.startsWith("/hospitals/records"),
        },
        {
          label: "طوارئ وفرز سريع",
          href: "/hospitals/emergency",
          icon: ShieldAlert,
          active: pathname === "/hospitals/emergency",
        },
        {
          label: "تسجيل الوقائع الحيوية",
          href: "/hospitals/vital-events",
          icon: ScrollText,
          active: pathname === "/hospitals/vital-events",
        },
      ];
    }

    // Civil Registry Officer
    return [
      {
        label: "لوحة تحكم السجل المدني",
        href: "/civil-registry",
        icon: LayoutDashboard,
        active: pathname === "/civil-registry",
      },
      {
        label: "التفعيل البيومتري والحضوري",
        href: "/civil-registry/activations",
        icon: UserCheck,
        active: pathname.startsWith("/civil-registry/activations"),
      },
      {
        label: "معالجة الطلبات والمعاملات",
        href: "/civil-registry/requests",
        icon: FileCheck2,
        active: pathname.startsWith("/civil-registry/requests"),
      },
      {
        label: "إدارة البطاقات الشخصية",
        href: "/civil-registry/id-cards",
        icon: CreditCard,
        active: pathname.startsWith("/civil-registry/id-cards"),
      },
      {
        label: "القيود والبطاقات العائلية",
        href: "/civil-registry/families",
        icon: Users,
        active: pathname.startsWith("/civil-registry/families"),
      },
      {
        label: "توثيق الوقائع الحيوية",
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

  const roleLabel =
    user.role === "SUPER_ADMIN"
      ? "سوبر أدمن"
      : user.role === "ADMIN"
      ? "أدمن المؤسسة"
      : "موظف مختص";

  const branchDisplay =
    user.role === "SUPER_ADMIN"
      ? "الإشراف والرقابة المركزية"
      : user.branchName || user.agency || "الفرع الرئيسي المعتمد";

  const userInitials = getUserInitials(user.fullName);

  // Desktop main offset for floating sidebar (16px outer gap + sidebar width + 16px breathing room)
  const desktopPaddingClass = sidebarCollapsed
    ? isRtl
      ? "md:pr-[114px]"
      : "md:pl-[114px]"
    : isRtl
    ? "md:pr-[308px]"
    : "md:pl-[308px]";

  return (
    <div className="v22-canvas min-h-screen flex flex-col antialiased font-sans overflow-x-hidden">
      {/* Quick 650ms first-visit-per-session welcome splash */}
      <AnimatePresence>
        {showWelcomeSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.1 : 0.25, ease: EASE_V22 }}
            className="fixed inset-0 z-[200]"
          >
            <IntroSplash
              compact
              message={`مرحباً بك في ${portalTitle}`}
              subtitle={portalSubtitle}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Header Bar */}
      <header className="md:hidden flex justify-between items-center w-full px-4 h-16 sticky top-0 z-40 bg-[#052F31]/95 backdrop-blur-xl text-white border-b border-[#BFE5DF]/15 shadow-lg">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <HwyatiLogo size={30} showText={false} />
            <div className="min-w-0">
              <span className="font-bold text-sm text-white block truncate">{portalTitle}</span>
              <span className="text-[10px] text-[#BFE5DF]/80 block truncate">{user.fullName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openSettings}
            className="p-2 rounded-xl text-[#BFE5DF] hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="الإعدادات"
            title="الإعدادات والتفضيلات"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-xl text-rose-300 hover:text-rose-100 hover:bg-rose-500/15 transition-colors cursor-pointer"
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-[55] bg-[#031F21]/65 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      {/* Floating Collapsible Dark-Teal Sidebar (Desktop Floating Rail/Card + Mobile Drawer) */}
      <aside
        className={`v22-sidebar fixed z-[60] text-white flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          top-0 bottom-0 w-72 ${isRtl ? "right-0" : "left-0"}
          md:top-4 md:bottom-4 md:rounded-3xl ${isRtl ? "md:right-4" : "md:left-4"}
          ${sidebarCollapsed ? "md:w-[82px]" : "md:w-[272px]"}
          ${
            mobileMenuOpen
              ? "translate-x-0"
              : isRtl
              ? "translate-x-full md:translate-x-0"
              : "-translate-x-full md:translate-x-0"
          }`}
      >
        {/* Top Rim Highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-6 h-px bg-gradient-to-r from-transparent via-[#BFE5DF]/60 to-transparent"
        />

        {/* Brand Header (Clean: Logo, Title & Collapse Toggle — NO user card) */}
        <div
          className={`relative flex items-center border-b border-[#BFE5DF]/12 transition-all duration-300 ${
            sidebarCollapsed ? "md:flex-col md:gap-3 md:px-3 md:py-5 p-5" : "justify-between gap-3 p-5"
          }`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? "md:justify-center" : ""}`}>
            <div className="w-11 h-11 rounded-2xl bg-[#0C4A4E]/90 flex items-center justify-center border border-[#BFE5DF]/30 shadow-inner p-1.5 shrink-0">
              <HwyatiLogo size={32} showText={false} />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? "md:hidden" : ""}`}>
              <h1 className="text-sm font-extrabold text-white tracking-tight truncate">
                {portalTitle}
              </h1>
              <p className="text-[11px] text-[#BFE5DF]/80 font-medium truncate mt-0.5">
                {portalSubtitle}
              </p>
            </div>
          </div>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? "توسيع القائمة الجانبية" : "طيّ القائمة إلى شريط أيقونات"}
            aria-label={sidebarCollapsed ? "توسيع القائمة الجانبية" : "طيّ القائمة"}
            className="hidden md:flex items-center justify-center w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 border border-[#BFE5DF]/15 text-[#BFE5DF] hover:text-white transition-all cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelRightOpen className="w-4 h-4" />
            ) : (
              <PanelRightClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <nav
          className={`flex-1 py-4 flex flex-col gap-1.5 px-3 ${
            sidebarCollapsed ? "md:overflow-visible overflow-y-auto" : "overflow-y-auto v22-no-scrollbar"
          }`}
        >
          {!sidebarCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-bold text-[#BFE5DF]/45 uppercase tracking-wider">
              القوائم التشغيلية والخدمات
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
                  className={`relative flex items-center rounded-2xl text-sm font-medium transition-colors duration-200 ${
                    sidebarCollapsed
                      ? "md:justify-center md:px-0 md:py-3 px-3.5 py-2.5 gap-3"
                      : "gap-3 px-3.5 py-2.5"
                  } ${
                    item.active
                      ? "text-white font-bold"
                      : "text-white/72 hover:text-white hover:bg-white/8"
                  }`}
                >
                  {/* Animated Active Pill */}
                  {item.active && (
                    <motion.span
                      layoutId="activePortalNav"
                      transition={
                        prefersReduced
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                      className="absolute inset-0 rounded-2xl bg-gradient-to-l from-[#178A86]/90 via-[#147A77]/80 to-[#0C4A4E]/95 border border-[#BFE5DF]/30 shadow-[0_8px_22px_-8px_rgba(23,138,134,0.85)]"
                    />
                  )}

                  <Icon
                    className={`relative z-10 w-5 h-5 shrink-0 transition-colors ${
                      item.active ? "text-[#BFE5DF]" : "text-white/65"
                    }`}
                  />
                  <span
                    className={`relative z-10 truncate ${
                      sidebarCollapsed ? "md:hidden" : ""
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>

                {/* Floating Glass Tooltip in Slim Icon Rail Mode */}
                <AnimatePresence>
                  {showTooltip && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: isRtl ? 8 : -8, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: isRtl ? 6 : -6, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: EASE_V22 }}
                      className={`hidden md:flex items-center gap-2 pointer-events-none absolute top-1/2 -translate-y-1/2 z-[80] whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold shadow-2xl border border-[#BFE5DF]/25 bg-[#052F31]/95 text-white backdrop-blur-xl ${
                        isRtl ? "right-[calc(100%+14px)]" : "left-[calc(100%+14px)]"
                      }`}
                    >
                      <span>{item.label}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Subtle Bottom Portal Pill (No user card — keeps sidebar ultra-clean) */}
        <div className="p-3 border-t border-[#BFE5DF]/10">
          <div
            className={`flex items-center rounded-2xl bg-white/5 border border-[#BFE5DF]/10 px-3 py-2 text-[11px] text-[#BFE5DF]/80 ${
              sidebarCollapsed ? "md:justify-center md:px-0" : "justify-between"
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)] shrink-0" />
              <span className={sidebarCollapsed ? "md:hidden" : "font-semibold"}>
                نظام هويتي متصل
              </span>
            </span>
            {!sidebarCollapsed && (
              <span className="text-[10px] font-mono text-[#BFE5DF]/60">V22</span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-h-screen flex flex-col transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${desktopPaddingClass}`}
      >
        {/* Top Floating Glassmorphic Header & User Profile Strip */}
        <div className="sticky top-16 md:top-0 z-30 px-4 md:px-8 pt-3 md:pt-4">
          <header className="v22-glass-card rounded-2xl px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            {/* Portal Context Identity (Left / Start) */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E6F1EE] to-[#BFE5DF]/65 dark:from-[#0C4A4E] dark:to-[#07383B] text-[#0C4A4E] dark:text-[#BFE5DF] border border-[#BFE5DF]/60 dark:border-[#BFE5DF]/20 flex items-center justify-center shrink-0 shadow-xs">
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-[#163D42] dark:text-[#F1F6F4] truncate">
                  {portalTitle}
                </h2>
                <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 truncate">
                  {portalSubtitle}
                </p>
              </div>
            </div>

            {/* User Profile Strip + Settings & Logout Actions (Right / End) */}
            <div className="flex items-center gap-2.5 sm:gap-3 ms-auto">
              {/* Branch Pill */}
              <div
                title={branchDisplay}
                className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F1F6F4]/90 dark:bg-[#07383B]/80 border border-[#E7EEEB] dark:border-[#BFE5DF]/15 text-xs max-w-[260px]"
              >
                <Building2 className="w-3.5 h-3.5 text-[#147A77] dark:text-[#BFE5DF] shrink-0" />
                <span className="font-semibold text-[#163D42] dark:text-[#E6F1EE] truncate">
                  {branchDisplay}
                </span>
              </div>

              {/* User Avatar, Name, Job Title & Role Badge */}
              <div className="flex items-center gap-2.5 px-2.5 py-1 rounded-2xl bg-white/70 dark:bg-[#07383B]/70 border border-[#E7EEEB] dark:border-[#BFE5DF]/15">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0C4A4E] to-[#052F31] dark:from-[#178A86] dark:to-[#0C4A4E] border border-[#BFE5DF]/40 flex items-center justify-center font-bold text-white text-xs shrink-0 shadow-xs">
                  {userInitials}
                </div>
                <div className="hidden sm:block min-w-0 max-w-[180px]">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#163D42] dark:text-white truncate">
                      {user.fullName}
                    </p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                        user.role === "SUPER_ADMIN"
                          ? "bg-[#052F31] text-[#BFE5DF] border border-[#BFE5DF]/25"
                          : user.role === "ADMIN"
                          ? "bg-[#E6F1EE] text-[#0C4A4E] border border-[#BFE5DF] dark:bg-[#0C4A4E] dark:text-[#BFE5DF] dark:border-[#BFE5DF]/25"
                          : "bg-[#FFF1E7] text-[#EA580C] border border-[#F97316]/25 dark:bg-[#F97316]/15 dark:text-[#FDBA74]"
                      }`}
                    >
                      {roleLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#456A6D] dark:text-[#BFE5DF]/75 truncate">
                    {user.jobTitle || branchDisplay}
                  </p>
                </div>
              </div>

              {/* Settings Button */}
              <button
                type="button"
                onClick={openSettings}
                title="الإعدادات والتفضيلات"
                aria-label="الإعدادات والتفضيلات"
                className="v22-pill-btn !px-3 !py-2 text-xs"
              >
                <Settings className="w-4 h-4 text-[#0C4A4E] dark:text-[#BFE5DF]" />
                <span className="hidden xl:inline">الإعدادات</span>
              </button>

              {/* Logout Button */}
              <button
                type="button"
                onClick={handleLogout}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold text-rose-700 dark:text-rose-200 bg-rose-50/90 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200/80 dark:border-rose-800/50 transition-all active:scale-[0.98] cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">خروج</span>
              </button>
            </div>
          </header>
        </div>

        {/* Inactivity Warning Banner (shown at 28 min before 30-min auto-logout) */}
        {inactivityWarning && (
          <div className="px-4 md:px-8 pt-3">
            <div
              role="alert"
              className="rounded-2xl bg-amber-50/95 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/50 backdrop-blur-md px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-100 shadow-sm"
            >
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  تنبيه أمني: سيتم تسجيل خروجك تلقائياً خلال دقيقتين بسبب عدم النشاط.
                </span>
              </div>
              <button
                type="button"
                onClick={extendSession}
                className="px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-bold transition-colors cursor-pointer"
              >
                الاستمرار في الجلسة
              </button>
            </div>
          </div>
        )}

        {/* Portal Body Content wrapped in smooth PageTransition */}
        <div className="flex-1 p-4 md:p-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </div>
      </main>

      {/* Central System & Appearance Settings Modal */}
      <SettingsModal />
    </div>
  );
}
