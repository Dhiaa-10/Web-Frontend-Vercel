import { apiClient } from "./client";
import { PaginatedResponse } from "@/types/api";
import {
  AgencyType,
  Organization,
  OrganizationBranch,
  Employee,
  AdminDashboardMetrics,
  CreateBranchDto,
  UpdateBranchDto,
  CreateEmployeeDto,
  UpdateEmployeeDto,
  OrganizationFilterParams,
  OrganizationAdmin,
  AssignAdminDto,
  UpdateAdminDto,
  RequestTransferSuperAdminDto,
  ConfirmTransferSuperAdminDto,
  CitizenLookup,
} from "@/types/admin";
import { apiGetAllUserAccounts, RegisteredUserAccountDto } from "./authService";
import { civilRegistryService } from "./civilRegistryService";
import {
  extractRawPersonFields,
  formatGenderArabic,
  formatMaritalStatusArabic,
} from "./citizenMappers";

export type { CitizenLookup };

interface BackendOrganizationDto {
  id: string;
  name: string;
}

interface BackendBranchDto {
  id: string;
  organizationId: string;
  organizationName: string;
  branchName: string;
  governorate: string;
  district: string;
  addressDetails?: string;
  phoneNumber?: string;
  isActive: boolean;
  createdAt: string;
}

interface BackendAdminDto {
  employeeId: string;
  userId: string;
  nationalNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  employeeNumber: string;
  branchId: string;
  branchName: string;
  organizationName: string;
  isActive: boolean;
  createdAt: string;
}

function mapOrganization(o: BackendOrganizationDto): Organization {
  return {
    id: o.id,
    name: o.name,
    code: "",
    type: "security" as AgencyType,
    typeLabel: "",
    description: "",
    directorName: "",
    directorNationalId: "",
    directorPhone: "",
    directorEmail: "",
    branchesCount: 0,
    activeServicesCount: 0,
    establishedDate: new Date().toISOString(),
    isActive: true,
    createdAt: new Date().toISOString(),
    iconName: "Building2",
  };
}

function mapBranch(b: BackendBranchDto): OrganizationBranch {
  return {
    id: b.id,
    organizationId: b.organizationId,
    organizationName: b.organizationName,
    branchName: b.branchName,
    governorate: b.governorate,
    district: b.district,
    addressDetails: b.addressDetails,
    phoneNumber: b.phoneNumber,
    isActive: b.isActive,
    createdAt: b.createdAt,
  };
}

function mapAdmin(a: BackendAdminDto): OrganizationAdmin {
  return {
    employeeId: a.employeeId,
    userId: a.userId,
    nationalNumber: a.nationalNumber,
    fullName: a.fullName,
    email: a.email,
    phoneNumber: a.phoneNumber,
    employeeNumber: a.employeeNumber,
    branchId: a.branchId,
    branchName: a.branchName,
    organizationName: a.organizationName,
    isActive: a.isActive,
    createdAt: a.createdAt,
  };
}

