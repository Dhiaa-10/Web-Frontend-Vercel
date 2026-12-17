import { apiClient } from "./client";
import { Employee } from "@/types/admin";
import { translateBackendError } from "@/lib/utils/errorTranslator";

export interface BackendEmployeeDto {
  employeeId: string;
  userId: string;
  nationalNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  employeeNumber: string;
  branchId: string;
  branchName: string;
  organizationId?: string;
  organizationName: string;
  isActive: boolean;
  photoUrl?: string | null;
  createdAt: string;
}

export interface EmployeesFetchResult {
  isSuccess: boolean;
  employees: Employee[];
  branchName?: string;
  organizationName?: string;
  branchId?: string;
  message?: string;
}

function getRoleLabel(orgName?: string): string {
  if (!orgName) return "موظف مختص";
  if (orgName.includes("الأحوال") || orgName.includes("المدنية")) return "موظف أحوال مدنية";
  if (orgName.includes("الجوازات") || orgName.includes("الهجرة")) return "ضابط جوازات ومنافذ";
  if (orgName.includes("المرور") || orgName.includes("السير")) return "ضابط شرطة سير";
  if (orgName.includes("المستشفى") || orgName.includes("الصحة")) return "كادر صحي وسريري";
  return "موظف مختص";
}

function mapBackendEmployee(dto: BackendEmployeeDto): Employee {
  return {
    id: dto.employeeId,
    userId: dto.userId,
    branchId: dto.branchId,
    branchName: dto.branchName,
    organizationId: dto.organizationId ?? "",
    organizationName: dto.organizationName,
    employeeNumber: dto.employeeNumber,
    nationalNumber: dto.nationalNumber,
    fullName: dto.fullName || dto.nationalNumber,
    email: dto.email || "",
    phoneNumber: dto.phoneNumber || "",
    role: "EMPLOYEE",
    roleLabel: getRoleLabel(dto.organizationName),
    isActive: dto.isActive,
    accountStatus: dto.isActive ? "Active" : "Suspended",
    createdAt: dto.createdAt,
  };
}

class EmployeesService {
  // Backend derives the Admin's BranchId from the JWT UserId claim.
  async getEmployees(): Promise<EmployeesFetchResult> {
    try {
      const res = await apiClient.get<BackendEmployeeDto[]>("/api/v1/Employees");
      const list = res.data ?? [];
      const employees = list.map(mapBackendEmployee);

      const first = list[0];
      return {
        isSuccess: true,
        employees,
        branchName: first?.branchName,
        organizationName: first?.organizationName,
        branchId: first?.branchId,
        message: res.message,
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] getEmployees failed:", err);
      return {
        isSuccess: false,
        employees: [],
        message: errMsg ? translateBackendError(errMsg) : "فشل جلب موظفي الفرع من الخادم.",
      };
    }
  }

  async getEmployeeById(employeeId: string): Promise<{ isSuccess: boolean; employee?: Employee; message?: string }> {
    try {
      const res = await apiClient.get<BackendEmployeeDto>(`/api/v1/Employees/${employeeId}`);
      if (res.isSuccess && res.data) {
        return {
          isSuccess: true,
          employee: mapBackendEmployee(res.data),
          message: res.message,
        };
      }
      return {
        isSuccess: false,
        message: res.message
          ? translateBackendError(res.message)
          : "لم يتم العثور على بيانات الموظف في هذا الفرع.",
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] getEmployeeById failed:", err);
      return {
        isSuccess: false,
        message: errMsg ? translateBackendError(errMsg) : "فشل جلب تفاصيل الموظف من الخادم.",
      };
    }
  }

  // Backend requires only nationalNumber; branch and employeeNumber are resolved server-side.
  async assignEmployee(nationalNumber: string): Promise<{ isSuccess: boolean; employee?: Employee; message: string }> {
    try {
      const res = await apiClient.post<BackendEmployeeDto>("/api/v1/Employees", {
        nationalNumber: nationalNumber.trim(),
      });

      if (res.isSuccess && res.data) {
        return {
          isSuccess: true,
          employee: mapBackendEmployee(res.data),
          message: res.message || "تم تعيين الموظف وإصدار الرقم الوظيفي بنجاح.",
        };
      }

      return {
        isSuccess: false,
        message: res.message ? translateBackendError(res.message) : "فشل تعيين الموظف.",
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] assignEmployee failed:", err);
      return {
        isSuccess: false,
        message: errMsg ? translateBackendError(errMsg) : "حدث خطأ أثناء تعيين الموظف.",
      };
    }
  }

  async deactivateEmployee(employeeId: string): Promise<{ isSuccess: boolean; message: string }> {
    try {
      const res = await apiClient.delete<void>(`/api/v1/Employees/${employeeId}`);
      return {
        isSuccess: res.isSuccess,
        message: res.isSuccess
          ? res.message || "تم تعطيل حساب الموظف بنجاح."
          : res.message
          ? translateBackendError(res.message)
          : "فشل تعطيل حساب الموظف.",
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] deactivateEmployee failed:", err);
      return {
        isSuccess: false,
        message: errMsg ? translateBackendError(errMsg) : "فشل تعطيل حساب الموظف.",
      };
    }
  }

  async activateEmployee(employeeId: string): Promise<{ isSuccess: boolean; message: string }> {
    try {
      const res = await apiClient.post<void>(`/api/v1/Employees/${employeeId}/activate`, {});
      return {
        isSuccess: res.isSuccess,
        message: res.isSuccess
          ? res.message || "تم تنشيط حساب الموظف بنجاح."
          : res.message
          ? translateBackendError(res.message)
          : "فشل تنشيط حساب الموظف.",
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] activateEmployee failed:", err);
      return {
        isSuccess: false,
        message: errMsg ? translateBackendError(errMsg) : "فشل تنشيط حساب الموظف.",
      };
    }
  }

  async transferEmployee(employeeId: string, newBranchId: string): Promise<{ isSuccess: boolean; message: string }> {
    try {
      const res = await apiClient.put<BackendEmployeeDto>(`/api/v1/Employees/${employeeId}`, {
        newBranchId,
      });
      return {
        isSuccess: res.isSuccess,
        message: res.isSuccess
          ? res.message || "تم نقل الموظف للفرع الجديد بنجاح."
          : res.message
          ? translateBackendError(res.message)
          : "فشل نقل الموظف.",
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[EmployeesService] transferEmployee failed:", err);
      return {
        isSuccess: false,
        message: errMsg ? translateBackendError(errMsg) : "فشل نقل الموظف.",
      };
    }
  }
}

export const employeesService = new EmployeesService();
