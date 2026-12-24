import type { AgencyType, RoleType } from "@/context/AuthContext";

export type PortalType = "admin" | "civil-registry" | "passports" | "traffic" | "hospitals";

// Seeded Organization UUIDs in Huwiyati.API (OrganizationSeeder / DbInitializer).
export const AGENCY_ORGANIZATION_IDS: Record<Exclude<AgencyType, "وزارة الداخلية">, string> = {
  "الأحوال المدنية": "018f7d9a-0000-7000-8000-000000000010",
  "الجوازات": "018f7d9a-0000-7000-8000-000000000020",
  "المرور": "018f7d9a-0000-7000-8000-000000000030",
  "المستشفيات": "018f7d9a-0000-7000-8000-000000000040",
};

export const PORTAL_TO_AGENCY: Record<PortalType, AgencyType> = {
  admin: "وزارة الداخلية",
  "civil-registry": "الأحوال المدنية",
  passports: "الجوازات",
  traffic: "المرور",
  hospitals: "المستشفيات",
};

export const AGENCY_TO_PORTAL: Record<AgencyType, PortalType> = {
  "وزارة الداخلية": "admin",
  "الأحوال المدنية": "civil-registry",
  "الجوازات": "passports",
  "المرور": "traffic",
  "المستشفيات": "hospitals",
};

export function getOrganizationIdForAgency(agency: AgencyType): string | undefined {
  if (agency === "وزارة الداخلية") return undefined;
  return AGENCY_ORGANIZATION_IDS[agency];
}

export function resolveAgencyFromOrganization(
  organizationId?: string | null,
  organizationName?: string | null
): AgencyType | null {
  if (organizationId) {
    const normalizedId = organizationId.trim().toLowerCase();
    for (const [agency, orgId] of Object.entries(AGENCY_ORGANIZATION_IDS)) {
      if (orgId === normalizedId) {
        return agency as AgencyType;
      }
    }
  }

  if (organizationName) {
    const name = organizationName.trim();
    if (name.includes("أحوال") || name.includes("الأحوال") || name.includes("السجل المدني") || name.includes("المدنية")) {
      return "الأحوال المدنية";
    }
    if (name.includes("جوازات") || name.includes("الجوازات") || name.includes("هجرة") || name.includes("الهجرة") || name.includes("الجنسية")) {
      return "الجوازات";
    }
    if (name.includes("مرور") || name.includes("المرور") || name.includes("السير")) {
      return "المرور";
    }
    if (name.includes("مستشف") || name.includes("صحة") || name.includes("طب")) {
      return "المستشفيات";
    }
  }

  return null;
}

export function getPortalPathForUser(role: RoleType, agency: AgencyType): string {
  if (role === "NONE" || !role) return "/login";
  if (role === "SUPER_ADMIN") return "/admin";
  const portal = AGENCY_TO_PORTAL[agency];
  return portal && portal !== "admin" ? `/${portal}` : "/login";
}

export const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  Pending: {
    label: "قيد الانتظار",
    bg: "bg-[#F6F8F7] dark:bg-[#D9B462]/12",
    text: "text-[#0C4A4E] dark:text-[#D9B462]",
    border: "border-[#D8E5E2] dark:border-[#D9B462]/28",
    dot: "bg-[#C29B48] dark:bg-[#D9B462]",
  },
  UnderReview: {
    label: "قيد المراجعة",
    bg: "bg-[#F0F5F4] dark:bg-[#178A86]/14",
    text: "text-[#147A77] dark:text-[#6ED3CE]",
    border: "border-[#BFE5DF] dark:border-[#178A86]/30",
    dot: "bg-[#C29B48] dark:bg-[#D9B462]",
  },
  Approved: {
    label: "معتمد",
    bg: "bg-[#E5F7EE] dark:bg-[#20C373]/14",
    text: "text-[#126B58] dark:text-[#20C373]",
    border: "border-[#A8E2C7] dark:border-[#20C373]/28",
    dot: "bg-[#126B58] dark:bg-[#20C373]",
  },
  Rejected: {
    label: "مرفوض",
    bg: "bg-[#FCECEB] dark:bg-[#FF5A52]/14",
    text: "text-[#C8433E] dark:text-[#FF5A52]",
    border: "border-[#F5C2BF] dark:border-[#FF5A52]/28",
    dot: "bg-[#C8433E] dark:bg-[#FF5A52]",
  },
  Issued: {
    label: "تم الإصدار",
    bg: "bg-[#E6F1EE] dark:bg-[#178A86]/16",
    text: "text-[#147A77] dark:text-[#6ED3CE]",
    border: "border-[#BFE5DF] dark:border-[#178A86]/30",
    dot: "bg-[#147A77] dark:bg-[#178A86]",
  },
  Completed: {
    label: "مكتمل",
    bg: "bg-[#E5F7EE] dark:bg-[#20C373]/14",
    text: "text-[#126B58] dark:text-[#20C373]",
    border: "border-[#A8E2C7] dark:border-[#20C373]/28",
    dot: "bg-[#126B58] dark:bg-[#20C373]",
  },
  Active: {
    label: "سارٍ / نشط",
    bg: "bg-[#E5F7EE] dark:bg-[#20C373]/14",
    text: "text-[#126B58] dark:text-[#20C373]",
    border: "border-[#A8E2C7] dark:border-[#20C373]/28",
    dot: "bg-[#126B58] dark:bg-[#20C373]",
  },
  Expired: {
    label: "منتهي",
    bg: "bg-[#FCECEB] dark:bg-[#FF5A52]/14",
    text: "text-[#C8433E] dark:text-[#FF5A52]",
    border: "border-[#F5C2BF] dark:border-[#FF5A52]/28",
    dot: "bg-[#C8433E] dark:bg-[#FF5A52]",
  },
  Suspended: {
    label: "موقوف",
    bg: "bg-[#FCECEB] dark:bg-[#FF5A52]/14",
    text: "text-[#C8433E] dark:text-[#FF5A52]",
    border: "border-[#F5C2BF] dark:border-[#FF5A52]/28",
    dot: "bg-[#C8433E] dark:bg-[#FF5A52]",
  },
};
