import { PaginationParams } from "./api";
import { BloodGroupCode, Gender, MaritalStatus } from "./civilRegistry";

export type AgencyType = "security" | "civil" | "health" | "judicial" | "financial";
export type AgencyStatus = "active" | "inactive";

/**
 * Full citizen lookup model returned by SuperAdmin / central person endpoints
 */
export interface CitizenLookup {
  id: string;
  nationalNumber: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  fullName: string;
  motherName?: string;
  dateOfBirth: string;
  placeOfBirth: string;
  governorate: string;
  district: string;
  addressDetails: string;
  gender: string;
  genderCode?: Gender | "";
  bloodGroup?: string;
  bloodGroupCode?: BloodGroupCode | "";
  maritalStatus?: string;
  maritalStatusCode?: MaritalStatus | "";
  personStatus: string;
  accountStatus?: string;
  phoneNumber?: string;
  email?: string;
  photoUrl?: string | null;
  rawPhotoUrl?: string | null;
  nationality: string;
  createdAt?: string;
}

/**
 * Represents the Organization table from ERD.sql
 */
export interface Organization {
  id: string;
  name: string;
  code: string;
  type: AgencyType;
  typeLabel: string;
  description?: string;
  directorName: string;
  directorNationalId: string;
  directorPhone: string;
  directorEmail: string;
  branchesCount: number;
  activeServicesCount: number;
  establishedDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  iconName: string;
  badgeColor?: string;
}

export interface OrganizationBranch {
  id: string;
  organizationId: string;
  organizationName?: string;
  branchName: string;
  governorate: string;
  district: string;
  addressDetails?: string;
  phoneNumber?: string;
  managerName?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Employee {
  id: string;
  userId: string;
  branchId: string;
  branchName?: string;
  organizationId: string;
  organizationName?: string;
  employeeNumber: string;
  nationalNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: string;
  roleLabel: string;
  isActive: boolean;
  accountStatus: "Active" | "PendingActivation" | "Suspended";
  lastLogin?: string;
  createdAt: string;
}

export interface ServiceType {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  organizationName: string;
  description: string;
  fee: number; // in YER
  processingTimeDays: number;
  isActive: boolean;
  requiredDocuments: string[];
}

export interface AdminDashboardMetrics {
  totalCitizens: number;
  activeAgencies: number;
  totalAgencies: number;
  todayRequests: number;
  successRate: number;
  pendingVerifications: number;
  systemUptime: string;
  serverLatencyMs: number;
  agencyDistribution: {
    name: string;
    count: number;
    percentage: number;
    color: string;
  }[];
  recentActivityCount: number;
}

export interface SystemSettings {
  maintenanceMode: boolean;
  allowPublicRegistration: boolean;
  maxLoginAttempts: number;
  sessionTimeoutMinutes: number;
  enforce2FAForAdmins: boolean;
  backupIntervalHours: number;
  lastBackupDate: string;
}

export interface CreateOrganizationDto {
  name: string;
  code: string;
  type: AgencyType;
  description?: string;
  directorName: string;
  directorNationalId: string;
  directorPhone: string;
  directorEmail: string;
  isActive: boolean;
  iconName?: string;
}

export interface UpdateOrganizationDto {
  name?: string;
  code?: string;
  type?: AgencyType;
  description?: string;
  directorName?: string;
  directorNationalId?: string;
  directorPhone?: string;
  directorEmail?: string;
  isActive?: boolean;
  iconName?: string;
}

export interface CreateBranchDto {
  organizationId: string;
  branchName: string;
  governorate: string;
  district: string;
  addressDetails?: string;
  phoneNumber?: string;
  managerName?: string;
  isActive: boolean;
}

export interface UpdateBranchDto {
  organizationId?: string;
  branchName?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  phoneNumber?: string;
  managerName?: string;
  isActive?: boolean;
}

export interface CreateEmployeeDto {
  branchId: string;
  organizationId: string;
  nationalNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: string;
  roleLabel: string;
  employeeNumber?: string;
}

export interface OrganizationAdmin {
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

export interface AssignAdminDto {
  nationalNumber: string;
  branchId: string;
}

export interface UpdateAdminDto {
  branchId: string;
}

export interface RequestTransferSuperAdminDto {
  superAdminNationalNumber: string;
  currentPassword: string;
}

export interface ConfirmTransferSuperAdminDto {
  targetNationalNumber: string;
  otpCode: string;
}

export interface SuspendCitizenDto {
  nationalNumber: string;
  reason: string;
}

export interface UnsuspendCitizenDto {
  nationalNumber: string;
}

export interface UpdateEmployeeDto {
  branchId?: string;
  fullName?: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
  roleLabel?: string;
  isActive?: boolean;
  accountStatus?: "Active" | "PendingActivation" | "Suspended";
}

export interface OrganizationFilterParams extends PaginationParams {
  type?: AgencyType | "all";
  status?: AgencyStatus | "all";
}

export interface EmployeeFilterParams extends PaginationParams {
  organizationId?: string;
  branchId?: string;
  status?: string;
}