export interface IAdminService {
  getDashboardMetrics(): Promise<AdminDashboardMetrics>;
  getOrganizations(params?: OrganizationFilterParams): Promise<PaginatedResponse<Organization>>;
  getOrganizationById(id: string): Promise<Organization>;
  getBranches(organizationId?: string): Promise<OrganizationBranch[]>;
  createBranch(dto: CreateBranchDto): Promise<OrganizationBranch>;
  updateBranch(id: string, dto: UpdateBranchDto): Promise<OrganizationBranch>;
  deleteBranch(id: string): Promise<boolean>;
  restoreBranch(id: string): Promise<OrganizationBranch>;
  getAdmins(organizationId?: string, branchId?: string): Promise<OrganizationAdmin[]>;
  assignAdmin(dto: AssignAdminDto): Promise<OrganizationAdmin>;
  updateAdmin(id: string, dto: UpdateAdminDto): Promise<OrganizationAdmin>;
  removeAdmin(id: string): Promise<boolean>;
  dismissAdmin(employeeId: string): Promise<boolean>;
  restoreAdmin(id: string): Promise<boolean>;
  requestTransferSuperAdmin(
    dto: RequestTransferSuperAdminDto
  ): Promise<{ success: boolean; message: string }>;
  confirmTransferSuperAdmin(
    dto: ConfirmTransferSuperAdminDto
  ): Promise<{ success: boolean; message: string }>;
  getCitizens(): Promise<CitizenLookup[]>;
  getCitizenByNationalId(nationalNumber: string): Promise<CitizenLookup | null>;
  getEmployees(branchId?: string, organizationId?: string): Promise<Employee[]>;
  createEmployee(dto: CreateEmployeeDto): Promise<Employee>;
  updateEmployee(id: string, dto: UpdateEmployeeDto): Promise<Employee>;
  toggleEmployeeStatus(id: string, currentStatus?: boolean): Promise<Employee>;
  deleteEmployee(id: string): Promise<boolean>;
}

