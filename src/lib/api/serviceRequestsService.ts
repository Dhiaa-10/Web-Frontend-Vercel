import { apiClient } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import {
  ServiceRequestDto,
  ServiceTypeDto,
  PaginatedList,
  ChangeServiceRequestStatusCommand,
  CreateServiceRequestCommand,
  CancelServiceRequestCommand,
  RequestStatus,
} from "@/types/serviceRequests";

export interface GetBranchRequestsParams {
  status?: RequestStatus | string;
  searchKeyword?: string;
  pageNumber?: number;
  pageSize?: number;
}

class ServiceRequestsService {
  public async getBranchServiceRequests(
    params?: GetBranchRequestsParams
  ): Promise<PaginatedList<ServiceRequestDto>> {
    try {
      const queryParams: Record<string, string | number> = {};
      if (params?.status && params.status !== "all") {
        queryParams["Status"] = params.status;
      }
      if (params?.searchKeyword && params.searchKeyword.trim()) {
        queryParams["SearchKeyword"] = params.searchKeyword.trim();
      }
      if (params?.pageNumber) {
        queryParams["PageNumber"] = params.pageNumber;
      }
      if (params?.pageSize) {
        queryParams["PageSize"] = params.pageSize;
      }

      const res = await apiClient.get<PaginatedList<ServiceRequestDto>>(
        "/api/v1/employee/service-requests",
        queryParams
      );

      return (
        res.data ?? {
          items: [],
          pageIndex: 1,
          totalPages: 1,
          totalCount: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        }
      );
    } catch (err) {
      console.error("[ServiceRequestsService] getBranchServiceRequests failed:", err);
      return {
        items: [],
        pageIndex: 1,
        totalPages: 0,
        totalCount: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
  }

  public async getAllBranchServiceRequests(
    params?: Omit<GetBranchRequestsParams, "pageNumber">
  ): Promise<ServiceRequestDto[]> {
    const pageSize = params?.pageSize ?? 200;
    const maxPages = 10;
    const seen = new Set<string>();
    const allItems: ServiceRequestDto[] = [];

    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber++) {
      const res = await this.getBranchServiceRequests({
        ...params,
        pageNumber,
        pageSize,
      });

      const items = res.items ?? [];
      for (const item of items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          allItems.push(item);
        }
      }

      if (!res.hasNextPage || items.length === 0) {
        break;
      }
    }

    return allItems;
  }

  public async getServiceRequestById(id: string): Promise<ServiceRequestDto | null> {
    try {
      const res = await apiClient.get<ServiceRequestDto>(
        `/api/v1/employee/service-requests/${id}`
      );
      return res.data ?? null;
    } catch (err) {
      console.error(`[ServiceRequestsService] getServiceRequestById failed for ${id}:`, err);
      return null;
    }
  }

  public async changeRequestStatus(
    command: ChangeServiceRequestStatusCommand
  ): Promise<ServiceRequestDto> {
    try {
      const res = await apiClient.post<ServiceRequestDto>(
        "/api/v1/employee/service-requests/change-status",
        command
      );

      if (!res.isSuccess || !res.data) {
        throw new Error(
          res.message ? translateBackendError(res.message) : "فشل تحديث حالة الطلب."
        );
      }

      return res.data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(translateBackendError(msg));
    }
  }

  public async createRequestOnBehalf(
    command: CreateServiceRequestCommand
  ): Promise<ServiceRequestDto> {
    try {
      const res = await apiClient.post<ServiceRequestDto>(
        "/api/v1/employee/service-requests",
        command
      );

      if (!res.isSuccess || !res.data) {
        throw new Error(
          res.message ? translateBackendError(res.message) : "فشل إنشاء طلب الخدمة."
        );
      }

      return res.data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(translateBackendError(msg));
    }
  }

  public async cancelRequestOnBehalf(
    command: CancelServiceRequestCommand
  ): Promise<ServiceRequestDto> {
    try {
      const payload = {
        serviceRequestId: command.serviceRequestId,
        reason: command.reason,
      };
      const res = await apiClient.post<ServiceRequestDto>(
        "/api/v1/employee/service-requests/cancel",
        payload
      );

      if (!res.isSuccess || !res.data) {
        throw new Error(
          res.message ? translateBackendError(res.message) : "فشل إلغاء الطلب."
        );
      }

      return res.data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(translateBackendError(msg));
    }
  }

  public async getServiceTypes(organizationId?: string): Promise<ServiceTypeDto[]> {
    try {
      const params = organizationId ? { organizationId } : undefined;
      const res = await apiClient.get<ServiceTypeDto[]>(
        "/api/v1/employee/service-requests/service-types",
        params
      );
      return res.data ?? [];
    } catch (err) {
      console.error("[ServiceRequestsService] getServiceTypes failed:", err);
      return [];
    }
  }

  public async getCitizenRequests(params?: {
    status?: RequestStatus | string;
    searchKeyword?: string;
    pageNumber?: number;
    pageSize?: number;
  }): Promise<PaginatedList<ServiceRequestDto>> {
    try {
      const queryParams: Record<string, string | number> = {};
      if (params?.status && params.status !== "all") queryParams["Status"] = params.status;
      if (params?.searchKeyword) queryParams["SearchKeyword"] = params.searchKeyword;
      if (params?.pageNumber) queryParams["PageNumber"] = params.pageNumber;
      if (params?.pageSize) queryParams["PageSize"] = params.pageSize;

      const res = await apiClient.get<PaginatedList<ServiceRequestDto>>(
        "/api/v1/citizen/service-requests",
        queryParams
      );
      return (
        res.data ?? {
          items: [],
          pageIndex: 1,
          totalPages: 0,
          totalCount: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        }
      );
    } catch {
      return {
        items: [],
        pageIndex: 1,
        totalPages: 0,
        totalCount: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
  }
}

export const serviceRequestsService = new ServiceRequestsService();
