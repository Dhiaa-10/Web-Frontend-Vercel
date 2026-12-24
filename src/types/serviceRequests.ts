export type RequestStatus =
  | "Pending"
  | "UnderReview"
  | "Approved"
  | "Rejected"
  | "Issued"
  | "Cancelled";

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  Pending: "قيد الانتظار",
  UnderReview: "قيد المراجعة الفنية",
  Approved: "تم الاعتماد",
  Rejected: "مرفوض",
  Issued: "تم الإصدار والطباعة",
  Cancelled: "ملغي",
};

export const REQUEST_STATUS_COLORS: Record<
  RequestStatus,
  { bg: string; text: string; border: string; badge: string }
> = {
  Pending: {
    bg: "bg-[#FAF6EC] dark:bg-[#D9B462]/12",
    text: "text-[#8E6B23] dark:text-[#D9B462]",
    border: "border-[#E5D5AD] dark:border-[#D9B462]/28",
    badge:
      "bg-[#FAF6EC] text-[#8E6B23] border-[#E5D5AD] dark:bg-[#D9B462]/14 dark:text-[#D9B462] dark:border-[#D9B462]/30",
  },
  UnderReview: {
    bg: "bg-sky-50 dark:bg-sky-400/12",
    text: "text-sky-800 dark:text-sky-300",
    border: "border-sky-200 dark:border-sky-400/28",
    badge:
      "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-400/14 dark:text-sky-300 dark:border-sky-400/30",
  },
  Approved: {
    bg: "bg-[#E6F1EE] dark:bg-[#178A86]/14",
    text: "text-[#0C4A4E] dark:text-[#6ED3CE]",
    border: "border-[#BFE5DF] dark:border-[#178A86]/30",
    badge:
      "bg-[#E6F1EE] text-[#0C4A4E] border-[#BFE5DF] dark:bg-[#178A86]/16 dark:text-[#6ED3CE] dark:border-[#178A86]/32",
  },
  Rejected: {
    bg: "bg-[#FCECEB] dark:bg-[#FF5A52]/12",
    text: "text-[#C8433E] dark:text-[#FF5A52]",
    border: "border-[#F5C2BF] dark:border-[#FF5A52]/28",
    badge:
      "bg-[#FCECEB] text-[#C8433E] border-[#F5C2BF] dark:bg-[#FF5A52]/14 dark:text-[#FF5A52] dark:border-[#FF5A52]/30",
  },
  Issued: {
    bg: "bg-[#E5F7EE] dark:bg-[#20C373]/12",
    text: "text-[#126B58] dark:text-[#20C373]",
    border: "border-[#A8E2C7] dark:border-[#20C373]/28",
    badge:
      "bg-[#E5F7EE] text-[#126B58] border-[#A8E2C7] dark:bg-[#20C373]/14 dark:text-[#20C373] dark:border-[#20C373]/30",
  },
  Cancelled: {
    bg: "bg-[#F0F5F4] dark:bg-[#8E8F90]/14",
    text: "text-[#456A6D] dark:text-[#8E9B9D]",
    border: "border-[#E2EAE7] dark:border-white/12",
    badge:
      "bg-[#F0F5F4] text-[#456A6D] border-[#E2EAE7] dark:bg-[#8E8F90]/16 dark:text-[#8E9B9D] dark:border-white/14",
  },
};

export interface RequestStatusHistoryDto {
  id: string;
  serviceRequestId: string;
  requestNumber: string;
  status: RequestStatus;
  note?: string;
  createdAt: string;
  createdBy?: string;
}

export interface ServiceRequestDto {
  id: string;
  requestNumber: string;
  personId: string;
  personFullName: string;
  nationalNumber: string;
  serviceTypeId: string;
  serviceTypeName: string;
  serviceTypeCode: string;
  branchId: string;
  branchName: string;
  status: RequestStatus;
  rejectionReason?: string | null;
  requestDataJson?: string | null;
  submissionDate: string;
  completedDate?: string | null;
  createdAt: string;
  createdBy?: string | null;
  statusHistory?: RequestStatusHistoryDto[];
}

export interface ServiceTypeDto {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  organizationName: string;
  isActive: boolean;
}

export interface PaginatedList<T> {
  items: T[];
  pageIndex: number;
  totalPages: number;
  totalCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ChangeServiceRequestStatusCommand {
  serviceRequestId: string;
  newStatus: RequestStatus;
  note?: string;
  rejectionReason?: string;
}

export interface CreateServiceRequestCommand {
  personId?: string;
  nationalNumber?: string;
  serviceTypeId: string;
  branchId: string;
  requestDataJson?: unknown;
}

export interface CancelServiceRequestCommand {
  serviceRequestId: string;
  reason?: string;
}