class HttpAdminService implements IAdminService {
  async getDashboardMetrics(): Promise<AdminDashboardMetrics> {
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const [orgsRes, branchesRes, adminsRes, personsRes, usersRes] = await Promise.allSettled([
      apiClient.get<BackendOrganizationDto[]>("/api/v1/Branches/organizations"),
      apiClient.get<BackendBranchDto[]>("/api/v1/Branches"),
      apiClient.get<BackendAdminDto[]>("/api/v1/Admins"),
      apiClient.get<any[]>("/api/v1/Person"),
      apiClient.get<any[]>("/api/v1/users-management/all-users"),
    ]);
    const elapsedMs = Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt)
    );

    const orgs = orgsRes.status === "fulfilled" ? (orgsRes.value.data ?? []) : [];
    const branches = branchesRes.status === "fulfilled" ? (branchesRes.value.data ?? []) : [];
    const admins = adminsRes.status === "fulfilled" ? (adminsRes.value.data ?? []) : [];
    const persons = personsRes.status === "fulfilled" ? (personsRes.value.data ?? []) : [];
    const users = usersRes.status === "fulfilled" ? (usersRes.value.data ?? []) : [];

    const activeBranches = branches.filter((b) => b.isActive).length;
    const pendingVerifications = users.filter((u) => u.status === "PendingActivation").length;

    const orgCount: Record<string, number> = {};
    branches.forEach((b) => {
      if (b.organizationName) {
        orgCount[b.organizationName] = (orgCount[b.organizationName] ?? 0) + 1;
      }
    });

    const colors = ["#005539", "#0C4A4E", "#b08800", "#ba1a1a"];
    const agencyDistribution = Object.entries(orgCount).map(([name, count], i) => ({
      name,
      count,
      percentage: branches.length > 0 ? Math.round((count / branches.length) * 100) : 0,
      color: colors[i % colors.length],
    }));

    return {
      totalCitizens: persons.length,
      activeAgencies: orgs.length,
      totalAgencies: orgs.length,
      todayRequests: 0,
      successRate: 100,
      pendingVerifications,
      systemUptime: "99.9%",
      serverLatencyMs: elapsedMs,
      agencyDistribution,
      recentActivityCount: admins.length + activeBranches,
    };
  }

  async getOrganizations(params?: OrganizationFilterParams): Promise<PaginatedResponse<Organization>> {
    const res = await apiClient.get<BackendOrganizationDto[]>("/api/v1/Branches/organizations");
    let items = (res.data ?? []).map(mapOrganization);

    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter((o) => o.name.toLowerCase().includes(q));
    }

    const totalCount = items.length;
    const page = params?.page ?? 1;
    const pageSize = params?.pageSize ?? 10;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;

    return {
      items: items.slice(startIndex, startIndex + pageSize),
      totalCount,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async getOrganizationById(id: string): Promise<Organization> {
    const all = await this.getOrganizations();
    const org = all.items.find((o) => o.id === id);
    if (!org) throw new Error("الهيئة غير موجودة");
    return org;
  }

  async getBranches(organizationId?: string): Promise<OrganizationBranch[]> {
    const params: Record<string, string> = {};
    if (organizationId) params["organizationId"] = organizationId;
    const res = await apiClient.get<BackendBranchDto[]>("/api/v1/Branches", params);
    return (res.data ?? []).map(mapBranch);
  }

  async createBranch(dto: CreateBranchDto): Promise<OrganizationBranch> {
    const res = await apiClient.post<BackendBranchDto>("/api/v1/Branches", {
      organizationId: dto.organizationId,
      branchName: dto.branchName,
      governorate: dto.governorate,
      district: dto.district,
      addressDetails: dto.addressDetails,
      phoneNumber: dto.phoneNumber,
    });
    return mapBranch(res.data);
  }

  async updateBranch(id: string, dto: UpdateBranchDto): Promise<OrganizationBranch> {
    const res = await apiClient.put<BackendBranchDto>(`/api/v1/Branches/${id}`, {
      id,
      organizationId: dto.organizationId,
      branchName: dto.branchName,
      governorate: dto.governorate,
      district: dto.district,
      addressDetails: dto.addressDetails,
      phoneNumber: dto.phoneNumber,
    });
    return mapBranch(res.data);
  }

  async deleteBranch(id: string): Promise<boolean> {
    await apiClient.delete<void>(`/api/v1/Branches/${id}`);
    return true;
  }

  async restoreBranch(id: string): Promise<OrganizationBranch> {
    const res = await apiClient.post<BackendBranchDto>(`/api/v1/Branches/${id}/restore`, {});
    return mapBranch(res.data);
  }

  async getAdmins(organizationId?: string, branchId?: string): Promise<OrganizationAdmin[]> {
    const params: Record<string, string> = {};
    if (organizationId) params["organizationId"] = organizationId;
    if (branchId) params["branchId"] = branchId;
    const res = await apiClient.get<BackendAdminDto[]>("/api/v1/Admins", params);
    return (res.data ?? []).map(mapAdmin);
  }

  async assignAdmin(dto: AssignAdminDto): Promise<OrganizationAdmin> {
    const res = await apiClient.post<BackendAdminDto>("/api/v1/Admins", {
      nationalNumber: dto.nationalNumber,
      branchId: dto.branchId,
    });
    return mapAdmin(res.data);
  }

  async updateAdmin(id: string, dto: UpdateAdminDto): Promise<OrganizationAdmin> {
    const res = await apiClient.put<BackendAdminDto>(`/api/v1/Admins/${id}`, {
      branchId: dto.branchId,
    });
    return mapAdmin(res.data);
  }

  async removeAdmin(id: string): Promise<boolean> {
    await apiClient.delete<void>(`/api/v1/Admins/${id}`);
    return true;
  }

  async dismissAdmin(employeeId: string): Promise<boolean> {
    await apiClient.delete<void>(`/api/v1/admins/${encodeURIComponent(employeeId)}/dismiss`);
    return true;
  }

  async restoreAdmin(id: string): Promise<boolean> {
    await apiClient.post<void>(`/api/v1/Admins/${id}/restore`, {});
    return true;
  }

  async requestTransferSuperAdmin(
    dto: RequestTransferSuperAdminDto
  ): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.post<boolean>(
      "/api/v1/Admins/transfer-superadmin/request",
      {
        superAdminNationalNumber: dto.superAdminNationalNumber.trim(),
        currentPassword: dto.currentPassword,
      }
    );
    return {
      success: res.isSuccess && res.data !== false,
      message: res.message || "تم إرسال رمز التحقق الأمني إلى بريدك الإلكتروني المسجل.",
    };
  }

  async confirmTransferSuperAdmin(
    dto: ConfirmTransferSuperAdminDto
  ): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.post<boolean>(
      "/api/v1/Admins/transfer-superadmin/confirm",
      {
        targetNationalNumber: dto.targetNationalNumber.trim(),
        otpCode: dto.otpCode.trim(),
      }
    );
    return {
      success: res.isSuccess && res.data !== false,
      message: res.message || "تم نقل صلاحية المشرف العام بنجاح.",
    };
  }

  async getCitizens(): Promise<CitizenLookup[]> {
    const statusMap: Record<string, string> = {
      Active: "نشط",
      Suspended: "معلق",
      Deceased: "متوفى",
    };

    const [res, usersRes] = await Promise.all([
      apiClient.get<any[]>("/api/v1/Person"),
      apiGetAllUserAccounts().catch(() => null),
    ]);
    const rawList = res.data ?? [];

    const usersByNid = new Map<string, RegisteredUserAccountDto>();
    if (usersRes?.isSuccess && Array.isArray(usersRes.data)) {
      for (const u of usersRes.data) {
        if (u.nationalNumber) {
          usersByNid.set(u.nationalNumber.trim(), u);
        }
      }
    }

    return rawList.map((p: any) => {
      const f = extractRawPersonFields(p);
      const userAcc = usersByNid.get(f.nationalNumber);
      const genderLabel = formatGenderArabic(p?.gender ?? f.gender) || "ذكر";
      const maritalLabel = formatMaritalStatusArabic(p?.maritalStatus ?? f.maritalStatus);

      return {
        id: f.personId,
        nationalNumber: f.nationalNumber,
        firstName: f.firstName,
        fatherName: f.fatherName,
        grandfatherName: f.grandfatherName,
        familyName: f.familyName,
        fullName: f.fullName || f.nationalNumber,
        motherName: f.motherName || undefined,
        dateOfBirth: f.dateOfBirth,
        placeOfBirth: f.placeOfBirth || "غير محدد",
        governorate: f.governorate || "غير محدد",
        district: f.district || "غير محدد",
        addressDetails: f.addressDetails || "",
        gender: genderLabel,
        genderCode: f.gender,
        bloodGroup: f.bloodType || undefined,
        bloodGroupCode: f.bloodGroupCode || undefined,
        maritalStatus: maritalLabel || undefined,
        maritalStatusCode: f.maritalStatus || undefined,
        personStatus: statusMap[f.personStatus] || "نشط",
        accountStatus: userAcc?.status || undefined,
        phoneNumber: f.phoneNumber || userAcc?.phoneNumber || undefined,
        email: f.email || userAcc?.email || undefined,
        photoUrl: f.photoUrl || null,
        rawPhotoUrl: f.rawPhotoUrl || null,
        nationality: f.nationality || "يمني",
        createdAt: f.createdAt || undefined,
      } as CitizenLookup;
    });
  }

  async getCitizenByNationalId(nationalNumber: string): Promise<CitizenLookup | null> {
    const nid = nationalNumber?.trim();
    if (!nid) return null;
    try {
      const all = await this.getCitizens();
      const found = all.find((c) => c.nationalNumber?.trim() === nid);
      if (found) return found;
    } catch {
      // Fallback for non-SuperAdmin or 403 on /api/v1/Person
    }

    const record = await civilRegistryService.searchCitizenByNationalId(nid);
    if (!record) return null;
    return {
      id: record.id,
      nationalNumber: record.nationalNumber,
      firstName: record.firstName,
      fatherName: record.fatherName,
      grandfatherName: record.grandfatherName,
      familyName: record.familyName,
      fullName: record.fullName || record.nationalNumber,
      motherName: record.motherName || undefined,
      dateOfBirth: record.dateOfBirth,
      placeOfBirth: record.placeOfBirth || "غير محدد",
      governorate: record.governorate || "غير محدد",
      district: record.district || "غير محدد",
      addressDetails: record.addressDetails || "",
      gender: formatGenderArabic(record.gender) || "",
      genderCode: record.gender,
      bloodGroup: record.bloodType || undefined,
      bloodGroupCode: record.bloodGroup || undefined,
      maritalStatus: formatMaritalStatusArabic(record.maritalStatus) || undefined,
      maritalStatusCode: record.maritalStatus,
      personStatus: record.personStatus === "Deceased" ? "متوفى" : "نشط",
      accountStatus: record.accountStatus,
      phoneNumber: record.phoneNumber || undefined,
      email: record.email || undefined,
      photoUrl: record.photoUrl || null,
      rawPhotoUrl: record.rawPhotoUrl || null,
      nationality: record.nationality || "يمني",
      createdAt: record.createdAt || undefined,
    };
  }

  async getEmployees(branchId?: string, organizationId?: string): Promise<Employee[]> {
    try {
      const params: Record<string, string> = {};
      if (branchId) params['branchId'] = branchId;
      if (organizationId) params['organizationId'] = organizationId;
      const res = await apiClient.get<any[]>('/api/v1/Employees', params);
      return (res.data ?? []).map((e: any) => ({
        id: e.employeeId,
        userId: e.userId,
        nationalNumber: e.nationalNumber,
        fullName: e.fullName,
        email: e.email,
        phoneNumber: e.phoneNumber,
        employeeNumber: e.employeeNumber,
        branchId: e.branchId,
        branchName: e.branchName,
        organizationId: organizationId ?? '',
        organizationName: e.organizationName,
        role: 'EMPLOYEE',
        roleLabel: 'موظف مختص',
        isActive: e.isActive,
        accountStatus: 'Active',
        createdAt: e.createdAt,
      } as Employee));
    } catch {
      return [];
    }
  }

  async createEmployee(dto: CreateEmployeeDto): Promise<Employee> {
    const res = await apiClient.post<any>('/api/v1/Employees', {
      nationalNumber: dto.nationalNumber,
    });
    const e = res.data;
    return {
      id: e.employeeId, userId: e.userId, nationalNumber: e.nationalNumber,
      fullName: e.fullName, email: e.email, phoneNumber: e.phoneNumber,
      employeeNumber: e.employeeNumber, branchId: e.branchId, branchName: e.branchName,
      organizationId: '', organizationName: e.organizationName,
      role: 'EMPLOYEE', roleLabel: 'موظف مختص', isActive: e.isActive,
      accountStatus: 'Active', createdAt: e.createdAt,
    } as Employee;
  }

  async updateEmployee(id: string, dto: UpdateEmployeeDto): Promise<Employee> {
    const res = await apiClient.put<any>('/api/v1/Employees/' + id, { employeeId: id, newBranchId: dto.branchId ?? '' });
    const e = res.data;
    return {
      id: e.employeeId, userId: e.userId, nationalNumber: e.nationalNumber,
      fullName: e.fullName, email: e.email, phoneNumber: e.phoneNumber,
      employeeNumber: e.employeeNumber, branchId: e.branchId, branchName: e.branchName,
      organizationId: '', organizationName: e.organizationName,
      role: 'EMPLOYEE', roleLabel: 'موظف مختص', isActive: e.isActive,
      accountStatus: 'Active', createdAt: e.createdAt,
    } as Employee;
  }

  async toggleEmployeeStatus(id: string, currentStatus?: boolean): Promise<Employee> {
    if (currentStatus === true) {
      await apiClient.delete<void>('/api/v1/Employees/' + id);
    } else {
      await apiClient.post<void>('/api/v1/Employees/' + id + '/activate', {});
    }
    return { id, isActive: !currentStatus } as Employee;
  }

  async deleteEmployee(id: string): Promise<boolean> {
    await apiClient.delete<void>('/api/v1/Employees/' + id);
    return true;
  }
}

export const adminService: IAdminService = new HttpAdminService();

